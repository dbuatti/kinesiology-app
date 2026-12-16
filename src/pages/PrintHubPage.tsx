import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Printer,
  FileText,
  Zap,
  Brain,
  Move,
  Heart,
  Baby,
  ChevronRight,
  Search,
  X,
  BookOpen,
  ClipboardList,
  type LucideIcon,
} from "lucide-react";
import AppLayout from "@/components/crm/AppLayout";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface PrintItem {
  id: string;
  label: string;
  desc: string;
  format: string;
  icon: LucideIcon;
  path: string;
}

interface PrintSection {
  id: string;
  category: string;
  description: string;
  items: PrintItem[];
}

const PRINT_SECTIONS: PrintSection[] = [
  {
    id: "reference",
    category: "Reference sheets",
    description: "Maps and tables for rapid clinical lookup.",
    items: [
      {
        id: "cn-ref",
        label: "Cranial Nerve Map",
        desc: "12 nerves grouped by nuclei with stim protocols.",
        format: "A4 landscape",
        icon: Zap,
        path: "/resources/cranial-nerves/print",
      },
      {
        id: "bz-ref",
        label: "Brain Zone Map",
        desc: "Cortical and subcortical hand placements.",
        format: "A4 portrait / landscape",
        icon: Brain,
        path: "/resources/brain-zones/print",
      },
      {
        id: "ja-ref",
        label: "Joint Action Table",
        desc: "Movement geometry across all three planes.",
        format: "A4 portrait / landscape",
        icon: Move,
        path: "/resources/joint-actions/print",
      },
      {
        id: "hw-ref",
        label: "Heart Wall Table",
        desc: "Subconscious barrier emotions and muscles.",
        format: "A4 portrait",
        icon: Heart,
        path: "/resources/heart-wall/print",
      },
      {
        id: "emotions-process-ref",
        label: "Emotions Process",
        desc: "Emotions process and organ pulse points, double-sided.",
        format: "A4 portrait",
        icon: Heart,
        path: "/resources/emotions-process/print",
      },
      {
        id: "prs-ref",
        label: "Pathway / Reflex / Stim Grid",
        desc: "Primitive reflexes and cranial nerves by pathway with stims.",
        format: "A4 portrait",
        icon: Zap,
        path: "/resources/pathway-reflex-stim/print",
      },
    ],
  },
  {
    id: "worksheets",
    category: "Worksheets & logs",
    description: "Step-by-step sheets and logs to fill in during a session.",
    items: [
      {
        id: "cn-ws",
        label: "Cranial Nerve Log",
        desc: "Detailed checklist for all 12 nerves.",
        format: "A4 landscape",
        icon: FileText,
        path: "/resources/cranial-nerves/worksheet",
      },
      {
        id: "pr-ws",
        label: "Primitive Reflex Log",
        desc: "Foundational OS assessment and fractal logic.",
        format: "A4 landscape",
        icon: Baby,
        path: "/resources/primitive-reflexes/worksheet",
      },
      {
        id: "ctm-ws",
        label: "CTM Worksheet",
        desc: "Cellular Tissue Memory — screen, node, 3 systems, stack correction.",
        format: "A4 portrait",
        icon: Brain,
        path: "/resources/ctm/worksheet",
      },
      {
        id: "belief-ws",
        label: "Belief Shifting Worksheet",
        desc: "Psych Alchemy belief loop — entry, identity check, checks, re-test, integrate.",
        format: "A4 portrait",
        icon: FileText,
        path: "/resources/belief-shifting/worksheet",
      },
      {
        id: "lovett-ws",
        label: "Lovett-Brother Muscle & Organ Map",
        desc: "Organ → muscle → spinal level → Lovett partner, with ESR cross-check boxes.",
        format: "A4 portrait",
        icon: Move,
        path: "/resources/lovett-brother/worksheet",
      },
    ],
  },
  {
    id: "documents",
    category: "Documents & workbooks",
    description: "Long-form printable notes and interactive worksheets.",
    items: [
      {
        id: "practice-notes",
        label: "Practice Notes",
        desc: "PEACE process, hierarchy, reflexes, cranial nerves, brain zones, Lovett-Brother and key muscles.",
        format: "Printable notes",
        icon: FileText,
        path: "/notes-doc",
      },
      {
        id: "worksheets",
        label: "Personal & Business Worksheets",
        desc: "Interactive personal-growth, business and Mechano Week 3 worksheets.",
        format: "Online",
        icon: BookOpen,
        path: "/worksheets",
      },
    ],
  },
];

