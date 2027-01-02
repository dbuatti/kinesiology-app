import type { ComponentType } from "react";
import { cn } from "@/lib/utils";

export interface CorrectionsSidebarItem {
  id: string;
  label: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  /** Optional group heading rendered above the first item that uses it. */
  group?: string;
}

interface CorrectionsSidebarProps {
  items: CorrectionsSidebarItem[];
  activeId: string;
  setActiveId: (id: string) => void;
  tabAccent: string;
}

const CorrectionsSidebar = ({ items, activeId, setActiveId, tabAccent }: CorrectionsSidebarProps) => {
  return (
    <aside className="flex shrink-0 flex-wrap gap-1 border-b border-border/60 p-2.5 md:block md:w-44 md:self-start md:max-h-full md:space-y-0.5 md:overflow-y-auto md:border-b-0 md:border-r">
      {items.map((item, i) => {
        const Icon = item.icon;
        const isActive = activeId === item.id;
        const showGroup = !!item.group && item.group !== items[i - 1]?.group;
        return (
          <div key={item.id} className="contents md:block">
            {showGroup && (
              <p
                className={cn(
                  "basis-full px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground/40",
                  i === 0 ? "pt-0" : "pt-2.5"
                )}
              >
                {item.group}
              </p>
            )}
            <button
              onClick={() => setActiveId(item.id)}
              aria-current={isActive ? "true" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-lg px-3 text-left text-[13px] font-medium transition-colors md:min-h-0 md:w-full md:gap-2.5 md:px-2.5 md:py-2 md:text-[11px]",
                isActive
                  ? tabAccent
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              )}
            >
              <Icon size={14} className="shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          </div>
        );
      })}
    </aside>
  );
};

export default CorrectionsSidebar;
