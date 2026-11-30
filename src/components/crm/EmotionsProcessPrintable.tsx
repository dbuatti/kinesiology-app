import { cn } from '@/lib/utils';

const EMOTIONS = [
  { emotion: 'Hurt', element: 'Fire', organs: 'Heart · Small intestine', pulse: 'Left, 1st', muscle: 'Vastus lateralis', color: 'text-rose-600', bg: 'bg-rose-50', border: 'border-rose-200' },
  { emotion: 'Anger', element: 'Wood', organs: 'Liver · Gall bladder', pulse: 'Left, 2nd', muscle: 'Pec major sternal', color: 'text-orange-600', bg: 'bg-orange-50', border: 'border-orange-200' },
  { emotion: 'Fear', element: 'Water', organs: 'Kidney · Bladder', pulse: 'Left, 3rd', muscle: 'Psoas', color: 'text-primary', bg: 'bg-primary/5', border: 'border-primary/20' },
  { emotion: 'Sadness / grief', element: 'Metal', organs: 'Lung · Large intestine', pulse: 'Right, 1st', muscle: 'Posterior deltoid', color: 'text-muted-foreground', bg: 'bg-muted/50', border: 'border-border' },
  { emotion: 'Worry', element: 'Earth', organs: 'Spleen · Stomach', pulse: 'Right, 2nd', muscle: 'Middle trapezius', color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200' },
];

const STEPS = [
  { n: 1, t: 'Confirm the emotion (ESR)', d: 'Facilitated IM in the clear → client TLs the ESR. A change (5–10 s lag) = emotion present. Check priority + permission.' },
  { n: 2, t: 'Diagnose on the pulse points', d: 'Press the deep organ points; the one that flags names the emotion. Don\'t state emotions aloud.' },
  { n: 3, t: 'Cross-check the organ\'s muscle', d: 'Client TLs the ESR while you test the organ\'s muscle (heart → vastus lateralis). It should lock.' },
  { n: 4, t: 'Current or historic, then context', d: 'State it; read the indicator. If historic, bracket the timeline to the year (often 5–8 yrs). Narrow to Self / Other / Work / Home / Identity. Permission.' },
  { n: 5, t: 'Eye position', d: 'Hold the ESR; client thinks of it and moves the eyes → the position that flags is the mode. Hold it there.' },
  { n: 6, t: 'Correct', d: 'One hand on the ESR, energy-out finger on the organ pulse point. Client looks in the eye position and replays the scene + emotion.' },
  { n: 7, t: 'Wait for the release', d: 'Keep replaying until it shifts. A big parasympathetic out-breath / rib expansion marks it.' },
  { n: 8, t: 'Reassess', d: 'Hold ESR + think of the emotion → neutral · retest the organ\'s muscle (both sides) → holds.' },
];

const EmotionsProcessPrintable = () => {
  return (
    <div className="bg-card text-foreground font-sans print:bg-white">
      {/* ===== PAGE 1 — THE EMOTIONS PROCESS ===== */}
      <div className="emotions-page w-full max-w-[142mm] mx-auto p-3 print:p-0 print:max-w-none">
        {/* Header */}
        <div className="border-b-2 border-primary pb-1.5 mb-2 flex justify-between items-end">
          <div>
            <p className="text-[8.5px] font-semibold uppercase tracking-[0.16em] text-primary mb-0.5">FNH Foundations · Part 4</p>
            <h1 className="text-[20px] font-serif font-bold tracking-tight leading-none uppercase">The Emotions Process</h1>
            <p className="text-[9.5px] text-muted-foreground font-medium mt-0.5">Third efferent branch · A5 practitioner handout</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-semibold text-primary">Front</p>
            <p className="text-[8.5px] text-muted-foreground">Emotions process</p>
          </div>
        </div>

        {/* What / why / move */}
        <div className="border border-border rounded-md p-2 mb-1.5 bg-muted/40">
          <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-primary mb-0.5">What it is</p>
          <p className="text-[10px] leading-snug">An emotion is an <strong>efferent charge</strong> — an active signal the body holds, often around a memory or theme. Move a memory from <em>charged</em> (still fires the nervous system) to <em>neutral</em> (same event, no charge). Take the fire out — don't erase.</p>
        </div>
        <div className="border border-border rounded-md p-2 mb-1.5 bg-muted/40">
          <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-primary mb-0.5">Why it matters</p>
          <p className="text-[10px] leading-snug">Emotions are a "bogey" — like nociception they can jump the queue and sit at the top of the hierarchy. An unresolved charge holds a muscle, reflex or nerve down no matter how cleanly you correct everything else.</p>
        </div>
        <div className="border border-primary/30 rounded-md p-2 mb-2 bg-primary/5">
          <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-primary mb-0.5">The move</p>
          <p className="text-[10px] leading-snug font-medium">Confirm (ESR) → diagnose (pulse points) → context (eye position) → hold & visualise → wait for release → reassess. The charge collapses and the associated muscle normalises.</p>
        </div>

        {/* Five components */}
        <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground mb-1">Five components you gather every time</p>
        <div className="grid grid-cols-5 gap-1 mb-2">
          {[
            { n: 1, l: 'ESR' },
            { n: 2, l: 'Root emotion' },
            { n: 3, l: 'Pulse point' },
            { n: 4, l: 'Eye position' },
            { n: 5, l: 'Energy in/out' },
          ].map(c => (
            <div key={c.n} className="border border-border rounded-md p-1.5 text-center bg-card">
              <div className="w-[18px] h-[18px] mx-auto rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center mb-0.5">{c.n}</div>
              <p className="text-[8.5px] font-bold leading-tight">{c.l}</p>
            </div>
          ))}
        </div>

        {/* Sequence */}
        <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground mb-1">The sequence</p>
        <div className="space-y-1 mb-2">
          {STEPS.map(s => (
            <div key={s.n} className="flex gap-1.5 items-start">
              <span className="shrink-0 w-[18px] h-[18px] rounded-full bg-primary text-primary-foreground text-[9.5px] font-bold flex items-center justify-center mt-0.5">{s.n}</span>
              <div className="min-w-0">
                <p className="text-[9.5px] font-bold leading-tight">{s.t}</p>
                <p className="text-[8.5px] text-muted-foreground leading-tight">{s.d}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Rules */}
        <div className="border border-amber-200 rounded-md p-2 mb-2 bg-amber-50">
          <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-amber-700 mb-0.5">Rules</p>
          <p className="text-[8.5px] leading-snug text-amber-900"><strong>⚠ Settle an overt client first</strong> — ease the system before correcting. <strong>Emotions are layered</strong> — one permanent correction at a time; don't chase the whole stack.</p>
        </div>

        <div className="mt-1.5 pt-1 border-t border-border flex justify-between items-center">
          <p className="text-[7.5px] text-muted-foreground/70">© Functional Neuro Health · FNH Foundations · Licensed to enrolled members · not for redistribution</p>
          <p className="text-[7.5px] text-muted-foreground/70">Emotions Process · p.1</p>
        </div>
      </div>

      {/* page break */}
      <div className="hidden print:block" style={{ pageBreakAfter: 'always' }} />

      {/* ===== PAGE 2 — ORGAN POINTS (full image) ===== */}
      <div className="emotions-page w-full max-w-[142mm] mx-auto p-3 print:p-0 print:max-w-none mt-4 print:mt-0 flex flex-col min-h-[200mm]">
        <div className="border-b-2 border-primary pb-1.5 mb-2 flex justify-between items-end">
          <div>
            <p className="text-[8.5px] font-semibold uppercase tracking-[0.16em] text-primary mb-0.5">FNH Foundations · Part 4</p>
            <h1 className="text-[20px] font-serif font-bold tracking-tight leading-none uppercase">Organ Points · Pulse Map</h1>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-semibold text-primary">Back</p>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center my-2">
          <img src="/images/pulse-points.png" alt="Organ Pulse Points" className="max-w-full max-h-[188mm] object-contain" />
        </div>

        <div className="mt-1.5 pt-1 border-t border-border flex justify-between items-center">
          <p className="text-[7.5px] text-muted-foreground/70">© Functional Neuro Health · FNH Foundations · Licensed to enrolled members · not for redistribution</p>
          <p className="text-[7.5px] text-muted-foreground/70">Organ Points · p.2</p>
        </div>
      </div>

      <style>{`
        @media print {
          @page {
            size: A5 portrait;
            margin: 4mm;
          }
          body {
            background: white !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .emotions-page {
            page-break-after: always;
          }
          .emotions-page:last-child {
            page-break-after: auto;
          }
          body * {
            visibility: visible !important;
          }
        }
      `}</style>
    </div>
  );
};

export default EmotionsProcessPrintable;
