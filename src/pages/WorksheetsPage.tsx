import { PageHeader } from "@/components/shared/PageHeader";
import AppLayout from "@/components/crm/AppLayout";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Lightbulb,
  Zap,
  Target,
  Brain,
  Activity,
  LayoutGrid,
  FileText,
  DollarSign,
  Compass,
  BookOpen,
} from "lucide-react";

import WhereYourValueBeginsWorksheet from "@/components/worksheets/WhereYourValueBeginsWorksheet";
import FearCreativityWorksheet from "@/components/worksheets/FearCreativityWorksheet";
import InteractiveIntentionWorksheet from "@/components/crm/InteractiveIntentionWorksheet";
import InnerAwarenessWorksheet from "@/components/worksheets/InnerAwarenessWorksheet";
import AngerFlowWorksheet from "@/components/worksheets/AngerFlowWorksheet";
import BusinessModelWorksheet from "@/components/worksheets/BusinessModelWorksheet";
import Week3Worksheet from "@/components/worksheets/Week3Worksheet";
import MoneySecurityFreedomWorksheet from "@/components/worksheets/MoneySecurityFreedomWorksheet";
import BusinessStrategyDiagnosticWorksheet from "@/components/worksheets/BusinessStrategyDiagnosticWorksheet";

interface WorksheetItem {
  id: string;
  label: string;
  icon: React.ElementType;
  group: string;
  description: string;
  render: (onBack: () => void) => React.ReactNode;
}

const WORKSHEETS: WorksheetItem[] = [
  {
    id: "business-strategy-diagnostic",
    label: "Business Strategy Diagnostic",
    icon: Compass,
    group: "Business",
    description: "Do you actually have a strategy? A Mastery Business audit — transition, offer, marketing, time, numbers.",
    render: (onBack) => <BusinessStrategyDiagnosticWorksheet onBack={onBack} />,
  },
  {
    id: "money-security-freedom",
    label: "Money, Security & Freedom",
    icon: DollarSign,
    group: "Business",
    description: "Map your money orientation, inherited beliefs and where you default to contraction.",
    render: (onBack) => <MoneySecurityFreedomWorksheet onBack={onBack} />,
  },
  {
    id: "business-model",
    label: "Business Model Canvas",
    icon: LayoutGrid,
    group: "Business",
    description: "Define your ideal customer, the problem you solve, and your revenue streams.",
    render: (onBack) => <BusinessModelWorksheet submissionId={null} onComplete={() => {}} onBack={onBack} />,
  },
  {
    id: "north-star",
    label: "Setting Your North Star",
    icon: Target,
    group: "Personal growth",
    description: "Clarify your yearly intention and the keystone practices that keep you on track.",
    render: (onBack) => <InteractiveIntentionWorksheet onBack={onBack} />,
  },
  {
    id: "where-your-value-begins",
    label: "Where Your Value Begins",
    icon: Lightbulb,
    group: "Personal growth",
    description: "Uncover how you've been giving your value away before it's received.",
    render: (onBack) => <WhereYourValueBeginsWorksheet submissionId={null} onComplete={() => {}} onBack={onBack} />,
  },
  {
    id: "fear-creativity",
    label: "Fear & Creativity",
    icon: Zap,
    group: "Personal growth",
    description: "See how the fear-brain collapses your creative range, and expand it.",
    render: (onBack) => <FearCreativityWorksheet submissionId={null} onComplete={() => {}} onBack={onBack} />,
  },
  {
    id: "inner-awareness",
    label: "Inner Awareness",
    icon: Brain,
    group: "Personal growth",
    description: "Track presence, triggers and choice across a real week.",
    render: (onBack) => <InnerAwarenessWorksheet submissionId={null} onComplete={() => {}} onBack={onBack} />,
  },
  {
    id: "anger-flow",
    label: "Anger & Flow",
    icon: Activity,
    group: "Personal growth",
    description: "Locate your anger, what it protects, and the flow beneath it.",
    render: (onBack) => <AngerFlowWorksheet submissionId={null} onComplete={() => {}} onBack={onBack} />,
  },
  {
    id: "week-3",
    label: "Week 3 Worksheet",
    icon: FileText,
    group: "Course",
    description: "The Week 3 companion worksheet from the Mechano course.",
    render: (onBack) => <Week3Worksheet submissionId={null} onComplete={() => {}} onBack={onBack} />,
  },
];

const WORKSHEETS_BY_ID = new Map(WORKSHEETS.map((w) => [w.id, w]));

const GROUP_ORDER = ["Business", "Personal growth", "Course"];

const WorksheetsPage = () => {
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const w = params.get("w") || params.get("worksheet");
    return w && WORKSHEETS_BY_ID.has(w) ? w : null;
  });

  const selected = selectedId ? WORKSHEETS_BY_ID.get(selectedId)! : null;

  const goBack = () => {
    setSelectedId(null);
    navigate("/worksheets", { replace: true });
  };

  if (selected) {
    return (
      <div className="w-full">
        {selected.render(goBack)}
      </div>
    );
  }

  const groups = GROUP_ORDER.map((g) => ({
    group: g,
    items: WORKSHEETS.filter((w) => w.group === g),
  })).filter((g) => g.items.length > 0);

  return (
    <AppLayout>
      <div className="w-full">
        <div className="mb-6">
          <PageHeader
            icon={BookOpen}
            title="Worksheets"
            subtitle="Personal-growth and business exercises — open one, complete it honestly, answers save automatically."
          />
        </div>

        {groups.map(({ group, items }) => (
          <section key={group} className="mb-8">
            <h2 className="mb-3 text-[12px] font-semibold text-muted-foreground">
              {group}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((w) => (
                <button
                  key={w.id}
                  onClick={() => navigate(`/worksheets?w=${w.id}`)}
                  className="group rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
                >
                  <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary-strong">
                    <w.icon size={16} />
                  </span>
                  <h3 className="mb-1 break-words text-[13px] font-semibold tracking-tight text-foreground">{w.label}</h3>
                  <p className="break-words text-[13px] leading-relaxed text-muted-foreground">{w.description}</p>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </AppLayout>
  );
};

export default WorksheetsPage;
