
import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  TrendingUp,
  Activity,
  FlaskConical,
  Brain,
  AlertCircle,
  CheckCircle2,
  History,
  Zap,
  Info,
  ArrowUpRight,
  ArrowDownRight,
  LineChart,
  Workflow,
} from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, ResponsiveContainer } from 'recharts';
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import BreathingRecoveryProtocol from "./BreathingRecoveryProtocol";
import { Appointment, Client } from "@/types/crm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import QuickAssessmentModal from "./QuickAssessmentModal";
import NeurologicalHistoryTracker from "./NeurologicalHistoryTracker";
import BrainstemToneMap from "./BrainstemToneMap";
import { processNeurologicalHistory } from "@/utils/neurological-history";
import { calculateBrainstemTone } from "@/utils/brainstem-logic";
import {
  cranialLogsToHistoryAppointments,
  type CranialChallengeStateRow,
} from "@/lib/cranial-corrections";
import type { CranialDailyLogRow } from "@/lib/cranial-challenge";

interface ClientProgressTabProps {
  client: Client;
  appointments: Appointment[];
  cranialLogs?: CranialDailyLogRow[];
  cranialStates?: Record<string, CranialChallengeStateRow>;
  onRefresh?: () => void;
}

const ClientProgressTab = ({
  client,
  appointments,
  cranialLogs = [],
  cranialStates = {},
  onRefresh,
}: ClientProgressTabProps) => {
  const [assessmentModal, setAssessmentModal] = useState<{ open: boolean; type: 'bolt' | 'coherence' } | null>(null);

  // Daily 21-day challenge logs live in their own table; merge them into the
  // same timeline as appointments so self-practice findings show in progress.
  const historyAppointments = useMemo(
    () => [
      ...appointments,
      ...cranialLogsToHistoryAppointments(cranialLogs, cranialStates),
    ],
    [appointments, cranialLogs, cranialStates],
  );

  const boltData = useMemo(() => {
    return [...appointments]
      .filter(app => app.bolt_score !== null && app.bolt_score !== undefined)
      .reverse()
      .map(app => ({
        date: format(new Date(app.date), "MMM d"),
        score: app.bolt_score,
        fullDate: format(new Date(app.date), "MMMM d, yyyy")
      }));
  }, [appointments]);

  const threatTrendData = useMemo(() => {
    return [...historyAppointments]
      .filter(app => app.priority_pattern)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .map(app => {
        const nuclei = calculateBrainstemTone(app.priority_pattern || null);
        const totalThreat = nuclei.reduce((sum, n) => sum + n.threatLevel, 0);
        return {
          date: format(new Date(app.date), "MMM d"),
          threat: totalThreat,
          fullDate: format(new Date(app.date), "MMMM d, yyyy")
        };
      });
  }, [historyAppointments]);

  const resolutionRate = useMemo(() => {
    const history = processNeurologicalHistory(historyAppointments);
    if (history.length === 0) return 0;
    const resolved = history.filter(h => h.isResolved).length;
    return Math.round((resolved / history.length) * 100);
  }, [historyAppointments]);

  const latestApp = useMemo(() => {
    return [...historyAppointments].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
  }, [historyAppointments]);

  const latestBolt = boltData[boltData.length - 1]?.score || null;
  const previousBolt = boltData[boltData.length - 2]?.score || null;

  const getTrend = (current: number | null, previous: number | null) => {
    if (current === null || previous === null || current === previous) return null;
    return current > previous ? "up" : "down";
  };

  const boltTrend = getTrend(latestBolt, previousBolt);

  const openAssessment = (type: 'bolt' | 'coherence') => {
    setAssessmentModal({ open: true, type });
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Quick Assessment Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/60 bg-card p-3 sm:p-4">
        <div className="flex items-center gap-2 border-r border-border pr-3">
          <Zap size={16} className="text-primary" />
          <span className="text-[13px] font-medium text-muted-foreground">Quick assessment</span>
        </div>
        <Button
          onClick={() => openAssessment('bolt')}
          variant="outline"
          className="h-9 rounded-lg border-primary/30 bg-primary/5 text-[13px] font-medium text-primary-strong hover:bg-primary/10"
        >
          <FlaskConical size={14} className="mr-1.5" /> Log BOLT
        </Button>
        <Button
          onClick={() => openAssessment('coherence')}
          variant="outline"
          className="h-9 rounded-lg border-destructive/30 bg-destructive/5 text-[13px] font-medium text-destructive-strong hover:bg-destructive/10"
        >
          <Activity size={14} className="mr-1.5" /> Log coherence
        </Button>
      </div>

      {/* Brainstem Tone Snapshot */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary-strong">
              <Brain size={18} />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-foreground">Current tone snapshot</h2>
              <p className="text-[12px] text-muted-foreground">Based on findings from the latest session</p>
            </div>
          </div>
          {latestApp && (
            <Badge variant="outline" className="border-border text-[11px] font-medium tabular-nums">
              Last session: {format(new Date(latestApp.date), "MMM d, yyyy")}
            </Badge>
          )}
        </div>
        <BrainstemToneMap priorityPattern={latestApp?.priority_pattern || null} />
      </div>

      {/* Neurological History Tracker */}
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary-strong">
            <Workflow size={18} />
          </div>
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-foreground">Neurological evolution</h2>
            <p className="text-[12px] text-muted-foreground">Tracking reflex and nerve resolution across all sessions</p>
          </div>
        </div>
        <NeurologicalHistoryTracker appointments={historyAppointments} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Clinical Status Card */}
        <Card className="rounded-xl border border-border/60 bg-card lg:col-span-1">
          <CardHeader className="border-b border-border/60 px-4 py-3">
            <CardTitle className="flex items-center gap-2 text-[13px] font-semibold tracking-tight">
              <Activity size={16} className="text-primary" /> Clinical status
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-4">
            <div className="divide-y divide-border/60">
              <div className="pb-3">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-medium text-muted-foreground">Latest BOLT score</p>
                  {boltTrend === "up" && (
                    <Badge className="border border-primary/30 bg-primary/10 text-[11px] font-medium text-primary-strong">
                      <ArrowUpRight size={11} className="mr-1" /> Improving
                    </Badge>
                  )}
                  {boltTrend === "down" && (
                    <Badge className="border border-destructive/30 bg-destructive/10 text-[11px] font-medium text-destructive-strong">
                      <ArrowDownRight size={11} className="mr-1" /> Declining
                    </Badge>
                  )}
                </div>
                <div className="flex items-baseline gap-2">
                  <p className={cn(
                    "text-[18px] font-semibold tabular-nums",
                    latestBolt === null ? "text-muted-foreground" : (latestBolt >= 25 ? "text-primary-strong" : "text-destructive")
                  )}>
                    {latestBolt !== null ? `${latestBolt}s` : "—"}
                  </p>
                  <span className="text-[12px] text-muted-foreground">/ 40s target</span>
                </div>
              </div>

              <div className="pt-3">
                <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">Neurological resolution</p>
                <div className="flex items-baseline gap-2">
                  <p className="text-[18px] font-semibold tabular-nums text-primary-strong">{resolutionRate}%</p>
                  <span className="text-[12px] text-muted-foreground">Cleared</span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-[11px] font-medium text-muted-foreground">Clinical alerts</h4>
              {latestBolt !== null && latestBolt < 25 ? (
                <div className="flex gap-2.5 rounded-lg border border-destructive/20 bg-destructive/[0.06] p-3">
                  <AlertCircle className="shrink-0 text-destructive" size={16} />
                  <p className="text-[12px] font-medium leading-relaxed text-destructive-strong">
                    BOLT score below functional threshold. Breathing Recovery exercise is imperative.
                  </p>
                </div>
              ) : latestBolt !== null ? (
                <div className="flex gap-2.5 rounded-lg border border-primary/20 bg-primary/[0.06] p-3">
                  <CheckCircle2 className="shrink-0 text-primary-strong" size={16} />
                  <p className="text-[12px] font-medium leading-relaxed text-primary-strong">
                    BOLT score is functional. Continue monitoring for optimal (40s) goal.
                  </p>
                </div>
              ) : (
                <div className="flex gap-2.5 rounded-lg bg-muted p-3">
                  <Info className="shrink-0 text-muted-foreground" size={16} />
                  <p className="text-[12px] font-medium leading-relaxed text-muted-foreground">
                    No BOLT score recorded yet. Perform assessment in next session.
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Trends Chart */}
        <Card className="rounded-xl border border-border/60 bg-card lg:col-span-2">
          <CardHeader className="border-b border-border/60 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-[13px] font-semibold tracking-tight">
                  <TrendingUp size={16} className="text-primary" /> Clinical trends
                </CardTitle>
                <CardDescription className="text-[12px]">Long-term BOLT and brainstem threat progress</CardDescription>
              </div>
              <LineChart size={20} className="shrink-0 text-muted-foreground/40" />
            </div>
          </CardHeader>
          <CardContent className="space-y-5 p-4">
            {boltData.length > 1 ? (
              <div className="space-y-6">
                <div className="h-[200px] w-full">
                  <p className="mb-3 text-[12px] font-medium text-muted-foreground">BOLT score trend</p>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={boltData}>
                      <defs>
                        <linearGradient id="colorBoltProgress" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--chart-primary))" stopOpacity={0.1}/>
                          <stop offset="95%" stopColor="hsl(var(--chart-primary))" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                      <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fontSize: 11, fill: 'hsl(var(--muted-foreground))'}} />
                      <YAxis axisLine={false} tickLine={false} tick={{fontSize: 11, fill: 'hsl(var(--muted-foreground))'}} />
                      <ChartTooltip
                        contentStyle={{borderRadius: '12px', border: '1px solid hsl(var(--border))', backgroundColor: 'hsl(var(--card))', boxShadow: '0 12px 32px -10px rgb(0 0 0 / 0.18)'}}
                        labelStyle={{fontWeight: 600, color: 'hsl(var(--foreground))'}}
                      />
                      <Area
                        type="monotone"
                        dataKey="score"
                        name="BOLT score"
                        stroke="hsl(var(--chart-primary))"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#colorBoltProgress)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                {threatTrendData.length > 1 && (
                  <div className="h-[200px] w-full">
                    <p className="mb-3 text-[12px] font-medium text-muted-foreground">Brainstem threat trend (lower is better)</p>
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={threatTrendData}>
                        <defs>
                          <linearGradient id="colorThreat" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="hsl(var(--chart-destructive))" stopOpacity={0.1}/>
                            <stop offset="95%" stopColor="hsl(var(--chart-destructive))" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fontSize: 11, fill: 'hsl(var(--muted-foreground))'}} />
                        <YAxis axisLine={false} tickLine={false} tick={{fontSize: 11, fill: 'hsl(var(--muted-foreground))'}} />
                        <ChartTooltip
                          contentStyle={{borderRadius: '12px', border: '1px solid hsl(var(--border))', backgroundColor: 'hsl(var(--card))', boxShadow: '0 12px 32px -10px rgb(0 0 0 / 0.18)'}}
                          labelStyle={{fontWeight: 600, color: 'hsl(var(--foreground))'}}
                        />
                        <Area
                          type="monotone"
                          dataKey="threat"
                          name="Total threat"
                          stroke="hsl(var(--chart-destructive))"
                          strokeWidth={2.5}
                          fillOpacity={1}
                          fill="url(#colorThreat)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 px-4 text-center">
                <History size={28} className="mb-3 text-muted-foreground/40" />
                <p className="text-[13px] font-medium text-muted-foreground">Insufficient data for trends</p>
                <p className="mt-1 max-w-[240px] text-[12px] text-muted-foreground">Record BOLT scores in at least 2 sessions to see progress visualisation.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <BreathingRecoveryProtocol currentScore={latestBolt} />
        </div>

        <div className="space-y-6">
          <Card className="rounded-xl border border-border/60 bg-card">
            <CardHeader className="px-4 py-3">
              <CardTitle className="flex items-center gap-2 text-[13px] font-semibold tracking-tight">
                <Zap size={16} className="text-primary" /> Case strategy
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 px-4 pb-4 pt-0">
              <div className="space-y-1">
                <p className="text-[11px] font-medium text-muted-foreground">Primary focus</p>
                <p className="text-[13px] leading-relaxed text-foreground">
                  {latestBolt !== null && latestBolt < 25
                    ? "Prioritise CO2 tolerance and respiratory mechanics. Shift from SNS to receptive state."
                    : "Refine autonomic synchronisation and multi-planar mobility patterns."}
                </p>
              </div>
              <div className="space-y-1 border-t border-border/60 pt-4">
                <p className="text-[11px] font-medium text-muted-foreground">Shared responsibility</p>
                <p className="text-[13px] italic leading-relaxed text-muted-foreground">
                  "There needs to be a balance of shared responsibility, but ultimately the client must drive their own healing process."
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-xl border border-border/60 bg-card">
            <CardHeader className="px-4 py-3">
              <CardTitle className="flex items-center gap-2 text-[13px] font-semibold tracking-tight">
                <Brain size={16} className="text-primary" /> Neuro integration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 px-4 pb-4 pt-0">
              <p className="text-[12px] leading-relaxed text-muted-foreground">
                If breathing exercises are stressful, use the <strong className="font-medium text-foreground">Nociceptive Threat Assessment</strong> to clear the response.
              </p>
              <div className="divide-y divide-border/60">
                <div className="flex items-center justify-between py-2">
                  <span className="text-[12px] font-medium text-muted-foreground">Fakuda test</span>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[11px] font-medium",
                      appointments.some(a => a.fakuda_notes)
                        ? "border-primary/30 bg-primary/10 text-primary-strong"
                        : "border-border text-muted-foreground"
                    )}
                  >
                    {appointments.some(a => a.fakuda_notes) ? "Assessed" : "Pending"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[12px] font-medium text-muted-foreground">Rhombergs</span>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[11px] font-medium",
                      appointments.some(a => a.sharpened_rhombergs_notes)
                        ? "border-primary/30 bg-primary/10 text-primary-strong"
                        : "border-border text-muted-foreground"
                    )}
                  >
                    {appointments.some(a => a.sharpened_rhombergs_notes) ? "Assessed" : "Pending"}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {assessmentModal && (
        <QuickAssessmentModal
          open={assessmentModal.open}
          onOpenChange={(open) => !open && setAssessmentModal(null)}
          clientId={client.id}
          clientName={client.name}
          type={assessmentModal.type}
          onComplete={() => onRefresh?.()}
        />
      )}
    </div>
  );
};

export default ClientProgressTab;
