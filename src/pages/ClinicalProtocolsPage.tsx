import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { useAppointment } from "@/hooks/useAppointment";
import { CranialNerveAssessment } from "@/components/crm/CranialNerveAssessment";
import { PrimitiveReflexAssessment } from "@/components/crm/PrimitiveReflexAssessment";
import { BrainZoneAssessment } from "@/components/crm/BrainZoneAssessment";
import { MuscleAssessment } from "@/components/crm/MuscleAssessment";
import EmotionsProtocolReference from "@/components/crm/EmotionsProtocolReference";
import MechanoreceptiveAssessment from "@/components/crm/MechanoreceptiveAssessment";
import HeartWallProtocol from "@/components/crm/HeartWallProtocol";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  Brain,
  Loader2,
  Zap,
  Heart,
  Activity,
  Shield,
  Dumbbell,
  RefreshCw,
  Eye,
  EyeOff,
  Save,
  Globe,
  ExternalLink,
  ClipboardCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

const SHOW_IMAGES_KEY = "fnh_protocols_show_images";
const REMEMBER_KEY = "fnh_protocols_remember_settings";

const PROTOCOLS = [
  { id: "cranial-nerves", label: "Cranial nerves", icon: Zap },
  { id: "primitive-reflexes", label: "Primitive reflexes", icon: RefreshCw },
  { id: "brain-zones", label: "Brain zones", icon: Brain },
  { id: "muscles", label: "Muscles", icon: Dumbbell },
  { id: "mechanoreceptive", label: "Mechanoreceptive", icon: Activity },
  { id: "emotions", label: "Emotions", icon: Heart },
  { id: "heart-wall", label: "Heart wall", icon: Shield },
];

