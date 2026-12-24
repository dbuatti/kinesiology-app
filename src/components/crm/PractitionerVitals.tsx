
import { useState, useEffect } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FlaskConical, Activity, CheckCircle2, X } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { showSuccess, showError } from "@/utils/toast";
import BoltTimer from "./BoltTimer";
import CoherenceAssessment from "./CoherenceAssessment";
import { cn } from "@/lib/utils";
import { getSelfClient, SELF_SESSION_BILLING } from "@/lib/selfPractice";

interface PractitionerVitalsProps {
  onComplete: () => void;
}

const PractitionerVitals = ({ onComplete }: PractitionerVitalsProps) => {
  const [loading, setLoading] = useState(false);
  const [selfClient, setSelfClient] = useState<any>(null);
  const [activeTest, setActiveTest] = useState<'bolt' | 'coherence' | null>(null);
  const [results, setResults] = useState<{ bolt?: number; coherence?: number }>({});

  useEffect(() => {
    const fetchSelf = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      setSelfClient(await getSelfClient());
    };
    fetchSelf();
  }, []);

  const handleSaveResult = async (data: any) => {
    if (!selfClient) return;
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const now = new Date();

      const { error } = await supabase
        .from('appointments')
        .insert({
          user_id: user!.id,
          client_id: selfClient.id,
          date: now.toISOString(),
          status: "Completed",
          name: `Morning Vitals - ${now.toLocaleDateString()}`,
          ...data,
          ...SELF_SESSION_BILLING
        });

      if (error) throw error;

      setResults(prev => ({ ...prev, ...data }));
      setActiveTest(null);
      showSuccess("Vitals logged to your history.");
      
      if (results.bolt || data.bolt_score) {
        if (results.coherence || data.coherence_score) {
          onComplete();
        }
      }
    } catch (err: any) {
      showError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <button
          onClick={() => setActiveTest('bolt')}
          className={cn(
            "p-4 rounded-xl border transition-colors text-left group",
            results.bolt 
              ? "bg-primary/[0.06] border-primary/25" 
              : "bg-card border-border hover:border-primary/30"
          )}
        >
          <div className="flex items-center justify-between mb-3">
            <div className={cn(
              "w-9 h-9 rounded-lg flex items-center justify-center transition-colors",
              results.bolt ? "bg-primary/15 text-primary-strong" : "bg-primary/10 text-primary-strong"
            )}>
              <FlaskConical size={16} />
            </div>
            {results.bolt && <CheckCircle2 className="text-primary-strong" size={16} />}
          </div>
          <p className="text-[11px] font-medium text-muted-foreground">Step 1</p>
          <h4 className="text-[13px] font-semibold tracking-tight text-foreground">Log BOLT score</h4>
          <p className="text-[12px] text-muted-foreground mt-0.5">Target: 40s for clinical peak.</p>
          {results.bolt && (
            <p className="mt-2.5 text-[18px] font-semibold tabular-nums text-primary-strong">{results.bolt}s</p>
          )}
        </button>

        <button
          onClick={() => setActiveTest('coherence')}
          className={cn(
            "p-4 rounded-xl border transition-colors text-left group",
            results.coherence 
              ? "bg-primary/[0.06] border-primary/25" 
              : "bg-card border-border hover:border-primary/30"
          )}
        >
          <div className="flex items-center justify-between mb-3">
            <div className={cn(
              "w-9 h-9 rounded-lg flex items-center justify-center transition-colors",
              results.coherence ? "bg-primary/15 text-primary-strong" : "bg-primary/10 text-primary-strong"
            )}>
              <Activity size={16} />
            </div>
            {results.coherence && <CheckCircle2 className="text-primary-strong" size={16} />}
          </div>
          <p className="text-[11px] font-medium text-muted-foreground">Step 2</p>
          <h4 className="text-[13px] font-semibold tracking-tight text-foreground">Log coherence</h4>
          <p className="text-[12px] text-muted-foreground mt-0.5">Sync your heart and brain.</p>
          {results.coherence && (
            <p className="mt-2.5 text-[18px] font-semibold tabular-nums text-primary-strong">{results.coherence.toFixed(2)}</p>
          )}
        </button>
      </div>

      {activeTest === 'bolt' && (
        <Card className="rounded-xl border border-border bg-card overflow-hidden animate-in fade-in duration-300">
          <CardContent className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-semibold tracking-tight text-foreground">Practitioner BOLT</h3>
              <Button variant="ghost" size="icon" onClick={() => setActiveTest(null)} className="h-8 w-8 rounded-lg text-muted-foreground" aria-label="Close test" title="Close test" >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <BoltTimer 
              initialScore={null} 
              onScoreRecorded={(score) => handleSaveResult({ bolt_score: score })} 
              isSaving={loading} 
            />
          </CardContent>
        </Card>
      )}

      {activeTest === 'coherence' && (
        <Card className="rounded-xl border border-border bg-card overflow-hidden animate-in fade-in duration-300">
          <CardContent className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-semibold tracking-tight text-foreground">Practitioner coherence</h3>
              <Button variant="ghost" size="icon" onClick={() => setActiveTest(null)} className="h-8 w-8 rounded-lg text-muted-foreground" aria-label="Close test" title="Close test" >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <CoherenceAssessment 
              appointmentId="temp"
              initialHeartRate={null}
              initialBreathRate={null}
              initialCoherenceScore={null}
              onUpdate={() => {}}
              onSave={(data) => handleSaveResult(data)}
              flat
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default PractitionerVitals;