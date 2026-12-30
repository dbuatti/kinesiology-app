import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Plus, Search, LayoutGrid, List, Users, AlertCircle, RefreshCw, TrendingUp, ArrowUpDown, X } from "lucide-react";
import { EmptyState } from "@/components/shared/PageState";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import HubTabs from "@/components/shared/HubTabs";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import ClientForm from "@/components/crm/ClientForm";
import AppointmentForm from "@/components/crm/AppointmentForm";
import { Client } from "@/types/crm";
import { cn } from "@/lib/utils";
import PageHeader from "@/components/shared/PageHeader";
import { usePrivacyMode } from "@/hooks/use-privacy-mode";
import ClientTableView from "@/components/crm/ClientTableView";
import ClientGridView from "@/components/crm/ClientGridView";
import { ClinicalOversightTool } from "@/pages/ClinicalOversightPage";
import { computeClientLifecycleStatus, LifecycleStatus } from "@/lib/clientStatus";
import { fetchNormalizedVoiceBookings } from "@/lib/voiceBookings";
import { setPersonClosed } from "@/lib/people";
import { showError, showSuccess } from "@/utils/toast";
import { voiceStudentIdFor } from "@/lib/voice-student-id";

interface ClientWithStats extends Client {
  // "This whole tool must always be for voice, piano, and kinesiology" — the
  // Client Database used to be kinesiology-only (voice students had their
  // own separate list under Voice Studio), which was the actual bug being
  // reported: one unified list, distinguished per-row, same convention
  // already used in Follow-up/Launch Campaign (Mic vs Brain icon).
  kind: "kinesiology" | "voice";
  // Main practice (for the row icon) and every practice this person does.
  practice: Practice;
  practices: Practice[];
  session_count: number;
  last_session_at: string | null;
  last_contacted_at: string | null;
  latest_bolt: number | null;
  upcoming_count: number;
  activity_score: number;
  lifecycle_status: LifecycleStatus;
  lifecycle_status_reason: string;
}

type Practice = "kinesiology" | "voice" | "piano";
const PRACTICE_LABEL: Record<Practice | "all", string> = { all: "Everyone", kinesiology: "Kinesiology", voice: "Voice", piano: "Piano" };

const STATUS_RANK: Record<LifecycleStatus, number> = { at_risk: 0, active: 1, lapsed: 2, lead: 3, closed: 4 };

const DAY = 24 * 60 * 60 * 1000;

/** Session counts, activity score and lifecycle status from one person's whole history. */
function historyStats(history: { date: string; status: string }[], manualOverride: LifecycleStatus | null) {
  const now = Date.now();
  const at = (a: { date: string }) => (a.date ? new Date(a.date).getTime() : NaN);
  const active = history.filter((a) => a.status !== "Cancelled" && !isNaN(at(a)));
  const past = active.filter((a) => at(a) < now).sort((a, b) => at(b) - at(a));
  const upcoming = active.filter((a) => at(a) >= now);
  const lastMs = past[0] ? at(past[0]) : null;
  // Recency points: within 30d = 50, 60d = 40, 90d = 28, 180d = 16, else 0.
  let recencyPts = 0;
  if (lastMs != null) {
    const days = (now - lastMs) / DAY;
    recencyPts = days <= 30 ? 50 : days <= 60 ? 40 : days <= 90 ? 28 : days <= 180 ? 16 : 0;
  }
  // Frequency points: 12+ sessions in the last 180 days = 50.
  const freqPts = Math.min(50, past.filter((a) => at(a) >= now - 180 * DAY).length * 5);
  const { status, reason } = computeClientLifecycleStatus({
    appointments: history.filter((a) => !isNaN(at(a)) && at(a) < now),
    hasFutureBooking: upcoming.length > 0,
    manualOverride,
  });
  return {
    session_count: past.length,
    last_session_at: past[0]?.date || null,
    upcoming_count: upcoming.length,
    activity_score: recencyPts + freqPts,
    lifecycle_status: status,
    lifecycle_status_reason: reason,
  };
}

