import { useEffect, useState, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { isVoiceStudentId } from "@/lib/voice-student-id";
import { LifecycleStatus } from "@/lib/clientStatus";
import ClientLifecycleBadge from "@/components/crm/ClientLifecycleBadge";
import { fetchNeedsAttention, assistantPromptFor, AttentionClient } from "@/lib/needsAttention";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import EmptyState from "@/components/shared/EmptyState";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Mail, MessageCircle, Mic, Zap, MoreHorizontal, BellOff, Bell, ArrowUpRight, CalendarPlus, PartyPopper, CircleSlash, Archive, RotateCcw } from "lucide-react";
import { showError, showSuccess } from "@/utils/toast";
import { setPersonClosed } from "@/lib/people";
import { supabase } from "@/integrations/supabase/client";

type Filter = LifecycleStatus | "all" | "quick_win" | "closed";

const SNOOZE_KEY = "rk_followup_snoozed";
type SnoozeMap = Record<string, number>; // id → snoozed-until epoch ms

const readSnoozes = (): SnoozeMap => {
  try {
    const raw = JSON.parse(localStorage.getItem(SNOOZE_KEY) || "{}") as SnoozeMap;
    const now = Date.now();
    return Object.fromEntries(Object.entries(raw).filter(([, until]) => until > now));
  } catch {
    return {};
  }
};

/**
 * Follow-up as a triage queue: quick wins first, then who's drifting. Each
 * row shows why they're here and how long it's been, with one-tap Book /
 * Email. "Snooze" parks someone for a week (on this device) so the list only
 * ever holds people you still need to act on.
 */
