import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import {
  LayoutGrid,
  Star,
  FileText,
  Baby,
  Zap,
  Dumbbell,
  Brain,
} from "lucide-react";
import { Appointment } from "@/types/crm";
import { parsePattern, parseSideFromName, isInhibitedStatus } from "@/components/crm/v2/v2-utils";

const CATEGORIES: {
  key: string;
  label: string;
  dot: string;
  Icon: React.ComponentType<{ size?: number; className?: string }>;
}[] = [
  { key: "primitiveReflexes", label: "Primitive reflexes", dot: "bg-chart-primary", Icon: Baby },
  { key: "cranialNerves", label: "Cranial nerves", dot: "bg-chart-destructive", Icon: Zap },
  { key: "muscles", label: "Muscles", dot: "bg-primary", Icon: Dumbbell },
  { key: "brainZones", label: "Brain zones", dot: "bg-foreground", Icon: Brain },
];

interface ClientHistoryMatrixTabProps {
  clientName: string;
  appointments: Appointment[];
}

interface MatrixSession {
  app: Appointment;
  date: Date;
  statuses: Map<string, string>;
  priorities: Map<string, string>;
}

interface MatrixRow {
  key: string;
  catKey: string;
  fullName: string;
  displayName: string;
  side?: "L" | "R";
}

type Tone = "inhibited" | "clear" | "unsure" | "other";

const toneOf = (status: string | undefined): Tone | null => {
  if (!status) return null;
  if (isInhibitedStatus(status)) return "inhibited";
  if (status === "Clear") return "clear";
  if (status === "Unsure") return "unsure";
  return "other";
};

const StatusCell = ({ status, priority }: { status?: string; priority?: boolean }) => {
  const tone = toneOf(status);
  if (!tone) {
    return (
      <span className="text-[13px] text-muted-foreground" title="Not recorded in this session">
        —
      </span>
    );
  }
  return (
    <span
      title={`${status}${priority ? " · Priority" : ""}`}
      className={cn(
        "relative inline-flex h-7 w-7 items-center justify-center rounded-md border text-[11px] font-semibold",
        tone === "inhibited" && "border-chart-destructive/40 bg-chart-destructive/15 text-chart-destructive",
        tone === "clear" && "border-primary/40 bg-primary/15 text-primary-strong",
        tone === "unsure" && "border-warning/30 bg-warning/10 text-warning-strong",
        tone === "other" && "border-border bg-muted/40 text-muted-foreground"
      )}
    >
      {tone === "inhibited" ? "I" : tone === "clear" ? "C" : status?.charAt(0).toUpperCase()}
      {priority && <Star size={11} className="absolute -top-1.5 -right-1.5 text-primary fill-primary" />}
    </span>
  );
};

const NoteCell = ({ value }: { value?: string | null }) => (
  <td className="min-w-[220px] whitespace-pre-line px-4 py-2 align-top text-[13px] leading-relaxed text-foreground/80">
    {value ? value : <span className="text-muted-foreground">—</span>}
  </td>
);

