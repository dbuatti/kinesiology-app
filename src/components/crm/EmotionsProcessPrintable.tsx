import { Heart, Hand, Eye, Activity, Sparkles, ShieldCheck, History, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';

const EMOTIONS = [
  { emotion: 'Hurt', element: 'Fire', organs: 'Heart · Small intestine', pulse: 'Left, 1st', muscle: 'Vastus lateralis (subscapularis)', color: 'text-rose-600', bg: 'bg-rose-50', border: 'border-rose-200' },
  { emotion: 'Anger', element: 'Wood', organs: 'Liver · Gall bladder', pulse: 'Left, 2nd', muscle: 'Pec major sternal / rhomboids', color: 'text-orange-600', bg: 'bg-orange-50', border: 'border-orange-200' },
  { emotion: 'Fear', element: 'Water', organs: 'Kidney · Bladder', pulse: 'Left, 3rd', muscle: 'Psoas (upper trapezius)', color: 'text-primary', bg: 'bg-primary/5', border: 'border-primary/20' },
  { emotion: 'Sadness / grief', element: 'Metal', organs: 'Lung · Large intestine', pulse: 'Right, 1st', muscle: 'Posterior deltoid', color: 'text-muted-foreground', bg: 'bg-muted/50', border: 'border-border' },
  { emotion: 'Worry', element: 'Earth', organs: 'Spleen · Stomach', pulse: 'Right, 2nd', muscle: 'Middle trapezius', color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200' },
];

const STEPS = [
  { n: 1, t: 'Confirm the emotion (ESR)', d: 'Facilitated IM in the clear → client TLs the ESR (thumb + 2 fingers across forehead). A change (allow 5–10 s lag) = an emotion is present. Check priority + permission.' },
  { n: 2, t: 'Diagnose on the pulse points', d: 'Press the deep organ points; the one that flags names the emotion (see back). Don’t state emotions aloud — a worrier will overthink it. Confirm priority.' },
  { n: 3, t: 'Cross-check the organ’s muscle', d: 'Client TLs the ESR while you test the organ’s muscle (heart → vastus lateralis). It should lock — physiological confirmation of the pulse finding.' },
  { n: 4, t: 'Current or historic, then context', d: 'State “current” / “historic” and read the indicator. If historic, bracket the timeline: 30→20 › 20→10 › 10→0 › narrow to the year (often 5–8 yrs old). Facilitate, don’t fix; narrow to Self / Other / Work / Home / Identity. Confirm permission.' },
  { n: 5, t: 'Eye position', d: 'Hold the ESR; client thinks of it and moves the eyes → the position that flags is the mode holding the charge (see back). Have them hold it there.' },
  { n: 6, t: 'Correct', d: 'One hand on the ESR, energy-out finger on the organ pulse point (left index or right middle for ~98%). Client looks in the eye position and recalls & replays the scene + emotion, deliberately bringing it up.' },
  { n: 7, t: 'Wait for the release', d: 'Keep replaying until it shifts (scene fades or rewrites). A big parasympathetic out-breath / rib-cage expansion marks it.' },
  { n: 8, t: 'Reassess', d: 'Hold ESR + think of the emotion → facilitated / neutral · retest the organ’s muscle (both sides) → holds. Neutralised.' },
];

const PRESENTATIONS = [
  { t: 'Overt / triggered', d: 'Client walks in distraught → ease the system first (rock, maybe phrenic nerve) → test facilitated IM + TL the ESR.' },
  { t: 'Surfaced mid-session', d: 'Working in layers, a question triggers them → facilitated indicator → ESR.' },
  { t: "Won't let you in", d: 'They just won’t unlock (rule out your stress / tongue bacteria first) → only the ESR unlocks the lines.' },
  { t: 'Hidden — off a muscle', d: 'Nothing overt → dig / palpate → a hypertonic muscle (e.g. levator scap) that only the ESR normalises.' },
];

const EYE = [
  { pos: 'Up & Left', label: 'Visual recall', sub: 'Remembered images — both demos.' },
  { pos: 'Horizontal Left', label: 'Auditory recall', sub: 'Remembered sounds / words.' },
  { pos: 'Down & Left', label: 'Internal monologue', sub: 'Self-talk / beliefs.' },
  { pos: 'Up & Right', label: 'Visual construct', sub: 'Imagined images, never seen.' },
  { pos: 'Horizontal Right', label: 'Auditory construct', sub: 'Imagined sounds.' },
  { pos: 'Down & Right', label: 'Kinesthetic / felt sense', sub: 'Body sensation (also smell).' },
];

const EmotionsProcessPrintable = () => {
  return (
    <div className="bg-card text-foreground font-sans print:bg-white">
      {/* ===== PAGE 1 — THE EMOTIONS PROCESS ===== */}
      <div className="emotions-page w-full max-w-[148mm] mx-auto p-3 print:p-0 print:max-w-none">
        {/* Header */}
        <div className="border-b-2 border-primary pb-1.5 mb-2 flex justify-between items-end">
          <div>
            <p className="text-[8px] font-semibold uppercase tracking-[0.16em] text-primary mb-0.5">FNH Foundations · Part 4</p>
            <h1 className="text-xl font-serif font-bold tracking-tight leading-none">The Emotions Process</h1>
            <p className="text-[9px] text-muted-foreground font-medium mt-0.5">Third efferent branch · A5 practitioner handout</p>
          </div>
          <div className="text-right">
            <p className="text-[9px] font-semibold text-primary">Front</p>
            <p className="text-[8px] text-muted-foreground">Emotions process</p>
          </div>
        </div>

        {/* What / why / move */}
        <div className="grid grid-cols-1 gap-1.5 mb-2">
          <div className="p-2 border border-border bg-muted/40">
            <p className="text-[8px] font-semibold uppercase tracking-[0.14em] text-primary mb-0.5">What it is</p>
            <p className="text-[9px] leading-snug">An emotion is an <strong>efferent charge</strong> — an active signal held in the body, often around a memory or theme. The process brings the charge up on purpose, neutralises it and integrates it: charged memory still fires the nervous system; neutral memory doesn't.</p>
          </div>
          <div className="p-2 border border-border bg-muted/40">
            <p className="text-[8px] font-semibold uppercase tracking-[0.14em] text-primary mb-0.5">Why it matters</p>
            <p className="text-[9px] leading-snug">Emotions are a "bogey" — like nociception they can jump the queue and sit at the top of the hierarchy. An unresolved charge will hold a muscle, reflex or nerve down no matter how cleanly you correct everything else.</p>
          </div>
          <div className="p-2 border border-primary/30 bg-primary/5">
            <p className="text-[8px] font-semibold uppercase tracking-[0.14em] text-primary mb-0.5">The move</p>
            <p className="text-[9px] leading-snug font-medium">Confirm (ESR) → diagnose on organ pulse points → find context (eye position) → hold while client visualises → wait for parasympathetic release → reassess. The charge collapses and the associated muscle normalises.</p>
          </div>
        </div>

        {/* Five components */}
        <div className="mb-2">
          <p className="text-[8px] font-semibold uppercase tracking-[0.14em] text-muted-foreground mb-1">Five components you gather every time</p>
          <div className="grid grid-cols-5 gap-1">
            {[
              { n: 1, l: 'ESR', s: 'Forehead hold point' },
              { n: 2, l: 'Root emotion', s: '5 five-element' },
              { n: 3, l: 'Pulse point', s: 'Organ reveals it' },
              { n: 4, l: 'Eye position', s: 'Processing mode' },
              { n: 5, l: 'Energy in/out', s: 'Finger polarity' },
            ].map(c => (
              <div key={c.n} className="border border-border p-1 text-center bg-card">
                <div className="w-5 h-5 mx-auto rounded-full bg-primary text-primary-foreground text-[9px] font-bold flex items-center justify-center mb-0.5">{c.n}</div>
                <p className="text-[8px] font-bold leading-tight">{c.l}</p>
                <p className="text-[7px] text-muted-foreground leading-tight">{c.s}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Getting in */}
        <div className="mb-2">
          <p className="text-[8px] font-semibold uppercase tracking-[0.14em] text-muted-foreground mb-1">Getting in — four ways an emotion presents</p>
          <div className="grid grid-cols-2 gap-1">
            {PRESENTATIONS.map(p => (
              <div key={p.t} className="border border-border p-1.5 bg-card">
                <p className="text-[8px] font-bold text-foreground leading-tight">{p.t}</p>
                <p className="text-[7.5px] text-muted-foreground leading-tight mt-0.5">{p.d}</p>
              </div>
            ))}
          </div>
          <p className="text-[7.5px] italic text-muted-foreground mt-1">All four confirm the same way: ESR indicator change → check priority + permission → run the process. Muscles that "always get tight" (upper traps, neck, pelvis, calves) often hold an emotional guarding response.</p>
        </div>

        {/* Sequence */}
        <div className="mb-2">
          <p className="text-[8px] font-semibold uppercase tracking-[0.14em] text-muted-foreground mb-1">The sequence</p>
          <ol className="space-y-0.5">
            {STEPS.map(s => (
              <li key={s.n} className="flex gap-1.5 items-start">
                <span className="shrink-0 w-4 h-4 rounded-full bg-primary text-primary-foreground text-[8px] font-bold flex items-center justify-center mt-0.5">{s.n}</span>
                <div className="min-w-0">
                  <p className="text-[8.5px] font-bold leading-tight">{s.t}</p>
                  <p className="text-[7.5px] text-muted-foreground leading-tight">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* Find context + permission */}
        <div className="p-2 border border-border bg-muted/40 mb-2">
          <p className="text-[8px] font-semibold uppercase tracking-[0.14em] text-primary mb-0.5">How to find the context</p>
          <ul className="text-[7.5px] leading-tight space-y-0.5 text-foreground">
            <li><strong>Current or historic</strong> — state it; read the indicator. If historic, bracket the timeline (above).</li>
            <li><strong>Facilitate, don't fix</strong> — give breadcrumbs ("something around 5, worry — make sense?"); let their mind bring it up. You don't need the full story.</li>
            <li><strong>Narrow the area</strong> — Self · Other/relationships · Work · Home/personal · Identity.</li>
            <li><strong>Permission</strong> — confirm permission to correct before you hold.</li>
          </ul>
        </div>

        {/* Rules */}
        <div className="flex gap-1.5">
          <div className="flex-1 p-2 border border-amber-200 bg-amber-50">
            <p className="text-[7.5px] font-bold text-amber-700">⚠ Settle an overt client first</p>
            <p className="text-[7px] text-amber-900 leading-tight mt-0.5">An overtly distraught client is not ready — ease the system first. Running a correction on an unregulated client can flood them.</p>
          </div>
          <div className="flex-1 p-2 border border-border bg-muted/40">
            <p className="text-[7.5px] font-bold text-foreground">Emotions are layered</p>
            <p className="text-[7px] text-muted-foreground leading-tight mt-0.5">Clearing the top layer opens the next. Take them one permanent correction at a time — don't chase the whole stack in one session.</p>
          </div>
        </div>

        <div className="mt-2 pt-1 border-t border-border flex justify-between items-center">
          <p className="text-[7px] text-muted-foreground/70">© Functional Neuro Health · FNH Foundations · Licensed to enrolled members · not for redistribution</p>
          <p className="text-[7px] text-muted-foreground/70">Emotions Process · p.1</p>
        </div>
      </div>

      {/* page break */}
      <div className="hidden print:block" style={{ pageBreakAfter: 'always' }} />

      {/* ===== PAGE 2 — ORGAN POINTS ===== */}
      <div className="emotions-page w-full max-w-[148mm] mx-auto p-3 print:p-0 print:max-w-none mt-4 print:mt-0">
        <div className="border-b-2 border-primary pb-1.5 mb-2 flex justify-between items-end">
          <div>
            <p className="text-[8px] font-semibold uppercase tracking-[0.16em] text-primary mb-0.5">FNH Foundations · Part 4</p>
            <h1 className="text-xl font-serif font-bold tracking-tight leading-none">Organ Points · Pulse Map</h1>
            <p className="text-[9px] text-muted-foreground font-medium mt-0.5">TCM wrist positions · diagnostic + correction circuit</p>
          </div>
          <div className="text-right">
            <p className="text-[9px] font-semibold text-primary">Back</p>
            <p className="text-[8px] text-muted-foreground">Organ points</p>
          </div>
        </div>

        {/* Pulse map intro */}
        <div className="p-2 border border-border bg-muted/40 mb-2">
          <p className="text-[8.5px] leading-snug">TCM wrist positions, used for millennia to read the organs. <strong>Press deep for the organ</strong> — the deep organ holds the emotional charge. The points are diagnostic and part of the correction circuit. Think of the correction as a circuit with two poles: the ESR (conscious) and the organ (where the charge is stored). Unite the two poles and the charge can discharge — and the organ's muscle re-facilitates.</p>
        </div>

        {/* Wrist map */}
        <div className="grid grid-cols-2 gap-1.5 mb-2">
          <div className="border-2 border-primary/30 p-2 bg-primary/5">
            <p className="text-[8px] font-semibold uppercase tracking-[0.14em] text-primary mb-1">Left wrist (Yin organs)</p>
            <ul className="text-[8.5px] space-y-0.5">
              <li><span className="font-bold">1st from crease</span> — Heart (Hurt)</li>
              <li><span className="font-bold">2nd from crease</span> — Liver (Anger)</li>
              <li><span className="font-bold">3rd from crease</span> — Kidney (Fear)</li>
            </ul>
            <p className="text-[7px] text-muted-foreground mt-1 italic">Superficial positions carry the paired Yang organs (Small intestine, Gall bladder, Bladder).</p>
          </div>
          <div className="border-2 border-amber-200 p-2 bg-amber-50">
            <p className="text-[8px] font-semibold uppercase tracking-[0.14em] text-amber-700 mb-1">Right wrist (Yin organs)</p>
            <ul className="text-[8.5px] space-y-0.5">
              <li><span className="font-bold">1st from crease</span> — Lung (Sadness/grief)</li>
              <li><span className="font-bold">2nd from crease</span> — Spleen (Worry)</li>
            </ul>
            <p className="text-[7px] text-muted-foreground mt-1 italic">Superficial positions carry the paired Yang organs (Large intestine, Stomach).</p>
          </div>
        </div>

        {/* Five root emotions table */}
        <div className="mb-2">
          <p className="text-[8px] font-semibold uppercase tracking-[0.14em] text-muted-foreground mb-1">The five root emotions & the organs that hold them</p>
          <table className="w-full border-collapse text-[7.5px]">
            <thead>
              <tr className="bg-muted border-b border-border">
                <th className="p-1 text-left font-semibold border-r border-border">Emotion</th>
                <th className="p-1 text-left font-semibold border-r border-border">Element</th>
                <th className="p-1 text-left font-semibold border-r border-border">Organ(s)</th>
                <th className="p-1 text-left font-semibold border-r border-border">Pulse</th>
                <th className="p-1 text-left font-semibold">Muscle</th>
              </tr>
            </thead>
            <tbody>
              {EMOTIONS.map(e => (
                <tr key={e.emotion} className={cn('border-b border-border', e.bg)}>
                  <td className={cn('p-1 font-bold border-r border-border', e.color)}>{e.emotion}</td>
                  <td className="p-1 border-r border-border">{e.element}</td>
                  <td className="p-1 border-r border-border">{e.organs}</td>
                  <td className="p-1 border-r border-border">{e.pulse}</td>
                  <td className="p-1">{e.muscle}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[7px] text-muted-foreground mt-1 italic">Muscles in brackets are alternates used in the demos. Full detail in the app / Emotions Process handout.</p>
        </div>

        {/* Eye positions */}
        <div className="mb-2">
          <p className="text-[8px] font-semibold uppercase tracking-[0.14em] text-muted-foreground mb-1">Eye positions — finding the mode that holds the charge</p>
          <p className="text-[7.5px] text-muted-foreground mb-1">Hold the ESR, client thinks of the emotion → move the eyes to each position → the position that flags is the mode; have them hold it there for the correction. Shown facing the client — their own left is on your right.</p>
          <div className="grid grid-cols-3 gap-1">
            {EYE.map(e => (
              <div key={e.pos} className="border border-border p-1 bg-card">
                <p className="text-[7.5px] font-bold text-primary leading-tight">{e.pos}</p>
                <p className="text-[7.5px] font-semibold leading-tight">{e.label}</p>
                <p className="text-[7px] text-muted-foreground leading-tight">{e.sub}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Energy polarity + signs */}
        <div className="grid grid-cols-2 gap-1.5 mb-2">
          <div className="border border-border p-2 bg-muted/40">
            <p className="text-[8px] font-semibold uppercase tracking-[0.14em] text-primary mb-1">Energy in / out (fingers)</p>
            <p className="text-[7.5px] leading-tight"><strong>Left hand</strong> → energy out (−, pulling) · <strong>Right hand</strong> → energy in (+, producing). True for ~98% of people; the system tells you which the point wants.</p>
            <p className="text-[7.5px] leading-tight mt-1"><strong>Energy-out finger</strong> on the organ pulse point: left index or right middle.</p>
          </div>
          <div className="border border-border p-2 bg-muted/40">
            <p className="text-[8px] font-semibold uppercase tracking-[0.14em] text-primary mb-1">Signs of the shift</p>
            <p className="text-[7.5px] leading-tight">Yawning · Sighing · Swallowing · Gurgling · Salivation · Tearing · Deep breath. Wait for the parasympathetic out-breath, not the story.</p>
          </div>
        </div>

        {/* Credibility key */}
        <div className="p-2 border border-border bg-muted/40 mb-2">
          <p className="text-[7.5px] leading-tight"><strong className="text-primary">● Established:</strong> memory reconsolidation, HPA axis / allostatic load, parasympathetic out-breath as a real settling marker. <strong className="text-muted-foreground">◇ Traditional framework:</strong> ESR/Bennett points, five-element organ↔emotion map, organ pulse-point diagnosis, NLP eye-accessing cues, energy in/out polarity (kinesiology, TCM, NLP) — useful maps, not proven mechanisms.</p>
        </div>

        <div className="mt-2 pt-1 border-t border-border flex justify-between items-center">
          <p className="text-[7px] text-muted-foreground/70">© Functional Neuro Health · FNH Foundations · Licensed to enrolled members · not for redistribution</p>
          <p className="text-[7px] text-muted-foreground/70">Organ Points · p.2</p>
        </div>
      </div>

      <style>{`
        @media print {
          @page {
            size: A5 portrait;
            margin: 6mm;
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
