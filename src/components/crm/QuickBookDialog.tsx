import { useState, useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, addDays, parseISO } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { PRACTICE_TIMEZONE } from "@/utils/practice-time";
import { cn } from "@/lib/utils";
import { showSuccess, showError } from "@/utils/toast";
import { useAuth } from "@/components/AuthProvider";
import { CALCOM_CONFIG } from "@/config/integrations";
import {
  Loader2,
  Calendar,
  Clock,
  CalendarPlus,
  Mail,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { clickableProps } from "@/lib/a11y";

interface Slot {
  time: string;
  attendees?: number;
  bookingUid?: string | null;
}

interface QuickBookDialogProps {
  clientId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  prefillPrice?: number;
  rebookFrom?: string | null; // ISO datetime of the original lesson being rebooked
}

// Prices are driven by the actual Cal.com event types so every button maps to a real
// event type (previously [0,50,100] — $50 had no event type and crashed booking).
const PRICES = Array.from(new Set(CALCOM_CONFIG.EVENT_TYPES.map((t) => t.price))).sort((a, b) => a - b);

const QuickBookDialog = ({ clientId, open, onOpenChange, onSuccess, prefillPrice, rebookFrom }: QuickBookDialogProps) => {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [selectedPrice, setSelectedPrice] = useState(0);
  const [repeat, setRepeat] = useState<"none" | "weekly" | "fortnightly">("none");
  const [repeatCount, setRepeatCount] = useState(4);
  const [sendOnboarding, setSendOnboarding] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"idle" | "calcom" | "email">("idle");
  const [conflictError, setConflictError] = useState<string | null>(null);

  const { data: clientInfo } = useQuery({
    queryKey: ["quick-book-client", clientId],
    queryFn: async () => {
      const { data } = await supabase
        .from("clients")
        .select("id, name, standard_rate")
        .eq("id", clientId!)
        .single();
      return data ?? null;
    },
    enabled: open && !!clientId,
    staleTime: 60_000,
  });

  const clientRate = clientInfo?.standard_rate ?? null;

  useEffect(() => {
    if (!open) {
      setSelectedDate(null);
      setSelectedSlot(null);
      setSelectedPrice(0);
      setRepeat("none");
      setRepeatCount(4);
      setSendOnboarding(true);
      setSubmitting(false);
      setSyncStatus("idle");
      setConflictError(null);
    } else if (prefillPrice !== undefined) {
      setSelectedPrice(prefillPrice);
      setSendOnboarding(prefillPrice > 0);
    } else if (clientRate !== null) {
      setSelectedPrice(clientRate);
      setSendOnboarding(clientRate > 0);
    }
  }, [open, prefillPrice, clientRate]);

  const { data: slotsData, isLoading: slotsLoading, error: slotsError } = useQuery({
    queryKey: ["quick-book-slots", clientId],
    queryFn: async () => {
      const res = await supabase.functions.invoke("get-calcom-slots", {
        body: {
          start: new Date().toISOString(),
          end: addDays(new Date(), 365).toISOString(),
          eventTypeId: CALCOM_CONFIG.DEFAULT_EVENT_TYPE_ID,
          timeZone: PRACTICE_TIMEZONE,
        },
      });
      if (res.error) throw res.error;
      return res.data;
    },
    enabled: open && !!clientId,
    staleTime: 30_000,
  });

  const slotsByDate: Record<string, Slot[]> = useMemo(() => slotsData?.data || {}, [slotsData]);

  const availableDates = useMemo(() => {
    return Object.keys(slotsByDate)
      .filter((key) => slotsByDate[key].length > 0)
      .map((key) => parseISO(key))
      .sort((a, b) => a.getTime() - b.getTime());
  }, [slotsByDate]);

  useEffect(() => {
    if (availableDates.length > 0 && !selectedDate) {
      setSelectedDate(availableDates[0]);
    }
  }, [availableDates, selectedDate]);

  const currentSlots = selectedDate
    ? (slotsByDate[format(selectedDate, "yyyy-MM-dd")] || [])
    : [];

  // Rebook recurring slots: same day-of-week + time for next 3 weeks
  const rebookInfo = useMemo(() => {
    if (!rebookFrom) return null;
    const d = new Date(rebookFrom);
    return {
      weekday: d.getDay(),
      timeLabel: format(d, "h:mm a"),
      label: format(d, "EEEE h:mm a"),
    };
  }, [rebookFrom]);

  const rebookSlots = useMemo(() => {
    if (!rebookInfo || !rebookFrom) return [];
    const origTimeStr = rebookInfo.timeLabel;
    const origWeekday = rebookInfo.weekday;
    const today = new Date();
    const results: { date: Date; time: string; available: boolean }[] = [];
    let count = 0;
    for (let i = 1; i <= 28 && count < 3; i++) {
      const next = addDays(today, i);
      if (next.getDay() !== origWeekday) continue;
      const dateKey = format(next, "yyyy-MM-dd");
      const daySlots = slotsByDate[dateKey];
      if (!daySlots || daySlots.length === 0) {
        results.push({ date: next, time: "", available: false });
      } else {
        const match = daySlots.find((s) => format(parseISO(s.time), "h:mm a") === origTimeStr);
        results.push({ date: next, time: match?.time || daySlots[0].time, available: !!match });
      }
      count++;
    }
    return results;
  }, [rebookInfo, rebookFrom, slotsByDate]);

  const priceEventType = CALCOM_CONFIG.EVENT_TYPES.find((t) => t.price === selectedPrice);

  const priceOptions = useMemo(() => {
    const options: { price: number; label: string; sublabel: string }[] = [];
    if (clientRate !== null) {
      options.push({
        price: clientRate,
        label: clientRate === 0 ? "Free" : `$${clientRate}`,
        sublabel: clientRate === 0 ? "No charge" : "Current rate",
      });
    }
    PRICES.forEach((p) => {
      if (p === clientRate) return;
      options.push({
        price: p,
        label: p === 0 ? "Free" : `$${p}`,
        sublabel: p === 0 ? "No charge" : "Paid session",
      });
    });
    return options;
  }, [clientRate]);

  const handleBook = async () => {
    if (!session?.user?.id || !clientId || !selectedSlot || !selectedDate) return;

    setSubmitting(true);
    setConflictError(null);

    const eventTypeId = priceEventType?.id ?? CALCOM_CONFIG.DEFAULT_EVENT_TYPE_ID;
    const seriesId = repeat !== "none" ? crypto.randomUUID() : undefined;
    const totalOccurrences = repeat !== "none" ? repeatCount : 1;
    const stepDays = repeat === "fortnightly" ? 14 : 7;

    const origTimeLabel = format(parseISO(selectedSlot.time), "h:mm a");

    const occurrences: { date: Date; slot: Slot | null }[] = [];
    for (let i = 0; i < totalOccurrences; i++) {
      const occDate = i === 0 ? selectedDate : new Date(selectedDate.getTime() + i * stepDays * 24 * 60 * 60 * 1000);
      const dateKey = format(occDate, "yyyy-MM-dd");
      const daySlots = slotsByDate[dateKey] || [];
      const match = i === 0
        ? selectedSlot
        : daySlots.find((s) => format(parseISO(s.time), "h:mm a") === origTimeLabel) || null;
      occurrences.push({ date: occDate, slot: match });
    }

    const missingDates = occurrences.filter((o) => !o.slot).map((o) => format(o.date, "MMM d"));
    if (missingDates.length > 0) {
      setConflictError(`No available slot at ${origTimeLabel} on: ${missingDates.join(", ")}. Pick a different repeat count or time.`);
      setSubmitting(false);
      return;
    }

    try {
      let lastAppointmentId: string | null = null;
      const clientName = clientInfo?.name || "Unknown Client";

      for (let i = 0; i < occurrences.length; i++) {
        const occ = occurrences[i];
        const occDate = occ.date;
        const occSlot = occ.slot!;
        let calcomId: string | null = null;
        const sessionLabel = `${clientName} — Kinesiology (${format(occDate, "MMM d, yyyy")})`;

        if (selectedPrice > 0) {
          setSyncStatus("calcom");
          const { data: calcomData, error: invokeError } = await supabase.functions.invoke("create-calcom-booking", {
            body: {
              clientId,
              startTime: occSlot.time,
              eventTypeId,
              title: sessionLabel,
              notes: seriesId ? `Series ${seriesId.slice(0, 8)} · ${i + 1}/${totalOccurrences}` : "",
              is_paid: selectedPrice > 0,
            },
          });

          if (invokeError) throw invokeError;
          calcomId = calcomData?.uid || calcomData?.bookingId || null;
        }

        setSyncStatus("idle");
        const { data: newApp, error: dbError } = await supabase
          .from("appointments")
          .upsert({
            user_id: session.user.id,
            client_id: clientId,
            date: occSlot.time,
            tag: "Kinesiology",
            status: "Scheduled",
            is_paid: selectedPrice > 0,
            calcom_booking_id: calcomId,
            calcom_event_type_id: priceEventType?.id ? parseInt(priceEventType.id, 10) : null,
            price_amount: selectedPrice,
            price_currency: "AUD",
            send_onboarding: sendOnboarding && i === 0,
            name: sessionLabel,
            series_id: seriesId || null,
            series_frequency: seriesId ? repeat : null,
            series_occurrence: seriesId ? i + 1 : null,
            series_total: seriesId ? totalOccurrences : null,
          }, { onConflict: calcomId ? "calcom_booking_id" : "id" })
          .select("id")
          .single();

        if (dbError) throw dbError;
        if (i === 0) lastAppointmentId = newApp?.id ?? null;
      }

      if (sendOnboarding && lastAppointmentId) {
        setSyncStatus("email");
        await supabase.functions.invoke("send-manual-onboarding", {
          body: { clientId, appointmentId: lastAppointmentId, force: true },
        });
      }

      const msg = repeat !== "none"
        ? `Recurring series booked — ${totalOccurrences} sessions scheduled.`
        : sendOnboarding
          ? "Session booked and onboarding email sent!"
          : "Appointment scheduled.";
      showSuccess(msg);
      queryClient.invalidateQueries({ queryKey: ["client-appointments"] });
      onSuccess();
    } catch (err: any) {
      const msg = err.message || "";
      if (msg.includes("Conflict") || msg.includes("available") || msg.includes("booking")) {
        setConflictError(msg);
      } else {
        showError(msg || "Failed to save appointment");
      }
    } finally {
      setSubmitting(false);
      setSyncStatus("idle");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] rounded-xl p-0 mx-4 w-[calc(100%-2rem)] flex flex-col max-h-[90vh] bg-background">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-border shrink-0">
          <DialogHeader>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 text-primary-strong flex items-center justify-center shrink-0">
                <CalendarPlus size={18} strokeWidth={1.85} />
              </div>
              <div className="flex-1 min-w-0">
                <DialogTitle className="text-xl font-serif font-medium tracking-tight">Quick book session</DialogTitle>
                <DialogDescription className="text-muted-foreground text-[13px]">
                  Schedule a new appointment
                </DialogDescription>
              </div>
              {rebookSlots.length > 0 && (
                <div className="shrink-0 space-y-1.5">
                  <p className="text-[11px] font-medium text-muted-foreground text-right">{rebookInfo!.label}</p>
                  <div className="flex gap-1">
                    {rebookSlots.map((rs, idx) => (
                      <button
                        key={rs.date.toISOString()}
                        onClick={() => {
                          if (!rs.available || !rs.time) return;
                          const match = { time: rs.time } as Slot;
                          setSelectedDate(rs.date);
                          setSelectedSlot(match);
                          setConflictError(null);
                        }}
                        disabled={!rs.available}
                        title={format(rs.date, "EEEE, MMMM d, yyyy")}
                        className={cn(
                          "px-2 py-1 rounded-lg text-[11px] font-medium transition-colors tabular-nums",
                          rs.available
                            ? "bg-primary/10 text-primary-strong border border-primary/20 hover:bg-primary/15 cursor-pointer"
                            : "bg-muted text-muted-foreground border border-border cursor-default"
                        )}
                      >
                        {idx === 0 ? "Next" : `${idx + 1}wk`}{" "}
                        {rs.available ? format(parseISO(rs.time), "MMM d · h:mm a") : format(rs.date, "MMM d")}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </DialogHeader>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-6 py-5">
          {slotsLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="animate-spin text-primary" size={20} />
                <p className="text-[13px] font-medium text-muted-foreground">Loading availability…</p>
              </div>
            </div>
          ) : slotsError ? (
            <div className="text-center py-10">
              <p className="text-[13px] font-medium text-destructive">Failed to load availability</p>
              <p className="text-[11px] text-muted-foreground mt-1">Please try again.</p>
            </div>
          ) : availableDates.length > 0 ? (
            <>
              {/* Date chips */}
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-muted-foreground">Available days</p>
                <div className="flex gap-2 pb-2 overflow-x-auto">
                  {availableDates.map((date) => (
                    <button
                      key={date.toISOString()}
                      onClick={() => { setSelectedDate(date); setSelectedSlot(null); setConflictError(null); }}
                      className={cn(
                        "flex flex-col items-center justify-center min-w-[64px] h-16 rounded-xl border transition-colors shrink-0",
                        selectedDate?.getTime() === date.getTime()
                          ? "bg-primary border-primary text-primary-foreground"
                          : "bg-card border-border text-foreground hover:border-primary/40"
                      )}
                    >
                      <span className="text-[11px] font-medium opacity-70">{format(date, "EEE")}</span>
                      <span className="text-[18px] font-medium leading-tight tabular-nums">{format(date, "d")}</span>
                      <span className="text-[11px] font-medium opacity-70">{format(date, "MMM")}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Time slots */}
              {selectedDate && (
                <div className="space-y-2 animate-in fade-in duration-300 mt-5">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      Pick a start time — sessions run ~60m
                    </p>
                    <span className="text-[11px] font-medium text-primary-strong bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-md tabular-nums">
                      {currentSlots.length} slot{currentSlots.length !== 1 ? "s" : ""}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {currentSlots.map((slot) => {
                      const time = format(parseISO(slot.time), "h:mm a");
                      const isSelected = selectedSlot?.time === slot.time;
                      return (
                        <button
                          key={slot.time}
                          onClick={() => { setSelectedSlot(slot); setConflictError(null); }}
                          className={cn(
                            "flex h-10 items-center justify-center gap-2 rounded-lg border text-[13px] font-medium transition-colors group",
                            isSelected
                              ? "bg-primary border-primary text-primary-foreground"
                              : "bg-card border-border text-foreground hover:bg-primary/10 hover:border-primary/30"
                          )}
                        >
                          <Clock size={13} className={cn("shrink-0", isSelected ? "opacity-100" : "opacity-50 group-hover:opacity-100 transition-opacity")} />
                          {time}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Conflict error */}
              {conflictError && (
                <div className="mt-4 flex items-start gap-2.5 bg-destructive/10 border border-destructive/20 text-destructive-strong p-3 rounded-lg text-[13px] font-medium">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <span>{conflictError}</span>
                </div>
              )}

              {/* Session Price */}
              {selectedSlot && (
                <div className="space-y-2 animate-in fade-in duration-300 mt-5">
                  <p className="text-[11px] font-medium text-muted-foreground">Session price</p>
                  <div className="grid grid-cols-3 gap-2">
                    {priceOptions.map((opt) => {
                      const isCurrentRate = opt.sublabel === "Current rate";
                      const isSelected = selectedPrice === opt.price;
                      return (
                        <button
                          key={opt.price}
                          type="button"
                          onClick={() => { setSelectedPrice(opt.price); setSendOnboarding(opt.price > 0); }}
                          className={cn(
                            "flex flex-col items-center justify-center p-3 rounded-xl border transition-colors relative",
                            isSelected
                              ? "bg-primary border-primary text-primary-foreground"
                              : "bg-card border-border text-foreground hover:border-primary/40"
                          )}
                        >
                          {isCurrentRate && !isSelected && (
                            <span className="absolute -top-2 right-2 bg-primary/10 text-primary-strong border border-primary/20 text-[11px] font-medium px-1.5 py-0.5 rounded-md">
                              Rate
                            </span>
                          )}
                          {isCurrentRate && isSelected && (
                            <Sparkles size={12} className="absolute top-2 right-2 opacity-70" />
                          )}
                          <span className="text-[15px] font-semibold tabular-nums">{opt.label}</span>
                          <span className="text-[11px] font-medium opacity-75">
                            {opt.sublabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Repeat */}
              {selectedSlot && (
                <div className="space-y-2 animate-in fade-in duration-300 mt-5">
                  <p className="text-[11px] font-medium text-muted-foreground">Repeat</p>
                  <div className="flex gap-2">
                    {(["none", "weekly", "fortnightly"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRepeat(r)}
                        className={cn(
                          "flex-1 h-9 rounded-lg text-[13px] font-medium transition-colors border",
                          repeat === r
                            ? "bg-primary border-primary text-primary-foreground"
                            : "bg-card border-border text-foreground hover:border-primary/40"
                        )}
                      >
                        {r === "none" ? "No repeat" : r === "weekly" ? "Weekly" : "Fortnightly"}
                      </button>
                    ))}
                  </div>
                  {repeat !== "none" && (
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-[11px] font-medium text-muted-foreground">For</span>
                      <select
                        value={repeatCount}
                        onChange={(e) => setRepeatCount(Number(e.target.value))}
                        className="h-9 px-2 rounded-lg border border-border bg-card text-[16px] sm:text-[13px] font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
                      >
                        {Array.from({ length: 24 }, (_, i) => i + 2).map((n) => (
                          <option key={n} value={n}>
                            {n} sessions ({n * (repeat === "fortnightly" ? 14 : 7)} weeks)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              {/* Send Onboarding Email */}
              {selectedSlot && (
                <div
                  {...clickableProps(() => setSendOnboarding(!sendOnboarding))}
                  className={cn(
                    "flex flex-row items-center justify-between gap-3 rounded-xl border p-4 transition-colors cursor-pointer mt-5",
                    sendOnboarding ? "bg-primary/10 border-primary/25" : "bg-card border-border hover:border-primary/40"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center transition-colors", sendOnboarding ? "bg-primary/15 text-primary-strong" : "bg-muted text-muted-foreground")}>
                      <Mail size={16} />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-[13px] font-semibold text-foreground">Send onboarding + payment email</p>
                      <p className="text-[11px] text-muted-foreground">{selectedPrice > 0 ? "Emails intake form + Stripe payment link" : "Emails the intake form"}</p>
                    </div>
                  </div>
                  <div className={cn("w-5 h-5 rounded-md border flex items-center justify-center transition-colors shrink-0", sendOnboarding ? "bg-primary border-primary" : "border-border")}>
                    {sendOnboarding && <CheckCircle2 size={14} className="text-primary-foreground" />}
                  </div>
                </div>
              )}

              {/* Book button */}
              {selectedSlot && (
                <Button
                  onClick={handleBook}
                  disabled={submitting}
                  className="w-full h-10 rounded-lg text-[13px] font-medium mt-5"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={16} className="mr-2 animate-spin" />
                      {syncStatus === "calcom" ? "Syncing Cal.com…" : syncStatus === "email" ? "Sending onboarding…" : "Saving…"}
                    </>
                  ) : (
                    <>
                      <Calendar size={16} className="mr-2" />
                      {repeat !== "none" ? `Schedule ${repeatCount} sessions` : "Schedule appointment"}
                    </>
                  )}
                </Button>
              )}
            </>
          ) : (
            <div className="text-center py-12 px-6">
              <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mx-auto mb-3">
                <Clock size={20} className="text-muted-foreground" />
              </div>
              <p className="text-[13px] font-medium text-foreground">No available slots</p>
              <p className="text-[11px] text-muted-foreground mt-1">Try a different date range or check back later.</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default QuickBookDialog;
