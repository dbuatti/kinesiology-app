
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Zap,
  Activity,
  ShieldAlert,
  RotateCcw,
  Sparkles,
  ArrowLeft,
  Calendar,
  Quote,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { isBeliefState, loopPrompt, type BeliefSessionState } from "@/lib/belief-shifting";

interface LimitingBeliefsReportProps {
  session: any;
  onBack: () => void;
}

const BeliefV2Report = ({ session, state, onBack }: { session: any; state: BeliefSessionState; onBack: () => void }) => {
  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={onBack} className="rounded-xl text-muted-foreground">
          <ArrowLeft size={18} className="mr-2" /> Back to History
        </Button>
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <Calendar size={14} />
          {new Date(session.created_at).toLocaleDateString(undefined, {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <ShieldAlert size={24} />
        </div>
        <div>
          <h2 className="text-3xl font-serif font-bold text-foreground">Belief Shifting Report</h2>
          <p className="text-muted-foreground font-medium">Shifting "{session.limiting_belief || state.belief}"</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-1">
          <Card className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-none">
            <CardHeader className="border-b border-border/50 bg-muted/40">
              <CardTitle className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                The setup
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 p-5 text-[13px]">
              <div>
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground/70">Problem</p>
                <p className="mt-1 font-medium text-foreground">{state.problem || session.problem || "—"}</p>
              </div>
              <div className="border-t border-border/50 pt-3">
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground/70">Limiting belief</p>
                <p className="mt-1 font-medium italic text-foreground">"{state.belief || session.limiting_belief}"</p>
              </div>
              <div className="border-t border-border/50 pt-3">
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground/70">New belief</p>
                <p className="mt-1 font-medium italic text-foreground">
                  {state.positiveBelief ? `"${state.positiveBelief}"` : "Not named"}
                </p>
              </div>
              <div className="border-t border-border/50 pt-3 space-y-1.5">
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground/70">Checks</p>
                <p className="text-muted-foreground">
                  Part still believes: <span className="font-medium text-foreground">{state.checks.part ?? "—"}</span>
                </p>
                <p className="text-muted-foreground">
                  Future: <span className="font-medium text-foreground">{state.checks.future ?? "—"}</span>
                </p>
                <p className="text-muted-foreground">
                  Scenario: <span className="font-medium text-foreground">{state.checks.scenario ?? "—"}</span>
                  {state.checks.scenarioWhat ? ` (${state.checks.scenarioWhat})` : ""}
                </p>
                <p className="text-muted-foreground">
                  Problem back in future: <span className="font-medium text-foreground">{state.checks.futureProblem ?? "—"}</span>
                </p>
                <p className="text-muted-foreground">
                  Original problem still there: <span className="font-medium text-foreground">{state.checks.problemStill ?? "—"}</span>
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5 lg:col-span-2">
          <section className="space-y-3">
            <h3 className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
              <RotateCcw size={16} className="text-primary" /> Loop rounds
            </h3>
            {(state.rounds || []).length === 0 && (state.doorwayRounds || []).length === 0 && (
              <p className="text-[13px] text-muted-foreground">No loop rounds recorded.</p>
            )}
            {(state.doorwayRounds || []).map((round, idx) => (
              <div key={`doorway-${idx}`} className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Identity doorway · round {idx + 1}
                  </span>
                  <span className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-medium",
                    round.still === "yes" ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary-strong",
                  )}>
                    Still believes: {round.still === "yes" ? "Yes" : round.still === "no" ? "No" : "—"}
                  </span>
                </div>
                {([
                  ["negNotice1", `Being ${state.identityCheckAnswer || "the identity"}:`],
                  ["negNotice2", "Then:"],
                  ["posIdentity", "Positive identity:"],
                  ["posNotice1", "Being that identity:"],
                  ["posNotice2", "Then:"],
                ] as const).map(([key, label]) => {
                  const answer = round[key];
                  if (!answer?.trim()) return null;
                  return (
                    <div key={key}>
                      <p className="text-[11px] text-muted-foreground">{label}</p>
                      <p className="mt-0.5 text-[13px] font-medium text-foreground">"{answer.trim()}"</p>
                    </div>
                  );
                })}
              </div>
            ))}
            {(state.rounds || []).map((round, idx) => (
              <div key={idx} className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Round {idx + 1}
                    {round.context ? ` · ${round.context === "future" ? "future" : `scenario: ${round.scenario || "named"}`}` : ""}
                  </span>
                  <span className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-medium",
                    round.responses.still === "yes" ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary-strong",
                  )}>
                    Still believes: {round.responses.still === "yes" ? "Yes" : round.responses.still === "no" ? "No" : "—"}
                  </span>
                </div>
                {(["q1", "q2", "q3", "q4", "q5"] as const).map((key, qi) => {
                  const answer = round.responses[key];
                  if (!answer?.trim()) return null;
                  return (
                    <div key={key}>
                      <p className="text-[11px] text-muted-foreground">
                        {qi + 1}. {loopPrompt(qi, state.belief || session.limiting_belief || "", round.responses)}
                      </p>
                      <p className="mt-0.5 text-[13px] font-medium text-foreground">"{answer.trim()}"</p>
                    </div>
                  );
                })}
              </div>
            ))}
          </section>

          <section className="space-y-3">
            <h3 className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
              <Sparkles size={16} className="text-primary" /> Integration
            </h3>
            <div className="grid gap-4 md:grid-cols-2">
              <Card className="rounded-2xl border border-border/60 bg-muted/30 shadow-none">
                <CardHeader className="pb-1">
                  <CardTitle className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Awareness
                  </CardTitle>
                </CardHeader>
                <CardContent className="whitespace-pre-line text-[13px] leading-relaxed text-foreground">
                  {[state.integration?.moreConsciousOf, state.integration?.newNarrative].filter(Boolean).join("\n\n") || "—"}
                </CardContent>
              </Card>
              <Card className="rounded-2xl border border-border/60 bg-primary/[0.05] shadow-none">
                <CardHeader className="pb-1">
                  <CardTitle className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Dated action
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-[13px] leading-relaxed text-foreground">
                  {[state.integration?.action, state.integration?.actionDate].filter(Boolean).join(" — ") || "—"}
                </CardContent>
              </Card>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

