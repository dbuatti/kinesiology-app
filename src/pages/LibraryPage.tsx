import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  GraduationCap,
  Trophy,
  Shield,
  Wind,
  Workflow,
  Dumbbell,
  Baby,
  Zap,
  Brain,
  ImageIcon,
  Youtube,
  Clock,
  RefreshCw,
  Layers,
  Target,
  Heart,
  Calculator,
  Move,
  Printer,
  Activity,
  Eye,
  BookMarked,
  ShieldCheck,
  FileText,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import UnifiedEditor, { type UnifiedEditorSection } from "@/components/crm/UnifiedEditor";

import MechanoMasteryModule from "@/components/crm/MechanoMasteryModule";
import MechanoBible from "@/components/crm/MechanoBible";
import HeartWallBible from "@/components/crm/HeartWallBible";
import TraumaClearingProtocol from "@/components/crm/TraumaClearingProtocol";
import FnTheory from "@/components/crm/FnTheory";
import MuscleReference from "@/components/crm/MuscleReference";
import PrimitiveReflexReference from "@/components/crm/PrimitiveReflexReference";
import CranialNerveReference from "@/components/crm/CranialNerveReference";
import BrainReflexReference from "@/components/crm/BrainReflexReference";
import LigamentReference from "@/components/crm/LigamentReference";
import ClinicalCheatSheet from "@/components/crm/ClinicalCheatSheet";
import VideoLibrary from "@/components/crm/VideoLibrary";
import MeridianClock from "@/components/crm/MeridianClock";
import FiveElementCycle from "@/components/crm/FiveElementCycle";
import BaGuaReference from "@/components/crm/BaGuaReference";
import TcmChannelReference from "@/components/crm/TcmChannelReference";
import AcupointReference from "@/components/crm/AcupointReference";
import EmotionsProtocolReference from "@/components/crm/EmotionsProtocolReference";
import CranialNerveHomeworkTool from "@/components/crm/CranialNerveHomeworkTool";
import BrainstemBreathingReference from "@/components/crm/BrainstemBreathingReference";
import SpinalSegmentReference from "@/components/crm/SpinalSegmentReference";
import CorrectionsManualContent from "@/components/crm/CorrectionsManualContent";
import { CorrectionsReferenceTool } from "@/pages/CorrectionsReferencePage";
import { PEACEFrameworkTool } from "@/pages/PEACEFrameworkPage";
import { CogsLearningTool } from "@/pages/CogsLearningPage";
import { PrintHubTool } from "@/pages/PrintHubPage";

// The Practice notes document has its own Google-Docs-style full-screen view.
const PracticeNotesPane = () => (
  <div className="max-w-xl space-y-4">
    <p className="text-sm text-muted-foreground">
      Your long-form clinical practice notes — the PEACE process, clinical hierarchy and more — in a document view with its own outline.
    </p>
    <Button asChild className="gap-2">
      <Link to="/notes-doc"><FileText size={15} /> Open practice notes</Link>
    </Button>
  </div>
);

// Every reference in the app lives here — earlier pages (/peace-framework,
// /resources/cogs, /resources/print, /practice/corrections-manual) redirect in.
const REF_COMPONENTS: Record<string, () => ReactNode> = {
  peace: () => <PEACEFrameworkTool />,
  cogs: () => <CogsLearningTool />,
  "corrections-manual": () => <CorrectionsManualContent />,
  "corrections-reference": () => <CorrectionsReferenceTool />,
  print: () => <PrintHubTool />,
  "practice-notes": () => <PracticeNotesPane />,
  "mechano-academy": () => <MechanoMasteryModule />,
  bible: () => <MechanoBible />,
  "heart-wall-bible": () => <HeartWallBible />,
  "trauma-clearing": () => <TraumaClearingProtocol />,
  theory: () => <FnTheory />,
  muscles: () => <MuscleReference />,
  primitive: () => <PrimitiveReflexReference />,
  cranial: () => <CranialNerveReference />,
  brain: () => <BrainReflexReference />,
  ligaments: () => <LigamentReference />,
  cheatsheet: () => <ClinicalCheatSheet />,
  video: () => <VideoLibrary />,
  clock: () => <MeridianClock />,
  elements: () => <FiveElementCycle />,
  bagua: () => <BaGuaReference />,
  channels: () => <TcmChannelReference />,
  acupoints: () => <AcupointReference />,
  "emotional-theory": () => <EmotionsProtocolReference />,
  "rehab-calc": () => <CranialNerveHomeworkTool />,
  "brainstem-breath": () => <BrainstemBreathingReference />,
  spinal: () => <SpinalSegmentReference />,
};

interface RawItem { id: string; label: string; icon: React.ElementType; group: string }

