import { useEffect } from "react";
import { Brain, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import LimitingBeliefsTool from "./LimitingBeliefsTool";

interface BeliefShiftingSheetProps {
  open: boolean;
  onClose: () => void;
  clientId?: string;
  clientName?: string | null;
  appointmentId?: string;
}

/**
 * Full-screen in-session Belief Shifting workspace. Lives inside the session
 * or client page so launching it never navigates away or changes zone.
 */
const BeliefShiftingSheet = ({ open, onClose, clientId, clientName, appointmentId }: BeliefShiftingSheetProps) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Belief shifting${clientName ? ` with ${clientName}` : ""}`}
      className="fixed inset-0 z-[210] flex flex-col bg-background animate-in fade-in duration-200"
    >
      <div className="shrink-0 border-b border-border/60 bg-background/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[52px] w-full max-w-[1180px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Brain size={15} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold tracking-tight text-foreground">Belief shifting</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {clientName ? `Live session with ${clientName}` : "Live session workspace"}
              </p>
            </div>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onClose} className="h-8 shrink-0 rounded-lg text-[12px]">
            <X size={14} className="mr-1.5" /> Close
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-[1180px] px-4 py-5 sm:px-6 lg:px-8">
          <LimitingBeliefsTool
            clientId={clientId}
            appointmentId={appointmentId}
            clientName={clientName}
            singlePage
          />
        </div>
      </div>
    </div>
  );
};

export default BeliefShiftingSheet;
