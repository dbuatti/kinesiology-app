import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Quote, Brain, Sparkles, AlertCircle, Layers, Zap, Heart, Shield } from "lucide-react";

const SECTION_TITLE = "font-serif text-[18px] font-medium tracking-[-0.01em] mb-3 flex items-center gap-2.5";
const CARD = "bg-muted/30 border border-border shadow-none";

const IdentityShiftingBackground = () => {
  return (
    <div className="space-y-6 animate-in fade-in duration-700">
      {/* Philosophical foundations */}
      <section>
        <h2 className={SECTION_TITLE}>
          <Quote size={15} className="text-primary" />
          Philosophical foundations
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Card className={CARD}>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-[13px] font-semibold tracking-tight">Carl Jung</CardTitle>
              <CardDescription className="italic text-[13px] leading-relaxed">“Until you make the unconscious conscious, it will direct your life and you will call it fate.”</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-2 text-[13px] leading-relaxed text-muted-foreground">
              Jung’s work on the shadow and the process of individuation is central to identity shifting. By bringing hidden aspects of the self into awareness, we can integrate them and move toward wholeness.
            </CardContent>
          </Card>

          <Card className={CARD}>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-[13px] font-semibold tracking-tight">Terence McKenna</CardTitle>
              <CardDescription className="italic text-[13px] leading-relaxed">“The cost of sanity in this society is a certain level of alienation.”</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-2 text-[13px] leading-relaxed text-muted-foreground">
              McKenna emphasised the importance of deconditioning from cultural narratives. Identity shifting allows us to step outside the “constructed self” imposed by society.
            </CardContent>
          </Card>

          <Card className={CARD}>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-[13px] font-semibold tracking-tight">Tao Te Ching</CardTitle>
              <CardDescription className="italic text-[13px] leading-relaxed">“When I let go of what I am, I become what I might be.”</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-2 text-[13px] leading-relaxed text-muted-foreground">
              The Taoist principle of Wu Wei (non-doing) and the fluidity of being. Letting go of fixed identities allows for the natural flow of life and transformation.
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Core concepts */}
      <section>
        <h2 className={SECTION_TITLE}>
          <Brain size={15} className="text-primary" />
          Core concepts
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="flex gap-3 p-4 bg-card rounded-xl border border-border">
            <div className="w-9 h-9 bg-primary/10 rounded-lg flex items-center justify-center shrink-0 text-primary-strong">
              <Sparkles size={16} />
            </div>
            <div>
              <h3 className="text-[13px] font-semibold tracking-tight mb-1">Non-dual reality</h3>
              <p className="text-[13px] leading-relaxed text-muted-foreground">The understanding that the observer and the observed are one. Identity shifting works at the level where the “I” that has the problem dissolves into pure awareness.</p>
            </div>
          </div>

          <div className="flex gap-3 p-4 bg-card rounded-xl border border-border">
            <div className="w-9 h-9 bg-primary/10 rounded-lg flex items-center justify-center shrink-0 text-primary-strong">
              <Layers size={16} />
            </div>
            <div>
              <h3 className="text-[13px] font-semibold tracking-tight mb-1">Fragmentation</h3>
              <p className="text-[13px] leading-relaxed text-muted-foreground">When we experience trauma or stress, our identity can fragment. We create “parts” to cope, which can later become rigid and problematic identities.</p>
            </div>
          </div>

          <div className="flex gap-3 p-4 bg-card rounded-xl border border-border">
            <div className="w-9 h-9 bg-primary/10 rounded-lg flex items-center justify-center shrink-0 text-primary-strong">
              <Zap size={16} />
            </div>
            <div>
              <h3 className="text-[13px] font-semibold tracking-tight mb-1">Resistance</h3>
              <p className="text-[13px] leading-relaxed text-muted-foreground">Resistance is the glue that holds a problematic identity in place. By identifying and dissolving the resistance, the identity can shift naturally.</p>
            </div>
          </div>

          <div className="flex gap-3 p-4 bg-card rounded-xl border border-border">
            <div className="w-9 h-9 bg-primary/10 rounded-lg flex items-center justify-center shrink-0 text-primary-strong">
              <Shield size={16} />
            </div>
            <div>
              <h3 className="text-[13px] font-semibold tracking-tight mb-1">Constructed vs. authentic self</h3>
              <p className="text-[13px] leading-relaxed text-muted-foreground">The constructed self is a collection of labels, roles, and beliefs. The authentic self is the underlying awareness that remains when the constructs are seen through.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Indications */}
      <section>
        <h2 className={SECTION_TITLE}>
          <AlertCircle size={15} className="text-primary" />
          When to use this tool
        </h2>
        <div className="bg-primary/5 border border-primary/10 rounded-2xl p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { title: "Chronic health issues", icon: Heart, desc: "When physical symptoms are tied to deep-seated emotional patterns or self-image." },
              { title: "Mental health", icon: Brain, desc: "For anxiety, depression, or persistent negative thought loops that feel like ‘who I am’." },
              { title: "Addictions", icon: Zap, desc: "Breaking the ‘addict’ identity and the underlying voids it attempts to fill." },
              { title: "Limiting beliefs", icon: Shield, desc: "When you feel stuck in a role or story that no longer serves your growth." },
              { title: "Relationship patterns", icon: Heart, desc: "Repeating the same dynamics due to a fixed way of relating to yourself and others." },
              { title: "Spiritual growth", icon: Sparkles, desc: "Exploring the nature of the self and moving toward non-dual awareness." }
            ].map((item, i) => (
              <div key={i} className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-primary-strong">
                  <item.icon size={15} />
                  {item.title}
                </div>
                <p className="text-[13px] text-muted-foreground leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default IdentityShiftingBackground;
