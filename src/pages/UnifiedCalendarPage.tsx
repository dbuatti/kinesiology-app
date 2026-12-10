import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  Clock,
  ChevronLeft,
  ChevronRight,
  Loader2,
  ExternalLink,
  Mic,
  User,
  RotateCcw,
  Plus,
  BookOpen,
  Search,
  CheckCircle2,
  CreditCard,
  Circle,
  Gift,
  Bell,
} from "lucide-react";
import {
  format,
  addMonths,
  subMonths,
  addWeeks,
  subWeeks,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  isSameMonth,
  isSameDay,
  eachDayOfInterval,
  isToday,
  parseISO,
  isValid,
  setHours,
  setMinutes,
} from "date-fns";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import AppLayout from "@/components/crm/AppLayout";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import PageHeader from "@/components/shared/PageHeader";
import OverflowMenu from "@/components/shared/OverflowMenu";
import WeeklyTimeGrid, { CalendarEvent, calcSummary, EarningsPanel } from "@/components/crm/WeeklyTimeGrid";
import WeekByWeekOverview from "@/components/crm/WeekByWeekOverview";
import BookingsList, { type BookingListItem } from "@/components/crm/BookingsList";
import SimpleBookDialog from "@/components/crm/SimpleBookDialog";
import QuickBookDialog from "@/components/crm/QuickBookDialog";
import ShareAvailabilityButton from "@/components/crm/ShareAvailabilityButton";
import CalendarReminderPanel from "@/components/crm/CalendarReminderPanel";
import { useEventPricing } from "@/hooks/useEventPricing";
import { supabase } from "@/integrations/supabase/client";
import { CALCOM_CONFIG } from "@/config/integrations";
import { cn } from "@/lib/utils";
import { showSuccess, showError } from "@/utils/toast";
import { useAuth } from "@/components/AuthProvider";
import { convertVoiceToAppointment } from "@/utils/voiceToFnh";
import {
  buildCalendarItems,
  fetchVoiceLessons,
  fetchKinesiologyAppts,
  fetchVoiceBookings,
  type CalendarItem,
} from "@/lib/calendarItems";

function parseTimeToEvent(item: CalendarItem): CalendarEvent | null {
  const timeStr = item.time || "";
  const startMatch = timeStr.match(/^(\d+):(\d+)\s*(AM|PM)/i);
  if (!startMatch) return null;
  let startH = parseInt(startMatch[1]);
  const startM = parseInt(startMatch[2]);
  if (startMatch[3].toUpperCase() === "PM" && startH !== 12) startH += 12;
  if (startMatch[3].toUpperCase() === "AM" && startH === 12) startH = 0;

  let endH: number;
  let endM: number;
  const endMatch = timeStr.match(/–\s*(\d+):(\d+)\s*(AM|PM)/i);
  if (endMatch) {
    endH = parseInt(endMatch[1]);
    endM = parseInt(endMatch[2]);
    if (endMatch[3].toUpperCase() === "PM" && endH !== 12) endH += 12;
    if (endMatch[3].toUpperCase() === "AM" && endH === 12) endH = 0;
  } else {
    const nameLower = (item.title || "").toLowerCase();
    const is45 = /45\s*min|45min|45m/.test(nameLower) || /\b45\b/.test(nameLower);
    const durMin = is45 ? 45 : 60;
    endH = startH + Math.floor((startM + durMin) / 60);
    endM = (startM + durMin) % 60;
  }

  const itemDate = new Date(item.date);
  if (!isValid(itemDate)) return null;

  return {
    id: item.id,
    dayIndex: itemDate.getDay(),
    startMin: startH * 60 + startM,
    endMin: endH * 60 + endM,
    title: item.subtitle || item.title,
    subtitle: item.time,
    url: item.url,
    variant: item.source === "voice" ? "voice" as const : "kinesiology" as const,
    priceAmount: item.priceAmount ?? null,
    standardRate: item.standardRate ?? null,
    clientId: item.clientId ?? null,
  };
}

/** Supabase PostgrestErrors are plain objects with a message, not Error instances. */
const errorMessage = (err: unknown, fallback: string): string => {
  if (err instanceof Error) return err.message || fallback;
  if (typeof err === "object" && err !== null && "message" in err) {
    const m = (err as { message: unknown }).message;
    if (typeof m === "string" && m) return m;
  }
  return fallback;
};

// Bookable services for the slot-click flow (Week/Overview calendars).
const SLOT_SERVICES = [
  { key: "voice60", group: "Voice", label: "Voice & Piano — 60 min", kind: "voice", duration: "60" },
  { key: "voice45", group: "Voice", label: "Voice & Piano — 45 min", kind: "voice", duration: "45" },
  { key: "voice30", group: "Voice", label: "Voice & Piano — 30 min", kind: "voice", duration: "30" },
  { key: "fnhCurrent", group: "FNH", label: "Current rate", kind: "fnh", eventTypeId: "4279898" as const, price: undefined as number | undefined },
  { key: "fnhNew", group: "FNH", label: "New client · $95", kind: "fnh", eventTypeId: "8072389" as const, price: 95 },
  { key: "fnhFree", group: "FNH", label: "FNH Community · Free", kind: "fnh", eventTypeId: "5927215" as const, price: 0 },
] as const;