const ClientHistoryMatrixTab = ({ clientName, appointments }: ClientHistoryMatrixTabProps) => {
  const navigate = useNavigate();

  const sessions = useMemo<MatrixSession[]>(() => {
    return appointments
      .slice()
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .map((app) => {
        const pattern = parsePattern(app.priority_pattern);
        const statuses = new Map<string, string>();
        const priorities = new Map<string, string>();
        Object.entries(pattern).forEach(([cat, items]) => {
          if (cat === "priorities") {
            Object.entries(items || {}).forEach(([k, v]) => {
              const match = k.match(/^([^|]+)\|(.+)$/);
              if (match && match[1] !== "stim") priorities.set(`${match[1]}::${match[2]}`, String(v));
            });
            return;
          }
          Object.entries(items || {}).forEach(([fullName, status]) => {
            statuses.set(`${cat}::${fullName}`, String(status));
          });
        });
        return { app, date: app.date, statuses, priorities };
      });
  }, [appointments]);

  const rows = useMemo<MatrixRow[]>(() => {
    const seen = new Set<string>();
    sessions.forEach((s) => s.statuses.forEach((_, k) => seen.add(k)));
    const order = new Map(CATEGORIES.map((c, i) => [c.key, i]));
    const all: MatrixRow[] = [];
    seen.forEach((key) => {
      const sep = key.indexOf("::");
      const catKey = key.slice(0, sep);
      const fullName = key.slice(sep + 2);
      const { baseName, side } = parseSideFromName(fullName);
      all.push({
        key,
        catKey,
        fullName,
        displayName: `${baseName}${side ? ` (${side})` : ""}`,
        side,
      });
    });
    return all
      .filter((r) => order.has(r.catKey))
      .sort((a, b) => {
        const catDiff = (order.get(a.catKey) ?? 99) - (order.get(b.catKey) ?? 99);
        if (catDiff !== 0) return catDiff;
        return a.displayName.localeCompare(b.displayName);
      });
  }, [sessions]);

  const totals = useMemo(() => {
    let marks = 0;
    let clears = 0;
    sessions.forEach((s) =>
      s.statuses.forEach((v) => {
        if (isInhibitedStatus(v)) marks++;
        else if (v === "Clear") clears++;
      })
    );
    return { sessions: sessions.length, findings: rows.length, marks, clears };
  }, [sessions, rows]);

  const sessionInhibitedCount = (s: MatrixSession) => {
    let n = 0;
    s.statuses.forEach((v) => {
      if (isInhibitedStatus(v)) n++;
    });
    return n;
  };

  const hasAnyNotes = sessions.some(
    (s) => s.app.notes || s.app.goal || s.app.session_north_star || s.app.next_session_note
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border/60 bg-card overflow-hidden">
        <div className="p-5 border-b border-border/50 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary-strong shrink-0">
            <LayoutGrid size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold text-foreground tracking-tight">Session history matrix</h2>
            <p className="text-[13px] text-muted-foreground mt-0.5">
              Every finding captured across {clientName}'s sessions — inhibited, cleared, or not yet recorded.
            </p>
          </div>
          <div className="grid grid-cols-4 gap-2 sm:flex sm:items-center sm:gap-x-4 sm:shrink-0">
            <div className="text-center sm:min-w-[56px]">
              <p className="text-[18px] font-semibold text-primary-strong tabular-nums leading-none">{totals.sessions}</p>
              <p className="mt-1 text-[11px] font-medium text-muted-foreground">Sessions</p>
            </div>
            <div className="hidden sm:block w-px h-8 bg-border" />
            <div className="text-center sm:min-w-[56px]">
              <p className="text-[18px] font-semibold text-foreground tabular-nums leading-none">{totals.findings}</p>
              <p className="mt-1 text-[11px] font-medium text-muted-foreground">Findings</p>
            </div>
            <div className="hidden sm:block w-px h-8 bg-border" />
            <div className="text-center sm:min-w-[56px]">
              <p className="text-[18px] font-semibold text-chart-destructive tabular-nums leading-none">{totals.marks}</p>
              <p className="mt-1 text-[11px] font-medium text-muted-foreground">Inhibited</p>
            </div>
            <div className="hidden sm:block w-px h-8 bg-border" />
            <div className="text-center sm:min-w-[56px]">
              <p className="text-[18px] font-semibold text-primary-strong tabular-nums leading-none">{totals.clears}</p>
              <p className="mt-1 text-[11px] font-medium text-muted-foreground">Cleared</p>
            </div>
          </div>
        </div>

        {sessions.length === 0 || rows.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="w-12 h-12 mx-auto rounded-xl bg-muted flex items-center justify-center text-muted-foreground mb-4">
              <LayoutGrid size={22} />
            </div>
            <p className="text-[13px] font-medium text-foreground">No findings recorded yet.</p>
            <p className="mt-1 text-[13px] text-muted-foreground max-w-sm mx-auto">
              Findings are captured during sessions in the pathway grid and assessments. They'll appear here as a
              history matrix once recorded.
            </p>
          </div>
        ) : (
          <>
            <Table className="min-w-[420px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="sticky left-0 z-20 min-w-[148px] bg-muted/60 backdrop-blur text-[11px] font-semibold normal-case tracking-normal text-muted-foreground sm:min-w-[220px]">
                    Finding
                  </TableHead>
                  {sessions.map((s) => (
                    <TableHead key={s.app.id} className="px-1 py-2 text-center align-bottom normal-case tracking-normal">
                      <button
                        type="button"
                        onClick={() => navigate(`/appointments/${s.app.id}`)}
                        className="inline-flex flex-col items-center gap-0.5 rounded-lg px-1 py-1 transition-colors hover:bg-muted cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
                        title={`${format(s.date, "EEEE, MMMM d, yyyy")} — open session`}
                      >
                        <span className="text-[11px] font-semibold leading-none text-foreground tabular-nums">
                          {format(s.date, "d MMM")}
                        </span>
                        <span className="text-[11px] font-medium leading-none text-muted-foreground tabular-nums">
                          {format(s.date, "yyyy")}
                        </span>
                      </button>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {CATEGORIES.map((cat) => {
                  const catRows = rows.filter((r) => r.catKey === cat.key);
                  if (catRows.length === 0) return null;
                  return (
                    <TableRow key={cat.key} className="bg-muted/30 hover:bg-muted/30">
                      <TableCell
                        colSpan={sessions.length + 1}
                        className="px-3 py-2 sm:px-4"
                      >
                        <div className="flex items-center gap-2">
                          <cat.Icon size={13} className="text-muted-foreground" />
                          <span className="text-[11px] font-semibold text-muted-foreground">
                            {cat.label}
                          </span>
                          <span className={cn("h-1.5 w-1.5 rounded-full", cat.dot)} />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {rows.map((row) => {
                  const cat = CATEGORIES.find((c) => c.key === row.catKey);
                  return (
                    <TableRow key={row.key}>
                      <TableCell className="sticky left-0 z-10 bg-card px-3 py-1.5 sm:px-4">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", cat?.dot)} />
                          <span className="break-words text-[13px] font-medium leading-snug text-foreground sm:whitespace-nowrap">
                            {row.displayName}
                          </span>
                        </div>
                      </TableCell>
                      {sessions.map((s) => (
                        <TableCell key={s.app.id} className="px-1 py-1.5 text-center">
                          <StatusCell
                            status={s.statuses.get(row.key)}
                            priority={!!s.priorities.get(row.key)}
                          />
                        </TableCell>
                      ))}
                    </TableRow>
                  );
                })}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell className="sticky left-0 z-10 bg-muted/60 px-3 py-2 text-[11px] font-semibold text-muted-foreground sm:px-4">
                    Inhibited
                  </TableCell>
                  {sessions.map((s) => (
                    <TableCell key={s.app.id} className="px-1 py-2 text-center text-[13px] font-semibold tabular-nums text-chart-destructive">
                      {sessionInhibitedCount(s)}
                    </TableCell>
                  ))}
                </TableRow>
              </TableFooter>
            </Table>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/50 bg-muted/30 px-5 py-2.5 text-[11px] font-medium text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-chart-destructive/40 bg-chart-destructive/15 text-[11px] font-semibold text-chart-destructive">I</span>
                Inhibited / active
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-primary/40 bg-primary/15 text-[11px] font-semibold text-primary-strong">C</span>
                Cleared
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Star size={12} className="text-primary fill-primary" /> Priority
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="text-muted-foreground">—</span> Not recorded
              </span>
            </div>
          </>
        )}
      </div>

      <div className="rounded-xl border border-border/60 bg-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border/50 flex items-center gap-2.5">
          <FileText size={16} className="text-primary" />
          <h3 className="text-[15px] font-semibold text-foreground tracking-tight">Session notes</h3>
          <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
            {sessions.length} {sessions.length === 1 ? "session" : "sessions"}
          </span>
        </div>
        {!hasAnyNotes ? (
          <div className="px-5 py-10 text-center">
            <p className="text-[13px] font-medium text-muted-foreground">No session notes recorded for {clientName} yet.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-36 min-w-[120px] font-semibold normal-case tracking-normal text-muted-foreground">Date</TableHead>
                <TableHead className="font-semibold normal-case tracking-normal text-muted-foreground">Notes</TableHead>
                <TableHead className="font-semibold normal-case tracking-normal text-muted-foreground">Goal</TableHead>
                <TableHead className="font-semibold normal-case tracking-normal text-muted-foreground">North star</TableHead>
                <TableHead className="w-72 min-w-[240px] font-semibold normal-case tracking-normal text-muted-foreground">Next session note</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions
                .slice()
                .reverse()
                .map((s) => (
                  <TableRow key={s.app.id}>
                    <td className="px-4 py-2 align-top">
                      <div className="flex flex-col items-start gap-1">
                        <button
                          type="button"
                          onClick={() => navigate(`/appointments/${s.app.id}`)}
                          className="text-[13px] font-semibold text-primary hover:underline cursor-pointer tabular-nums"
                        >
                          {format(s.date, "MMM d, yyyy")}
                        </button>
                        {s.app.bolt_score != null && (
                          <Badge variant="outline" className="border-primary/30 text-primary-strong font-medium text-[11px] px-1.5 py-0 rounded-full tabular-nums">
                            BOLT {s.app.bolt_score}
                          </Badge>
                        )}
                      </div>
                    </td>
                    <NoteCell value={s.app.notes} />
                    <NoteCell value={s.app.goal} />
                    <NoteCell value={s.app.session_north_star} />
                    <NoteCell value={s.app.next_session_note} />
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
};

export default ClientHistoryMatrixTab;
