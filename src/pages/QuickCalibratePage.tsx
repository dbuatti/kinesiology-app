import { PageHeader } from "@/components/shared/PageHeader";

import AppLayout from "@/components/crm/AppLayout";

import PathwayLogicWizard from "@/components/crm/PathwayLogicWizard";
import { Zap, ShieldCheck, Info } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function QuickCalibrateTool() {
  return (
      <div className="space-y-8 w-full">


        <PageHeader
          icon={Zap}
          title="Quick Calibrate"
          subtitle="Standalone pathway logic for quick clinical checks and self-correction."
        />

        <Alert className="bg-chart-primary/10 border-chart-primary/20 rounded-xl">
          <Info className="h-4 w-4 text-primary" />
          <AlertDescription className="text-[13px] text-foreground">
            <strong className="font-medium">Note:</strong> This is a sandbox mode. Data generated here is not saved to any specific client record. Use this for rapid testing or personal practice.
          </AlertDescription>
        </Alert>
        
        <PathwayLogicWizard 
          onSave={(_summary) => {
            // In quick mode, we just show a success message since there's no appointment to save to
            //
          }} 
        />

        <div className="p-4 bg-card text-foreground rounded-xl border border-border relative overflow-hidden">
          <div className="absolute top-0 right-0 p-6 opacity-[0.06]">
            <ShieldCheck size={80} />
          </div>
          <h4 className="text-[13px] font-semibold tracking-tight flex items-center gap-2 mb-1.5">
            <ShieldCheck size={15} className="text-primary" /> Clinical safety
          </h4>
          <p className="text-[13px] text-muted-foreground leading-relaxed relative z-10">
            Always ensure the system is in a receptive state before applying deep neurological corrections. If the IM remains inhibited after 3 layers, check for SNS dominance.
          </p>
        </div>
      </div>
  );
};

const QuickCalibratePage = () => (
  <AppLayout>
    <QuickCalibrateTool />
  </AppLayout>
);

export default QuickCalibratePage;