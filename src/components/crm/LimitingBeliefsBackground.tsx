import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Brain, Sparkles, AlertCircle, ArrowRight, Info, MessageSquare, Target, ShieldAlert } from "lucide-react";

const SECTION_TITLE = "font-serif text-[18px] font-medium tracking-[-0.01em] mb-3 flex items-center gap-2.5";
const CARD = "bg-muted/30 border border-border shadow-none";

const LimitingBeliefsBackground = () => {
  return (
    <div className="space-y-6 animate-in fade-in duration-700">
      {/* Psychology of suffering */}
      <section>
        <h2 className={SECTION_TITLE}>
          <Brain size={15} className="text-primary" />
          Psychology of suffering
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Card className={CARD}>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-[13px] font-semibold tracking-tight flex items-center gap-2">
                <Target size={15} className="text-primary-strong" />
                Moving towards vs. away
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-2 text-[13px] leading-relaxed text-muted-foreground">
              Most suffering stems from trying to move “away” from a feeling rather than “towards” a goal. When we resist a feeling, we create a “not-me” identity that we must constantly defend or escape from.
            </CardContent>
          </Card>

          <Card className={CARD}>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-[13px] font-semibold tracking-tight flex items-center gap-2">
                <ShieldAlert size={15} className="text-primary-strong" />
                Inability to sit in feelings
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-2 text-[13px] leading-relaxed text-muted-foreground">
              Suffering is the result of the nervous system’s inability to process a specific felt sense. We create beliefs to explain why we feel this way, which then become the “truth” of our reality.
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Wants vs. needs */}
      <section>
        <h2 className={SECTION_TITLE}>
          <Sparkles size={15} className="text-primary" />
          Wants vs. needs
        </h2>
        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40">
                <th className="p-3 text-[12px] font-semibold text-muted-foreground border-b border-border">Client wants (conscious)</th>
                <th className="p-3 text-[12px] font-semibold text-muted-foreground border-b border-border">Nervous system goals (unconscious)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              <tr>
                <td className="p-3 text-[13px]">To be happy and successful</td>
                <td className="p-3 text-[13px] text-muted-foreground">To maintain safety and predictability</td>
              </tr>
              <tr>
                <td className="p-3 text-[13px]">To get rid of the pain</td>
                <td className="p-3 text-[13px] text-muted-foreground">To keep the pain as a protective signal</td>
              </tr>
              <tr>
                <td className="p-3 text-[13px]">To change their life</td>
                <td className="p-3 text-[13px] text-muted-foreground">To preserve the current identity (even if it hurts)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Mechanics */}
      <section>
        <h2 className={SECTION_TITLE}>
          <Info size={15} className="text-primary" />
          Mechanics of suffering
        </h2>
        <div className="bg-primary/5 border border-primary/10 rounded-2xl p-5">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex flex-col items-center text-center md:max-w-[160px]">
              <div className="w-9 h-9 bg-card border border-border rounded-lg flex items-center justify-center mb-2 text-primary-strong">
                <AlertCircle size={16} />
              </div>
              <span className="text-[13px] font-semibold">Stimulus</span>
              <p className="text-[12px] text-muted-foreground leading-snug">External event or internal thought</p>
            </div>
            <ArrowRight className="hidden md:block text-muted-foreground/40" size={16} />
            <div className="flex flex-col items-center text-center md:max-w-[160px]">
              <div className="w-9 h-9 bg-card border border-border rounded-lg flex items-center justify-center mb-2 text-primary-strong">
                <Brain size={16} />
              </div>
              <span className="text-[13px] font-semibold">Felt sense</span>
              <p className="text-[12px] text-muted-foreground leading-snug">Raw physical sensation in the body</p>
            </div>
            <ArrowRight className="hidden md:block text-muted-foreground/40" size={16} />
            <div className="flex flex-col items-center text-center md:max-w-[160px]">
              <div className="w-9 h-9 bg-card border border-border rounded-lg flex items-center justify-center mb-2 text-primary-strong">
                <MessageSquare size={16} />
              </div>
              <span className="text-[13px] font-semibold">Belief extraction</span>
              <p className="text-[12px] text-muted-foreground leading-snug">Mind creates a story to explain the feeling</p>
            </div>
            <ArrowRight className="hidden md:block text-muted-foreground/40" size={16} />
            <div className="flex flex-col items-center text-center md:max-w-[160px]">
              <div className="w-9 h-9 bg-card border border-border rounded-lg flex items-center justify-center mb-2 text-primary-strong">
                <ShieldAlert size={16} />
              </div>
              <span className="text-[13px] font-semibold">Overwhelm</span>
              <p className="text-[12px] text-muted-foreground leading-snug">Identity becomes fused with the belief</p>
            </div>
          </div>
        </div>
      </section>

      {/* Language patterns */}
      <section>
        <h2 className={SECTION_TITLE}>
          <MessageSquare size={15} className="text-primary" />
          Language patterns
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            { title: "Identity statements", pattern: "I am…", example: "I am not good enough" },
            { title: "Generalizations", pattern: "People will…", example: "People will always let me down" },
            { title: "Causality", pattern: "If I… then…", example: "If I succeed, I'll be alone" },
            { title: "Necessity", pattern: "I must / I can't…", example: "I can't show any weakness" },
            { title: "Possibility", pattern: "It's impossible to…", example: "It's impossible to be truly happy" },
            { title: "External control", pattern: "They make me…", example: "They make me feel worthless" }
          ].map((item, i) => (
            <div key={i} className="p-4 rounded-xl border border-primary/15 bg-primary/5">
              <h3 className="text-[13px] font-semibold tracking-tight mb-1">{item.title}</h3>
              <div className="text-[12px] text-muted-foreground mb-1.5 font-mono">{item.pattern}</div>
              <p className="text-[13px] italic text-foreground">“{item.example}”</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default LimitingBeliefsBackground;
