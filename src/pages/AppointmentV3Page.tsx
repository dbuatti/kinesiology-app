import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { format } from "date-fns";
import {
  ArrowLeft,
  Archive,
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronRight,
  ClipboardCopy,
  Clock,
  ClipboardPaste,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  Mail,
  Menu,
  MoreHorizontal,
  Plus,
  Rows3,
  Settings2,
  Sparkles,
  StickyNote,
  User,
  UserRound,
  X,
} from "lucide-react";

import { useAppointment } from "@/hooks/useAppointment";
import { useAuth } from "@/components/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { showError, showSuccess } from "@/utils/toast";
import { safeParse } from "@/utils/safe-json";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import ErrorBoundary from "@/components/shared/ErrorBoundary";

import { PHASE_SPECS as PEACE_PHASES } from "@/components/crm/v3/DesignSystem";
import PreliminaryPhaseV3, { type PreliminarySubTab } from "@/components/crm/v3/PreliminaryPhaseV3";
import EasePhaseV3 from "@/components/crm/v3/EasePhaseV3";
import AlignPhaseV3 from "@/components/crm/v3/AlignPhaseV3";
import CorrectPhaseV3 from "@/components/crm/v3/CorrectPhaseV3";
import EmbedPhaseV3 from "@/components/crm/v3/EmbedPhaseV3";

import AppointmentV2DocView from "@/components/crm/v2/AppointmentV2DocView";
import { CorrectionDockProvider } from "@/components/crm/corrections/CorrectionDockContext";
import CorrectionDock from "@/components/crm/corrections/CorrectionDock";
import CorrectionDockShortcuts from "@/components/crm/corrections/CorrectionDockShortcuts";
import ImageReferenceModal from "@/components/crm/ImageReferenceModal";
import SessionReportModal from "@/components/crm/SessionReportModal";
import { SessionSummaryEmailDialog } from "@/components/crm/SessionSummaryEmailDialog";
import { QuickSessionDialog } from "@/components/crm/QuickSessionDialog";
import PathwayReflexStimGrid from "@/components/crm/PathwayReflexStimGrid";
import QuickNotesDialog from "@/components/crm/QuickNotesDialog";
import { CTMModal } from "@/components/ctm/CTMModal";
import { DEMO_APPOINTMENT_ID } from "@/data/demo-session";
import type { ProtocolLog, ProtocolLogPatch } from "@/data/protocol-log";
import { applyProtocolLogPatch, correctionDisplayLines, enrichInhibitionLinks } from "@/lib/corrections";
import ClientIntakeSummary from "@/components/crm/ClientIntakeSummary";
import ClientIntakeEditModal from "@/components/crm/ClientIntakeEditModal";
import ClientSideSheet from "@/components/crm/ClientSideSheet";
import BeliefShiftingSheet from "@/components/crm/BeliefShiftingSheet";
import SessionDraftDialog from "@/components/crm/SessionDraftDialog";
import SessionDraftGuide, { SESSION_DRAFT_GUIDE_SEEN_KEY } from "@/components/crm/SessionDraftGuide";
import { PaymentStatusBadge } from "@/components/crm/PaymentStatusBadge";
import SessionPreferencesControls from "@/components/crm/settings/SessionPreferencesControls";
import { buildSessionContext } from "@/lib/session-draft";
import { useSessionPreferences } from "@/lib/session-preferences";
import type { InhibitionPathwayState } from "@/components/crm/corrections/CorrectionDockContext";

const initialsOf = (name?: string | null): string =>
  (name || "?")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("") || "?";

const CHAPTER_BLURBS: Record<string, string> = {
  p: "Set the baseline — goal, concern, vitals and quick findings.",
  e1: "Down-regulate with one reset before mapping priorities.",
  a: "Rank the inhibited findings and choose the single priority pathway.",
  c: "Run the correction for the pathway and log what changed.",
  e2: "Re-challenge, capture integration notes and plan the next session.",
};

type SubMenuItem = { id: string; label: string; anchor?: string };

/** Anchors inside each phase, in scroll order — drives the rail's nested menu. */
const PHASE_SUBMENUS: Record<string, SubMenuItem[]> = {
  e1: [
    { id: "mechanical", label: "Mechanical resets", anchor: "ease-mechanical" },
    { id: "neuro", label: "Down-regulation", anchor: "ease-neuro" },
    { id: "summary", label: "Progress", anchor: "ease-summary" },
  ],
  a: [
    { id: "pathway", label: "Priority pathway", anchor: "align-pathway" },
    { id: "findings", label: "Findings", anchor: "align-findings" },
  ],
  c: [
    { id: "wizard", label: "Correction wizard", anchor: "correct-wizard" },
    { id: "log", label: "Corrections applied", anchor: "correct-log" },
    { id: "note", label: "Clinical note", anchor: "correct-note" },
    { id: "acupoints", label: "Acupoints", anchor: "correct-acupoints" },
  ],
  e2: [
    { id: "verification", label: "Clinical verification", anchor: "embed-verification" },
    { id: "notes", label: "Integration & next focus", anchor: "embed-notes" },
    { id: "summary", label: "Session summary", anchor: "embed-summary" },
  ],
};

const getScrollport = (): HTMLElement | null =>
  document.querySelector<HTMLElement>("#main-scroll-container");

const VIEW_MODES = [
  { id: "onepager" as const, label: "One-pager", icon: Rows3, title: "One-page PEACE session" },
  { id: "grid" as const, label: "Grid", icon: LayoutGrid, title: "Free-form pathway stimulation" },
  { id: "doc" as const, label: "Doc", icon: FileText, title: "Document view" },
];

