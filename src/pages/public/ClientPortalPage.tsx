import { confirmAction } from "@/lib/confirm";
import { useState, useEffect, useCallback } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { CALCOM_CONFIG } from "@/config/integrations";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { showError, showSuccess } from "@/utils/toast";
import NoIndex from "@/components/shared/NoIndex";
import { trackEvent, trackConversion } from "@/lib/analytics";
import { usePageTitle } from "@/hooks/use-page-title";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, CalendarPlus, LogOut, Send, X, Mail, ExternalLink, Activity } from "lucide-react";

type Service = "fnh" | "voice";
const SERVICE_EVENT_TYPE_ID: Record<Service, number> = { fnh: 8072389, voice: 1945081 };
const SERVICE_LABEL: Record<Service, string> = { fnh: "FNH session", voice: "voice/piano lesson" };

interface MyAppointment {
  id: string;
  date: string;
  tag: string;
  status: string;
  next_session_note: string | null;
  calcom_booking_id: string | null;
}

interface MyVoiceLesson {
  id: string;
  lesson_date: string;
  lesson_time: string | null;
  status: string;
  cost: number | null;
  calcom_booking_id: string | null;
}

// Kinesiology and voice sessions come from two different tables with
// different shapes — both map down to this so the rest of the page (upcoming
// vs past, cancel button, display) doesn't need to branch on which arm it is.
interface SessionRow {
  id: string;
  label: string;
  date: Date;
  isUpcoming: boolean;
  calcomBookingId: string | null;
  nextSessionNote: string | null;
}

function fmtDate(d: Date) {
  return d.toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", timeZone: "Australia/Melbourne" }) +
    " · " + d.toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Australia/Melbourne" });
}

function appointmentToRow(a: MyAppointment): SessionRow {
  return {
    id: a.id,
    label: a.tag || "Session",
    date: new Date(a.date),
    isUpcoming: a.status === "Scheduled",
    calcomBookingId: a.calcom_booking_id,
    nextSessionNote: a.next_session_note,
  };
}

function voiceLessonToRow(v: MyVoiceLesson): SessionRow | null {
  if (v.status === "cancelled") return null;
  // lesson_time is unstructured text (see CLAUDE.md's Voice Calendar Fallback
  // note) — best-effort parse, same technique used elsewhere in this app.
  const timeText = (v.lesson_time || "12:00").replace(/[^\d:]/g, "") || "12:00";
  const date = new Date(`${v.lesson_date}T${timeText}:00`);
  if (isNaN(date.getTime())) return null;
  return {
    id: v.id,
    label: "Voice/Piano Lesson",
    date,
    isUpcoming: date > new Date(),
    calcomBookingId: v.calcom_booking_id,
    nextSessionNote: null,
  };
}

