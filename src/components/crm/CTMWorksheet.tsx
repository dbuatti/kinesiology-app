const NODES = [
  {
    group: "Head",
    name: "Cerebellum",
    location: "GV16 / head",
    cue: "Motor memory & coordination; structural / movement patterns.",
  },
  {
    group: "Head",
    name: "Sphenoid",
    location: "Temple (R or L)",
    cue: "Pituitary, mood & hormonal patterns — lateralise.",
  },
  {
    group: "Head",
    name: "Thalamus",
    location: "Occipitalis (posterior skull)",
    cue: "Sensory relay; chronic pain & central sensitisation.",
  },
  {
    group: "Head",
    name: "CN1 / Olfactory",
    location: "Between the eyebrows",
    cue: "Direct limbic route; smell triggers (avoid strong oils).",
  },
  {
    group: "Body",
    name: "Thymus",
    location: "Below clavicles, sternum",
    cue: "Immune memory; autoimmune & inflammatory patterns.",
  },
  {
    group: "Body",
    name: "Left Thoracic Duct / Cisterna Chyli",
    location: "Middle lymphatic zone, below sternum",
    cue: "Lymphatic drainage & stagnation patterns.",
  },
  {
    group: "Body",
    name: "Umbilicus",
    location: "Navel",
    cue: "Earliest cellular memory; deep constitutional patterns.",
  },
];

const SYSTEMS = [
  {
    name: "Heart-Wall Emotions",
    cue: "Emotion + organ–muscle pair",
    isNew: false,
  },
  {
    name: "Brain Zones / Cranial Nerves",
    cue: "Cortical & subcortical zones, CN I–XII",
    isNew: false,
  },
  {
    name: "Organs / Glands",
    cue: "Wrist pulses — L / R, deep & light",
    isNew: false,
  },
  {
    name: "Joints (Axial & Appendicular)",
    cue: "Spine first, then peripheral; L / R + level",
    isNew: false,
  },
  {
    name: "Cranial Sutures",
    cue: "Sagittal, coronal, lambdoidal, squamous + minor",
    isNew: false,
  },
  {
    name: "Fascia",
    cue: "Bilateral PSIS → ASIS swipe",
    isNew: true,
  },
  {
    name: "Meridians",
    cue: "Yuan (source) or alarm points",
    isNew: true,
  },
];

const Check = ({ className = "" }: { className?: string }) => (
  <span
    className={`inline-block w-[3.1mm] h-[3.1mm] shrink-0 rounded-[0.5mm] border-[0.4mm] border-slate-700 bg-white ${className}`}
  />
);

const StepTitle = ({ n, title }: { n: number; title: string }) => (
  <div className="flex items-center gap-[2mm] mb-[1.4mm]">
    <span className="w-[6mm] h-[6mm] rounded-full bg-indigo-700 text-white text-[9pt] font-extrabold flex items-center justify-center shrink-0">
      {n}
    </span>
    <h2 className="text-[11.5pt] font-extrabold leading-tight text-indigo-950">{title}</h2>
  </div>
);

