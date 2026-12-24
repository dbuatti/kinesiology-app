import { useState, useEffect, useRef, useLayoutEffect } from "react";
import { useParams, useSearchParams, useNavigate, Link as RouterLink } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { showError } from "@/utils/toast";
import { useAssistantConversation } from "@/hooks/useAssistantConversation";
import { isVoiceStudentId, emailFromVoiceStudentId } from "@/lib/voice-student-id";
import { personRowId } from "@/lib/people";
import { fetchNormalizedVoiceBookings } from "@/lib/voiceBookings";
import AppLayout from "@/components/crm/AppLayout";
import PageHeader from "@/components/shared/PageHeader";
import ConversationList from "@/components/assistant/ConversationList";
import MessageList from "@/components/assistant/MessageList";
import PendingBookingsPanel from "@/components/assistant/PendingBookingsPanel";
import AssistantInput from "@/components/assistant/AssistantInput";
import ClientEmailThread from "@/components/assistant/ClientEmailThread";
import ClientSnapshotPanel from "@/components/assistant/ClientSnapshotPanel";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EmptyState, LoadingState } from "@/components/shared/PageState";
import { User, MessageCircle, Mail, ArrowLeft, ExternalLink, Mic, Brain } from "lucide-react";

interface HubClient {
  id: string; // clients.id, or the raw "voice:<email>" pseudo-id
  name: string;
  email: string | null;
  phone: string | null;
  /** A student addressed by "voice:<email>" with no record yet. */
  isVoice: boolean;
  practices: string[];
}

