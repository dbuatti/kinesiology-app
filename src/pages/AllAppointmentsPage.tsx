import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import {
  Activity,
  ArrowLeft,
  Calendar,
  ChevronRight,
  ListOrdered,
  Music,
  Search,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, EmptyState, ErrorState } from "@/components/shared/PageState";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import AppLayout from "@/components/crm/AppLayout";
import PageHeader from "@/components/shared/PageHeader";
import { PaymentStatusBadge } from "@/components/crm/PaymentStatusBadge";
import { voiceTimeDuration, parseVoiceTime } from "@/utils/availability";
import { cn } from "@/lib/utils";

type Source = "kinesiology" | "voice";
type SourceFilter = "all" | Source;

interface AppRow {
  id: string;
  display_id: string;
  date: Date;
  name: string;
  status: string;
  tag: string | null;
  clientId: string | null;
  clientName: string | null;
  priceAmount: number | null;
  isPaid: boolean;
  boltScore: number | null;
  source: Source;
  notionUrl?: string | null;
}

/** Shape of the joined rows this page selects (the Supabase client is untyped). */
interface AppointmentQueryRow {
  id: string;
  display_id: string;
  date: string;
  name: string;
  status: string;
  tag: string | null;
  client_id: string | null;
  price_amount: number | null;
  payment_received: boolean | null;
  bolt_score: number | null;
  clients: { name: string | null; standard_rate: number | null; is_practitioner: boolean | null } | null;
}

interface VoiceBookingQueryRow {
  calcom_booking_id: string | number | null;
  student_name: string | null;
  student_email: string | null;
  lesson_date: string | null;
  lesson_time: string | null;
  cost: number | null;
  status: string | null;
  notion_lesson_id_2: string | null;
}

const STATUS_LABELS: Record<string, string> = {
  ap: "Booked",
  booked: "Booked",
  scheduled: "Scheduled",
  ch: "Completed",
  completed: "Completed",
  opch: "Paid",
  paid: "Paid",
  cancelled: "Cancelled",
  canceled: "Cancelled",
  "no show": "No show",
  rescheduled: "Rescheduled",
};

/** Status language from DESIGN.md: rose = cancelled, amber = needs attention,
 *  indigo = done/paid, muted = neutral. Never remix these. */
function statusMeta(status: string) {
  const key = (status || "").toLowerCase().trim();
  const label =
    STATUS_LABELS[key] ?? (key ? key.charAt(0).toUpperCase() + key.slice(1) : "Unknown");

  if (key === "cancelled" || key === "canceled") {
    return {
      label,
      dot: "bg-rose-500",
      className: "border-rose-500/25 bg-rose-500/[0.06] text-rose-700 dark:text-rose-300",
    };
  }
  if (key === "no show" || key === "rescheduled") {
    return {
      label,
      dot: "bg-amber-500",
      className: "border-amber-500/25 bg-amber-500/[0.08] text-amber-700 dark:text-amber-300",
    };
  }
  if (["completed", "paid", "opch", "ch"].includes(key)) {
    return {
      label,
      dot: "bg-primary",
      className: "border-primary/30 bg-primary/10 text-primary-strong dark:text-primary",
    };
  }
  return {
    label,
    dot: "bg-muted-foreground/40",
    className: "border-border bg-muted/50 text-muted-foreground",
  };
}

const money = (n: number) => `$${Math.round(n).toLocaleString("en-AU")}`;

