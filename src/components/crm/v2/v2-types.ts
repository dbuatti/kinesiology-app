import { AppointmentWithClient } from "@/types/crm";

export interface PhaseProps {
  appointment: AppointmentWithClient;
  history: any[];
  onUpdate: () => void;
  saveField: (field: string, value: any) => Promise<void>;
  updatePriorityPattern: (category: string, itemName: string, status: string | null, side?: 'L' | 'R') => Promise<void>;
  onJumpToPhase: (index: number) => void;
  /** True when the phase is rendered inside the v3 one-page scroll. */
  onePage?: boolean;
  /** One-pager only: open the in-session Belief Shifting sheet. */
  onOpenBeliefShifting?: () => void;
}