export default function FollowUpTab() {
  const [clients, setClients] = useState<AttentionClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [snoozed, setSnoozed] = useState<SnoozeMap>(readSnoozes);
  const [showSnoozed, setShowSnoozed] = useState(false);
  const [closed, setClosed] = useState<AttentionClient[]>([]);
  const [loadingClosed, setLoadingClosed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setClients(await fetchNeedsAttention());
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const loadClosed = useCallback(async () => {
    setLoadingClosed(true);
    try {
      // Use the same query as fetchClosedPeople in people.ts — closed = lifecycle_status_manual=true + lifecycle_status=closed in clients table
      const { data, error } = await supabase
        .from("clients")
        .select("id, name, email, practices, lifecycle_status, lifecycle_status_reason, lifecycle_status_updated_at")
        .eq("lifecycle_status_manual", true)
        .eq("lifecycle_status", "closed")
        .order("lifecycle_status_updated_at", { ascending: false });
      if (error) throw error;
      const rows = (data || []) as any[];
      const closedList: AttentionClient[] = rows.map((r) => ({
        id: r.id,
        name: r.name || "Unknown",
        email: r.email || null,
        status: "closed" as LifecycleStatus,
        reason: r.lifecycle_status_reason || "Closed — don't follow up",
        daysSinceLast: null,
        kind: (r.practices?.includes("voice") || r.practices?.includes("piano")) ? "voice" : "kinesiology",
        isQuickWin: false,
      }));
      setClosed(closedList);
    } catch (e) {
      console.error("Failed to load closed people:", e);
      setClosed([]);
    } finally {
      setLoadingClosed(false);
    }
  }, []);

  useEffect(() => {
    if (filter === "closed") {
      loadClosed();
    }
  }, [filter, loadClosed]);

  const persist = (next: SnoozeMap) => {
    setSnoozed(next);
    try { localStorage.setItem(SNOOZE_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };
  const snooze = (c: AttentionClient, days: number) => {
    persist({ ...snoozed, [c.id]: Date.now() + days * 86_400_000 });
    showSuccess(`${c.name.split(" ")[0]} snoozed for ${days === 1 ? "a day" : `${days} days`}`);
  };
  // Close: they drop out of Follow-up for good (stage "closed"); reopen from People.
  const close = async (c: AttentionClient) => {
    const ok = await setPersonClosed({ id: c.id, email: c.email }, true);
    if (!ok) { showError(`Couldn't close ${c.name.split(" ")[0]} — they have no client record yet.`); return; }
    setClients((prev) => prev.filter((x) => x.id !== c.id));
    showSuccess(`${c.name.split(" ")[0]} closed — won't show in Follow-up again. Reopen from People.`);
  };
  const reopen = async (c: AttentionClient) => {
    const ok = await setPersonClosed({ id: c.id, email: c.email }, false);
    if (!ok) { showError(`Couldn't reopen ${c.name.split(" ")[0]}.`); return; }
    setClosed((prev) => prev.filter((x) => x.id !== c.id));
    load();
    showSuccess(`${c.name.split(" ")[0]} reopened — may appear in Follow-up again.`);
  };
  const unsnooze = (c: AttentionClient) => {
    const next = { ...snoozed };
    delete next[c.id];
    persist(next);
  };

  const live = useMemo(() => clients.filter((c) => showSnoozed || !snoozed[c.id]), [clients, snoozed, showSnoozed]);
  const counts = live.reduce((acc, c) => { acc[c.status] = (acc[c.status] || 0) + 1; return acc; }, {} as Record<LifecycleStatus, number>);
  const quickWinCount = live.filter((c) => c.isQuickWin).length;
  const snoozedCount = clients.filter((c) => snoozed[c.id]).length;
  const shown = filter === "closed" ? closed : filter === "all" ? live : filter === "quick_win" ? live.filter((c) => c.isQuickWin) : live.filter((c) => c.status === filter);

  const filters: { id: Filter; label: string; count: number; icon?: typeof Zap }[] = [
    { id: "all", label: "Everyone", count: live.length },
    ...(quickWinCount > 0 ? [{ id: "quick_win" as Filter, label: "Quick wins", count: quickWinCount, icon: Zap }] : []),
    { id: "at_risk", label: "At risk", count: counts.at_risk || 0 },
    { id: "lapsed", label: "Lapsed", count: counts.lapsed || 0 },
    { id: "active", label: "Worth rebooking", count: counts.active || 0 },
    { id: "closed", label: "Closed", count: closed.length, icon: Archive },
  ];

  if (loading && filter !== "closed") {
    return (
      <div className="space-y-2 py-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[72px] rounded-xl" />
        ))}
      </div>
    );
  }

  const isEmpty = filter === "closed" ? loadingClosed || shown.length === 0 : shown.length === 0;

  return (
    <div className="space-y-4 py-2">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="no-scrollbar -mx-1 flex items-center gap-1.5 overflow-x-auto px-1">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium transition-colors",
                filter === f.id
                  ? "border-primary/30 bg-primary/10 text-primary-strong"
                  : "border-border bg-muted/40 text-muted-foreground hover:text-foreground",
                f.id === "quick_win" && filter !== f.id && "text-primary-strong"
              )}
            >
              {f.icon && <f.icon className="h-3.5 w-3.5" />}
              {f.label}
              <span className="text-[12px] tabular-nums opacity-70">{f.count}</span>
            </button>
          ))}
        </div>
        {snoozedCount > 0 && filter !== "closed" && (
          <button
            type="button"
            aria-pressed={showSnoozed}
            onClick={() => setShowSnoozed((v) => !v)}
            className="inline-flex h-8 items-center gap-1.5 self-start rounded-lg px-2.5 text-[12px] text-muted-foreground hover:bg-muted/60 hover:text-foreground sm:ml-auto"
          >
            <BellOff className="h-3.5 w-3.5" /> {showSnoozed ? "Hide" : "Show"} {snoozedCount} snoozed
          </button>
        )}
      </div>

      {isEmpty ? (
        <div className="rounded-xl bg-muted/30">
          <EmptyState
            icon={filter === "closed" ? Archive : PartyPopper}
            title={filter === "closed" ? (loadingClosed ? "Loading..." : "No closed people") : (live.length === 0 ? "Everyone’s looked after" : "Nobody in this bucket")}
            description={filter === "closed" ? (loadingClosed ? "Fetching closed people..." : "People you close won't follow up again. Reopen them here if they come back.") : (live.length === 0 ? "No one needs a follow-up right now. Nice." : "Try another filter above.")}
          />
        </div>
      ) : (
        <ul className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-xs">
          {shown.map((c, i) => {
            const voice = isVoiceStudentId(c.id);
            const initials = c.name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
            const days = c.daysSinceLast;
            // A quiet visual for "how long has it been": fills over ~12 weeks.
            const drift = days == null ? 0 : Math.min(1, days / 84);
            const isSnoozed = !!snoozed[c.id];
            const bookHref = voice
              ? `/assistant?client=${encodeURIComponent(c.id)}&prompt=${encodeURIComponent(assistantPromptFor(c))}`
              : `/clients/${c.id}/hub?prompt=${encodeURIComponent(assistantPromptFor(c))}`;
            const emailHref = voice ? `/assistant?client=${encodeURIComponent(c.id)}&view=email` : `/clients/${c.id}/hub?view=email`;
            return (
              <li
                key={c.id}
                className={cn(
                  "group flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-foreground/[0.015] sm:flex-row sm:items-center",
                  i > 0 && "border-t border-border",
                  isSnoozed && "opacity-60"
                )}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    className={cn(
                      "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                      c.kind === "voice" ? "bg-chart-destructive/10 text-chart-destructive" : "bg-primary/10 text-primary-strong"
                    )}
                  >
                    {initials}
                    {c.isQuickWin && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-card">
                        <Zap className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      {voice ? (
                        <span className="min-w-0 break-words text-[13px] font-medium leading-snug text-foreground blur-sensitive">{c.name}</span>
                      ) : (
                        <Link to={`/clients/${c.id}/hub`} className="min-w-0 break-words text-[13px] font-medium leading-snug text-foreground hover:text-primary blur-sensitive">
                          {c.name}
                        </Link>
                      )}
                      {c.kind === "voice" && <Mic className="h-3 w-3 shrink-0 text-chart-destructive" />}
                      <ClientLifecycleBadge status={c.status} />
                      {isSnoozed && <span className="text-[11px] text-muted-foreground">snoozed</span>}
                    </div>
                    <p className="mt-0.5 break-words text-[13px] leading-snug text-muted-foreground">{c.reason}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 pl-12 sm:pl-0">
                  <div className="hidden w-28 md:block" title={days != null ? `${days} days since last session` : "No sessions yet"}>
                    <div className="h-1 overflow-hidden rounded-full bg-foreground/[0.07]">
                      <div
                        className={cn("h-full rounded-full", drift > 0.66 ? "bg-chart-destructive" : drift > 0.33 ? "bg-chart-amber" : "bg-primary")}
                        style={{ width: `${Math.max(drift * 100, 6)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">
                      {days == null ? "No sessions yet" : days === 0 ? "Seen today" : `${days}d since last`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="h-8 gap-1.5 border-primary/25 bg-primary/[0.06] text-[12px] text-primary-strong hover:border-primary/40 hover:bg-primary/[0.12] hover:text-primary-strong"
                    >
                      <Link to={bookHref}>
                        {c.status === "active" ? <CalendarPlus className="h-3.5 w-3.5" /> : <MessageCircle className="h-3.5 w-3.5" />}
                        {c.status === "active" ? "Book" : "Reach out"}
                      </Link>
                    </Button>
                    {c.email && (
                      <Button asChild size="sm" variant="outline" className="h-8 w-8 px-0" title={`Email ${c.name}`}>
                        <Link to={emailHref} aria-label={`Email ${c.name}`}><Mail className="h-3.5 w-3.5" /></Link>
                      </Button>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="sm" variant="ghost" className="w-8 px-0 text-muted-foreground" aria-label={`More actions for ${c.name}`} title="More actions">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-60">
                        {filter === "closed" ? (
                          <DropdownMenuItem onSelect={() => reopen(c)}>
                            <RotateCcw className="mr-2 h-4 w-4" /> Reopen
                          </DropdownMenuItem>
                        ) : (
                          <>
                            {isSnoozed ? (
                              <DropdownMenuItem onSelect={() => unsnooze(c)}><Bell className="mr-2 h-4 w-4" /> Unsnooze</DropdownMenuItem>
                            ) : (
                              <>
                                <DropdownMenuItem onSelect={() => snooze(c, 1)}><BellOff className="mr-2 h-4 w-4" /> Snooze until tomorrow</DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => snooze(c, 7)}><BellOff className="mr-2 h-4 w-4" /> Snooze for a week</DropdownMenuItem>
                              </>
                            )}
                            {!voice && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem asChild>
                                  <Link to={`/clients/${c.id}`}><ArrowUpRight className="mr-2 h-4 w-4" /> Open profile</Link>
                                </DropdownMenuItem>
                              </>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={() => close(c)} className="text-muted-foreground">
                              <CircleSlash className="mr-2 h-4 w-4" /> Close — don't follow up
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
