import { cn } from '@/lib/utils';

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
      {/* ===== PAGE 1 — STEPS ===== */}
      <div className="emotions-page w-full max-w-[142mm] mx-auto p-3 print:p-0 print:max-w-none flex flex-col min-h-[200mm]">
        <div className="border-b-2 border-blue-700 pb-1 mb-3 flex justify-between items-end">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-blue-600 mb-0.5">Emotions Process · Steps</p>
            <h1 className="text-[22px] font-serif font-bold tracking-tight leading-none uppercase text-blue-900">The Sequence</h1>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-blue-700">Front</p>
          </div>
        </div>

        <div className="flex-1 flex flex-col justify-between gap-2">
          {STEPS.map(s => (
            <div key={s.n} className="flex gap-3 items-start">
              <span className="shrink-0 w-[34px] h-[34px] rounded-full bg-blue-700 text-white text-[16px] font-bold flex items-center justify-center shadow-md">{s.n}</span>
              <div className="min-w-0">
                <p className="text-[14px] font-bold leading-tight text-blue-900">{s.t}</p>
                <p className="text-[11px] text-blue-800 leading-snug mt-0.5">{s.d}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 pt-1 border-t border-blue-100 flex justify-between items-center">
          <p className="text-[8px] text-muted-foreground/75 uppercase tracking-[0.12em]">© Functional Neuro Health · FNH Foundations · Licensed to enrolled members · not for redistribution</p>
          <p className="text-[8px] text-muted-foreground/75 uppercase tracking-[0.12em]">Emotions Process · p.1</p>
        </div>
      </div>

      {/* page break */}
      <div className="hidden print:block" style={{ pageBreakAfter: 'always' }} />

      {/* ===== PAGE 2 — ORGAN PULSE POINTS ===== */}
      <div className="emotions-page w-full max-w-[142mm] mx-auto p-3 print:p-0 print:max-w-none mt-4 print:mt-0 flex flex-col min-h-[200mm]">
        <div className="border-b-2 border-blue-700 pb-1 mb-2 flex justify-between items-end">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-blue-600 mb-0.5">FNH Foundations · Part 4</p>
            <h1 className="text-[22px] font-serif font-bold tracking-tight leading-none uppercase text-blue-900">Organ Pulse Points</h1>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-blue-700">Back</p>
          </div>
        </div>

        <div className="relative w-full h-[190mm] overflow-hidden mx-auto">
          <img src="/images/pulse-points.png" alt="Organ Pulse Points" className="absolute top-1/2 left-1/2 w-[173mm] h-auto -translate-x-1/2 -translate-y-1/2 rotate-90" />
        </div>

        <div className="mt-1.5 pt-1 border-t border-blue-100 flex justify-between items-center">
          <p className="text-[8px] text-muted-foreground/75 uppercase tracking-[0.12em]">© Functional Neuro Health · FNH Foundations · Licensed to enrolled members · not for redistribution</p>
          <p className="text-[8px] text-muted-foreground/75 uppercase tracking-[0.12em]">Organ Points · p.2</p>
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