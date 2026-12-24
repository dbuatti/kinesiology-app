import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Brain, Shield, Activity, Zap, Info, CheckCircle2, XCircle, Layers } from "lucide-react";

const SECTION_TITLE = "font-serif text-[18px] font-medium tracking-[-0.01em] mb-3 flex items-center gap-2.5";
const CARD = "bg-muted/30 border border-border shadow-none";

const IdentityAlignmentBackground = () => {
  return (
    <div className="space-y-6 animate-in fade-in duration-700">
      {/* Neuroscience */}
      <section>
        <h2 className={SECTION_TITLE}>
          <Brain size={15} className="text-primary" />
          The neuroscience of identity alignment
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Card className={CARD}>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-[13px] font-semibold tracking-tight">Prefrontal cortex (PFC)</CardTitle>
              <CardDescription className="text-[12px]">Predictive modelling</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-2 text-[13px] leading-relaxed text-muted-foreground">
              The PFC is responsible for maintaining our “predictive model” of the world and ourselves. Identity Alignment works by updating these high-level models to reflect a more integrated and safe reality.
            </CardContent>
          </Card>

          <Card className={CARD}>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-[13px] font-semibold tracking-tight">Insula</CardTitle>
              <CardDescription className="text-[12px]">Interoceptive awareness</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-2 text-[13px] leading-relaxed text-muted-foreground">
              The Insula processes internal bodily sensations (interoception). By mapping somatic states during the protocol, we bridge the gap between cognitive identity and physical experience.
            </CardContent>
          </Card>

          <Card className={CARD}>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-[13px] font-semibold tracking-tight">Vagus nerve</CardTitle>
              <CardDescription className="text-[12px]">Autonomic safety</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-2 text-[13px] leading-relaxed text-muted-foreground">
              The Vagus nerve is the primary component of the parasympathetic nervous system. Establishing autonomic safety is the prerequisite for any lasting neural reconsolidation.
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Definitions */}
      <section>
        <h2 className={SECTION_TITLE}>
          <Info size={15} className="text-primary" />
          What it is vs. what it is not
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Card className="border-primary/20 bg-primary/5 shadow-none">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-[13px] font-semibold tracking-tight flex items-center gap-2 text-primary-strong">
                <CheckCircle2 size={16} />
                What it is
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-2 space-y-1.5 text-[13px] leading-relaxed text-foreground">
              <p>• A structured method for updating the nervous system’s predictive model of self.</p>
              <p>• A somatic-first approach to neural reconsolidation.</p>
              <p>• A clinical protocol for metabolizing resistance at the autonomic level.</p>
              <p>• A way to align your “felt sense” with your desired future state.</p>
            </CardContent>
          </Card>

          <Card className="border-border bg-muted/30 shadow-none">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-[13px] font-semibold tracking-tight flex items-center gap-2 text-muted-foreground">
                <XCircle size={16} />
                What it is not
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-2 space-y-1.5 text-[13px] leading-relaxed text-muted-foreground">
              <p>• Just positive thinking or “faking it until you make it.”</p>
              <p>• Cognitive reframing or logical debate with yourself.</p>
              <p>• Simple affirmations without somatic grounding.</p>
              <p>• A quick fix that bypasses the body’s safety signals.</p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Clinical hierarchy */}
      <section>
        <h2 className={SECTION_TITLE}>
          <Layers size={15} className="text-primary" />
          The clinical hierarchy
        </h2>
        <div className="space-y-3">
          {[
            { step: 1, title: "Autonomic safety", icon: Shield, desc: "Establishing a baseline of safety in the nervous system. Without safety, the brain will reject new identity models." },
            { step: 2, title: "Somatic awareness", icon: Activity, desc: "Mapping the physical sensations associated with the current and target identities." },
            { step: 3, title: "Neural reconsolidation", icon: Zap, desc: "The process of surfacing, challenging, and updating existing neural pathways through the reconsolidation loop." },
            { step: 4, title: "Identity integration", icon: CheckCircle2, desc: "Anchoring the new identity into the present and future through behavioral and somatic checks." }
          ].map((item) => (
            <div key={item.step} className="flex gap-3 p-4 bg-card rounded-xl border border-border">
              <div className="w-9 h-9 bg-primary/10 rounded-lg flex items-center justify-center shrink-0 text-primary-strong">
                <item.icon size={16} />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[11px] font-medium bg-primary/10 text-primary-strong px-2 py-0.5 rounded-full tabular-nums">Step {item.step}</span>
                  <h3 className="text-[13px] font-semibold tracking-tight">{item.title}</h3>
                </div>
                <p className="text-[13px] leading-relaxed text-muted-foreground">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default IdentityAlignmentBackground;