const LimitingBeliefsReport = ({ session, onBack }: LimitingBeliefsReportProps) => {
  if (isBeliefState(session.dissolve_log)) {
    return <BeliefV2Report session={session} state={session.dissolve_log} onBack={onBack} />;
  }
  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={onBack} className="rounded-xl text-muted-foreground">
          <ArrowLeft size={18} className="mr-2" /> Back to History
        </Button>
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <Calendar size={14} />
          {new Date(session.created_at).toLocaleDateString(undefined, { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
          })}
        </div>
      </div>

      {/* Header Section */}
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-rose-600 text-primary-foreground flex items-center justify-center shadow-lg">
            <ShieldAlert size={24} />
          </div>
          <div>
            <h2 className="text-3xl font-serif font-bold text-foreground">Limiting Beliefs Report</h2>
            <p className="text-muted-foreground font-medium">Dissolving "{session.limiting_belief}"</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: The Setup */}
        <div className="lg:col-span-1 space-y-6">
          <Card className="border border-border shadow-md rounded-2xl bg-card overflow-hidden">
            <CardHeader className="bg-muted/50 border-b border-border/50">
              <CardTitle className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-2">
                <Zap size={16} className="text-amber-500" /> The Challenge
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Original Problem</p>
                <p className="text-sm font-bold text-foreground leading-relaxed">
                  {session.problem}
                </p>
              </div>
              
              <div className="space-y-1 pt-4 border-t border-border/30">
                <p className="text-[10px] font-semibold text-indigo-400 uppercase tracking-[0.14em] flex items-center gap-1">
                  <Activity size={10} /> Felt Sense
                </p>
                <p className="text-sm font-bold text-foreground/80">{session.felt_sense || 'Not specified'}</p>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card className="border-none shadow-lg rounded-2xl bg-rose-900 text-primary-foreground overflow-hidden">
              <CardContent className="p-8 text-center space-y-4">
                <p className="text-[10px] font-semibold text-rose-300 uppercase tracking-[0.14em]">Limiting Belief</p>
                <h3 className="text-2xl font-serif font-bold italic">"I am {session.limiting_belief}"</h3>
              </CardContent>
            </Card>

            <Card className="border-none shadow-lg rounded-2xl bg-primary text-primary-foreground overflow-hidden">
              <CardContent className="p-8 text-center space-y-4">
                <p className="text-[10px] font-semibold text-primary uppercase tracking-[0.14em]">Positive Belief</p>
                <h3 className="text-2xl font-serif font-bold italic">"I am {session.positive_belief}"</h3>
              </CardContent>
            </Card>
          </div>

          <Card className="border border-border shadow-md rounded-2xl bg-card overflow-hidden">
            <CardHeader className="bg-muted/50 border-b border-border/50">
              <CardTitle className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-2">
                <CheckCircle2 size={16} className="text-indigo-500" /> Verification
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Belief Shifted?</span>
                {session.check_belief_result === false ? (
                  <Badge className="bg-primary/15 text-primary-strong border-none">Yes</Badge>
                ) : (
                  <Badge className="bg-rose-100 text-rose-700 border-none">No</Badge>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Problem Resolved?</span>
                {session.check_problem_result === false ? (
                  <Badge className="bg-primary/15 text-primary-strong border-none">Yes</Badge>
                ) : (
                  <Badge className="bg-rose-100 text-rose-700 border-none">No</Badge>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: The Process & Integration */}
        <div className="lg:col-span-2 space-y-8">
          {/* The Dissolving Loop */}
          <section className="space-y-4">
            <h3 className="text-xl font-semibold text-foreground px-2 flex items-center gap-3">
              <RotateCcw size={20} className="text-indigo-600" /> The Dissolving Loop
            </h3>
            <div className="space-y-6">
              {session.dissolve_log?.map((log: any, index: number) => (
                <div key={index} className="space-y-3 p-6 bg-card rounded-2xl border border-border/50 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <Badge className={cn(
                      "font-semibold uppercase tracking-[0.14em]",
                      log.type === 'A' ? "bg-rose-100 text-rose-700" : "bg-primary/15 text-primary-strong"
                    )}>
                      Part {log.type}: {log.type === 'A' ? "Limiting" : "Positive"}
                    </Badge>
                    <span className="text-xs font-medium text-muted-foreground/60">Cycle {Math.floor(index / 2) + 1}</span>
                  </div>
                  
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-1">Identity</p>
                      <p className="text-sm font-bold text-foreground italic">"{log.identity}"</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">First Notice</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{log.notice1}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">Second Notice</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{log.notice2}</p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Final Integration */}
          <section className="space-y-4">
            <h3 className="text-xl font-semibold text-foreground px-2 flex items-center gap-3">
              <Sparkles size={20} className="text-primary-strong" /> Integration & Shift
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="border-none shadow-md rounded-2xl bg-primary/10 border-2 border-primary/25">
                <CardHeader className="pb-2">
                  <CardTitle className="text-[10px] font-semibold text-primary-strong uppercase tracking-[0.14em]">New Awareness</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm font-bold text-primary-strong leading-relaxed">
                    {session.integration_awareness || 'No awareness recorded.'}
                  </p>
                </CardContent>
              </Card>

              <Card className="border-none shadow-md rounded-2xl bg-indigo-50 border-2 border-indigo-100">
                <CardHeader className="pb-2">
                  <CardTitle className="text-[10px] font-semibold text-indigo-600 uppercase tracking-[0.14em]">Integration Action</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm font-bold text-indigo-900 leading-relaxed">
                    {session.integration_action || 'No action recorded.'}
                  </p>
                </CardContent>
              </Card>
            </div>
          </section>

          <div className="p-6 bg-[hsl(238_26%_10%)] text-white ring-1 ring-white/[0.06] rounded-2xl flex items-start gap-6 shadow-xl">
            <div className="w-12 h-12 rounded-2xl bg-rose-600 flex items-center justify-center shrink-0 shadow-lg">
              <Quote size={24} className="text-rose-300" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-rose-400 uppercase tracking-[0.14em]">Clinical Reflection</h4>
              <p className="text-muted-foreground/60 text-sm font-medium leading-relaxed italic">
                "The shift occurs when the client can distinguish between the 'me' (the observer) and the 'not-me' (the identity). By alternating between the limiting and positive identities, we create the flexibility needed for this realization."
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LimitingBeliefsReport;