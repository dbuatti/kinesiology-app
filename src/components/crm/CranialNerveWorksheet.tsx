import { CRANIAL_NERVES } from '@/data/cranial-nerve-data';

interface NerveCheckGroup {
  left?: string[];
  right?: string[];
  midline?: string[];
}

const NERVE_CHECKS: Record<number, NerveCheckGroup> = {
  1: { left: ["Nostril"], right: ["Nostril"] },
  2: {
    left: ["Front", "Sup", "Inf", "Nasal", "Temp"],
    right: ["Front", "Sup", "Inf", "Nasal", "Temp"],
  },
  3: {
    left: ["Up", "Down", "Med"],
    right: ["Up", "Down", "Med"],
  },
  4: { left: ["D&I"], right: ["D&I"] },
  5: {
    left: ["V1", "V2", "V3", "Soft"],
    right: ["V1", "V2", "V3", "Soft"],
  },
  6: { left: ["Lat"], right: ["Lat"] },
  7: {
    left: ["Sq", "Loud"],
    right: ["Sq", "Loud"],
  },
  8: {
    left: ["Aud"],
    right: ["Aud"],
    midline: ["V:U", "V:D", "V:RL", "V:RR", "V:TL", "V:TR"],
  },
  9: { midline: ["Hum", "Swallow", "Taste"] },
  10: {
    left: ["Concha", "Hum", "Swallow", "Aaah"],
    right: ["Concha", "Hum", "Swallow", "Aaah"],
  },
  11: {
    left: ["Shrug", "Rot"],
    right: ["Shrug", "Rot"],
  },
  12: { midline: ["Out", "L", "R", "U", "D"] },
};

const Check = ({ className = "" }: { className?: string }) => (
  <span
    className={`inline-block w-[3.2mm] h-[3.2mm] shrink-0 rounded-[0.5mm] border-[0.4mm] border-slate-700 bg-white ${className}`}
  />
);

const CheckItem = ({ label }: { label: string }) => (
  <span className="inline-flex items-center gap-[1.2mm] text-[8.7pt] leading-none text-slate-800">
    <Check />
    {label}
  </span>
);

