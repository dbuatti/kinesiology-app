import { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Check, Copy, ArrowLeft, ArrowRight, DollarSign, Shield, Zap, TreePine, Target, Heart, Sparkles, Loader } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

const SECTIONS = [
  { id: 'orientation', label: 'Security vs Freedom', icon: Shield },
  { id: 'family', label: 'Your Family Money Story', icon: Heart },
  { id: 'needs', label: 'The Six Human Needs', icon: Target },
  { id: 'tracker', label: 'Expansion vs Contraction', icon: Zap },
  { id: 'risks', label: 'Risks That Paid Off', icon: Sparkles },
  { id: 'pay-yourself', label: 'Pay Yourself First', icon: DollarSign },
  { id: 'ai', label: 'AI Money-Story Analysis', icon: TreePine },
  { id: 'reflection', label: 'Final Reflection', icon: Check },
];

const RATING_LABELS: Record<string, string> = {
  decide_freedom: 'Decide from freedom, not fear',
  ease_money: 'Ease around money',
  smart_risk: 'Willing to take a smart risk',
  enough: "I feel 'enough' as I am",
};

const SECTION_FIELDS: Record<string, { key: string; label: string }[]> = {
  orientation: [
    { key: 'decision_source', label: 'Where most money decisions come from' },
    { key: 'small_spends', label: 'Small spends I resist' },
    { key: 'money_insecurity', label: 'Money-insecurity I notice' },
  ],
  family: [
    { key: 'parents_taught', label: 'What parents/caregivers taught about money' },
    { key: 'emotional_atmosphere', label: 'Emotional atmosphere around money growing up' },
    { key: 'wealthy_beliefs', label: 'Family beliefs about wealthy people' },
    { key: 'root_belief', label: 'Root belief (and whose it was)' },
    { key: 'truer_version', label: 'A truer, kinder version' },
  ],
  needs: [
    { key: 'significance_question', label: 'Using money / results for significance' },
    { key: 'over_attachment', label: 'One thing meeting all four needs' },
  ],
  risks: [
    { key: 'risks_list', label: 'Risks that actually paid off' },
    { key: 'risks_tells_you', label: 'What this tells me about the next risk' },
  ],
  'pay-yourself': [
    { key: 'cup_fills', label: 'What genuinely fills my cup' },
    { key: 'money_goes', label: 'Where my money goes first' },
    { key: 'pay_yourself_this_week', label: 'This week I pay myself first by' },
  ],
  reflection: [
    { key: 'commitment', label: "Belief / practice I'll consciously change in 30 days" },
    { key: 'commitment_date', label: 'Committed to by' },
  ],
};

const RatingRow = ({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) => (
  <div className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:gap-3">
    <span className="min-w-0 flex-1 text-[13px] font-medium">{label}</span>
    <div className="flex flex-wrap gap-1">
      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
        <button
          key={n}
          onClick={() => onChange(n)}
          className={`h-7 w-7 rounded-lg text-[12px] font-semibold tabular-nums transition-colors ${
            value === n
              ? 'bg-primary text-primary-foreground'
              : value > n
              ? 'bg-primary/15 text-primary-strong'
              : 'bg-muted text-muted-foreground hover:bg-muted/80'
          }`}
        >
          {n}
        </button>
      ))}
    </div>
  </div>
);

