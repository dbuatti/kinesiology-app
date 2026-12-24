import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Compass, Fingerprint, Target, ShieldAlert, Layers, Info } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BookOpen, PlayCircle, Sparkles } from "lucide-react";
import UnifiedEditor, { type UnifiedEditorSection } from "@/components/crm/UnifiedEditor";
import SandboxPage from "./SandboxPage";
import IdentityShiftingBackground from "@/components/crm/IdentityShiftingBackground";
import IdentityShiftingTool from "@/components/crm/IdentityShiftingTool";
import IdentityAlignmentBackground from "@/components/crm/IdentityAlignmentBackground";
import IdentityAlignmentTool from "@/components/crm/IdentityAlignmentTool";
import LimitingBeliefsBackground from "@/components/crm/LimitingBeliefsBackground";
import LimitingBeliefsTool from "@/components/crm/LimitingBeliefsTool";
import LimitingBeliefsAnalysis from "@/components/crm/LimitingBeliefsAnalysis";
import FractalTool from "@/components/crm/FractalTool";

const TAB_TRIGGER_CLS =
  "rounded-lg px-3 h-8 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs transition-all font-semibold text-[12px] text-muted-foreground";
const TABS_LIST_CLS = "bg-muted/60 p-1 rounded-xl h-9";

const NOTE_TONES: Record<"primary" | "chart-primary" | "destructive", { wrap: string; badge: string; icon: string; title: string }> = {
  primary: {
    wrap: "bg-primary/5 border border-primary/10",
    badge: "bg-primary/10",
    icon: "text-primary-strong",
    title: "text-primary-strong",
  },
  "chart-primary": {
    wrap: "bg-primary/5 border border-primary/10",
    badge: "bg-primary/10",
    icon: "text-primary-strong",
    title: "text-primary-strong",
  },
  destructive: {
    wrap: "bg-destructive/5 border border-destructive/10",
    badge: "bg-destructive/10",
    icon: "text-destructive",
    title: "text-destructive",
  },
};

