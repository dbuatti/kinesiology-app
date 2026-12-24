
import type { ElementType } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  GitBranch,
  Brain,
  Activity,
  Zap,
  Workflow,
  Baby,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import MotorControlHierarchy from './MotorControlHierarchy';
import { cn } from '@/lib/utils';
import { PATHWAY_DIRECTION } from '@/lib/pathway-direction';

const SectionHeader = ({ icon: Icon, title, color }: { icon: ElementType, title: string, color: string }) => (
  <h3 className={`text-2xl font-semibold flex items-center gap-3 ${color}`}>
    <Icon size={28} /> {title}
  </h3>
);

const FnTheory = () => {
  return (
    <div className="space-y-12">
      <Card className="border-none shadow-2xl rounded-2xl bg-foreground text-primary-foreground overflow-hidden relative">
        <div className="absolute top-0 right-0 p-12 opacity-5"><Workflow size={200} /></div>
        <CardHeader className="p-12 relative z-10">
          <div className="flex items-center gap-5 mb-4">
            <div className="w-16 h-16 bg-card/10 backdrop-blur-md rounded-2xl flex items-center justify-center border border-primary-foreground/20"><GitBranch size={32} className="text-indigo-400" /></div>
            <div>
              <CardTitle className="font-serif text-[26px] font-medium tracking-[-0.02em]">Functional Neuro Approach</CardTitle>
              <CardDescription className="text-muted-foreground text-xl font-medium mt-2">
                The Hierarchy of Clinical Integration
              </CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Primitive Reflex Hierarchy Section */}
      <div className="space-y-8">
        <div className="px-2">
          <SectionHeader icon={Baby} title="Primitive Reflex Hierarchy" color="text-indigo-600" />
          <p className="text-muted-foreground font-medium mt-2 text-lg">The "Safe Mode" of the nervous system. These foundational patterns must be integrated for higher-level work to stick.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <Card className="border-none shadow-lg rounded-2xl bg-indigo-900 text-primary-foreground overflow-hidden relative">
            <div className="absolute top-0 right-0 p-6 opacity-10"><ShieldCheck size={100} /></div>
            <CardHeader>
              <CardTitle className="text-xl font-semibold flex items-center gap-2">
                <Zap size={20} className="text-amber-400" /> The Fractal Logic
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 relative z-10">
              <p className="text-sm text-indigo-100 leading-relaxed">
                "The nervous system works in fractal patterns. If you correct the highest level reflex, you can knock out 3-4 others in one go."
              </p>
              <div className="p-4 bg-card/10 rounded-2xl border border-primary-foreground/10">
                <p className="text-[10px] font-semibold text-indigo-300 uppercase tracking-[0.14em] mb-2">Master Chain</p>
                <div className="flex items-center gap-2 text-sm font-bold">
                  <span>Fear Paralysis</span>
                  <ArrowRight size={14} />
                  <span>Moro</span>
                  <ArrowRight size={14} />
                  <span>Startle</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2 border border-border shadow-sm rounded-2xl bg-card overflow-hidden">
            <CardHeader className="bg-muted/50 p-8">
              <h4 className="font-semibold text-foreground uppercase tracking-[0.14em] text-[10px]">Clinical Significance</h4>
            </CardHeader>
            <CardContent className="p-8 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <h5 className="font-bold text-indigo-600 flex items-center gap-2">
                  <Brain size={16} /> Cognitive & Emotional
                </h5>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Movement development equals cognitive development. Retained reflexes disorganize the ANS into permanent fight-flight or freeze states.
                </p>
              </div>
              <div className="space-y-2">
                <h5 className="font-bold text-rose-600 flex items-center gap-2">
                  <Activity size={16} /> Postural Load
                </h5>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Posture equals brain function. Retained reflexes create a massive "neural load," forcing the system to compensate constantly.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <MotorControlHierarchy />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card className="border border-border shadow-sm rounded-2xl bg-card overflow-hidden">
          <CardHeader className="bg-primary/5 p-8">
            <SectionHeader icon={Brain} title="Mechanoreceptive conscious" color={PATHWAY_DIRECTION.afferent.strong} />
            <p className={cn("font-medium", PATHWAY_DIRECTION.afferent.strong)}>Targets the DCML pathway (15% of afferent input) to the contralateral sensory cortex (S1).</p>
          </CardHeader>
          <CardContent className="p-8 space-y-6">
             <div className="p-4 bg-muted/50 rounded-2xl border border-border/50">
                <p className="text-xs font-bold text-foreground/80">Protocol: Isometric contraction (30-40% effort) for 30-90 seconds with nasal breathing.</p>
             </div>
          </CardContent>
        </Card>
        <Card className="border border-border shadow-sm rounded-2xl bg-card overflow-hidden">
          <CardHeader className="bg-primary/10 p-8">
            <SectionHeader icon={Activity} title="Mechanoreceptive unconscious" color={PATHWAY_DIRECTION.afferent.strong} />
            <p className={cn("font-medium", PATHWAY_DIRECTION.afferent.strong)}>Targets spinocerebellar tracts (85% of afferent input) to the cerebellum.</p>
          </CardHeader>
          <CardContent className="p-8 space-y-6">
             <div className="p-4 bg-muted/50 rounded-2xl border border-border/50">
                <p className="text-xs font-bold text-foreground/80">Protocol: Stretch priority ligament/tendon while holding GV16. Apply tuning fork or tap for 3-5s.</p>
             </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default FnTheory;