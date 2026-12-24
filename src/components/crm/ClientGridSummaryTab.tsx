import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Calendar, ChevronDown, LayoutGrid, Printer } from "lucide-react";
import { cn } from "@/lib/utils";
import { Appointment } from "@/types/crm";
import PathwayReflexStimGridSummary from "@/components/crm/PathwayReflexStimGridSummary";
import type { ClientGridData } from "@/hooks/useClientGridData";

interface ClientGridSummaryTabProps {
  clientName: string;
  appointments: Appointment[];
  gridFor: Record<string, ClientGridData>;
}

export const ClientGridSummaryTab = ({ clientName, appointments, gridFor }: ClientGridSummaryTabProps) => {
  const navigate = useNavigate();
  const [expandedGrid, setExpandedGrid] = useState<string | null>(null);

  const gridApps = appointments.filter(a => (gridFor[a.id]?.activeCount || 0) > 0);
  const emptyApps = appointments.filter(a => !((gridFor[a.id]?.activeCount || 0) > 0));
  const totalMarks = gridApps.reduce((acc, a) => acc + (gridFor[a.id]?.activeCount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border/60 bg-card overflow-hidden">
        <div className="p-5 border-b border-border/50 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary-strong shrink-0">
            <LayoutGrid size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold text-foreground tracking-tight">Pathway / reflex / stim grid</h2>
            <p className="text-[13px] text-muted-foreground mt-0.5">
              Every marked reflex, stim, nerve inhibition, and intrinsic muscle tone captured across {clientName}'s sessions.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-4 sm:shrink-0">
            <div className="text-center sm:min-w-[72px]">
              <p className="text-[18px] font-semibold text-primary-strong tabular-nums leading-none">{gridApps.length}</p>
              <p className="mt-1 text-[11px] font-medium text-muted-foreground">Marked sessions</p>
            </div>
            <div className="hidden sm:block w-px h-8 bg-border" />
            <div className="text-center sm:min-w-[72px]">
              <p className="text-[18px] font-semibold text-foreground tabular-nums leading-none">{totalMarks}</p>
              <p className="mt-1 text-[11px] font-medium text-muted-foreground">Total marks</p>
            </div>
          </div>
        </div>

        {gridApps.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="w-12 h-12 mx-auto rounded-xl bg-muted flex items-center justify-center text-muted-foreground mb-4">
              <LayoutGrid size={22} />
            </div>
            <p className="text-[13px] font-medium text-foreground">No grid marks yet.</p>
            <p className="mt-1 text-[13px] text-muted-foreground max-w-sm mx-auto">
              Marks are captured during sessions in the pathway grid — inhibited reflexes, tested stims, nerve-level inhibition, and intrinsic muscle tone. They'll appear here as a timeline.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {gridApps.map(app => {
              const g = gridFor[app.id];
              const isOpen = expandedGrid === app.id;
              return (
                <div key={app.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setExpandedGrid(isOpen ? null : app.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setExpandedGrid(isOpen ? null : app.id);
                      }
                    }}
                    className="w-full flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-muted/40 transition-colors text-left cursor-pointer outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                        <Calendar size={15} className="text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-foreground break-words">{app.name || format(app.date, "EEEE, MMMM d, yyyy")}</p>
                        <p className="text-[11px] text-muted-foreground font-medium tabular-nums">
                          {format(app.date, "MMMM d, yyyy")} · {app.status}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="hidden lg:flex items-center gap-3">
                        {g.tracks.map(t => (
                          <span key={t.title} className="flex items-center gap-1.5" title={t.title}>
                            <span className={cn("h-2.5 w-2.5 rounded-full", t.color)} />
                            <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">{t.count}</span>
                          </span>
                        ))}
                        {g.tracks.length > 0 && g.nuclei.length > 0 && <span className="h-4 w-px bg-border" />}
                        {g.nuclei.map(n => (
                          <span key={n.label} className="flex items-center gap-1.5" title={`${n.label} nuclei`}>
                            <span className={cn("h-2.5 w-2.5 rounded-full", n.color)} />
                            <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">{n.count}</span>
                          </span>
                        ))}
                        {g.muscleCount > 0 && (
                          <>
                            {(g.tracks.length > 0 || g.nuclei.length > 0) && <span className="h-4 w-px bg-border" />}
                            <span className="flex items-center gap-1.5" title="Intrinsic muscles with tone findings">
                              <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                              <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">{g.muscleCount}</span>
                            </span>
                          </>
                        )}
                      </div>

                      <div className="text-right">
                        <p className="text-[15px] font-semibold text-primary-strong tabular-nums leading-none">{g.activeCount}</p>
                        <p className="text-[11px] font-medium text-muted-foreground">marked</p>
                      </div>

                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 px-2.5 rounded-lg text-[12px] font-medium border-border"
                          onClick={(e) => { e.stopPropagation(); navigate(`/appointments/${app.id}/grid-sheet`); }}
                          title="Printable grid sheet for this session"
                        >
                          <Printer size={12} className="mr-1" /> Sheet
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2.5 rounded-lg text-[12px] font-medium"
                          onClick={(e) => { e.stopPropagation(); navigate(`/appointments/${app.id}`); }}
                          title="Open this session"
                        >
                          Session
                        </Button>
                        <ChevronDown size={16} className={cn("text-muted-foreground transition-transform", isOpen && "rotate-180")} />
                      </div>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="px-5 pb-4 pt-1 border-t border-border/50">
                      <PathwayReflexStimGridSummary checked={g.checked} muscleState={g.muscleState} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {emptyApps.length > 0 && (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4">
          <p className="text-[11px] font-medium text-muted-foreground mb-2">
            Sessions without grid marks ({emptyApps.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {emptyApps.map(app => (
              <button
                key={app.id}
                type="button"
                onClick={() => navigate(`/appointments/${app.id}`)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-card text-[11px] font-medium text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors cursor-pointer tabular-nums"
                title="Open this session"
              >
                {format(app.date, "MMM d, yyyy")}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ClientGridSummaryTab;
