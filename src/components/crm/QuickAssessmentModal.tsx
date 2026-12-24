
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { FlaskConical, Activity } from "lucide-react";
import BoltTimer from "./BoltTimer";
import CoherenceAssessment from "./CoherenceAssessment";
import { supabase } from "@/integrations/supabase/client";
import { showSuccess, showError } from "@/utils/toast";
import { format } from "date-fns";

interface QuickAssessmentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientId: string;
  clientName: string;
  type: 'bolt' | 'coherence';
  onComplete: () => void;
}

const QuickAssessmentModal = ({ 
  open, 
  onOpenChange, 
  clientId, 
  clientName,
  type,
  onComplete 
}: QuickAssessmentModalProps) => {
  const [isSaving, setIsSaving] = useState(false);

  const handleSaveResult = async (data: any) => {
    setIsSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const now = new Date();
      const typeLabel = type === 'bolt' ? 'BOLT' : 'Coherence';

      // Create a "Quick Assessment" appointment record automatically
      const { error } = await supabase
        .from('appointments')
        .insert({
          user_id: user.id,
          client_id: clientId,
          date: now.toISOString(),
          tag: "Quick Assessment",
          status: "Completed",
          name: `${typeLabel} Assessment - ${format(now, "MMM d")}`,
          ...data
        });

      if (error) throw error;

      showSuccess(`${typeLabel} result saved for ${clientName}`);
      onComplete();
      onOpenChange(false);
    } catch (err: any) {
      showError(err.message || "Failed to save assessment");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] rounded-xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-serif font-medium tracking-tight flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 text-primary-strong flex items-center justify-center shrink-0">
              {type === 'bolt' ? <FlaskConical size={18} /> : <Activity size={18} />}
            </div>
            Quick {type === 'bolt' ? 'BOLT' : 'coherence'} test
          </DialogTitle>
          <DialogDescription className="text-[13px] text-muted-foreground">
            Performing assessment for <span className="text-foreground font-semibold">{clientName}</span>. This will create a new record in the client's history.
          </DialogDescription>
        </DialogHeader>

        <div className="py-3">
          {type === 'bolt' ? (
            <BoltTimer 
              initialScore={null} 
              onScoreRecorded={(score) => handleSaveResult({ bolt_score: score })}
              isSaving={isSaving}
            />
          ) : (
            <div className="space-y-4">
              <CoherenceAssessment 
                appointmentId="temp"
                initialHeartRate={null}
                initialBreathRate={null}
                initialCoherenceScore={null}
                onUpdate={() => {}}
                onSave={(data) => handleSaveResult(data)}
              />
              <p className="text-[11px] text-muted-foreground text-center">
                Use the Save button inside the tool to log the findings.
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default QuickAssessmentModal;