export default function ClientPortalPage() {
  usePageTitle("Client portal · Daniele Buatti");
  const { session, isPractitioner } = useAuth();
  const [loading, setLoading] = useState(true);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [profile, setProfile] = useState<{ name: string; email: string } | null>(null);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);
  const [bookingService, setBookingService] = useState<Service | null>(null);
  const [chooserOpen, setChooserOpen] = useState(false);
  const [slots, setSlots] = useState<{ iso: string; label: string }[] | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [bookingSlot, setBookingSlot] = useState<string | null>(null);
  const [selfCheckOpen, setSelfCheckOpen] = useState(false);
  const [expandedPast, setExpandedPast] = useState<string | null>(null);
  // "Resonance Kinesiology" was hardcoded in the header regardless of which
  // arm the logged-in client actually belongs to — a real, client-facing
  // instance of "this tool must always be for voice, piano, and
  // kinesiology": a voice/piano student landing here saw a brand name for a
  // completely different service. isVoice is already resolved once at load
  // time (client-portal-link-account is strictly one or the other, same
  // convention as everywhere else in this app), just never kept in state.
  const [isVoiceClient, setIsVoiceClient] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLinkError(null);
    try {
      const { data: linkData, error: linkErr } = await supabase.functions.invoke("client-portal-link-account", { body: {} });
      if (linkErr || linkData?.error) throw new Error(linkData?.error || linkErr?.message);

      const isVoice = !!linkData.voice_student_email;
      setIsVoiceClient(isVoice);
      const [{ data: profileData, error: profileErr }, { data: rowData, error: rowErr }] = await Promise.all([
        supabase.rpc(isVoice ? "get_my_voice_profile" : "get_my_client_profile"),
        supabase.rpc(isVoice ? "get_my_voice_lessons" : "get_my_appointments"),
      ]);
      if (profileErr) throw profileErr;
      if (rowErr) throw rowErr;

      setProfile(profileData?.[0] || null);
      const rows = isVoice
        ? ((rowData || []) as MyVoiceLesson[]).map(voiceLessonToRow).filter((r): r is SessionRow => r !== null)
        : ((rowData || []) as MyAppointment[]).map(appointmentToRow);
      setSessions(rows);
    } catch (err: any) {
      setLinkError(err.message || "Couldn't load your portal.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCancel = async (row: SessionRow) => {
    if (!row.calcomBookingId) { showError("This session can't be cancelled online — please message Daniele."); return; }
    if (!(await confirmAction({ title: "Cancel this session?", description: `Your session on ${fmtDate(row.date)} will be cancelled.`, confirmLabel: "Cancel session", cancelLabel: "Keep session" }))) return;
    setCancellingId(row.id);
    try {
      const { data, error } = await supabase.functions.invoke("client-cancel-booking", { body: { bookingUid: row.calcomBookingId } });
      if (error || data?.error) throw new Error(data?.error || error?.message);
      showSuccess("Session cancelled.");
      await load();
    } catch (err: any) {
      showError(err.message || "Couldn't cancel that session.");
    } finally {
      setCancellingId(null);
    }
  };

  const openPicker = async (service: Service) => {
    setBookingService(service);
    setSlots(null);
    setLoadingSlots(true);
    try {
      const windowsToTry = [14, 45, 90];
      let flat: { iso: string; label: string }[] = [];
      for (const days of windowsToTry) {
        const start = new Date();
        const end = new Date(); end.setDate(end.getDate() + days);
        const { data, error } = await supabase.functions.invoke("client-get-slots", {
          body: { start: start.toISOString(), end: end.toISOString(), eventTypeId: SERVICE_EVENT_TYPE_ID[service], timeZone: "Australia/Melbourne" },
        });
        if (error || data?.error) throw new Error(data?.error || error?.message);
        flat = [];
        for (const isoList of Object.values<string[]>(data.slots || {})) {
          for (const iso of isoList) {
            const d = new Date(iso);
            const label = d.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", timeZone: "Australia/Melbourne" }) +
              " " + d.toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Australia/Melbourne" });
            flat.push({ iso, label });
          }
          if (flat.length >= 12) break;
        }
        if (flat.length > 0) break;
      }
      setSlots(flat.slice(0, 12));
      if (flat.length === 0) showError("No open slots found in the next 90 days.");
    } catch (err: any) {
      showError(err.message || "Couldn't load available times.");
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleBookSlot = async (iso: string) => {
    if (!bookingService) return;
    setBookingSlot(iso);
    try {
      const { data, error } = await supabase.functions.invoke("client-create-booking", {
        body: { startTime: iso, eventTypeId: SERVICE_EVENT_TYPE_ID[bookingService] },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message);
      showSuccess(`Your ${SERVICE_LABEL[bookingService]} is booked!`);
      trackEvent("book_session", { source: "client_portal", service: bookingService });
      trackConversion(undefined, 1, "AUD");
      setBookingService(null);
      setSlots(null);
      await load();
    } catch (err: any) {
      showError(err.message || "Couldn't book that time.");
    } finally {
      setBookingSlot(null);
    }
  };

  const handleSendMessage = async () => {
    if (!message.trim()) return;
    setSendingMessage(true);
    try {
      const { data, error } = await supabase.functions.invoke("client-send-message", { body: { message } });
      if (error || data?.error) throw new Error(data?.error || error?.message);
      showSuccess("Message sent to Daniele.");
      setMessage("");
    } catch (err: any) {
      showError(err.message || "Couldn't send that message.");
    } finally {
      setSendingMessage(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.href = "/portal/login";
  };

  if (session === undefined) {
    return <div className="min-h-screen flex items-center justify-center bg-muted"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }
  if (session === null) return <Navigate to="/portal/login" replace />;

  const upcoming = sessions.filter((s) => s.isUpcoming).sort((a, b) => a.date.getTime() - b.date.getTime());
  const past = sessions.filter((s) => !s.isUpcoming).sort((a, b) => b.date.getTime() - a.date.getTime());
  const firstName = profile?.name?.split(" ")[0] || "";

  return (
    <div className="landing min-h-screen bg-background text-foreground">
      {/* A client's own portal — never indexed. */}
      <NoIndex />
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-2 gap-y-3 px-4 py-4 sm:px-6">
        <div className="mr-auto">
          <h1><BrandLogo className="text-[17px]" wordmark={isVoiceClient ? "Voice Studio — Daniele Buatti" : undefined} /></h1>
          {firstName && <p className="mt-1 text-[13px] text-muted-foreground">Welcome back, {firstName}</p>}
        </div>
        {isPractitioner && (
          <Button variant="ghost" size="sm" onClick={() => { window.location.href = "/"; }} className="gap-1.5 text-xs">
            <ExternalLink className="h-3.5 w-3.5" /> Open CRM
          </Button>
        )}
        {profile?.email === "daniele.buatti@gmail.com" && (
          <Button variant="ghost" size="sm" onClick={() => setSelfCheckOpen(true)} className="gap-1.5 text-xs">
            <Activity className="h-3.5 w-3.5" /> Self-check
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={handleSignOut} className="gap-1.5 text-xs">
          <LogOut className="h-3.5 w-3.5" /> Sign out
        </Button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-8 sm:px-6 sm:py-10">
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        ) : linkError ? (
          <div className="text-center space-y-3">
            <p className="text-foreground font-semibold">{linkError}</p>
            <p className="text-sm text-muted-foreground">If you've booked with Daniele before, make sure you're using the same email address. Otherwise, get in touch and he'll sort it out.</p>
          </div>
        ) : (
          <>
            <Button size="lg" className="h-12 rounded-xl font-bold gap-2 w-full sm:w-auto" onClick={() => setChooserOpen(true)} disabled={loadingSlots}>
              {loadingSlots ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarPlus className="h-4 w-4" />} Book a session
            </Button>

            <Dialog open={chooserOpen} onOpenChange={setChooserOpen}>
              <DialogContent className="max-w-sm">
                <DialogHeader>
                  <DialogTitle>Book a session</DialogTitle>
                  <DialogDescription>What would you like to book?</DialogDescription>
                </DialogHeader>
                <div className="grid gap-2">
                  <Button className="h-12 gap-2 rounded-xl" onClick={() => { setChooserOpen(false); openPicker("fnh"); }}>
                    <CalendarPlus className="h-4 w-4" /> FNH session
                  </Button>
                  <Button variant="outline" className="h-12 gap-2 rounded-xl" onClick={() => { setChooserOpen(false); openPicker("voice"); }}>
                    <CalendarPlus className="h-4 w-4" /> Voice / piano lesson
                  </Button>
                </div>
              </DialogContent>
            </Dialog>

            {bookingService && (
              <section className="space-y-3">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-[15px] font-semibold tracking-tight text-foreground">Pick a time — {SERVICE_LABEL[bookingService]}</h2>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setBookingService(null); setSlots(null); }} aria-label="Close booking" title="Close booking" >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                {loadingSlots ? (
                  <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                ) : slots && slots.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {slots.map((s) => (
                      <button
                        key={s.iso}
                        onClick={() => handleBookSlot(s.iso)}
                        disabled={bookingSlot !== null}
                        className="rounded-xl border border-border bg-muted/50 hover:bg-muted px-3 py-2.5 text-xs font-semibold text-foreground transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
                      >
                        {bookingSlot === s.iso && <Loader2 className="h-3 w-3 animate-spin" />} {s.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No open times found.</p>
                )}
                <a
                  href={bookingService === "fnh" ? CALCOM_CONFIG.BOOKING_URL : CALCOM_CONFIG.VOICE_COACHING_URL}
                  target="_blank" rel="noopener noreferrer"
                  className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground underline underline-offset-2 w-fit"
                >
                  <ExternalLink className="h-3 w-3" /> Or book directly on Cal.com
                </a>
              </section>
            )}

            <section className="space-y-3">
              <h2 className="text-[15px] font-semibold tracking-tight text-foreground">Upcoming sessions</h2>
              {upcoming.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nothing booked right now — use "Book a session" above to get started.</p>
              ) : (
                <div className="space-y-2">
                  {upcoming.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 px-4 py-3">
                      <div>
                        <div className="text-sm font-semibold text-foreground">{s.label}</div>
                        <div className="text-xs text-muted-foreground">{fmtDate(s.date)}</div>
                      </div>
                      <Button variant="ghost" size="sm" className="text-xs text-destructive hover:text-destructive gap-1" onClick={() => handleCancel(s)} disabled={cancellingId === s.id}>
                        {cancellingId === s.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />} Cancel
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="text-[15px] font-semibold tracking-tight text-foreground">Past sessions</h2>
              {past.length === 0 ? (
                <p className="text-sm text-muted-foreground">No past sessions yet — your completed sessions will appear here.</p>
              ) : (
                <div className="space-y-2">
                  {past.map((s) => (
                    <div key={s.id} className="rounded-xl bg-muted/50 px-4 py-3">
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-semibold text-foreground">{s.label}</div>
                        <div className="text-xs text-muted-foreground">{fmtDate(s.date)}</div>
                      </div>
                      {s.nextSessionNote && (
                        <div className="mt-1.5">
                          <button
                            onClick={() => setExpandedPast(expandedPast === s.id ? null : s.id)}
                            className="text-xs text-primary hover:underline"
                          >
                            {expandedPast === s.id ? "Hide details" : "View details"}
                          </button>
                          {expandedPast === s.id && (
                            <p className="text-xs text-muted-foreground mt-1.5 italic">"{s.nextSessionNote}"</p>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="text-[15px] font-semibold tracking-tight text-foreground flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" /> Message Daniele
              </h2>
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Type a message..."
                rows={3}
                className="resize-none text-base md:text-sm mb-3"
                disabled={sendingMessage}
              />
              <Button onClick={handleSendMessage} disabled={sendingMessage || !message.trim()} className="gap-1.5">
                {sendingMessage ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send
              </Button>
              <p className="text-[11px] text-muted-foreground mt-2">This lands directly in Daniele's inbox — he'll reply to your email.</p>
            </section>
          </>
        )}
      </main>

      {selfCheckOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={() => setSelfCheckOpen(false)}>
          <div className="bg-background rounded-2xl border border-border shadow-lg max-w-md w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">Practitioner self-check</h2>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSelfCheckOpen(false)} aria-label="Close self-check" title="Close self-check" >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              Run the full PEACE process on yourself. This opens your most recent self-session in the practitioner workspace, where all assessments save to your own record.
            </p>
            {(() => {
              const target = upcoming[0] || past[0] || null;
              if (!target) {
                return <p className="text-sm text-muted-foreground italic">No self-session found. Create one from the practitioner app (Sessions → New) and reopen this modal.</p>;
              }
              return (
                <div className="space-y-3">
                  <div className="rounded-xl bg-muted/50 px-4 py-3">
                    <div className="text-sm font-semibold text-foreground">{target.label}</div>
                    <div className="text-xs text-muted-foreground">{fmtDate(target.date)}</div>
                  </div>
                  <Button className="w-full gap-1.5" onClick={() => { window.open(`/appointments/${target.id}`, "_blank"); setSelfCheckOpen(false); }}>
                    <Activity className="h-4 w-4" /> Open PEACE session
                  </Button>
                </div>
              );
            })()}
            <p className="text-[11px] text-muted-foreground">Opens in a new tab. Requires you to be signed in to the practitioner app.</p>
          </div>
        </div>
      )}
    </div>
  );
}
