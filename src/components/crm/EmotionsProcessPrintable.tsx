const STEPS = [
  { n: 1, t: 'Confirm the emotion (ESR)', d: 'Facilitated IM in the clear → client TLs the ESR. A change (5–10 s lag) = emotion present. Check priority + permission.' },
  { n: 2, t: 'Diagnose on the pulse points', d: 'Press the deep organ points; the one that flags names the emotion (table below). Don\'t state emotions aloud.' },
  { n: 3, t: 'Cross-check the organ\'s muscle', d: 'Client TLs the ESR while you test the organ\'s muscle (heart → vastus lateralis). It should lock.' },
  { n: 4, t: 'Current or historic, then context', d: 'State it; read the indicator. If historic, bracket the timeline to the year (often 5–8 yrs). Narrow to Self / Other / Work / Home / Identity. Permission.' },
  { n: 5, t: 'Eye position', d: 'Hold the ESR; client thinks of it and moves the eyes → the position that flags is the mode (list below). Hold it there.' },
  { n: 6, t: 'Correct', d: 'One hand on the ESR, energy-out finger on the organ pulse point. Client looks in the eye position and replays the scene + emotion.' },
  { n: 7, t: 'Wait for the release', d: 'Keep replaying until it shifts. A big parasympathetic out-breath / rib expansion marks it.' },
  { n: 8, t: 'Reassess', d: 'Hold ESR + think of the emotion → neutral · retest the organ\'s muscle (both sides) → holds.' },
];

const ORGANS = [
  { em: 'Hurt', el: 'Fire', org: 'Heart · Small intestine', pulse: 'Left 1st', muscle: 'Vastus lateralis' },
  { em: 'Anger', el: 'Wood', org: 'Liver · Gall bladder', pulse: 'Left 2nd', muscle: 'Pec major sternal' },
  { em: 'Fear', el: 'Water', org: 'Kidney · Bladder', pulse: 'Left 3rd', muscle: 'Psoas' },
  { em: 'Sadness', el: 'Metal', org: 'Lung · Large intestine', pulse: 'Right 1st', muscle: 'Posterior deltoid' },
  { em: 'Worry', el: 'Earth', org: 'Spleen · Stomach', pulse: 'Right 2nd', muscle: 'Middle trapezius' },
];

const EYES = [
  { pos: 'Up & Left', lab: 'Visual recall', sub: 'remembered images' },
  { pos: 'Level Left', lab: 'Auditory recall', sub: 'remembered sounds/words' },
  { pos: 'Down & Left', lab: 'Internal monologue', sub: 'self-talk / beliefs' },
  { pos: 'Up & Right', lab: 'Visual construct', sub: 'imagined images' },
  { pos: 'Level Right', lab: 'Auditory construct', sub: 'imagined sounds' },
  { pos: 'Down & Right', lab: 'Kinesthetic', sub: 'felt sense / body' },
];