export function ClientsTool() {
  const [search, setSearch] = useState("");
  const [view, setView] = useState<'table' | 'grid'>(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches ? "grid" : "table"
  );
  const [clients, setClients] = useState<ClientWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'attention' | 'active' | 'name' | 'recent' | 'upcoming'>('attention');
  // One-time read (not a live useSearchParams subscription) so a deep link from
  // the Assistant's Key Metrics pipeline tile (e.g. /clients?status=at_risk) can
  // pre-select a filter without this page's own state fighting a live param.
  const [statusFilter, setStatusFilter] = useState<LifecycleStatus | 'all'>(() => {
    const s = new URLSearchParams(window.location.search).get('status');
    return (s === 'lead' || s === 'active' || s === 'at_risk' || s === 'lapsed' || s === 'closed') ? s : 'all';
  });
  const [practiceFilter, setPracticeFilter] = useState<Practice | 'all'>(() => {
    const p = new URLSearchParams(window.location.search).get('practice');
    return (p === 'kinesiology' || p === 'voice' || p === 'piano') ? p : 'all';
  });
  const navigate = useNavigate();
  const { isPrivate } = usePrivacyMode();
  
  // One row per person (Phase 5): every non-practitioner `clients` row, whatever
  // they do, with kinesiology sessions and voice/piano lessons (matched by
  // email) combined into one history and one status. Students who booked but
  // have no row yet (a sign-up since the backfill) still appear, by email.
  const fetchPeople = async (): Promise<ClientWithStats[]> => {
    const [{ data, error }, bookings, allClientRows] = await Promise.all([
      supabase
        .from('clients')
        .select('*, appointments(date, bolt_score, status)')
        .or('is_practitioner.eq.false,is_practitioner.is.null')
        .order('name', { ascending: true }),
      fetchNormalizedVoiceBookings(),
      // Practitioners are intentionally excluded from the People list, but a
      // voice booking may still belong to a practitioner's own self-client
      // record (e.g. Daniele's test/self-practice client). Keep an email→id
      // map over ALL client rows so those entries route to the clinical
      // profile instead of the chat hub.
      supabase.from('clients').select('id, email'),
    ]);
    if (error) throw error;
    const clientIdByEmail = new Map<string, string>();
    for (const r of (allClientRows.data || []) as { id: string; email: string | null }[]) {
      if (r.email) clientIdByEmail.set(r.email.toLowerCase(), r.id);
    }

    type Lesson = { date: string; status: string };
    const lessonsByEmail = new Map<string, { name: string; practices: Set<Practice>; lessons: Lesson[] }>();
    for (const b of bookings) {
      const key = b.studentEmail.toLowerCase();
      const e = lessonsByEmail.get(key) || { name: b.studentName, practices: new Set<Practice>(), lessons: [] };
      e.practices.add(b.discipline);
      e.lessons.push({ date: b.lessonDate, status: b.status === "cancelled" ? "Cancelled" : "Completed" });
      lessonsByEmail.set(key, e);
    }

    type Appt = { date: string; bolt_score: number | null; status: string };
    type Row = Client & { practices: Practice[] | null; appointments: Appt[] | null; lifecycle_status_manual?: boolean; lifecycle_status?: LifecycleStatus };
    const people: ClientWithStats[] = [];
    const seen = new Set<string>();
    for (const c of (data || []) as unknown as Row[]) {
      const key = (c.email || "").toLowerCase();
      const voice = key ? lessonsByEmail.get(key) : undefined;
      if (voice) seen.add(key);
      const practices = [...new Set<Practice>([...(c.practices || ["kinesiology"]), ...(voice?.practices || [])])];
      const kin = practices.includes("kinesiology");
      const latestBoltApp = (c.appointments || [])
        .filter((a) => a.bolt_score !== null)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
      people.push({
        ...c,
        // Everyone with a record is addressed by it; voice-only people open
        // their hub, anyone doing kinesiology their clinical record.
        id: c.id,
        kind: kin ? "kinesiology" : "voice",
        practice: kin ? "kinesiology" : practices.includes("voice") ? "voice" : "piano",
        practices,
        born: c.born ? new Date(c.born) : null,
        suburbs: c.suburbs || [],
        latest_bolt: latestBoltApp ? latestBoltApp.bolt_score : null,
        ...historyStats(
          [...(c.appointments || []).map((a) => ({ date: a.date, status: a.status })), ...(voice?.lessons || [])],
          c.lifecycle_status_manual ? c.lifecycle_status ?? null : null,
        ),
      } as unknown as ClientWithStats);
    }

    for (const [email, v] of lessonsByEmail) {
      if (seen.has(email)) continue;
      const practices = [...v.practices];
      // If this voice booking belongs to an existing client row (including a
      // practitioner's self-client), route to that clinical profile instead
      // of the chat hub.
      const existingId = clientIdByEmail.get(email);
      people.push({
        id: existingId || voiceStudentIdFor(email),
        kind: existingId ? "kinesiology" : "voice",
        practice: existingId ? "kinesiology" : (practices.includes("voice") ? "voice" : "piano"),
        practices: existingId ? [...new Set<Practice>(["kinesiology", ...practices])] : practices,
        name: v.name, email, phone: null, born: null, suburbs: [],
        standard_rate: null, target_rate: null,
        onboarding_submitted_at: null, stripe_customer_id: null,
        latest_bolt: null,
        ...historyStats(v.lessons, null),
      } as unknown as ClientWithStats);
    }
    return people;
  };

  // Session recency ("Last Session") only tells half the story — a client
  // can look quiet on sessions while actually corresponding by email
  // regularly, or the reverse. Not shown anywhere in this list before.
  //
  // Deliberately NOT sourced from `email_log` (the table the assistant's own
  // draft-send flow writes to) — checked live and it's completely empty, no
  // rows ever, since that flow hasn't been used for a real send yet. That
  // would have made this column show "Never" for all 66 clients, which is
  // worse than not having it. Reuses gmail-list-client-inbox instead (same
  // one bulk call CommsInbox already makes) — real, populated data today,
  // though it only sees INBOUND messages within the last 90 days, so this
  // reads as "last heard from them", not a full bidirectional contact log.
  const fetchLastContactedMap = async (): Promise<Map<string, string>> => {
    const map = new Map<string, string>();
    const { data } = await supabase.functions.invoke("gmail-list-client-inbox");
    for (const m of (data?.messages || []) as { email: string; date_iso: string }[]) {
      const key = (m.email || "").toLowerCase();
      const existing = map.get(key);
      if (!existing || new Date(m.date_iso) > new Date(existing)) map.set(key, m.date_iso);
    }
    return map;
  };

  const loadAllClients = async () => {
    setLoading(true);
    setError(null);
    try {
      // Fetch the people list first so it can render immediately; the
      // last-contacted enrichment (a slower edge-function call) runs in
      // parallel and patches the rows once it resolves.
      const all = await fetchPeople();
      setClients(all.map((c) => ({ ...c, last_contacted_at: null })));
      setLoading(false);
      fetchLastContactedMap()
        .then((contactedMap) => {
          setClients((prev) =>
            prev.map((c) => ({
              ...c,
              last_contacted_at: c.email ? contactedMap.get(c.email.toLowerCase()) || null : null,
            })),
          );
        })
        .catch((err) => console.warn("last-contacted enrichment failed:", err));
    } catch (err) {
      console.error("Error fetching clients:", err);
      setError("Failed to load clients. Please try again.");
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllClients();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: effect/callback is keyed on its real inputs; adding this would re-run every render
  }, []);

  const handleReopen = async (client: ClientWithStats) => {
    if (!(await setPersonClosed({ id: client.id, email: client.email }, false))) { showError(`Couldn't reopen ${client.name}.`); return; }
    showSuccess(`${client.name.split(" ")[0]} reopened.`);
    loadAllClients();
  };

  const handleQuickBook = (clientId: string) => {
    setSelectedClientId(clientId);
    setBookOpen(true);
  };

  const filteredClients = clients
    .filter(c =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email?.toLowerCase().includes(search.toLowerCase()) ||
      c.suburbs.some(s => s.toLowerCase().includes(search.toLowerCase()))
    )
    .filter(c => statusFilter === 'all' || c.lifecycle_status === statusFilter)
    .filter(c => practiceFilter === 'all' || c.practices.includes(practiceFilter))
    .sort((a, b) => {
      if (sortBy === 'attention') return STATUS_RANK[a.lifecycle_status] - STATUS_RANK[b.lifecycle_status];
      if (sortBy === 'active') return b.activity_score - a.activity_score;
      if (sortBy === 'recent') return (b.last_session_at ? new Date(b.last_session_at).getTime() : 0) - (a.last_session_at ? new Date(a.last_session_at).getTime() : 0);
      if (sortBy === 'upcoming') return b.upcoming_count - a.upcoming_count;
      return a.name.localeCompare(b.name);
    });

  return (
    <>
      <div className="flex flex-col gap-6">
        <PageHeader 
          title="People"
          subtitle="Clients and students across kinesiology, voice, and piano."
          icon={Users}
          actions={
            <div className="flex items-center gap-2">
              <Button variant="outline" className="h-9 gap-1.5 rounded-lg px-3.5 text-[13px] font-medium" onClick={() => navigate('/voice/clients/new')}>
                <Plus size={15} /> New student
              </Button>
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button className="h-9 gap-1.5 rounded-lg px-3.5 text-[13px] font-medium shadow-sm">
                    <Plus size={15} /> New client
                  </Button>
                </DialogTrigger>
                <DialogContent className="w-[95vw] max-w-[550px] max-h-[90vh] overflow-y-auto rounded-2xl p-0">
                  <div className="p-5 sm:p-6">
                    <DialogHeader className="mb-6">
                      <DialogTitle className="text-xl font-serif font-medium tracking-tight">New client</DialogTitle>
                      <DialogDescription>Create a new client profile in your clinical database.</DialogDescription>
                    </DialogHeader>
                    <ClientForm onSuccess={() => { setOpen(false); loadAllClients(); }} />
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          }
        />

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] text-muted-foreground">
          <span><span className="font-medium tabular-nums text-foreground">{loading ? "—" : clients.filter(c => c.lifecycle_status === 'at_risk').length}</span> need attention</span>
          <span><span className="font-medium tabular-nums text-foreground">{loading ? "—" : clients.filter(c => c.upcoming_count > 0).length}</span> upcoming</span>
          <span><span className="font-medium tabular-nums text-foreground">{loading ? "—" : clients.filter(c => c.lifecycle_status === 'active').length}</span> active</span>
        </div>

        {/* One toolbar: search · lifecycle filter · sort · view */}
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
          <div className="relative w-full lg:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
            <Input
              aria-label="Search people"
              placeholder="Search name, email, or suburb"
              className={cn("h-9 rounded-lg border-border bg-card pl-9 text-[16px] md:text-[13px] shadow-xs", search && "pr-8")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-foreground/[0.04] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="no-scrollbar -mx-1 flex items-center gap-1 overflow-x-auto px-1 lg:order-last lg:w-full" role="group" aria-label="Filter by lifecycle status">
            {(['all', 'lead', 'active', 'at_risk', 'lapsed', 'closed'] as const).map((s) => {
              const count = s === 'all' ? clients.length : clients.filter(c => c.lifecycle_status === s).length;
              const label = s === 'all' ? 'All' : s === 'at_risk' ? 'At risk' : s.charAt(0).toUpperCase() + s.slice(1);
              const on = statusFilter === s;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setStatusFilter(s)}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
                    on
                      ? "border-primary/30 bg-primary/10 text-primary-strong"
                      : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {label}
                  <span className={cn("tabular-nums text-[11px]", on ? "text-primary-strong/70" : "text-muted-foreground")}>{loading ? "…" : count}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 lg:ml-auto">
            <p className={cn("text-[13px] text-muted-foreground tabular-nums mr-1", !(search || statusFilter !== 'all' || practiceFilter !== 'all') && "sr-only sm:not-sr-only")} aria-live="polite">
              {loading ? (
                "Loading people…"
              ) : (
                <>
                  {filteredClients.length} {filteredClients.length === 1 ? 'person' : 'people'}
                  {(search || statusFilter !== 'all' || practiceFilter !== 'all') && clients.length !== filteredClients.length ? (
                    <span className="text-muted-foreground"> of {clients.length}</span>
                  ) : null}
                </>
              )}
            </p>
            {(search || statusFilter !== 'all' || practiceFilter !== 'all') && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 rounded-lg px-2.5 text-[12px] text-muted-foreground hover:text-foreground"
                onClick={() => { setSearch(""); setStatusFilter('all'); setPracticeFilter('all'); }}
              >
                <X size={13} className="mr-1" /> Clear
              </Button>
            )}
            <Select value={practiceFilter} onValueChange={(v) => setPracticeFilter(v as typeof practiceFilter)}>
              <SelectTrigger className="h-9 w-auto shrink-0 gap-1 rounded-lg border-border bg-card px-2.5 sm:gap-1.5 sm:px-3 text-[13px] font-medium shadow-xs" aria-label="Filter by practice">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {(['all', 'kinesiology', 'voice', 'piano'] as const).map((p) => (
                  <SelectItem key={p} value={p}>
                    {PRACTICE_LABEL[p]} <span className="ml-1 text-muted-foreground tabular-nums">{loading ? "…" : p === 'all' ? clients.length : clients.filter(c => c.practices.includes(p)).length}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as typeof sortBy)}>
              <SelectTrigger className="h-9 w-auto shrink-0 gap-1 rounded-lg border-border bg-card px-2.5 sm:gap-1.5 sm:px-3 text-[13px] font-medium shadow-xs" aria-label="Sort people">
                <ArrowUpDown size={13} className="text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="attention">Needs attention</SelectItem>
                <SelectItem value="active">Most active</SelectItem>
                <SelectItem value="recent">Recently seen</SelectItem>
                <SelectItem value="upcoming">Most upcoming</SelectItem>
                <SelectItem value="name">Name</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex h-9 items-center rounded-lg border border-border bg-card p-0.5 shadow-xs" role="group" aria-label="View mode">
              {([['table', List, 'Table'], ['grid', LayoutGrid, 'Grid']] as const).map(([v, Icon, label]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  aria-label={`${label} view`}
                  aria-pressed={view === v}
                  title={`${label} view`}
                  className={cn(
                    "flex h-7 w-8 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                    view === v ? "bg-muted text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon size={15} />
                </button>
              ))}
            </div>
          </div>
        </div>

        {error ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
              <AlertCircle size={28} className="text-destructive" />
            </div>
            <p className="text-destructive font-semibold text-sm">{error}</p>
            <Button variant="outline" size="sm" onClick={() => { setError(null); setLoading(true); loadAllClients(); }} className="rounded-xl text-xs gap-2">
              <RefreshCw size={14} /> Retry
            </Button>
          </div>
        ) : loading ? (
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 border-b border-border px-6 py-4 last:border-0">
                <div className="h-9 w-9 animate-pulse rounded-full bg-muted" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-40 animate-pulse rounded bg-muted" />
                  <div className="h-2.5 w-56 animate-pulse rounded bg-muted/70" />
                </div>
                <div className="hidden h-3 w-24 animate-pulse rounded bg-muted sm:block" />
              </div>
            ))}
          </div>
        ) : filteredClients.length > 0 ? (
          view === 'table' ? (
            <ClientTableView onReopen={handleReopen} 
              clients={filteredClients} 
              isPrivate={isPrivate} 
              onQuickBook={handleQuickBook} 
            />
          ) : (
            <ClientGridView onReopen={handleReopen} 
              clients={filteredClients} 
              isPrivate={isPrivate} 
              onQuickBook={handleQuickBook} 
            />
          )
        ) : clients.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No clients yet"
            hint="Add your first client to start building your clinical database."
            className="rounded-xl border border-dashed border-border bg-muted/20 py-20"
            action={
              <Button className="h-10 rounded-lg px-4 text-sm font-medium" onClick={() => setOpen(true)}>
                <Plus size={16} className="mr-1.5" /> Add first client
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={Search}
            title={search ? `No people match "${search}"` : "No people match these filters"}
            hint={search ? "Try a different name, email, or suburb." : "Try clearing a filter to see more people."}
            className="rounded-xl border border-dashed border-border bg-muted/20 py-20"
            action={
              <Button
                variant="outline"
                className="h-10 rounded-lg px-4 text-sm font-medium"
                onClick={() => { setSearch(""); setStatusFilter('all'); setPracticeFilter('all'); }}
              >
                Clear filters
              </Button>
            }
          />
        )}
      </div>

      <Dialog open={bookOpen} onOpenChange={setBookOpen}>
        <DialogContent className="w-[95vw] max-w-[550px] max-h-[90vh] overflow-y-auto rounded-2xl p-0">
          <div className="p-5 sm:p-6">
            <DialogHeader className="mb-6">
              <DialogTitle className="text-xl font-serif font-medium tracking-tight">Quick book session</DialogTitle>
              <DialogDescription>Schedule a new appointment for this client.</DialogDescription>
            </DialogHeader>
            {selectedClientId && <AppointmentForm initialClientId={selectedClientId} onSuccess={() => { setBookOpen(false); loadAllClients(); }} />}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

const ClientsPage = () => {
  const [tab, setTab] = useState(() => {
    const tool = new URLSearchParams(window.location.search).get("tool");
    return tool === "oversight" ? "oversight" : "database";
  });

  return (
    <Tabs value={tab} onValueChange={setTab} className="w-full">
      <HubTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "database", label: "People", icon: Users },
          { id: "oversight", label: "Clinical oversight", icon: TrendingUp },
        ]}
      />
      <TabsContent value="database" className="m-0">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <ClientsTool />
        </div>
      </TabsContent>
      <TabsContent value="oversight" className="m-0">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <ClinicalOversightTool />
        </div>
      </TabsContent>
    </Tabs>
  );
};

export default ClientsPage;