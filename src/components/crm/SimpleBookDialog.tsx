import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, addDays } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { showError } from "@/utils/toast";
import { useEventPricing } from "@/hooks/useEventPricing";
import { cn } from "@/lib/utils";
import { CALCOM_CONFIG, TIMEZONE } from "@/config/integrations";
import {
  Loader2,
  Calendar,
  Clock,
  Check,
  Music,
  Search,
  Mail,
  CalendarPlus,
  CheckCircle2,
  Plus,
} from "lucide-react";
import { clickableProps } from "@/lib/a11y";

interface VoiceStudent {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  /** "notion" = from Voice Clients DB, "kinesiology" = from clients table */
  _source?: "notion" | "kinesiology";
}

interface OnboardingSession {
  studentName: string;
  studentEmail: string;
  date: string;
  time: string;
  startTime: string;
  duration: number;
  cost: number;
  calcomBookingUid?: string;
  discipline: "voice" | "piano";
  sessionName?: string;
}

interface BookLessonResult {
  uid?: string;
  seriesId?: string;
  sessions: OnboardingSession[];
}

interface SimpleBookDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prefillDate?: string;
  prefillTime?: string;
  prefillStudentId?: string;
  prefillDuration?: string;
}

const EVENT_TYPES = [
  { key: "60", label: "60 min", eventTypeId: CALCOM_CONFIG.VOICE_EVENT_TYPE_60, price: "$100" },
  { key: "45", label: "45 min", eventTypeId: CALCOM_CONFIG.VOICE_EVENT_TYPE_45, price: "$80" },
  { key: "30", label: "30 min", eventTypeId: CALCOM_CONFIG.VOICE_EVENT_TYPE_30, price: "$50" },
];

