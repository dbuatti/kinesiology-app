import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarRange,
  Loader2,
  RefreshCw,
  TrendingUp,
  CalendarDays,
  Ban,
  CheckCircle2,
  Circle,
  AlertTriangle,
  User,
  Music,
  Check,
  X,
  PenLine,
  ChevronLeft,
  ChevronRight,
  Mail,
  Plane,
  Sparkles,
  Eye,
  EyeOff,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { showSuccess, showError } from "@/utils/toast";
import { useBookingProposals, BookingProposal } from "@/hooks/useBookingProposals";
import { useIcloudCalendar, IcloudCalendarEvent } from "@/hooks/useIcloudCalendar";
import { useTimetableAppointments, EnrichedBooking } from "@/hooks/useTimetableAppointments";
import { useSuggestionEngine, Suggestion } from "@/hooks/useSuggestionEngine";
import AutoDraftPanel, { AutoDraftClient } from "@/components/crm/timetable/AutoDraftPanel";
import { PageHeader } from "@/components/shared/PageHeader";
import OverflowMenu from "@/components/shared/OverflowMenu";
import PendingBookingsPanel from "@/components/assistant/PendingBookingsPanel";
import { OpenSlot, BusyBlock, Assignment, AvailabilityWindow } from "@/utils/timetable-scheduler";
import { CALCOM_CONFIG } from "@/config/integrations";
import {
  PRACTICE_TIMEZONE,
  practiceDateKey,
  practiceStartOfDay,
  practiceStartOfWeek,
  practiceAddDays,
  practiceEndOfDay,
  practiceFormat,
  practiceSameDay,
  practiceWallToUtc,
  parsePracticeDatetimeLocal,
} from "@/utils/practice-time";
import { differenceInMinutes, subDays, differenceInDays } from "date-fns";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { clickableProps } from "@/lib/a11y";

interface SlotInfo {
  start: string;
  time: string;
}

interface BookingInfo {
  id?: string;
  uid?: string;
  start?: string;
  attendeeName?: string;
  attendeeEmail?: string;
  title?: string;
}

interface SlotsResponse {
  status?: string;
  message?: string;
  data?: Record<string, SlotInfo[]>;
  blockedDates?: string[];
  bookings?: Record<string, BookingInfo[]>;
}

interface VoiceStudent {
  id: string;
  name: string | null;
  email: string | null;
}

interface EnrichedVoiceStudent {
  id: string;
  name: string | null;
  email: string | null;
  session_count: number;
  upcoming_count: number;
  last_session_at: string | null;
  next_session_at: string | null;
  attention_score: number;
}

interface VoiceClientsResponse {
  students?: {
    id: string;
    name: string | null;
    email: string | null;
  }[];
}

interface FnhClient {
  id: string;
  name: string | null;
  email: string | null;
  availability_notes?: string | null;
}

interface EnrichedClient {
  id: string;
  name: string | null;
  email: string | null;
  availability_notes?: string | null;
  session_count: number;
  upcoming_count: number;
  last_session_at: string | null;
  next_session_at: string | null;
  attention_score: number;
}

function fmtSpan(days: number): string {
  if (days < 7) return `${days}d`;
  const w = Math.floor(days / 7);
  const r = days % 7;
  return r === 0 ? `${w}w` : `${w}w${r}d`;
}

enum DayState {
  BLOCKED = "blocked",
  BOOKED = "booked",
  OPEN = "open",
  EMPTY = "empty",
}

type SessionKind = "fnh" | "voice";

const VIEW_RANGE_WEEKS = 12;

const VOICE_EVENT_TYPES = [
  { id: CALCOM_CONFIG.VOICE_EVENT_TYPE_60, label: "60 min" },
  { id: CALCOM_CONFIG.VOICE_EVENT_TYPE_45, label: "45 min" },
  { id: CALCOM_CONFIG.VOICE_EVENT_TYPE_30, label: "30 min" },
];

function zonedDateKey(d: Date): string {
  return practiceDateKey(d);
}

/** Session length (min) implied by a Cal.com event type, falling back to the
 *  per-kind default. The manual "pencil in" dialog and suggestion accepts use
 *  this so a 30/45-min voice proposal isn't stored as a 60-min slot. */
function minutesForEventType(eventTypeId: string | undefined | null, kind: SessionKind): number {
  if (kind === "voice") {
    if (eventTypeId === CALCOM_CONFIG.VOICE_EVENT_TYPE_30) return 30;
    if (eventTypeId === CALCOM_CONFIG.VOICE_EVENT_TYPE_45) return 45;
    return 60;
  }
  return 60;
}