const TREE: RawItem[] = [
  { id: "peace", label: "PEACE Framework", icon: Activity, group: "Foundations" },
  { id: "mechano-academy", label: "Mechano Academy", icon: GraduationCap, group: "Foundations" },
  { id: "bible", label: "Mechano Bible", icon: Trophy, group: "Foundations" },
  { id: "heart-wall-bible", label: "Heart Wall Bible", icon: Shield, group: "Foundations" },
  { id: "trauma-clearing", label: "Trauma Clearing", icon: Wind, group: "Foundations" },
  { id: "theory", label: "FN Theory", icon: Workflow, group: "Foundations" },
  { id: "cogs", label: "COGS", icon: Eye, group: "Foundations" },
  { id: "corrections-manual", label: "Corrections Manual", icon: BookMarked, group: "Corrections" },
  { id: "corrections-reference", label: "Corrections Reference", icon: ShieldCheck, group: "Corrections" },
  { id: "muscles", label: "Muscle Reference", icon: Dumbbell, group: "Clinical reference" },
  { id: "primitive", label: "Primitive Reflexes", icon: Baby, group: "Clinical reference" },
  { id: "cranial", label: "Cranial Nerves", icon: Zap, group: "Clinical reference" },
  { id: "brain", label: "Brain Reflexes", icon: Brain, group: "Clinical reference" },
  { id: "ligaments", label: "Ligaments", icon: ImageIcon, group: "Clinical reference" },
  { id: "cheatsheet", label: "Cheat Sheets", icon: Zap, group: "Clinical reference" },
  { id: "video", label: "Video Library", icon: Youtube, group: "Clinical reference" },
  { id: "clock", label: "Meridian Clock", icon: Clock, group: "TCM & meridians" },
  { id: "elements", label: "5 Elements", icon: RefreshCw, group: "TCM & meridians" },
  { id: "bagua", label: "Ba Gua", icon: Zap, group: "TCM & meridians" },
  { id: "channels", label: "Channels", icon: Layers, group: "TCM & meridians" },
  { id: "acupoints", label: "Acupoints", icon: Target, group: "TCM & meridians" },
  { id: "emotional-theory", label: "Emotional Theory", icon: Heart, group: "Practice tools" },
  { id: "rehab-calc", label: "Rehab Calc", icon: Calculator, group: "Practice tools" },
  { id: "brainstem-breath", label: "Brainstem Breath", icon: Wind, group: "Practice tools" },
  { id: "spinal", label: "Spinal", icon: Move, group: "Practice tools" },
  { id: "print", label: "Print Hub", icon: Printer, group: "Print & documents" },
  { id: "practice-notes", label: "Practice Notes", icon: FileText, group: "Print & documents" },
];

// Retired item ids → where that content lives now. "Clinical Logic" and
// "Postural Reflexes" only ever re-rendered FN Theory (which covers both).
const ALIASES: Record<string, string> = { logic: "theory", postural: "theory" };

const VALID_IDS = new Set(TREE.map((t) => t.id));

const LibraryPage = () => {
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const tab = new URLSearchParams(window.location.search).get("tab");
    if (tab === "worksheets") return "where-your-value-begins";
    const id = tab ? ALIASES[tab] ?? tab : null;
    return id && VALID_IDS.has(id) ? id : null;
  });

  const sections = useMemo<UnifiedEditorSection[]>(
    () =>
      TREE.map((item) => ({
        id: item.id,
        label: item.label,
        icon: item.icon,
        group: item.group,
        render: REF_COMPONENTS[item.id] ?? (() => <p className="text-muted-foreground">Not available.</p>),
      })),
    []
  );

  const selected = sections.find((s) => s.id === selectedId) ?? null;

  return (
    <UnifiedEditor
      className="h-full"
      leftTitle="Library"
      rightHeader={
        selected ? (
          <div className="px-6 h-12 flex items-center gap-3">
            {selected.icon && <selected.icon size={16} className="text-primary" />}
            <span className="text-sm font-semibold text-foreground">{selected.label}</span>
          </div>
        ) : null
      }
      sections={sections}
      selectedId={selectedId}
      onSelect={setSelectedId}
      emptyState={
        <div className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 lg:py-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="font-serif text-[26px] font-medium leading-tight tracking-[-0.02em] text-foreground">Library</h1>
              <p className="mt-1 text-[13px] text-muted-foreground">Every clinical reference, protocol and printable in one place — pick one to open it.</p>
            </div>
            <Button variant="outline" size="sm" className="h-9 gap-2 rounded-lg text-[12px]" onClick={() => setSelectedId("print")}>
              <Printer size={14} /> Print hub
            </Button>
          </div>
          {Array.from(new Set(sections.map((x) => x.group ?? ""))).map((group) => (
            <div key={group} className="mt-7">
              {group && <h2 className="mb-2.5 text-[12px] font-semibold text-muted-foreground">{group}</h2>}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {sections.filter((x) => (x.group ?? "") === group).map((x) => (
                  <button
                    key={x.id}
                    onClick={() => setSelectedId(x.id)}
                    className="spotlight group flex items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2.5 text-left shadow-xs transition-[border-color,box-shadow] duration-200 hover:border-foreground/15 hover:shadow-sm"
                  >
                    {x.icon && (
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/[0.07] text-primary-strong">
                        <x.icon size={15} />
                      </span>
                    )}
                    <span className="min-w-0 flex-1 break-words text-[13px] font-medium leading-snug text-foreground">{x.label}</span>
                    <ChevronRight size={14} className="shrink-0 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      }
    />
  );
};

export default LibraryPage;