export default function ClinicalProtocolsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { appointment, loading, updatePriorityPattern, saveField } = useAppointment(id);
  const [activeTab, setActiveTab] = useState("cranial-nerves");
  // integration_note isn't on the Appointment type; read it defensively.
  const savedIntegrationNote = (appointment as { integration_note?: string | null } | null)?.integration_note ?? "";
  const [integrationNote, setIntegrationNote] = useState(savedIntegrationNote);
  const [savingIntegration, setSavingIntegration] = useState(false);

  // The appointment loads after first render — sync the saved note in once it arrives.
  useEffect(() => {
    setIntegrationNote(savedIntegrationNote);
  }, [appointment?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Global UI Settings
  const [showImages, setShowImages] = useState(() => {
    const saved = localStorage.getItem(SHOW_IMAGES_KEY);
    return saved !== null ? JSON.parse(saved) : true;
  });
  const [rememberSettings] = useState(() => {
    const saved = localStorage.getItem(REMEMBER_KEY);
    return saved !== null ? JSON.parse(saved) : true;
  });

  useEffect(() => {
    if (rememberSettings) {
      localStorage.setItem(SHOW_IMAGES_KEY, JSON.stringify(showImages));
      localStorage.setItem(REMEMBER_KEY, JSON.stringify(rememberSettings));
    } else {
      localStorage.removeItem(SHOW_IMAGES_KEY);
      localStorage.removeItem(REMEMBER_KEY);
    }
  }, [showImages, rememberSettings]);

  if (loading) {
    return (
      <div role="status" aria-label="Loading protocols" className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background">
        <Loader2 className="animate-spin text-muted-foreground" size={20} />
        <p className="text-[13px] font-medium text-muted-foreground">Loading protocols…</p>
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <Shield size={22} />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-serif text-[26px] font-medium tracking-[-0.02em] text-foreground">Appointment not found</h1>
          <p className="text-[13px] text-muted-foreground">The requested session could not be located.</p>
        </div>
        <Button variant="outline" onClick={() => navigate("/appointments")} className="h-9 rounded-lg px-3.5 text-[13px] font-medium">
          Back to appointments
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/95 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(`/appointments/${id}`)}
              aria-label="Back to session"
              title="Back to session"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="min-w-0">
              <p className="truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
                {appointment.clients.name} · {format(new Date(appointment.date), "EEE d MMM yyyy")}
              </p>
              <h1 className="font-serif text-[22px] font-medium leading-tight tracking-[-0.02em] text-foreground">
                Clinical protocols
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 pr-1">
              <Switch id="show-images-global" checked={showImages} onCheckedChange={setShowImages} />
              <Label
                htmlFor="show-images-global"
                className="flex cursor-pointer items-center gap-1.5 text-[12px] font-medium text-muted-foreground"
              >
                {showImages ? <Eye size={14} /> : <EyeOff size={14} />}
                Images
              </Label>
            </div>
            <Button asChild variant="outline" className="h-8 gap-1.5 rounded-lg px-2.5 text-[12px] font-medium">
              <a href="https://fnhrefapp-ggs6ojfk.manus.space/brain-zones" target="_blank" rel="noopener noreferrer">
                <Globe size={13} /> Official app
                <ExternalLink size={11} className="opacity-60" />
              </a>
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div role="tablist" aria-label="Protocols" className="flex flex-wrap gap-1.5">
          {PROTOCOLS.map((p) => {
            const isActive = activeTab === p.id;
            const Icon = p.icon;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(p.id)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
                  isActive
                    ? "border-primary/30 bg-primary/10 text-primary-strong dark:text-primary"
                    : "border-border bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon size={13} />
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="mt-6">
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            {activeTab === "cranial-nerves" && (
              <CranialNerveAssessment
                appointmentId={id!}
                priorityPattern={appointment.priority_pattern}
                updatePriorityPattern={updatePriorityPattern}
                showImages={showImages}
              />
            )}

            {activeTab === "primitive-reflexes" && (
              <PrimitiveReflexAssessment
                appointmentId={id!}
                priorityPattern={appointment.priority_pattern}
                updatePriorityPattern={updatePriorityPattern}
              />
            )}

            {activeTab === "brain-zones" && (
              <BrainZoneAssessment
                priorityPattern={appointment.priority_pattern}
                updatePriorityPattern={updatePriorityPattern}
                showImages={showImages}
              />
            )}

            {activeTab === "muscles" && (
              <MuscleAssessment
                priorityPattern={appointment.priority_pattern}
                updatePriorityPattern={updatePriorityPattern}
                showImages={showImages}
              />
            )}

            {activeTab === "mechanoreceptive" && (
              <MechanoreceptiveAssessment
                appointmentId={id!}
                onSave={(summary) => saveField("modes_balances", summary)}
              />
            )}

            {activeTab === "emotions" && <EmotionsProtocolReference />}

            {activeTab === "heart-wall" && <HeartWallProtocol />}
          </div>
        </div>

        {/* Integration summary — session notes & homework */}
        <section aria-label="Integration summary" className="mt-10 border-t border-border/60 pt-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-strong">
              <ClipboardCheck size={16} />
            </div>
            <div>
              <h2 className="font-serif text-[18px] font-medium tracking-[-0.01em] text-foreground">Integration summary</h2>
              <p className="text-[11px] text-muted-foreground">Session notes & homework</p>
            </div>
          </div>
          <textarea
            className="mt-4 min-h-[180px] w-full rounded-xl border border-border bg-background p-4 text-[13px] leading-relaxed text-foreground transition-colors placeholder:text-muted-foreground/60 focus-visible:border-primary/40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
            placeholder="Document the primary correction and prescribed homework here…"
            value={integrationNote}
            onChange={(e) => setIntegrationNote(e.target.value)}
          />
          <div className="mt-3 flex justify-end">
            <Button
              className="h-9 gap-1.5 rounded-xl px-4 text-[13px] font-medium"
              disabled={savingIntegration}
              onClick={async () => {
                if (!id) return;
                setSavingIntegration(true);
                try {
                  await saveField("integration_note", integrationNote);
                } finally {
                  setSavingIntegration(false);
                }
              }}
            >
              {savingIntegration ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              Save integration note
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