const ALL_COUNT = PRINT_SECTIONS.reduce((n, s) => n + s.items.length, 0);

export function PrintHubTool() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string>("all");

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PRINT_SECTIONS.filter((s) => filter === "all" || s.id === filter)
      .map((s) => ({
        ...s,
        items: s.items.filter((item) => {
          if (!q) return true;
          return [item.label, item.desc, item.format, s.category]
            .join(" ")
            .toLowerCase()
            .includes(q);
        }),
      }))
      .filter((s) => s.items.length > 0);
  }, [query, filter]);

  const visibleCount = sections.reduce((n, s) => n + s.items.length, 0);
  const isFiltering = query.trim().length > 0 || filter !== "all";

  const clearFilters = () => {
    setQuery("");
    setFilter("all");
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-5 sm:px-6 lg:px-8">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-[300px]">
          <Search
            size={15}
            strokeWidth={1.85}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/70"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search printouts…"
            aria-label="Search printouts"
            className="h-9 w-full rounded-lg border border-border bg-background pl-9 pr-9 text-[13px] text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-0.5 rounded-xl bg-muted/60 p-1">
            <button
              type="button"
              onClick={() => setFilter("all")}
              aria-pressed={filter === "all"}
              className={cn(
                "flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold transition-colors",
                filter === "all"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              All
              <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                {ALL_COUNT}
              </span>
            </button>
            {PRINT_SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setFilter(s.id)}
                aria-pressed={filter === s.id}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold transition-colors",
                  filter === s.id
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {s.category}
                <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                  {s.items.length}
                </span>
              </button>
            ))}
          </div>

          {isFiltering && (
            <span className="text-[12px] tabular-nums text-muted-foreground">
              {visibleCount} shown
            </span>
          )}
        </div>
      </div>

      {/* Results */}
      {sections.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border px-6 py-12 text-center">
          <Search size={20} className="text-muted-foreground/50" />
          <div>
            <p className="text-[13px] font-semibold text-foreground">No printouts match that search</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Try a different word or show everything.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={clearFilters} className="h-8 rounded-lg text-[12px]">
            Clear search
          </Button>
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          {sections.map((section) => (
            <section key={section.id}>
              <div className="mb-1.5 flex items-baseline justify-between gap-4 px-0.5">
                <h2 className="text-[13px] font-semibold tracking-tight text-foreground">
                  {section.category}
                </h2>
                <p className="hidden text-right text-[12px] text-muted-foreground sm:block">
                  {section.description}
                </p>
              </div>

              <div className="grid border-t border-border/70 sm:grid-cols-2 sm:gap-x-8">
                {section.items.map((item) => (
                  <Link
                    key={item.id}
                    to={item.path}
                    className="group -mx-2 flex items-start gap-3 rounded-lg border-b border-border/60 px-2 py-2.5 transition-colors hover:bg-foreground/[0.03] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/[0.07] text-primary-strong transition-colors group-hover:bg-primary/10">
                      <item.icon size={15} strokeWidth={1.85} />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-[13px] font-semibold leading-tight tracking-tight text-foreground">
                          {item.label}
                        </span>
                        <span className="rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5 text-[10px] font-medium leading-none text-muted-foreground">
                          {item.format}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-[12px] leading-snug text-muted-foreground">
                        {item.desc}
                      </span>
                    </span>

                    <ChevronRight
                      size={15}
                      className="mt-1.5 shrink-0 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                    />
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Notes */}
      <div className="mt-8 space-y-2 border-t border-border/70 pt-4 text-[12px] leading-relaxed text-muted-foreground">
        <p className="flex items-start gap-2">
          <Printer size={14} strokeWidth={1.85} className="mt-0.5 shrink-0 text-primary" />
          <span>
            Every sheet is formatted for A4 printing — orientation is shown next to each item.
            Print at 100% to keep the layout exact.
          </span>
        </p>
        <p className="flex items-start gap-2">
          <ClipboardList size={14} strokeWidth={1.85} className="mt-0.5 shrink-0 text-primary" />
          <span>
            Session Worksheet, Grid Sheet and in-session assessments print from inside an
            appointment — open an appointment and use Print / Grid Sheet.
          </span>
        </p>
      </div>
    </div>
  );
}

const PrintHubPage = () => (
  <AppLayout>
    <PrintHubTool />
  </AppLayout>
);

export default PrintHubPage;