function AppointmentRow({ row }: { row: AppRow }) {
  const status = statusMeta(row.status);
  const opensSession = row.source === "kinesiology";
  const href = opensSession ? `/appointments/${row.id}` : "/calendar";
  const actionLabel = opensSession ? "Open session" : "Open in calendar";

  return (
    <li className="group flex gap-2 border-b border-border/50 last:border-b-0 sm:gap-3">
      <time
        dateTime={row.date.toISOString()}
        className="flex w-11 shrink-0 flex-col items-start pt-3 sm:w-16"
      >
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] tabular-nums text-muted-foreground/60">
          {format(row.date, "EEE")}
        </span>
        <span className="font-serif text-[18px] font-medium leading-tight tracking-[-0.01em] tabular-nums text-foreground">
          {format(row.date, "d")}
        </span>
        <span className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
          {format(row.date, "h:mm a")}
        </span>
      </time>

      <div className="relative flex w-4 shrink-0 justify-center" aria-hidden>
        <span className="absolute inset-y-0 w-px bg-border/70" />
        <span
          className={cn(
            "absolute top-[22px] h-[7px] w-[7px] -translate-y-1/2 rounded-full ring-4 ring-background",
            status.dot,
          )}
        />
      </div>

      <div className="flex min-w-0 flex-1 items-start justify-between gap-3 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {row.clientName ? (
              row.clientId ? (
                <Link
                  to={`/clients/${row.clientId}`}
                  className="text-[13px] font-medium text-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
                >
                  {row.clientName}
                </Link>
              ) : (
                <span className="text-[13px] font-medium text-foreground">{row.clientName}</span>
              )
            ) : (
              <span className="text-[13px] italic text-muted-foreground">No client</span>
            )}

            <Badge
              variant="outline"
              className={cn("h-[18px] gap-1.5 px-1.5 py-0 text-[10px] font-medium", status.className)}
            >
              <span className={cn("h-1 w-1 rounded-full", status.dot)} />
              {status.label}
            </Badge>

            {row.tag && (
              <Badge
                variant="secondary"
                className="hidden h-[18px] gap-1 px-1.5 py-0 text-[10px] font-medium text-muted-foreground sm:inline-flex"
              >
                {row.source === "voice" && <Music size={9} />}
                {row.tag}
              </Badge>
            )}
          </div>

          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-muted-foreground">
            {row.source === "voice" ? (
              <Music size={11} className="shrink-0" aria-label="Voice lesson" />
            ) : (
              <Activity size={11} className="shrink-0" aria-label="Kinesiology session" />
            )}
            <span className="min-w-0 break-words">{row.name}</span>
            <span aria-hidden className="text-border">·</span>
            <span className="font-mono text-[11px] tracking-tight tabular-nums text-muted-foreground/70">
              {row.display_id}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="flex flex-col items-end gap-0.5">
            <span className="text-[13px] font-medium tabular-nums text-foreground">
              {row.priceAmount != null ? money(row.priceAmount) : "—"}
            </span>
            {row.priceAmount != null && row.priceAmount > 0 ? (
              <PaymentStatusBadge
                paid={row.isPaid}
                priceAmount={row.priceAmount}
                status={row.status}
                size="sm"
                showAmount={false}
              />
            ) : row.priceAmount === 0 ? (
              <span className="text-[11px] font-medium text-muted-foreground/70">
                Free
              </span>
            ) : null}
          </div>
          <Link
            to={href}
            aria-label={actionLabel}
            title={actionLabel}
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground/60 transition-colors hover:bg-muted hover:text-foreground focus-visible:text-foreground"
          >
            {opensSession ? <ChevronRight size={14} /> : <Calendar size={13} />}
          </Link>
        </div>
      </div>
    </li>
  );
}

