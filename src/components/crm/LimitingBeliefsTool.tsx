import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  Info,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/components/AuthProvider';
import { showError, showSuccess } from '@/utils/toast';
import { cn } from '@/lib/utils';
import {
  CHECK_QUESTIONS,
  COACH_GUIDE,
  COMMON_PROMPTS,
  DETECTIVE_SEQUENCE,
  IDENTITY_CHECK_QUESTION,
  LOOP_STEPS,
  PERMISSION_QUESTION,
  PRE_STEP_SCRIPT,
  PRE_STEP_STEPS,
  STAGE_ORDER,
  STAGE_TIPS,
  createBeliefState,
  emptyChecks,
  isBeliefState,
  loopPrompt,
  newRound,
  stageIndex,
  toBeliefRow,
  type BeliefSessionState,
  type BeliefStage,
  type LoopResponses,
} from '@/lib/belief-shifting';

interface LimitingBeliefsToolProps {
  singlePage?: boolean;
  clientId?: string;
  appointmentId?: string;
  clientName?: string | null;
}

const EYEBROW = 'text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70';
const CARD = 'rounded-2xl border border-border/60 bg-card p-5 sm:p-6';
const ANSWER_FIELD = 'rounded-lg border-border/70 bg-background text-[13px] leading-relaxed resize-none';

const STAGE_LABELS: Record<BeliefStage, string> = {
  settle: 'Settle',
  entry: 'Find the belief',
  identity: 'Identity check',
  permission: 'Permission',
  loop: 'Belief loop',
  checks: 'Checks',
  integration: 'Integrate',
  complete: 'Complete',
};

const RAIL_STAGES: BeliefStage[] = ['settle', 'entry', 'identity', 'permission', 'loop', 'checks', 'integration'];