const EmotionsProcessPrintable = () => {
  return (
    <div className="bg-card text-foreground font-sans print:bg-white">
      {/* ===== PAGE 1 — STEPS + REFERENCES (A4) ===== */}
      <div className="emotions-page w-[210mm] h-[297mm] mx-auto px-[13mm] py-[11mm] print:m-0 flex flex-col overflow-hidden">
        <div className="flex justify-between items-end pb-[2.5mm] mb-[4.5mm] border-b-2 border-blue-600">
          <div>
            <p className="text-[8.5pt] font-extrabold uppercase tracking-[0.22em] text-blue-600 mb-[1.2mm]">Emotions Process · Steps</p>
            <h1 className="text-[28pt] font-serif font-bold leading-none uppercase tracking-tight text-blue-950">The Sequence</h1>
          </div>
          <div className="text-[8pt] font-extrabold text-white bg-blue-700 px-[4.5mm] py-[1.8mm] rounded-full uppercase tracking-[0.14em]">Front</div>
        </div>

        <div className="flex flex-col gap-[4.2mm]">
          {STEPS.map(s => (
            <div key={s.n} className="flex items-start gap-[5mm]">
              <span className="shrink-0 w-[12.5mm] h-[12.5mm] rounded-full bg-blue-700 text-white text-[14.5pt] font-extrabold flex items-center justify-center">{s.n}</span>
              <div className="min-w-0">
                <p className="text-[15pt] font-extrabold leading-tight text-blue-900">{s.t}</p>
                <p className="text-[10.8pt] text-blue-800 leading-snug mt-[0.9mm]">{s.d}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-[6mm] grid grid-cols-[1.65fr_1fr] gap-[7mm]">
          <div>
            <p className="text-[9.3pt] font-extrabold uppercase tracking-[0.14em] text-blue-600 mb-[1.8mm]">Organs &amp; their emotions</p>
            <table className="w-full border-collapse text-[9.4pt]">
              <thead>
                <tr className="bg-blue-50">
                  <th className="border border-blue-100 px-[2mm] py-[1.3mm] text-left font-extrabold uppercase text-[8.4pt]">Emotion</th>
                  <th className="border border-blue-100 px-[2mm] py-[1.3mm] text-left font-extrabold uppercase text-[8.4pt]">Element</th>
                  <th className="border border-blue-100 px-[2mm] py-[1.3mm] text-left font-extrabold uppercase text-[8.4pt]">Organ(s)</th>
                  <th className="border border-blue-100 px-[2mm] py-[1.3mm] text-left font-extrabold uppercase text-[8.4pt]">Pulse</th>
                  <th className="border border-blue-100 px-[2mm] py-[1.3mm] text-left font-extrabold uppercase text-[8.4pt]">Muscle</th>
                </tr>
              </thead>
              <tbody>
                {ORGANS.map(o => (
                  <tr key={o.em}>
                    <td className="border border-blue-100 px-[2mm] py-[1.4mm] font-extrabold text-blue-900">{o.em}</td>
                    <td className="border border-blue-100 px-[2mm] py-[1.4mm]">{o.el}</td>
                    <td className="border border-blue-100 px-[2mm] py-[1.4mm]">{o.org}</td>
                    <td className="border border-blue-100 px-[2mm] py-[1.4mm]">{o.pulse}</td>
                    <td className="border border-blue-100 px-[2mm] py-[1.4mm]">{o.muscle}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <p className="text-[9.3pt] font-extrabold uppercase tracking-[0.14em] text-blue-600 mb-[1.8mm]">Eye positions (mode)</p>
            <div className="flex flex-col gap-[1.9mm]">
              {EYES.map(e => (
                <div key={e.pos} className="flex gap-[2.5mm] items-baseline">
                  <span className="shrink-0 w-[27mm] font-extrabold text-blue-700 text-[9.8pt]">{e.pos}</span>
                  <span className="font-bold text-blue-900 text-[9.8pt]">{e.lab} <span className="text-blue-800 text-[9.2pt]">— {e.sub}</span></span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-auto pt-[2.5mm] border-t border-blue-100 flex justify-between items-center">
          <p className="text-[6.9pt] text-muted-foreground uppercase tracking-[0.1em] font-semibold">© Functional Neuro Health · FNH Foundations · Licensed to enrolled members · not for redistribution</p>
          <p className="text-[6.9pt] text-muted-foreground uppercase tracking-[0.1em] font-semibold">Emotions Process · A4 · p.1</p>
        </div>
      </div>

      {/* ===== PAGE 2 — ORGAN PULSE POINTS (A4, image only) ===== */}
      <div className="emotions-page w-[210mm] h-[297mm] mx-auto px-[10mm] py-[10mm] print:m-0 print:p-0 mt-4 print:mt-0 flex flex-col overflow-hidden">
        <div className="relative flex-1 overflow-visible">
          <img src="/images/pulse-points.png" alt="Organ Pulse Points" className="absolute top-1/2 left-1/2 w-[230mm] h-auto -translate-x-1/2 -translate-y-1/2 rotate-90" />
        </div>
      </div>

      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 0;
          }
          body {
            background: white !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .emotions-page:first-of-type {
            page-break-after: always;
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