const AllAppointmentsPage = () => {
  const navigate = useNavigate();
  const { session } = useAuth();
  const practitionerEmail = session?.user?.email || "";
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [apps, setApps] = useState<AppRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [apptResult, voiceResult] = await Promise.all([
          supabase
            .from("appointments")
            .select("id, display_id, date, name, status, tag, client_id, price_amount, payment_received, bolt_score, clients(name, standard_rate, is_practitioner)")
            .order("date", { ascending: false }),
          supabase
            .from("voice_bookings")
            .select("calcom_booking_id, student_name, student_email, lesson_date, lesson_time, cost, status, notion_lesson_id_2"),
        ]);

        if (apptResult.error) throw apptResult.error;

        const kinesiology: AppRow[] = ((apptResult.data || []) as unknown as AppointmentQueryRow[])
          .filter((a) => !a.clients?.is_practitioner)
          .map((a) => ({
            id: a.id,
            display_id: a.display_id,
            date: new Date(a.date),
            name: a.name,
            status: a.status,
            tag: a.tag,
            clientId: a.client_id,
            clientName: a.clients?.name ?? null,
            priceAmount: a.price_amount ?? a.clients?.standard_rate ?? null,
            isPaid: a.payment_received === true,
            boltScore: a.bolt_score ?? null,
            source: "kinesiology" as Source,
          }));

        const voice: AppRow[] = ((voiceResult.data || []) as unknown as VoiceBookingQueryRow[])
          .filter((vb) => vb.lesson_date && vb.student_name && vb.student_email !== practitionerEmail)
          .map((vb, idx) => {
            const dur = vb.lesson_time ? voiceTimeDuration(vb.lesson_time) : null;
            const derivedCost = vb.cost ?? (dur === 30 ? 50 : dur === 45 ? 75 : dur === 60 ? 95 : null);
            return {
              id: `vb-${vb.calcom_booking_id || idx}`,
              display_id: vb.calcom_booking_id ? `VB-${String(vb.calcom_booking_id).slice(0, 6)}` : `VB-${idx}`,
              date: parseVoiceTime(vb.lesson_date ?? "", vb.lesson_time),
              name: vb.lesson_time || "Voice lesson",
              status: vb.status || "booked",
              tag: "Voice",
              clientId: null,
              clientName: vb.student_name || vb.student_email || null,
              priceAmount: derivedCost,
              isPaid: vb.status === "paid",
              boltScore: null,
              source: "voice" as Source,
              notionUrl: vb.notion_lesson_id_2 ? `https://notion.so/${vb.notion_lesson_id_2.replace(/-/g, "")}` : null,
            };
          });

        const all = [...kinesiology, ...voice].sort((a, b) => b.date.getTime() - a.date.getTime());
        setApps(all);
      } catch (err) {
        console.error("Error fetching appointments:", err);
        setError("Failed to load appointments. Please try again.");
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: effect/callback is keyed on its real inputs; adding this would re-run every render
  }, [reloadKey]);

  const counts = useMemo(
    () => ({
      all: apps.length,
      kinesiology: apps.filter((a) => a.source === "kinesiology").length,
      voice: apps.filter((a) => a.source === "voice").length,
    }),
    [apps],
  );

  const statusOptions = useMemo(() => {
    const map = new Map<string, string>();
    apps.forEach((a) => map.set(a.status, statusMeta(a.status).label));
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [apps]);

  const tagOptions = useMemo(
    () => [...new Set(apps.map((a) => a.tag).filter((t): t is string => !!t))].sort(),
    [apps],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apps.filter((a) => {
      const matchSearch =
        !q ||
        a.clientName?.toLowerCase().includes(q) ||
        a.name?.toLowerCase().includes(q) ||
        a.display_id?.toLowerCase().includes(q);
      const matchStatus = statusFilter === "all" || a.status === statusFilter;
      const matchTag = tagFilter === "all" || a.tag === tagFilter;
      const matchSource = sourceFilter === "all" || a.source === sourceFilter;
      return matchSearch && matchStatus && matchTag && matchSource;
    });
  }, [apps, search, statusFilter, tagFilter, sourceFilter]);

  const groups = useMemo(() => {
    const map = new Map<string, AppRow[]>();
    for (const a of filtered) {
      const key = format(a.date, "yyyy-MM");
      const list = map.get(key);
      if (list) list.push(a);
      else map.set(key, [a]);
    }
    return [...map.entries()].map(([key, rows]) => ({
      key,
      label: format(rows[0].date, "MMMM yyyy"),
      rows,
    }));
  }, [filtered]);

  const hasFilters =
    search !== "" || statusFilter !== "all" || tagFilter !== "all" || sourceFilter !== "all";

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setTagFilter("all");
    setSourceFilter("all");
  };

  const subtitle = hasFilters
    ? `${filtered.length} of ${apps.length} appointments`
    : `${counts.all} appointments · ${counts.kinesiology} kinesiology · ${counts.voice} voice`;

  const sources: { value: SourceFilter; label: string }[] = [
    { value: "all", label: "All" },
    { value: "kinesiology", label: "Kinesiology" },
    { value: "voice", label: "Voice" },
  ];

  return (
    <AppLayout variant="wide">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="All appointments"
          subtitle={subtitle}
          icon={ListOrdered}
          actions={
            <Button variant="outline" onClick={() => navigate(-1)} className="h-9 gap-2 rounded-lg px-3 text-[13px] font-medium">
              <ArrowLeft size={14} /> Back
            </Button>
          }
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search client, appointment or ID…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-8"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5" role="group" aria-label="Appointment type">
            {sources.map((s) => {
              const active = sourceFilter === s.value;
              return (
                <button
                  key={s.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSourceFilter(s.value)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[12px] font-medium transition-colors",
                    active
                      ? "border-primary/30 bg-primary/10 text-primary-strong dark:text-primary"
                      : "border-border bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {s.label}
                  <span className={cn("text-[11px] tabular-nums", active ? "opacity-70" : "opacity-50")}>
                    {counts[s.value]}
                  </span>
                </button>
              );
            })}
          </div>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-9 min-w-[140px] flex-1 sm:flex-none sm:w-[160px]" aria-label="Filter by status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {statusOptions.map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={tagFilter} onValueChange={setTagFilter}>
            <SelectTrigger className="h-9 min-w-[140px] flex-1 sm:flex-none sm:w-[170px]" aria-label="Filter by tag">
              <SelectValue placeholder="Tag" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All tags</SelectItem>
              {tagOptions.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {hasFilters && (
            <Button variant="ghost" onClick={resetFilters} className="h-9 gap-1.5 px-3 text-[13px] text-muted-foreground">
              <X size={13} /> Clear
            </Button>
          )}
        </div>

        {error ? (
          <ErrorState
            message={error}
            onRetry={() => {
              setError(null);
              setLoading(true);
              setReloadKey((k) => k + 1);
            }}
          />
        ) : loading ? (
          <LoadingState label="Loading appointments…" />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={ListOrdered}
            title="No appointments found"
            hint={hasFilters ? "No appointments match these filters." : "Nothing has been booked yet."}
            action={hasFilters ? { label: "Clear filters", onClick: resetFilters } : undefined}
          />
        ) : (
          <div className="space-y-8">
            {groups.map((g) => (
              <section key={g.key} aria-label={g.label}>
                <div className="flex items-baseline justify-between gap-3 border-b border-border pb-2">
                  <h2 className="font-serif text-[18px] font-medium tracking-[-0.01em] text-foreground">
                    {g.label}
                  </h2>
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    {g.rows.length} appointment{g.rows.length === 1 ? "" : "s"}
                  </span>
                </div>
                <ul>
                  {g.rows.map((a) => (
                    <AppointmentRow key={a.id} row={a} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default AllAppointmentsPage;