const UnifiedCalendarPage = () => {
  const navigate = useNavigate();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [viewMode, setViewMode] = useState<"list" | "month" | "week" | "overview">("list");
  const [weekStart, setWeekStart] = useState(startOfWeek(new Date()));
  const [bookSlot, setBookSlot] = useState<{ date: Date; hour: number } | null>(null);
  const [bookClient, setBookClient] = useState<string | null>(null);
  // One-stop "New Booking" entry points
  const [voiceBookOpen, setVoiceBookOpen] = useState(false);
  const [voicePrefillDuration, setVoicePrefillDuration] = useState<string>("60");
  const [voicePrefillDate, setVoicePrefillDate] = useState<string | undefined>(undefined);
  const [voicePrefillTime, setVoicePrefillTime] = useState<string | undefined>(undefined);
  const [fnhPickOpen, setFnhPickOpen] = useState(false);
  const [fnhClientId, setFnhClientId] = useState<string | null>(null);
  const [fnhPrefillPrice, setFnhPrefillPrice] = useState<number>(95);
  const [fnhClientSearch, setFnhClientSearch] = useState("");
  const [rebookFrom, setRebookFrom] = useState<string | null>(null);
  const [remindersOpen, setRemindersOpen] = useState(false);
  // Slot-click flow (Week/Overview): chosen service for the clicked slot
  const [bookSvc, setBookSvc] = useState<string | null>(null);
  const [bookClientSearch, setBookClientSearch] = useState("");

  const openVoiceBooking = (duration: string, date?: string, time?: string) => {
    setVoicePrefillDuration(duration);
    setVoicePrefillDate(date);
    setVoicePrefillTime(time);
    setVoiceBookOpen(true);
  };

  const handleNewBooking = (service: string) => {
    if (service === "voice60") openVoiceBooking("60");
    else if (service === "voice45") openVoiceBooking("45");
    else if (service === "voice30") openVoiceBooking("30");
    else if (service === "fnhStandard") { setFnhPrefillPrice(95); setFnhPickOpen(true); }
    else if (service === "fnhFull") { setFnhPrefillPrice(100); setFnhPickOpen(true); }
    else if (service === "fnhFree") { setFnhPrefillPrice(0); setFnhPickOpen(true); }
  };

  const handleRebook = (item: BookingListItem) => {
    if (item.source === "voice") {
      openVoiceBooking("60");
    } else if (item.clientId) {
      setFnhPrefillPrice(95);
      setFnhClientId(item.clientId);
      setRebookFrom(item.datetime || null);
    }
  };

  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const nextWeek = () => setWeekStart(addWeeks(weekStart, 1));
  const prevWeek = () => setWeekStart(subWeeks(weekStart, 1));
  const goToToday = () => {
    setCurrentMonth(new Date());
    setWeekStart(startOfWeek(new Date()));
  };

 const monthStart = startOfMonth(currentMonth);
 const monthEnd = endOfMonth(monthStart);
 const startDate = startOfWeek(monthStart);
 const endDate = endOfWeek(monthEnd);

 // Generous window: ~3 months of past + ~6 months ahead of the visible month,
 // so far-future bookings (e.g. a session booked for October while viewing
 // August) still show in the default List view, which has no month navigation.
 const fetchStart = subMonths(startDate, 3).toISOString();
 const fetchEnd = addMonths(endDate, 6).toISOString();

 const { data: voiceLessons, isLoading: voiceLoading, isError: voiceError, refetch: refetchVoice } = useQuery({
 queryKey: ["unified-voice-lessons", currentMonth.toISOString()],
 queryFn: fetchVoiceLessons,
 staleTime: 60_000,
 });

 const { data: kinesiologyAppts, isLoading: kinesiologyLoading, isError: kinesiologyError, refetch: refetchKinesiology } = useQuery({
 queryKey: ["unified-kinesiology-appts", currentMonth.toISOString()],
 queryFn: () => fetchKinesiologyAppts(fetchStart, fetchEnd),
  staleTime: 60_000,
  });

  // Voice bookings carry the Cal.com uid + Notion ids needed for cancel/reschedule.
  const { data: voiceBookings, refetch: refetchVoiceBookings } = useQuery({
    queryKey: ["unified-voice-bookings"],
    queryFn: fetchVoiceBookings,
    staleTime: 60_000,
  });

  // Voice prices come from the editable event_pricing table (Settings → Pricing),
  // kept separate from the client rate ladder used for FNH.
  const { priceFor, pricing } = useEventPricing();

  const { session } = useAuth();
  const queryClient = useQueryClient();

  const { data: clients } = useQuery({
    queryKey: ["overview-clients"],
    queryFn: async () => {
      const { data } = await supabase
        .from("clients")
        .select("id, name, is_practitioner, standard_rate")
        .eq("is_practitioner", false)
        .order("name", { ascending: true });
      return data || [];
    },
    staleTime: 300_000,
  });

  const bookMutation = useMutation({
    mutationFn: async ({ clientId, date, eventTypeId, price }: { clientId: string; date: Date; eventTypeId?: string; price?: number }) => {
      const isoTime = date.toISOString();
      // Use the price/event type chosen in the slot dialog; fall back to the
      // client's standing rate (then $50) when not specified.
      const client = (clients || []).find((c) => c.id === clientId);
      const clientName = client?.name || "Unknown Client";
      const rate = price !== undefined ? price : (client?.standard_rate ?? 50);
      const isPaidSession = rate > 0;
      const sessionLabel = `${clientName} — Kinesiology (${format(date, "MMM d, yyyy")})`;
      const { data: calcomData, error: invokeError } = await supabase.functions.invoke(
        "create-calcom-booking",
        {
          body: {
            clientId,
            startTime: isoTime,
            eventTypeId: eventTypeId || CALCOM_CONFIG.DEFAULT_EVENT_TYPE_ID,
            title: sessionLabel,
            notes: "",
            is_paid: isPaidSession,
          },
        }
      );
      if (invokeError) throw invokeError;
      const calcomId = calcomData?.uid || calcomData?.bookingId || null;
      const { data: newApp, error: dbError } = await supabase
        .from("appointments")
        .upsert({
          user_id: session?.user?.id,
          client_id: clientId,
          date: isoTime,
          tag: "Kinesiology",
          status: "Scheduled",
          is_paid: isPaidSession,
          calcom_booking_id: calcomId,
          calcom_event_type_id: eventTypeId ? parseInt(eventTypeId, 10) : (CALCOM_CONFIG.DEFAULT_EVENT_TYPE_ID ? parseInt(CALCOM_CONFIG.DEFAULT_EVENT_TYPE_ID, 10) : null),
          price_amount: rate,
          price_currency: "AUD",
          name: sessionLabel,
        }, { onConflict: calcomId ? "calcom_booking_id" : "id" })
        .select("id")
        .single();
      if (dbError) throw dbError;
      // Send payment link for paid sessions. Only include intake CTA if client
      // hasn't already submitted it (the edge function checks isIntakeFormFilled).
      if (isPaidSession && newApp?.id) {
        try {
          await supabase.functions.invoke("send-manual-onboarding", {
            body: { clientId, appointmentId: newApp.id, force: true },
          });
        } catch (err) {
          console.error("Failed to send payment email:", err);
        }
      }
      return newApp;
    },
    onSuccess: () => {
      showSuccess("Session booked & payment link sent.");
      queryClient.invalidateQueries({ queryKey: ["unified-kinesiology-appts"] });
      refetchKinesiology();
      setBookSlot(null);
      setBookClient(null);
      setBookSvc(null);
    },
    onError: (err: Error) => {
      showError(err.message || "Failed to book session");
    },
  });

  const [voiceBusyId, setVoiceBusyId] = useState<string | null>(null);

  const refreshVoiceData = () => {
    refetchVoice();
    refetchVoiceBookings();
    queryClient.invalidateQueries({ queryKey: ["unified-kinesiology-appts"] });
    refetchKinesiology();
  };

  // Manually record/clear a voice lesson payment (writes Notion Payment +
  // voice_bookings.status, so it works even without a linked booking row).
  const handleVoiceMarkPaid = async (item: CalendarItem, paid: boolean) => {
    setVoiceBusyId(item.id);
    try {
      const { error } = await supabase.functions.invoke("voice-mark-paid", {
        body: {
          lessonId: item.lessonId,
          notionLessonId2: item.notionLessonId2,
          calcomBookingId: item.calcomUid,
          paid,
        },
      });
      if (error) throw error;
      showSuccess(paid ? "Marked as paid." : "Marked as unpaid.");
      refreshVoiceData();
    } catch (err) {
      showError(errorMessage(err, "Failed to update payment status"));
    } finally {
      setVoiceBusyId(null);
    }
  };

  const handleVoicePaymentLink = async (item: CalendarItem) => {
    setVoiceBusyId(item.id);
    try {
      const res = await supabase.functions.invoke("voice-payment-link", {
        body: {
          amount: (item.amount ?? 95) * 100, // voice-payment-link expects cents
          lessonTitle: item.title,
          lessonId: item.lessonId,
          email: item.studentEmail || undefined,
          studentName: item.studentName || undefined,
        },
      });
      if (res.error) throw res.error;
      if (res.data?.url) {
        await navigator.clipboard.writeText(res.data.url).catch(() => {});
        showSuccess("Payment link created & copied to clipboard.");
      } else {
        showSuccess("Payment link created.");
      }
    } catch (err) {
      showError(errorMessage(err, "Failed to create payment link"));
    } finally {
      setVoiceBusyId(null);
    }
  };

  const handleVoiceConvert = async (item: CalendarItem) => {
    if (!session?.user?.id) return;
    setVoiceBusyId(item.id);
    try {
      await convertVoiceToAppointment(
        {
          studentEmail: item.studentEmail,
          studentName: item.studentName,
          title: item.title,
          datetime: item.datetime,
          date: item.date,
          amount: item.amount,
          paid: item.paid,
        },
        session.user.id
      );
      showSuccess("Converted to an FNH appointment.");
      queryClient.invalidateQueries({ queryKey: ["unified-kinesiology-appts"] });
      refetchKinesiology();
    } catch (err) {
      showError(errorMessage(err, "Failed to convert"));
    } finally {
      setVoiceBusyId(null);
    }
  };

  // The canonical merge lives in src/lib/calendarItems.ts (shared with Today).
  const calendarItems: CalendarItem[] = useMemo(
    () => buildCalendarItems({ voiceLessons, voiceBookings, kinesiologyAppts, priceFor, practitionerEmail: session?.user?.email }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [voiceLessons, kinesiologyAppts, voiceBookings, pricing, session],
  );

    // Voice lessons for the Week Overview, derived from the canonical merge so
    // fallback voice_bookings (no matching Notion page, e.g. Anah) appear too —
    // same layered dedup as List/Month. CalendarItem.time is already localised,
    // and formatVoiceTime is idempotent on a TZ-free "h:mm a – h:mm a" string.
    const overviewVoiceLessons = useMemo(() => {
    return (calendarItems || [])
    .filter((i) => i.source === "voice" && !i.cancelled)
    .map((i) => ({
    id: i.id,
    notionUrl: i.notionLink ?? i.url,
    name: i.title,
    date: i.date,
    time: i.time,
    studentName: i.studentName ?? i.subtitle,
    studentEmail: i.studentEmail ?? null,
    cost: i.isFree ? 0 : (i.amount ?? null),
    priceAmount: i.isFree ? 0 : (i.amount ?? null),
    }));
    }, [calendarItems]);

    // Income/payment summary for the visible month (used in the Month header).
   const monthSummary = useMemo(() => {
      let voiceIncome = 0, fnhIncome = 0, collected = 0, outstanding = 0, free = 0;
      const ms = startOfMonth(currentMonth);
      const me = endOfMonth(currentMonth);
      for (const i of calendarItems) {
        if (i.cancelled) continue;
        const d = parseISO(i.date);
        if (!isValid(d)) continue;
        if (d < ms || d > me) continue;
        const amt = i.isFree ? 0 : (i.amount ?? 0);
        if (i.source === "voice") voiceIncome += amt; else fnhIncome += amt;
        if (i.isFree) free++;
        else if (i.paid) collected += amt;
        else outstanding += amt;
      }
      return { voiceIncome, fnhIncome, collected, outstanding, free, total: voiceIncome + fnhIncome };
    }, [calendarItems, currentMonth]);

    // Count of non-cancelled bookings in the visible month (Month view header).
    // Uses the same filter as monthSummary — not the whole fetch window.
    const monthItemCount = useMemo(() => {
      let count = 0;
      for (const i of calendarItems) {
        if (i.cancelled) continue;
        const d = parseISO(i.date);
        if (!isValid(d)) continue;
        if (d >= monthStart && d <= monthEnd) count++;
      }
      return count;
    }, [calendarItems, monthStart, monthEnd]);

  const weeklyEvents: CalendarEvent[] = useMemo(() => {
  const ws = startOfWeek(weekStart);
  const we = endOfWeek(weekStart);
  return calendarItems
    .filter((item) => !item.cancelled && item.time && isValid(new Date(item.date)) && new Date(item.date) >= ws && new Date(item.date) <= we)
    .map(parseTimeToEvent)
    .filter((e): e is CalendarEvent => e !== null);
  }, [calendarItems, weekStart]);

  const monthlyEvents: CalendarEvent[] = useMemo(() => {
    return calendarItems
      .filter((item) => !item.cancelled && item.time && isValid(new Date(item.date)) && new Date(item.date) >= monthStart && new Date(item.date) <= monthEnd)
      .map(parseTimeToEvent)
      .filter((e): e is CalendarEvent => e !== null);
  }, [calendarItems, monthStart, monthEnd]);

  const monthlySummary = useMemo(
    () => calcSummary(monthlyEvents, 95, 50),
    [monthlyEvents]
  );

  const getItemsForDay = (day: Date) =>
  calendarItems.filter((item) => !item.cancelled && isValid(new Date(item.date)) && isSameDay(new Date(item.date), day));

 const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });
 const isLoading = voiceLoading || kinesiologyLoading;
 const hasError = voiceError || kinesiologyError;
 const hasVisibleItems = calendarDays.some((day) => getItemsForDay(day).length > 0);

 if (hasError) {
 return (
 <AppLayout variant="workspace">
 <div className="space-y-6">
 <PageHeader
 title="Calendar"
 subtitle="Kinesiology appointments and voice lessons at a glance."
            icon={CalendarIcon}
            />
 <div className="py-24 flex flex-col items-center justify-center gap-3 bg-destructive/10 rounded-xl">
 <div className="w-16 h-16 rounded-full bg-destructive/20 flex items-center justify-center">
 <span className="text-2xl font-semibold text-destructive">!</span>
 </div>
 <p className="text-destructive font-semibold text-xs uppercase tracking-[0.14em] text-center">Failed to load calendar data</p>
 <Button
 onClick={() => { refetchVoice(); refetchKinesiology(); }}
 className="bg-destructive hover:bg-destructive/80 rounded-xl font-medium text-xs"
 >
 <RotateCcw size={14} className="mr-2" /> Retry
 </Button>
 </div>
 </div>
 </AppLayout>
 );
 }

 return (
 <AppLayout variant="workspace">
 <div className="space-y-6">
 <PageHeader
 title="Calendar"
 subtitle="Kinesiology appointments and voice lessons at a glance."
  icon={CalendarIcon}
  iconClassName="bg-primary/10 text-primary-strong"
  actions={
<div className="flex flex-wrap items-center gap-2">
  <ShareAvailabilityButton />
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button className="h-9 gap-2 rounded-lg px-3.5 text-[13px] font-medium shadow-sm">
        <Plus size={15} /> New booking
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-56">
      <DropdownMenuItem onSelect={() => handleNewBooking("fnhStandard")}>
        <User size={15} className="mr-2" /> FNH session
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => handleNewBooking("voice60")}>
        <Mic size={15} className="mr-2" /> Voice / piano lesson
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
  <OverflowMenu
    label="Calendar options"
    actions={[
      { label: "Email reminders", icon: Bell, onSelect: () => setRemindersOpen(true) },
      { label: "Back", icon: ArrowLeft, onSelect: () => navigate(-1) },
    ]}
  />
          </div>
}
 />

 {isLoading ? (
 <div className="py-24 flex flex-col items-center justify-center gap-3">
 <Loader2 className="animate-spin text-muted-foreground" size={22} />
 <p className="text-muted-foreground text-sm">
 Loading calendar…
 </p>
 </div>
 ) : (

 <div className="flex gap-4 items-start">

   <div className="flex-1 min-w-0">

   {/* Shared view toggle */}
   <div className="flex items-center justify-between mb-4">
     <div className="flex bg-muted rounded-xl p-0.5 border border-border">
       <button
         onClick={() => setViewMode("list")}
         className={cn(
           "px-4 py-2 rounded-[10px] text-xs font-semibold transition-all",
            viewMode === "list"
            ? "bg-card text-chart-primary shadow-sm ring-1 ring-chart-primary/20"
            : "text-muted-foreground hover:text-foreground"
          )}
        >
          List
        </button>
        <button
          onClick={() => setViewMode("month")}
          className={cn(
            "px-4 py-2 rounded-[10px] text-xs font-semibold transition-all",
            viewMode === "month"
            ? "bg-card text-chart-primary shadow-sm ring-1 ring-chart-primary/20"
            : "text-muted-foreground hover:text-foreground"
          )}
        >
          Month
        </button>
        <button
          onClick={() => setViewMode("week")}
          className={cn(
            "px-4 py-2 rounded-[10px] text-xs font-semibold transition-all",
            viewMode === "week"
            ? "bg-card text-chart-primary shadow-sm ring-1 ring-chart-primary/20"
            : "text-muted-foreground hover:text-foreground"
          )}
        >
          Week
        </button>
        <button
          onClick={() => setViewMode("overview")}
          className={cn(
            "px-4 py-2 rounded-[10px] text-xs font-semibold transition-all",
            viewMode === "overview"
            ? "bg-card text-chart-primary shadow-sm ring-1 ring-chart-primary/20"
            : "text-muted-foreground hover:text-foreground"
         )}
       >
         Overview
       </button>
     </div>
   </div>

   {viewMode === "list" ? (

   <BookingsList
     items={calendarItems}
     onChanged={() => { refetchVoice(); refetchKinesiology(); refetchVoiceBookings(); }}
     onNewBooking={handleNewBooking}
     onRebook={handleRebook}
   />

   ) : viewMode === "month" ? (

   <div className="bg-card rounded-2xl border border-border/60 shadow-xs overflow-hidden animate-in fade-in duration-500">
   {/* Legend */}
   <div className="px-4 sm:px-8 pt-6 pb-0 flex flex-wrap items-center gap-x-6 gap-y-2">
   <div className="flex items-center gap-2">
   <div className="w-3 h-3 rounded-full bg-primary" />
   <span className="text-[10px] font-medium text-muted-foreground">Kinesiology</span>
   </div>
    <div className="flex items-center gap-2">
    <div className="w-3 h-3 rounded-full bg-destructive" />
    <span className="text-[10px] font-medium text-muted-foreground">Voice</span>
    </div>
    <div className="flex items-center gap-2">
    <div className="w-3 h-3 rounded-full bg-chart-primary" />
    <span className="text-[10px] font-medium text-muted-foreground">Piano</span>
    </div>
   <div className="w-px h-3 bg-border" />
   <div className="flex items-center gap-1.5">
   <span className="w-2 h-2 rounded-full bg-primary" />
   <span className="text-[10px] font-medium text-muted-foreground">Paid</span>
   </div>
   <div className="flex items-center gap-1.5">
   <span className="w-2 h-2 rounded-full bg-chart-destructive" />
   <span className="text-[10px] font-medium text-muted-foreground">Unpaid</span>
   </div>
   <div className="flex items-center gap-1.5">
   <span className="w-2 h-2 rounded-full bg-muted" />
    <span className="text-[10px] font-medium text-muted-foreground">Free</span>
   </div>
   </div>

   {/* Calendar Header */}
   <div className="p-4 sm:p-6 border-b border-border flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-muted/30">
   <div>
   <h2 className="font-serif text-[26px] font-medium tracking-[-0.02em] text-foreground">
   {format(currentMonth, "MMMM yyyy")}
   </h2>
    <p className="text-muted-foreground font-medium text-sm mt-1">
    {monthItemCount} item{monthItemCount !== 1 ? "s" : ""} scheduled in {format(currentMonth, "MMMM")}
    </p>
   <div className="flex flex-wrap items-center gap-2 mt-3">
   <span className="inline-flex items-center gap-1 text-[10px] font-bold rounded-full px-2.5 py-1 bg-card border border-border">
   <CreditCard size={10} className="text-muted-foreground" /> ${monthSummary.total.toLocaleString()} expected
   </span>
   <span className="inline-flex items-center gap-1 text-[10px] font-semibold rounded-full px-2.5 py-1 bg-chart-destructive/10 text-chart-destructive border border-chart-destructive/20">
   <Mic size={10} /> Voice ${monthSummary.voiceIncome.toLocaleString()}
   </span>
   <span className="inline-flex items-center gap-1 text-[10px] font-semibold rounded-full px-2.5 py-1 bg-chart-primary/10 text-chart-primary border border-chart-primary/20">
   <User size={10} /> FNH ${monthSummary.fnhIncome.toLocaleString()}
   </span>
   <span className="inline-flex items-center gap-1 text-[10px] font-semibold rounded-full px-2.5 py-1 bg-primary/10 text-primary-strong border border-primary/20">
   <CheckCircle2 size={10} /> ${monthSummary.collected.toLocaleString()} collected
   </span>
   {monthSummary.outstanding > 0 && (
   <span className="inline-flex items-center gap-1 text-[10px] font-semibold rounded-full px-2.5 py-1 border bg-warning/10 text-warning-strong border-warning/20">
   <Circle size={10} /> ${monthSummary.outstanding.toLocaleString()} outstanding
   </span>
   )}
   {monthSummary.free > 0 && (
   <span className="inline-flex items-center gap-1 text-[10px] font-semibold rounded-full px-2.5 py-1 bg-muted text-muted-foreground border border-border">
   <Gift size={10} /> {monthSummary.free} free
   </span>
   )}
   </div>
   </div>
   <div className="flex gap-2 items-center">
   <Button variant="outline" size="icon" onClick={prevMonth} aria-label="Previous month" title="Previous month" className="rounded-xl h-9 w-9">
   <ChevronLeft size={16} />
   </Button>
   <Button variant="outline" size="icon" onClick={nextMonth} aria-label="Next month" title="Next month" className="rounded-xl h-9 w-9">
   <ChevronRight size={16} />
   </Button>
   </div>
   </div>

   {/* Mobile: the month grid becomes an agenda list. Seven columns of
       truncated names are not usable on a phone. */}
   <div className="md:hidden">
     <BookingsList
       items={calendarItems.filter((item) => {
         const d = parseISO(item.date);
         return isValid(d) && d >= monthStart && d <= monthEnd;
       })}
       onChanged={() => { refetchVoice(); refetchKinesiology(); refetchVoiceBookings(); }}
       onNewBooking={handleNewBooking}
       onRebook={handleRebook}
     />
   </div>

   {/* Days of Week */}
   <div className="hidden md:grid grid-cols-7 border-b border-border">
   {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
   <div
   key={day}
   className="py-4 text-center text-xs font-medium text-muted-foreground"
   >
   {day}
   </div>
   ))}
   </div>

   {!isLoading && !hasVisibleItems && (
   <div className="flex flex-col items-center justify-center gap-2 py-10 my-2 mx-2 rounded-3xl border border-dashed border-border text-center">
     <CalendarIcon className="text-muted-foreground/50" size={28} />
     <p className="text-sm font-semibold text-muted-foreground">Nothing on the calendar for this period.</p>
   </div>
   )}

   {/* Calendar Grid */}
   <div className="hidden md:grid grid-cols-7">
   {calendarDays.map((day) => {
   const dayItems = getItemsForDay(day);
   const isCurrent = isSameMonth(day, monthStart);
   const isCurrentDay = isToday(day);
   const voiceCount = dayItems.filter((i) => i.source === "voice").length;
   const kinesiologyCount = dayItems.filter((i) => i.source === "kinesiology").length;

   const dayIncome = dayItems.reduce((sum, item) => {
     return sum + (item.isFree ? 0 : (item.amount ?? 0));
   }, 0);

   return (
   <div
   key={day.toString()}
   className={cn(
   "min-h-[130px] p-3 border-r border-b border-border/50 transition-colors",
   !isCurrent && "bg-muted/20 opacity-40",
    isCurrentDay && "bg-chart-primary/5 ring-1 ring-inset ring-chart-primary/20"
   )}
   >
   <div className="flex justify-between items-start mb-2">
   <span
   className={cn(
   "w-8 h-8 flex items-center justify-center rounded-full text-sm font-semibold",
   isCurrentDay
   ? "bg-primary/10 text-primary-strong "
   : "text-muted-foreground"
   )}
   >
   {format(day, "d")}
   </span>
   {dayItems.length > 0 && (
   <div className="flex gap-1">
   {kinesiologyCount > 0 && (
   <Badge className="bg-chart-primary/10 text-chart-primary border-none text-[10px] font-semibold">
   {kinesiologyCount}
   </Badge>
   )}
   {voiceCount > 0 && (
   <Badge className="bg-chart-destructive/10 text-chart-destructive border-none text-[10px] font-semibold">
   {voiceCount}
   </Badge>
   )}
   </div>
   )}
   </div>

   {dayItems.length > 0 && (
   <div className="text-[10px] font-bold text-primary-strong mb-1">
     ${dayIncome}
   </div>
   )}

    <div className="space-y-1">
    {dayItems.map((item) => (
    <Tooltip key={item.id}>
    <TooltipTrigger asChild>
     {item.url ? (
     <a
     href={item.url}
     target={item.source === "voice" ? "_blank" : undefined}
     rel={item.source === "voice" ? "noopener noreferrer" : undefined}
     onClick={!item.source || item.source === "kinesiology" ? (e) => { e.preventDefault(); navigate(item.url!); } : undefined}
    className={cn(
   "block p-1.5 rounded-lg text-[10px] font-medium truncate transition-colors border",
   item.source === "voice" && item.discipline === "piano"
   ? "bg-chart-primary/10 text-chart-primary border-border "
   : item.source === "voice"
   ? "bg-chart-destructive/10 text-chart-destructive border-border "
   : "bg-chart-primary/10 text-chart-primary border-border "
   )}
   >
   <div className="flex items-center gap-1">
    <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", item.isFree ? "bg-muted" : item.paid ? "bg-primary" : "bg-warning")} />
    {item.source === "voice" && item.discipline === "piano" ? (
    <BookOpen size={9} className="shrink-0 opacity-60" />
      ) : item.source === "voice" ? (
      <Mic size={9} className="shrink-0 opacity-60" />
      ) : (
      <User size={9} className="shrink-0 opacity-60" />
      )}
      {item.source === "kinesiology" && item.clientId ? (
     <span
       className="truncate cursor-pointer hover:underline"
       onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigate(`/clients/${item.clientId}`); }}
     >
       {item.title}
     </span>
     ) : (
     <span className="truncate">{item.title}</span>
     )}
     {item.time && <span className="text-[10px] opacity-60 shrink-0 ml-0.5">{item.time}</span>}
     </div>
     </a>
     ) : (
     <div
     className={cn(
     "block p-1.5 rounded-lg text-[10px] font-medium truncate border",
     item.source === "voice" && item.discipline === "piano"
     ? "bg-chart-primary/10 text-chart-primary border-border "
     : item.source === "voice"
     ? "bg-chart-destructive/10 text-chart-destructive border-border "
     : "bg-chart-primary/10 text-chart-primary border-border "
     )}
     >
     <div className="flex items-center gap-1">
      <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", item.isFree ? "bg-muted" : item.paid ? "bg-primary" : "bg-warning")} />
      {item.source === "voice" && item.discipline === "piano" ? (
      <BookOpen size={9} className="shrink-0 opacity-60" />
      ) : item.source === "voice" ? (
      <Mic size={9} className="shrink-0 opacity-60" />
      ) : (
      <User size={9} className="shrink-0 opacity-60" />
      )}
      <span className="truncate">{item.title}</span>
     {item.time && <span className="text-[10px] opacity-60 shrink-0 ml-0.5">{item.time}</span>}
     </div>
     </div>
     )}
    </TooltipTrigger>
   <TooltipContent className="rounded-xl p-3 shadow-sm border-none w-64 bg-popover">
   <div className="space-y-2">
   <p className="font-semibold text-foreground text-sm">{item.title}</p>
   <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
   <CalendarIcon size={10} />
   {isValid(new Date(item.date)) ? format(new Date(item.date), "EEE, MMM d, yyyy") : item.date || "No date"}
   {item.time && (
   <>
   <span className="opacity-40">·</span>
   <Clock size={10} />
   {item.time}
   </>
   )}
   </div>
   {item.subtitle && (
   <div className="text-[10px] text-muted-foreground font-medium">
   {item.source === "voice" ? "Student" : "Client"}: {item.subtitle}
   </div>
   )}
   {item.seriesId && (
   <div className="text-[10px] font-semibold text-muted-foreground">
   Series · {item.seriesOccurrence && item.seriesTotal ? `${item.seriesOccurrence} of ${item.seriesTotal}` : "recurring"}{item.seriesFrequency ? ` · ${item.seriesFrequency}` : ""}
   </div>
   )}
    <div className="flex items-center gap-1.5 flex-wrap">
    <Badge
    className={cn(
    "text-[10px] font-semibold border-none capitalize",
    item.source === "voice" && item.discipline === "piano"
    ? "bg-chart-primary/10 text-chart-primary "
    : item.source === "voice"
    ? "bg-chart-destructive/10 text-chart-destructive "
    : "bg-chart-primary/10 text-chart-primary "
    )}
    >
    {item.source === "voice" ? (item.discipline || "Voice") : item.tag || "Kinesiology"}
    </Badge>
   <Badge className={cn("text-[10px] font-semibold border-none",
      item.isFree ? "bg-muted text-muted-foreground dark:bg-card dark:text-foreground"
     : item.paid ? "bg-primary/10 text-primary-strong"
     : "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400")}>
   {item.isFree ? "Free" : item.paid ? `Paid · $${item.amount ?? ""}` : `Unpaid · $${item.amount ?? ""}`}
   </Badge>
   </div>
    {item.source === "voice" && (
    <div className="border-t border-border/60 pt-2 mt-1 space-y-1.5">
    {item.url && (
    <a
    href={item.url}
    target="_blank"
    rel="noopener noreferrer"
    className="inline-flex items-center gap-1 text-[10px] font-semibold text-chart-primary hover:underline"
    >
    <ExternalLink size={10} /> Open in Notion
    </a>
    )}
    <div className="flex flex-wrap items-center gap-1.5">
    {!item.isFree && (
    <button
    onClick={(e) => { e.stopPropagation(); handleVoiceMarkPaid(item, !item.paid); }}
    disabled={voiceBusyId === item.id}
    className={cn(
    "inline-flex items-center gap-1 text-[10px] font-semibold rounded-md px-2 py-1 border transition-colors",
    item.paid
    ? "border-border text-muted-foreground hover:text-foreground"
    : "border-primary/30 bg-primary/10 text-primary-strong hover:bg-primary/15"
    )}
    >
    <CheckCircle2 size={10} /> {item.paid ? "Mark unpaid" : "Mark paid"}
    </button>
    )}
    {!item.isFree && (
    <button
    onClick={(e) => { e.stopPropagation(); handleVoicePaymentLink(item); }}
    disabled={voiceBusyId === item.id}
    className="inline-flex items-center gap-1 text-[10px] font-semibold rounded-md px-2 py-1 border border-border text-muted-foreground hover:text-foreground transition-colors"
    >
    <CreditCard size={10} /> Payment link
    </button>
    )}
    <button
    onClick={(e) => { e.stopPropagation(); handleVoiceConvert(item); }}
    disabled={voiceBusyId === item.id}
    className="inline-flex items-center gap-1 text-[10px] font-semibold rounded-md px-2 py-1 border border-border text-muted-foreground hover:text-foreground transition-colors"
    >
    <Plus size={10} /> Convert to FNH
    </button>
    </div>
    {voiceBusyId === item.id && (
    <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
    <Loader2 size={10} className="animate-spin" /> Working…
    </div>
    )}
    </div>
    )}
    </div>
    </TooltipContent>
   </Tooltip>
   ))}

   </div>
   </div>
   );
   })}
   </div>
   </div>

    ) : viewMode === "week" ? (

    <WeeklyTimeGrid
      events={weeklyEvents}
      weekStart={weekStart}
      onPrevWeek={prevWeek}
      onNextWeek={nextWeek}
      onToday={() => { goToToday(); }}
      minHour={9}
      maxHour={21}
      fnhRatePerHour={50}
      onSlotClick={(date, hour) => setBookSlot({ date, hour })}
    />

    ) : (

    <WeekByWeekOverview
      weekStart={weekStart}
      voiceLessons={overviewVoiceLessons}
      kinesiologyAppts={kinesiologyAppts || []}
      onPrevWeek={prevWeek}
      onNextWeek={nextWeek}
      onToday={() => { goToToday(); }}
    />

    )}

   </div>

    {viewMode !== "overview" && viewMode !== "list" && (
    <div className="hidden lg:flex w-24 shrink-0 flex-col items-center gap-6 pt-2">
      <EarningsPanel
        summary={monthlySummary}
        voiceRate={95}
        fnhRate={50}
        label="This Month"
      />
    </div>
  )}

  </div>

  )}

  {/* One-stop New Booking: Voice */}
  <SimpleBookDialog
    open={voiceBookOpen}
    onOpenChange={(o) => { setVoiceBookOpen(o); if (!o) { setVoicePrefillDate(undefined); setVoicePrefillTime(undefined); } }}
    prefillDuration={voicePrefillDuration}
    prefillDate={voicePrefillDate}
    prefillTime={voicePrefillTime}
  />

  {/* One-stop New Booking: FNH — pick a client, then the booking dialog */}
  <Dialog open={fnhPickOpen} onOpenChange={(open) => { if (!open) setFnhPickOpen(false); }}>
    <DialogContent className="sm:max-w-[440px] rounded-2xl p-0 mx-4 w-[calc(100%-2rem)] flex flex-col bg-background">
      <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary-strong flex items-center justify-center shadow-sm">
            <User size={20} />
          </div>
          <div>
            <DialogTitle className="text-lg font-semibold">New FNH Booking</DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs">Choose a client to book a session for.</DialogDescription>
          </div>
        </div>
      </DialogHeader>
      <div className="px-6 py-5 space-y-3">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search clients..."
            value={fnhClientSearch}
            onChange={(e) => setFnhClientSearch(e.target.value)}
            className="w-full h-10 pl-9 pr-3 rounded-xl border-2 border-border bg-card text-sm font-medium focus:outline-none focus:border-chart-primary transition-all"
          />
        </div>
        <div className="max-h-64 overflow-y-auto space-y-1.5">
          {(clients || [])
            .filter((c) => {
              if (!fnhClientSearch.trim()) return true;
              const q = fnhClientSearch.toLowerCase();
              return c.name?.toLowerCase().includes(q);
            })
            .map((c) => (
            <button
              key={c.id}
              onClick={() => { setFnhClientId(c.id); setFnhPickOpen(false); }}
              className="w-full flex items-center gap-3 p-3 rounded-xl border-2 border-border hover:border-chart-primary/40 transition-all text-left"
            >
              <div className="w-8 h-8 rounded-full bg-chart-primary/10 flex items-center justify-center shrink-0">
                <User size={14} className="text-chart-primary" />
              </div>
              <span className="text-sm font-medium truncate">{c.name}</span>
            </button>
          ))}
          {(clients || []).filter((c) => !fnhClientSearch.trim() || c.name?.toLowerCase().includes(fnhClientSearch.toLowerCase())).length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-4">No clients found</p>
          )}
        </div>
      </div>
    </DialogContent>
  </Dialog>

  <QuickBookDialog
    clientId={fnhClientId}
    open={!!fnhClientId}
    prefillPrice={fnhPrefillPrice}
    rebookFrom={rebookFrom}
    onOpenChange={(open) => { if (!open) { setFnhClientId(null); setRebookFrom(null); } }}
    onSuccess={() => { setFnhClientId(null); setRebookFrom(null); refetchKinesiology(); }}
  />

  {bookSlot && (
    <Dialog open onOpenChange={(open) => { if (!open) { setBookSlot(null); setBookClient(null); setBookSvc(null); } }}>
      <DialogContent className="sm:max-w-[480px] rounded-2xl p-0 mx-4 w-[calc(100%-2rem)] flex flex-col bg-background">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary-strong flex items-center justify-center shadow-sm">
              <Plus size={20} />
            </div>
            <div>
              <DialogTitle className="text-lg font-semibold">
                {bookSvc ? "Select Client" : "New Booking"}
              </DialogTitle>
              <DialogDescription className="text-muted-foreground text-xs">
                {format(setMinutes(setHours(bookSlot.date, bookSlot.hour), 0), "EEE, MMM d 'at' h:mm a")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Step 1 — choose what to book */}
        {!bookSvc ? (
          <div className="px-6 py-5 space-y-2">
            <p className="text-xs font-medium text-muted-foreground mb-2">Choose appointment</p>
            {SLOT_SERVICES.map((s) => {
              const isVoice = s.kind === "voice";
              return (
                <button
                  key={s.key}
                  onClick={() => {
                    if (isVoice) {
                      const dateStr = format(bookSlot.date, "yyyy-MM-dd");
                      const timeStr = `${String(bookSlot.hour).padStart(2, "0")}:00`;
                      setBookSlot(null);
                      openVoiceBooking("duration" in s ? s.duration : "60", dateStr, timeStr);
                    } else {
                      setBookSvc(s.key);
                    }
                  }}
                  className={cn(
                    "w-full flex items-center gap-3 p-3 rounded-xl border-2 border-border transition-all text-left",
                    isVoice ? "hover:border-chart-destructive/40" : "hover:border-chart-primary/40"
                  )}
                >
                  <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0", isVoice ? "bg-chart-destructive/10 text-chart-destructive" : "bg-chart-primary/10 text-chart-primary")}>
                    {isVoice ? <Mic size={15} /> : <User size={15} />}
                  </div>
                  <span className="text-sm font-medium">{s.label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <>
<div className="px-6 py-5 space-y-4">
               <div>
                 <p className="text-xs font-medium text-muted-foreground mb-2">Select Client</p>
                 <div className="relative mb-2">
                   <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                   <input
                     type="text"
                     placeholder="Search clients..."
                     value={bookClientSearch}
                     onChange={(e) => setBookClientSearch(e.target.value)}
                     className="w-full h-10 pl-9 pr-3 rounded-xl border-2 border-border bg-card text-sm font-medium focus:outline-none focus:border-chart-primary transition-all"
                   />
                 </div>
                 <div className="max-h-56 overflow-y-auto space-y-1.5">
                   {(clients || [])
                     .filter((c) => {
                       if (!bookClientSearch.trim()) return true;
                       return c.name?.toLowerCase().includes(bookClientSearch.toLowerCase());
                     })
                     .map((c) => (
                     <button
                       key={c.id}
                       onClick={() => setBookClient(c.id)}
                       className={cn(
                         "w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-all text-left",
                         bookClient === c.id ? "border-chart-primary bg-chart-primary/5" : "border-border hover:border-chart-primary/30"
                       )}
                     >
                       <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                         <User size={14} className="text-primary" />
                       </div>
                       <span className="text-sm font-medium truncate">{c.name}</span>
                     </button>
                   ))}
                   {(clients || []).filter((c) => !bookClientSearch.trim() || c.name?.toLowerCase().includes(bookClientSearch.toLowerCase())).length === 0 && (
                     <p className="text-xs text-muted-foreground text-center py-4">No clients found</p>
                   )}
                 </div>
               </div>
             </div>
            <div className="px-6 pb-6 pt-2 border-t border-border flex gap-2">
              <Button variant="outline" onClick={() => { setBookSvc(null); setBookClient(null); }} className="h-12 rounded-xl font-semibold text-sm">
                Back
              </Button>
              <Button
                onClick={() => {
                  if (!bookSlot || !bookClient) return;
                  const svc = SLOT_SERVICES.find((s) => s.key === bookSvc);
                  const svcEventTypeId = svc && "eventTypeId" in svc ? svc.eventTypeId : undefined;
                  const svcPrice = svc && "price" in svc ? svc.price : undefined;
                  const date = setMinutes(setHours(bookSlot.date, bookSlot.hour), 0);
                  bookMutation.mutate({ clientId: bookClient, date, eventTypeId: svcEventTypeId, price: svcPrice });
                }}
                disabled={!bookClient || bookMutation.isPending}
                className="flex-1 h-12 rounded-xl font-semibold text-sm"
              >
                {bookMutation.isPending ? (
                  <><Loader2 size={16} className="mr-2 animate-spin" /> Booking…</>
                ) : (
                  <><Plus size={16} className="mr-2" /> Book Session</>
                )}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )}

  {/* Reminders moved out of the header into a dialog so the toolbar keeps a
      single primary action. */}
  <Dialog open={remindersOpen} onOpenChange={setRemindersOpen}>
    <DialogContent className="w-[95vw] max-w-[460px] rounded-2xl p-0">
      <div className="p-6">
        <DialogHeader className="mb-4">
          <DialogTitle className="text-lg font-semibold">Email reminders</DialogTitle>
          <DialogDescription className="text-[13px]">
            Send a friendly reminder to clients with upcoming sessions.
          </DialogDescription>
        </DialogHeader>
        <CalendarReminderPanel />
      </div>
    </DialogContent>
  </Dialog>

  </div>
  </AppLayout>
  );
};

export default UnifiedCalendarPage;
