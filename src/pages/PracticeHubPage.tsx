import { useMemo, useState } from "react";
import { User, Trophy, Brain, Zap, ListChecks } from "lucide-react";
import UnifiedEditor, { type UnifiedEditorSection } from "@/components/crm/UnifiedEditor";
import { SelfPracticeTool } from "@/pages/SelfPracticePage";
import { ProceduresTool } from "@/pages/ProceduresPage";
import { QuizTool } from "@/pages/QuizPage";
import { QuickCalibrateTool } from "@/pages/QuickCalibratePage";
import { CranialNerveChallengeTool } from "@/components/crm/CranialNerveChallengeTool";

interface RawItem { id: string; label: string; icon: React.ElementType; group: string }

const TREE: RawItem[] = [
  { id: "self-practice", label: "Self Practice", icon: User, group: "Daily Practice" },
  { id: "cranial-challenge", label: "CN I–III 21-Day Challenge", icon: ListChecks, group: "Daily Practice" },
  { id: "procedures", label: "Procedures & Mastery", icon: Trophy, group: "Mastery" },
  { id: "quiz", label: "Knowledge Quiz", icon: Brain, group: "Mastery" },
  { id: "calibrate", label: "Quick Calibrate", icon: Zap, group: "Mastery" },
];

const VALID_IDS = new Set(TREE.map((t) => t.id));

const PracticeHubPage = () => {
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const tool = new URLSearchParams(window.location.search).get("tool");
    return tool && VALID_IDS.has(tool) ? tool : "self-practice";
  });

  const sections = useMemo<UnifiedEditorSection[]>(
    () => [
      { id: "self-practice", label: "Self Practice", icon: User, group: "Daily Practice", render: () => <SelfPracticeTool nested /> },
      { id: "cranial-challenge", label: "CN I–III 21-Day Challenge", icon: ListChecks, group: "Daily Practice", render: () => <div className="px-4 py-4 sm:p-6 lg:p-8"><CranialNerveChallengeTool /></div> },
      { id: "procedures", label: "Procedures & Mastery", icon: Trophy, group: "Mastery", render: () => <div className="p-5 sm:p-6 lg:p-8"><ProceduresTool /></div> },
      { id: "quiz", label: "Knowledge Quiz", icon: Brain, group: "Mastery", render: () => <QuizTool embedded onExit={() => setSelectedId("self-practice")} /> },
      { id: "calibrate", label: "Quick Calibrate", icon: Zap, group: "Mastery", render: () => <div className="p-5 sm:p-6 lg:p-8"><QuickCalibrateTool /></div> },
    ],
    []
  );

  const selected = sections.find((s) => s.id === selectedId) ?? null;

  const selectTool = (id: string) => {
    if (!VALID_IDS.has(id)) return;
    setSelectedId(id);
    const url = new URL(window.location.href);
    url.searchParams.set("tool", id);
    window.history.replaceState({}, "", url);
  };

  const groups = useMemo(() => {
    const map = new Map<string, RawItem[]>();
    TREE.forEach((item) => {
      const list = map.get(item.group) ?? [];
      list.push(item);
      map.set(item.group, list);
    });
    return Array.from(map.entries());
  }, []);

  return (
    <UnifiedEditor
      className="h-full"
      leftTitle="Practice Hub"
      mobileBack={false}
      rightHeader={
        selected ? (
          <div className="px-4 sm:px-6 h-12 flex items-center gap-2.5">
            {selected.icon && <selected.icon size={16} className="shrink-0 text-primary" />}
            <span className="hidden md:inline text-sm font-semibold text-foreground">{selected.label}</span>
            <div className="flex md:hidden flex-1 items-center">
              <label htmlFor="practice-tool-switcher" className="sr-only">
                Switch practice tool
              </label>
              <select
                id="practice-tool-switcher"
                value={selectedId ?? ""}
                onChange={(event) => selectTool(event.target.value)}
                className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-card px-2.5 text-[16px] font-medium text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:text-[13px]"
              >
                {groups.map(([group, items]) => (
                  <optgroup key={group} label={group}>
                    {items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>
        ) : null
      }
      sections={sections}
      selectedId={selectedId}
      onSelect={selectTool}
      emptyState={
        <div className="h-full flex flex-col items-center justify-center gap-4 p-8 text-center">
          <div className="w-16 h-16 rounded-2xl bg-chart-primary/10 flex items-center justify-center">
            <Trophy size={28} className="text-chart-primary" />
          </div>
          <div>
            <p className="text-[13px] font-semibold text-foreground">Select a practice tool</p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              Self practice, mastery tracking, quiz, and clinical references.
            </p>
          </div>
        </div>
      }
    />
  );
};

export default PracticeHubPage;