const CTMWorksheet = () => {
  return (
    <div className="ctm-sheet w-[210mm] min-h-[297mm] print:min-h-0 mx-auto px-[9mm] py-[6.5mm] bg-white text-slate-900 font-sans flex flex-col print:shadow-none">
      {/* Header */}
      <div className="flex items-end justify-between gap-[4mm] border-b-2 border-indigo-700 pb-[1.5mm] mb-[2.4mm]">
        <div className="min-w-0">
          <p className="text-[7pt] font-bold uppercase tracking-[0.2em] text-indigo-600">
            FNH Mastery · Clinical Worksheet
          </p>
          <h1 className="font-serif text-[20pt] font-bold leading-none tracking-tight text-indigo-950 mt-[0.8mm]">
            Cellular Tissue Memory (CTM)
          </h1>
        </div>
        <div className="text-[8pt] font-semibold text-slate-700 text-right shrink-0">
          <p className="flex items-baseline justify-end gap-[1.5mm]">
            Client <span className="inline-block w-[42mm] border-b border-slate-500" />
          </p>
          <p className="flex items-baseline justify-end gap-[1.5mm] mt-[1.6mm]">
            Date <span className="inline-block w-[27mm] border-b border-slate-500" />
          </p>
        </div>
      </div>

      {/* Intro */}
      <div className="mb-[2.4mm] rounded-[1.5mm] border border-indigo-200 bg-indigo-50 px-[3mm] py-[1.8mm]">
        <p className="text-[8pt] leading-snug text-indigo-950">
          <strong>Two uses:</strong> <strong>bulletproof a correction</strong> you just made — TL the
          corrected area, then run the screen — or when you don&apos;t know what to do next,{" "}
          <strong>run it clear</strong> and let the body surface its highest priority.
        </p>
        <p className="text-[7.4pt] leading-snug text-indigo-900 mt-[0.8mm]">
          Screen (left limbic + inhalation + insula) → one primary memory node → three systems →
          correct the whole stack together and calibrate down.{" "}
          <strong>Hold the premise honestly:</strong> neurotag and interoceptive science is
          established; tissue memory is a powerful clinical model, not settled science.
        </p>
      </div>

      {/* Row 1 — Steps 1 & 2 */}
      <div className="grid grid-cols-2 gap-[3mm] mb-[3mm]">
        {/* Step 1 */}
        <section className="border border-indigo-200 rounded-[2mm] p-[2.8mm] flex flex-col">
          <StepTitle n={1} title="The screen" />
          <p className="text-[8pt] leading-snug text-slate-700">
            Three things held together simultaneously. If it inhibits a strong indicator, there is a
            CTM stack to work.
          </p>

          <div className="grid grid-cols-3 gap-[1.4mm] mt-[2mm]">
            {[
              { name: "Left Limbic", desc: "Past-threat memory; injuries & threat events" },
              { name: "Inhalation", desc: "SNS response; the in-breath couples with stress" },
              { name: "Insula", desc: "Homeostatic centre; interoception" },
            ].map((item) => (
              <div key={item.name} className="border border-slate-300 rounded-[1mm] p-[1.4mm]">
                <div className="flex items-center gap-[1mm] mb-[0.6mm]">
                  <Check />
                  <span className="text-[7.8pt] font-bold leading-none">{item.name}</span>
                </div>
                <p className="text-[6.9pt] leading-tight text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-[1.8mm] space-y-[1.2mm] text-[7.8pt] text-slate-800">
            <div className="flex items-center gap-[1.4mm]">
              <Check />
              <span className="font-semibold">Clear</span>
              <span className="text-slate-600">— no reference point</span>
              <span className="ml-auto flex items-center gap-[1.2mm]">
                <Check />
                <span className="font-semibold">Targeted</span>
                <span className="text-slate-600">→ TL</span>
                <span className="inline-block w-[17mm] border-b border-slate-500 h-[3mm]" />
              </span>
            </div>
            <p className="text-[7.2pt] leading-snug text-slate-600">
              Localise insula: stroke arm hairs on the opposite side, or stroke eyebrows outside →
              inward (circle L / R).
            </p>
            <div className="flex items-center gap-[4mm] pt-[0.4mm] text-[7.8pt]">
              <span className="flex items-center gap-[1.2mm]">
                <Check />
                <span className="font-semibold">Inhibits</span>
                <span className="text-slate-600">→ stack to work</span>
              </span>
              <span className="flex items-center gap-[1.2mm]">
                <Check />
                <span className="font-semibold">No inhibit</span>
                <span className="text-slate-600">→ no CTM layer</span>
              </span>
            </div>
            <div className="pt-[1.4mm]">
              <p className="text-[6.6pt] font-bold uppercase tracking-[0.12em] text-slate-500 mb-[1.4mm]">
                Context / notes
              </p>
              <div className="space-y-[3.2mm]">
                <div className="border-b border-slate-400" />
                <div className="border-b border-slate-400" />
                <div className="border-b border-slate-400" />
              </div>
            </div>
          </div>

          <div className="mt-auto pt-[2mm]">
            <div className="rounded-[1mm] border border-amber-300 bg-amber-50 px-[2mm] py-[1.4mm] flex items-start gap-[1.5mm]">
              <span className="text-[8pt] font-extrabold text-amber-700 leading-none mt-[0.3mm]">!</span>
              <p className="text-[7.1pt] leading-snug text-amber-900">
                <strong>Work inside the 5–10 second indicator lag.</strong> Once the screen opens the
                file, move immediately: find the node and the systems inside that window. If about
                30 seconds pass, the file has closed — re-activate and re-open. Re-screen after
                correcting.
              </p>
            </div>
          </div>
        </section>

        {/* Step 2 */}
        <section className="border border-indigo-200 rounded-[2mm] p-[2.8mm] flex flex-col">
          <StepTitle n={2} title="Find the primary memory node" />
          <p className="text-[8pt] leading-snug text-slate-700">
            A memory node is the &ldquo;server&rdquo; where the file lives. Circuit-locate or
            thought-localise <strong>one primary node</strong>. The client holds it with their hand
            so every system you find next reads off that node.
          </p>

          {(["Head", "Body"] as const).map((group) => (
            <div key={group} className="mt-[1.8mm]">
              <p className="text-[6.6pt] font-bold uppercase tracking-[0.14em] text-indigo-600 mb-[0.8mm]">
                {group} nodes
              </p>
              <div className="space-y-[1.1mm]">
                {NODES.filter((n) => n.group === group).map((node) => (
                  <div key={node.name} className="flex items-start gap-[1.4mm]">
                    <Check className="mt-[0.7mm]" />
                    <div className="min-w-0">
                      <p className="text-[7.9pt] leading-tight">
                        <span className="font-bold">{node.name}</span>{" "}
                        <span className="text-[7pt] font-semibold text-indigo-700">
                          · {node.location}
                        </span>
                      </p>
                      <p className="text-[6.9pt] leading-tight text-slate-600">{node.cue}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

          <p className="mt-[1.8mm] text-[6.7pt] leading-snug text-slate-500">
            2026 refinement: 7 core nodes. Diaphragm and SCM are kept in the back pocket — valid
            anatomy, but hard to isolate as the primary node.
          </p>
        </section>
      </div>

      {/* Row 2 — Steps 3 & 4 */}
      <div className="grid grid-cols-2 gap-[3mm] mb-[3mm]">
        {/* Step 3 */}
        <section className="border border-indigo-200 rounded-[2mm] p-[2.8mm] flex flex-col">
          <StepTitle n={3} title="Find the 3 systems / circuits" />
          <p className="text-[8pt] leading-snug text-slate-700">
            With the node held, scan the connected systems — take the <strong>top three only</strong>.
            Record the specific finding for each system below.
          </p>

          <div className="mt-[1.8mm] space-y-[1.15mm]">
            {SYSTEMS.map((sys) => (
              <div key={sys.name} className="flex items-start gap-[1.4mm]">
                <Check className="mt-[0.4mm]" />
                <p className="text-[7.9pt] leading-tight">
                  <span className="font-bold">{sys.name}</span>
                  {sys.isNew && (
                    <span className="ml-[1.2mm] inline-block rounded-[0.6mm] bg-indigo-100 px-[1mm] py-[0.15mm] text-[5.9pt] font-bold uppercase tracking-[0.08em] text-indigo-700 align-middle">
                      New 2026
                    </span>
                  )}{" "}
                  <span className="text-[7pt] text-slate-600">— {sys.cue}</span>
                </p>
              </div>
            ))}
          </div>

          <div className="mt-auto pt-[2.2mm] space-y-[2mm]">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-end gap-[1.6mm]">
                <span className="text-[8pt] font-extrabold text-indigo-700 leading-none pb-[0.4mm]">
                  S{i}
                </span>
                <span className="flex-1 border-b border-slate-500 h-[4.4mm]" />
              </div>
            ))}
          </div>
        </section>

        {/* Step 4 */}
        <section className="border border-indigo-200 rounded-[2mm] p-[2.8mm] flex flex-col">
          <StepTitle n={4} title="The correction" />
          <p className="text-[8pt] leading-snug text-slate-700">
            You have now built a stack: the screen, one node, three systems. Re-activate all of it
            together, then calibrate the system down.
          </p>

          <div className="mt-[1.8mm] rounded-[1mm] border border-indigo-200 bg-indigo-50 px-[2mm] py-[1.4mm] flex items-center justify-center gap-[1.2mm] text-[7.8pt] font-bold text-indigo-950 flex-wrap">
            <span>Screen</span>
            <span className="text-indigo-400">+</span>
            <span>Node</span>
            <span className="text-indigo-400">+</span>
            <span>S1</span>
            <span className="text-indigo-400">+</span>
            <span>S2</span>
            <span className="text-indigo-400">+</span>
            <span>S3</span>
            <span className="text-[7pt] font-semibold text-indigo-700 ml-[1mm]">
              — all together
            </span>
          </div>

          <ol className="mt-[1.8mm] space-y-[1.3mm]">
            {[
              "Re-activate the screen (Limbic + Inhale + Insula) + the primary node (client holds it) + the 3 systems — all together.",
              "Deliberately raise the charge (\u201cshow what\u2019s wrong\u201d).",
              "Calibrate down into parasympathetic — rocking, tapping, or tuning fork. That is where healing lands.",
              "Re-screen off the same pathway. Deep patterns often need two or three passes; write as you go.",
            ].map((text, i) => (
              <li key={i} className="flex items-start gap-[1.5mm]">
                <span className="w-[4.4mm] h-[4.4mm] rounded-full bg-indigo-100 text-indigo-800 text-[7pt] font-extrabold flex items-center justify-center shrink-0 mt-[0.1mm]">
                  {i + 1}
                </span>
                <span className="text-[7.7pt] leading-snug text-slate-800">{text}</span>
              </li>
            ))}
          </ol>

          <div className="mt-auto pt-[2.2mm]">
            <div className="rounded-[1mm] border border-slate-300 bg-slate-50 px-[2mm] py-[1.4mm]">
              <p className="text-[6.5pt] font-bold uppercase tracking-[0.12em] text-slate-500 mb-[0.6mm]">
                Clinical notes format
              </p>
              <p className="text-[8pt] font-bold leading-snug text-indigo-900">
                [Pathway] — CTM — [Node] + [S1] + [S2] + [S3]
              </p>
              <p className="text-[6.9pt] leading-snug text-slate-600 mt-[0.5mm]">
                e.g. Sacral Distortion — CTM — Umbilicus + Stomach + Pons + T8
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Session log */}
      <section className="flex flex-col">
        <div className="flex items-baseline justify-between gap-[4mm] mb-[1.2mm]">
          <h2 className="text-[11.5pt] font-extrabold text-indigo-950">
            Session log — write as you go
          </h2>
          <p className="text-[7pt] text-slate-600">
            Expect multiple layers for longstanding presentations — re-screen after each correction.
          </p>
        </div>
        <table className="w-full border-collapse text-[7.6pt]">
          <thead>
            <tr className="bg-indigo-50">
              <th className="border border-indigo-200 px-[1.2mm] py-[1mm] w-[8mm] text-center font-extrabold text-indigo-900">
                Pass
              </th>
              <th className="border border-indigo-200 px-[1.2mm] py-[1mm] w-[22%] text-left font-extrabold text-indigo-900">
                Pathway / target screened off
              </th>
              <th className="border border-indigo-200 px-[1.2mm] py-[1mm] w-[21%] text-left font-extrabold text-indigo-900">
                Primary node
              </th>
              <th className="border border-indigo-200 px-[1.2mm] py-[1mm] text-left font-extrabold text-indigo-900">
                S1 · S2 · S3
              </th>
              <th className="border border-indigo-200 px-[1.2mm] py-[1mm] w-[24%] text-left font-extrabold text-indigo-900">
                Correction, calibration &amp; retest
              </th>
            </tr>
          </thead>
          <tbody>
            {[1, 2, 3, 4].map((pass) => (
              <tr key={pass} className="break-inside-avoid">
                <td className="border border-indigo-200 h-[8.6mm] text-center align-middle text-[8pt] font-bold text-slate-500">
                  {pass}
                </td>
                <td className="border border-indigo-200" />
                <td className="border border-indigo-200" />
                <td className="border border-indigo-200" />
                <td className="border border-indigo-200" />
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Footer */}
      <footer className="mt-auto pt-[2.4mm]">
        <div className="border-t border-indigo-100 pt-[1mm] flex justify-between items-center text-[6.4pt] font-semibold uppercase tracking-[0.1em] text-slate-400">
          <span>Resonance Clinical Infrastructure · CTM Worksheet · 2026 revision</span>
          <span>FNH Mastery · A4</span>
        </div>
      </footer>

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
          .ctm-sheet {
            box-shadow: none !important;
            margin: 0 !important;
          }
        }
      `}</style>
    </div>
  );
};

export default CTMWorksheet;