const TextField = ({
  label,
  placeholder,
  value,
  onChange,
  multiline = true,
  rows = 3,
}: {
  label: string;
  placeholder?: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  rows?: number;
}) => (
  <div className="space-y-1.5">
    <label className="block text-[13px] font-semibold leading-snug tracking-tight text-foreground">{label}</label>
    {multiline ? (
      <textarea
        className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2.5 text-[16px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:text-[13px]"
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        rows={rows}
      />
    ) : (
      <input
        className="h-9 w-full rounded-lg border border-border bg-background px-3 text-[16px] text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:text-[13px]"
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
      />
    )}
  </div>
);

const TrackerRow = ({
  index: _index,
  data,
  onChange,
}: {
  index: number;
  data: { decision: string; orientation: string; feeling: string; expansive: string };
  onChange: (d: any) => void;
}) => (
  <div className="grid grid-cols-1 gap-3 rounded-lg bg-muted/40 p-3 md:grid-cols-4">
    <input
      className="h-9 rounded-lg border border-border bg-background px-3 text-[16px] text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:text-[13px]"
      placeholder="Decision / Spend"
      value={data.decision}
      onChange={e => onChange({ ...data, decision: e.target.value })}
    />
    <select
      className="h-9 rounded-lg border border-border bg-background px-3 text-[16px] text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:text-[13px]"
      value={data.orientation}
      onChange={e => onChange({ ...data, orientation: e.target.value })}
    >
      <option value="">Expansion or Contraction?</option>
      <option value="expansion">Expansion</option>
      <option value="contraction">Contraction</option>
    </select>
    <input
      className="h-9 rounded-lg border border-border bg-background px-3 text-[16px] text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:text-[13px]"
      placeholder="What I was feeling"
      value={data.feeling}
      onChange={e => onChange({ ...data, feeling: e.target.value })}
    />
    <input
      className="h-9 rounded-lg border border-border bg-background px-3 text-[16px] text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:text-[13px]"
      placeholder="The expansive choice"
      value={data.expansive}
      onChange={e => onChange({ ...data, expansive: e.target.value })}
    />
  </div>
);

const NEEDS = ['Certainty / security', 'Variety / uncertainty', 'Significance', 'Love & connection', 'Growth', 'Contribution'];

const MoneySecurityFreedomWorksheet = ({ onBack }: { onBack?: () => void }) => {
  const [userId, setUserId] = useState<string | null>(null);
  const [localId, setLocalId] = useState<string | null>(null);
  const autoSaveTimer = useRef<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>(SECTIONS[0]?.id ?? null);
  const [copied, setCopied] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({
    ratings: { decide_freedom: 0, ease_money: 0, smart_risk: 0, enough: 0 },
    decision_source: '',
    decision_example: '',
    small_spends: '',
    money_insecurity: '',
    parents_taught: '',
    emotional_atmosphere: '',
    wealthy_beliefs: '',
    root_belief: '',
    truer_version: '',
    needs_selected: [],
    significance_question: '',
    over_attachment: '',
    tracker: Array.from({ length: 5 }, () => ({ decision: '', orientation: '', feeling: '', expansive: '' })),
    risks_list: '',
    risks_tells_you: '',
    cup_fills: '',
    money_goes: '',
    pay_yourself_this_week: '',
    commitment: '',
    commitment_date: '',
  });

  // Fetch user ID
  useEffect(() => {
    const fetchUserId = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setUserId(user.id);
    };
    fetchUserId();
  }, []);

  // Load existing or create new row on mount
  useEffect(() => {
    if (!userId) return;
    const init = async () => {
      const { data: existing } = await supabase
        .from('money_security_freedom_worksheets' as any)
        .select('id, form_data')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (existing) {
        setLocalId(existing.id);
        if (existing.form_data) setFormData(existing.form_data);
      } else {
        const { data: created } = await supabase
          .from('money_security_freedom_worksheets' as any)
          .insert({ user_id: userId, form_data: formData })
          .select('id')
          .single();
        if (created) setLocalId(created.id);
      }
    };
    init();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: effect/callback is keyed on its real inputs; adding this would re-run every render
  }, [userId]);

  // Auto-save
  useEffect(() => {
    if (!userId || !localId) return;
    const saveData = async () => {
      setIsSaving(true);
      try {
        const { error } = await supabase
          .from('money_security_freedom_worksheets' as any)
          .upsert({ id: localId, user_id: userId, form_data: formData, updated_at: new Date().toISOString() });
        if (error) throw error;
      } catch (e) {
        console.error('Error saving money worksheet:', e);
      } finally {
        setIsSaving(false);
      }
    };
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = window.setTimeout(saveData, 2000);
    return () => { if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current); };
  }, [userId, localId, formData]);

  const updateField = useCallback((field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  }, []);

  const updateNested = useCallback((field: string, sub: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: { ...prev[field], [sub]: value } }));
  }, []);

  const toggleNeed = useCallback((need: string) => {
    setFormData(prev => {
      const current = prev.needs_selected || [];
      const next = current.includes(need) ? current.filter((n: string) => n !== need) : [...current, need];
      return { ...prev, needs_selected: next };
    });
  }, []);

  const updateTracker = useCallback((index: number, data: any) => {
    setFormData(prev => {
      const tracker = [...prev.tracker];
      tracker[index] = data;
      return { ...prev, tracker };
    });
  }, []);

  const handleCopy = useCallback(() => {
    const blocks: string[] = [];
    for (const s of SECTIONS) {
      const lines: string[] = [`## ${s.label}`];
      if (s.id === 'orientation') {
        const r = (formData.ratings || {}) as Record<string, number>;
        Object.entries(RATING_LABELS).forEach(([k, label]) => {
          const v = r[k];
          if (v) lines.push(`- ${label}: ${v}/10`);
        });
      }
      if (s.id === 'needs') {
        const sel = (formData.needs_selected || []) as string[];
        if (sel.length) lines.push(`- Needs being met through money: ${sel.join(', ')}`);
      }
      if (s.id === 'tracker') {
        (formData.tracker || []).forEach((row: { decision: string; orientation: string; feeling: string; expansive: string }, i: number) => {
          if (row.decision || row.feeling) {
            lines.push(`- ${i + 1}. ${row.decision || '—'} | ${row.orientation || '—'} | ${row.feeling || '—'} | expansive: ${row.expansive || '—'}`);
          }
        });
      }
      const fields = SECTION_FIELDS[s.id];
      if (fields) {
        fields.forEach(({ key, label }) => {
          const val = formData[key];
          if (val && typeof val === 'string' && val.trim()) lines.push(`- ${label}: ${val.trim()}`);
        });
      }
      if (lines.length === 1) {
        lines.push(s.id === 'ai' ? '(instructions only — use the answers above with the prompt on this page)' : '(no answers yet)');
      }
      blocks.push(lines.join('\n'));
    }
    navigator.clipboard.writeText(blocks.join('\n\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [formData]);

  const renderSection = () => {
    switch (activeSection) {
      case 'orientation':
        return (
          <div className="space-y-6">
            <div className="rounded-xl border border-primary/20 bg-primary/[0.04] p-5">
              <h3 className="mb-2 text-[13px] font-semibold text-foreground">Before you begin</h3>
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                Money is neutral — being a good person and being prosperous are not opposites. What shapes your
                wealth isn't your worth; it's the state and the story you run. Your relationship with money
                is a state you bring into the room.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-destructive/20 bg-destructive/[0.04] p-4">
                <h4 className="mb-2 text-[13px] font-semibold text-destructive">Security · Contraction</h4>
                <ul className="space-y-1 text-[13px] leading-relaxed text-muted-foreground">
                  <li>· Survival thinking</li>
                  <li>· Holding on, gripping</li>
                  <li>· Decisions from fear</li>
                  <li>· Won't risk, won't invest</li>
                </ul>
              </div>
              <div className="rounded-xl border border-primary/25 bg-primary/5 p-4">
                <h4 className="text-[13px] font-semibold text-primary-strong mb-2">Freedom · Expansion</h4>
                <ul className="space-y-1 text-[13px] leading-relaxed text-muted-foreground">
                  <li>· Flow and ease</li>
                  <li>· Operating from surplus</li>
                  <li>· Decisions from overflow</li>
                  <li>· Takes the smart risk</li>
                </ul>
              </div>
            </div>

            <div className="space-y-1 divide-y divide-border/30">
              <RatingRow label="Decide from freedom, not fear" value={formData.ratings.decide_freedom} onChange={v => updateNested('ratings', 'decide_freedom', v)} />
              <RatingRow label="Ease around money" value={formData.ratings.ease_money} onChange={v => updateNested('ratings', 'ease_money', v)} />
              <RatingRow label="Willing to take a smart risk" value={formData.ratings.smart_risk} onChange={v => updateNested('ratings', 'smart_risk', v)} />
              <RatingRow label="I feel 'enough' as I am" value={formData.ratings.enough} onChange={v => updateNested('ratings', 'enough', v)} />
            </div>

            <TextField
              label="Right now, where do most of your money decisions come from — security or freedom? Give one honest example."
              placeholder="e.g. I keep delaying hiring help because I'm scared there won't be enough next month..."
              value={formData.decision_source}
              onChange={v => updateField('decision_source', v)}
            />

            <TextField
              label="Which small spends do you resist, while bigger ones don't make you blink? What does that reveal?"
              placeholder="e.g. I'll hesitate over a $5 coffee but won't think twice about a $500 course..."
              value={formData.small_spends}
              onChange={v => updateField('small_spends', v)}
            />

            <div className="rounded-xl bg-primary/5 border border-primary/20 p-4">
              <p className="mb-1 text-[13px] font-semibold text-primary-strong">Notice</p>
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                Where is money-insecurity quietly bubbling in you — and where might a client feel it?
              </p>
              <textarea
                className="mt-3 w-full resize-y rounded-lg border border-border bg-background px-3 py-2.5 text-[16px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:text-[13px]"
                rows={3}
                placeholder="Your reflection..."
                value={formData.money_insecurity}
                onChange={e => updateField('money_insecurity', e.target.value)}
              />
            </div>
          </div>
        );

      case 'family':
        return (
          <div className="space-y-6">
            <div className="rounded-xl bg-primary/5 border border-primary/20 p-5">
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                This is where the script was first written. Much of what feels like your own money anxiety is inherited —
                which means it's yours to rewrite.
              </p>
            </div>

            <TextField
              label="What did your parents or caregivers teach you about money — directly, and indirectly?"
              placeholder="e.g. Dad worked himself to the bone and never rested. Mum worried about every bill..."
              value={formData.parents_taught}
              onChange={v => updateField('parents_taught', v)}
            />

            <TextField
              label="What was the emotional atmosphere around money growing up — scarcity, stress, ease, abundance?"
              placeholder="Describe the felt sense of money in your childhood home..."
              value={formData.emotional_atmosphere}
              onChange={v => updateField('emotional_atmosphere', v)}
            />

            <TextField
              label="What did your family believe about wealthy people?"
              placeholder="e.g. Rich people are greedy. You have to be ruthless to get ahead..."
              value={formData.wealthy_beliefs}
              onChange={v => updateField('wealthy_beliefs', v)}
            />

            <div className="space-y-3 rounded-xl border border-warning/25 bg-warning/[0.05] p-4">
              <p className="text-[13px] font-semibold text-warning-strong">The root belief</p>
              <p className="text-[12px] text-muted-foreground">
                Underneath often sits a belief like 'I am not worthy to receive.' What's yours — and whose is it originally?
              </p>
              <textarea
                className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2.5 text-[16px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:text-[13px]"
                rows={2}
                placeholder="e.g. I'm not allowed to have more than my parents did..."
                value={formData.root_belief}
                onChange={e => updateField('root_belief', e.target.value)}
              />
            </div>

            <div className="space-y-3 rounded-xl border border-primary/25 bg-primary/[0.04] p-4">
              <p className="text-[13px] font-semibold text-primary-strong">A truer, kinder version</p>
              <p className="text-[12px] text-muted-foreground">
                If someone who loves you heard that belief, how would they reframe it? Write the truer version.
              </p>
              <textarea
                className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2.5 text-[16px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:text-[13px]"
                rows={2}
                placeholder="Write the reframe..."
                value={formData.truer_version}
                onChange={e => updateField('truer_version', e.target.value)}
              />
            </div>
          </div>
        );

      case 'needs':
        return (
          <div className="space-y-6">
            <div className="rounded-xl bg-primary/5 border border-primary/20 p-5">
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                We meet six needs constantly, consciously or not. Tick the one or two your money — and your clinical
                results — are most quietly chasing.
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {NEEDS.map(need => (
                <button
                  key={need}
                  onClick={() => toggleNeed(need)}
                  className={`rounded-lg border p-3 text-left text-[13px] font-medium transition-colors ${
                    (formData.needs_selected || []).includes(need)
                      ? 'border-primary/40 bg-primary/[0.08] text-primary-strong'
                      : 'border-border bg-background text-muted-foreground hover:border-foreground/20 hover:text-foreground'
                  }`}
                >
                  {(formData.needs_selected || []).includes(need) && <Check className="h-4 w-4 mb-1" />}
                  {need}
                </button>
              ))}
            </div>

            <TextField
              label="Where are you using money — or clinical results — to feel significant? What would it mean to feel significant without them?"
              placeholder="Your honest reflection..."
              value={formData.significance_question}
              onChange={v => updateField('significance_question', v)}
            />

            <TextField
              label="Is there one thing that meets all four base needs at once? Note any over-attachment."
              placeholder="e.g. The pub, the drink, the chase for results..."
              value={formData.over_attachment}
              onChange={v => updateField('over_attachment', v)}
            />
          </div>
        );

      case 'tracker':
        return (
          <div className="space-y-6">
            <div className="rounded-xl bg-primary/5 border border-primary/20 p-5">
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                The master key — and it's the nervous-system work you already do, turned on yourself. Track real
                decisions and spends over the coming week.
              </p>
              <p className="text-[12px] text-muted-foreground mt-2 italic">
                Contraction is sympathetic and small; expansion is parasympathetic and sees further.
              </p>
            </div>

            <div className="space-y-3">
              {(formData.tracker || []).map((row: any, i: number) => (
                <TrackerRow key={i} index={i} data={row} onChange={d => updateTracker(i, d)} />
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => updateField('tracker', [...(formData.tracker || []), { decision: '', orientation: '', feeling: '', expansive: '' }])}
              className="h-8 rounded-lg text-[12px]"
            >
              Add row
            </Button>
          </div>
        );

      case 'risks':
        return (
          <div className="space-y-6">
            <div className="rounded-xl bg-primary/5 border border-primary/20 p-5">
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                Build the evidence that risk isn't only danger — you already have a track record.
              </p>
            </div>

            <TextField
              label="List the risks across your life that actually paid off — this program, a move, kids, a leap of faith, a purchase that grew you."
              placeholder="1. Starting this business...\n2. Moving cities...\n3. Saying yes to that relationship..."
              value={formData.risks_list}
              onChange={v => updateField('risks_list', v)}
              rows={6}
            />

            <div className="rounded-xl bg-primary/5 border border-primary/20 p-4 space-y-3">
              <p className="text-[13px] font-semibold text-foreground">What this tells you</p>
              <p className="text-[12px] text-muted-foreground">
                Looking at that list, what does it say about your capacity to take the next risk — and what is the next
                one asking to be taken?
              </p>
              <textarea
                className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2.5 text-[16px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:text-[13px]"
                rows={3}
                placeholder="Your reflection..."
                value={formData.risks_tells_you}
                onChange={e => updateField('risks_tells_you', e.target.value)}
              />
            </div>
          </div>
        );

      case 'pay-yourself':
        return (
          <div className="space-y-6">
            <div className="rounded-xl bg-primary/5 border border-primary/20 p-5">
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                You cannot give from an empty cup. Paying yourself first isn't selfish — it's what keeps the cup full
                enough to give from.
              </p>
            </div>

            <TextField
              label="What genuinely fills your cup — health, space, rest, a good meal, learning, time?"
              placeholder="e.g. A morning walk with no phone. Cooking a slow meal. Reading with no purpose..."
              value={formData.cup_fills}
              onChange={v => updateField('cup_fills', v)}
            />

            <TextField
              label="Where does your money go the moment it arrives — and do you come first in that order?"
              placeholder="Be honest about the flow..."
              value={formData.money_goes}
              onChange={v => updateField('money_goes', v)}
            />

            <div className="space-y-3 rounded-xl border border-primary/25 bg-primary/[0.04] p-4">
              <p className="text-[13px] font-semibold text-primary-strong">This week</p>
              <p className="text-[12px] text-muted-foreground">
                One concrete way you'll pay yourself first in the next seven days.
              </p>
              <textarea
                className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2.5 text-[16px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:text-[13px]"
                rows={2}
                placeholder="e.g. Transfer $50 to my savings before paying any bills on Monday morning..."
                value={formData.pay_yourself_this_week}
                onChange={e => updateField('pay_yourself_this_week', e.target.value)}
              />
            </div>
          </div>
        );

      case 'ai':
        return (
          <div className="space-y-6">
            <div className="rounded-xl bg-primary/5 border border-primary/20 p-5">
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                You've mapped your orientation, your story and your patterns. An AI assistant can synthesise it into a
                personal plan in minutes.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[12px] font-semibold tabular-nums text-primary-strong">1</span>
                <div>
                  <p className="text-[13px] font-semibold">Copy your answers</p>
                  <p className="text-[13px] leading-relaxed text-muted-foreground">Copy all your answers from the previous sections into one block of text, keeping the headings.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[12px] font-semibold tabular-nums text-primary-strong">2</span>
                <div>
                  <p className="text-[13px] font-semibold">Open your AI assistant</p>
                  <p className="text-[13px] leading-relaxed text-muted-foreground">Open ChatGPT or Claude, paste your answers, then paste the prompt below underneath them.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[12px] font-semibold tabular-nums text-primary-strong">3</span>
                <div>
                  <p className="text-[13px] font-semibold">Generate &amp; interrogate</p>
                  <p className="text-[13px] leading-relaxed text-muted-foreground">Read the output critically. Ask follow-ups and request a conservative and an ambitious figure.</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-muted/50 border border-border p-4">
              <p className="mb-2 text-[12px] font-semibold text-foreground">Prompt — copy this</p>
              <p className="text-[12px] text-muted-foreground leading-relaxed italic">
                Based on my answers above, map my current money orientation (security vs freedom) and the
                nervous-system state I carry around money. Draw out the inherited beliefs from my family
                money story that may be limiting me, and offer kinder, truer reframes. Show where I
                default to contraction and how I could choose expansion instead. Suggest small,
                sustainable ways to pay myself first, and 'money tree' ideas — regenerative income I could
                build from the skills and knowledge I already have. Keep it as mindset and practice, not
                financial advice.
              </p>
            </div>

            <div className="rounded-xl bg-primary/5 border border-primary/20 p-4">
              <p className="mb-2 text-[12px] font-semibold text-foreground">What the AI will return</p>
              <div className="grid grid-cols-2 gap-2">
                {['My security/freedom map', 'Inherited beliefs & reframes', 'Contraction patterns', 'Where to choose expansion', 'Ways to fill my cup', 'Money-tree ideas from my skills'].map(item => (
                  <div key={item} className="flex items-center gap-2 text-[12px] text-muted-foreground">
                    <Check className="h-3 w-3 text-primary" />
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <Button onClick={handleCopy} variant="outline" className="h-9 gap-2 rounded-lg text-[13px]">
              {copied ? <><Check className="h-4 w-4" /> Copied</> : <><Copy className="h-4 w-4" /> Copy All Answers</>}
            </Button>
          </div>
        );

      case 'reflection':
        return (
          <div className="space-y-6">
            <div className="rounded-xl border border-primary/20 bg-primary/[0.04] p-5 text-center sm:p-6">
              <p className="mb-1 font-serif text-[18px] font-medium tracking-[-0.01em] text-foreground">Money is neutral.</p>
              <p className="font-serif text-[18px] font-medium tracking-[-0.01em] text-foreground">Freedom is a state you can choose.</p>
              <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
                You move clients from contraction to expansion every day. This is where you do it for yourself.
              </p>
            </div>

            <TextField
              label="What is one belief or practice about money you will consciously change over the next 30 days?"
              placeholder="Write your commitment..."
              value={formData.commitment}
              onChange={v => updateField('commitment', v)}
              rows={4}
            />

            <TextField
              label="Committed to by"
              placeholder="Date"
              value={formData.commitment_date}
              onChange={v => updateField('commitment_date', v)}
              multiline={false}
            />
          </div>
        );

      default:
        return (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <DollarSign size={32} className="mb-3 text-primary/40" />
            <p className="text-[13px] font-semibold text-foreground">Select a section to begin</p>
            <p className="mt-1 text-[12px] text-muted-foreground">Work through each section in order, or jump to any.</p>
          </div>
        );
    }
  };

  return (
    <div className="flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-border bg-card/40 px-5 py-3">
        {onBack && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onBack}
            className="-ml-2 h-8 shrink-0 gap-1.5 rounded-lg px-2 text-[12px] text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </Button>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
            Personal health &amp; mindset · Mastery worksheet
          </p>
          <h1 className="font-serif text-[22px] font-medium leading-tight tracking-[-0.02em] text-foreground">
            Money, Security &amp; Freedom
          </h1>
        </div>
        {isSaving && <Loader className="h-4 w-4 animate-spin text-muted-foreground" />}
        <Button onClick={handleCopy} variant="outline" size="sm" className="h-8 gap-1.5 rounded-lg text-[12px]">
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy answers'}
        </Button>
      </div>

      {/* Body: section nav + content */}
      <div className="flex flex-col sm:flex-row flex-1">
        <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-border p-3 sm:w-52 sm:flex-col sm:overflow-visible sm:border-b-0 sm:border-r">
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            const isActive = activeSection === s.id;
            return (
              <button
                key={s.id}
                onClick={() => setActiveSection(s.id)}
                className={`flex items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-left text-[12px] font-medium transition-colors sm:whitespace-normal ${
                  isActive
                    ? 'bg-primary/[0.08] text-primary-strong'
                    : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                }`}
              >
                <Icon size={16} className={isActive ? 'text-primary' : 'text-muted-foreground/70'} />
                {s.label}
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 flex-1 px-5 py-5 sm:px-6">
          {activeSection ? (
            <div className="mx-auto max-w-2xl">
              {renderSection()}
              <div className="mt-8 flex items-center justify-between border-t border-border pt-5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const idx = SECTIONS.findIndex(s => s.id === activeSection);
                    if (idx > 0) setActiveSection(SECTIONS[idx - 1].id);
                  }}
                  disabled={SECTIONS[0].id === activeSection}
                  className="h-8 gap-1.5 rounded-lg px-3 text-[12px]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Previous
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    const idx = SECTIONS.findIndex(s => s.id === activeSection);
                    if (idx < SECTIONS.length - 1) setActiveSection(SECTIONS[idx + 1].id);
                  }}
                  disabled={SECTIONS[SECTIONS.length - 1].id === activeSection}
                  className="h-8 gap-1.5 rounded-lg px-3 text-[12px]"
                >
                  Next <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center">
              <DollarSign size={32} className="mb-3 text-primary/40" />
              <p className="text-[13px] font-semibold text-foreground">Select a section to begin</p>
              <p className="mt-1 text-[12px] text-muted-foreground">Work through each section in order, or jump to any.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MoneySecurityFreedomWorksheet;
