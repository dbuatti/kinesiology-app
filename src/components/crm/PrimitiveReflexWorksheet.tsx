import { PRIMITIVE_REFLEXES } from '@/data/primitive-reflex-data';

const Check = ({ className = "" }: { className?: string }) => (
  <span
    className={`inline-block w-[3.2mm] h-[3.2mm] shrink-0 rounded-[0.5mm] border-[0.4mm] border-slate-700 bg-white ${className}`}
  />
);

const PrimitiveReflexWorksheet = () => {
  return (
    <div className="pr-sheet w-[297mm] mx-auto px-[8mm] py-[5mm] bg-white text-slate-900 font-sans print:shadow-none">
      {/* Header */}
      <div className="flex items-end justify-between gap-[6mm] border-b-2 border-indigo-700 pb-[1.2mm] mb-[2mm]">
        <div>
          <p className="text-[7pt] font-bold uppercase tracking-[0.2em] text-indigo-600">
            FNH Mastery · Clinical Worksheet
          </p>
          <h1 className="font-serif text-[18pt] font-bold leading-none tracking-tight text-indigo-950 mt-[0.8mm]">
            Primitive Reflex Log
          </h1>
          <p className="text-[7.6pt] font-semibold text-slate-600 mt-[0.5mm]">
            Foundational OS · Stimulus, inhibition pattern &amp; clinical notes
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
      <table className="w-full border-collapse text-[7.1pt] leading-[1.22]">
        <colgroup>
          <col style={{ width: '14%' }} />
          <col style={{ width: '7%' }} />
          <col style={{ width: '46%' }} />
          <col style={{ width: '33%' }} />
        </colgroup>
        <thead>
          <tr className="bg-indigo-50">
            <th className="border border-indigo-200 px-[1.5mm] py-[0.9mm] text-left text-[6.4pt] font-extrabold uppercase tracking-[0.06em] text-indigo-900">
              Reflex
            </th>
            <th className="border border-indigo-200 px-[1mm] py-[0.9mm] text-center text-[6.4pt] font-extrabold uppercase tracking-[0.06em] text-indigo-900">
              Inhib
            </th>
            <th className="border border-indigo-200 px-[1.5mm] py-[0.9mm] text-left text-[6.4pt] font-extrabold uppercase tracking-[0.06em] text-indigo-900">
              Stimulus &amp; inhibition pattern
            </th>
            <th className="border border-indigo-200 px-[1.5mm] py-[0.9mm] text-left text-[6.4pt] font-extrabold uppercase tracking-[0.06em] text-indigo-900">
              Clinical notes / observations
            </th>
          </tr>
        </thead>
        <tbody>
          {PRIMITIVE_REFLEXES.map((reflex) => (
            <tr key={reflex.id} className="break-inside-avoid align-top">
              <td className="border border-indigo-200 px-[1.3mm] py-[0.85mm]">
                <p className="text-[7.9pt] font-extrabold leading-[1.15] text-indigo-950">{reflex.name}</p>
                <p className="mt-[0.6mm] text-[5.6pt] font-bold uppercase tracking-[0.1em] text-indigo-600">
                  {reflex.category}
                </p>
              </td>

              <td className="border border-indigo-200 px-[1mm] py-[0.85mm]">
                <div className="flex items-start justify-center gap-[1.6mm]">
                  {reflex.isLateralized ? (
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

              <td className="border border-indigo-200 px-[1.3mm] py-[0.85mm]">
                <p className="text-[7.1pt] leading-[1.22] text-slate-700">
                  <span className="font-bold uppercase tracking-[0.05em] text-indigo-700 text-[6pt] mr-[1.2mm]">
                    Stim
                  </span>
                  {reflex.stimulus}
                </p>
                <p className="mt-[1mm] text-[7.1pt] leading-[1.22] text-slate-800">
                  <span className="font-bold uppercase tracking-[0.05em] text-indigo-700 text-[6pt] mr-[1.2mm]">
                    Pattern
                  </span>
                  {reflex.inhibitionPattern}
                </p>
              </td>

              <td className="border border-indigo-200 px-[1.5mm] py-[1.6mm]">
                <div className="space-y-[2.2mm]">
                  <div className="border-b border-slate-300" />
                  <div className="border-b border-slate-300" />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Footer */}
      <div className="mt-[1.6mm] rounded-[1.5mm] border border-indigo-200 bg-indigo-50/70 px-[2.5mm] py-[1.2mm] grid grid-cols-[1.1fr_1fr] gap-[6mm]">
        <div>
          <h4 className="text-[6pt] font-bold uppercase tracking-[0.12em] text-indigo-600 mb-[0.7mm]">
            Fractal logic
          </h4>
          <div className="grid grid-cols-2 gap-x-[4mm] gap-y-[0.8mm] text-[7pt] font-bold text-indigo-950">
            <p>• Fear Paralysis → Moro → Startle</p>
            <p>• ATNR → Babinski → Palmar</p>
            <p>• Rooting → Sucking</p>
            <p>• TLR → ATNR → STNR</p>
          </div>
        </div>
        <div>
          <p className="text-[6pt] font-bold uppercase tracking-[0.12em] text-indigo-600 mb-[0.7mm]">
            Primary correction &amp; integration plan
          </p>
          <div className="border-b border-slate-400 h-[3.2mm]" />
          <div className="border-b border-slate-400 h-[3.2mm] mt-[1.5mm]" />
        </div>
      </div>

      <div className="mt-[1.2mm] border-t border-indigo-100 pt-[0.7mm] flex justify-between items-center text-[5.8pt] font-semibold uppercase tracking-[0.1em] text-slate-400">
        <span>Resonance Clinical Infrastructure · Primitive Reflex Log</span>
        <span>FNH Mastery · A4</span>
      </div>

      <style>{`
        .pr-sheet { min-height: 210mm; }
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
          .pr-sheet {
            box-shadow: none !important;
            margin: 0 !important;
            min-height: 0 !important;
          }
        }
      `}</style>
    </div>
  );
};

export default PrimitiveReflexWorksheet;