const CranialNerveWorksheet = () => {
  return (
    <div className="cn-sheet w-[297mm] mx-auto px-[8mm] py-[8mm] bg-white text-slate-900 font-sans print:shadow-none">
      {/* Header */}
      <div className="flex items-end justify-between gap-[6mm] border-b-2 border-indigo-700 pb-[1.6mm] mb-[2.6mm]">
        <div>
          <p className="text-[7pt] font-bold uppercase tracking-[0.2em] text-indigo-600">
            FNH Mastery · Clinical Worksheet
          </p>
          <h1 className="font-serif text-[21pt] font-bold leading-none tracking-tight text-indigo-950 mt-[0.8mm]">
            Cranial Nerve Log
          </h1>
          <p className="text-[8pt] font-semibold text-slate-600 mt-[0.7mm]">
            CN I–XII · Stimulus checks (L / R) · Clinical notes
          </p>
        </div>
        <div className="text-[8.2pt] font-semibold text-slate-700 flex items-end gap-[6mm]">
          <p className="flex items-baseline gap-[1.5mm]">
            Client <span className="inline-block w-[52mm] border-b border-slate-500" />
          </p>
          <p className="flex items-baseline gap-[1.5mm]">
            Date <span className="inline-block w-[30mm] border-b border-slate-500" />
          </p>
        </div>
      </div>

      {/* Table */}
      <table className="w-full border-collapse text-[9pt] leading-tight">
        <colgroup>
          <col style={{ width: '13%' }} />
          <col style={{ width: '7.5%' }} />
          <col style={{ width: '47.5%' }} />
          <col style={{ width: '32%' }} />
        </colgroup>
        <thead>
          <tr className="bg-indigo-50">
            <th className="border border-indigo-200 px-[1.5mm] py-[1.6mm] text-left text-[7.2pt] font-extrabold uppercase tracking-[0.06em] text-indigo-900">
              Nerve
            </th>
            <th className="border border-indigo-200 px-[1mm] py-[1.6mm] text-center text-[7.2pt] font-extrabold uppercase tracking-[0.06em] text-indigo-900">
              Inhib
            </th>
            <th className="border border-indigo-200 px-[1.5mm] py-[1.6mm] text-left text-[7.2pt] font-extrabold uppercase tracking-[0.06em] text-indigo-900">
              Stimulus checks (L / R)
            </th>
            <th className="border border-indigo-200 px-[1.5mm] py-[1.6mm] text-left text-[7.2pt] font-extrabold uppercase tracking-[0.06em] text-indigo-900">
              Clinical notes
            </th>
          </tr>
        </thead>
        <tbody>
          {CRANIAL_NERVES.map((nerve) => {
            const checks = NERVE_CHECKS[nerve.id] ?? {};
            const isLateralized = !!(checks.left?.length || checks.right?.length);

            return (
              <tr key={nerve.id} className="break-inside-avoid align-top">
                <td className="border border-indigo-200 px-[1.5mm] py-[1.8mm]">
                  <p className="text-[9.6pt] font-extrabold leading-none text-indigo-950">{nerve.name}</p>
                  <p className="mt-[0.8mm] text-[8.5pt] font-semibold leading-none text-slate-600">
                    {nerve.latinName}
                  </p>
                </td>

                <td className="border border-indigo-200 px-[1mm] py-[1.8mm]">
                  <div className="flex items-start justify-center gap-[1.6mm]">
                    {isLateralized ? (
                      <>
                        <span className="flex flex-col items-center gap-[0.5mm]">
                          <Check />
                          <span className="text-[6.2pt] font-bold leading-none text-slate-600">L</span>
                        </span>
                        <span className="flex flex-col items-center gap-[0.5mm]">
                          <Check />
                          <span className="text-[6.2pt] font-bold leading-none text-slate-600">R</span>
                        </span>
                      </>
                    ) : (
                      <Check />
                    )}
                  </div>
                </td>

                <td className="border border-indigo-200 px-[1.5mm] py-[1.8mm]">
                  {checks.midline && checks.midline.length > 0 && (
                    <div className="flex flex-wrap gap-x-[2.6mm] gap-y-[1mm]">
                      {checks.midline.map((check) => (
                        <CheckItem key={check} label={check} />
                      ))}
                    </div>
                  )}
                  {isLateralized && (
                    <div className="grid grid-cols-2 gap-x-[3mm]">
                      <div>
                        <p className="mb-[0.7mm] text-[6.4pt] font-bold uppercase tracking-[0.1em] text-indigo-600">
                          Left
                        </p>
                        <div className="flex flex-wrap gap-x-[2.2mm] gap-y-[1mm]">
                          {checks.left?.map((check) => (
                            <CheckItem key={check} label={check} />
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="mb-[0.7mm] text-[6.4pt] font-bold uppercase tracking-[0.1em] text-indigo-600">
                          Right
                        </p>
                        <div className="flex flex-wrap gap-x-[2.2mm] gap-y-[1mm]">
                          {checks.right?.map((check) => (
                            <CheckItem key={check} label={check} />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </td>

                <td className="border border-indigo-200 px-[1.5mm] py-[1.6mm]">
                  <div className="space-y-[4mm]">
                    <div className="border-b border-slate-300" />
                    <div className="border-b border-slate-300" />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Footer */}
      <div className="mt-[3mm] rounded-[1.5mm] border border-indigo-200 bg-indigo-50/70 px-[2.5mm] py-[2mm] flex items-start gap-[8mm]">
        <div>
          <h4 className="text-[6.6pt] font-bold uppercase tracking-[0.12em] text-indigo-600 mb-[1.1mm]">
            Priority logic
          </h4>
          <div className="flex items-center gap-[5mm] text-[7.6pt] font-bold text-indigo-950">
            <span className="inline-flex items-center gap-[1.2mm]">
              <Check /> Afferent (bottom-up)
            </span>
            <span className="inline-flex items-center gap-[1.2mm]">
              <Check /> Efferent (top-down)
            </span>
          </div>
        </div>
        <div className="flex-1">
          <p className="text-[6.6pt] font-bold uppercase tracking-[0.12em] text-indigo-600 mb-[1.1mm]">
            Primary correction applied
          </p>
          <div className="border-b border-slate-400 h-[4mm]" />
        </div>
        <div className="shrink-0 text-right text-[6.4pt] font-semibold uppercase tracking-[0.1em] text-slate-400 self-end">
          Resonance Clinical Infrastructure · A4
        </div>
      </div>

      <style>{`
        .cn-sheet { min-height: 210mm; }
        @media print {
          @page {
            size: A4 landscape;
            margin: 0;
          }
          body {
            background: white !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .cn-sheet {
            box-shadow: none !important;
            margin: 0 !important;
            min-height: 0 !important;
          }
        }
      `}</style>
    </div>
  );
};

export default CranialNerveWorksheet;
