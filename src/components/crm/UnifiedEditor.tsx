import { useEffect, useId, useMemo, useState, type ReactNode, type ElementType } from "react";
import { cn } from "@/lib/utils";
import { motion, LayoutGroup } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ChevronDown, ChevronLeft, Search, X } from "lucide-react";

export interface UnifiedEditorSection {
  id: string;
  label: string;
  icon?: ElementType;
  group?: string;
  badge?: string;
  render: () => ReactNode;
}

interface UnifiedEditorProps {
  sections: UnifiedEditorSection[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  leftTitle?: string;
  rightHeader?: ReactNode;
  emptyState?: ReactNode;
  className?: string;
  /** Floating "Back to list" pill on phones. Defaults to true. */
  mobileBack?: boolean;
}

const UnifiedEditor = ({
  sections,
  selectedId,
  onSelect,
  leftTitle,
  rightHeader,
  emptyState,
  className,
  mobileBack = true,
}: UnifiedEditorProps) => {
  const selected = sections.find((s) => s.id === selectedId) ?? null;
  const scope = useId();
  const [query, setQuery] = useState("");

  // Long trees (the Library) get a filter and collapsible groups; short
  // tool lists stay fully open.
  const collapsibleGroups = sections.length > 8;

  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(() => {
    if (!collapsibleGroups) return new Set();
    const groups = Array.from(new Set(sections.map((s) => s.group ?? "")));
    if (selectedId) {
      const activeGroup = sections.find((s) => s.id === selectedId)?.group ?? "";
      return new Set(groups.filter((g) => g !== activeGroup));
    }
    return new Set(groups);
  });

  // Selecting something from outside the tree (e.g. a shortcut or search)
  // reveals its group.
  useEffect(() => {
    if (!collapsibleGroups) return;
    const group = sections.find((s) => s.id === selectedId)?.group ?? "";
    if (!group) return;
    setCollapsedGroups((prev) => {
      if (!prev.has(group)) return prev;
      const next = new Set(prev);
      next.delete(group);
      return next;
    });
  }, [selectedId, sections, collapsibleGroups]);

  const toggleGroup = (group: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(group)) next.delete(group);
      else next.add(group);
      return next;
    });
  };

  const trimmedQuery = query.trim().toLowerCase();

  const grouped = useMemo(() => {
    const filtered = sections.filter((s) => {
      if (!trimmedQuery) return true;
      const haystack = `${s.label} ${s.group ?? ""}`.toLowerCase();
      return haystack.includes(trimmedQuery);
    });
    return filtered.reduce<Record<string, UnifiedEditorSection[]>>((acc, s) => {
      const key = s.group ?? "";
      (acc[key] ??= []).push(s);
      return acc;
    }, {});
  }, [sections, trimmedQuery]);

  const groupKeys = Object.keys(grouped);

  return (
    <div className={cn("flex h-full w-full overflow-hidden", className)}>
      <aside
        className={cn(
          "shrink-0 w-full md:max-w-[236px] lg:max-w-[252px] border-r border-border bg-sidebar/60 flex flex-col",
          selected && "hidden md:flex"
        )}
      >
        {leftTitle && (
          <div className="shrink-0 px-5 h-12 flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold tracking-[-0.01em] text-foreground">
              {leftTitle}
            </span>
            {collapsibleGroups && (
              <span className="text-[11px] font-medium tabular-nums text-muted-foreground/70">
                {sections.length}
              </span>
            )}
          </div>
        )}

        {collapsibleGroups && (
          <div className="shrink-0 px-3 pb-2">
            <div className="relative">
              <Search
                size={13}
                strokeWidth={1.85}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground/60"
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter references…"
                aria-label="Filter references"
                className="h-11 md:h-8 w-full rounded-lg border border-border bg-background pl-8 pr-7 text-[12px] text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear filter"
                  className="absolute right-2 top-1/2 flex h-4 w-4 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X size={11} />
                </button>
              )}
            </div>
          </div>
        )}

        <ScrollArea className="flex-1">
          <LayoutGroup id={scope}>
            <nav className="px-3 pb-6 pt-1 space-y-3">
              {groupKeys.length === 0 && (
                <p className="px-2.5 py-2 text-[12px] text-muted-foreground">
                  No references match “{query.trim()}”.
                </p>
              )}
              {groupKeys.map((groupKey) => {
                const items = grouped[groupKey];
                const collapsed = collapsibleGroups && collapsedGroups.has(groupKey);
                const isOpen = !collapsed || trimmedQuery.length > 0;
                return (
                  <div key={groupKey} className="space-y-0.5">
                    {groupKey && collapsibleGroups ? (
                      <button
                        type="button"
                        onClick={() => toggleGroup(groupKey)}
                        aria-expanded={isOpen}
                        disabled={trimmedQuery.length > 0}
                        className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-3 md:py-1 text-left text-[13px] md:text-[11px] font-medium text-muted-foreground/80 transition-colors hover:bg-foreground/[0.03] hover:text-foreground disabled:hover:bg-transparent disabled:hover:text-muted-foreground/80"
                      >
                        <span className="truncate">{groupKey}</span>
                        <span className="flex shrink-0 items-center gap-1 text-[10px] tabular-nums text-muted-foreground/60">
                          {items.length}
                          <ChevronDown
                            size={12}
                            className={cn(
                              "transition-transform duration-200",
                              isOpen && "rotate-180",
                              trimmedQuery.length > 0 && "opacity-0"
                            )}
                          />
                        </span>
                      </button>
                    ) : (
                      groupKey && (
                        <p className="px-2.5 mb-1 text-[11px] font-medium text-muted-foreground/80">
                          {groupKey}
                        </p>
                      )
                    )}

                    {isOpen &&
                      items.map((s) => {
                        const active = s.id === selectedId;
                        return (
                          <button
                            key={s.id}
                            onClick={() => onSelect(s.id)}
                            className={cn(
                              "relative w-full flex items-center gap-2.5 h-11 md:h-8 px-2.5 rounded-[7px] text-[13px] font-medium text-left",
                              active
                                ? "text-foreground"
                                : "text-muted-foreground hover:text-foreground hover:bg-foreground/[0.045]"
                            )}
                          >
                            {active && (
                              <motion.span
                                layoutId={`ue-pill-${scope}`}
                                className="absolute inset-0 rounded-[7px] bg-card shadow-sm ring-1 ring-border/70"
                                transition={{ type: "spring", stiffness: 520, damping: 42 }}
                              />
                            )}
                            {s.icon && (
                              <s.icon
                                size={15}
                                strokeWidth={active ? 2 : 1.75}
                                className={cn("relative shrink-0", active && "text-primary")}
                              />
                            )}
                            <span className="relative flex-1 truncate">{s.label}</span>
                            {s.badge && (
                              <span className="relative text-[11px] font-medium tabular-nums text-muted-foreground">
                                {s.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                  </div>
                );
              })}
            </nav>
          </LayoutGroup>
        </ScrollArea>
      </aside>

      <section className={cn("flex-1 min-w-0 flex flex-col h-full", !selected && "hidden md:flex")}>
        {rightHeader && (
          <div className="shrink-0 border-b border-border bg-background/80 backdrop-blur-xl">
            {rightHeader}
          </div>
        )}
        <div className="flex-1 overflow-auto">
          <motion.div
            key={selectedId ?? "empty"}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="h-full"
          >
            {selected ? (
              selected.render()
            ) : emptyState ? (
              emptyState
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-muted-foreground/60 gap-2 p-8">
                <p className="text-sm">Choose something from the list</p>
              </div>
            )}
          </motion.div>
        </div>
      </section>

      {selected && mobileBack && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onSelect("")}
          className="md:hidden fixed bottom-[calc(72px+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-40 h-9 gap-1 rounded-full bg-card/90 px-4 text-[13px] font-medium shadow-lg border border-border backdrop-blur-xl"
        >
          <ChevronLeft size={14} /> Back
        </Button>
      )}
    </div>
  );
};

export default UnifiedEditor;