const SimpleBookDialog = ({ open, onOpenChange, prefillDate, prefillTime, prefillStudentId, prefillDuration }: SimpleBookDialogProps) => {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<"details" | "confirm">("details");
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<VoiceStudent | null>(null);
  const [manualEmail, setManualEmail] = useState("");
  const [savingNewStudent, setSavingNewStudent] = useState(false);
  const [date, setDate] = useState(prefillDate || format(addDays(new Date(), 1), "yyyy-MM-dd"));
  const [time, setTime] = useState(prefillTime || "10:00");
  const [duration, setDuration] = useState(prefillDuration || "60");
  const [discipline, setDiscipline] = useState<"voice" | "piano">("voice");
  const [repeat, setRepeat] = useState<"none" | "weekly" | "fortnightly">("none");
  const [repeatCount, setRepeatCount] = useState(4);
  const [sendOnboarding, setSendOnboarding] = useState(true);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [creatingNotion, setCreatingNotion] = useState(false);
  const { session } = useAuth();

  const { data: voiceStudents = [] } = useQuery<VoiceStudent[]>({
    queryKey: ["voice-students"],
    enabled: !!session,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("voice-clients");
      if (error) throw error;
      return (data?.students || []).map((s: any) => ({ ...s, _source: "notion" as const }));
    },
    staleTime: 5 * 60 * 1000,
  });

  const { data: kineClients = [] } = useQuery<VoiceStudent[]>({
    queryKey: ["kinesiology-clients"],
    enabled: !!session,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, name, email, phone")
        .contains("practices", ["kinesiology"])
        .not("is_practitioner", "eq", true);
      if (error) throw error;
      return (data || []).map((c) => ({ id: c.id, name: c.name, email: c.email, phone: c.phone, _source: "kinesiology" as const }));
    },
    staleTime: 5 * 60 * 1000,
  });

  const students = useMemo(() => {
    const byEmail = new Set<string>();
    const merged: VoiceStudent[] = [];
    for (const s of voiceStudents) {
      if (s.email) byEmail.add(s.email.toLowerCase());
      merged.push(s);
    }
    for (const c of kineClients) {
      if (c.email && byEmail.has(c.email.toLowerCase())) continue;
      merged.push(c);
    }
    return merged;
  }, [voiceStudents, kineClients]);

  useEffect(() => {
    if (!open) {
      createBooking.reset();
      setStep("details");
      setSelectedStudent(null);
      setStudentSearch("");
      setManualEmail("");
      setDate(prefillDate || format(addDays(new Date(), 1), "yyyy-MM-dd"));
      setTime(prefillTime || "10:00");
      setDuration(prefillDuration || "60");
      setDiscipline("voice");
      setSendOnboarding(true);
      setSendingEmail(false);
      setEmailSent(false);
    } else {
      createBooking.reset();
      setStep("details");
      if (prefillDuration) setDuration(prefillDuration);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: effect/callback is keyed on its real inputs; adding this would re-run every render
  }, [open, prefillDate, prefillTime, prefillDuration]);

  useEffect(() => {
    if (prefillStudentId && students.length > 0 && !selectedStudent) {
      const match = students.find(s => s.id === prefillStudentId);
      if (match) setSelectedStudent(match);
    }
  }, [prefillStudentId, open, students, selectedStudent]);

  const filteredStudents = useMemo(() => {
    if (!studentSearch) return students;
    const q = studentSearch.toLowerCase();
    return students.filter(
      s => (s.name || "").toLowerCase().includes(q) ||
           (s.email || "").toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  const studentEmail = selectedStudent?.email || manualEmail || null;

  const eventType = EVENT_TYPES.find(e => e.key === duration)!;
  const { priceFor } = useEventPricing();
  // Price comes from the editable event_pricing table; fall back to the static label.
  const costVal = priceFor(eventType.eventTypeId) ?? parseInt(eventType.price.replace("$", ""));

  const { data: calSlots } = useQuery<string[]>({
    queryKey: ["simple-book-slots", date, eventType?.eventTypeId],
    queryFn: async () => {
      if (!date || !eventType) return [];
      const endDate = format(addDays(new Date(date + "T12:00:00"), 1), "yyyy-MM-dd");
      const { data, error } = await supabase.functions.invoke("get-calcom-slots", {
        body: {
          start: date,
          end: endDate,
          eventTypeId: eventType.eventTypeId,
          timeZone: TIMEZONE,
        },
      });
      if (error) throw error;
      const slotEntries = (data?.data as Record<string, { time: string }[]> | undefined)?.[date] ?? [];
      return slotEntries.map((slot) => {
        const match = slot.time?.match(/T(\d{2}):(\d{2})/);
        return match ? `${match[1]}:${match[2]}` : "09:00";
      });
    },
    enabled: !!date && !!eventType && !!session,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (calSlots && calSlots.length > 0 && !calSlots.includes(time)) {
      setTime(calSlots[0]);
    }
  }, [calSlots, time]);

  /** Ensure the selected student exists in Notion. Returns the Notion page ID. */
  const ensureNotionStudent = async (): Promise<string> => {
    if (selectedStudent?._source === "notion") return selectedStudent.id;
    if (!selectedStudent?.name || !studentEmail) throw new Error("Name and email required to create student in Notion");
    setCreatingNotion(true);
    try {
      const { data, error } = await supabase.functions.invoke("voice-onboard", {
        body: { name: selectedStudent.name, email: studentEmail },
      });
      if (error) throw error;
      if (!data?.notionPageId) throw new Error("Failed to create student in Notion");
      return data.notionPageId;
    } finally {
      setCreatingNotion(false);
    }
  };

  const bookLesson = async (): Promise<BookLessonResult> => {
    if (!selectedStudent || !date || !time) throw new Error("Missing booking details");
    if (!studentEmail) throw new Error("Missing student email");

    const startTimeIso = new Date(date + "T" + time).toISOString();
    const dateStr = format(new Date(date + "T" + time), "yyyy-MM-dd");
    const timeStr = format(new Date(date + "T" + time), "h:mm a");

    const lessonType = discipline === "piano" ? "Piano Lesson" : "Voice Lesson";
    const bookingStudentName = selectedStudent.name || lessonType;
    const notionStudentId = await ensureNotionStudent();
    const seriesId = repeat !== "none" ? crypto.randomUUID() : undefined;

    const occurrences = repeat !== "none"
      ? Array.from({ length: repeatCount }, (_, i) => {
          const d = new Date(date + "T" + time);
          d.setDate(d.getDate() + i * (repeat === "fortnightly" ? 14 : 7));
          return {
            dateStr: format(d, "yyyy-MM-dd"),
            timeStr: format(d, "h:mm a"),
            startIso: d.toISOString(),
            occurrence: i + 1,
          };
        })
      : [{ dateStr, timeStr, startIso: startTimeIso, occurrence: 1 }];

    let lastUid: string | undefined;
    const bookedSessions: OnboardingSession[] = [];
    for (const occ of occurrences) {
      const { data: bookingData, error: bookingError } = await supabase.functions.invoke("voice-create-booking", {
        body: {
          studentName: bookingStudentName,
          studentEmail,
          startTime: occ.startIso,
          eventTypeId: eventType.eventTypeId,
          title: `${lessonType} — ${occ.dateStr}`,
          notes: seriesId
            ? `Series ${seriesId.slice(0, 8)} · ${occ.occurrence}/${repeatCount}`
            : `Booked via Simple Book (${duration} min)`,
          discipline,
          // This dialog sends its own confirmation (or none, if unticked).
          confirmation: sendOnboarding ? "app" : "none",
        },
      });
      if (bookingError) throw bookingError;
      lastUid = bookingData?.uid;

      const { error: lessonError } = await supabase.functions.invoke("voice-schedule-lesson", {
        body: {
          studentId: notionStudentId,
          date: occ.dateStr,
          time: occ.timeStr,
          cost: costVal,
          studentName: selectedStudent.name,
          studentEmail,
          calcomBookingUid: bookingData?.uid,
          discipline,
          seriesId,
          seriesFrequency: repeat !== "none" ? repeat : undefined,
          seriesOccurrence: occ.occurrence,
          seriesTotal: repeat !== "none" ? repeatCount : undefined,
        },
      });
      if (lessonError) throw lessonError;

      // Collect only fully created occurrences. The onboarding call happens once,
      // after the whole loop succeeds, with each date/time and its own booking UID.
      bookedSessions.push({
        studentName: bookingStudentName,
        studentEmail,
        date: occ.dateStr,
        time: occ.timeStr,
        startTime: occ.startIso,
        duration: Number(duration),
        cost: costVal,
        calcomBookingUid: bookingData?.uid,
        discipline,
        sessionName: lessonType,
      });
    }

    return { uid: lastUid, seriesId, sessions: bookedSessions };
  };

  const onBookingSuccess = (data: BookLessonResult) => {
    queryClient.invalidateQueries({ queryKey: ["voice-lessons"] });
    queryClient.invalidateQueries({ queryKey: ["voice-students"] });
    queryClient.invalidateQueries({ queryKey: ["voice-bookings"] });
    if (sendOnboarding) {
      void handleSendOnboarding(data.sessions);
    }
  };

  const createBooking = useMutation({
    mutationFn: () => bookLesson(),
    onSuccess: onBookingSuccess,
  });

  const bookingDone = createBooking.isSuccess;
  const bookingPending = createBooking.isPending;

  const handleSendOnboarding = async (sessions: OnboardingSession[]) => {
    if (sessions.length === 0) return;
    setSendingEmail(true);
    try {
      const { error } = await supabase.functions.invoke("voice-send-onboarding", {
        body: { sessions },
      });
      if (error) throw error;
      setEmailSent(true);
    } catch (err) {
      console.error("Failed to send onboarding:", err);
    } finally {
      setSendingEmail(false);
    }
  };

  const handleConfirm = () => {
    createBooking.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px] rounded-xl p-0 mx-4 w-[calc(100%-2rem)] flex flex-col max-h-[90vh] bg-background">
        <div className="px-6 pt-6 pb-4 border-b border-border shrink-0">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 text-primary-strong flex items-center justify-center shrink-0">
                <Music size={18} strokeWidth={1.85} />
              </div>
              <div>
                <DialogTitle className="text-xl font-serif font-medium tracking-tight">
                  {step === "details" ? "Book a lesson" : "Confirm booking"}
                </DialogTitle>
                <DialogDescription className="text-muted-foreground text-[13px]">
                  {step === "details" ? "Pick a student, date, and time" : "Review and confirm"}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-5 space-y-5">
          {/* Student */}
          <div className="space-y-2">
            <p className="text-[11px] font-medium text-muted-foreground">Student</p>
            {selectedStudent ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between bg-muted/50 rounded-lg p-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="min-w-0">
                      <p className="font-semibold text-[13px] truncate">{selectedStudent.name || "Unnamed"}</p>
                      {selectedStudent.email && (
                        <p className="text-[11px] text-muted-foreground truncate">{selectedStudent.email}</p>
                      )}
                    </div>
                    {selectedStudent._source === "kinesiology" && (
                      <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground shrink-0 self-start">FNH</span>
                    )}
                  </div>
                  <button
                    onClick={() => { setSelectedStudent(null); }}
                    className="text-[11px] font-medium text-primary-strong hover:underline shrink-0"
                  >
                    Change
                  </button>
                </div>
                {!selectedStudent.email && (
                  <Input
                    placeholder="Enter email address…"
                    value={manualEmail}
                    onChange={(e) => setManualEmail(e.target.value)}
                    className="h-9 rounded-lg text-[16px] sm:text-[13px]"
                    type="email"
                  />
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search students…"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    className="pl-9 h-9 rounded-lg text-[16px] sm:text-[13px]"
                    autoFocus
                  />
                </div>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {filteredStudents.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => { setSelectedStudent(s); setStudentSearch(""); }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-muted transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-[13px]">{s.name || "Unnamed"}</p>
                        {s._source === "kinesiology" && (
                          <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground">FNH</span>
                        )}
                      </div>
                      {s.email && <p className="text-[11px] text-muted-foreground">{s.email}</p>}
                    </button>
                  ))}
                  {filteredStudents.length === 0 && (
                    studentSearch.trim() ? (
                      <div className="space-y-2 px-1">
                        <p className="text-[11px] text-muted-foreground text-center py-1">No students found</p>
                        <div className="bg-muted/50 rounded-lg p-3 space-y-2 border border-dashed border-border">
                          <p className="text-[11px] font-medium">
                            Create student: <span className="font-semibold">{studentSearch.trim()}</span>
                          </p>
                          <Input
                            placeholder="Email address (required)"
                            value={manualEmail}
                            onChange={(e) => setManualEmail(e.target.value)}
                            className="h-9 rounded-lg text-[16px] sm:text-[13px]"
                          />
                          <Button
                            size="sm"
                            className="w-full h-9 rounded-lg font-medium text-[13px]"
                            disabled={!manualEmail.trim() || savingNewStudent}
                            onClick={async () => {
                              if (!manualEmail.trim()) return;
                              setSavingNewStudent(true);
                              try {
                                const { data, error } = await supabase.functions.invoke("voice-onboard", {
                                  body: { name: studentSearch.trim(), email: manualEmail.trim() },
                                });
                                if (error) throw error;
                                const newStudent: VoiceStudent = {
                                  id: data?.notionPageId || `new-${Date.now()}`,
                                  name: studentSearch.trim(),
                                  email: manualEmail.trim(),
                                  phone: null,
                                  _source: "notion",
                                };
                                setSelectedStudent(newStudent);
                                setStudentSearch("");
                              } catch (err: any) {
                                showError(err.message || "Failed to create student");
                              } finally {
                                setSavingNewStudent(false);
                              }
                            }}
                          >
                            {savingNewStudent ? (
                              <Loader2 size={12} className="animate-spin mr-1" />
                            ) : (
                              <Plus size={12} className="mr-1" />
                            )}
                            {savingNewStudent ? "Creating…" : "Create student"}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-muted-foreground text-center py-4">No students found</p>
                    )
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Discipline */}
          <div className="space-y-2">
            <p className="text-[11px] font-medium text-muted-foreground">Lesson type</p>
            <select
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value as "voice" | "piano")}
              className="w-full h-9 px-3 rounded-lg border border-border bg-card text-[16px] sm:text-[13px] font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              <option value="voice">Voice</option>
              <option value="piano">Piano</option>
            </select>
          </div>

          {/* Duration */}
          <div className="space-y-2">
            <p className="text-[11px] font-medium text-muted-foreground">Duration</p>
            <div className="flex gap-2">
              {EVENT_TYPES.map((et) => (
                <button
                  key={et.key}
                  onClick={() => setDuration(et.key)}
                  className={cn(
                    "flex-1 h-9 rounded-lg text-[13px] font-medium tabular-nums transition-colors border",
                    duration === et.key
                      ? "bg-primary border-primary text-primary-foreground"
                      : "bg-card border-border text-foreground hover:border-primary/40"
                  )}
                >
                  {et.label} · {priceFor(et.eventTypeId) != null ? `$${priceFor(et.eventTypeId)}` : et.price}
                </button>
              ))}
            </div>
          </div>

          {/* Repeat */}
          {selectedStudent && (
            <div className="space-y-2">
              <p className="text-[11px] font-medium text-muted-foreground">Repeat</p>
              <div className="flex gap-2">
                {(["none", "weekly", "fortnightly"] as const).map((r) => (
                  <button
                    key={r}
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

          {/* Date & Time */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <p className="text-[11px] font-medium text-muted-foreground">Date</p>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                min={format(new Date(), "yyyy-MM-dd")}
                className="w-full h-9 px-3 rounded-lg border border-border bg-card text-[16px] sm:text-[13px] font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-medium text-muted-foreground">Time</p>
              {calSlots === undefined ? (
                <div className="h-9 flex items-center justify-center rounded-lg border border-border bg-card">
                  <Loader2 size={14} className="animate-spin text-muted-foreground" />
                </div>
              ) : calSlots.length === 0 ? (
                <div className="h-9 flex items-center justify-center rounded-lg border border-border bg-card">
                  <p className="text-[11px] text-muted-foreground">No available slots</p>
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                  {calSlots.map((slotTime) => (
                    <button
                      key={slotTime}
                      onClick={() => setTime(slotTime)}
                      className={cn(
                        "px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors tabular-nums",
                        time === slotTime
                          ? "bg-primary border-primary text-primary-foreground"
                          : "bg-card border-border text-foreground hover:border-primary/40"
                      )}
                    >
                      {format(new Date(`2000-01-01T${slotTime}:00`), "h:mm a")}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Confirm step extras */}
          {bookingDone && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-3 bg-primary/10 border border-primary/20 text-primary-strong p-3 rounded-lg">
                <Check size={16} className="shrink-0" />
                <div>
                  <p className="font-semibold text-[13px]">Booked</p>
                  <p className="text-[11px]">Lesson created in Cal.com and Notion.</p>
                </div>
              </div>
              {sendOnboarding && sendingEmail && (
                <div className="flex items-center gap-3 bg-warning/10 border border-warning/20 text-warning-strong p-3 rounded-lg">
                  <Loader2 size={14} className="animate-spin shrink-0" />
                  <p className="text-[11px] font-medium">Sending onboarding email…</p>
                </div>
              )}
              {sendOnboarding && emailSent && (
                <div className="flex items-center gap-3 bg-primary/10 border border-primary/20 text-primary-strong p-3 rounded-lg">
                  <CheckCircle2 size={16} className="shrink-0" />
                  <div>
                    <p className="font-semibold text-[13px]">Onboarding email sent</p>
                    <p className="text-[11px]">Welcome message with booking details delivered.</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {createBooking.isError && !bookingDone && (
            <div className="space-y-2">
              <div className="bg-destructive/10 border border-destructive/20 text-destructive-strong p-3 rounded-lg text-[13px] font-medium">
                {(createBooking.error as any)?.message || "Booking failed. The slot may already be taken."}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Cal.com is the source of truth for availability. If a time is not offered, review the availability schedule or pick a different slot.
              </p>
            </div>
          )}

          {/* Onboarding toggle (only before booking) */}
          {!bookingDone && selectedStudent && (
            <div
              {...clickableProps(() => setSendOnboarding(!sendOnboarding))}
              className={cn(
                "flex items-center justify-between gap-3 rounded-xl border p-4 transition-colors cursor-pointer",
                sendOnboarding ? "bg-primary/10 border-primary/25" : "bg-card border-border hover:border-primary/40"
              )}
            >
              <div className="flex items-center gap-3">
                <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center transition-colors", sendOnboarding ? "bg-primary/15 text-primary-strong" : "bg-muted text-muted-foreground")}>
                  <Mail size={16} />
                </div>
                <div className="space-y-0.5">
                  <p className="text-[13px] font-semibold text-foreground">Send onboarding email</p>
                  <p className="text-[11px] text-muted-foreground">Booking confirmation + welcome email</p>
                </div>
              </div>
              <div className={cn("w-5 h-5 rounded-md border flex items-center justify-center transition-colors shrink-0", sendOnboarding ? "bg-primary border-primary" : "border-border")}>
                {sendOnboarding && <Check size={12} className="text-primary-foreground" />}
              </div>
            </div>
          )}

          {/* Confirmation summary */}
          {!bookingDone && selectedStudent && date && time && (
            <div className="bg-muted/50 rounded-lg p-4 space-y-1.5">
              <p className="text-[11px] font-medium text-muted-foreground">Summary</p>
              <div className="flex items-center gap-2 text-[13px] font-medium flex-wrap">
                <Calendar size={14} className="text-primary-strong shrink-0" />
                {format(new Date(date + "T" + time), "EEEE, MMMM d, yyyy")}
                {repeat !== "none" && (
                  <span className="text-[11px] font-medium text-muted-foreground">
                    + {repeatCount - 1} more {repeat === "weekly" ? "weekly" : "fortnightly"}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-[13px] font-medium tabular-nums">
                <Clock size={14} className="text-primary-strong shrink-0" />
                {format(new Date(date + "T" + time), "h:mm a")} · {eventType.label} · ${costVal}
              </div>
              <div className="text-[11px] font-medium text-muted-foreground capitalize">{discipline} lesson</div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-border shrink-0 flex justify-between items-center gap-3">
          <p className="text-[11px] font-medium text-muted-foreground">{discipline === "piano" ? "Piano studio" : "Voice studio"}</p>
          <div className="flex gap-2">
            {!bookingDone ? (
              <>
                <Button
                  variant="ghost"
                  onClick={() => onOpenChange(false)}
                  className="h-9 px-3.5 rounded-lg font-medium text-[13px] text-muted-foreground"
                  disabled={bookingPending}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleConfirm}
                  disabled={bookingPending || creatingNotion || !selectedStudent || !date || !time || (!studentEmail)}
                  className="h-9 px-4 rounded-lg font-medium text-[13px] gap-2"
                >
                  {bookingPending ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <CalendarPlus size={14} />
                  )}
                  {bookingPending ? "Booking…" : "Confirm booking"}
                </Button>
              </>
            ) : (
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="h-9 px-4 rounded-lg font-medium text-[13px]"
              >
                Done
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SimpleBookDialog;
