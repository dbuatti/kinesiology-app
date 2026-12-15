import { VAGUS_ASSOCIATIONS } from "@/data/vagus-data";

const LOVETT_PAIRS = [
  ["C1", "L5"],
  ["C2", "L4"],
  ["C3", "L3"],
  ["C4", "L2"],
  ["C5", "L1"],
  ["C6", "T12"],
  ["C7", "T11"],
  ["T1", "T10"],
  ["T2", "T9"],
  ["T3", "T8"],
  ["T4", "T7"],
  ["T5", "T6"],
];

const ROWS = VAGUS_ASSOCIATIONS.map((a) => {
  const partner = VAGUS_ASSOCIATIONS.find((p) => p.spinalSegment === a.reciprocatingSegment);
  return {
    ...a,
    partnerMuscle: partner?.muscle ?? "—",
    partnerOrgan: partner?.organ ?? "—",
  };
}).sort((a, b) => a.organ.localeCompare(b.organ) || a.muscle.localeCompare(b.muscle));

const Check = ({ className = "" }: { className?: string }) => (
  <span
    className={`inline-block w-[3mm] h-[3mm] shrink-0 rounded-[0.5mm] border-[0.4mm] border-slate-700 bg-white ${className}`}
  />
);

const LovettBrotherWorksheet = () => {
  return (
    <div className="lovett-sheet w-[210mm] mx-auto px-[9mm] pt-[5mm] pb-[4mm] bg-white text-slate-900 font-sans flex flex-col print:shadow-none">
      {/* Header */}
      <div className="flex items-end justify-between gap-[4mm] border-b-2 border-indigo-700 pb-[1.5mm] mb-[2.2mm]">
        <div className="min-w-0">
          <p className="text-[7pt] font-bold uppercase tracking-[0.2em] text-indigo-600">
            FNH Mastery · Clinical Worksheet
          </p>
          <h1 className="font-serif text-[20pt] font-bold leading-none tracking-tight text-indigo-950 mt-[0.8mm]">
            Lovett-Brother Muscle &amp; Organ Associations
          </h1>
        </div>
        <div className="text-[8pt] font-semibold text-slate-700 text-right shrink-0">
          <p className="flex items-baseline justify-end gap-[1.5mm]">
            Client <span className="inline-block w-[38mm] border-b border-slate-500" />
          </p>
          <p className="flex items-baseline justify-end gap-[1.5mm] mt-[1.6mm]">
            Date <span className="inline-block w-[23mm] border-b border-slate-500" />
          </p>
        </div>
      </div>

      {/* Protocol / how to use */}
      <div className="mb-[2.2mm] rounded-[1.5mm] border border-indigo-200 bg-indigo-50 px-[3mm] py-[1.8mm] grid grid-cols-[1.35fr_1fr] gap-[3mm]">
        <div>
          <p className="text-[6.6pt] font-bold uppercase tracking-[0.14em] text-indigo-600 mb-[0.7mm]">
            Quick cross-check — ESR + organ muscle
          </p>
          <p className="text-[8.3pt] leading-snug text-indigo-950">
            <strong>Client TLs the ESR while you test the organ&rsquo;s muscle — it should lock</strong>{" "}
            (e.g. Heart → Vastus Lateralis). Diagnose the organ on the deep pulse points first; the
            one that flags names the organ/emotion — don&rsquo;t state emotions aloud.
          </p>
        </div>
        <div className="border-l border-indigo-200 pl-[2.5mm]">
          <p className="text-[6.6pt] font-bold uppercase tracking-[0.14em] text-indigo-600 mb-[0.7mm]">
            Reassess &amp; Lovett-Brother rule
          </p>
          <p className="text-[7.9pt] leading-snug text-indigo-900">
            Hold ESR + think of the emotion → neutral · retest the organ&rsquo;s muscle (both
            sides) → holds. Spinal segments work in pairs — fixation at one end often creates a
            compensatory dysfunction at the partner (e.g. C1 ↔ L5).
          </p>
        </div>
      </div>

      {/* Lookup table */}
      <table className="w-full border-collapse text-[8.3pt] leading-tight">
        <colgroup>
          <col style={{ width: "16%" }} />
          <col style={{ width: "23%" }} />
          <col style={{ width: "5.5%" }} />
          <col style={{ width: "34.5%" }} />
          <col style={{ width: "21%" }} />
        </colgroup>
        <thead>
          <tr className="bg-indigo-50">
            <th className="border border-indigo-200 px-[1.5mm] py-[1.3mm] text-left font-extrabold uppercase tracking-[0.04em] text-[7pt] text-indigo-900">
              Organ / Gland
            </th>
            <th className="border border-indigo-200 px-[1.5mm] py-[1.3mm] text-left font-extrabold uppercase tracking-[0.04em] text-[7pt] text-indigo-900">
              Muscle to test
            </th>
            <th className="border border-indigo-200 px-[1mm] py-[1.3mm] text-center font-extrabold uppercase tracking-[0.04em] text-[7pt] text-indigo-900">
              Level
            </th>
            <th className="border border-indigo-200 px-[1.5mm] py-[1.3mm] text-left font-extrabold uppercase tracking-[0.04em] text-[7pt] text-indigo-900">
              Lovett-Brother partner · segment · muscle · organ
            </th>
            <th className="border border-indigo-200 px-[1.5mm] py-[1.3mm] text-left font-extrabold uppercase tracking-[0.04em] text-[7pt] text-indigo-900">
              TL ESR → locks?
            </th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={`${row.spinalSegment}-${row.muscle}`} className="break-inside-avoid">
              <td className="border border-indigo-200 px-[1.5mm] py-[1.6mm] align-top font-extrabold text-indigo-950">
                {row.organ}
              </td>
              <td className="border border-indigo-200 px-[1.5mm] py-[1.6mm] align-top font-semibold text-slate-800">
                {row.muscle}
              </td>
              <td className="border border-indigo-200 px-[1mm] py-[1.6mm] align-top text-center font-extrabold text-indigo-700">
                {row.spinalSegment}
              </td>
              <td className="border border-indigo-200 px-[1.5mm] py-[1.6mm] align-top text-slate-700">
                <span className="font-extrabold text-indigo-700">{row.reciprocatingSegment}</span>
                <span className="text-slate-400"> · </span>
                <span className="font-semibold">{row.partnerMuscle}</span>
                <span className="text-slate-400"> · </span>
                <span className="text-slate-600">{row.partnerOrgan}</span>
              </td>
              <td className="border border-indigo-200 px-[1.5mm] py-[1.6mm] align-top">
                <span className="inline-flex items-center gap-[1.2mm] text-[7.8pt] font-semibold text-slate-700">
                  <Check /> L
                  <Check className="ml-[1.2mm]" /> R
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Lovett pair at a glance */}
      <div className="mt-[2.4mm] rounded-[1.5mm] border border-indigo-200 bg-indigo-50/70 px-[2.5mm] py-[1.8mm]">
        <p className="text-[6.6pt] font-bold uppercase tracking-[0.14em] text-indigo-600 mb-[1.1mm]">
          Lovett-Brother spinal pairs at a glance
        </p>
        <div className="flex flex-wrap gap-x-[3mm] gap-y-[1mm] text-[8.2pt] font-bold text-indigo-950">
          {LOVETT_PAIRS.map(([a, b]) => (
            <span key={a} className="whitespace-nowrap">
              {a} <span className="font-normal text-indigo-400">↔</span> {b}
            </span>
          ))}
        </div>
      </div>

      {/* Session notes */}
      <div className="mt-[2.4mm]">
        <p className="text-[6.6pt] font-bold uppercase tracking-[0.14em] text-indigo-600 mb-[1.2mm]">
          Session notes
        </p>
        <div className="space-y-[5mm]">
          <div className="border-b border-slate-400" />
          <div className="border-b border-slate-400" />
          <div className="border-b border-slate-400" />
        </div>
      </div>

      <div className="mt-[2.4mm] border-t border-indigo-100 pt-[1mm] flex justify-between items-center text-[6.4pt] font-semibold uppercase tracking-[0.1em] text-slate-400">
        <span>Resonance Clinical Infrastructure · Lovett-Brother Worksheet · Association data: vagus-data.ts</span>
        <span>FNH Mastery · A4</span>
      </div>

      <style>{`
        .lovett-sheet { min-height: 297mm; }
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
          .lovett-sheet {
            box-shadow: none !important;
            margin: 0 !important;
            min-height: 0 !important;
          }
        }
      `}</style>
    </div>
  );
};

export default LovettBrotherWorksheet;