// The dedicated "everything about this one client" business view — separate
// from ClientDetailPage (clinical: assessments, session notes) and from the
// general Assistant (EA-style, all clients). Covers BOTH arms equally, same
// as every other part of this assistant — voice students are never a
// second-class case here. Click a client's name anywhere in the Follow-up
// list / Launch Campaign tracker and you land here.
export default function ClientHubPage() {
  const { id: rawId } = useParams<{ id: string }>();
  const id = rawId ? decodeURIComponent(rawId) : undefined;
  const isVoice = isVoiceStudentId(id || null);
  const navigate = useNavigate();
  // Deep-link entry point from Follow-up/Needs-attention quick actions, e.g.
  // /clients/<id>/hub?prompt=<text> — same convention AssistantPage already uses.
  const [searchParams] = useSearchParams();
  const initialPrompt = searchParams.get("prompt") || "";
  const [client, setClient] = useState<HubClient | null>(null);
  const doesLessons = !!client?.email && !!client?.practices.some((p) => p !== "kinesiology");
  const [loading, setLoading] = useState(true);
  // Default to the email thread (a record of real contact) rather than the
  // AI chat — clicking a person's name should land on their record first,
  // with the assistant one click away. Deep links via ?view=chat still win,
  // and an incoming ?prompt= (Follow-up quick actions) forces chat so the
  // drafted instruction actually sends.
  const [viewMode, setViewMode] = useState<"chat" | "email">(
    searchParams.get("view") === "chat" || !!searchParams.get("prompt") ? "chat" : "email",
  );
  const [mobileShowList, setMobileShowList] = useState(true);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      if (isVoice) {
        // Older links address students by email; open their record when they have one.
        const email = emailFromVoiceStudentId(id);
        const rowId = await personRowId(id, email);
        if (cancelled) return;
        if (rowId) { navigate(`/clients/${rowId}/hub${window.location.search}`, { replace: true }); return; }
        // fetchNormalizedVoiceBookings merges Notion-only lessons in too —
        // a raw voice_bookings query here missed anyone whose lessons were
        // only ever logged in Notion (real bug: Bella's Hub page showed her
        // raw email as the page title since she has zero voice_bookings
        // rows at all).
        const allBookings = await fetchNormalizedVoiceBookings();
        const match = allBookings.find((b) => b.studentEmail.toLowerCase() === email.toLowerCase());
        if (cancelled) return;
        setClient({ id, name: match?.studentName || email, email, phone: null, isVoice: true, practices: [match?.discipline || "voice"] });
        setLoading(false);
      } else {
        const { data, error } = await supabase.from("clients").select("id, name, email, phone, practices").eq("id", id).maybeSingle();
        if (cancelled) return;
        if (error || !data) { showError("Couldn't load this client."); setLoading(false); return; }
        setClient({ ...data, practices: data.practices?.length ? data.practices : ["kinesiology"], isVoice: false });
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id, isVoice, navigate]);

  const {
    conversations, activeId, messages, isSending, streamingText, statusText, pendingDraft, pendingBookings,
    selectConversation, startNewChat, handleSend,
    handleDraftSent, handleDraftDiscard, handleBookingResolved, deleteConversation,
  } = useAssistantConversation({
    clientId: isVoice ? null : (id || null),
    // Someone who does lessons is also found by email (older threads, and the
    // server's lesson tools); both identifiers for one person (Phase 5).
    voiceStudentEmail: isVoice && id ? emailFromVoiceStudentId(id) : client && doesLessons ? client.email : null,
    voiceStudentName: client?.name || null,
    filterToClient: true,
  });

  // Same viewport-fill approach as AssistantPage — measure everything above
  // the working area and size it to exactly fill what's left, so the outer
  // page never grows a second scrollbar alongside the panes below.
  const aboveRef = useRef<HTMLDivElement>(null);
  const [areaHeight, setAreaHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = aboveRef.current;
    if (!el) return;
    // Same iPad/iOS Safari fix as AssistantPage's gridHeight — window.innerHeight
    // doesn't shrink when the on-screen keyboard opens, only
    // window.visualViewport.height does, which also fires its own resize
    // event on keyboard show/hide (plain "resize" doesn't reliably catch it
    // on iOS). Using plain innerHeight left real dead space behind the
    // keyboard on a real iPad.
    const vh = () => window.visualViewport?.height ?? window.innerHeight;
    // rAF-coalesced + change-guarded, same iPad fix as AssistantPage's
    // gridHeight — the on-screen keyboard fires a burst of resize events while
    // typing, and each naive recompute re-rendered the whole page per keystroke.
    let raf = 0;
    const recompute = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const next = Math.max(420, vh() - el.getBoundingClientRect().bottom - 32);
        setAreaHeight((prev) => (prev === next ? prev : next));
      });
    };
    recompute();
    window.addEventListener("resize", recompute);
    window.visualViewport?.addEventListener("resize", recompute);
    const ro = new ResizeObserver(recompute);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", recompute);
      window.visualViewport?.removeEventListener("resize", recompute);
      ro.disconnect();
    };
  }, []);

  if (loading) {
    return <AppLayout variant="wide"><LoadingState label="Loading this person's hub…" /></AppLayout>;
  }
  if (!client) {
    return (
      <AppLayout variant="wide">
        <EmptyState
          icon={User}
          title="Person not found"
          hint="This client hub may have moved or the link may be incomplete."
          action={<Button asChild variant="outline"><RouterLink to="/clients">Back to People</RouterLink></Button>}
        />
      </AppLayout>
    );
  }

  const selectConversationMobile = (cid: string) => { selectConversation(cid); setMobileShowList(false); };
  const startNewChatMobile = () => { startNewChat(); setMobileShowList(false); };
  const clientNameFor = () => client.name;

  return (
    // min-h-0 overrides AppLayout's default min-h-screen — same fix as
    // AssistantPage's Chat tab: this page's own areaHeight measurement
    // already keeps it at least viewport-filling, so the forced 100vh here
    // only ever added a few dozen px of extra outer scroll on top of the
    // chat/email pane's own internal scroll region.
    <AppLayout variant="wide" className="min-h-0">
      <div ref={aboveRef}>
        <PageHeader
          icon={User}
          title={client.name}
          subtitle={
            <span className="flex items-center gap-1.5">
              {client.practices.includes("kinesiology") && <Brain className="h-3.5 w-3.5 text-chart-purple" />}
              {client.practices.some((p) => p !== "kinesiology") && <Mic className="h-3.5 w-3.5 text-chart-destructive" />}
              {[client.email, client.phone].filter(Boolean).join(" · ") || "No contact details on file"}
            </span>
          }
          actions={
            <div className="flex items-center gap-2">
              <Button asChild variant="outline" size="sm" className="h-9 rounded-lg px-3.5 border-border text-[13px] font-medium gap-1.5">
                <RouterLink to="/assistant"><ArrowLeft className="h-3.5 w-3.5" /> Assistant</RouterLink>
              </Button>
              {client.practices.includes("kinesiology") && (
                <Button asChild variant="outline" size="sm" className="h-9 rounded-lg px-3.5 border-border text-[13px] font-medium gap-1.5">
                  <RouterLink to={`/clients/${client.id}`}><ExternalLink className="h-3.5 w-3.5" /> Clinical profile</RouterLink>
                </Button>
              )}
            </div>
          }
        />
        <div className="mt-6">
          <ClientSnapshotPanel
            clientId={client.id}
            clientName={client.name}
            isVoice={client.isVoice}
            email={client.email}
            practices={client.isVoice ? undefined : client.practices}
            onDraftRateEmail={(prompt) => handleSend(prompt)}
          />
        </div>
      </div>

      <div style={{ height: areaHeight ? `${areaHeight}px` : "calc(100vh - 300px)", minHeight: 420 }} className="flex flex-col">
        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-0 flex-1 min-h-0">
          <div className={cn("min-h-0 min-w-0", mobileShowList ? "flex" : "hidden", "md:flex")}>
            <ConversationList
              conversations={conversations}
              activeId={activeId}
              onSelect={selectConversationMobile}
              onNew={startNewChatMobile}
              onDelete={deleteConversation}
              clientNameFor={clientNameFor}
            />
          </div>
          <div className={cn("flex-col p-4 min-w-0 min-h-0", mobileShowList ? "hidden" : "flex", "md:flex")}>
            {/* One unified top bar: mobile back + thread name on the left, the
                AI Chat / Email Thread toggle on the right — matches the
                Assistant page's toolbar instead of a separate stacked row. */}
            <div className="flex items-center gap-2 pb-3">
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 md:hidden" onClick={() => setMobileShowList(true)} aria-label="Back to conversations" title="Back to conversations" >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <span className="text-[13px] font-semibold text-foreground truncate flex-1 md:hidden">Conversations with {client.name.split(" ")[0]}</span>
              <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-xl ml-auto" role="group" aria-label="Hub view">
                <button
                  type="button"
                  onClick={() => setViewMode("chat")}
                  aria-pressed={viewMode === "chat"}
                  className={cn("flex items-center gap-1.5 h-8 px-3 rounded-lg text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25", viewMode === "chat" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground")}
                >
                  <MessageCircle className="h-3.5 w-3.5" /> AI chat
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("email")}
                  aria-pressed={viewMode === "email"}
                  className={cn("flex items-center gap-1.5 h-8 px-3 rounded-lg text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25", viewMode === "email" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground")}
                >
                  <Mail className="h-3.5 w-3.5" /> Email thread
                </button>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 flex-col w-full max-w-[880px]">
              {/* This person's pencilled bookings still to confirm. */}
              <PendingBookingsPanel
                contained
                className="mb-3 shrink-0"
                clientId={isVoice ? null : client.id}
                email={isVoice && id ? emailFromVoiceStudentId(id) : doesLessons ? client.email : null}
              />
              {viewMode === "email" ? (
                <ClientEmailThread clientId={client.id} clientEmail={client.email} clientName={client.name} />
              ) : (
                <>
                  <MessageList
                    messages={messages}
                    isSending={isSending}
                    streamingContent={streamingText}
                    streamingStatus={statusText}
                    pendingDraft={pendingDraft}
                    onDraftSent={handleDraftSent}
                    onDraftDiscard={handleDraftDiscard}
                    pendingBookings={pendingBookings}
                    onBookingResolved={handleBookingResolved}
                    onSuggestion={handleSend}
                    onRetry={(cid, text) => handleSend(text, cid)}
                  />
                  {/* autoSend safe unconditionally here (unlike AssistantPage) —
                      this component doesn't render past the loading/not-found
                      guards above until `client` has already resolved, so
                      there's no async race to gate on. Same fix as
                      AssistantPage: a deep-linked "Book"/"Assistant" quick
                      action is already a complete instruction, so it sends
                      itself instead of waiting for a redundant manual Send. */}
                  <AssistantInput onSend={handleSend} disabled={isSending} initialValue={initialPrompt} autoSend={!!initialPrompt} />
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