const ChapterHeading = ({
  index,
  phase,
  complete,
  hint,
}: {
  index: number;
  phase: (typeof PEACE_PHASES)[number];
  complete: boolean;
  hint: string;
}) => (
  <div className="flex flex-col gap-3 border-b border-border/60 pb-4 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
    <div className="flex min-w-0 items-start gap-3.5">
      <span
        className={cn(
          "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border font-serif text-[22px] font-medium leading-none",
          complete
            ? "border-primary/25 bg-primary/10 text-primary-strong"
            : "border-border bg-card text-foreground",
        )}
        aria-hidden
      >
        {phase.label}
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
          Phase {index + 1} of {PEACE_PHASES.length}
        </p>
        <h2 className="font-serif text-[26px] font-medium leading-tight tracking-[-0.02em] text-foreground">
          {phase.fullLabel}
        </h2>
        <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">
          {CHAPTER_BLURBS[phase.id]}
        </p>
      </div>
    </div>
    {complete ? (
      <span className="ml-[62px] inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-primary/30 sm:ml-0 sm:self-auto bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary-strong">
        <CheckCircle2 size={11} /> Complete
      </span>
    ) : (
      <span className="ml-[62px] inline-flex shrink-0 items-center self-start rounded-full border border-border bg-muted/40 sm:ml-0 sm:self-auto px-2.5 py-1 text-[11px] text-muted-foreground">
        {hint}
      </span>
    )}
  </div>
);

/**
 * Appointments v3 — the one-page session.
 *
 * The whole PEACE method lives on one scroll, with the client's name and the
 * session menu on the left (it replaces the app's own chrome on /appointments).
 * The current page stays at /appointments/:id/classic and is selectable in
 * Settings → Appearance.
 */