const PractitionerNote = ({ tone, title, children }: { tone: "primary" | "chart-primary" | "destructive"; title: string; children: React.ReactNode }) => {
  const c = NOTE_TONES[tone];
  return (
    <div className={`mx-auto mt-4 flex max-w-3xl items-start gap-3 rounded-xl p-3.5 ${c.wrap}`}>
      <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${c.badge}`}>
        <Info size={13} className={c.icon} />
      </div>
      <div className="space-y-1">
        <h4 className={`text-[11px] font-semibold ${c.title}`}>{title}</h4>
        <p className="text-[13px] leading-relaxed text-muted-foreground">{children}</p>
      </div>
    </div>
  );
};

const VALID_TOOLS = ["map", "shifting", "alignment", "limiting", "fractals"];

const IdentityWorkspacePage = () => {
  const [selectedId, setSelectedId] = useState<string>(() => {
    const tool = new URLSearchParams(window.location.search).get("tool");
    return tool && VALID_TOOLS.includes(tool) ? tool : "map";
  });

  const sections = useMemo<UnifiedEditorSection[]>(
    () => [
      {
        id: "map",
        label: "Identity map",
        icon: Compass,
        render: () => (
          <div className="space-y-6 p-5 md:p-6">
            <SandboxPage isNested={true} />
            <div className="grid grid-cols-1 gap-3 border-t border-border pt-6 md:grid-cols-2">
              <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-strong">
                  <Target size={18} />
                </div>
                <div className="space-y-1">
                  <h4 className="text-[13px] font-semibold tracking-tight text-foreground">The goal of identity work</h4>
                  <p className="text-[13px] italic leading-relaxed text-muted-foreground">
                    “Identity Work is where you become your own No.1 client. By processing your own identities and beliefs, you clear the static in your own system, allowing you to be a more precise mirror for your clients.”
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-strong">
                  <Layers size={18} />
                </div>
                <div className="space-y-1">
                  <h4 className="text-[13px] font-semibold tracking-tight text-foreground">Active integration</h4>
                  <p className="text-[13px] leading-relaxed text-muted-foreground">
                    Every insight extracted from your journal moves you closer to clinical mastery.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "shifting",
        label: "Identity shifting",
        icon: Fingerprint,
        render: () => (
          <div className="space-y-4 p-5 md:p-6">
            <Tabs defaultValue="practice" className="w-full">
              <div className="mb-4 flex justify-center">
                <TabsList className={TABS_LIST_CLS}>
                  <TabsTrigger value="learn" className={TAB_TRIGGER_CLS}><BookOpen className="mr-1.5" size={12} /> Learn</TabsTrigger>
                  <TabsTrigger value="practice" className={TAB_TRIGGER_CLS}><PlayCircle className="mr-1.5" size={12} /> Practice</TabsTrigger>
                </TabsList>
              </div>
              <TabsContent value="learn" className="mt-0 focus-visible:ring-0"><IdentityShiftingBackground /></TabsContent>
              <TabsContent value="practice" className="mt-0 focus-visible:ring-0"><IdentityShiftingTool singlePage /></TabsContent>
            </Tabs>
            <PractitionerNote tone="primary" title="Practitioner note">
              Identity shifting is a powerful tool for deep transformation. It is most effective when the practitioner is in a grounded, neutral state.
            </PractitionerNote>
          </div>
        ),
      },
      {
        id: "alignment",
        label: "Identity alignment",
        icon: Target,
        render: () => (
          <div className="space-y-4 p-5 md:p-6">
            <Tabs defaultValue="practice" className="w-full">
              <div className="mb-4 flex justify-center">
                <TabsList className={TABS_LIST_CLS}>
                  <TabsTrigger value="learn" className={TAB_TRIGGER_CLS}><BookOpen className="mr-1.5" size={12} /> Learn</TabsTrigger>
                  <TabsTrigger value="practice" className={TAB_TRIGGER_CLS}><PlayCircle className="mr-1.5" size={12} /> Practice</TabsTrigger>
                </TabsList>
              </div>
              <TabsContent value="learn" className="mt-0 focus-visible:ring-0"><IdentityAlignmentBackground /></TabsContent>
              <TabsContent value="practice" className="mt-0 focus-visible:ring-0"><IdentityAlignmentTool singlePage /></TabsContent>
            </Tabs>
            <PractitionerNote tone="chart-primary" title="Practitioner’s playbook">
              The Identity Alignment Protocol is most effective when the client is in a state of autonomic safety. If you detect high sympathetic arousal, pause and use a down-regulation technique.
            </PractitionerNote>
          </div>
        ),
      },
      {
        id: "limiting",
        label: "Belief shifting",
        icon: ShieldAlert,
        render: () => (
          <div className="space-y-4 p-5 md:p-6">
            <Tabs defaultValue="practice" className="w-full">
              <div className="mb-4 flex justify-center">
                <TabsList className={TABS_LIST_CLS}>
                  <TabsTrigger value="learn" className={TAB_TRIGGER_CLS}><BookOpen className="mr-1.5" size={12} /> Learn</TabsTrigger>
                  <TabsTrigger value="practice" className={TAB_TRIGGER_CLS}><PlayCircle className="mr-1.5" size={12} /> Practice</TabsTrigger>
                  <TabsTrigger value="analysis" className={TAB_TRIGGER_CLS}><Sparkles className="mr-1.5" size={12} /> Review</TabsTrigger>
                </TabsList>
              </div>
              <TabsContent value="learn" className="mt-0 focus-visible:ring-0"><LimitingBeliefsBackground /></TabsContent>
              <TabsContent value="practice" className="mt-0 focus-visible:ring-0"><LimitingBeliefsTool /></TabsContent>
              <TabsContent value="analysis" className="mt-0 focus-visible:ring-0"><LimitingBeliefsAnalysis /></TabsContent>
            </Tabs>
            <PractitionerNote tone="primary" title="Belief shifting (Psych Alchemy 3.3)">
              Run this with a client in the <Link to="/belief-shifting" className="font-semibold underline underline-offset-2">live session workspace</Link> (saves to their record), or print the <Link to="/resources/belief-shifting/worksheet" className="font-semibold underline underline-offset-2">paper worksheet</Link>.
            </PractitionerNote>
          </div>
        ),
      },
      {
        id: "fractals",
        label: "Fractal analysis",
        icon: Layers,
        render: () => (
          <div className="p-5 md:p-6">
            <FractalTool />
          </div>
        ),
      },
    ],
    []
  );

  const selected = sections.find((s) => s.id === selectedId) ?? sections[0];

  return (
    <UnifiedEditor
      className="h-full"
      leftTitle="Identity Work"
      rightHeader={
        <div className="px-6 h-12 flex items-center gap-3">
          {selected.icon && <selected.icon size={16} className="text-primary" />}
          <span className="text-sm font-semibold text-foreground">{selected.label}</span>
        </div>
      }
      sections={sections}
      selectedId={selectedId}
      onSelect={setSelectedId}
    />
  );
};

export default IdentityWorkspacePage;