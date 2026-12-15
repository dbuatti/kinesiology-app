import { Rows3, PanelsTopLeft } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useSessionPreferences, type SessionPageVersion } from "@/lib/session-preferences";

const LAYOUTS: { id: SessionPageVersion; label: string; blurb: string; icon: typeof Rows3 }[] = [
  {
    id: "onepager",
    label: "One-pager",
    blurb: "The whole PEACE session on one scroll, with the name and menus on the left.",
    icon: Rows3,
  },
  {
    id: "classic",
    label: "Classic",
    blurb: "The step-by-step session page, kept alongside the new one.",
    icon: PanelsTopLeft,
  },
];

/** Shared controls for Settings → Appearance and the session rail's quick settings. */
const SessionPreferencesControls = ({
  compact = false,
  onVersionChange,
}: {
  compact?: boolean;
  /** Optional follow-up (e.g. navigate the open session) after the layout changes. */
  onVersionChange?: (version: SessionPageVersion) => void;
}) => {
  const { version, setVersion, showLegacyTabs, setShowLegacyTabs } = useSessionPreferences();
  const chooseVersion = (next: SessionPageVersion) => {
    setVersion(next);
    onVersionChange?.(next);
  };

  return (
    <div className={cn("space-y-4", compact && "space-y-3")}>
      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground">Session page layout</p>
        {!compact && (
          <p className="text-xs text-muted-foreground">
            What opens at <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">/appointments/:id</code>. The other layout stays one click away inside a session.
          </p>
        )}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {LAYOUTS.map((layout) => {
            const Icon = layout.icon;
            const active = version === layout.id;
            return (
              <button
                key={layout.id}
                type="button"
                onClick={() => chooseVersion(layout.id)}
                aria-pressed={active}
                className={cn(
                  "rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
                  compact ? "p-2" : "p-3",
                  active
                    ? "border-primary bg-primary/[0.06]"
                    : "border-border/70 bg-muted/20 hover:border-border hover:bg-muted/40",
                )}
              >
                <span className={cn("flex items-center", compact ? "gap-1.5" : "gap-2")}>
                  <Icon size={compact ? 13 : 14} className={cn("shrink-0", active ? "text-primary-strong" : "text-muted-foreground")} />
                  <span
                    className={cn(
                      "whitespace-nowrap font-semibold",
                      compact ? "text-[12px]" : "text-[13px]",
                      active ? "text-primary-strong" : "text-foreground",
                    )}
                  >
                    {layout.label}
                  </span>
                </span>
                {!compact && (
                  <span className="mt-1 block text-[11px] leading-relaxed text-muted-foreground">{layout.blurb}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-start justify-between gap-4 rounded-xl border border-border/60 bg-muted/20 p-3">
        <div className="min-w-0 space-y-0.5">
          <p className="text-[13px] font-medium text-foreground">Primitive reflex &amp; cranial nerve tabs</p>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Brings the two original assessment tabs back to Preliminary. Off by default — Quick assess already covers both.
          </p>
        </div>
        <Switch
          checked={showLegacyTabs}
          onCheckedChange={setShowLegacyTabs}
          aria-label="Show primitive reflex and cranial nerve tabs in Preliminary"
        />
      </div>
    </div>
  );
};

export default SessionPreferencesControls;