const AppointmentV3Page = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { session } = useAuth();
  const { showLegacyTabs } = useSessionPreferences();

  const pathname = window.location.pathname.replace(/\/+$/, "");
  const isDemo = id === DEMO_APPOINTMENT_ID || pathname === "/appointments/demo" || pathname.startsWith("/appointments/demo/");

  const {
    appointment,
    history,
    loading,
    saveField,
    updatePriorityPattern,
    updateMetadata,
    refresh,
  } = useAppointment(isDemo ? DEMO_APPOINTMENT_ID : id);

  const [viewMode, setViewMode] = useState<"onepager" | "grid" | "doc">(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("view") === "doc" ? "doc" : "onepager";
  });
  const [navOpen, setNavOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [activePhase, setActivePhase] = useState(0);
  /** Findings Embed still has to re-check; null until its list has loaded. */
  const [pendingRecheck, setPendingRecheck] = useState<number | null>(null);
  const [activeAnchor, setActiveAnchor] = useState<string | null>(null);
  const [prelimSub, setPrelimSub] = useState<PreliminarySubTab>("intake");

  const [quickSessionOpen, setQuickSessionOpen] = useState(false);
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [intakeEditOpen, setIntakeEditOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [imageRefOpen, setImageRefOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [sessionSummaryOpen, setSessionSummaryOpen] = useState(false);
  const [ctmOpen, setCtmOpen] = useState(false);
  const [beliefOpen, setBeliefOpen] = useState(false);
  const [clientSheetOpen, setClientSheetOpen] = useState(false);
  const [draftOpen, setDraftOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  // Session timer — 3 / 6 / 9 min.
  const [timerDuration, setTimerDuration] = useState<number | null>(null);
  const [timerRemaining, setTimerRemaining] = useState(0);
  const [timerDone, setTimerDone] = useState(false);
  const timerRef = useRef<number | null>(null);
  const timerEndsAtRef = useRef<number | null>(null);
  const timerDoneRef = useRef<number | null>(null);

  const stopTimer = useCallback(() => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (timerDoneRef.current) window.clearTimeout(timerDoneRef.current);
    timerRef.current = null;
    timerDoneRef.current = null;
    timerEndsAtRef.current = null;
    setTimerDuration(null);
    setTimerRemaining(0);
    setTimerDone(false);
  }, []);

  const startTimer = useCallback((minutes: number) => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (timerDoneRef.current) window.clearTimeout(timerDoneRef.current);
    setTimerDone(false);
    const totalSeconds = Math.round(minutes * 60);
    timerEndsAtRef.current = Date.now() + totalSeconds * 1000;
    setTimerDuration(minutes);
    setTimerRemaining(totalSeconds);
    timerRef.current = window.setInterval(() => {
      const endsAt = timerEndsAtRef.current;
      if (!endsAt) return;
      const left = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
      setTimerRemaining(left);
      if (left <= 0) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        timerRef.current = null;
        timerEndsAtRef.current = null;
        setTimerDuration(null);
        setTimerDone(true);
        timerDoneRef.current = window.setTimeout(() => {
          setTimerDone(false);
          timerDoneRef.current = null;
        }, 10_000);
      }
    }, 250);
  }, []);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (timerDoneRef.current) window.clearTimeout(timerDoneRef.current);
    },
    [],
  );

  const formatTimer = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const metadata = useMemo<Record<string, unknown>>(() => {
    if (!appointment?.metadata) return {};
    return typeof appointment.metadata === "string"
      ? safeParse(appointment.metadata, {})
      : (appointment.metadata as Record<string, unknown>);
  }, [appointment?.metadata]);

  const protocolLogs = useMemo(
    () => (metadata.protocol_logs ?? {}) as Record<string, ProtocolLog>,
    [metadata],
  );

  const inhibitionPathwayState = useMemo(
    () => (metadata.inhibition_pathway_state ?? {}) as Record<string, InhibitionPathwayState>,
    [metadata],
  );

  const savedInhibitionPathway = useMemo(
    () => (metadata.inhibition_pathway ?? null) as unknown,
    [metadata],
  );

  // Read outside the callback: the appointment is null until it loads, and a
  // client without a date of birth would otherwise keep that first closure.
  const clientBorn = appointment?.clients?.born;
  const handleLogProtocol = useCallback(
    (processId: string, patch: ProtocolLogPatch) => {
      updateMetadata((current) => {
        const next = applyProtocolLogPatch({
          metadata: current,
          processId,
          patch,
          clientBorn,
          activeInhibitionPathway: (current.inhibition_pathway as InhibitionPathwayState | null | undefined) ?? null,
        });
        const md = next.metadata;
        const linkId = next.linkId;
        if (linkId) {
          const inhState = { ...((md.inhibition_pathway_state as Record<string, InhibitionPathwayState>) ?? {}) };
          let active = md.inhibition_pathway;
          if (inhState[processId]) {
            inhState[processId] = {
              ...inhState[processId],
              correctionId: inhState[processId].correctionId || linkId,
              entryId: linkId,
              updatedAt: md.updatedAt || new Date().toISOString(),
            };
          }
          if (active?.pathway?.processId === processId) {
            active = {
              ...active,
              correctionId: active.correctionId || linkId,
              entryId: linkId,
              updatedAt: md.updatedAt || new Date().toISOString(),
            };
          }
          return { ...md, inhibition_pathway_state: inhState, inhibition_pathway: active };
        }
        return md;
      });
    },
    [updateMetadata, clientBorn],
  );

  const handleInhibitionPathwayChange = useCallback(
    (pathway: unknown, state: Record<string, unknown>) => {
      updateMetadata((current) =>
        enrichInhibitionLinks({
          ...current,
          inhibition_pathway: pathway,
          inhibition_pathway_state: state,
          correction_model_version: 2,
        }),
      );
    },
    [updateMetadata],
  );

  useEffect(() => {
    if (!showLegacyTabs && (prelimSub === "reflexes" || prelimSub === "nerves")) {
      setPrelimSub(prelimSub === "reflexes" ? "quickReflexes" : "quickNerves");
    }
  }, [showLegacyTabs, prelimSub]);

  /** PEACE phase completion status — derived from appointment fields. */
  const phaseStatus = useMemo(() => {
    if (!appointment) return {} as Record<string, boolean>;
    return {
      p: !!(appointment.goal && appointment.issue),
      e1: !!(
        appointment.lymphatic_notes ||
        appointment.harmonic_rocking_notes ||
        appointment.t1_reset_notes ||
        appointment.diaphragm_reset_notes ||
        appointment.vagus_nerve_notes ||
        Object.values((metadata.sns_resets ?? {}) as Record<string, boolean>).some(Boolean)
      ),
      a: !!(appointment.priority_pattern && appointment.priority_pattern !== "{}"),
      c: correctionDisplayLines(appointment).length > 0,
      e2: !!appointment.session_north_star && pendingRecheck === 0,
    } as Record<string, boolean>;
  }, [appointment, metadata.sns_resets, pendingRecheck]);

  const recheckLabel = pendingRecheck ? `${pendingRecheck} to re-check` : null;

  /** How many corrections have been logged this session (deduped across stores). */
  const correctionCount = useMemo(() => {
    const ids = new Set<string>();
    for (const log of Object.values(protocolLogs)) {
      if (Array.isArray(log.entries)) log.entries.forEach((e) => e?.id && ids.add(String(e.id)));
      else if (log.values && Object.keys(log.values).length > 0)
        ids.add(String((log as ProtocolLog & { processId?: unknown; id?: unknown }).processId || (log as ProtocolLog & { processId?: unknown; id?: unknown }).id || "live"));
    }
    const pattern = safeParse<Record<string, unknown>>(appointment?.priority_pattern, {});
    const itemCorrections = (pattern.itemCorrections ?? {}) as Record<string, unknown[]>;
    for (const list of Object.values(itemCorrections))
      if (Array.isArray(list))
        list.forEach((c) => {
          const cid = (c as { id?: unknown })?.id;
          if (cid) ids.add(String(cid));
        });
    if (Array.isArray(metadata.corrections))
      metadata.corrections.forEach((c) => {
        const cid = (c as { id?: unknown })?.id;
        if (cid) ids.add(String(cid));
      });
    return ids.size;
  }, [protocolLogs, metadata, appointment?.priority_pattern]);

  const scrollToElementId = useCallback((elementId: string) => {
    const el = document.getElementById(elementId);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  /** Rail phase click / wizard "Continue to …" — always lands on the chapter. */
  const jumpToPhase = useCallback(
    (index: number) => {
      const target = `phase-${PEACE_PHASES[index]?.id ?? "p"}`;
      setNavOpen(false);
      if (viewMode !== "onepager") {
        setViewMode("onepager");
        window.setTimeout(() => scrollToElementId(target), 120);
      } else {
        scrollToElementId(target);
      }
    },
    [viewMode, scrollToElementId],
  );

  const jumpToPrelimSub = useCallback(
    (tab: PreliminarySubTab) => {
      setPrelimSub(tab);
      setNavOpen(false);
      // Land on the sub-page content itself, not the Preliminary chapter
      // heading, so the chosen checklist fills the screen.
      const go = () => {
        scrollToElementId("prelim-content");
        document.getElementById("prelim-content")?.focus({ preventScroll: true });
      };
      if (viewMode !== "onepager") {
        setViewMode("onepager");
        window.setTimeout(go, 120);
      } else {
        window.setTimeout(go, 40);
      }
    },
    [viewMode, scrollToElementId],
  );

  const jumpToAnchor = useCallback(
    (anchor: string) => {
      setNavOpen(false);
      if (viewMode !== "onepager") {
        setViewMode("onepager");
        window.setTimeout(() => scrollToElementId(anchor), 120);
      } else {
        scrollToElementId(anchor);
      }
    },
    [viewMode, scrollToElementId],
  );

  // Scroll-spy: which chapter (and which sub-anchor) the reader is in.
  useEffect(() => {
    if (viewMode !== "onepager" || loading || !appointment) return;
    const scroller = getScrollport();
    const target: HTMLElement | Window = scroller ?? window;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        let current = 0;
        PEACE_PHASES.forEach((phase, index) => {
          const el = document.getElementById(`phase-${phase.id}`);
          if (el && el.getBoundingClientRect().top <= 150) current = index;
        });
        setActivePhase(current);

        if (current === 0) {
          setActiveAnchor(null);
          return;
        }
        const phaseId = PEACE_PHASES[current].id;
        let next: string | null = null;
        PHASE_SUBMENUS[phaseId]?.forEach((item) => {
          if (!item.anchor) return;
          const el = document.getElementById(item.anchor);
          if (el && el.getBoundingClientRect().top <= 180) next = item.anchor;
        });
        setActiveAnchor(next);
      });
    };
    target.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
    return () => {
      cancelAnimationFrame(frame);
      target.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [viewMode, loading, appointment]);

  // Walk through the session-draft workflow once, on the first session page
  // visit in this browser; afterwards it stays in the More menu.
  useEffect(() => {
    if (localStorage.getItem(SESSION_DRAFT_GUIDE_SEEN_KEY)) return;
    const t = setTimeout(() => setGuideOpen(true), 600);
    return () => clearTimeout(t);
  }, []);

  // Keyboard shortcuts, matching the classic session page.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (ctmOpen) return;
      const key = e.key.toLowerCase();
      if (key === "n") {
        e.preventDefault();
        setNotesOpen(true);
      }
      if (key === "s") {
        e.preventDefault();
        setImageRefOpen((prev) => !prev);
      }
      if (key === "r") {
        e.preventDefault();
        setReportOpen((prev) => !prev);
      }
      if (key === "c") {
        e.preventDefault();
        setCtmOpen(true);
      }
      if (e.key === "Escape") {
        setNavOpen(false);
        setPrefsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [ctmOpen]);

  useEffect(() => {
    if (appointment?.clients?.name) {
      document.title = `${appointment.clients.name} · Session · Resonance`;
    }
  }, [appointment?.clients?.name]);

  useEffect(() => {
    if (!loading && !session && !isDemo) navigate("/login");
  }, [loading, session, isDemo, navigate]);

  /** The Preliminary chapter's sub-menu — mirrors the phase's own tabs. */
  const preliminarySubItems = useMemo(() => {
    const items: { id: PreliminarySubTab; label: string }[] = [];
    if (history.length >= 2) items.push({ id: "recheck", label: "Recheck" });
    items.push(
      { id: "intake", label: "Intake & vitals" },
      { id: "quickReflexes", label: "Primitive reflexes" },
      { id: "quickNerves", label: "Cranial nerves" },
      { id: "quickIntrinsic", label: "Intrinsic stabilisation" },
      { id: "muscles", label: "Muscles" },
    );
    if (showLegacyTabs) {
      items.push(
        { id: "reflexes", label: "Reflex assessment (full)" },
        { id: "nerves", label: "Nerve assessment (full)" },
      );
    }
    items.push(
      { id: "zones", label: "Brain zones" },
      { id: "eyes", label: "Eye systems" },
      { id: "report", label: "Report" },
    );
    return items;
  }, [history.length, showLegacyTabs]);

  const handleCopySessionContext = async () => {
    if (!appointment) return;
    try {
      await navigator.clipboard.writeText(buildSessionContext(appointment, history));
      showSuccess("Session context copied — paste it into Claude with the transcript.");
    } catch {
      showError("Couldn't copy — your browser blocked clipboard access.");
    }
  };

  /** Single completion path for both the top bar and the end-of-page footer. */
  const handleFinalise = useCallback(async () => {
    if (!appointment) return;
    if (isDemo) {
      showSuccess("Demo session — nothing was saved.");
      return;
    }
    try {
      const { error } = await supabase.from("appointments").update({ status: "Completed" }).eq("id", appointment.id);
      if (error) throw error;
      refresh();
      showSuccess("Session marked completed.");
    } catch (err) {
      console.error("Failed to finalise session:", err);
      showError("Failed to complete session. Please try again.");
    }
  }, [appointment, isDemo, refresh]);

  if (loading) {
    return (
      <div role="status" aria-label="Loading session" className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="animate-spin text-muted-foreground" size={32} />
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center space-y-4 bg-background">
        <p className="font-medium text-muted-foreground">Session not found.</p>
        <Button asChild variant="outline" className="rounded-xl">
          <Link to="/sessions">
            <ArrowLeft size={16} className="mr-2" /> Back to sessions
          </Link>
        </Button>
      </div>
    );
  }

  if (!session && !isDemo) return null;

  const clientName = appointment.clients?.name || "Client";
  const clientId = appointment.clients?.id || "";
  const sessionDate = new Date(appointment.date);
  const dateLabel = format(sessionDate, "EEE d MMM yyyy");
  const timeLabel = format(sessionDate, "h:mm a");
  const paymentAmount = appointment.price_amount ?? appointment.clients?.standard_rate ?? null;
  const sessionBase = isDemo ? "/appointments/demo" : `/appointments/${appointment.id}`;
  const classicHref = `${sessionBase}/classic`;
  const onepagerHref = `${sessionBase}/v3`;

  const completedPhases = PEACE_PHASES.filter((phase) => phaseStatus[phase.id]).length;

  const phaseProps = {
    appointment,
    history,
    onUpdate: refresh,
    saveField,
    updatePriorityPattern,
    onJumpToPhase: jumpToPhase,
    onePage: true,
    onOpenBeliefShifting: () => setBeliefOpen(true),
  };

  const navItems = (
    <nav aria-label="Session sections" className="min-h-0 flex-1 overflow-y-auto px-2.5 py-3">
      <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/60">
        This session
      </p>
      {PEACE_PHASES.map((phase, index) => {
        const isActive = activePhase === index && viewMode === "onepager";
        const isComplete = !!phaseStatus[phase.id];
        const subItems: SubMenuItem[] =
          index === 0
            ? preliminarySubItems.map((item) => ({ id: item.id, label: item.label }))
            : PHASE_SUBMENUS[phase.id] ?? [];
        return (
          <div key={phase.id} className="pb-1">
            <button
              type="button"
              onClick={() => jumpToPhase(index)}
              aria-current={isActive ? "step" : undefined}
              className={cn(
                "group flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
                isActive ? "bg-primary/[0.08]" : "hover:bg-muted/60",
              )}
            >
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-serif text-[11px] font-medium leading-none transition-colors",
                  isActive
                    ? "border-primary bg-primary text-primary-foreground"
                    : isComplete
                      ? "border-primary/30 bg-primary/10 text-primary-strong"
                      : "border-border bg-card text-muted-foreground",
                )}
              >
                {isComplete && !isActive ? <CheckCircle2 size={12} /> : phase.label}
              </span>
              <span
                className={cn(
                  "min-w-0 flex-1 truncate text-[13px] leading-tight transition-colors",
                  isActive ? "font-semibold text-foreground" : "font-medium text-foreground/75 group-hover:text-foreground",
                )}
              >
                {phase.fullLabel}
              </span>
              {phase.id === "e2" && recheckLabel && (
                <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{recheckLabel}</span>
              )}
            </button>
            {/* Only the current phase opens, so the whole method fits without scrolling */}
            {activePhase === index && <div className="ml-[21px] space-y-px border-l border-border/50 py-0.5 pl-3">
              {subItems.map((item) => {
                const subActive =
                  index === 0
                    ? isActive && prelimSub === (item.id as PreliminarySubTab)
                    : isActive && !!item.anchor && activeAnchor === item.anchor;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      index === 0 ? jumpToPrelimSub(item.id as PreliminarySubTab) : item.anchor && jumpToAnchor(item.anchor)
                    }
                    className={cn(
                      "block w-full rounded-md px-2 py-1 text-left text-[12px] leading-snug coarse:py-2 coarse:text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
                      subActive
                        ? "bg-primary/[0.07] font-medium text-primary-strong"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>}
          </div>
        );
      })}
    </nav>
  );

  const railContent = (
    <div className="flex h-full min-h-0 flex-col">
      {/* Client identity — the name sits at the top of the left rail */}
      <div className="shrink-0 px-4 pb-4 pt-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate(isDemo ? "/" : "/sessions")}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg px-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
            title={isDemo ? "Back to home" : "Back to sessions"}
          >
            <ArrowLeft size={14} /> {isDemo ? "Home" : "Sessions"}
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPrefsOpen((v) => !v)}
              aria-label="Session settings"
              aria-expanded={prefsOpen}
              title="Session settings"
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
                prefsOpen
                  ? "bg-primary/10 text-primary-strong"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              <Settings2 size={14} />
            </button>
            {navOpen && (
              <button
                type="button"
                onClick={() => setNavOpen(false)}
                aria-label="Close session menu"
                title="Close session menu"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-start gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[12px] font-semibold text-primary-strong ring-1 ring-primary/20"
            aria-hidden
          >
            {initialsOf(clientName)}
          </div>
          <div className="min-w-0 flex-1">
            {clientId && !isDemo ? (
              <Link
                to={`/clients/${clientId}/hub`}
                className="block font-serif text-[21px] font-medium leading-[1.15] tracking-[-0.01em] text-foreground break-words hover:text-primary-strong"
                title="Open client profile"
              >
                {clientName}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setNavOpen(false);
                  setClientSheetOpen(true);
                }}
                className="block text-left font-serif text-[21px] font-medium leading-[1.15] tracking-[-0.01em] text-foreground break-words hover:text-primary-strong"
                title="Open client overview"
              >
                {clientName}
              </button>
            )}
            <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">
              {format(sessionDate, "EEE d MMM")} · {timeLabel}
            </p>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <PaymentStatusBadge
            paid={appointment.payment_received}
            isPaidService={appointment.is_paid}
            priceAmount={paymentAmount}
            paymentMethod={appointment.payment_method}
            status={appointment.status}
            size="sm"
          />
          {isDemo && (
            <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-medium">
              Demo
            </Badge>
          )}
          {appointment.status && appointment.status !== "Completed" && (
            <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-medium text-muted-foreground">
              {appointment.status}
            </Badge>
          )}
        </div>
      </div>

      <div className="border-t border-border/50" />
      {navItems}

      {/* Session tools + preferences */}
      <div className="shrink-0 space-y-2 border-t border-border/50 px-3 py-3">
        {prefsOpen && (
          <div className="space-y-2 rounded-xl border border-border/70 bg-card p-3 shadow-sm">
            <SessionPreferencesControls
              compact
              onVersionChange={(next) => navigate(next === "classic" ? classicHref : onepagerHref)}
            />
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <button
                type="button"
                onClick={() => navigate("/settings")}
                className="underline-offset-2 hover:text-foreground hover:underline"
              >
                All settings
              </button>
              <button type="button" onClick={() => setPrefsOpen(false)} className="hover:text-foreground">
                Close
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-5 gap-1">
          <button
            type="button"
            onClick={() => setNotesOpen(true)}
            title="Session notes (N)"
            aria-label="Session notes"
            className="flex h-9 flex-col items-center justify-center gap-0.5 rounded-lg text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
          >
            <StickyNote size={14} />
            <span className="text-[11px] font-medium leading-none">Notes</span>
          </button>
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            title="Session report (R)"
            aria-label="Session report"
            className="flex h-9 flex-col items-center justify-center gap-0.5 rounded-lg text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
          >
            <FileText size={14} />
            <span className="text-[11px] font-medium leading-none">Report</span>
          </button>
          <button
            type="button"
            onClick={() => setImageRefOpen(true)}
            title="Image reference (S)"
            aria-label="Image reference"
            className="flex h-9 flex-col items-center justify-center gap-0.5 rounded-lg text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
          >
            <ImageIcon size={14} />
            <span className="text-[11px] font-medium leading-none">Images</span>
          </button>
          <button
            type="button"
            onClick={() => setCtmOpen(true)}
            title="CTM (C)"
            aria-label="Open CTM"
            className="flex h-9 flex-col items-center justify-center gap-0.5 rounded-lg text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
          >
            <Sparkles size={14} />
            <span className="text-[11px] font-medium leading-none">CTM</span>
          </button>
          <button
            type="button"
            onClick={() => setBeliefOpen(true)}
            title="Belief shifting"
            aria-label="Open belief shifting"
            className="flex h-9 flex-col items-center justify-center gap-0.5 rounded-lg text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
          >
            <Brain size={14} />
            <span className="text-[11px] font-medium leading-none">Belief</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => {
              setNavOpen(false);
              setClientSheetOpen(true);
            }}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
            title="Client overview and history"
          >
            <UserRound size={13} /> Overview
          </button>
          <Link
            to={classicHref}
            onClick={() => setNavOpen(false)}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
            title="Open the classic session page"
          >
            <Archive size={13} /> Classic
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <CorrectionDockProvider
      appointmentId={appointment.id}
      priorityPattern={safeParse(appointment.priority_pattern || "{}", {})}
      protocolLogs={protocolLogs}
      clientBorn={appointment.clients?.born}
      onLogProtocol={handleLogProtocol}
      initialInhibitionPathway={savedInhibitionPathway}
      initialInhibitionPathwayState={inhibitionPathwayState}
      onInhibitionPathwayChange={handleInhibitionPathwayChange}
    >
      <CorrectionDockShortcuts />
      <div className="group/session min-h-screen bg-background text-foreground">
        <div className="flex items-start">
          {/* Left rail — client identity + the whole session menu */}
          <aside className="sticky top-0 hidden h-[100dvh] w-[276px] shrink-0 border-r border-border/60 bg-card/40 lg:flex lg:flex-col">
            {railContent}
          </aside>

          {/* Below lg the rail becomes a drawer */}
          {navOpen && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <div
                className="absolute inset-0 bg-foreground/30 backdrop-blur-[2px]"
                onClick={() => setNavOpen(false)}
                aria-hidden
              />
              <div className="absolute inset-y-0 left-0 flex w-[300px] max-w-[86vw] flex-col border-r border-border bg-card pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-2xl animate-in slide-in-from-left duration-200">
                {railContent}
              </div>
            </div>
          )}

          {/* Main column */}
          <div className="min-w-0 flex-1">
            <header className="sticky top-0 z-30 h-[var(--session-header-h)] border-b pt-[env(safe-area-inset-top)] border-border/60 bg-background/95 backdrop-blur-xl">
              <div className="flex h-full items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6 xl:px-10">
                {/* Left: nav controls + view switcher */}
                <div className="flex min-w-0 items-center gap-0.5 sm:gap-2.5">
                  <button
                    type="button"
                    onClick={() => setNavOpen(true)}
                    aria-label="Open session menu"
                    title="Session menu"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground coarse:h-10 coarse:w-9 transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 lg:hidden"
                  >
                    <Menu size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(isDemo ? "/" : "/sessions")}
                    aria-label="Back to sessions"
                    title={isDemo ? "Back to home" : "Back to sessions"}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground coarse:h-10 coarse:w-9 transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 max-[359px]:hidden lg:hidden"
                  >
                    <ArrowLeft size={15} />
                  </button>
                  {/* Phones: say where you are; the view switcher moves into More */}
                  {viewMode === "onepager" && (
                    <button
                      type="button"
                      onClick={() => setNavOpen(true)}
                      aria-label={`Phase ${activePhase + 1} of ${PEACE_PHASES.length}: ${PEACE_PHASES[activePhase].fullLabel}. Open session menu`}
                      className="flex h-10 min-w-0 flex-col justify-center rounded-lg px-1 text-left leading-tight focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 sm:hidden"
                    >
                      <span className="text-[10px] font-medium tabular-nums text-muted-foreground">
                        {activePhase + 1} of {PEACE_PHASES.length}
                      </span>
                      <span className="truncate text-[13px] font-semibold text-foreground">
                        {PEACE_PHASES[activePhase].fullLabel}
                      </span>
                    </button>
                  )}
                  <div className="hidden items-center rounded-xl bg-muted/60 p-1 sm:flex">
                    {VIEW_MODES.map((tab) => {
                      const Icon = tab.icon;
                      const isActive = viewMode === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setViewMode(tab.id)}
                          title={tab.title}
                          aria-pressed={isActive}
                          className={cn(
                            "flex h-7 items-center gap-1.5 rounded-lg px-2 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:px-2.5",
                            isActive
                              ? "bg-card text-foreground shadow-xs"
                              : "text-muted-foreground/70 hover:text-foreground",
                          )}
                        >
                          <Icon size={12} />
                          <span className="hidden md:inline lg:group-has-[[data-dock-open]]/session:hidden">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <span className="hidden truncate text-[12px] font-medium text-muted-foreground xl:inline xl:group-has-[[data-dock-open]]/session:hidden">
                    {clientName}
                    {isDemo ? " · Demo" : ""}
                  </span>
                </div>

                {/* Right: timer, corrections pill, actions, next/finalise */}
                <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => setClientSheetOpen(true)}
                    aria-label="Client overview"
                    title={`${clientName} — client overview`}
                    className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary-strong ring-1 ring-primary/20 transition-colors hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 sm:flex lg:hidden"
                  >
                    {initialsOf(clientName)}
                  </button>

                  <div className="hidden items-center gap-1.5 xl:flex xl:group-has-[[data-dock-open]]/session:hidden">
                    {timerDone && (
                      <button
                        type="button"
                        onClick={() => setTimerDone(false)}
                        className="inline-flex h-7 items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 text-[11px] font-semibold text-primary-strong"
                        title="Timer finished — tap to dismiss"
                      >
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                        Done
                      </button>
                    )}
                    {[3, 6, 9].map((min) => {
                      const active = timerDuration === min;
                      return (
                        <button
                          key={min}
                          type="button"
                          aria-pressed={active}
                          onClick={() => (active ? stopTimer() : startTimer(min))}
                          title={active ? `${formatTimer(timerRemaining)} left — tap to stop` : `Start ${min} minute timer`}
                          className={cn(
                            "inline-flex h-7 items-center justify-center rounded-full border px-2.5 text-[11px] font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
                            active
                              ? "min-w-[52px] border-primary/30 bg-primary/10 font-semibold text-primary-strong"
                              : "border-border bg-muted/40 text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {active ? formatTimer(timerRemaining) : `${min}m`}
                        </button>
                      );
                    })}
                  </div>

                  {/* Compact timer for tablets and phones where the 3/6/9 pills are hidden */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label="Session timer"
                        title="Session timer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-muted/30 px-2 text-[11px] coarse:h-9 coarse:px-2.5 font-medium tabular-nums text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 xl:hidden xl:group-has-[[data-dock-open]]/session:inline-flex"
                      >
                        <Clock size={13} />
                        {timerDuration ? (
                          <span className="tabular-nums">{formatTimer(timerRemaining)}</span>
                        ) : timerDone ? (
                          <span>Done</span>
                        ) : (
                          <span className="hidden sm:inline">Timer</span>
                        )}
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="rounded-xl">
                      {[3, 6, 9].map((min) => (
                        <DropdownMenuItem key={min} onClick={() => startTimer(min)}>
                          Start {min} min timer
                        </DropdownMenuItem>
                      ))}
                      {timerDuration && <DropdownMenuItem onClick={stopTimer}>Stop timer</DropdownMenuItem>}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  {viewMode === "onepager" && (
                    <span
                      className={cn(
                        "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] md:inline-flex",
                        correctionCount > 6
                          ? "border-destructive/20 bg-destructive/5 text-destructive"
                          : "border-border/70 bg-muted/20 text-muted-foreground",
                      )}
                      title="High-priority corrections — the 'Less is More' target is 3–6"
                    >
                      <span className="font-medium text-muted-foreground">Corr</span>
                      <span className={cn("font-semibold tabular-nums", correctionCount > 6 ? "text-destructive" : "text-foreground")}>
                        {correctionCount}
                      </span>
                      <span className="text-muted-foreground/60">/ 3–6</span>
                    </span>
                  )}

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors coarse:h-10 coarse:w-9 hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
                        aria-label="More session actions"
                        title="More session actions"
                      >
                        <MoreHorizontal size={15} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56 rounded-xl">
                      <div className="sm:hidden">
                        {VIEW_MODES.map((tab) => (
                          <DropdownMenuItem
                            key={tab.id}
                            onClick={() => setViewMode(tab.id)}
                            className={cn("flex items-center gap-2", viewMode === tab.id && "font-semibold text-primary-strong")}
                          >
                            <tab.icon size={14} /> {tab.label} view
                          </DropdownMenuItem>
                        ))}
                        <DropdownMenuSeparator />
                      </div>
                      {!isDemo && (
                        <DropdownMenuItem onClick={() => setQuickSessionOpen(true)} className="flex items-center gap-2">
                          <Plus size={14} /> New session
                        </DropdownMenuItem>
                      )}
                      {isDemo && !session && (
                        <DropdownMenuItem asChild>
                          <Link to="/login" className="flex items-center gap-2">
                            <User size={14} /> Sign in to the full app
                          </Link>
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onClick={() => setBeliefOpen(true)} className="flex items-center gap-2">
                        <Brain size={14} /> Belief shifting
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={handleCopySessionContext} className="flex items-center gap-2">
                        <ClipboardCopy size={14} /> Copy session context
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => window.open("https://claude.ai/project/019eb46d-7ed2-728a-96c4-a3fafc396696", "_blank")}
                        className="flex items-center gap-2"
                      >
                        <ExternalLink size={14} /> Open Claude project
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setDraftOpen(true)} className="flex items-center gap-2">
                        <ClipboardPaste size={14} /> Import session draft
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setGuideOpen(true)} className="flex items-center gap-2">
                        <BookOpen size={14} /> Session draft guide
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setReportOpen(true)} className="flex items-center gap-2">
                        <FileText size={14} /> Session report
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link to={classicHref} className="flex items-center gap-2">
                          <Archive size={14} /> Open classic page
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setIntakeOpen(true)} className="flex items-center gap-2">
                        <User size={14} /> Client intake
                      </DropdownMenuItem>
                      {appointment.status === "Completed" && (
                        <DropdownMenuItem onClick={() => setSessionSummaryOpen(true)} className="flex items-center gap-2">
                          <Mail size={14} /> Session summary email
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  {viewMode === "onepager" ? (
                    activePhase < PEACE_PHASES.length - 1 ? (
                      <Button
                        onClick={() => jumpToPhase(activePhase + 1)}
                        title="Next phase"
                        className="h-9 shrink-0 rounded-xl bg-primary px-3 text-[12px] font-medium shadow-sm hover:bg-primary/90 sm:px-4"
                      >
                        Next <ChevronRight size={14} className="ml-1" />
                      </Button>
                    ) : (
                      <Button
                        onClick={handleFinalise}
                        className="h-9 shrink-0 rounded-xl bg-primary px-3 text-[12px] font-medium text-primary-foreground shadow-sm hover:bg-primary/90 sm:px-4"
                      >
                        <CheckCircle2 size={14} />
                        <span>Finalise</span>
                      </Button>
                    )
                  ) : (
                    <Button
                      variant="outline"
                      onClick={() => setViewMode("onepager")}
                      className="h-9 shrink-0 rounded-xl px-3.5 text-[12px] font-medium"
                    >
                      Back to one-pager
                    </Button>
                  )}
                </div>
              </div>
              {/* Five-segment session progress line */}
              <div className="absolute inset-x-0 bottom-0 flex h-[2px] gap-px" aria-hidden>
                {PEACE_PHASES.map((phase) => (
                  <span
                    key={phase.id}
                    className={cn(
                      "flex-1 transition-colors duration-500",
                      viewMode === "onepager" && phaseStatus[phase.id]
                        ? "bg-primary"
                        : viewMode === "onepager" && activePhase === PEACE_PHASES.findIndex((p) => p.id === phase.id)
                          ? "bg-primary/40"
                          : "bg-border/30",
                    )}
                  />
                ))}
              </div>
            </header>

            {viewMode === "onepager" && (
              <div className="mx-auto w-full max-w-[1360px] px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pt-6 xl:px-10">
                {/* Client identity below lg, where the rail is a drawer */}
                <div className="mb-6 flex items-center gap-3 lg:hidden sm:mb-8">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[13px] font-semibold text-primary-strong ring-1 ring-primary/20"
                    aria-hidden
                  >
                    {initialsOf(clientName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-[24px] font-medium leading-tight tracking-[-0.02em] break-words">
                      {clientName}
                      {isDemo ? <span className="ml-2 align-middle text-[11px] font-sans font-normal text-muted-foreground">Demo</span> : null}
                    </p>
                    <p className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
                      {dateLabel} · {timeLabel}
                    </p>
                  </div>
                  <PaymentStatusBadge
                    paid={appointment.payment_received}
                    isPaidService={appointment.is_paid}
                    priceAmount={paymentAmount}
                    paymentMethod={appointment.payment_method}
                    status={appointment.status}
                    size="sm"
                  />
                </div>

                <div className="space-y-14 xl:space-y-16">
                  {PEACE_PHASES.map((phase, index) => (
                    <section key={phase.id} id={`phase-${phase.id}`} className="scroll-mt-[calc(var(--session-header-h)+17px)]">
                      <ChapterHeading
                        index={index}
                        phase={phase}
                        complete={!!phaseStatus[phase.id]}
                        hint={phase.id === "e2" ? recheckLabel ?? "Integration notes to add" : phase.hint}
                      />
                      <div className="mt-5">
                        <ErrorBoundary>
                          {index === 0 && (
                            <PreliminaryPhaseV3
                              {...phaseProps}
                              subTab={prelimSub}
                              onSubTabChange={setPrelimSub}
                            />
                          )}
                          {index === 1 && <EasePhaseV3 {...phaseProps} />}
                          {index === 2 && <AlignPhaseV3 {...phaseProps} />}
                          {index === 3 && <CorrectPhaseV3 {...phaseProps} />}
                          {index === 4 && <EmbedPhaseV3 {...phaseProps} onPendingRecheckChange={setPendingRecheck} correctionCount={correctionCount} />}
                        </ErrorBoundary>
                      </div>
                    </section>
                  ))}
                </div>

                {/* End-of-page sign-off */}
                <div className="mt-14 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-muted/40 px-5 py-4">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-foreground">
                      {completedPhases === PEACE_PHASES.length
                        ? "All five phases complete"
                        : `${completedPhases} of ${PEACE_PHASES.length} phases complete`}
                      {recheckLabel && (
                        <>
                          {" · "}
                          <button
                            type="button"
                            onClick={() => jumpToAnchor("embed-verification")}
                            className="font-semibold text-primary-strong underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
                          >
                            {pendingRecheck} {pendingRecheck === 1 ? "finding" : "findings"} to re-check
                          </button>
                        </>
                      )}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {appointment.status === "Completed"
                        ? "This session is marked completed."
                        : "Finalise marks the session as completed on the client's record."}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={handleFinalise}
                    className="h-9 shrink-0 rounded-xl px-4 text-[12px] font-medium"
                  >
                    <CheckCircle2 size={14} className="mr-1.5" /> Finalise session
                  </Button>
                </div>
              </div>
            )}

            {viewMode === "grid" && (
              <div className="w-full px-3 py-5 sm:px-6 xl:px-10">
                <ErrorBoundary>
                  <PathwayReflexStimGrid
                    appointmentId={appointment.id}
                    priorityPattern={appointment.priority_pattern}
                    metadata={
                      typeof appointment.metadata === "string"
                        ? appointment.metadata
                        : JSON.stringify(appointment.metadata ?? {})
                    }
                    saveField={saveField}
                    onUpdate={refresh}
                    updatePriorityPattern={updatePriorityPattern}
                    isFullScreen={false}
                    onToggleFullScreen={() => undefined}
                  />
                </ErrorBoundary>
              </div>
            )}

            {viewMode === "doc" && (
              <AppointmentV2DocView
                appointment={appointment}
                history={history}
                onBack={() => setViewMode("onepager")}
                saveField={saveField}
                updatePriorityPattern={updatePriorityPattern}
              />
            )}
          </div>

          <CorrectionDock />
          {/* Completes the top bar over the collapsed corrections strip */}
          <div
            aria-hidden
            className="pointer-events-none fixed right-0 top-0 z-10 hidden h-[var(--session-header-h)] w-12 sm:block border-b border-l border-border/60 bg-background print:hidden"
          />
        </div>

        <QuickSessionDialog open={quickSessionOpen} onOpenChange={setQuickSessionOpen} />

        <SessionDraftDialog
          open={draftOpen}
          onOpenChange={setDraftOpen}
          appointment={appointment}
          history={history}
          saveField={saveField}
        />

        <SessionDraftGuide open={guideOpen} onOpenChange={setGuideOpen} />

        <ClientSideSheet
          open={clientSheetOpen}
          onOpenChange={setClientSheetOpen}
          clientId={clientId}
          clientName={clientName}
          sessionDate={appointment.date}
          isDemo={isDemo}
          paymentReceived={appointment.payment_received}
          isPaidService={appointment.is_paid}
          priceAmount={paymentAmount}
          paymentMethod={appointment.payment_method}
          appointmentStatus={appointment.status}
          history={history}
          currentId={appointment.id}
          planNote={appointment.next_session_note}
        />

        {intakeOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-3 backdrop-blur-sm animate-in fade-in duration-200 sm:p-6">
            <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl animate-in zoom-in-95 duration-200">
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-5 py-3">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold tracking-tight text-foreground">{clientName}</h2>
                  <p className="text-[11px] text-muted-foreground">Client intake summary</p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIntakeOpen(false);
                      setIntakeEditOpen(true);
                    }}
                    className="rounded-md border border-primary/25 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/20"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setIntakeOpen(false)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    aria-label="Close intake summary"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
                <ClientIntakeSummary
                  data={appointment.clients as unknown as Record<string, unknown>}
                  clientId={clientId}
                />
              </div>
            </div>
          </div>
        )}

        {intakeEditOpen && (
          <ClientIntakeEditModal
            clientId={clientId}
            initialData={appointment.clients as unknown as Record<string, unknown>}
            onClose={() => setIntakeEditOpen(false)}
            onSave={() => {
              refresh();
              setIntakeOpen(true);
            }}
          />
        )}

        <QuickNotesDialog
          open={notesOpen}
          onOpenChange={setNotesOpen}
          initialValue={appointment.notes}
          onSave={saveField}
          title={`Quick notes — ${clientName}`}
          subtitle={format(sessionDate, "EEE, MMM d · h:mm a")}
          goal={appointment.goal}
          issue={appointment.issue}
        />
      </div>
      <ImageReferenceModal open={imageRefOpen} onClose={() => setImageRefOpen(false)} />
      <SessionReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        appointment={appointment}
        updateMetadata={async (nextMetadata) => {
          await updateMetadata(() => nextMetadata);
        }}
        saveField={saveField}
        onUpdate={refresh}
      />
      <SessionSummaryEmailDialog
        open={sessionSummaryOpen}
        onOpenChange={setSessionSummaryOpen}
        appointment={appointment}
        refresh={refresh}
      />
      <CTMModal open={ctmOpen} onOpenChange={setCtmOpen} inhibitionState={inhibitionPathwayState} />
      <BeliefShiftingSheet
        open={beliefOpen}
        onClose={() => setBeliefOpen(false)}
        clientId={appointment.clients?.id}
        clientName={appointment.clients?.name}
        appointmentId={appointment.id}
      />
    </CorrectionDockProvider>
  );
};

export default AppointmentV3Page;