const LimitingBeliefsTool = ({ clientId, appointmentId, clientName }: LimitingBeliefsToolProps) => {
  const { session: authSession } = useAuth();
  const [state, setState] = useState<BeliefSessionState>(() => createBeliefState());
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [resumed, setResumed] = useState(false);
  const [resolvedClientName, setResolvedClientName] = useState<string | null>(clientName ?? null);
  const [showDetective, setShowDetective] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const answerRef = useRef<HTMLTextAreaElement>(null);
  const loadingRef = useRef(false);
  const latestRef = useRef({ state, sessionId });
  latestRef.current = { state, sessionId };

  const displayName = clientName || resolvedClientName;
  const stage = state.stage;
  const stageIdx = stageIndex(stage);

  // Client name when launched from a context that only has the id.
  useEffect(() => {
    if (clientName || !clientId) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase.from('clients').select('name').eq('id', clientId).maybeSingle();
      if (!cancelled && data?.name) setResolvedClientName(data.name);
    })();
    return () => { cancelled = true; };
  }, [clientId, clientName]);

  // Resume the latest in-progress v2 session for this client / appointment / self.
  useEffect(() => {
    let cancelled = false;
    loadingRef.current = true;
    setLoading(true);
    setSessionId(null);
    setResumed(false);
    setState(createBeliefState());

    (async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || cancelled) return;

        let query = supabase
          .from('limiting_belief_sessions')
          .select('*')
          .eq('user_id', user.id)
          .eq('is_complete', false)
          .order('created_at', { ascending: false })
          .limit(20);

        if (appointmentId) query = query.eq('appointment_id', appointmentId);
        else if (clientId) query = query.eq('client_id', clientId);
        else query = query.is('client_id', null);

        const { data } = await query;
        const found = (data || []).find((row: { dissolve_log?: unknown }) => isBeliefState(row.dissolve_log));
        if (found && !cancelled) {
          const stored = found.dissolve_log as BeliefSessionState;
          setState({
            ...createBeliefState(),
            ...stored,
            settle: { ...createBeliefState().settle, ...stored.settle },
            detective: { ...createBeliefState().detective, ...stored.detective },
            checks: { ...emptyChecks(), ...stored.checks },
            integration: { ...createBeliefState().integration, ...stored.integration },
          });
          setSessionId(found.id);
          setResumed(true);
        }
      } finally {
        if (!cancelled) {
          loadingRef.current = false;
          setLoading(false);
        }
      }
    })();

    return () => { cancelled = true; };
  }, [clientId, appointmentId]);

  // Debounced autosave once the session row exists.
  useEffect(() => {
    if (!sessionId || loadingRef.current) return;
    const timer = setTimeout(async () => {
      setSaving(true);
      const { error } = await supabase
        .from('limiting_belief_sessions')
        .update(toBeliefRow(state))
        .eq('id', sessionId);
      if (error) console.error('Belief session save error:', error);
      setSaving(false);
    }, 600);
    return () => clearTimeout(timer);
  }, [state, sessionId]);

  // Flush the last keystroke if the sheet/page closes before the debounce fires.
  useEffect(() => {
    return () => {
      const { state: latest, sessionId: id } = latestRef.current;
      if (!id || loadingRef.current) return;
      void supabase
        .from('limiting_belief_sessions')
        .update(toBeliefRow(latest))
        .eq('id', id)
        .then(() => undefined, () => undefined);
    };
  }, []);

  // Focus the answer field when the loop advances.
  useEffect(() => {
    if (stage === 'loop' && state.loopStep < 5) {
      const timer = setTimeout(() => answerRef.current?.focus(), 60);
      return () => clearTimeout(timer);
    }
  }, [stage, state.loopStep, state.rounds.length]);

  const startSession = async () => {
    if (!authSession?.user?.id) { showError('Not signed in'); return; }
    const next: BeliefSessionState = { ...state, stage: 'identity' };
    setState(next);
    setSaving(true);
    const { data, error } = await supabase
      .from('limiting_belief_sessions')
      .insert({
        user_id: authSession.user.id,
        client_id: clientId ?? null,
        appointment_id: appointmentId ?? null,
        ...toBeliefRow(next),
      })
      .select('id')
      .single();
    setSaving(false);
    if (error || !data?.id) {
      console.error('Failed to start belief session:', error);
      showError('Could not start session');
      setState((prev) => ({ ...prev, stage: 'entry' }));
      return;
    }
    setSessionId(data.id);
  };

  const startNewSession = () => {
    setSessionId(null);
    setResumed(false);
    setState(createBeliefState());
  };

  const completeSession = async () => {
    const next: BeliefSessionState = { ...state, stage: 'complete' };
    setState(next);
    setSaving(true);
    if (sessionId) {
      const { error } = await supabase
        .from('limiting_belief_sessions')
        .update(toBeliefRow(next))
        .eq('id', sessionId);
      if (error) {
        console.error('Failed to complete belief session:', error);
        showError('Could not save — check the connection');
        setSaving(false);
        return;
      }
    }
    setSaving(false);
    showSuccess('Belief session saved');
  };

  const enterLoop = () => {
    setState((prev) => ({
      ...prev,
      stage: 'loop',
      loopStep: 0,
      rounds: prev.rounds.length ? prev.rounds : [newRound()],
      checks: emptyChecks(),
    }));
  };

  const currentRound = state.rounds[state.rounds.length - 1] ?? newRound();

  const setResponse = (key: keyof LoopResponses, value: string) => {
    setState((prev) => {
      const rounds = prev.rounds.length ? [...prev.rounds] : [newRound()];
      const i = rounds.length - 1;
      rounds[i] = { ...rounds[i], responses: { ...rounds[i].responses, [key]: value } };
      return { ...prev, rounds };
    });
  };

  const handleStill = (value: 'yes' | 'no') => {
    setState((prev) => {
      const rounds = prev.rounds.length ? [...prev.rounds] : [newRound()];
      const i = rounds.length - 1;
      rounds[i] = { ...rounds[i], responses: { ...rounds[i].responses, still: value } };
      if (value === 'yes') {
        return {
          ...prev,
          rounds: [...rounds, newRound(rounds[i].context, rounds[i].scenario)],
          loopStep: 0,
        };
      }
      return { ...prev, rounds, stage: 'checks', checks: emptyChecks() };
    });
  };

  const loopAgainFromChecks = () => {
    setState((prev) => {
      const { checks } = prev;
      let context = '';
      let scenario = '';
      if (checks.part === 'yes') context = '';
      else if (checks.future === 'yes') context = 'future';
      else if (checks.scenario === 'yes') {
        context = 'scenario';
        scenario = checks.scenarioWhat.trim();
      }
      const round = newRound(context, scenario);
      return {
        ...prev,
        rounds: prev.rounds.length ? [...prev.rounds, round] : [round],
        loopStep: 0,
        stage: 'loop',
        checks: emptyChecks(),
      };
    });
  };

  const allChecksNo =
    state.checks.part === 'no' && state.checks.future === 'no' && state.checks.scenario === 'no';
  const allChecksAnswered =
    state.checks.part !== null && state.checks.future !== null && state.checks.scenario !== null;
  const anyCheckYes =
    state.checks.part === 'yes' || state.checks.future === 'yes' || state.checks.scenario === 'yes';

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-muted-foreground">
        <Loader2 size={18} className="animate-spin" />
      </div>
    );
  }

  // ── Shared bits ────────────────────────────────────────────────────────────

  const StageProgress = () => {
    const visible = RAIL_STAGES;
    const activePosition = RAIL_STAGES.indexOf(stage === 'complete' ? 'integration' : stage);
    return (
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-1.5 text-[11px]">
        {visible.map((s, i) => {
          const done = stage === 'complete' || i < activePosition;
          const active = i === activePosition && stage !== 'complete';
          return (
            <li key={s} className="flex items-center gap-1">
              <span
                className={cn(
                  'inline-flex h-5 items-center gap-1 rounded-full px-2 font-medium transition-colors',
                  active && 'bg-primary/10 text-primary-strong ring-1 ring-primary/20',
                  done && !active && 'text-muted-foreground',
                  !active && !done && 'text-muted-foreground/50',
                )}
              >
                {done ? <Check size={11} /> : <span className="tabular-nums">{i + 1}</span>}
                {STAGE_LABELS[s]}
              </span>
              {i < visible.length - 1 && <span className="text-muted-foreground/30">·</span>}
            </li>
          );
        })}
      </ol>
    );
  };

  const WorkingBelief = () => {
    if (!state.belief.trim()) return null;
    return (
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-xl bg-muted/50 px-4 py-3">
        <span className={EYEBROW}>Working with</span>
        <span className="text-[14px] font-medium text-foreground">"{state.belief.trim()}"</span>
        {state.rounds.length > 0 && (
          <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
            Round {state.rounds.length}
          </span>
        )}
      </div>
    );
  };

  // ── Stage bodies ───────────────────────────────────────────────────────────

  const renderSettle = () => (
    <div className={cn(CARD, 'space-y-5')}>
      <div className="space-y-1.5">
        <p className={EYEBROW}>Standing pre-step · every process, every time</p>
        <h2 className="font-serif text-[22px] font-medium leading-snug tracking-[-0.01em]">
          Release the cranial brakes
        </h2>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Read it slowly, or say it in your own words in this order. Don't start the belief work until the system has settled.
        </p>
      </div>

      <blockquote className="rounded-xl border-l-2 border-primary/40 bg-primary/[0.04] px-4 py-3 text-[14px] leading-relaxed text-foreground">
        "{PRE_STEP_SCRIPT}"
      </blockquote>

      <div className="space-y-1.5">
        {PRE_STEP_STEPS.map((item, i) => {
          const checked = state.settle[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  settle: { ...prev.settle, [item.key]: !prev.settle[item.key], ready: null },
                }))
              }
              className={cn(
                'flex w-full items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors',
                checked
                  ? 'border-primary/25 bg-primary/[0.05]'
                  : 'border-border/60 bg-background hover:bg-muted/40',
              )}
            >
              <span
                className={cn(
                  'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-[10px] font-semibold tabular-nums',
                  checked
                    ? 'border-primary/30 bg-primary text-primary-foreground'
                    : 'border-border text-muted-foreground',
                )}
              >
                {checked ? <Check size={12} /> : i + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-medium text-foreground">{item.label}</span>
                <span className="block text-[11px] text-muted-foreground">{item.detail}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="space-y-3 border-t border-border/60 pt-4">
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Can they get past the jaw? If not, they are not ready for the belief yet — stay here or go back to nervous-system work.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={() => setState((prev) => ({ ...prev, settle: { ...prev.settle, ready: 'yes' }, stage: 'entry' }))}
            className="rounded-lg"
          >
            Ready — find the belief <ArrowRight size={14} className="ml-1.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setState((prev) => ({ ...prev, settle: { ...prev.settle, ready: 'no' } }))}
            className="rounded-lg"
          >
            Not yet — stay with settling
          </Button>
        </div>
        {state.settle.ready === 'no' && (
          <div className="flex items-start gap-2.5 rounded-xl border border-warning/25 bg-warning/[0.06] p-3 text-[12px] leading-relaxed text-foreground">
            <Info size={14} className="mt-0.5 shrink-0 text-warning" />
            <span>
              Not a failure — the most important information in the room. Stay with the settling, or go back to nervous-system regulation before any belief work.
            </span>
          </div>
        )}
      </div>
    </div>
  );

  const renderEntry = () => (
    <div className={cn(CARD, 'space-y-5')}>
      <div className="space-y-1.5">
        <p className={EYEBROW}>Entry</p>
        <h2 className="font-serif text-[22px] font-medium leading-snug tracking-[-0.01em]">
          Find the belief, word for word
        </h2>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Client's own words only. Don't tidy it into something that sounds clinical.
        </p>
      </div>

      <div className="space-y-2">
        <label className={EYEBROW} htmlFor="bs-problem">The problem, in a few words</label>
        <Input
          id="bs-problem"
          value={state.problem}
          onChange={(e) => setState((prev) => ({ ...prev, problem: e.target.value }))}
          placeholder="e.g. I freeze when I have to speak up"
          className="h-10 rounded-lg text-[13px]"
        />
      </div>

      <div className="space-y-2">
        <label className={EYEBROW} htmlFor="bs-belief">What do they believe about themselves when experiencing that?</label>
        <Textarea
          id="bs-belief"
          value={state.belief}
          onChange={(e) => setState((prev) => ({ ...prev, belief: e.target.value }))}
          placeholder="e.g. I am not safe"
          className={cn(ANSWER_FIELD, 'min-h-[64px]')}
          rows={2}
        />
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          If several beliefs branch from one, the root is the one the others logically depend on. E.g. I don't have a choice / I'm not allowed to be angry / people will take advantage → <span className="font-medium text-foreground">I'm not safe</span>.
        </p>
      </div>

      <div className="rounded-xl border border-border/60 bg-muted/20">
        <button
          type="button"
          onClick={() => setShowDetective((v) => !v)}
          className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
        >
          <span className="text-[12px] font-medium text-foreground">Nothing surfaced? Use the detective sequence</span>
          <ChevronDown size={14} className={cn('shrink-0 text-muted-foreground transition-transform', showDetective && 'rotate-180')} />
        </button>
        {showDetective && (
          <div className="space-y-3 border-t border-border/60 px-4 py-4">
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Ask one at a time. Beliefs tend to fall out of the third question. Fill in what they say, then put the belief in the field above.
            </p>
            {DETECTIVE_SEQUENCE.map((q) => (
              <div key={q.key} className="space-y-1.5">
                <label className="block text-[12px] font-medium text-foreground" htmlFor={`bs-det-${q.key}`}>{q.question}</label>
                <Textarea
                  id={`bs-det-${q.key}`}
                  value={state.detective[q.key]}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      detective: { ...prev.detective, [q.key]: e.target.value },
                    }))
                  }
                  rows={1}
                  className={cn(ANSWER_FIELD, 'min-h-[40px]')}
                />
              </div>
            ))}
            <div className="space-y-1.5 border-t border-border/50 pt-3">
              <p className={EYEBROW}>Common prompts — not labels to impose</p>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                State clearly and test only when the hierarchy points to the belief layer.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, belief: prev.belief.trim() ? prev.belief : p }))}
                    className="rounded-full border border-border/60 bg-background px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
                    title="Use this wording only if it fits what they just said"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4">
        <Button
          type="button"
          variant="ghost"
          onClick={() => setState((prev) => ({ ...prev, stage: 'settle' }))}
          className="rounded-lg text-muted-foreground"
        >
          <ArrowLeft size={14} className="mr-1.5" /> Pre-step
        </Button>
        <Button
          type="button"
          onClick={startSession}
          disabled={!state.belief.trim() || saving}
          className="rounded-lg"
        >
          Continue to identity check <ArrowRight size={14} className="ml-1.5" />
        </Button>
      </div>
    </div>
  );

  const renderIdentity = () => (
    <div className={cn(CARD, 'space-y-5')}>
      <div className="space-y-1.5">
        <p className={EYEBROW}>Identity check · always before the loop</p>
        <h2 className="font-serif text-[22px] font-medium leading-snug tracking-[-0.01em]">
          What kind of person believes “{state.belief.trim()}”?
        </h2>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Ask it exactly like that, then wait. The answer decides which layer you work.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setState((prev) => ({ ...prev, identityCheck: 'answer' }))}
          className={cn(
            'rounded-xl border px-4 py-3 text-left transition-colors',
            state.identityCheck === 'answer'
              ? 'border-primary/35 bg-primary/[0.06]'
              : 'border-border/60 bg-background hover:bg-muted/40',
          )}
        >
          <span className="block text-[13px] font-medium text-foreground">An answer came</span>
          <span className="mt-0.5 block text-[11px] text-muted-foreground">Identity work first</span>
        </button>
        <button
          type="button"
          onClick={() => setState((prev) => ({ ...prev, identityCheck: 'blank' }))}
          className={cn(
            'rounded-xl border px-4 py-3 text-left transition-colors',
            state.identityCheck === 'blank'
              ? 'border-primary/35 bg-primary/[0.06]'
              : 'border-border/60 bg-background hover:bg-muted/40',
          )}
        >
          <span className="block text-[13px] font-medium text-foreground">Blank</span>
          <span className="mt-0.5 block text-[11px] text-muted-foreground">It's belief work — continue</span>
        </button>
      </div>

      {state.identityCheck === 'answer' && (
        <div className="space-y-4 rounded-xl border border-border/60 bg-muted/20 p-4">
          <div className="space-y-1.5">
            <label className={EYEBROW} htmlFor="bs-identity-answer">Who is the person who believes it?</label>
            <Input
              id="bs-identity-answer"
              value={state.identityCheckAnswer}
              onChange={(e) => setState((prev) => ({ ...prev, identityCheckAnswer: e.target.value }))}
              placeholder="e.g. the one who has to cope"
              className="h-10 rounded-lg text-[13px]"
            />
          </div>
          <div className="flex items-start gap-2.5 rounded-xl bg-primary/[0.06] p-3 text-[12px] leading-relaxed text-foreground">
            <Info size={14} className="mt-0.5 shrink-0 text-primary" />
            <span>
              Go to <span className="font-medium">Identity Shifting</span> first. If a belief surfaces underneath it, come back here and run the belief loop.
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild className="rounded-lg">
              <Link to="/identity?tool=shifting">
                Open Identity Shifting <ArrowRight size={14} className="ml-1.5" />
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setState((prev) => ({ ...prev, stage: 'permission' }))}
              className="rounded-lg"
            >
              Continue belief loop anyway
            </Button>
          </div>
        </div>
      )}

      {state.identityCheck === 'blank' && (
        <div className="flex items-start gap-2.5 rounded-xl bg-muted/40 p-3 text-[12px] leading-relaxed text-foreground">
          <Info size={14} className="mt-0.5 shrink-0 text-muted-foreground" />
          <span>A blank means it's a clean belief. Stay with the belief loop.</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4">
        <Button
          type="button"
          variant="ghost"
          onClick={() => setState((prev) => ({ ...prev, stage: 'entry' }))}
          className="rounded-lg text-muted-foreground"
        >
          <ArrowLeft size={14} className="mr-1.5" /> Belief
        </Button>
        {state.identityCheck === 'blank' && (
          <Button
            type="button"
            onClick={() => setState((prev) => ({ ...prev, stage: 'permission' }))}
            className="rounded-lg"
          >
            Continue to permission <ArrowRight size={14} className="ml-1.5" />
          </Button>
        )}
      </div>
    </div>
  );

  const renderPermission = () => (
    <div className={cn(CARD, 'space-y-5')}>
      <div className="space-y-1.5">
        <p className={EYEBROW}>Permission</p>
        <h2 className="font-serif text-[22px] font-medium leading-snug tracking-[-0.01em]">
          {PERMISSION_QUESTION}
        </h2>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Consent is ongoing and conscious — not inferred from a muscle test or from momentum.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['yes', 'no'] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() =>
              setState((prev) => ({
                ...prev,
                permission: value,
                // A new yes after a no clears a stale loop start; answers stay intact.
              }))
            }
            className={cn(
              'h-9 rounded-lg border px-4 text-[12px] font-medium transition-colors',
              state.permission === value
                ? value === 'yes'
                  ? 'border-primary/30 bg-primary/10 text-primary-strong'
                  : 'border-destructive/30 bg-destructive/[0.06] text-destructive'
                : 'border-border bg-background text-muted-foreground hover:bg-muted/40 hover:text-foreground',
            )}
          >
            {value === 'yes' ? 'Yes — it is a priority' : 'No — not now'}
          </button>
        ))}
      </div>

      {state.permission === 'no' && (
        <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-4">
          <div className="space-y-1.5">
            <label className={EYEBROW} htmlFor="bs-permission-note">What resource is needed, or what clears first?</label>
            <Textarea
              id="bs-permission-note"
              value={state.permissionNote}
              onChange={(e) => setState((prev) => ({ ...prev, permissionNote: e.target.value }))}
              rows={2}
              className={ANSWER_FIELD}
              placeholder="e.g. a buffer day, a conversation, nervous-system work first"
            />
          </div>
          <p className="text-[12px] leading-relaxed text-muted-foreground">
            Don't push. Pause here, or go back to what the system needs first.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4">
        <Button
          type="button"
          variant="ghost"
          onClick={() => setState((prev) => ({ ...prev, stage: 'identity' }))}
          className="rounded-lg text-muted-foreground"
        >
          <ArrowLeft size={14} className="mr-1.5" /> Identity check
        </Button>
        <Button
          type="button"
          onClick={enterLoop}
          disabled={state.permission !== 'yes'}
          className="rounded-lg"
        >
          Enter the loop <ArrowRight size={14} className="ml-1.5" />
        </Button>
      </div>
    </div>
  );

  const renderLoop = () => {
    const step = Math.min(5, Math.max(0, state.loopStep));
    const prompt = loopPrompt(step, state.belief, currentRound.responses);
    const responseField = step < 5 ? (['q1', 'q2', 'q3', 'q4', 'q5'] as const)[step as 0 | 1 | 2 | 3 | 4] : 'q1';
    const responseValue = step < 5 ? currentRound.responses[responseField] : '';
    const canAdvance = step < 5 ? responseValue.trim().length > 0 : true;
    const meta = LOOP_STEPS[step];

    return (
      <div className="space-y-4">
        {currentRound.context && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-primary/[0.06] px-4 py-2.5 text-[12px] text-foreground">
            <span className={EYEBROW}>This round</span>
            {currentRound.context === 'future' && <span>Oriented to the future — "could you believe it again?"</span>}
            {currentRound.context === 'scenario' && (
              <span>
                Inside the scenario{currentRound.scenario ? `: "${currentRound.scenario}"` : ''} — stay inside it for the loop.
              </span>
            )}
          </div>
        )}

        <div className={cn(CARD, 'space-y-5')}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-[12px] font-semibold text-primary-strong tabular-nums">
                {step + 1}
              </span>
              <div>
                <p className={EYEBROW}>Loop question {step + 1} of 6</p>
                <p className="text-[12px] font-medium text-foreground">{meta.label}</p>
              </div>
            </div>
            <span className="text-[11px] text-muted-foreground">Eyes closed · brief answers · first thing that comes</span>
          </div>

          <p className="text-[17px] leading-relaxed tracking-[-0.01em] text-foreground sm:text-[18px]">
            {prompt}
          </p>

          {step < 5 ? (
            <Textarea
              ref={answerRef}
              value={responseValue}
              onChange={(e) => setResponse(responseField, e.target.value)}
              placeholder="What they say / what you notice…"
              rows={3}
              className={cn(ANSWER_FIELD, 'min-h-[84px] text-[14px]')}
            />
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleStill('yes')}
                className="h-10 rounded-lg border-destructive/30 bg-destructive/[0.05] text-[12px] font-medium text-destructive hover:bg-destructive/[0.1] hover:text-destructive"
              >
                Yes — loop again
              </Button>
              <Button
                type="button"
                onClick={() => handleStill('no')}
                className="h-10 rounded-lg text-[12px]"
              >
                No — go to checks <ArrowRight size={14} className="ml-1.5" />
              </Button>
            </div>
          )}

          {step > 0 && (
            <div className="space-y-2 border-t border-border/60 pt-4">
              <p className={EYEBROW}>Earlier in this round</p>
              <div className="space-y-2">
                {LOOP_STEPS.filter((s) => s.id < 5).slice(0, step).map((s) => {
                  const key = (['q1', 'q2', 'q3', 'q4', 'q5'] as const)[s.id as 0 | 1 | 2 | 3 | 4];
                  const answer = currentRound.responses[key];
                  if (!answer?.trim()) return null;
                  return (
                    <div key={s.id} className="flex gap-2.5 text-[12px] leading-relaxed">
                      <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full bg-muted text-center text-[10px] font-semibold leading-4 text-muted-foreground tabular-nums">
                        {s.id + 1}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-muted-foreground">{loopPrompt(s.id, state.belief, currentRound.responses)}</span>
                        <span className="block text-foreground">"{answer.trim()}"</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4">
            <Button
              type="button"
              variant="ghost"
              disabled={step === 0}
              onClick={() =>
                setState((prev) =>
                  prev.loopStep > 0
                    ? { ...prev, loopStep: prev.loopStep - 1 }
                    : prev,
                )
              }
              className="rounded-lg text-muted-foreground"
            >
              <ArrowLeft size={14} className="mr-1.5" /> Previous
            </Button>
            {step < 5 && (
              <Button
                type="button"
                disabled={!canAdvance}
                onClick={() =>
                  setState((prev) => ({ ...prev, loopStep: Math.min(5, prev.loopStep + 1) }))
                }
                className="rounded-lg"
              >
                Next question <ArrowRight size={14} className="ml-1.5" />
              </Button>
            )}
          </div>
        </div>

        {state.rounds.length > 1 && (
          <details className="rounded-2xl border border-border/60 bg-card px-4 py-3">
            <summary className="cursor-pointer text-[12px] font-medium text-muted-foreground">
              Earlier rounds ({state.rounds.length - 1})
            </summary>
            <div className="mt-3 space-y-4">
              {state.rounds.slice(0, -1).map((round, idx) => (
                <div key={idx} className="space-y-1.5 border-t border-border/50 pt-3 first:border-t-0 first:pt-0">
                  <p className="flex items-center gap-2 text-[11px] font-medium text-foreground">
                    Round {idx + 1}
                    {round.context && <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-normal text-muted-foreground">{round.context === 'future' ? 'future' : `scenario: ${round.scenario || 'named'}`}</span>}
                    {round.responses.still === 'yes' && <span className="text-destructive">still believed it</span>}
                  </p>
                  {(['q1', 'q2', 'q3', 'q4', 'q5'] as const).map((key, qi) => {
                    const answer = round.responses[key];
                    if (!answer?.trim()) return null;
                    return (
                      <p key={key} className="text-[12px] leading-relaxed text-muted-foreground">
                        <span className="font-medium text-foreground">{qi + 1}.</span> {answer.trim()}
                      </p>
                    );
                  })}
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
    );
  };

  const renderChecks = () => (
    <div className={cn(CARD, 'space-y-5')}>
      <div className="space-y-1.5">
        <p className={EYEBROW}>Checks</p>
        <h2 className="font-serif text-[22px] font-medium leading-snug tracking-[-0.01em]">
          Does any of it still hold?
        </h2>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Ask each one, one at a time. Any yes → back into the loop, oriented to what answered yes.
        </p>
      </div>

      <div className="space-y-3">
        {CHECK_QUESTIONS.map((check) => {
          const value = state.checks[check.key];
          return (
            <div key={check.key} className="rounded-xl border border-border/60 bg-background p-3.5">
              <p className="text-[13px] font-medium leading-relaxed text-foreground">{check.question}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">{check.yesHint}</p>
              <div className="mt-3 flex gap-2">
                {(['yes', 'no'] as const).map((answer) => (
                  <button
                    key={answer}
                    type="button"
                    aria-pressed={value === answer}
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        checks: {
                          ...prev.checks,
                          [check.key]: answer,
                          ...(check.key === 'scenario' && answer === 'no' ? { scenarioWhat: '' } : {}),
                        },
                      }))
                    }
                    className={cn(
                      'h-8 min-w-[68px] rounded-lg border px-3 text-[12px] font-medium transition-colors',
                      value === answer
                        ? answer === 'yes'
                          ? 'border-warning/35 bg-warning/10 text-warning'
                          : 'border-primary/30 bg-primary/10 text-primary-strong'
                        : 'border-border bg-card text-muted-foreground hover:bg-muted/40 hover:text-foreground',
                    )}
                  >
                    {answer === 'yes' ? 'Yes' : 'No'}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {state.checks.scenario === 'yes' && (
        <div className="space-y-1.5">
          <label className={EYEBROW} htmlFor="bs-scenario">Which scenario?</label>
          <Input
            id="bs-scenario"
            value={state.checks.scenarioWhat}
            onChange={(e) =>
              setState((prev) => ({ ...prev, checks: { ...prev.checks, scenarioWhat: e.target.value } }))
            }
            placeholder="e.g. when I have to ask for the money"
            className="h-10 rounded-lg text-[13px]"
          />
        </div>
      )}

      <div className="rounded-xl bg-muted/30 px-4 py-3 text-[11px] leading-relaxed text-muted-foreground">
        Re-test if you use muscle testing: <span className="font-medium text-foreground">"{state.belief.trim() || '[negative belief]'}"</span> unlocks · the positive belief locks.
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4">
        <Button
          type="button"
          variant="ghost"
          onClick={() => setState((prev) => ({ ...prev, stage: 'loop', loopStep: 5 }))}
          className="rounded-lg text-muted-foreground"
        >
          <ArrowLeft size={14} className="mr-1.5" /> Last question
        </Button>
        {anyCheckYes ? (
          <Button type="button" onClick={loopAgainFromChecks} disabled={!allChecksAnswered} className="rounded-lg">
            Run the loop again <ArrowRight size={14} className="ml-1.5" />
          </Button>
        ) : (
          <Button
            type="button"
            onClick={() => setState((prev) => ({ ...prev, stage: 'integration' }))}
            disabled={!allChecksNo}
            className="rounded-lg"
          >
            All clear — integrate <ArrowRight size={14} className="ml-1.5" />
          </Button>
        )}
      </div>
    </div>
  );

  const renderIntegration = () => (
    <div className={cn(CARD, 'space-y-5')}>
      <div className="space-y-1.5">
        <p className={EYEBROW}>Integrate</p>
        <h2 className="font-serif text-[22px] font-medium leading-snug tracking-[-0.01em]">
          What's different now?
        </h2>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Integration is not clearing. Take the new narrative in their words, then one small dated action.
        </p>
      </div>

      <div className="space-y-2">
        <label className={EYEBROW} htmlFor="bs-feelings-now">How do you feel now?</label>
        <Textarea
          id="bs-feelings-now"
          value={state.integration.feelingsNow}
          onChange={(e) =>
            setState((prev) => ({ ...prev, integration: { ...prev.integration, feelingsNow: e.target.value } }))
          }
          rows={2}
          className={ANSWER_FIELD}
          placeholder="Their words…"
        />
      </div>

      <div className="space-y-2">
        <label className={EYEBROW} htmlFor="bs-conscious">What are you more conscious of now?</label>
        <Textarea
          id="bs-conscious"
          value={state.integration.moreConsciousOf}
          onChange={(e) =>
            setState((prev) => ({ ...prev, integration: { ...prev.integration, moreConsciousOf: e.target.value } }))
          }
          rows={2}
          className={ANSWER_FIELD}
          placeholder="The new awareness…"
        />
      </div>

      <div className="space-y-2">
        <label className={EYEBROW} htmlFor="bs-new-belief">The truer / kinder belief, in their words</label>
        <Input
          id="bs-new-belief"
          value={state.positiveBelief}
          onChange={(e) => setState((prev) => ({ ...prev, positiveBelief: e.target.value }))}
          placeholder="e.g. I am safe enough to speak"
          className="h-10 rounded-lg text-[13px]"
        />
        <p className="text-[11px] text-muted-foreground">Optional — don't impose it. Daily 5 minutes feeling into the new state.</p>
      </div>

      <div className="space-y-2">
        <label className={EYEBROW} htmlFor="bs-narrative">New narrative</label>
        <Textarea
          id="bs-narrative"
          value={state.integration.newNarrative}
          onChange={(e) =>
            setState((prev) => ({ ...prev, integration: { ...prev.integration, newNarrative: e.target.value } }))
          }
          rows={2}
          className={ANSWER_FIELD}
          placeholder="How they'd tell it now…"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
        <div className="space-y-2">
          <label className={EYEBROW} htmlFor="bs-action">One action, dated</label>
          <Input
            id="bs-action"
            value={state.integration.action}
            onChange={(e) =>
              setState((prev) => ({ ...prev, integration: { ...prev.integration, action: e.target.value } }))
            }
            placeholder="e.g. say the price out loud on the next call"
            className="h-10 rounded-lg text-[13px]"
          />
        </div>
        <div className="space-y-2">
          <label className={EYEBROW} htmlFor="bs-action-date">When</label>
          <Input
            id="bs-action-date"
            type="date"
            value={state.integration.actionDate}
            onChange={(e) =>
              setState((prev) => ({ ...prev, integration: { ...prev.integration, actionDate: e.target.value } }))
            }
            className="h-10 rounded-lg text-[13px]"
          />
        </div>
      </div>
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Safe and proportionate only — never pressure an irreversible or high-impact decision.
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4">
        <Button
          type="button"
          variant="ghost"
          onClick={() => setState((prev) => ({ ...prev, stage: 'checks' }))}
          className="rounded-lg text-muted-foreground"
        >
          <ArrowLeft size={14} className="mr-1.5" /> Checks
        </Button>
        <Button
          type="button"
          onClick={completeSession}
          disabled={saving || !(state.integration.newNarrative.trim() || state.integration.moreConsciousOf.trim() || state.integration.action.trim() || state.positiveBelief.trim())}
          className="rounded-lg"
        >
          <CheckCircle2 size={14} className="mr-1.5" /> Save & complete
        </Button>
      </div>
    </div>
  );

  const renderComplete = () => {
    const lastRound = state.rounds[state.rounds.length - 1];
    return (
      <div className={cn(CARD, 'space-y-5')}>
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <CheckCircle2 size={18} />
          </div>
          <div className="space-y-1">
            <p className={EYEBROW}>Session saved</p>
            <h2 className="font-serif text-[22px] font-medium leading-snug tracking-[-0.01em]">
              Belief shifting complete
            </h2>
            <p className="text-[13px] text-muted-foreground">
              {state.rounds.length} loop {state.rounds.length === 1 ? 'round' : 'rounds'} · checks clear{displayName ? ` · ${displayName}` : ''}
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-muted/40 p-4">
            <p className={EYEBROW}>Original belief</p>
            <p className="mt-1 text-[14px] font-medium leading-relaxed text-foreground">"{state.belief.trim()}"</p>
          </div>
          <div className="rounded-xl bg-primary/[0.06] p-4">
            <p className={EYEBROW}>New belief</p>
            <p className="mt-1 text-[14px] font-medium leading-relaxed text-foreground">
              {state.positiveBelief.trim() ? `"${state.positiveBelief.trim()}"` : 'Not named yet — in their words'}
            </p>
          </div>
        </div>

        {(state.integration.moreConsciousOf.trim() || state.integration.newNarrative.trim()) && (
          <div className="space-y-1.5">
            <p className={EYEBROW}>More conscious of</p>
            <p className="whitespace-pre-line text-[13px] leading-relaxed text-foreground">
              {[state.integration.moreConsciousOf.trim(), state.integration.newNarrative.trim()].filter(Boolean).join('\n\n')}
            </p>
          </div>
        )}
        {state.integration.action.trim() && (
          <div className="space-y-1.5">
            <p className={EYEBROW}>Dated action</p>
            <p className="text-[13px] leading-relaxed text-foreground">
              {state.integration.action.trim()}{state.integration.actionDate ? ` — ${state.integration.actionDate}` : ''}
            </p>
          </div>
        )}

        {lastRound && (
          <details className="rounded-xl border border-border/60 bg-background px-4 py-3">
            <summary className="cursor-pointer text-[12px] font-medium text-muted-foreground">
              Session trace
            </summary>
            <div className="mt-3 space-y-4">
              {state.rounds.map((round, idx) => (
                <div key={idx} className="space-y-1.5 border-t border-border/50 pt-3 first:border-t-0 first:pt-0">
                  <p className="text-[11px] font-medium text-foreground">Round {idx + 1}</p>
                  {(['q1', 'q2', 'q3', 'q4', 'q5'] as const).map((key, qi) => {
                    const answer = round.responses[key];
                    if (!answer?.trim()) return null;
                    return (
                      <p key={key} className="text-[12px] leading-relaxed text-muted-foreground">
                        <span className="font-medium text-foreground">{qi + 1}.</span> {answer.trim()}
                      </p>
                    );
                  })}
                  <p className="text-[12px] text-muted-foreground">
                    6. Still believes? <span className="font-medium text-foreground">{round.responses.still === 'yes' ? 'Yes' : round.responses.still === 'no' ? 'No' : '—'}</span>
                  </p>
                </div>
              ))}
            </div>
          </details>
        )}

        <div className="flex flex-wrap gap-2 border-t border-border/60 pt-4">
          <Button type="button" onClick={startNewSession} className="rounded-lg">
            Start a new session
          </Button>
          <Button type="button" variant="outline" onClick={() => window.print()} className="rounded-lg">
            Print summary
          </Button>
        </div>
      </div>
    );
  };

  const renderStage = () => {
    switch (stage) {
      case 'settle': return renderSettle();
      case 'entry': return renderEntry();
      case 'identity': return renderIdentity();
      case 'permission': return renderPermission();
      case 'loop': return renderLoop();
      case 'checks': return renderChecks();
      case 'integration': return renderIntegration();
      case 'complete': return renderComplete();
    }
  };

  // ── Layout ─────────────────────────────────────────────────────────────────

  const tip = STAGE_TIPS[stage];

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {displayName && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary-strong">
                <Brain size={12} /> {displayName}
              </span>
            )}
            <span className="text-[11px] text-muted-foreground">
              {stage === 'complete' ? 'Session complete' : `Step ${Math.min(stageIdx + 1, RAIL_STAGES.length)} of ${RAIL_STAGES.length} · ${STAGE_LABELS[stage]}`}
            </span>
            {saving && <Loader2 size={12} className="animate-spin text-muted-foreground" />}
          </div>
          <div className="flex items-center gap-1">
            {sessionId && stage !== 'complete' && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={startNewSession}
                className="h-7 rounded-lg text-[11px] text-muted-foreground"
              >
                <RotateCcw size={12} className="mr-1.5" /> New
              </Button>
            )}
          </div>
        </div>

        <StageProgress />

        {resumed && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/[0.05] px-3.5 py-2.5 text-[12px] text-foreground">
            <span className="flex items-center gap-2">
              <Info size={13} className="shrink-0 text-primary" />
              Picked up your in-progress session{displayName ? ` with ${displayName}` : ''}.
            </span>
            <button type="button" onClick={startNewSession} className="shrink-0 text-[11px] font-medium text-primary-strong underline underline-offset-2">
              Start fresh
            </button>
          </div>
        )}

        {stage !== 'complete' && <WorkingBelief />}
        {renderStage()}

        <details className="rounded-2xl border border-border/60 bg-card px-4 py-3 lg:hidden">
          <summary className="cursor-pointer text-[12px] font-medium text-foreground">Coach's guide</summary>
          <div className="mt-3 space-y-3">
            {COACH_GUIDE.map((item) => (
              <div key={item.heading}>
                <p className="text-[12px] font-medium text-foreground">{item.heading}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
        </details>
      </div>

      <aside className="space-y-3 lg:sticky lg:top-3">
        <div className="rounded-2xl border border-border/60 bg-card p-4">
          <p className={EYEBROW}>At this step</p>
          <p className="mt-1 text-[13px] font-semibold tracking-tight text-foreground">{tip.title}</p>
          <ul className="mt-2 space-y-1.5">
            {tip.points.map((point) => (
              <li key={point} className="flex gap-2 text-[11px] leading-relaxed text-muted-foreground">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-primary/60" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-border/60 bg-card p-4">
          <p className={EYEBROW}>Protocol</p>
          <ol className="mt-2 space-y-0.5">
            {RAIL_STAGES.map((s, i) => {
              const active = s === stage || (stage === 'complete' && s === 'integration');
              const done = stage === 'complete' || i < stageIdx;
              return (
                <li
                  key={s}
                  className={cn(
                    'flex items-center gap-2 rounded-lg px-2 py-1.5 text-[12px]',
                    active ? 'bg-primary/[0.07] font-medium text-foreground' : 'text-muted-foreground',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold tabular-nums',
                      active
                        ? 'bg-primary text-primary-foreground'
                        : done
                          ? 'bg-primary/15 text-primary-strong'
                          : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {done && !active ? <Check size={10} /> : i + 1}
                  </span>
                  {STAGE_LABELS[s]}
                  {s === 'loop' && stage === 'loop' && (
                    <span className="ml-auto text-[10px] tabular-nums text-muted-foreground">
                      {state.loopStep + 1}/6
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
          <div className="mt-3 border-t border-border/50 pt-2.5">
            <p className="text-[10px] leading-relaxed text-muted-foreground/80">
              Belief Shifting (Psych Alchemy 3.3). Wording of the loop and checks is standardised.
            </p>
          </div>
        </div>

        <div className="hidden overflow-hidden rounded-2xl border border-border/60 bg-card lg:block">
          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
          >
            <span className="flex items-center gap-2 text-[12px] font-semibold text-foreground">
              <Sparkles size={13} className="text-primary" /> Coaching notes
            </span>
            <ChevronDown size={14} className={cn('shrink-0 text-muted-foreground transition-transform', showNotes && 'rotate-180')} />
          </button>
          {showNotes && (
            <div className="space-y-3 border-t border-border/60 px-4 py-3">
              {COACH_GUIDE.map((item) => (
                <div key={item.heading}>
                  <p className="text-[12px] font-medium text-foreground">{item.heading}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{item.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="hidden rounded-2xl border border-border/60 bg-muted/30 p-4 lg:block">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-foreground">
            <ShieldAlert size={12} className="text-muted-foreground" /> Quick safety line
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
            Blank, drifting, dissociated → hard stop, regulate. Risk to life → be direct, stay present, point to real human help. Not a substitute for clinical care.
          </p>
        </div>
      </aside>
    </div>
  );
};

export default LimitingBeliefsTool;
