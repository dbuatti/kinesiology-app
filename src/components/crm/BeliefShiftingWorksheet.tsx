const PROMPTS = [
  "I am alone",
  "I am unsafe",
  "I am bad",
  "I am not good enough",
  "I am not worthy",
  "I am unlovable",
  "I am powerless / I have no control",
  "I am broken / something is wrong with me",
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

const BeliefShiftingWorksheet = () => {
  return (
    <div className="belief-sheet w-[210mm] mx-auto px-[9mm] pt-[4.8mm] pb-[3mm] bg-white text-slate-900 font-sans flex flex-col print:shadow-none">
      {/* Header */}
      <div className="flex items-end justify-between gap-[4mm] border-b-2 border-indigo-700 pb-[1.5mm] mb-[1.9mm]">
        <div className="min-w-0">
          <p className="text-[7pt] font-bold uppercase tracking-[0.2em] text-indigo-600">
            FNH Mastery · Psych Alchemy Part 3 · Clinical Worksheet
          </p>
          <h1 className="font-serif text-[20pt] font-bold leading-none tracking-tight text-indigo-950 mt-[0.8mm]">
            Belief Shifting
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

      {/* Standing pre-step */}
      <div className="mb-[1.9mm] rounded-[1.5mm] border border-indigo-200 bg-indigo-50 px-[3mm] py-[1.8mm] grid grid-cols-[1.55fr_1fr] gap-[3mm]">
        <div>
          <p className="text-[6.6pt] font-bold uppercase tracking-[0.14em] text-indigo-600 mb-[0.7mm]">
            Standing pre-step — every process, every time
          </p>
          <p className="text-[7.4pt] leading-snug text-indigo-950">
            &ldquo;Close your eyes. Soften the back of your neck and let your shoulders drop. Let
            your jaw go — teeth apart, tongue soft. Let your eyes soften behind the lids, like
            they&rsquo;re resting back in your head. Now relax your brain, consciously — let it go
            soft and heavy. Good. Now bring your attention down into the body.&rdquo;
          </p>
        </div>
        <div className="border-l border-indigo-200 pl-[2.5mm]">
          <p className="text-[6.6pt] font-bold uppercase tracking-[0.14em] text-indigo-600 mb-[0.7mm]">
            Order &amp; caveat
          </p>
          <p className="text-[7.2pt] leading-snug text-indigo-900">
            <strong>Neck → jaw → eyes → relax the brain → attention to the trunk.</strong> If the
            client can&rsquo;t get past the jaw, they are not ready for the belief yet — stay here
            or return to nervous-system work. Self-screen: same sequence, silently, 30 seconds.
          </p>
        </div>
      </div>

      {/* Row 1 — Entry / Identity check */}
      <div className="grid grid-cols-[1.35fr_1fr] gap-[3mm] mb-[1.9mm]">
        {/* Step 1 */}
        <section className="border border-indigo-200 rounded-[2mm] p-[2.5mm] flex flex-col">
          <StepTitle n={1} title="Entry — find the belief" />
          <div className="grid grid-cols-2 gap-[2.5mm]">
            <div>
              <p className="text-[7.8pt] leading-snug text-slate-800">
                <strong>Belief known:</strong> client states it. Muscle test — locks = active.
              </p>
              <p className="text-[7.8pt] leading-snug text-slate-800 mt-[1mm]">
                <strong>Belief unknown:</strong> &ldquo;Define the problem in a few words.&rdquo; →
                &ldquo;Think of [problem]. What do you believe about yourself when you&rsquo;re
                experiencing that?&rdquo; → test it.
              </p>
              <p className="text-[7.2pt] leading-snug text-slate-600 mt-[1mm]">
                <strong>Detective sequence if nothing surfaces:</strong> &ldquo;If you weren&rsquo;t
                suffering with this, what would you be able to do?&rdquo; → &ldquo;How would that
                make you feel?&rdquo; → &ldquo;Why can&rsquo;t you feel that now?&rdquo; (beliefs
                fall out here) → &ldquo;If nothing changed, how would you feel?&rdquo;
              </p>
            </div>
            <div>
              <p className="text-[6.6pt] font-bold uppercase tracking-[0.12em] text-slate-500 mb-[0.8mm]">
                Common screening prompts
              </p>
              <p className="text-[6.8pt] leading-snug text-slate-500 mb-[0.9mm]">
                Not labels to impose — state clearly and test only when the hierarchy indicates the
                belief layer is active.
              </p>
              <div className="grid grid-cols-1 gap-[0.5mm]">
                {PROMPTS.map((p) => (
                  <p key={p} className="text-[7.3pt] leading-tight text-slate-800">
                    <span className="text-indigo-400 mr-[1mm]">–</span>
                    {p}
                  </p>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-[2mm] border-t border-indigo-100 pt-[1.8mm]">
            <p className="text-[6.6pt] font-bold uppercase tracking-[0.12em] text-slate-500 mb-[1.2mm]">
              Extract statements word for word — the root is the one the others logically depend on
            </p>
            <div className="flex items-end gap-[1.6mm]">
              <span className="text-[7.8pt] font-bold text-indigo-900 leading-none pb-[0.5mm] shrink-0">
                Belief
              </span>
              <span className="flex-1 border-b border-slate-500 h-[4.4mm]" />
            </div>
            <div className="flex items-end gap-[1.6mm] mt-[1.8mm]">
              <span className="text-[7.8pt] font-bold text-indigo-900 leading-none pb-[0.5mm] shrink-0">
                Root
              </span>
              <span className="flex-1 border-b border-slate-500 h-[4.4mm]" />
            </div>
            <p className="text-[6.7pt] leading-snug text-slate-500 mt-[0.8mm]">
              Example: &ldquo;I don&rsquo;t have a choice / I&rsquo;m not allowed to be angry / people
              will take advantage&rdquo; → root: <em>I&rsquo;m not safe.</em>
            </p>
          </div>
        </section>

        {/* Step 2 */}
        <section className="border border-indigo-200 rounded-[2mm] p-[2.5mm] flex flex-col">
          <StepTitle n={2} title="Identity check & permission" />
          <p className="text-[7.9pt] leading-snug text-slate-800">
            <strong>Always, before the loop:</strong> &ldquo;What kind of person believes
            [belief]?&rdquo;
          </p>
          <div className="mt-[1.4mm] flex items-center gap-[3mm] text-[7.7pt]">
            <span className="flex items-center gap-[1.2mm]">
              <Check />
              <span>
                <strong>Answer given</strong> → Identity Shifting (3.4) first
              </span>
            </span>
          </div>
          <div className="mt-[1mm] flex items-center gap-[3mm] text-[7.7pt]">
            <span className="flex items-center gap-[1.2mm]">
              <Check />
              <span>
                <strong>Blank</strong> → continue
              </span>
            </span>
          </div>
          <div className="flex items-end gap-[1.6mm] mt-[1.6mm]">
            <span className="text-[7.2pt] font-semibold text-slate-600 leading-none pb-[0.5mm] shrink-0">
              Answer
            </span>
            <span className="flex-1 border-b border-slate-500 h-[4mm]" />
          </div>

          <div className="mt-[2mm] border-t border-indigo-100 pt-[1.8mm]">
            <p className="text-[7.9pt] leading-snug text-slate-800">
              <strong>Permission:</strong> &ldquo;Is this a priority now? Do I have permission to
              correct this?&rdquo; (test)
            </p>
            <div className="mt-[1.3mm] flex items-center gap-[4mm] text-[7.7pt]">
              <span className="flex items-center gap-[1.2mm]">
                <Check />
                <span className="font-semibold">Yes</span>
              </span>
              <span className="flex items-center gap-[1.2mm]">
                <Check />
                <span className="font-semibold">No</span>
                <span className="text-slate-600">→ resource needed / what clears first</span>
              </span>
            </div>
            <div className="space-y-[2.6mm] mt-[1.8mm]">
              <div className="flex items-end gap-[1.6mm]">
                <span className="text-[7pt] font-semibold text-slate-600 leading-none pb-[0.4mm] shrink-0">
                  Resource
                </span>
                <span className="flex-1 border-b border-slate-400 h-[3.8mm]" />
              </div>
              <div className="flex items-end gap-[1.6mm]">
                <span className="text-[7pt] font-semibold text-slate-600 leading-none pb-[0.4mm] shrink-0">
                  Clears first
                </span>
                <span className="flex-1 border-b border-slate-400 h-[3.8mm]" />
              </div>
              <div className="flex items-end gap-[1.6mm]">
                <span className="text-[7pt] font-semibold text-slate-600 leading-none pb-[0.4mm] shrink-0">
                  Notes
                </span>
                <span className="flex-1 border-b border-slate-400 h-[3.8mm]" />
              </div>
            </div>
          </div>

          <div className="mt-auto pt-[1.8mm]">
            <div className="rounded-[1mm] border border-indigo-100 bg-indigo-50/70 px-[1.8mm] py-[1.2mm]">
              <p className="text-[6.4pt] font-bold uppercase tracking-[0.12em] text-indigo-600 mb-[0.5mm]">
                From the demos — identity doorway
              </p>
              <p className="text-[6.9pt] leading-snug text-indigo-900">
                If an identity answer comes, use the client&rsquo;s exact word and oscillate with
                the identity behind the opposite belief — inside this process (see loop notes).
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Row 2 — Loop / Checks & integrate */}
      <div className="grid grid-cols-[1.15fr_1fr] gap-[3mm] mb-[1.9mm]">
        {/* Step 3 */}
        <section className="border border-indigo-200 rounded-[2mm] p-[2.5mm] flex flex-col">
          <StepTitle n={3} title="The loop" />
          <p className="text-[7.6pt] leading-snug text-slate-600 mb-[1.5mm]">
            Eyes closed, answers brief, first thing that comes. Repeat until step 6 is{" "}
            <strong>No</strong>.
          </p>
          <div className="space-y-[1.9mm]">
            {[
              { n: 1, q: "Feel yourself believing \u201c[belief]\u201d — what does it feel like?" },
              { n: 2, q: "Feel [response] — what does [response] feel like?" },
              { n: 3, q: "What would you rather feel?" },
              { n: 4, q: "What would [preferred] feel like?" },
              { n: 5, q: "Feel [response] — what does that feel like?" },
            ].map((step) => (
              <div key={step.n}>
                <div className="flex items-start gap-[1.5mm]">
                  <span className="w-[4.2mm] h-[4.2mm] rounded-full bg-indigo-100 text-indigo-800 text-[6.8pt] font-extrabold flex items-center justify-center shrink-0 mt-[0.1mm]">
                    {step.n}
                  </span>
                  <p className="text-[7.9pt] leading-snug text-slate-800">{step.q}</p>
                </div>
                <div className="ml-[5.7mm] border-b border-slate-400 h-[4.2mm]" />
              </div>
            ))}
            <div className="flex items-start gap-[1.5mm] pt-[0.2mm]">
              <span className="w-[4.2mm] h-[4.2mm] rounded-full bg-indigo-700 text-white text-[6.8pt] font-extrabold flex items-center justify-center shrink-0 mt-[0.1mm]">
                6
              </span>
              <div>
                <p className="text-[7.9pt] leading-snug text-slate-900">
                  <strong>Do you still believe &ldquo;[belief]&rdquo;?</strong>
                </p>
                <div className="flex items-center gap-[4mm] mt-[1.1mm] text-[7.7pt]">
                  <span className="flex items-center gap-[1.2mm]">
                    <Check />
                    <span>
                      <strong>Yes</strong> → return to 1
                    </span>
                  </span>
                  <span className="flex items-center gap-[1.2mm]">
                    <Check />
                    <span>
                      <strong>No</strong> → checks
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-[1.6mm] rounded-[1mm] border border-indigo-100 bg-indigo-50/70 px-[1.8mm] py-[1.2mm]">
            <p className="text-[6.4pt] font-bold uppercase tracking-[0.12em] text-indigo-600 mb-[0.5mm]">
              Identity doorway (Kajabi demos) — alternate loop
            </p>
            <p className="text-[6.6pt] leading-snug text-indigo-900">
              <strong>Opposite belief:</strong> &ldquo;What would you like to believe
              instead?&rdquo; — refine until it resonates.{" "}
              <strong>Negative identity:</strong> &ldquo;What kind of person believes
              [belief]?&rdquo; — their exact word; if surface or repeated, re-prompt: &ldquo;Who
              would that be?&rdquo;{" "}
              <strong>Oscillate:</strong> &ldquo;Feel yourself being [identity] — first thing you
              notice?&rdquo; → &ldquo;Now feel that — what do you notice now?&rdquo; → positive
              identity → back to negative until they can&rsquo;t find it. Thoughts, images,
              emotions and body sensations all count.
            </p>
          </div>
        </section>

        {/* Step 4 */}
        <section className="border border-indigo-200 rounded-[2mm] p-[2.5mm] flex flex-col">
          <StepTitle n={4} title="Checks, re-test & integrate" />
          <div className="space-y-[1.2mm] text-[7.7pt] leading-snug text-slate-800">
            <div className="flex items-start gap-[1.4mm]">
              <Check className="mt-[0.5mm]" />
              <p>
                <strong>Any part still believe it?</strong>{" "}
                <span className="text-slate-600">→ yes → loop</span>
              </p>
            </div>
            <div className="flex items-start gap-[1.4mm]">
              <Check className="mt-[0.5mm]" />
              <p>
                <strong>Could you believe it again in future?</strong>{" "}
                <span className="text-slate-600">→ yes → loop, future</span>
              </p>
            </div>
            <div className="flex items-start gap-[1.4mm]">
              <Check className="mt-[0.5mm]" />
              <p>
                <strong>Any scenario where you&rsquo;d still believe it?</strong>{" "}
                <span className="text-slate-600">→ yes → loop there</span>
              </p>
            </div>
            <div className="flex items-start gap-[1.4mm]">
              <Check className="mt-[0.5mm]" />
              <p>
                <strong>Problem coming back in future?</strong>{" "}
                <span className="text-slate-600">→ yes → loop, future</span>
              </p>
            </div>
          </div>

          <div className="mt-[1.8mm] rounded-[1mm] border border-indigo-200 bg-indigo-50 px-[2mm] py-[1.5mm]">
            <p className="text-[6.5pt] font-bold uppercase tracking-[0.12em] text-indigo-600 mb-[0.8mm]">
              Re-test
            </p>
            <div className="flex items-end gap-[1.6mm]">
              <span className="text-[7.2pt] font-semibold text-slate-700 leading-none pb-[0.4mm] shrink-0">
                Negative belief
              </span>
              <span className="flex-1 border-b border-slate-500 h-[3.8mm]" />
              <span className="text-[7pt] font-semibold text-indigo-700 leading-none pb-[0.4mm] shrink-0">
                unlocks
              </span>
            </div>
            <div className="flex items-end gap-[1.6mm] mt-[1.5mm]">
              <span className="text-[7.2pt] font-semibold text-slate-700 leading-none pb-[0.4mm] shrink-0">
                Positive belief
              </span>
              <span className="flex-1 border-b border-slate-500 h-[3.8mm]" />
              <span className="text-[7pt] font-semibold text-indigo-700 leading-none pb-[0.4mm] shrink-0">
                locks
              </span>
            </div>
          </div>

          <div className="mt-[1.8mm] border-t border-indigo-100 pt-[1.6mm]">
            <p className="text-[6.5pt] font-bold uppercase tracking-[0.12em] text-slate-500 mb-[0.9mm]">
              Integrate
            </p>
            <p className="text-[7.1pt] leading-snug text-slate-700">
              &ldquo;How do you feel now?&rdquo; · &ldquo;What are you more conscious of now?&rdquo;
              → new narrative → one action, dated (diary it like a meeting). Daily 5 min in the new
              state. Blank, calm or no intention is okay.
            </p>
            <div className="flex items-end gap-[1.6mm] mt-[1.3mm]">
              <span className="text-[7pt] font-semibold text-slate-600 leading-none pb-[0.4mm] shrink-0">
                New narrative
              </span>
              <span className="flex-1 border-b border-slate-400 h-[3.8mm]" />
            </div>
            <div className="flex items-end gap-[1.6mm] mt-[1.5mm]">
              <span className="text-[7pt] font-semibold text-slate-600 leading-none pb-[0.4mm] shrink-0">
                One action (dated)
              </span>
              <span className="flex-1 border-b border-slate-400 h-[3.8mm]" />
            </div>
            <p className="text-[6.5pt] leading-snug text-slate-500 mt-[0.8mm]">
              Return: if identity was cleared — identity → belief → original problem, each
              &ldquo;still a problem?&rdquo; → no. New issue or belief → new pass.
            </p>
          </div>
        </section>
      </div>

      {/* Session log */}
      <section className="flex flex-col">
        <div className="flex items-baseline justify-between gap-[4mm] mb-[1.2mm]">
          <h2 className="text-[11.5pt] font-extrabold text-indigo-950">
            Loop log — write as you go
          </h2>
          <p className="text-[7pt] text-slate-600">
            One row per loop pass · brief, word-for-word answers · commit to finishing
          </p>
        </div>
        <table className="w-full border-collapse text-[7.6pt]">
          <thead>
            <tr className="bg-indigo-50">
              <th className="border border-indigo-200 px-[1.2mm] py-[1mm] w-[9mm] text-center font-extrabold text-indigo-900">
                Pass
              </th>
              <th className="border border-indigo-200 px-[1.2mm] py-[1mm] text-left font-extrabold text-indigo-900">
                1 · Believing &ldquo;[belief]&rdquo; feels like
              </th>
              <th className="border border-indigo-200 px-[1.2mm] py-[1mm] w-[20%] text-left font-extrabold text-indigo-900">
                3 · Rather feel
              </th>
              <th className="border border-indigo-200 px-[1.2mm] py-[1mm] w-[20%] text-left font-extrabold text-indigo-900">
                4 · Preferred feels like
              </th>
              <th className="border border-indigo-200 px-[1.2mm] py-[1mm] w-[15%] text-left font-extrabold text-indigo-900">
                6 · Still believe?
              </th>
            </tr>
          </thead>
          <tbody>
            {[1, 2, 3, 4].map((pass) => (
              <tr key={pass} className="break-inside-avoid">
                <td className="border border-indigo-200 h-[6.0mm] text-center align-middle text-[8pt] font-bold text-slate-500">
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
          .belief-sheet {
            box-shadow: none !important;
            margin: 0 !important;
          }
        }
      `}</style>
    </div>
  );
};

export default BeliefShiftingWorksheet;