const TimetablePage = () => {
  const [tab, setTab] = useState(() => {
    const t = new URLSearchParams(window.location.search).get("view");
    if (t === "forecast" || t === "suggestions" || t === "autodraft" || t === "fortnight") return t;
    return "autodraft";
  });
  const [fortnightIndex, setFortnightIndex] = useState(0);


  // ── Phase 2: manual planning state ─────────────────────────────
  const [kind, setKind] = useState<SessionKind>("fnh");
  const [fnhEventType, setFnhEventType] = useState(CALCOM_CONFIG.DEFAULT_EVENT_TYPE_ID);
  const [voiceEventType, setVoiceEventType] = useState(CALCOM_CONFIG.VOICE_EVENT_TYPE_60);
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [selectedStudentName, setSelectedStudentName] = useState<string>("");
  const [selectedStudentEmail, setSelectedStudentEmail] = useState<string>("");

  const [pickingDay, setPickingDay] = useState<Date | null>(null);
  const [proposalFor, setProposalFor] = useState<BookingProposal | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [appointmentFor, setAppointmentFor] = useState<EnrichedBooking | null>(null);
  const [eventFor, setEventFor] = useState<IcloudCalendarEvent | null>(null);
  const [cancellingAppt, setCancellingAppt] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [emailOnCancel, setEmailOnCancel] = useState(true);
  const [cancelMessage, setCancelMessage] = useState("");

  const defaultCancelMessage = (name?: string | null) => {
    const first = (name || "there").split(" ")[0];
    return `Hi ${first},\n\nSorry, I've needed to cancel our session — I've had some music director projects come up. I'll be in touch shortly to reschedule.\n\nAll the best,\nDaniele`;
  };

  const openCancelConfirm = () => {
    setCancelMessage(defaultCancelMessage(appointmentFor?.attendeeName || appointmentFor?.title));
    setEmailOnCancel(!!appointmentFor?.attendeeEmail);
    setConfirmCancelOpen(true);
  };
  const [oooOpen, setOooOpen] = useState(false);
  const [oooStart, setOooStart] = useState("");
  const [oooEnd, setOooEnd] = useState("");
  const [oooReason, setOooReason] = useState("");
  const [settingOoo, setSettingOoo] = useState(false);
  const [showAllDay, setShowAllDay] = useState(false);

  const eventTypeId = kind === "fnh" ? fnhEventType : voiceEventType;

  // FNH clients + voice students for the selector.
  const { data: fnhClients = [] } = useQuery<FnhClient[]>({
    queryKey: ["timetable-fnh-clients"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, name, email, availability_notes")
        .contains("practices", ["kinesiology"])
        .not("is_practitioner", "eq", true)
        .order("name");
      if (error) throw error;
      return (data || []) as FnhClient[];
    },
    staleTime: 5 * 60 * 1000,
  });

  const now = useMemo(() => new Date(), []);

  const { data: appointmentsData = [] } = useQuery({
    queryKey: ["timetable-client-appointments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("appointments")
        .select("client_id, date, status")
        .gte("date", subDays(now, 180).toISOString())
        .order("date", { ascending: false });
      if (error) throw error;
      return (data || []) as { client_id: string; date: string; status: string | null }[];
    },
    staleTime: 5 * 60 * 1000,
  });

  const enrichedClients = useMemo<EnrichedClient[]>(() => {
    const today = practiceStartOfDay(now);
    return fnhClients.map((c) => {
      const appts = appointmentsData.filter((a) => a.client_id === c.id && a.status !== "Cancelled");
      const sessionCount = appts.length;
      const upcomingCount = appts.filter(
        (a) => new Date(a.date) >= today
      ).length;
      const lastSession = appts
        .filter((a) => new Date(a.date) < today)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
      const nextSession = appts
        .filter((a) => new Date(a.date) >= today)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())[0];

      let attentionScore = 0;
      if (upcomingCount > 0 && !lastSession) attentionScore = 100;
      else if (upcomingCount > 0 && lastSession) {
        const daysSince = differenceInDays(today, new Date(lastSession.date));
        attentionScore = daysSince > 60 ? 90 : daysSince > 21 ? 70 : 50;
      } else if (lastSession) {
        const daysSince = differenceInDays(today, new Date(lastSession.date));
        if (daysSince <= 21) attentionScore = 80;
        else if (daysSince <= 60) attentionScore = 60;
        else if (daysSince <= 120) attentionScore = 30;
      }
      if (sessionCount === 0 && upcomingCount === 0) attentionScore = 10;

      return {
        id: c.id,
        name: c.name,
        email: c.email,
        availability_notes: c.availability_notes || null,
        session_count: sessionCount,
        upcoming_count: upcomingCount,
        last_session_at: lastSession?.date || null,
        next_session_at: nextSession?.date || null,
        attention_score: attentionScore,
      };
    }).sort((a, b) => b.attention_score - a.attention_score);
  }, [fnhClients, appointmentsData, now]);

  const { data: voiceStudents = [] } = useQuery<VoiceStudent[]>({
    queryKey: ["timetable-voice-students"],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke<VoiceClientsResponse>("voice-clients");
      if (error) throw error;
      return (data?.students || []).map((s) => ({
        id: s.id,
        name: s.name,
        email: s.email,
      }));
    },
    staleTime: 5 * 60 * 1000,
  });

  const { data: voiceBookingsData = [] } = useQuery({
    queryKey: ["timetable-voice-bookings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("voice_bookings")
        .select("student_email, student_name, lesson_date, lesson_time, status")
        .not("status", "eq", "cancelled")
        .order("lesson_date", { ascending: false });
      if (error) throw error;
      return (data || []) as {
        student_email: string | null;
        student_name: string | null;
        lesson_date: string;
        lesson_time: string | null;
        status: string | null;
      }[];
    },
    staleTime: 5 * 60 * 1000,
  });

  // Past voice/piano lessons live in Notion (not voice_bookings), so load them
  // to give the auto-scheduler real time-of-day history for voice students.
  const { data: voiceLessons = [] } = useQuery({
    queryKey: ["timetable-voice-lessons"],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke<{
        lessons?: { studentEmail: string | null; date: string | null; time: string | null }[];
      }>("voice-lessons");
      if (error) throw error;
      return (data?.lessons || []).filter((l) => l.date && l.studentEmail);
    },
    staleTime: 5 * 60 * 1000,
  });

  const enrichedVoiceStudents = useMemo<EnrichedVoiceStudent[]>(() => {
    const today = practiceStartOfDay(now);
    return voiceStudents.map((s) => {
      const emailKey = s.email?.toLowerCase() || "";
      const bookings = voiceBookingsData.filter(
        (b) => b.student_email?.toLowerCase() === emailKey
      );
      const sessionCount = bookings.length;
      const upcomingCount = bookings.filter(
        (b) => new Date(b.lesson_date) >= today
      ).length;
      const lastSession = bookings
        .filter((b) => new Date(b.lesson_date) < today)
        .sort((a, b) => new Date(b.lesson_date).getTime() - new Date(a.lesson_date).getTime())[0];
      const nextSession = bookings
        .filter((b) => new Date(b.lesson_date) >= today)
        .sort((a, b) => new Date(a.lesson_date).getTime() - new Date(b.lesson_date).getTime())[0];

      let attentionScore = 0;
      if (upcomingCount > 0 && !lastSession) attentionScore = 100;
      else if (upcomingCount > 0 && lastSession) {
        const daysSince = differenceInDays(today, new Date(lastSession.lesson_date));
        attentionScore = daysSince > 60 ? 90 : daysSince > 21 ? 70 : 50;
      } else if (lastSession) {
        const daysSince = differenceInDays(today, new Date(lastSession.lesson_date));
        if (daysSince <= 21) attentionScore = 80;
        else if (daysSince <= 60) attentionScore = 60;
        else if (daysSince <= 120) attentionScore = 30;
      }
      if (sessionCount === 0 && upcomingCount === 0) attentionScore = 10;

      return {
        id: s.id,
        name: s.name,
        email: s.email,
        session_count: sessionCount,
        upcoming_count: upcomingCount,
        last_session_at: lastSession?.lesson_date || null,
        next_session_at: nextSession?.lesson_date || null,
        attention_score: attentionScore,
      };
    }).sort((a, b) => b.attention_score - a.attention_score);
  }, [voiceStudents, voiceBookingsData, now]);

  const fetchCalcomSlots = useCallback(async () => {
    const start = practiceStartOfWeek(new Date());
    const end = practiceAddDays(start, VIEW_RANGE_WEEKS * 7 - 1);
    const endIso = practiceEndOfDay(end);

    const { data, error: invokeError } = await supabase.functions.invoke<SlotsResponse>(
      "get-calcom-slots",
      {
        body: {
          start: start.toISOString(),
          end: endIso.toISOString(),
          timeZone: PRACTICE_TIMEZONE,
        },
      }
    );

    if (invokeError) throw invokeError;
    if (!data || data.status === "error") {
      throw new Error(data?.message || "Could not load availability.");
    }

    const voiceGrids: { dur: number; id: string }[] = [
      { dur: 30, id: CALCOM_CONFIG.VOICE_EVENT_TYPE_30 },
      { dur: 45, id: CALCOM_CONFIG.VOICE_EVENT_TYPE_45 },
      { dur: 60, id: CALCOM_CONFIG.VOICE_EVENT_TYPE_60 },
    ];
    const byDur: Record<number, Record<string, SlotInfo[]>> = {};
    await Promise.all(
      voiceGrids.map(async ({ dur, id }) => {
        try {
          const { data: vData } = await supabase.functions.invoke<SlotsResponse>("get-calcom-slots", {
            body: {
              start: start.toISOString(),
              end: endIso.toISOString(),
              eventTypeId: id,
              timeZone: PRACTICE_TIMEZONE,
            },
          });
          byDur[dur] = vData && vData.status !== "error" ? vData.data || {} : {};
        } catch {
          byDur[dur] = {};
        }
      }),
    );

    return {
      slots: (data.data || {}) as Record<string, SlotInfo[]>,
      bookings: (data.bookings || {}) as Record<string, BookingInfo[]>,
      blockedDates: (data.blockedDates || []) as string[],
      voiceSlotsByDur: byDur,
    };
  }, []);

  const {
    data: calcomData,
    isLoading: calcomLoading,
    error: calcomError,
    refetch: refetchCalcom,
  } = useQuery({
    queryKey: ["timetable-calcom-slots"],
    queryFn: fetchCalcomSlots,
    staleTime: 2 * 60 * 1000,
  });

  // Memoised: the `?? {}` / `?? []` fallbacks otherwise mint a fresh empty
  // collection on every render, defeating the downstream useMemos that
  // depend on these (slots/bookings/blockedDates/voiceSlotsByDur).
  const slots = useMemo(() => calcomData?.slots ?? {}, [calcomData]);
  const bookings = useMemo(() => calcomData?.bookings ?? {}, [calcomData]);
  const blockedDates = useMemo(() => calcomData?.blockedDates ?? [], [calcomData]);
  const voiceSlotsByDur = useMemo(() => calcomData?.voiceSlotsByDur ?? {}, [calcomData]);
  const loading = calcomLoading;
  const error = calcomError
    ? calcomError instanceof Error
      ? calcomError.message
      : "An unexpected error occurred."
    : null;

  const fetchData = useCallback(() => {
    refetchCalcom();
  }, [refetchCalcom]);

  // react-query fetches on mount automatically.

  // Pull-down-to-refresh: drag down at the top of the page's scroll container
  // past a threshold to refetch the timetable.
  const [pullDist, setPullDist] = useState(0);
  const pullDistRef = useRef(0);
  const PULL_THRESHOLD = 72;
  useEffect(() => {
    const el = document.getElementById("main-scroll-container");
    if (!el) return;
    let startY = 0;
    let pulling = false;
    const onTouchStart = (e: TouchEvent) => {
      if (el.scrollTop <= 0) {
        startY = e.touches[0].clientY;
        pulling = true;
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!pulling) return;
      const delta = e.touches[0].clientY - startY;
      if (delta > 0) {
        const dist = Math.min(120, delta * 0.5);
        pullDistRef.current = dist;
        setPullDist(dist);
        if (delta > 10) e.preventDefault();
      }
    };
    const onTouchEnd = () => {
      if (!pulling) return;
      pulling = false;
      const triggered = pullDistRef.current >= PULL_THRESHOLD;
      pullDistRef.current = 0;
      setPullDist(0);
      if (triggered) fetchData();
    };
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
    };
  }, [fetchData]);

  const dateRange = useMemo(() => {
    const start = practiceStartOfWeek(new Date());
    const days: Date[] = [];
    for (let i = 0; i < VIEW_RANGE_WEEKS * 7; i++) days.push(practiceAddDays(start, i));
    return days;
  }, []);

  const { proposals, proposalsInWindow, createProposal, confirmProposal, dropProposal } = useBookingProposals(
    dateRange[0].toISOString(),
    dateRange[dateRange.length - 1].toISOString()
  );

  const {
    events: icloudEvents,
    total: icloudTotal,
    loading: icloudLoading,
    error: icloudError,
  } = useIcloudCalendar(dateRange[0].toISOString(), dateRange[dateRange.length - 1].toISOString());

  const visibleIcloudEvents = useMemo(
    () => icloudEvents.filter((ev) => showAllDay || !ev.allDay),
    [icloudEvents, showAllDay]
  );

  const { bookings: enrichedBookings } = useTimetableAppointments(bookings, proposals);

  const bookingsByDate = useMemo(() => {
    const map: Record<string, EnrichedBooking[]> = {};
    enrichedBookings.forEach((b) => {
      if (!b.start) return;
      const key = practiceDateKey(new Date(b.start));
      if (!map[key]) map[key] = [];
      map[key].push(b);
    });
    return map;
  }, [enrichedBookings]);

  const { suggestions } = useSuggestionEngine({
    appointmentsData,
    voiceBookingsData,
    enrichedClients,
    enrichedVoiceStudents,
    slots,
    proposals,
    calcomBookings: bookings,
  });

  // ── Auto-draft data plumbing ───────────────────────────────────
  const [draftAssignments, setDraftAssignments] = useState<Assignment[]>([]);
  // Remember which weeks the user collapsed on the fortnight mock-up, across refreshes.
  const [hiddenWeeks, setHiddenWeeks] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem("timetable_hidden_weeks");
      return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
    } catch {
      return new Set();
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("timetable_hidden_weeks", JSON.stringify([...hiddenWeeks]));
    } catch {
      /* storage unavailable — ignore */
    }
  }, [hiddenWeeks]);
  const [workflowFor, setWorkflowFor] = useState<BookingProposal | null>(null);
  const [workflowMsg, setWorkflowMsg] = useState("");
  const [workflowBusy, setWorkflowBusy] = useState(false);
  const [workflowEmailOpen, setWorkflowEmailOpen] = useState(false);
  const queryClient = useQueryClient();

  // Clients marked away / off-the-books until a date.
  const { data: awayRows = [] } = useQuery({
    queryKey: ["timetable-away"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("timetable_client_away")
        .select("client_key, away_until, reason");
      if (error) throw error;
      return (data || []) as { client_key: string; away_until: string; reason: string | null }[];
    },
    staleTime: 60 * 1000,
  });

  const awayByKey = useMemo(() => {
    const todayKey = practiceDateKey(new Date());
    const map: Record<string, { until: string; reason: string | null }> = {};
    for (const r of awayRows) {
      if (r.away_until >= todayKey) map[r.client_key] = { until: r.away_until, reason: r.reason };
    }
    return map;
  }, [awayRows]);

  const setAway = useCallback(
    async (key: string, untilISO: string | null, reason?: string) => {
      try {
        if (!untilISO) {
          await supabase.from("timetable_client_away").delete().eq("client_key", key);
        } else {
          const { data: userData } = await supabase.auth.getUser();
          await supabase.from("timetable_client_away").upsert(
            { user_id: userData?.user?.id, client_key: key, away_until: untilISO, reason: reason ?? null },
            { onConflict: "user_id,client_key" },
          );
        }
        await queryClient.invalidateQueries({ queryKey: ["timetable-away"] });
      } catch (e) {
        showError((e as { message?: string } | undefined)?.message || "Couldn't update away status.");
      }
    },
    [queryClient],
  );

  // Per-client scheduling prefs: availability windows + a cadence override.
  const { data: availabilityRows = [] } = useQuery({
    queryKey: ["timetable-availability"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("timetable_client_availability")
        .select("client_key, windows, note, cadence_days, buffer_before_min, session_length_min, event_type_id");
      if (error) throw error;
      return (data || []) as {
        client_key: string;
        windows: AvailabilityWindow[];
        note: string | null;
        cadence_days: number | null;
        buffer_before_min: number | null;
        session_length_min: number | null;
        event_type_id: string | null;
      }[];
    },
    staleTime: 60 * 1000,
  });

  const availabilityByKey = useMemo(() => {
    const map: Record<string, { windows: AvailabilityWindow[]; note: string | null; cadenceDays: number | null; bufferBeforeMin: number | null; sessionLengthMin: number | null; eventTypeId: string | null }> = {};
    for (const r of availabilityRows) {
      map[r.client_key] = {
        windows: Array.isArray(r.windows) ? r.windows : [],
        note: r.note,
        cadenceDays: r.cadence_days ?? null,
        bufferBeforeMin: r.buffer_before_min ?? null,
        sessionLengthMin: r.session_length_min ?? null,
        eventTypeId: r.event_type_id ?? null,
      };
    }
    return map;
  }, [availabilityRows]);

  // Merge-save: only the passed fields change; the rest carry over. Deletes the
  // row when nothing meaningful is left.
  const saveClientPrefs = useCallback(
    async (
      key: string,
      patch: { windows?: AvailabilityWindow[]; note?: string | null; cadenceDays?: number | null; bufferBeforeMin?: number | null; sessionLengthMin?: number | null; eventTypeId?: string | null },
    ) => {
      try {
        const current = availabilityByKey[key] ?? { windows: [], note: null, cadenceDays: null, bufferBeforeMin: null, sessionLengthMin: null, eventTypeId: null };
        const windows = patch.windows ?? current.windows;
        const note = patch.note !== undefined ? patch.note : current.note;
        const cadenceDays = patch.cadenceDays !== undefined ? patch.cadenceDays : current.cadenceDays;
        const bufferBeforeMin = patch.bufferBeforeMin !== undefined ? patch.bufferBeforeMin : current.bufferBeforeMin;
        const sessionLengthMin = patch.sessionLengthMin !== undefined ? patch.sessionLengthMin : current.sessionLengthMin;
        const eventTypeId = patch.eventTypeId !== undefined ? patch.eventTypeId : current.eventTypeId;

        if (!windows.length && !note && cadenceDays == null && bufferBeforeMin == null && sessionLengthMin == null && !eventTypeId) {
          await supabase.from("timetable_client_availability").delete().eq("client_key", key);
        } else {
          const { data: userData } = await supabase.auth.getUser();
          await supabase.from("timetable_client_availability").upsert(
            {
              user_id: userData?.user?.id,
              client_key: key,
              windows,
              note: note ?? null,
              cadence_days: cadenceDays,
              buffer_before_min: bufferBeforeMin,
              session_length_min: sessionLengthMin,
              event_type_id: eventTypeId,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "user_id,client_key" },
          );
        }
        await queryClient.invalidateQueries({ queryKey: ["timetable-availability"] });
      } catch (e) {
        showError((e as { message?: string } | undefined)?.message || "Couldn't update scheduling prefs.");
      }
    },
    [queryClient, availabilityByKey],
  );

  // The live draft, shaped as (unsaved) proposals so it renders on the fortnight
  // mock-up alongside real bookings + iCloud commitments before you pencil it in.
  const draftPreviewProposals = useMemo<BookingProposal[]>(
    () =>
      draftAssignments.map((a) => ({
        id: `draft:${a.clientId}`,
        user_id: "",
        client_id: null,
        student_name: a.name,
        student_email: a.email ?? null,
        kind: a.kind,
        event_type_id: null,
        slot_start: a.slotStart.toISOString(),
        slot_end: a.slotEnd.toISOString(),
        status: "suggested",
        calcom_booking_id: null,
        appointment_id: null,
        reason: a.reason,
        created_at: "",
        updated_at: "",
        confirmed_at: null,
      })),
    [draftAssignments],
  );

  // Pencil in a single draft session by clicking its blue card on the calendar.
  const pencilInDraft = async (p: BookingProposal): Promise<BookingProposal | null> => {
    const clientKey = String(p.id).replace(/^draft:/, "");
    const a = draftAssignments.find((x) => x.clientId === clientKey);
    if (!a) return null;
    const baseKey = clientKey.split("#")[0];
    const original = autoDraftClients.find((c) => c.key === baseKey);
    try {
      const created = await createProposal({
        kind: a.kind,
        clientId: a.kind === "fnh" ? original?.id ?? null : null,
        studentName: a.name,
        studentEmail: a.kind === "voice" ? a.email ?? original?.id ?? null : null,
        eventTypeId: a.kind === "fnh" ? fnhEventType : voiceEventType,
        slotStart: a.slotStart.toISOString(),
        slotEnd: a.slotEnd.toISOString(),
      });
      setDraftAssignments((prev) => prev.filter((x) => x.clientId !== clientKey));
      showSuccess(`Penciled in ${a.name}.`);
      return created ?? null;
    } catch (e) {
      showError((e as { message?: string } | undefined)?.message || "Couldn't pencil in.");
      return null;
    }
  };

  // Resolve a proposal's client email (voice carries it; FNH needs a lookup).
  const resolveProposalEmail = (p: BookingProposal): string | null => {
    if (String(p.id).startsWith("draft:")) {
      const key = String(p.id).replace(/^draft:/, "");
      return draftAssignments.find((x) => x.clientId === key)?.email ?? null;
    }
    if (p.student_email) return p.student_email;
    if (p.client_id) return fnhClients.find((c) => c.id === p.client_id)?.email ?? null;
    return null;
  };

  const autoDraftClients = useMemo<AutoDraftClient[]>(() => {
    const today = practiceStartOfDay(now);
    const out: AutoDraftClient[] = [];

    // Never draft the practitioner's own records.
    const PRACTITIONER_EMAILS = new Set(
      ["info@danielebuatti.com", "daniele.buatti@gmail.com"].map((e) => e.toLowerCase()),
    );
    const isPractitioner = (email: string | null, name: string | null) =>
      (email && PRACTITIONER_EMAILS.has(email.toLowerCase())) ||
      (name || "").trim().toLowerCase() === "daniele buatti";

    // Pencilled/confirmed proposals count as upcoming sessions too, so a client
    // already penciled in for a week isn't re-drafted (and doubled up) there.
    const proposalUpFnh = new Map<string, Date[]>();
    const proposalUpVoice = new Map<string, Date[]>();
    for (const p of proposals) {
      if (p.status === "dropped" || !p.slot_start) continue;
      const d = new Date(p.slot_start);
      if (isNaN(d.getTime()) || d < today) continue;
      if (p.kind === "fnh" && p.client_id) {
        (proposalUpFnh.get(p.client_id) ?? proposalUpFnh.set(p.client_id, []).get(p.client_id)!).push(d);
      } else if (p.kind === "voice" && p.student_email) {
        const em = p.student_email.toLowerCase();
        (proposalUpVoice.get(em) ?? proposalUpVoice.set(em, []).get(em)!).push(d);
      }
    }

    // FNH — full datetimes from the appointments table.
    for (const c of enrichedClients) {
      if (isPractitioner(c.email, c.name)) continue;
      const appts = appointmentsData.filter((a) => a.client_id === c.id && a.status !== "Cancelled");
      const past = appts.map((a) => new Date(a.date)).filter((d) => !isNaN(d.getTime()) && d < today);
      const upcoming = [
        ...appts.map((a) => new Date(a.date)).filter((d) => !isNaN(d.getTime()) && d >= today),
        ...(proposalUpFnh.get(c.id) ?? []),
      ];
      const last = past.length ? new Date(Math.max(...past.map((d) => d.getTime()))) : null;
      out.push({ key: `fnh:${c.id}`, kind: "fnh", id: c.id, name: c.name || "Unknown", email: c.email, pastSessions: past, upcomingSessions: upcoming, lastSessionAt: last, timeKnown: true });
    }

    // Voice — merge two history sources per student:
    //   • voice_bookings: has a reliable lesson_time (best time signal)
    //   • Notion lessons: fuller history, but often date-only
    // We prefer TIMED sessions for the time-of-day; only fall back to date-only
    // (weekday, "time flexible") when a student has no timed session at all.
    const parseMins = (time: string | null): number | null => {
      if (!time) return null;
      const first = String(time).split(/[–—-]/)[0].replace(/(UTC|AEST|AEDT|GMT[+-]\d+)/gi, "").trim();
      const m = first.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
      if (!m) return null;
      let h = parseInt(m[1], 10);
      const mn = parseInt(m[2], 10);
      const ap = m[3]?.toUpperCase();
      if (ap === "PM" && h !== 12) h += 12;
      if (ap === "AM" && h === 12) h = 0;
      return h * 60 + mn;
    };
    const timed = new Map<string, Date[]>();
    const dateOnly = new Map<string, Date[]>();
    const durations = new Map<string, number[]>();
    const voiceUpcoming = new Map<string, Date[]>();

    // Duration from a "4:00 PM – 4:45 PM" range, snapped to 30/45/60.
    const parseRangeDuration = (time: string | null): number | null => {
      if (!time) return null;
      const parts = String(time).split(/[–—-]/);
      if (parts.length < 2) return null;
      const a = parseMins(parts[0]);
      const b = parseMins(parts[1]);
      if (a == null || b == null) return null;
      let diff = b - a;
      if (diff < 0) diff += 1440;
      if (diff <= 0 || diff > 120) return null;
      return [30, 45, 60].reduce((best, d) => (Math.abs(d - diff) < Math.abs(best - diff) ? d : best), 45);
    };

    // voice_bookings (timed).
    for (const b of voiceBookingsData) {
      const email = (b.student_email || "").toLowerCase();
      if (!email) continue;
      const dur = parseRangeDuration(b.lesson_time);
      if (dur) (durations.get(email) ?? durations.set(email, []).get(email)!).push(dur);
      const mins = parseMins(b.lesson_time);
      const [y, mo, d] = String(b.lesson_date).split("T")[0].split("-").map(Number);
      if (!y || !mo || !d) continue;
      if (mins == null) {
        const dt = practiceWallToUtc(y, mo, d, 12, 0);
        if (dt < today) (dateOnly.get(email) ?? dateOnly.set(email, []).get(email)!).push(dt);
        continue;
      }
      const dt = practiceWallToUtc(y, mo, d, Math.floor(mins / 60), mins % 60);
      if (dt < today) (timed.get(email) ?? timed.set(email, []).get(email)!).push(dt);
      else (voiceUpcoming.get(email) ?? voiceUpcoming.set(email, []).get(email)!).push(dt);
    }
    // Notion lessons (timed if the Date property carries a time, else date-only).
    for (const l of voiceLessons) {
      const email = (l.studentEmail || "").toLowerCase();
      if (!email || !l.date) continue;
      const raw = String(l.date);
      const hasTime = /T\d{2}:\d{2}/.test(raw) && !/T00:00(:00)?/.test(raw);
      const [yy, mm, dd] = raw.split("T")[0].split("-").map(Number);
      if (!yy || !mm || !dd) continue;
      const timePart = hasTime ? raw.split("T")[1]?.slice(0, 5) : "12:00";
      const [hh, mi] = timePart.split(":").map(Number);
      const dt = practiceWallToUtc(yy, mm, dd, hh ?? 12, mi ?? 0);
      if (isNaN(dt.getTime()) || dt >= today) continue;
      if (hasTime) (timed.get(email) ?? timed.set(email, []).get(email)!).push(dt);
      else (dateOnly.get(email) ?? dateOnly.set(email, []).get(email)!).push(dt);
    }

    for (const s of enrichedVoiceStudents) {
      const email = (s.email || "").toLowerCase();
      if (!email || isPractitioner(s.email, s.name)) continue;
      const timedArr = timed.get(email) ?? [];
      const timeKnown = timedArr.length > 0;
      const past = timeKnown ? timedArr : (dateOnly.get(email) ?? []);
      const last = past.length ? new Date(Math.max(...past.map((d) => d.getTime()))) : null;
      // Their usual lesson length = the most common duration seen.
      const durs = durations.get(email) ?? [];
      let typicalDurationMin: number | null = null;
      if (durs.length) {
        const counts = new Map<number, number>();
        for (const d of durs) counts.set(d, (counts.get(d) ?? 0) + 1);
        typicalDurationMin = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
      }
      out.push({
        key: `voice:${email}`,
        kind: "voice",
        id: email,
        name: s.name || "Unknown",
        email: s.email,
        pastSessions: past,
        upcomingSessions: [...(voiceUpcoming.get(email) ?? []), ...(proposalUpVoice.get(email) ?? [])],
        lastSessionAt: last,
        timeKnown,
        typicalDurationMin,
      });
    }
    return out;
  }, [enrichedClients, appointmentsData, enrichedVoiceStudents, voiceLessons, voiceBookingsData, proposals, now]);

  // Open Cal.com slots across the window (future only). FNH-event slots are
  // tagged kind:"fnh"; voice-event (30-min) slots kind:"voice". The scheduler
  // matches each client to their own kind's grid so voice clients see the finer
  // 30-min start times the 60-min FNH grid doesn't expose.
  const autoDraftOpenSlots = useMemo<OpenSlot[]>(() => {
    const nowMs = Date.now();
    const out: OpenSlot[] = [];
    for (const list of Object.values(slots)) {
      for (const s of list) {
        const start = new Date(s.start);
        if (isNaN(start.getTime()) || start.getTime() <= nowMs) continue;
        out.push({ start, durationMin: 60, kind: "fnh", eventDurationMin: 60 });
      }
    }
    for (const [durStr, map] of Object.entries(voiceSlotsByDur)) {
      const dur = Number(durStr);
      for (const list of Object.values(map)) {
        for (const s of list) {
          const start = new Date(s.start);
          if (isNaN(start.getTime()) || start.getTime() <= nowMs) continue;
          out.push({ start, durationMin: dur, kind: "voice", eventDurationMin: dur });
        }
      }
    }
    return out;
  }, [slots, voiceSlotsByDur]);

  // Practitioner busy blocks: iCloud events + whole-day blocked dates + the
  // time ranges of existing Cal.com bookings (so a slot whose START differs
  // from a booked slot's start — e.g. a 30-min voice lesson at 10:00 and a
  // 45-min grid slot at 10:15 — still can't be drafted over it).
  const autoDraftBusy = useMemo<BusyBlock[]>(() => {
    const out: BusyBlock[] = [];
    for (const ev of icloudEvents) {
      if (!ev.start) continue;
      if (ev.allDay) {
        const d = new Date(ev.start);
        out.push({ start: practiceStartOfDay(d), end: practiceEndOfDay(d) });
      } else if (ev.end) {
        out.push({ start: new Date(ev.start), end: new Date(ev.end) });
      }
    }
    for (const key of blockedDates) {
      const [y, mo, d] = key.split("-").map(Number);
      if (y && mo && d) out.push({ start: practiceWallToUtc(y, mo, d, 0, 0), end: practiceWallToUtc(y, mo, d, 23, 59) });
    }
    for (const b of enrichedBookings) {
      if (!b.start) continue;
      const start = new Date(b.start);
      if (isNaN(start.getTime())) continue;
      const end = new Date(start.getTime() + minutesForEventType(b.eventTypeId, b.source) * 60 * 1000);
      out.push({ start, end });
    }
    // Pencilled/confirmed proposals also occupy their time range, so a draft
    // can't be placed overlapping them (even at a different slot start).
    for (const p of proposals) {
      if (!p.slot_start || !p.slot_end || p.status === "dropped") continue;
      const start = new Date(p.slot_start);
      const end = new Date(p.slot_end);
      if (isNaN(start.getTime()) || isNaN(end.getTime())) continue;
      out.push({ start, end });
    }
    return out;
  }, [icloudEvents, blockedDates, enrichedBookings, proposals]);

  // Slots already taken by real bookings or existing proposals.
  const autoDraftTaken = useMemo<string[]>(() => {
    const out: string[] = [];
    for (const list of Object.values(bookings)) {
      for (const b of list) if (b.start) out.push(new Date(b.start).toISOString());
    }
    for (const p of proposals) if (p.slot_start) out.push(new Date(p.slot_start).toISOString());
    return out;
  }, [bookings, proposals]);

  // Pencilled + confirmed proposals per client key, for the cadence visualiser.
  const existingByKey = useMemo<Record<string, { start: string; status: "pencilled" | "confirmed" }[]>>(() => {
    const map: Record<string, { start: string; status: "pencilled" | "confirmed" }[]> = {};
    for (const p of proposals) {
      if (!p.slot_start || p.status === "dropped") continue;
      const key = p.kind === "fnh" ? (p.client_id ? `fnh:${p.client_id}` : null) : (p.student_email ? `voice:${p.student_email.toLowerCase()}` : null);
      if (!key) continue;
      (map[key] ??= []).push({ start: p.slot_start, status: p.status === "confirmed" ? "confirmed" : "pencilled" });
    }
    return map;
  }, [proposals]);

  const stateFor = (d: Date): DayState => {
    const key = zonedDateKey(d);
    if (blockedDates.includes(key)) return DayState.BLOCKED;
    if ((bookings[key] || []).length > 0) return DayState.BOOKED;
    if ((slots[key] || []).length > 0) return DayState.OPEN;
    return DayState.EMPTY;
  };

  // Manual "Pencil in" dialog lists the slot grid for the kind being planned:
  // FNH uses the default 60-min grid, voice uses its own 30/45/60-min grid so a
  // voice proposal is always pencilled at a time that's actually open for voice.
  const slotListForDay = (d: Date): SlotInfo[] => {
    const key = zonedDateKey(d);
    if (kind === "voice") {
      const dur = minutesForEventType(eventTypeId, "voice");
      return voiceSlotsByDur[dur]?.[key] || slots[key] || [];
    }
    return slots[key] || [];
  };

  const summary = useMemo(() => {
    let openSlots = 0;
    let booked = 0;
    let blocked = 0;
    dateRange.forEach((d) => {
      const key = zonedDateKey(d);
      openSlots += (slots[key] || []).length;
      booked += (bookings[key] || []).length;
      if (blockedDates.includes(key)) blocked++;
    });
    return { openSlots, booked, blocked, days: dateRange.length };
  }, [dateRange, slots, bookings, blockedDates]);

  // Weekly forecast buckets for the bar chart
  const forecastData = useMemo(() => {
    const weeksArr: { label: string; open: number; booked: number; blocked: number }[] = [];
    const firstMonday = practiceStartOfWeek(new Date());
    for (let w = 0; w < VIEW_RANGE_WEEKS; w++) {
      const weekStart = practiceAddDays(firstMonday, w * 7);
      let open = 0;
      let booked = 0;
      let blocked = 0;
      for (let i = 0; i < 7; i++) {
        const d = practiceAddDays(weekStart, i);
        const key = practiceDateKey(d);
        open += (slots[key] || []).length;
        booked += (bookings[key] || []).length;
        if (blockedDates.includes(key)) blocked++;
      }
      weeksArr.push({
        label: `W${w + 1} ${practiceFormat(weekStart, "d MMM")}`,
        open,
        booked,
        blocked,
      });
    }
    return weeksArr;
  }, [slots, bookings, blockedDates]);

  // ── Proposal actions ──────────────────────────────────────────
  const handleCreateProposal = async (slotStart: string, slotEnd: string) => {
    if (kind === "fnh" && !selectedClientId) {
      showError("Pick an FNH client first.");
      return;
    }
    if (kind === "voice" && !selectedStudentEmail) {
      showError("Pick a voice student first.");
      return;
    }
    setWorking(true);
    try {
      const created = await createProposal({
        kind,
        clientId: kind === "fnh" ? selectedClientId : null,
        studentName: kind === "voice" ? selectedStudentName : null,
        studentEmail: kind === "voice" ? selectedStudentEmail : null,
        eventTypeId,
        slotStart,
        slotEnd,
      });
      showSuccess("Pencilled in as Proposed.");
      setCreateOpen(false);
      setPickingDay(null);
      setProposalFor(created);
      setManageOpen(true);
    } catch (err) {
      showError(err instanceof Error ? err.message : "Could not create proposal.");
    } finally {
      setWorking(false);
    }
  };

  const handleConfirm = async () => {
    if (!proposalFor) return;
    setWorking(true);
    try {
      const updated = await confirmProposal(proposalFor);
      showSuccess("Confirmed — booking created in Cal.com.");
      setProposalFor(updated);
      setManageOpen(false);
      // Confirmed proposals render as rose booking chips from `bookings`, which
      // only the Cal.com fetch populates — refetch so the new booking shows up
      // immediately instead of on the next page reload. Also invalidate the
      // appointment linkage query so client linkage catches up after the webhook.
      await queryClient.invalidateQueries({ queryKey: ["timetable-client-appointments"] });
      fetchData();
    } catch (err) {
      showError(err instanceof Error ? err.message : "Could not confirm proposal.");
    } finally {
      setWorking(false);
    }
  };

  const handleDrop = async () => {
    if (!proposalFor) return;
    setWorking(true);
    try {
      await dropProposal(proposalFor.id);
      showSuccess("Proposal dropped.");
      setManageOpen(false);
      setProposalFor(null);
      // Dropping frees its Cal.com slot back to "open" — refetch so the grid
      // reflects it immediately. Also invalidate the appointment linkage query.
      await queryClient.invalidateQueries({ queryKey: ["timetable-client-appointments"] });
      fetchData();
    } catch (err) {
      showError(err instanceof Error ? err.message : "Could not drop proposal.");
    } finally {
      setWorking(false);
    }
  };

  const handleSendEmail = async (days: number) => {
    setSendingEmail(true);
    try {
      const { data, error } = await supabase.functions.invoke<{
        success?: boolean;
        eventCount?: number;
        dayCount?: number;
        sentTo?: string;
        error?: string;
      }>("gmail-schedule-email", { body: { days } });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || "Could not send schedule email.");
      showSuccess(`Schedule email sent (${data.eventCount ?? 0} events over ${data.dayCount ?? 0} days).`);
    } catch (err) {
      showError(err instanceof Error ? err.message : "Could not send schedule email.");
    } finally {
      setSendingEmail(false);
    }
  };

  const handleCancelAppointment = async () => {
    const appt = appointmentFor;
    if (!appt) return;
    setCancellingAppt(true);
    try {
      if (appt.source === "voice") {
        const { error: invokeError } = await supabase.functions.invoke("voice-cancel-lesson", {
          body: { calcomBookingId: appt.calcomUid },
        });
        if (invokeError) throw invokeError;
        if (appt.voiceBookingId) {
          await supabase.from("voice_bookings").update({ status: "cancelled" }).eq("id", appt.voiceBookingId);
        }
      } else if (appt.calcomUid) {
        const { error: invokeError } = await supabase.functions.invoke("delete-external-appointment", {
          body: { calcomBookingId: appt.calcomUid },
        });
        if (invokeError) throw invokeError;
        if (appt.appointmentId) {
          await supabase.from("appointments").update({ status: "Cancelled" }).eq("id", appt.appointmentId);
        }
      }
      if (appt.proposalId) {
        await supabase
          .from("booking_proposals")
          .update({ status: "dropped", updated_at: new Date().toISOString() })
          .eq("id", appt.proposalId);
      }
      // Optionally email the client a cancellation note.
      if (emailOnCancel && appt.attendeeEmail && cancelMessage.trim()) {
        const { error: emailErr } = await supabase.functions.invoke("send-cancellation-email", {
          body: { to: appt.attendeeEmail, message: cancelMessage, startISO: appt.start },
        });
        if (emailErr) showError(`Cancelled, but the email failed: ${emailErr.message}`);
        else showSuccess("Booking cancelled and client notified.");
      } else {
        showSuccess("Booking cancelled — slot freed in Cal.com.");
      }
      setAppointmentFor(null);
      setConfirmCancelOpen(false);
      fetchData();
    } catch (err) {
      showError(err instanceof Error ? err.message : "Could not cancel booking.");
    } finally {
      setCancellingAppt(false);
    }
  };

  const openDay = (d: Date) => {
    if (stateFor(d) !== DayState.OPEN) return;
    setPickingDay(d);
    setCreateOpen(true);
  };

  const handleSetOutOfOffice = async () => {
    if (!oooStart || !oooEnd) {
      showError("Please pick a start and end.");
      return;
    }
    const start = parsePracticeDatetimeLocal(oooStart);
    const end = parsePracticeDatetimeLocal(oooEnd);
    if (!start || !end) {
      showError("Please pick valid start and end times.");
      return;
    }
    if (end <= start) {
      showError("End must be after start.");
      return;
    }
    setSettingOoo(true);
    try {
      const { error: invokeError } = await supabase.functions.invoke("calcom-ooo-block", {
        body: {
          action: "set",
          start: start.toISOString(),
          end: end.toISOString(),
          reason: oooReason.trim() || "unspecified",
        },
      });
      if (invokeError) throw invokeError;
      showSuccess("Out-of-office block created — these times are now busy on Cal.com.");
      setOooOpen(false);
      setOooStart("");
      setOooEnd("");
      setOooReason("");
      fetchData();
    } catch (err) {
      showError(err instanceof Error ? err.message : "Could not create out-of-office block.");
    } finally {
      setSettingOoo(false);
    }
  };

  const openProposal = (p: BookingProposal) => {
    setProposalFor(p);
    setManageOpen(true);
  };

  return (
    <div className="w-full px-4 md:px-6 py-6 space-y-6">
      {/* Pull-to-refresh indicator */}
      <div
        className={cn(
          "pointer-events-none flex items-center justify-center transition-[height,opacity] overflow-hidden",
          pullDist > 0 ? "opacity-100" : "opacity-0 h-0"
        )}
        style={{ height: pullDist > 0 ? pullDist : 0 }}
      >
        <span className={cn("flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground")}>
          <RefreshCw
            size={14}
            className={cn(pullDist >= PULL_THRESHOLD && "text-primary-strong", loading && "animate-spin")}
          />
          {pullDist >= PULL_THRESHOLD ? "Release to refresh" : loading ? "Refreshing…" : "Pull to refresh"}
        </span>
      </div>
      {/* Header */}
      <PageHeader
        icon={CalendarRange}
        title="Timetable"
        subtitle="Plan the fortnight, pencil in proposals, then confirm bookings."
        actions={
          <>
            <Badge className="bg-primary/10 text-primary-strong border-none" variant="outline">
              {summary.openSlots} open
            </Badge>
            <Badge className="bg-destructive/10 text-destructive-strong border-none" variant="outline">
              {summary.booked} booked
            </Badge>
            <Badge className="bg-muted text-muted-foreground border-none" variant="outline">
              {summary.blocked} blocked
            </Badge>
            <Button variant="ghost" size="icon" onClick={fetchData} disabled={loading} aria-label="Refresh timetable" title="Refresh">
              <RefreshCw size={15} className={cn(loading && "animate-spin")} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowAllDay((v) => !v)}
              aria-pressed={showAllDay}
              aria-label="Toggle all-day events"
              title={showAllDay ? "Hide all-day events" : "Show all-day events"}
              className={cn(showAllDay && "bg-primary/10 text-primary-strong hover:bg-primary/15")}
            >
              <CalendarDays size={15} />
            </Button>
            <OverflowMenu
              label="Timetable options"
              actions={[
                {
                  label: "Email schedule",
                  icon: Mail,
                  onSelect: () => handleSendEmail(14),
                  disabled: sendingEmail,
                },
                { label: "Out of office", icon: Plane, onSelect: () => setOooOpen(true) },
              ]}
            />
          </>
        }
      />

      {/* Every pencilled booking still to confirm, without paging fortnights to find it. */}
      <PendingBookingsPanel />

      {/* Phase 3: iCloud calendar status */}
      <GcalStatusRow
        events={icloudEvents}
        total={icloudTotal}
        loading={icloudLoading}
        error={icloudError}
      />

      {/* Phase 2: planner bar — manual single-booking controls (session type,
          event type, client). Irrelevant on Auto-draft, which drives everything
          from the client list, so hide it there for a cleaner jump-in view. */}
      {tab !== "autodraft" && (
      <PlannerBar
        kind={kind}
        onKindChange={setKind}
        fnhEventType={fnhEventType}
        onFnhEventType={setFnhEventType}
        voiceEventType={voiceEventType}
        onVoiceEventType={setVoiceEventType}
        selectedClientId={selectedClientId}
        onSelectedClientId={setSelectedClientId}
        selectedStudentEmail={selectedStudentEmail}
        onSelectStudent={(name, email) => {
          setSelectedStudentName(name);
          setSelectedStudentEmail(email);
        }}
        fnhClients={enrichedClients}
        voiceStudents={enrichedVoiceStudents}
      />
      )}

      <LegendRow />

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <div className="sticky top-0 z-10 bg-background border-b border-border -mx-4 px-4 md:-mx-6 md:px-6 py-2">
          <TabsList className="h-11 w-full justify-start gap-1 overflow-x-auto no-scrollbar bg-muted/60 rounded-xl p-1 sm:h-10 sm:w-auto [&>button]:h-full [&>button]:shrink-0 max-sm:[&>button]:px-2 max-sm:[&>button]:text-[12px] max-sm:[&_svg]:hidden">
            <TabsTrigger value="fortnight" className="gap-2">
              <CalendarDays size={14} /> Fortnightly mock-up
            </TabsTrigger>
            <TabsTrigger value="forecast" className="gap-2">
              <TrendingUp size={14} /> Forward forecast
            </TabsTrigger>
            <TabsTrigger value="autodraft" className="gap-2">
              <Sparkles size={14} /> Auto-draft
            </TabsTrigger>
            {suggestions.length > 0 && (
              <TabsTrigger value="suggestions" className="gap-2">
                <Sparkles size={14} /> Suggestions
                <span className="ml-1 h-5 w-5 rounded-full bg-primary text-[11px] font-semibold tabular-nums text-primary-foreground flex items-center justify-center leading-none">
                  {suggestions.length}
                </span>
              </TabsTrigger>
            )}
          </TabsList>
        </div>

        <TabsContent value="fortnight" className="m-0 mt-4">
          <FortnightMockup
            dateRange={dateRange.slice(fortnightIndex * 14, fortnightIndex * 14 + 14)}
            totalFortnights={Math.ceil(dateRange.length / 14)}
            fortnightIndex={fortnightIndex}
            onPrev={() => setFortnightIndex((i) => Math.max(0, i - 1))}
            onNext={() =>
              setFortnightIndex((i) =>
                Math.min(Math.ceil(dateRange.length / 14) - 1, i + 1)
              )
            }
            slots={slots}
            bookings={bookingsByDate}
            blockedDates={blockedDates}
            icloudEvents={visibleIcloudEvents}
            stateFor={stateFor}
            proposals={proposalsInWindow}
            loading={loading}
            error={error}
            onOpenDay={openDay}
            onOpenProposal={openProposal}
            onOpenBooking={setAppointmentFor}
            onOpenEvent={setEventFor}
          />
        </TabsContent>

        <TabsContent value="forecast" className="m-0 mt-4">
          <ForecastPlot
            data={forecastData}
            proposals={proposalsInWindow}
            loading={loading}
            error={error}
          />
        </TabsContent>

        <TabsContent value="autodraft" className="m-0 mt-4">
          <AutoDraftPanel
            clients={autoDraftClients}
            openSlots={autoDraftOpenSlots}
            busyBlocks={autoDraftBusy}
            takenSlotStarts={autoDraftTaken}
            fnhDurationMin={60}
            voiceDurationMin={45}
            onAccept={(input) =>
              createProposal({
                ...input,
                // Per-client service/rate chosen in the panel; fall back to the
                // page default event type for that kind.
                eventTypeId: input.eventTypeId ?? (input.kind === "fnh" ? fnhEventType : voiceEventType),
              })
            }
            onDraftChange={setDraftAssignments}
            awayByKey={awayByKey}
            onSetAway={setAway}
            availabilityByKey={availabilityByKey}
            existingByKey={existingByKey}
            onSavePrefs={saveClientPrefs}
            onEmailTimes={async (a, message) => {
              const { error } = await supabase.functions.invoke("send-proposed-times", {
                body: { to: a.email, name: a.name, startISO: a.slotStart.toISOString(), kind: a.kind, message },
              });
              if (error) {
                showError(error.message || "Couldn't send email.");
                throw error;
              }
              showSuccess(`Emailed ${a.name} their proposed time.`);
            }}
            calendarPreview={
              <div className="space-y-8">
                {[0, 1, 2, 3, 4, 5].map((fi) => {
                  const slice = dateRange.slice(fi * 14, fi * 14 + 14);
                  if (slice.length === 0) return null;
                  return (
                    <FortnightMockup
                      key={fi}
                      dateRange={slice}
                      totalFortnights={Math.ceil(dateRange.length / 14)}
                      fortnightIndex={fi}
                      onPrev={() => {}}
                      onNext={() => {}}
                      hideNav
                      title={`Fortnight ${fi + 1} · ${practiceFormat(slice[0], "d MMM")} – ${practiceFormat(slice[slice.length - 1], "d MMM")}`}
                      hiddenWeeks={hiddenWeeks}
                      onToggleWeek={(key) =>
                        setHiddenWeeks((prev) => {
                          const next = new Set(prev);
                          if (next.has(key)) next.delete(key); else next.add(key);
                          return next;
                        })
                      }
                      slots={slots}
                      bookings={bookingsByDate}
                      blockedDates={blockedDates}
                      icloudEvents={visibleIcloudEvents}
                      stateFor={stateFor}
                      proposals={[...proposalsInWindow, ...draftPreviewProposals]}
                      loading={loading}
                      error={error}
                      onOpenDay={openDay}
                      onOpenProposal={(p) => { setWorkflowFor(p); setWorkflowEmailOpen(false); }}
                      onOpenBooking={setAppointmentFor}
                      onOpenEvent={setEventFor}
                    />
                  );
                })}
              </div>
            }
          />
        </TabsContent>

        <TabsContent value="suggestions" className="m-0 mt-4">
          <SuggestionsPanel
            suggestions={suggestions}
            onAccept={async (s) => {
              setWorking(true);
              try {
                const slot = s.availableSlots[0];
                if (!slot) return;
                const slotStart = new Date(slot.start).getTime();
                const isVoice = s.source === "voice-pattern" || !!enrichedVoiceStudents.find((vs) => vs.id === s.clientId);
                // Voice suggestions carry the voice student's UUID as clientId —
                // match the voice student for email AND use their booked length
                // for the proposal duration (not the FNH 60-min default).
                const schedEventType = isVoice ? voiceEventType : fnhEventType;
                const durMin = minutesForEventType(schedEventType, isVoice ? "voice" : "fnh");
                const endIso = new Date(slotStart + durMin * 60 * 1000).toISOString();
                const voiceStudent = isVoice ? enrichedVoiceStudents.find((vs) => vs.id === s.clientId) : undefined;
                await createProposal({
                  kind: isVoice ? "voice" : "fnh",
                  clientId: isVoice ? null : s.clientId,
                  studentName: isVoice ? s.clientName : null,
                  studentEmail: isVoice ? voiceStudent?.email || null : null,
                  eventTypeId: schedEventType,
                  slotStart: slot.start,
                  slotEnd: endIso,
                });
                showSuccess(`Proposal created for ${s.clientName} — confirm to book.`);
              } catch (err) {
                showError(err instanceof Error ? err.message : "Failed to create proposal.");
              } finally {
                setWorking(false);
              }
            }}
            working={working}
          />
        </TabsContent>
      </Tabs>

      {/* Create proposal dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pencil in a proposal</DialogTitle>
            <DialogDescription>
              {pickingDay ? practiceFormat(pickingDay, "EEEE d MMM yyyy") : ""} — choose a slot time to
              propose for {kind === "fnh" ? "an FNH session" : "a voice lesson"}.
            </DialogDescription>
          </DialogHeader>
          {pickingDay && (
            <div className="grid gap-2 max-h-72 overflow-y-auto pr-1">
              {(slotListForDay(pickingDay)).map((s, i) => (
                <Button
                  key={i}
                  variant="outline"
                  className="justify-start h-9 rounded-lg text-[13px] font-medium"
                  disabled={working}
                  onClick={() => {
                    const startIso = new Date(s.start).toISOString();
                    const endIso = new Date(
                      new Date(s.start).getTime() + minutesForEventType(eventTypeId, kind) * 60 * 1000
                    ).toISOString();
                    handleCreateProposal(startIso, endIso);
                  }}
                >
                  <PenLine size={14} className="mr-2 text-primary-strong" />
                  {practiceFormat(new Date(s.start), "h:mm a")} — {minutesForEventType(eventTypeId, kind)} min
                </Button>
              ))}
              {!slotListForDay(pickingDay).length && (
                <p className="text-[13px] text-muted-foreground">No times on this day.</p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCreateOpen(false)} disabled={working}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manage proposal dialog */}
      <Dialog open={manageOpen} onOpenChange={setManageOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Proposal</DialogTitle>
            <DialogDescription>
              {proposalFor
                ? `${practiceFormat(new Date(proposalFor.slot_start), "EEEE d MMM yyyy, h:mm a")}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {proposalFor && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2">
                <span className="text-[11px] font-medium text-muted-foreground">Who</span>
                <span className="text-[13px] font-semibold text-foreground">
                  {proposalFor.kind === "fnh"
                    ? fnhClients.find((c) => c.id === proposalFor.client_id)?.name ||
                      "FNH client"
                    : proposalFor.student_name || "Voice student"}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2">
                <span className="text-[11px] font-medium text-muted-foreground">Type</span>
                <Badge variant="outline" className="capitalize">
                  {proposalFor.kind}
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2">
                <span className="text-[11px] font-medium text-muted-foreground">Status</span>
                <StatusBadge status={proposalFor.status} />
              </div>
            </div>
          )}
          <DialogFooter className="flex sm:justify-between">
            <Button
              variant="outline"
              className="gap-1.5 rounded-lg"
              onClick={handleDrop}
              disabled={working || proposalFor?.status === "confirmed"}
            >
              <X size={14} /> Drop
            </Button>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setManageOpen(false)} disabled={working}>
                Close
              </Button>
              <Button
                className="gap-1.5 rounded-lg"
                onClick={handleConfirm}
                disabled={working || proposalFor?.status === "confirmed"}
              >
                {working ? <Loader2 className="animate-spin" size={14} /> : <Check size={14} />}
                Confirm booking
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Calendar event detail modal (clickable iCloud event chip) */}
      <Dialog open={eventFor !== null} onOpenChange={(o) => { if (!o) setEventFor(null); }}>
        <DialogContent>
          {eventFor && (() => {
            const start = eventFor.start ? new Date(eventFor.start) : null;
            const end = eventFor.end ? new Date(eventFor.end) : null;
            const minutes = start && end ? differenceInMinutes(end, start) : null;
            const summary = (eventFor.summary || "").toLowerCase();
            // Link the event to a person when their full name appears in it
            // (e.g. "Voice and Piano Coaching … between Daniele Buatti and Nicole Rotenstein").
            const person =
              fnhClients.find((c) => c.name && summary.includes(c.name.toLowerCase())) ||
              voiceStudents.find((v) => v.name && summary.includes(v.name.toLowerCase())) ||
              null;
            const isFnh = !!person && fnhClients.some((c) => c.id === person.id);
            return (
              <>
                <DialogHeader>
                  <DialogTitle className="leading-snug">{eventFor.summary || "Busy"}</DialogTitle>
                  <DialogDescription>From your calendar</DialogDescription>
                </DialogHeader>
                <div className="space-y-2.5">
                  <div className="flex gap-2.5">
                    <div className="flex-1 rounded-lg bg-muted/40 px-3 py-2.5">
                      <div className="text-[11px] font-medium text-muted-foreground">Date</div>
                      <div className="mt-0.5 text-[13px] font-semibold text-foreground">
                        {start ? practiceFormat(start, "EEE d MMM yyyy") : "—"}
                        {start && end && eventFor.allDay && !practiceSameDay(start, practiceAddDays(end, -1)) && end > start
                          ? ` – ${practiceFormat(practiceAddDays(end, -1), "EEE d MMM")}`
                          : ""}
                      </div>
                    </div>
                    <div className="flex-1 rounded-lg bg-muted/40 px-3 py-2.5">
                      <div className="text-[11px] font-medium text-muted-foreground">Time</div>
                      <div className="mt-0.5 text-[13px] font-semibold text-foreground">
                        {eventFor.allDay
                          ? "All day"
                          : start
                            ? `${practiceFormat(start, "h:mm a")}${end ? ` – ${practiceFormat(end, "h:mm a")}` : ""}`
                            : "—"}
                      </div>
                      {!eventFor.allDay && minutes !== null && minutes > 0 && (
                        <div className="text-[11px] text-muted-foreground">
                          {minutes >= 60 ? `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ""}` : `${minutes} min`}
                        </div>
                      )}
                    </div>
                  </div>
                  {eventFor.location && (
                    <div className="rounded-lg bg-muted/40 px-3 py-2.5">
                      <div className="text-[11px] font-medium text-muted-foreground">Location</div>
                      <div className="mt-0.5 text-[13px] font-medium text-foreground break-words">{eventFor.location}</div>
                    </div>
                  )}
                  {person && (
                    <div className="rounded-lg bg-muted/40 px-3 py-2.5">
                      <div className="text-[11px] font-medium text-muted-foreground">{isFnh ? "Client" : "Student"}</div>
                      <div className="mt-0.5 text-[15px] font-semibold text-foreground">{person.name}</div>
                      {person.email && <div className="text-[13px] text-muted-foreground">{person.email}</div>}
                    </div>
                  )}
                  {person && isFnh && (
                    <a
                      href={`/clients/${person.id}`}
                      className="block w-full text-center rounded-lg bg-primary px-3 py-2.5 text-[13px] font-medium text-primary-foreground hover:bg-primary-hover"
                    >
                      Open client record
                    </a>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    This isn't a Cal.com booking the timetable manages — change or cancel it in your calendar.
                  </p>
                </div>
              </>
            );
          })()}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEventFor(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Appointment detail modal (clickable cal.com booking) */}
      <Dialog open={appointmentFor !== null} onOpenChange={(o) => { if (!o) setAppointmentFor(null); }}>
        <DialogContent>
          {appointmentFor && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-[15px] font-semibold text-primary-strong">
                    {(appointmentFor.attendeeName || appointmentFor.title || "?").charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <DialogTitle className="truncate">
                      {appointmentFor.attendeeName || appointmentFor.title || "Appointment"}
                    </DialogTitle>
                    <DialogDescription className="mt-0.5 capitalize">
                      {appointmentFor.source === "voice" ? "Voice lesson" : "FNH clinical session"}
                      {appointmentFor.proposalStatus && appointmentFor.proposalStatus !== "dropped" ? (
                        <span className="ml-2 align-middle">
                          <StatusBadge status={appointmentFor.proposalStatus as BookingProposal["status"]} />
                        </span>
                      ) : null}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>
              <div className="space-y-2.5">
                <div className="rounded-lg bg-muted/40 px-3 py-2.5">
                  <div className="text-[11px] font-medium text-muted-foreground">
                    {appointmentFor.source === "voice" ? "Student" : "Client"}
                  </div>
                  <div className="mt-0.5 text-[15px] font-semibold text-foreground">
                    {appointmentFor.attendeeName || appointmentFor.title || "—"}
                  </div>
                </div>
                {appointmentFor.attendeeEmail && (
                  <div className="rounded-lg bg-muted/40 px-3 py-2.5">
                    <div className="text-[11px] font-medium text-muted-foreground">Email</div>
                    <div className="mt-0.5 text-[13px] font-medium text-foreground break-words">{appointmentFor.attendeeEmail}</div>
                  </div>
                )}
                <div className="flex gap-2.5">
                  <div className="flex-1 rounded-lg bg-muted/40 px-3 py-2.5">
                    <div className="text-[11px] font-medium text-muted-foreground">Date</div>
                    <div className="mt-0.5 text-[13px] font-semibold text-foreground">
                      {appointmentFor.start
                        ? practiceFormat(new Date(appointmentFor.start), "EEE d MMM yyyy")
                        : "—"}
                    </div>
                  </div>
                  <div className="flex-1 rounded-lg bg-muted/40 px-3 py-2.5">
                    <div className="text-[11px] font-medium text-muted-foreground">Time</div>
                    <div className="mt-0.5 text-[13px] font-semibold text-foreground tabular-nums">
                      {appointmentFor.start
                        ? practiceFormat(new Date(appointmentFor.start), "h:mm a")
                        : "—"}
                    </div>
                  </div>
                </div>
                {appointmentFor.title && appointmentFor.title !== appointmentFor.attendeeName && (
                  <div className="rounded-lg bg-muted/40 px-3 py-2.5">
                    <div className="text-[11px] font-medium text-muted-foreground">Title</div>
                    <div className="mt-0.5 text-[13px] font-medium text-foreground break-words">{appointmentFor.title}</div>
                  </div>
                )}
                {appointmentFor.source === "fnh" && appointmentFor.appointmentId && (
                  <a
                    href={`/appointments/${appointmentFor.appointmentId}`}
                    className="block w-full text-center rounded-lg bg-primary px-3 py-2.5 text-[13px] font-medium text-primary-foreground hover:bg-primary-hover"
                  >
                    Open session page
                  </a>
                )}
              </div>
            </>
          )}
          <DialogFooter className="flex sm:justify-between pt-1">
            <Button
              variant="outline"
              className="gap-1.5 rounded-lg border-destructive/30 text-destructive-strong hover:bg-destructive/10 hover:text-destructive-strong"
              onClick={openCancelConfirm}
              disabled={cancellingAppt}
            >
              {cancellingAppt ? <Loader2 className="animate-spin" size={14} /> : <Ban size={14} />}
              Cancel booking
            </Button>
            <Button variant="ghost" onClick={() => setAppointmentFor(null)} disabled={cancellingAppt}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm cancellation */}
      <Dialog open={confirmCancelOpen} onOpenChange={setConfirmCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this booking?</DialogTitle>
            <DialogDescription>
              This cancels the Cal.com booking for{" "}
              <strong>{appointmentFor?.attendeeName || appointmentFor?.title || "this appointment"}</strong>{" "}
              and frees the slot. This can't be undone.
            </DialogDescription>
          </DialogHeader>

          {appointmentFor?.attendeeEmail && (
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-[13px] font-medium cursor-pointer select-none">
                <input type="checkbox" checked={emailOnCancel} onChange={(e) => setEmailOnCancel(e.target.checked)} />
                Email {appointmentFor.attendeeName?.split(" ")[0] || "the client"} a cancellation note
              </label>
              {emailOnCancel && (
                <textarea
                  value={cancelMessage}
                  onChange={(e) => setCancelMessage(e.target.value)}
                  rows={6}
                  className="w-full text-[16px] md:text-[13px] rounded-lg border border-border bg-background px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                />
              )}
            </div>
          )}

          <DialogFooter className="flex sm:justify-between">
            <Button variant="outline" className="rounded-lg" onClick={() => setConfirmCancelOpen(false)} disabled={cancellingAppt}>
              Keep booking
            </Button>
            <Button
              variant="destructive"
              className="gap-1.5 rounded-lg"
              onClick={handleCancelAppointment}
              disabled={cancellingAppt}
            >
              {cancellingAppt ? <Loader2 className="animate-spin" size={14} /> : <Ban size={14} />}
              Yes, cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Session workflow: Draft → Pencilled → Locked in */}
      <Dialog open={workflowFor !== null} onOpenChange={(o) => { if (!o) { setWorkflowFor(null); setWorkflowEmailOpen(false); } }}>
        <DialogContent>
          {workflowFor && (() => {
            const p = workflowFor;
            const isDraft = String(p.id).startsWith("draft:");
            const stage = p.status === "confirmed" ? 2 : p.status === "proposed" ? 1 : 0;
            const email = resolveProposalEmail(p);
            const steps = ["Draft", "Pencilled", "Locked in"];
            return (
              <>
                <DialogHeader>
                  <DialogTitle className="font-serif">
                    {p.student_name || (p.kind === "fnh" ? "FNH session" : "Voice lesson")}
                  </DialogTitle>
                  <DialogDescription>
                    {practiceFormat(new Date(p.slot_start), "EEEE d MMMM yyyy · h:mm a")} · {p.kind === "fnh" ? "FNH" : "Voice"}
                  </DialogDescription>
                </DialogHeader>

                {/* Stepper */}
                <div className="flex items-center gap-1.5 my-1">
                  {steps.map((label, i) => (
                    <div key={label} className="flex items-center gap-1.5 flex-1">
                      <div className={cn(
                        "flex-1 rounded-lg text-center text-[11px] font-semibold py-1.5 border transition-colors",
                        i < stage && "bg-primary/10 text-primary-strong border-primary/25",
                        i === stage && "bg-primary/15 text-primary-strong border-primary/40",
                        i > stage && "text-muted-foreground border-border",
                      )}>
                        {label}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Email panel */}
                {workflowEmailOpen && email && (
                  <div className="space-y-2 rounded-xl border border-border/60 bg-muted/20 p-3">
                    <div className="text-[11px] text-muted-foreground">To {email}</div>
                    <textarea
                      value={workflowMsg}
                      onChange={(e) => setWorkflowMsg(e.target.value)}
                      rows={7}
                      className="w-full text-[16px] md:text-[13px] rounded-lg border border-border bg-background px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="sm" className="rounded-lg" onClick={() => setWorkflowEmailOpen(false)}>Cancel</Button>
                      <Button
                        size="sm"
                        disabled={workflowBusy}
                        className="h-8 rounded-lg px-3 text-[13px] font-medium"
                        onClick={async () => {
                          setWorkflowBusy(true);
                          try {
                            const { error } = await supabase.functions.invoke("send-proposed-times", {
                              body: { to: email, name: p.student_name, startISO: p.slot_start, kind: p.kind, message: workflowMsg },
                            });
                            if (error) throw error;
                            showSuccess(`Emailed ${p.student_name || "the client"}.`);
                            setWorkflowEmailOpen(false);
                          } catch (e) {
                            showError((e as { message?: string } | undefined)?.message || "Couldn't send email.");
                          } finally {
                            setWorkflowBusy(false);
                          }
                        }}
                      >
                        {workflowBusy ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <Mail size={14} className="mr-1.5" />} Send
                      </Button>
                    </div>
                  </div>
                )}

                <DialogFooter className="flex-col sm:flex-row gap-2 sm:justify-between">
                  <div className="flex gap-2">
                    {email && !workflowEmailOpen && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 rounded-lg"
                        onClick={() => {
                          const first = (p.student_name || "there").split(" ")[0];
                          setWorkflowMsg(`Hi ${first},\n\nI've got a time in mind for you — ${practiceFormat(new Date(p.slot_start), "EEEE d MMMM 'at' h:mm a")}. What do you think? If it works I'll lock it in; if not, tell me what suits.\n\nAll the best,\nDaniele`);
                          setWorkflowEmailOpen(true);
                        }}
                      >
                        <Mail size={14} /> Email client
                      </Button>
                    )}
                    {stage >= 1 && !isDraft && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive-strong hover:bg-destructive/10 hover:text-destructive-strong rounded-lg"
                        disabled={workflowBusy}
                        onClick={async () => {
                          setWorkflowBusy(true);
                          try { await dropProposal(p.id); showSuccess("Dropped."); setWorkflowFor(null); }
                          catch (e) { showError((e as { message?: string } | undefined)?.message || "Couldn't drop."); }
                          finally { setWorkflowBusy(false); }
                        }}
                      >
                        Drop
                      </Button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {stage === 0 && (
                      <Button
                        size="sm"
                        disabled={workflowBusy || !isDraft}
                        className="gap-1.5 rounded-lg"
                        onClick={async () => {
                          setWorkflowBusy(true);
                          const created = await pencilInDraft(p);
                          setWorkflowBusy(false);
                          if (created) setWorkflowFor(created);
                        }}
                      >
                        {workflowBusy ? <Loader2 size={14} className="animate-spin" /> : <PenLine size={14} />} Pencil in
                      </Button>
                    )}
                    {stage === 1 && (
                      <Button
                        size="sm"
                        disabled={workflowBusy}
                        className="gap-1.5 rounded-lg"
                        onClick={async () => {
                          setWorkflowBusy(true);
                          try { await confirmProposal(p); showSuccess("Locked in to Cal.com."); setWorkflowFor({ ...p, status: "confirmed" }); fetchData(); }
                          catch (e) { showError((e as { message?: string } | undefined)?.message || "Couldn't lock in."); }
                          finally { setWorkflowBusy(false); }
                        }}
                      >
                        {workflowBusy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Lock in
                      </Button>
                    )}
                    {stage === 2 && (
                      <span className="text-[13px] font-semibold text-primary-strong flex items-center gap-1.5"><Check size={16} /> Locked in</span>
                    )}
                  </div>
                </DialogFooter>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Out-of-office block */}
      <Dialog open={oooOpen} onOpenChange={setOooOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plane size={18} className="text-primary-strong" /> Block out-of-office
            </DialogTitle>
            <DialogDescription>
              Hold a block of time as busy on Cal.com so no one can book it. This is a hard
              out-of-office block across all event types.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
                  Start
                </Label>
                <Input
                  type="datetime-local"
                  value={oooStart}
                  onChange={(e) => setOooStart(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
                  End
                </Label>
                <Input
                  type="datetime-local"
                  value={oooEnd}
                  onChange={(e) => setOooEnd(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
                Reason (optional)
              </Label>
              <Input
                placeholder="e.g. Holiday, conference, personal time"
                value={oooReason}
                onChange={(e) => setOooReason(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="flex sm:justify-between">
            <Button variant="ghost" className="rounded-lg" onClick={() => setOooOpen(false)} disabled={settingOoo}>
              Close
            </Button>
            <Button className="gap-1.5 rounded-lg" onClick={handleSetOutOfOffice} disabled={settingOoo}>
              {settingOoo ? <Loader2 className="animate-spin" size={14} /> : <Plane size={14} />}
              Set out-of-office
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

function GcalStatusRow({
  events,
  total,
  loading,
  error,
}: {
  events: IcloudCalendarEvent[];
  total: number;
  loading: boolean;
  error: string | null;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card/60 px-3 py-2">
      <div className="flex items-center gap-2">
        {loading ? (
          <Loader2 size={14} className="text-muted-foreground animate-spin" />
        ) : (
          <CalendarDays size={14} className="text-primary-strong" />
        )}
        <span className="text-[11px] font-medium text-muted-foreground">
          Calendar
        </span>
      </div>
      {error ? (
        <p className="text-[11px] font-medium text-destructive">{error}</p>
      ) : (
        <p className="text-[11px] font-medium text-muted-foreground">
          {loading
            ? "Loading…"
            : total > events.length
              ? `${events.length} of ${total} busy events shown (${total - events.length} all-day)`
              : `${events.length} busy events in range`}
        </p>
      )}
    </div>
  );
}

function PlannerBar({
  kind,
  onKindChange,
  fnhEventType,  onFnhEventType,
  voiceEventType,
  onVoiceEventType,
  selectedClientId,
  onSelectedClientId,
  selectedStudentEmail,
  onSelectStudent,
  fnhClients,
  voiceStudents,
}: {
  kind: SessionKind;
  onKindChange: (k: SessionKind) => void;
  fnhEventType: string;
  onFnhEventType: (v: string) => void;
  voiceEventType: string;
  onVoiceEventType: (v: string) => void;
  selectedClientId: string;
  onSelectedClientId: (v: string) => void;
  selectedStudentEmail: string;
  onSelectStudent: (name: string, email: string) => void;
  fnhClients: EnrichedClient[];
  voiceStudents: EnrichedVoiceStudent[];
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 flex flex-col lg:flex-row gap-3 lg:items-end">
      <div className="flex flex-col gap-1.5 flex-1 min-w-0">
        <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
          Session type
        </label>
        <Select value={kind} onValueChange={(v) => onKindChange(v as SessionKind)}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="fnh" className="gap-2">
              <User size={14} /> FNH clinical
            </SelectItem>
            <SelectItem value="voice">
              <Music size={14} /> Voice / piano
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5 flex-1 min-w-0">
        <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
          {kind === "fnh" ? "Event type" : "Lesson length"}
        </label>
        <Select
          value={kind === "fnh" ? fnhEventType : voiceEventType}
          onValueChange={kind === "fnh" ? onFnhEventType : onVoiceEventType}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {kind === "fnh"
              ? CALCOM_CONFIG.EVENT_TYPES.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.name}
                  </SelectItem>
                ))
              : VOICE_EVENT_TYPES.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.label}
                  </SelectItem>
                ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5 flex-[1.5] min-w-0">
        <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
          {kind === "fnh" ? "Client" : "Student"}
        </label>
        {kind === "fnh" ? (
          <Select value={selectedClientId} onValueChange={onSelectedClientId}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choose a client" />
            </SelectTrigger>
              <SelectContent className="max-h-[320px]">
                {fnhClients.map((c) => {
                  const needsAttention =
                    (c.upcoming_count > 0 && !c.last_session_at) ||
                    (c.upcoming_count === 0 && c.session_count === 0);
                  return (
                    <SelectItem key={c.id} value={c.id} className="py-2">
                      <div className="flex flex-col w-full gap-0.5">
                        <div className="flex items-center justify-between gap-4 w-full">
                          <span className="flex items-center gap-2 truncate">
                            <span className="shrink-0 h-2 w-2 rounded-full"
                              style={{
                                background: needsAttention
                                  ? "hsl(var(--chart-destructive))"
                                  : c.attention_score >= 60
                                    ? "hsl(var(--chart-primary))"
                                    : "hsl(var(--muted-foreground))",
                              }}
                            />
                            <span className="truncate">{c.name || "Unnamed client"}</span>
                          </span>
                          <span className="flex items-center gap-1 shrink-0 ml-2">
                            {c.last_session_at === null && (
                              <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground leading-none">
                                Never seen
                              </span>
                            )}
                            {c.last_session_at && (
                              <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground leading-none">
                                Last {practiceFormat(new Date(c.last_session_at), "d MMM")}
                                <span className="opacity-70">·&nbsp;{fmtSpan(differenceInDays(new Date(), new Date(c.last_session_at)))} ago</span>
                              </span>
                            )}
                            {c.next_session_at ? (
                              <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary-strong leading-none">
                                Next {practiceFormat(new Date(c.next_session_at), "d MMM")}
                                {c.last_session_at && (
                                  <span className="opacity-70">
                                    {" · "}
                                    {fmtSpan(differenceInDays(new Date(c.next_session_at), new Date(c.last_session_at)))}
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="rounded-md bg-warning/10 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-warning-strong leading-none">
                                No next
                              </span>
                            )}
                          </span>
                        </div>
                        {c.availability_notes && (
                          <span className="truncate pl-4 text-[11px] italic text-muted-foreground/80 leading-none">
                            {c.availability_notes}
                          </span>
                        )}
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
        ) : (
          <Select
            value={selectedStudentEmail}
            onValueChange={(email) => {
              const s = voiceStudents.find((st) => st.email === email);
              onSelectStudent(s?.name || email, email);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choose a student" />
            </SelectTrigger>
            <SelectContent className="max-h-[320px]">
              {voiceStudents.map((s) => {
                if (!s.email) return null;
                const needsAttention =
                  (s.upcoming_count > 0 && !s.last_session_at) ||
                  (s.upcoming_count === 0 && s.session_count === 0);
                return (
                  <SelectItem key={s.email} value={s.email} className="py-2">
                    <div className="flex flex-col w-full gap-0.5">
                      <div className="flex items-center justify-between gap-4 w-full">
                        <span className="flex items-center gap-2 truncate">
                          <span className="shrink-0 h-2 w-2 rounded-full"
                            style={{
                              background: needsAttention
                                ? "hsl(var(--chart-destructive))"
                                : s.attention_score >= 60
                                  ? "hsl(var(--chart-primary))"
                                  : "hsl(var(--muted-foreground))",
                            }}
                          />
                          <span className="truncate">{s.name || s.email}</span>
                        </span>
                        <span className="flex items-center gap-1 shrink-0 ml-2">
                          {s.last_session_at === null && (
                            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground leading-none">
                              Never seen
                            </span>
                          )}
                          {s.last_session_at && (
                            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground leading-none">
                              Last {practiceFormat(new Date(s.last_session_at), "d MMM")}
                              <span className="opacity-70">·&nbsp;{fmtSpan(differenceInDays(new Date(), new Date(s.last_session_at)))} ago</span>
                            </span>
                          )}
                          {s.next_session_at ? (
                            <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary-strong leading-none">
                              Next {practiceFormat(new Date(s.next_session_at), "d MMM")}
                              {s.last_session_at && (
                                <span className="opacity-70">
                                  {" · "}
                                  {fmtSpan(differenceInDays(new Date(s.next_session_at), new Date(s.last_session_at)))}
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="rounded-md bg-warning/10 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-warning-strong leading-none">
                              No next
                            </span>
                          )}
                        </span>
                      </div>
                    </div>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        )}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: BookingProposal["status"] }) {
  if (status === "confirmed")
    return (
      <Badge className="border-primary/25 bg-primary/10 text-primary-strong" variant="outline">
        Confirmed
      </Badge>
    );
  if (status === "suggested")
    return (
      <Badge variant="outline" className="border-dashed border-primary/30 bg-primary/[0.06] text-primary-strong">
        Suggested
      </Badge>
    );
  return (
    <Badge variant="outline" className="border-warning/25 bg-warning/10 text-warning-strong">
      Proposed
    </Badge>
  );
}

function FortnightMockup({
  dateRange,
  totalFortnights,
  fortnightIndex,
  onPrev,
  onNext,
  slots,
  bookings,
  blockedDates,
  icloudEvents,
  stateFor,
  proposals,
  loading,
  error,
  onOpenDay,
  onOpenProposal,
  onOpenBooking,
  onOpenEvent,
  hideNav = false,
  title,
  hiddenWeeks,
  onToggleWeek,
}: {
  dateRange: Date[];
  totalFortnights: number;
  fortnightIndex: number;
  onPrev: () => void;
  onNext: () => void;
  hideNav?: boolean;
  title?: string;
  hiddenWeeks?: Set<string>;
  onToggleWeek?: (weekKey: string) => void;
  slots: Record<string, SlotInfo[]>;
  bookings: Record<string, EnrichedBooking[]>;
  blockedDates: string[];
  icloudEvents: IcloudCalendarEvent[];
  stateFor: (d: Date) => DayState;
  proposals: BookingProposal[];
  loading: boolean;
  error: string | null;
  onOpenDay: (d: Date) => void;
  onOpenProposal: (p: BookingProposal) => void;
  onOpenBooking: (b: EnrichedBooking) => void;
  onOpenEvent: (ev: IcloudCalendarEvent) => void;
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-[13px] text-muted-foreground">
        <Loader2 className="animate-spin mr-2" size={18} /> Loading timetable…
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-start gap-3 p-4 bg-destructive/10 border border-destructive/20 rounded-xl text-destructive-strong text-[13px]">
        <AlertTriangle size={16} className="shrink-0 mt-0.5" /> {error}
      </div>
    );
  }

  const weeks = dateRange.length
    ? [dateRange.slice(0, 7), dateRange.slice(7, 14)]
    : [];
  const weekdayLabel = (d: Date) => practiceFormat(d, "EEE");

  return (
    <div className="space-y-5">
      {hideNav ? (
        title ? (
          <p className="text-[11px] font-medium text-muted-foreground">{title}</p>
        ) : null
      ) : (
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={onPrev}
            disabled={fortnightIndex <= 0}
            className="gap-1.5 rounded-lg"
          >
            <ChevronLeft size={14} /> Previous
          </Button>
          <p className="text-[11px] font-medium text-muted-foreground tabular-nums">
            Fortnight {fortnightIndex + 1} of {totalFortnights}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={onNext}
            disabled={fortnightIndex >= totalFortnights - 1}
            className="gap-1.5 rounded-lg"
          >
            Next <ChevronRight size={14} />
          </Button>
        </div>
      )}
      {weeks.map((week, wi) => {
        const weekKey = practiceDateKey(week[0]);
        const isHidden = hiddenWeeks?.has(weekKey);
        return (
        <div key={wi} className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
              Week {wi + 1} — {practiceFormat(week[0], "d MMM")} to {practiceFormat(week[6], "d MMM yyyy")}
            </p>
            {onToggleWeek && (
              <button
                onClick={() => onToggleWeek(weekKey)}
                aria-expanded={!isHidden}
                className="flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground/70 transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
              >
                {isHidden ? <><Eye size={11} /> Show</> : <><EyeOff size={11} /> Hide</>}
              </button>
            )}
          </div>
          {!isHidden && (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {week.map((d) => (
              <DayCell
                key={d.toISOString()}
                date={d}
                state={stateFor(d)}
                slots={slots[zonedDateKey(d)] || []}
                bookings={bookings[zonedDateKey(d)] || []}
                // Confirmed proposals already exist as real Cal.com bookings (that's
                // what confirming does), so they'd otherwise render twice — once as
                // the rose "booking" chip from `bookings`, once as this primary chip.
                proposals={proposals.filter((p) => practiceSameDay(new Date(p.slot_start), d) && p.status !== "confirmed")}
                icloudEvents={icloudEvents.filter((ev) => {
                  if (!ev.start || ev.transparent) return false;
                  const s = new Date(ev.start);
                  const e = ev.end ? new Date(ev.end) : s;
                  const dayBookings = bookings[zonedDateKey(d)] || [];
                  const overlapsBooked = dayBookings.some((b) => {
                    if (!b.start) return false;
                    const bs = new Date(b.start).getTime();
                    const sameTime = Math.abs(bs - s.getTime()) < 60 * 60 * 1000;
                    const nameMatch =
                      b.attendeeName &&
                      ev.summary &&
                      ev.summary.toLowerCase().includes(b.attendeeName.toLowerCase());
                    return sameTime || nameMatch;
                  });
                  if (overlapsBooked) return false;
                  return (
                    practiceSameDay(s, d) ||
                    practiceSameDay(e, d) ||
                    (s < practiceEndOfDay(d) && e > practiceStartOfDay(d))
                  );
                })}
                blocked={blockedDates.includes(zonedDateKey(d))}
                weekdayLabel={weekdayLabel}
                onOpenDay={onOpenDay}
                onOpenProposal={onOpenProposal}
                onOpenBooking={onOpenBooking}
                onOpenEvent={onOpenEvent}
              />
            ))}
          </div>
          )}
        </div>
        );
      })}
    </div>
  );
}

function DayCell({
  date,
  state,
  slots,
  bookings,
  proposals,
  icloudEvents,
  blocked,
  weekdayLabel,
  onOpenDay,
  onOpenProposal,
  onOpenBooking,
  onOpenEvent,
}: {
  date: Date;
  state: DayState;
  slots: SlotInfo[];
  bookings: EnrichedBooking[];
  proposals: BookingProposal[];
  icloudEvents: IcloudCalendarEvent[];
  blocked: boolean;
  weekdayLabel: (d: Date) => string;
  onOpenDay: (d: Date) => void;
  onOpenProposal: (p: BookingProposal) => void;
  onOpenBooking: (b: EnrichedBooking) => void;
  onOpenEvent: (ev: IcloudCalendarEvent) => void;
}) {
  const [showAllEvents, setShowAllEvents] = useState(false);
  const isPast = differenceInMinutes(date, new Date()) < -1;
  const isOpen = state === DayState.OPEN;

  // Auto-draft preview merges live proposals (warning) with unsaved draft chips
  // (dashed primary). If a real proposal already exists at the same slot for the same
  // person, the mirrored draft chip is redundant — the Simulator used to show
  // "Nicole Rotenstein 2:30pm" twice (draft + proposal). Drop the draft echo.
  // Draft preview rows carry the embedded client key in their id (draft:<key>);
  // real proposals carry client_id / student_email, but both normalise to the
  // same "<kind>:<key>" identity so the FNH case dedups too (a draft's
  // client_id is null, so keying off client_id alone would never match).
  const draftIdentity = (p: BookingProposal) =>
    String(p.id).startsWith("draft:")
      ? String(p.id).replace(/^draft:/, "").split("#")[0].toLowerCase()
      : p.kind === "fnh"
        ? `fnh:${p.client_id}`
        : `voice:${(p.student_email || p.student_name || "").toLowerCase().trim()}`;
  const slotKey = (p: BookingProposal) => `${new Date(p.slot_start).toISOString()}|${draftIdentity(p)}`;
  const realSlots = new Set(proposals.filter((p) => p.status !== "suggested").map(slotKey));
  const visibleProposals = proposals.filter(
    (p) => p.status !== "suggested" || !realSlots.has(slotKey(p))
  );

  return (
    <div
      {...(state === DayState.OPEN ? clickableProps(() => onOpenDay(date)) : {})}
      className={cn(
        "rounded-xl border p-2.5 min-h-[140px] flex flex-col transition-all",
        state === DayState.BLOCKED && "bg-muted/40 border-border/60 opacity-70 cursor-default",
        state === DayState.OPEN && "bg-card border-border hover:border-primary/40 cursor-pointer",
        state === DayState.BOOKED && "bg-destructive/5 border-destructive/20 cursor-default",
        state === DayState.EMPTY && "bg-muted/20 border-border/40 cursor-default",
        isPast && "opacity-45"
      )}
    >
      <div className="flex items-center justify-between mb-2">
        <div>
          <p className="text-[11px] font-medium text-muted-foreground">
            {weekdayLabel(date)}
          </p>
          <p className="text-[15px] font-semibold tabular-nums text-foreground leading-tight">{practiceFormat(date, "d")}</p>
        </div>
        <StateDot state={state} />
      </div>

      <div className="flex-1 space-y-1.5">
        {blocked && (
          <div className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
            <Ban size={11} /> Blocked
          </div>
        )}

        {(() => {
          const fmtTime = (iso: string | undefined | null) =>
            iso ? practiceFormat(new Date(iso), "h:mma").toLowerCase() : "";
          const items = [
            ...bookings.map((b, i) => ({
              t: b.start ? new Date(b.start).getTime() : 0,
              node: (
                <button
                  key={`b-${b.uid || b.id || i}`}
                  onClick={(e) => { e.stopPropagation(); onOpenBooking(b); }}
                  title={b.title || b.attendeeName || "Appointment"}
                  className="block w-full rounded-lg border border-destructive/20 bg-destructive/10 px-2 py-1.5 text-left text-destructive-strong transition-colors hover:bg-destructive/15 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 cursor-pointer"
                >
                  <span className="flex items-center gap-1 text-[11px] font-medium tabular-nums opacity-80">
                    {b.source === "voice" ? <Music size={11} className="shrink-0" /> : <User size={11} className="shrink-0" />}
                    {fmtTime(b.start)}
                  </span>
                  <span className="mt-0.5 block break-words text-[13px] font-semibold leading-snug">
                    {b.attendeeName || b.title || "Booked"}
                  </span>
                </button>
              ),
            })),
            ...visibleProposals.map((p) => {
              const isDraft = String(p.id).startsWith("draft:");
              return {
                t: new Date(p.slot_start).getTime(),
                node: (
                  <button
                    key={`p-${p.id}`}
                    onClick={(e) => { e.stopPropagation(); onOpenProposal(p); }}
                    className={cn(
                      "block w-full rounded-lg border px-2 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
                      p.status === "confirmed" && "border-primary/30 bg-primary/10 text-primary-strong hover:bg-primary/15",
                      p.status === "suggested" &&
                        (isDraft
                          ? "border-dashed border-primary/30 bg-primary/[0.06] text-primary-strong hover:bg-primary/10"
                          : "border-primary/25 bg-primary/10 text-primary-strong hover:bg-primary/15"),
                      p.status === "proposed" && "border-warning/25 bg-warning/10 text-warning-strong hover:bg-warning/15",
                    )}
                  >
                    <span className="flex items-center gap-1 text-[11px] font-medium tabular-nums opacity-80">
                      {p.status === "proposed" ? (
                        <PenLine size={11} className="shrink-0" />
                      ) : isDraft ? (
                        <Sparkles size={11} className="shrink-0" />
                      ) : (
                        <Check size={11} className="shrink-0" />
                      )}
                      {fmtTime(p.slot_start)}
                    </span>
                    <span className="mt-0.5 block break-words text-[13px] font-semibold leading-snug">
                      {p.student_name || (p.kind === "fnh" ? "FNH" : "student")}
                    </span>
                    {isDraft && (
                      <span className="mt-0.5 block text-[11px] font-medium opacity-80">Draft</span>
                    )}
                  </button>
                ),
              };
            }),
          ].sort((a, b) => a.t - b.t);
          return <>{items.map((x) => x.node)}</>;
        })()}

        {(showAllEvents ? icloudEvents : icloudEvents.slice(0, 2)).map((ev) => (
          <button
            key={ev.id}
            type="button"
            onClick={(e) => { e.stopPropagation(); onOpenEvent(ev); }}
            title={ev.summary || "Busy"}
            className="block w-full cursor-pointer rounded-lg border border-border bg-card/60 px-2 py-1.5 text-left text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
          >
            <span className="flex items-center gap-1 text-[11px] font-medium tabular-nums">
              <CalendarDays size={11} className="shrink-0" />
              {ev.allDay
                ? "All day"
                : ev.start
                  ? practiceFormat(new Date(ev.start), "h:mma").toLowerCase()
                  : ""}
            </span>
            <span className="mt-0.5 block break-words text-[13px] font-medium leading-snug text-foreground/90">
              {ev.summary || "Busy"}
            </span>
          </button>
        ))}
        {icloudEvents.length > 2 && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setShowAllEvents((v) => !v); }}
            aria-expanded={showAllEvents}
            className="rounded-lg px-1 py-0.5 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/10 hover:no-underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
          >
            {showAllEvents ? "Show less" : `+${icloudEvents.length - 2} more`}
          </button>
        )}

        {!blocked && isOpen && (
          <div className="text-[11px] font-medium tabular-nums text-primary-strong">
            {(() => {
              const used = new Set([
                ...bookings.map((b) => (b.start ? new Date(b.start).getTime() : 0)),
                ...visibleProposals.map((p) => new Date(p.slot_start).getTime()),
              ]);
              const open = slots.filter((s) => !used.has(new Date(s.start).getTime())).length;
              return `${open} open slots`;
            })()}
          </div>
        )}
        {!isOpen && state === DayState.EMPTY && (
          <div className="text-[11px] text-muted-foreground/50 font-medium">No availability</div>
        )}
      </div>
    </div>
  );
}

function StateDot({ state }: { state: DayState }) {
  if (state === DayState.BLOCKED)
    return <Ban size={11} className="text-muted-foreground" />;
  if (state === DayState.BOOKED) return <CheckCircle2 size={12} className="text-destructive-strong" />;
  if (state === DayState.OPEN) return <Circle size={11} className="text-primary-strong" />;
  return <div className="w-2 h-2 rounded-full bg-muted-foreground/30" />;
}

function ForecastPlot({
  data,
  proposals,
  loading,
  error,
}: {
  data: { label: string; open: number; booked: number; blocked: number }[];
  proposals: BookingProposal[];
  loading: boolean;
  error: string | null;
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-[13px] text-muted-foreground">
        <Loader2 className="animate-spin mr-2" size={18} /> Building forecast…
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-start gap-3 p-4 bg-destructive/10 border border-destructive/20 rounded-xl text-destructive-strong text-[13px]">
        <AlertTriangle size={16} className="shrink-0 mt-0.5" /> {error}
      </div>
    );
  }

  const proposed = proposals.filter((p) => p.status === "proposed").length;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <p className="text-[13px] font-semibold tracking-tight text-foreground">Potential load over the next {data.length} weeks</p>
          <Badge className="bg-warning/10 text-warning-strong border-none" variant="outline">
            {proposed} proposed
          </Badge>
        </div>
        <p className="text-[11px] text-muted-foreground font-medium mb-4">
          Open slots per week vs. confirmed bookings and blocked days from your availability.
        </p>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} barGap={2}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                axisLine={{ stroke: "hsl(var(--border))" }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "hsl(var(--muted) / 0.4)" }}
                contentStyle={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 8,
                  fontSize: 11,
                }}
              />
              <Bar dataKey="open" name="Open" stackId="a" fill="hsl(var(--chart-primary))" radius={[0, 0, 0, 0]} />
              <Bar dataKey="booked" name="Booked" stackId="a" fill="hsl(var(--chart-destructive))" />
              <Bar dataKey="blocked" name="Blocked" stackId="b" fill="hsl(var(--muted-foreground))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div>
        <p className="text-[13px] font-semibold tracking-tight text-foreground mb-3">Weekly breakdown</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {data.map((w) => (
            <div key={w.label} className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2">
              <span className="text-[11px] font-medium text-muted-foreground tabular-nums">{w.label}</span>
              <span className="text-[11px] font-semibold tabular-nums text-primary-strong">{w.open} open</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function LegendRow() {
  return (
    <div className="flex flex-wrap items-center gap-4 px-1 text-[11px] font-medium text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <Circle size={11} className="text-primary-strong" /> Open
      </span>
      <span className="flex items-center gap-1.5">
        <CheckCircle2 size={11} className="text-destructive-strong" /> Booked
      </span>
      <span className="flex items-center gap-1.5">
        <Ban size={11} className="text-muted-foreground" /> Blocked
      </span>
      <span className="flex items-center gap-1.5">
        <div className="w-2 h-2 rounded-full bg-muted-foreground/30" /> No availability
      </span>
      <span className="flex items-center gap-1.5">
        <div className="w-2.5 h-2.5 rounded-sm bg-warning/70" /> Proposed
      </span>
      <span className="flex items-center gap-1.5">
        <div className="w-2.5 h-2.5 rounded-sm border border-dashed border-primary/50 bg-primary/[0.06]" /> Draft
      </span>
      <span className="flex items-center gap-1.5">
        <div className="w-2.5 h-2.5 rounded-sm bg-primary" /> Confirmed
      </span>
    </div>
  );
}

function SuggestionsPanel({
  suggestions,
  onAccept,
  working,
}: {
  suggestions: Suggestion[];
  onAccept: (s: Suggestion) => void;
  working: boolean;
}) {
  if (suggestions.length === 0) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <Sparkles size={32} className="mx-auto mb-3 opacity-40" />
        <p className="text-[13px] font-semibold tracking-tight">No suggestions yet</p>
        <p className="text-[11px] mt-1 max-w-sm mx-auto leading-relaxed">
          Suggestions appear when: a client has 2+ past sessions with a detectable rhythm,
          a client is overdue past their usual interval, or they have availability notes with matching open slots.
        </p>
      </div>
    );
  }

  const sourceBadge = (source: Suggestion["source"]) => {
    if (source === "pattern")
      return <Badge className="border-primary/25 bg-primary/10 text-primary-strong text-[11px]" variant="outline">FNH pattern</Badge>;
    if (source === "voice-pattern")
      return <Badge className="border-primary/25 bg-primary/10 text-primary-strong text-[11px]" variant="outline">Voice pattern</Badge>;
    if (source === "overdue")
      return <Badge className="border-destructive/25 bg-destructive/10 text-destructive-strong text-[11px]" variant="outline">FNH overdue</Badge>;
    if (source === "voice-overdue")
      return <Badge className="border-destructive/25 bg-destructive/10 text-destructive-strong text-[11px]" variant="outline">Voice overdue</Badge>;
    return <Badge className="border-warning/25 bg-warning/10 text-warning-strong text-[11px]" variant="outline">Availability</Badge>;
  };

  return (
    <div className="space-y-3">
      <p className="text-[11px] font-medium text-muted-foreground">
        {suggestions.length} suggestion{suggestions.length !== 1 ? "s" : ""} — patterns, overdue clients, and availability.
      </p>
      <div className="divide-y divide-border/60">
      {suggestions.map((s, i) => (
        <div
          key={`${s.clientId}-${i}`}
          className="flex items-center justify-between gap-4 py-3.5"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="min-w-0 break-words text-[13px] font-semibold text-foreground">{s.clientName}</p>
              {sourceBadge(s.source)}
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {s.reason} · {practiceFormat(s.predictedDate, "EEE d MMM yyyy")}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
              {s.availableSlots.slice(0, 4).map((sl, j) => (
                <span key={j} className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary-strong">
                  {sl.time}
                </span>
              ))}
              {s.availableSlots.length > 4 && (
                <span className="text-[11px] text-muted-foreground">+{s.availableSlots.length - 4} more</span>
              )}
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="shrink-0 gap-1.5 h-8 rounded-lg text-[12px]"
            onClick={() => onAccept(s)}
            disabled={working}
          >
            {working ? <Loader2 className="animate-spin" size={14} /> : <Check size={14} />}
            Propose
          </Button>
        </div>
      ))}
      </div>
    </div>
  );
}

export default TimetablePage;
