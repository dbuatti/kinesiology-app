import { useState, useCallback, useMemo, useEffect } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight, X, Brain, Activity, Zap, Heart, Hand, Info, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { showSuccess, showError } from "@/utils/toast";
import { CRANIAL_NERVES } from "@/data/cranial-nerve-data";
import { JOINT_ACTION_LIBRARY } from "@/data/joint-action-data";
import { BRAIN_REFLEX_POINTS } from "@/data/brain-reflex-data";

/* ------------------------------------------------------------------ */
/*  CTM Content (from user's guide)                                   */
/* ------------------------------------------------------------------ */

export interface CTMPhase {
  id: string;
  label: string;
}

export const CTM_PHASES: CTMPhase[] = [
  { id: "screen", label: "The Screen" },
  { id: "node", label: "Find Node" },
  { id: "systems", label: "Find 3 Systems" },
  { id: "correction", label: "The Correction" },
];

export const CTM_SYSTEM_GROUPS = [
  { key: "heart-wall", label: "Heart-Wall Emotions", cue: "Emotion + organ–muscle pair", icon: Heart },
  { key: "brain-zones", label: "Brain Zones / Cranial Nerves", cue: "Cortical & subcortical zones, CN I–XII", icon: Brain },
  { key: "organs", label: "Organs / Glands", cue: "Wrist pulses — L / R, deep & light", icon: Activity },
  { key: "joints", label: "Joints (Axial & Appendicular)", cue: "Spine first, then peripheral; L / R + level", icon: Hand },
  { key: "cranial-sutures", label: "Cranial Sutures", cue: "Sagittal, coronal, lambdoidal, squamous + minor", icon: Activity },
  { key: "fascia", label: "Fascia (NEW 2026)", cue: "Bilateral PSIS → ASIS swipe", icon: Zap },
  { key: "meridians", label: "Meridians (NEW 2026)", cue: "Yuan (source) or alarm points", icon: Activity },
];

/* ------------------------------------------------------------------ */
/*  CTM 2026 revision — primary memory nodes (from the FNH reference)  */
/* ------------------------------------------------------------------ */
type CTMNode = {
  key: string;
  label: string;
  loc: string;
  type: "head" | "body";
  role: string;
  note: string;
};

const CTM_NODES: CTMNode[] = [
  {
    key: "cerebellum",
    label: "Cerebellum",
    loc: "GV16 / Head",
    type: "head",
    role: "Motor memory and coordination. All motor control pathways are processed here. Motor patterns from past injuries, repetitive strain, or trauma are stored at this node.",
    note: "Most commonly found in structural and movement-based presentations.",
  },
  {
    key: "sphenoid",
    label: "Sphenoid",
    loc: "Temple (R or L) / Head",
    type: "head",
    role: "Sits against the pituitary gland. The sphenoid pump milks the pituitary via the SBJ rhythm. Sphenoid tilt has been associated with mood dysregulation and hormonal patterns.",
    note: "Lateralise to find R or L sphenoid. Common in hormonal, mood, and endocrine presentations.",
  },
  {
    key: "thalamus",
    label: "Thalamus",
    loc: "Occipitalis (posterior skull) / Head",
    type: "head",
    role: "The sensory relay centre. All sensory information routes through the thalamus. Nociceptive pathways and central sensitisation patterns are housed here.",
    note: "Common in chronic pain, central sensitisation, and sensory processing presentations.",
  },
  {
    key: "cn1",
    label: "CN1 / Olfactory",
    loc: "Between the eyebrows / Head",
    type: "head",
    role: "Plugs directly into the limbic system without a thalamic relay. A smell present during a traumatic event can become part of the neuro tag and re-trigger the whole pattern years later. This is why strong essential oils or incense in clinic can create false positives.",
    note: "Avoid strong essential oils or incense in clinic. Common in trauma presentations where smell is a trigger.",
  },
  {
    key: "thymus",
    label: "Thymus",
    loc: "Below clavicles, sternum / Body",
    type: "body",
    role: "The boss of the immune system. Immune memory and immune-mediated inflammatory patterns are housed here. Relevant in autoimmune, allergic, and chronic inflammatory presentations.",
    note: "Common in immune-driven presentations, post-viral conditions, and autoimmune patterns.",
  },
  {
    key: "thoracic-duct",
    label: "Left Thoracic Duct / Cisterna Chyli",
    loc: "Middle lymphatic zone, below sternum / Body",
    type: "body",
    role: "Drains the left brain and the rest of the body's lymphatic system. The cisterna chyli is the main lymphatic reservoir. Lymphatic stagnation and immune-lymphatic patterns are stored here.",
    note: "Common in lymphatic congestion, left-sided presentations, and post-infection patterns.",
  },
  {
    key: "umbilicus",
    label: "Umbilicus",
    loc: "Navel / Body",
    type: "body",
    role: "Related to stem cells and the body's original developmental blueprint. The umbilicus holds the earliest cellular memory and is connected to the body's core organisational field.",
    note: "Common in deep constitutional patterns, early developmental trauma, and longstanding chronic presentations.",
  },
];

const CTM_REMOVED_NODES = [
  { name: "Diaphragm", reason: "Used in the 2024 version. Removed in 2026 because it is difficult to isolate cleanly in practice." },
  { name: "SCM (Sternocleidomastoid)", reason: "Used in the 2024 version. Removed in 2026 because it is difficult to isolate cleanly in practice." },
];

const CTM_CHANGES = [
  {
    area: "Memory nodes",
    before: "9 nodes including Diaphragm and SCM",
    now: "7 core nodes. Diaphragm and SCM rarely test as primary node in practice (hard to isolate) — kept in back pocket, not front list.",
  },
  {
    area: "Systems menu",
    before: "5 systems: Heart-wall, Brain Zones, Organs, Joints, Sutures",
    now: "7 systems. Added Fascia (bilateral PSIS → ASIS swipe) and Meridians (alarm/source points). Still find three only.",
  },
  {
    area: "Framing",
    before: "Holographic memory / fascial storage presented as primary mechanism",
    now: "Neurotag is the defensible anchor. Holographic / tissue memory idea kept as inspiration. Hold the premise honestly.",
  },
  {
    area: "Emphasis",
    before: "Full process taught as a standalone procedure",
    now: "Targeted use to bulletproof the priority-primary is the everyday application. The 5–10s lag and write-as-you-go are foregrounded.",
  },
  {
    area: "Clinical notes",
    before: "No standardised format",
    now: "[Pathway] — CTM — [Node] + [S1] + [S2] + [S3]",
  },
];

const CTM_UNCHANGED = [
  "The screen: left limbic + inhalation + insula",
  "One primary memory node per stack",
  "Three systems per stack (top three only)",
  "Correction: keystroke the whole stack together",
  "Calibrate with rocking, tapping, or tuning fork",
  "5–10 second indicator lag — work inside it",
  "Re-screen after each correction for deeper layers",
  "Targeted use: TL the area first, then run the screen",
];

const CTM_USE_CASES = [
  {
    title: "Bulletproof a correction",
    description:
      "After making any correction, TL the area you just corrected and run the CTM screen. If the indicator inhibits, there is a CTM layer holding the dysfunction in place. Correct the stack before moving on. This is the everyday use of CTM — it ensures your corrections hold.",
    when: "After every significant correction, especially for pathways that keep returning.",
  },
  {
    title: "Don't know what to do",
    description:
      "Run CTM in the clear — no reference point. The body's nervous system will surface its highest-priority CTM stack. This lets the body show you what is underneath rather than you chasing details.",
    when: "When you are stuck, when the session has stalled, or when you want to let the body lead.",
  },
  {
    title: "Find the deepest layer",
    description:
      "CTM finds the highest level and deepest layers of compensation at any one time. For longstanding or complex presentations, expect two or three layers. Each correction opens the next layer — re-screen after each one.",
    when: "For chronic, complex, or multi-layered presentations where surface corrections are not holding.",
  },
  {
    title: "Restore neural bandwidth",
    description:
      "Clearing CTM layers restores significant neural bandwidth. The nervous system has been allocating resources to hold the stored pattern in place. Once cleared, that bandwidth becomes available for healing and adaptation.",
    when: "When a client is stuck, not progressing, or when you want to maximise the impact of a session.",
  },
  {
    title: "Pathways that keep returning",
    description:
      "If a pathway keeps showing up session after session and not holding, there is almost certainly a CTM layer beneath it. TL the pathway, run the CTM screen, and clear the underlying stack.",
    when: "Any pathway or muscle that keeps testing positive despite repeated corrections.",
  },
  {
    title: "Limited time",
    description:
      "When you only have five minutes, run CTM in the clear. The body will surface the highest-priority layer immediately. One well-executed CTM correction can produce more change than thirty minutes of chasing individual pathways.",
    when: "Short sessions, end-of-session time pressure, or when you need to find root cause fast.",
  },
];

/* ------------------------------------------------------------------ */
/*  Selectable brain zones (cortical + subcortical)                    */
/*  Derived from BRAIN_REFLEX_POINTS so this list cannot drift from    */
/*  the clinical reference — it previously hard-coded only 6 cortical  */
/*  zones and silently dropped Pre-Motor, OFC and ACC.                 */
/* ------------------------------------------------------------------ */
const ZONE_LABEL_OVERRIDES: Record<string, string> = {
  pfc: "PFC — Prefrontal Cortex",
  pmc: "Pre-Motor",
  m1: "Motor",
  s1: "Sensory",
  visual: "Visual",
  auditory: "Auditory",
  insula: "Insula",
  ofc: "OFC — Orbitofrontal",
  acc: "ACC — Anterior Cingulate",
  cerebellum: "Cerebellum",
  pons: "Pons",
  medulla: "Medulla",
  hippocampus: "Hippocampus",
  thalamus: "Thalamus",
  basal_ganglia: "Basal Nuclei",
  limbic: "Limbic",
  midbrain: "Midbrain",
  hypothalamus: "Hypothalamus",
};

const BRAIN_ZONES = BRAIN_REFLEX_POINTS.filter(
  (p) => p.category === "Cortical" || p.category === "Subcortical"
).map((p) => ({
  label: ZONE_LABEL_OVERRIDES[p.id] ?? p.name,
  kind: p.category === "Cortical" ? ("cortical" as const) : ("subcortical" as const),
  pearl: p.pearl,
}));

/* ------------------------------------------------------------------ */
/*  Selectable cranial sutures                                         */
/* ------------------------------------------------------------------ */
const CRANIAL_SUTURES = [
  { label: "Sagittal", kind: "major" },
  { label: "Coronal", kind: "major" },
  { label: "Lambdoidal", kind: "major" },
  { label: "Temporal-Parietal (Squamous)", kind: "major" },
  { label: "Frontozygomatic", kind: "minor" },
  { label: "Maxillary", kind: "minor" },
  { label: "Zygomatic", kind: "minor" },
  { label: "Temporozygomatic", kind: "minor" },
];

/* ------------------------------------------------------------------ */
/*  Selectable fascia options                                           */
/* ------------------------------------------------------------------ */
const FASCIA_OPTIONS = [
  { label: "PSIS → ASIS bilateral swipe", desc: "Posterior-to-anterior sweep across iliac crest on both sides simultaneously." },
];

/* ------------------------------------------------------------------ */
/*  Meridian selection (from TCM_CHANNELS)                              */
/* ------------------------------------------------------------------ */
const SELECTABLE_MERIDIANS: Array<{ code: string; name: string; element: string; point: string; location: string }> = [
  { code: "LU", name: "Lung", element: "Metal", point: "LU-1", location: "1st intercostal space, 6 cun lateral to midline" },
  { code: "LI", name: "Large Intestine", element: "Metal", point: "ST-25", location: "2 cun lateral to umbilicus" },
  { code: "ST", name: "Stomach", element: "Earth", point: "CV-12", location: "4 cun above umbilicus, midline" },
  { code: "SP", name: "Spleen", element: "Earth", point: "LR-13", location: "Below free end of 11th rib" },
  { code: "HT", name: "Heart", element: "Fire", point: "CV-14", location: "6 cun above umbilicus, midline" },
  { code: "SI", name: "Small Intestine", element: "Fire", point: "CV-4", location: "3 cun below umbilicus, midline" },
  { code: "BL", name: "Urinary Bladder", element: "Water", point: "CV-3", location: "4 cun below umbilicus, midline" },
  { code: "KI", name: "Kidney", element: "Water", point: "GB-25", location: "Below free end of 12th rib" },
  { code: "PC", name: "Pericardium", element: "Fire", point: "CV-17", location: "Level with 4th intercostal space, midline" },
  { code: "TH", name: "Triple Heater", element: "Fire", point: "CV-5", location: "2 cun below umbilicus, midline" },
  { code: "GB", name: "Gallbladder", element: "Wood", point: "GB-24", location: "Below nipple, 7th intercostal space" },
  { code: "LR", name: "Liver", element: "Wood", point: "LR-14", location: "Below nipple, 6th intercostal space" },
];

/* Sub-modals that need the extra width (dense multi-column content) */
const WIDE_SUBMODALS = ["heart-wall", "brain-zones", "2026-update"];

/* ------------------------------------------------------------------ */
/*  Sub-modal: shared header + close                                   */
/* ------------------------------------------------------------------ */
function SubModalHeader({
  title,
  subtitle,
  onClose,
  imageRefId: _imageRefId,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  imageRefId?: string;
}) {
  return (
    <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border bg-gradient-to-r from-card to-muted/30 px-6 py-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="text-lg font-bold leading-tight text-foreground">{title}</h3>
        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{subtitle}</p>
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Back to CTM"
        className="group flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-background/70 py-1 pl-1 pr-3.5 text-[11px] font-semibold text-muted-foreground shadow-sm transition-all duration-200 hover:border-chart-primary/40 hover:bg-chart-primary/5 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-chart-primary/40 active:scale-[0.97]"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted/80 transition-colors duration-200 group-hover:bg-chart-primary/15">
          <ChevronLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
        </span>
        Back
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Scrollable body                                                    */
/* ------------------------------------------------------------------ */
function SubModalBody({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-6 bg-card">
      <div className={cn("w-full space-y-5", !wide && "mx-auto max-w-2xl")}>{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Selection chip that writes into ctm_state                          */
/* ------------------------------------------------------------------ */
/** A CTM selection value: picks are stored flat (objects spread into the
 *  selection record), so leaves are primitives — names, codes, indices. */
export type CTMSelectionValue = string | number | boolean;
export type CTMSelection = Record<string, CTMSelectionValue>;

interface UseCTMSelectionReturn {
  selected: CTMSelection;
  select: (category: string, value: CTMSelectionValue | CTMSelection) => void;
  deselect: (category: string) => void;
}

function useCTMSelection(category: string): UseCTMSelectionReturn {
  // NOTE: `selected` must be the *value* for this category, not a map of
  // category -> value. Every call site reads it as `selected?.organ`,
  // `selected?.groupIdx`, etc. Nesting the value under `selected[category]`
  // silently made all of those undefined (nothing ever highlighted or
  // expanded when you clicked a tab).
  const [selected, setSelected] = useState<CTMSelection | null>(null);
  const select = useCallback(
    (_key: string, value: string | CTMSelection) => {
      setSelected(
        typeof value === "string"
          ? { [category]: value, selectedAt: new Date().toISOString() }
          : { ...value, selectedAt: new Date().toISOString() }
      );
    },
    [category]
  );
  const deselect = useCallback(() => setSelected(null), []);
  return { selected: selected ?? {}, select, deselect };
}

/* ------------------------------------------------------------------ */
/*  Heart-Wall Emotions sub-modal                                      */
/* ------------------------------------------------------------------ */
function HeartWallSubModal({ onClose, saveSelection }: { onClose: () => void; saveSelection: (sel: CTMSelection) => void }) {
  const { selected: emotionSel, select: selectEmotion } = useCTMSelection("heartWall");
  const { selected: organSel, select: selectOrgan } = useCTMSelection("heartWallOrgan");
  const { selected: muscleSel, select: selectMuscle } = useCTMSelection("heartWallMuscle");

  // Full Heart-Wall organ-emotions reference from FNH Mastery
  const HEART_WALL_GROUPS = [
    {
      element: "Fire",
      organs: ["Heart", "Small Intestine"],
      emotions: [
        "Abandonment", "Betrayal", "Defensiveness", "Forlorn", "Lost",
        "Love unreceived", "Effort unreceived", "Heartache", "Bitterness",
        "Insecurity", "Overjoy", "Vulnerability"
      ],
      muscles: {
        "Heart": ["Vastus lateralis", "Subscapularis"],
        "Small Intestine": ["Quadriceps", "Abdominals"]
      }
    },
    {
      element: "Earth",
      organs: ["Spleen", "Stomach"],
      emotions: [
        "Anxiety", "Despair", "Disgust", "Nervousness", "Worry",
        "Failure", "Helplessness", "Hopelessness", "Lack of control", "Low self-esteem"
      ],
      muscles: {
        "Spleen": ["Triceps", "Mid trapezius", "Lower trapezius"],
        "Stomach": ["Pectoralis major clavicular", "Diaphragm", "Neck flexors"]
      }
    },
    {
      element: "Metal",
      organs: ["Lung", "Colon"],
      emotions: [
        "Crying", "Discouragement", "Sadness", "Sorrow", "Confusion",
        "Grief", "Self-abuse", "Shame", "Unworthy", "Worthless"
      ],
      muscles: {
        "Lung": ["Posterior deltoid"],
        "Colon": ["Tensor fasciae latae", "Gluteus maximus", "Quadratus lumborum"]
      }
    },
    {
      element: "Wood",
      organs: ["Liver", "Gallbladder"],
      emotions: [
        "Anger", "Blaming", "Rejection", "Guilt", "Hatred",
        "Resentment", "Depression", "Frustration", "Indecisiveness",
        "Taken for granted", "Stubbornness"
      ],
      muscles: {
        "Liver": ["Pectoralis major sternal", "Rhomboids"],
        "Gallbladder": ["Anterior deltoid", "Popliteus"]
      }
    },
    {
      element: "Water",
      organs: ["Kidneys", "Bladder"],
      emotions: [
        "Dread", "Fear", "Horror", "Peeved", "Conflict",
        "Insecurity", "Terror", "Panic", "Unsupported", "Wishy-washy"
      ],
      muscles: {
        "Kidneys": ["Psoas", "Upper trapezius"],
        "Bladder": ["Erector spinae"]
      }
    },
    {
      element: "Glands",
      organs: ["Adrenals", "Thyroid", "Reproductive"],
      emotions: [
        "Humiliation", "Jealousy", "Longing", "Lust", "Overwhelm", "Pride", "Shock"
      ],
      muscles: {
        "Adrenals": ["Piriformis", "Flexor hallucis longus"],
        "Thyroid": ["Supraspinatus"],
        "Reproductive": ["Gluteus medius"]
      }
    }
  ];

  return (
    <>
      <SubModalHeader
        title="Heart-Wall Emotions"
        subtitle="Focus heart → imagine receiving love → permission → priority emotion → organ-muscle pair"
        onClose={onClose}
      />
      <SubModalBody wide>
        <div className="space-y-2 text-sm text-foreground/80 leading-relaxed">
          <p>
            Screen by having the client focus on their heart while imagining receiving love or being told they are loved and accepted. If the indicator muscle inhibits, obtain permission to proceed, identify the priority primary Heart-Wall emotion, then check the relevant organ-muscle pair. Record any relevant context such as age, event, or whether the emotion was absorbed.
          </p>
          <p>
            For correction, hold the left-arm heart reflex zone with the associated organ pulse point and/or muscle while finding and stimulating the relevant efferent zones. Re-test the organ-muscle pair, emotion and Heart-Wall screen.
          </p>
        </div>
        <div className="rounded-xl border border-border/70 bg-muted/30 p-3 text-xs text-foreground/75 leading-relaxed">
          <strong className="text-foreground">Clinical note:</strong> Use this only as the FNH Mastery Heart-Wall reference process, with consent and within the CTM sequence. The table below supersedes the earlier shorthand emotion-to-organ examples and links each emotion group to its associated muscle checks.
        </div>

        {/* Selected summary */}
        <div className="bg-chart-primary/5 border border-chart-primary/20 rounded-lg p-3">
          <div className="grid grid-cols-3 gap-2 text-[10px]">
            <div>
              <span className="text-muted-foreground/60">Emotion:</span>
              <span className="ml-1 font-bold text-foreground">{emotionSel?.emotion ?? "—"}</span>
            </div>
            <div>
              <span className="text-muted-foreground/60">Organ:</span>
              <span className="ml-1 font-bold text-foreground">{organSel?.organ ?? "—"}</span>
            </div>
            <div>
              <span className="text-muted-foreground/60">Muscle:</span>
              <span className="ml-1 font-bold text-foreground">{muscleSel?.muscle ?? "—"}</span>
            </div>
          </div>
        </div>

        {/* Element tabs */}
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {HEART_WALL_GROUPS.map((group, idx) => {
              const isActive = emotionSel?.groupIdx === idx;
              const groupName = group.organs[0];
              return (
                <button
                  key={group.element}
                  type="button"
                  onClick={() => selectEmotion(group.element, { element: group.element, groupIdx: idx })}
                  className={cn(
                    "px-2.5 py-1.5 rounded-full text-[10px] font-semibold border transition-colors",
                    isActive
                      ? "bg-chart-primary text-white border-chart-primary shadow-sm"
                      : "border-border bg-card text-foreground/80 hover:bg-muted"
                  )}
                >
                  {group.element}
                  <span className={cn("ml-1 text-[10px] font-normal", isActive ? "text-white/70" : "text-muted-foreground/60")}>
                    {groupName}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Current group detail */}
          {emotionSel?.groupIdx != null && HEART_WALL_GROUPS[Number(emotionSel.groupIdx)] && (
            <div className="space-y-3">
              {(() => {
                const group = HEART_WALL_GROUPS[Number(emotionSel.groupIdx)];
                return (
                  <>
                    <h4 className="text-[10px] font-semibold uppercase text-muted-foreground mb-2">
                      {group.element} Element — {group.organs.join(" / ")}
                    </h4>

                    {/* Emotions grid */}
                    <div>
                      <p className="text-[10px] font-semibold text-muted-foreground mb-1.5">Emotions</p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto">
                        {group.emotions.map((emotion) => {
                          const active = emotionSel?.emotion === emotion;
                          return (
                            <button
                              key={emotion}
                              onClick={() => { selectEmotion(emotion, { emotion, element: group.element, groupIdx: emotionSel.groupIdx }); saveSelection({ heartWall: emotion }); }}
                              className={cn(
                                "text-left bg-card border rounded-md px-2 py-1.5 text-[10px] transition-all",
                                active ? "border-chart-primary/50 ring-1 ring-chart-primary/20 bg-chart-primary/5 text-chart-primary font-bold" : "border-border text-foreground/90 hover:bg-muted"
                              )}
                            >
                              {emotion}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Organs + Muscles */}
                    <div className="grid gap-2 sm:grid-cols-2">
                      {group.organs.map((organ) => (
                        <div key={organ} className="bg-muted/30 rounded-lg p-2">
                          <div className="flex items-center gap-2 mb-1.5">
                            <span className="text-[10px] font-bold text-foreground">{organ}</span>
                            <span className="text-[11px] text-muted-foreground/60">{group.element}</span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {group.muscles[organ]?.map((muscle) => (
                              <button
                                key={muscle}
                                onClick={() => { selectOrgan(organ, { organ }); selectMuscle(muscle, { muscle }); saveSelection({ heartWallOrgan: organ, heartWallMuscle: muscle }); }}
                                className={cn(
                                  "px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors",
                                  organSel?.organ === organ && muscleSel?.muscle === muscle
                                    ? "bg-primary text-white border-primary"
                                    : organSel?.organ === organ
                                      ? "border-primary/50 bg-primary/5 text-primary-strong"
                                      : "border-border bg-card text-foreground/80 hover:bg-muted"
                                )}
                              >
                                {muscle}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-border flex items-center justify-between">
          <Button variant="outline" size="sm" onClick={onClose} className="rounded-full h-8">
            Done
          </Button>
        </div>
      </SubModalBody>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Brain Zones sub-modal                                              */
/* ------------------------------------------------------------------ */
function BrainZonesSubModal({ onClose, saveSelection }: { onClose: () => void; saveSelection: (sel: CTMSelection) => void }) {
  const { selected, select } = useCTMSelection("brainZone");
  const { selected: cnSel, select: selectCN } = useCTMSelection("cranialNerve");

  return (
    <>
      <SubModalHeader
        title="Brain Zones / Cranial Nerves"
        subtitle="Circuit-locate cortical & sub-cortical zones; scan CN I–XII"
        onClose={onClose}
        imageRefId="brain-zones"
      />
      <SubModalBody wide>
        <div className="space-y-5">
          <p className="text-sm text-foreground/80 leading-relaxed">
            Circuit locate across cortical zones (PFC, Motor, Sensory, Visual, Auditory, Insula) and sub-cortical zones (Cerebellum, Pons, Medulla, Thalamus, Limbic, Basal Nuclei, Midbrain, Hippocampus). Also scan cranial nerves CN I–XII. Use the Brain Zones reference page for acupoints and stimulation protocols.
          </p>
          <div>
            <p className="text-[10px] font-semibold uppercase text-muted-foreground mb-3">Cortical Zones</p>
            <div className="grid grid-cols-3 gap-2">
              {BRAIN_ZONES.filter((z) => z.kind === "cortical").map((zone) => {
                const active = selected?.brainZone === zone.label;
                return (
                  <button
                    key={zone.label}
                    title={zone.pearl}
                    onClick={() => { select(zone.label, { brainZone: zone.label, kind: "cortical" }); saveSelection({ brainZone: zone.label }); }}
                    className={cn(
                      "text-left bg-card border rounded-lg px-2 py-1.5 text-[11px] font-medium leading-tight transition-all",
                      active ? "border-chart-primary/50 ring-1 ring-chart-primary/20 bg-chart-primary/5 text-chart-primary font-bold" : "border-border text-foreground/90 hover:bg-muted"
                    )}
                  >
                    {zone.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-[10px] font-semibold uppercase text-muted-foreground mb-3">Sub-Cortical Zones</p>
            <div className="grid grid-cols-3 gap-2">
              {BRAIN_ZONES.filter((z) => z.kind === "subcortical").map((zone) => {
                const active = selected?.brainZone === zone.label;
                return (
                  <button
                    key={zone.label}
                    title={zone.pearl}
                    onClick={() => { select(zone.label, { brainZone: zone.label, kind: "subcortical" }); saveSelection({ brainZone: zone.label }); }}
                    className={cn(
                      "text-left bg-card border rounded-lg px-2 py-1.5 text-[11px] font-medium leading-tight transition-all",
                      active ? "border-primary/50 ring-1 ring-primary/20 bg-primary/5 text-primary-strong font-bold" : "border-border text-foreground/90 hover:bg-muted"
                    )}
                  >
                    {zone.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-[10px] font-semibold uppercase text-muted-foreground mb-3">Cranial Nerves</p>
            <div className="grid grid-cols-3 gap-2">
              {CRANIAL_NERVES.map((nerve) => {
                const active = cnSel?.cranialNerve === nerve.name;
                return (
                  <button
                    key={nerve.id}
                    onClick={() => { selectCN(nerve.name, { nerve: nerve.name, latin: nerve.latinName, nuclei: nerve.nuclei }); saveSelection({ cranialNerve: nerve.name }); }}
                    className={cn(
                      "text-left bg-card border rounded-lg p-2 text-sm transition-all",
                      active ? "border-chart-secondary/50 ring-1 ring-chart-secondary/20 bg-chart-secondary/5 text-chart-secondary font-bold" : "border-border text-foreground/90 hover:bg-muted"
                    )}
                  >
                    <div className="font-bold text-[10px]">{nerve.name}</div>
                    <div className="text-[10px] text-muted-foreground/60">{nerve.latinName}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {(selected?.brainZone || cnSel?.cranialNerve) && (
            <div className="bg-chart-primary/5 border border-chart-primary/20 rounded-lg p-3">
              <p className="text-[10px] font-bold text-chart-primary mb-1">Selected</p>
              <p className="text-xs text-foreground/70">{selected?.brainZone ?? cnSel?.cranialNerve}</p>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-border flex items-center justify-between">
          <Button variant="outline" size="sm" onClick={onClose} className="rounded-full h-8">
            Done
          </Button>
        </div>
      </SubModalBody>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Organs / Glands sub-modal (pulse points + selection)               */
/* ------------------------------------------------------------------ */
function OrgansSubModal({ onClose, saveSelection }: { onClose: () => void; saveSelection: (sel: CTMSelection) => void }) {
  const { selected, select } = useCTMSelection("organ");
  const [zoom, setZoom] = useState<string | null>(null);

  const ORGANS = [
    { label: "Lung", pair: "Colon", element: "Metal", muscle: "Posterior Deltoid" },
    { label: "Colon", pair: "Lung", element: "Metal", muscle: "TFL / Glute Max / QL" },
    { label: "Stomach", pair: "Spleen", element: "Earth", muscle: "Pec Major Clavicular / Diaphragm / Neck Flexors" },
    { label: "Spleen", pair: "Stomach", element: "Earth", muscle: "Triceps / Mid & Lower Traps" },
    { label: "Heart", pair: "Small Intestine", element: "Fire", muscle: "Vastus Lateralis / Subscapularis" },
    { label: "Small Intestine", pair: "Heart", element: "Fire", muscle: "Quadriceps / Abdominals" },
    { label: "Liver", pair: "Gallbladder", element: "Wood", muscle: "Pec Major Sternal / Rhomboids" },
    { label: "Gallbladder", pair: "Liver", element: "Wood", muscle: "Anterior Deltoid / Popliteus" },
    { label: "Kidney", pair: "Bladder", element: "Water", muscle: "Psoas / Upper Traps" },
    { label: "Bladder", pair: "Kidney", element: "Water", muscle: "Erector Spinae" },
    { label: "Pericardium / Adrenals", pair: "Triple Heater", element: "Fire", muscle: "Piriformis / Supraspinatus / Glute Medius" },
    { label: "Triple Heater", pair: "Pericardium", element: "Fire", muscle: "—" },
  ];

  return (
    <>
      <SubModalHeader
        title="Organs / Glands"
        subtitle="Scan left & right wrist pulse points — deep (Yin) & light (Yang)"
        onClose={onClose}
        imageRefId="pulse-points"
      />
      <SubModalBody>
        <div className="space-y-4">
          <p className="text-sm text-foreground/80 leading-relaxed">
            Use pulse points (wrist pulse positions) to identify the organ. Scan left and right wrist, deep and light pressure. Refer to the Organ Reference page for pulse point positions and use the pulse point diagram there.
          </p>
          {/* Organ referral chart */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase text-muted-foreground">Organ Referral Chart</p>
              <span className="text-[10px] text-muted-foreground/50">Tap to enlarge</span>
            </div>
            <button
              type="button"
              onClick={() => setZoom("/images/organ-referral-chart-v7_943feb3e.png")}
              className="relative flex h-48 w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-white cursor-zoom-in hover:ring-2 hover:ring-primary/40 transition-all"
            >
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] text-muted-foreground/60">
                Organ referral chart unavailable
              </span>
              <img
                src="/images/organ-referral-preview.webp"
                alt="Organ referral zones — anterior and posterior body chart"
                className="relative h-full w-full object-contain p-1"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
            </button>
          </div>

          {/* Pulse points reference image */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase text-muted-foreground">Pulse Point Chart</p>
              <span className="text-[10px] text-muted-foreground/50">Tap to enlarge</span>
            </div>
            <button
              type="button"
              onClick={() => setZoom("/images/pulse-points.png")}
              className="relative flex h-40 w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-white cursor-zoom-in hover:ring-2 hover:ring-primary/40 transition-all"
            >
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] text-muted-foreground/60">
                Pulse point chart unavailable
              </span>
              <img
                src="/images/pulse-points-preview.webp"
                alt="Wrist pulse points"
                className="relative h-full w-full object-contain p-1"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase text-muted-foreground">Priority Organ / Gland</span>
            <span className="ml-auto text-[10px] text-muted-foreground">{selected?.organ ?? "—"}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {ORGANS.map((organ) => {
              const active = selected?.organ === organ.label;
              return (
                <button
                  key={organ.label}
                  onClick={() => { select(organ.label, { organ: organ.label, pair: organ.pair, element: organ.element, muscle: organ.muscle }); saveSelection({ organ: organ.label }); }}
                  className={cn(
                    "text-left bg-card border rounded-lg p-2 text-sm transition-all",
                    active ? "border-primary/50 ring-1 ring-primary/20 bg-primary/5 text-primary-strong font-bold" : "border-border text-foreground/90 hover:bg-muted"
                  )}
                >
                  <div className="font-bold">{organ.label}</div>
                  <div className="text-[10px] text-muted-foreground/60">{organ.element} · {organ.muscle}</div>
                </button>
              );
            })}
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
            <p className="text-[10px] font-bold text-amber-800 mb-2">Pulse Point Method</p>
            <div className="grid grid-cols-2 gap-3 text-xs text-amber-700 leading-relaxed">
              <div>
                <span className="font-bold">Right wrist, deep:</span> Lung / Colon
              </div>
              <div>
                <span className="font-bold">Left wrist, deep:</span> Liver / Gallbladder
              </div>
            </div>
          </div>

          {selected?.organ && (
            <div className="bg-primary/5 border border-primary/20 rounded-lg p-3">
              <p className="text-[10px] font-bold text-primary-strong mb-1">Confirmed</p>
              <p className="text-xs text-foreground/70">{selected?.organ} — {selected?.pair} · {selected?.element} · {selected?.muscle}</p>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-border flex items-center justify-between">
          <Button variant="outline" size="sm" onClick={onClose} className="rounded-full h-8">
            Done
          </Button>
        </div>
      </SubModalBody>

      {zoom && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setZoom(null)}
        >
          <img
            src={zoom}
            alt="Pulse points zoomed"
            className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            onClick={() => setZoom(null)}
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white backdrop-blur-sm hover:bg-white/20"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Joints sub-modal (axial + appendicular, select action)             */
/* ------------------------------------------------------------------ */
function JointsSubModal({ onClose, saveSelection }: { onClose: () => void; saveSelection: (sel: CTMSelection) => void }) {
  const { selected, select } = useCTMSelection("joint");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "Axial" | "Appendicular">("all");

  const filteredJoints = useMemo(() => {
    const q = query.trim().toLowerCase();
    return JOINT_ACTION_LIBRARY.filter((joint) => {
      if (typeFilter !== "all" && joint.type !== typeFilter) return false;
      if (!q) return true;
      const actionText = Object.values(joint.actions)
        .flat()
        .map((a) => `${a.label} ${a.howTo}`)
        .join(" ");
      return (
        joint.name.toLowerCase().includes(q) ||
        joint.region.toLowerCase().includes(q) ||
        joint.type.toLowerCase().includes(q) ||
        joint.pearl.toLowerCase().includes(q) ||
        actionText.toLowerCase().includes(q)
      );
    });
  }, [query, typeFilter]);

  return (
    <>
      <SubModalHeader
        title="Joints — Axial & Appendicular"
        subtitle="Axial first (spine → SIJ), then peripheral. Lateralise L/R and localise spinal level"
        onClose={onClose}
      />
      <SubModalBody>
        <div className="space-y-4">
          <p className="text-sm text-foreground/80 leading-relaxed">
            Test the spine first: cervical, thoracic, lumbar, sacral, SIJ. Then peripheral joints: shoulder, elbow, wrist, hip, knee, ankle. Lateralise (L/R) and localise the spinal level before moving on.
          </p>
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase text-muted-foreground">Selected Joint</span>
            <span className="ml-auto text-[10px] text-muted-foreground">{selected?.joint ?? "—"}</span>
          </div>

          {/* Search + type filter */}
          <div className="space-y-2">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground/60" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search joint, region, action…"
                className="w-full rounded-lg border border-border bg-muted/30 py-1.5 pl-8 pr-7 text-[11px] text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-chart-primary/30"
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground/60 hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X size={12} />
                </button>
              )}
            </div>
            <div className="flex items-center gap-1">
              {(["all", "Axial", "Appendicular"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTypeFilter(t)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors",
                    typeFilter === t
                      ? "bg-chart-primary/10 text-chart-primary"
                      : "text-muted-foreground/70 hover:bg-muted"
                  )}
                >
                  {t === "all" ? "All" : t}
                </button>
              ))}
              <span className="ml-auto text-[10px] text-muted-foreground/50">
                {filteredJoints.length} of {JOINT_ACTION_LIBRARY.length}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 max-h-[42vh] overflow-y-auto">
            {filteredJoints.length === 0 && (
              <p className="text-[10px] text-muted-foreground italic py-6 text-center">No joints match “{query}”.</p>
            )}
            {filteredJoints.map((joint) => {
              const active = selected?.joint === joint.name;
              const allActions = Object.values(joint.actions).flat();
              const firstAction = allActions[0];
              return (
                <button
                  key={joint.name}
                  onClick={() => { select(joint.name, { joint: joint.name, type: joint.type, region: joint.region, action: firstAction?.label, howTo: firstAction?.howTo }); saveSelection({ joint: joint.name }); }}
                  className={cn(
                    "text-left bg-card border border-l-2 rounded-lg p-2.5 shadow-sm transition-all",
                    active
                      ? "border-chart-primary bg-chart-primary/5 shadow-md"
                      : "border-border/50 hover:border-border hover:bg-muted"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-foreground">{joint.name}</div>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${joint.type === 'Axial' ? 'text-chart-primary bg-chart-primary/10' : 'text-primary-strong bg-primary/10'}`}>{joint.type}</span>
                  </div>
                  <div className="text-[10px] text-muted-foreground">{joint.region} · {joint.pearl}</div>
                  {firstAction && (
                    <div className="text-[11px] text-muted-foreground/70 mt-1">{firstAction.label}</div>
                  )}
                </button>
              );
            })}
          </div>

          {selected?.joint && (
            <div className="bg-chart-primary/5 border border-chart-primary/20 rounded-lg p-3">
              <p className="text-[10px] font-bold text-chart-primary mb-1">Confirmed</p>
              <p className="text-xs text-foreground/70">{selected?.joint} · {selected?.action} — {selected?.howTo}</p>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-border flex items-center justify-between">
          <Button variant="outline" size="sm" onClick={onClose} className="rounded-full h-8">
            Done
          </Button>
        </div>
      </SubModalBody>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Cranial Sutures sub-modal (image + selection)                      */
/* ------------------------------------------------------------------ */
function CranialSuturesSubModal({ onClose, saveSelection }: { onClose: () => void; saveSelection: (sel: CTMSelection) => void }) {
  const { selected, select } = useCTMSelection("suture");
  const [zoom, setZoom] = useState<string | null>(null);

  return (
    <>
      <SubModalHeader
        title="Cranial Sutures"
        subtitle="Sagittal · Coronal · Lambdoidal · Temporal-Parietal (plus minor)"
        onClose={onClose}
        imageRefId="cranial-sutures"
      />
      <SubModalBody>
        <div className="space-y-5">
          <p className="text-sm text-foreground/80 leading-relaxed">
            Scan the major sutures: sagittal, coronal, lambdoidal, temporal-parietal (squamous). Also check frontozygomatic, maxillary, zygomatic, temporozygomatic. Cranial sutures carry reflexive connections to structures, muscles, organs, and glands throughout the body.
          </p>
          {/* Cranial sutures reference image */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase text-muted-foreground">Suture Chart</p>
              <span className="text-[10px] text-muted-foreground/50">Tap to enlarge</span>
            </div>
            <button
              type="button"
              onClick={() => setZoom("/images/cranial-sutures.png")}
              className="relative flex h-40 w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-white cursor-zoom-in hover:ring-2 hover:ring-chart-secondary/40 transition-all"
            >
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] text-muted-foreground/60">
                Suture chart unavailable
              </span>
              <img
                src="/images/cranial-sutures-preview.webp"
                alt="Cranial sutures diagram"
                className="relative h-full w-full object-contain p-1"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase text-muted-foreground">Selected Suture</span>
            <span className="ml-auto text-[10px] text-muted-foreground">{selected?.suture ?? "—"}</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {CRANIAL_SUTURES.map((suture) => {
              const active = selected?.suture === suture.label;
              return (
                <button
                  key={suture.label}
                  onClick={() => { select(suture.label, { suture: suture.label, kind: suture.kind }); saveSelection({ suture: suture.label }); }}
                  className={cn(
                    "text-left bg-card border rounded-lg p-2 text-sm transition-all",
                    active ? "border-chart-secondary/50 ring-1 ring-chart-secondary/20 bg-chart-secondary/5 text-chart-secondary font-bold" : "border-border text-foreground/90 hover:bg-muted"
                  )}
                >
                  <div className="font-bold">{suture.label}</div>
                  <div className="text-[10px] text-muted-foreground/60">{suture.kind}</div>
                </button>
              );
            })}
          </div>

          <div className="bg-chart-secondary/5 border border-chart-secondary/20 rounded-lg p-3">
            <p className="text-[10px] font-bold text-chart-secondary mb-1">Clinical note</p>
            <p className="text-xs text-foreground/70">Sagittal, coronal, and lambdoidal are most common. Suture reflexive links are an FNH clinical model — hold this as a working frame rather than established anatomy.</p>
          </div>
        </div>

        <div className="pt-4 border-t border-border flex items-center justify-between">
          <Button variant="outline" size="sm" onClick={onClose} className="rounded-full h-8">
            Done
          </Button>
        </div>
      </SubModalBody>

      {zoom && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setZoom(null)}
        >
          <img
            src={zoom}
            alt="Cranial sutures zoomed"
            className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            onClick={() => setZoom(null)}
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white backdrop-blur-sm hover:bg-white/20"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Fascia sub-modal (PSIS → ASIS swipe)                               */
/* ------------------------------------------------------------------ */
function FasciaSubModal({ onClose, saveSelection }: { onClose: () => void; saveSelection: (sel: CTMSelection) => void }) {
  const { selected, select } = useCTMSelection("fascia");

  return (
    <>
      <SubModalHeader
        title="Fascia (NEW 2026)"
        subtitle="Bilateral PSIS → ASIS swipe — flags the whole fascial network"
        onClose={onClose}
      />
      <SubModalBody>
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase text-muted-foreground">Selected</span>
            <span className="ml-auto text-[10px] text-muted-foreground">{selected?.fascia ?? "—"}</span>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {FASCIA_OPTIONS.map((option) => {
              const active = selected?.fascia === option.label;
              return (
                <button
                  key={option.label}
                  onClick={() => { select(option.label, { fascia: option.label, technique: option.desc }); saveSelection({ fascia: option.label }); }}
                  className={cn(
                    "text-left bg-card border rounded-lg p-3 text-sm transition-all",
                    active ? "border-primary/50 ring-1 ring-primary/20 bg-primary/5 text-primary-strong font-bold" : "border-border text-foreground/90 hover:bg-muted"
                  )}
                >
                  <div className="font-bold">{option.label}</div>
                  <div className="text-[11px] text-muted-foreground/70 mt-1">{option.desc}</div>
                </button>
              );
            })}
          </div>

          <div className="bg-primary/5 border border-primary/20 rounded-lg p-3">
            <p className="text-[10px] font-bold text-primary-strong mb-1">Technique</p>
            <p className="text-xs text-foreground/70">
              Swipe bilaterally from PSIS to ASIS — a posterior-to-anterior sweep across the iliac crest on both sides simultaneously. This flags the whole fascial network as a system. Added in 2026: the fascial network wraps all structures — muscles, joints, ligaments, bones — as tightly wound collagenous fibres. Fascia is a piezoelectric, alternating-current bioelectrical system distinct from the nervous system.
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-border flex items-center justify-between">
          <Button variant="outline" size="sm" onClick={onClose} className="rounded-full h-8">
            Done
          </Button>
        </div>
      </SubModalBody>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Meridians sub-modal (TCM_CHANNELS + alarm/Yuan points)             */
/* ------------------------------------------------------------------ */
function MeridiansSubModal({ onClose, saveSelection }: { onClose: () => void; saveSelection: (sel: CTMSelection) => void }) {
  const { selected, select } = useCTMSelection("meridian");

  return (
    <>
      <SubModalHeader
        title="Meridians (NEW 2026)"
        subtitle="Yuan (source) points or alarm (Mu) points · TL Umbilicus + CV24 + CV26"
        onClose={onClose}
      />
      <SubModalBody>
        <div className="space-y-5">
          <p className="text-sm text-foreground/80 leading-relaxed">
            Use Yuan (source) points or alarm (Mu) points to identify the meridian. Added in 2026 — the meridian system is the traditional Chinese medicine framework.
          </p>
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase text-muted-foreground">Selected Meridian</span>
            <span className="ml-auto text-[10px] text-muted-foreground">{selected?.meridian ?? "—"}</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {SELECTABLE_MERIDIANS.map((m) => {
              const active = selected?.meridian === m.code;
              return (
                <button
                  key={m.code}
                  onClick={() => {
                    select(m.code, { meridian: m.code, name: m.name, element: m.element, alarmPoint: m.point, location: m.location });
                    saveSelection({ meridian: m.code });
                  }}
                  className={cn(
                    "text-left bg-card border rounded-lg p-2 text-sm transition-all",
                    active ? "border-chart-primary/50 ring-1 ring-chart-primary/20 bg-chart-primary/5 text-chart-primary font-bold" : "border-border text-foreground/90 hover:bg-muted"
                  )}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-bold">{m.name}</span>
                    <span className="text-[10px] font-semibold text-muted-foreground/70">{m.point}</span>
                  </div>
                  <div className="text-[10px] text-muted-foreground/60">{m.element} · Alarm point</div>
                  <div className="mt-0.5 text-[10px] leading-snug text-muted-foreground/70">{m.location}</div>
                </button>
              );
            })}
          </div>

          <div className="bg-chart-primary/5 border border-chart-primary/20 rounded-lg p-3">
            <p className="text-[10px] font-bold text-chart-primary mb-1">Indicator Mode</p>
            <p className="text-xs text-foreground/70">The meridian indicator mode is: TL Umbilicus + CV24 + CV26 (Physiology). The meridian system is interpretive — hold it as a useful clinical frame.</p>
          </div>
        </div>

        <div className="pt-4 border-t border-border flex items-center justify-between">
          <Button variant="outline" size="sm" onClick={onClose} className="rounded-full h-8">
            Done
          </Button>
        </div>
      </SubModalBody>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  2024 → 2026 update reference sub-modal                             */
/* ------------------------------------------------------------------ */
function CTMUpdateSubModal({ onClose }: { onClose: () => void }) {
  return (
    <>
      <SubModalHeader
        title="2024 → 2026 update"
        subtitle="What changed, what stayed the same, and when to reach for CTM"
        onClose={onClose}
      />
      <SubModalBody wide>
        <p className="text-sm text-foreground/80 leading-relaxed">
          CTM — the full process. 2024 foundations amalgamated with the 2026 Immersion revision. The spine of the process is unchanged: screen, find the node, find three systems, correct the stack, calibrate. What changed is the systems menu, the node list, the framing, and the emphasis on targeted use.
        </p>

        <div className="space-y-2">
          <h4 className="text-sm font-bold text-foreground">What changed</h4>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-muted/40 text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-semibold">Area</th>
                  <th className="px-3 py-2 font-semibold">2024</th>
                  <th className="px-3 py-2 font-semibold text-primary-strong">2026 (current)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {CTM_CHANGES.map((row) => (
                  <tr key={row.area} className="align-top">
                    <td className="w-28 px-3 py-2.5 font-semibold text-foreground">{row.area}</td>
                    <td className="w-2/5 px-3 py-2.5 leading-relaxed text-muted-foreground">{row.before}</td>
                    <td className="px-3 py-2.5 leading-relaxed text-foreground/85">{row.now}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-sm font-bold text-foreground">What stayed the same</h4>
          <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {CTM_UNCHANGED.map((item) => (
              <li key={item} className="flex items-start gap-2 rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-xs leading-snug text-foreground/80">
                <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-primary" /> {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3">
          <div>
            <h4 className="text-sm font-bold text-foreground">When to reach for CTM</h4>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              CTM is not a standalone technique reserved for complex cases. It is a clinical reasoning layer that sits underneath everything else in the FNH framework. The following are the primary contexts in which to reach for it.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {CTM_USE_CASES.map((useCase) => (
              <div key={useCase.title} className="rounded-xl border border-border/70 bg-card p-3">
                <h5 className="text-[11px] font-bold text-foreground">{useCase.title}</h5>
                <p className="mt-1 text-[11px] leading-relaxed text-foreground/75">{useCase.description}</p>
                <p className="mt-2 rounded-md border border-primary/15 bg-primary/[0.04] px-2 py-1.5 text-[11px] leading-snug text-primary-strong">
                  <span className="font-semibold">When:</span> {useCase.when}
                </p>
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-border/70 bg-muted/30 p-3">
            <p className="text-xs font-bold text-foreground">FNH 101 — Less is more</p>
            <p className="mt-1 text-xs leading-relaxed text-foreground/75">
              The less you do more thoroughly, the better the results. CTM is the embodiment of this principle. Rather than chasing individual pathways, one well-executed CTM correction can clear the root layer that was holding multiple dysfunctions in place simultaneously — restoring neural bandwidth and allowing the body to reorganise itself.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-border pt-4">
          <p className="text-[11px] text-muted-foreground">
            Full printable version: Library → Print Hub → CTM Worksheet
          </p>
          <Button variant="outline" size="sm" onClick={onClose} className="h-8 rounded-full">
            Done
          </Button>
        </div>
      </SubModalBody>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Main CTM Modal                                                     */
/* ------------------------------------------------------------------ */
export interface CTMModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inhibitionState?: Record<string, unknown>;
  onSaveCTMState?: (state: CTMSelection) => void;
}

export function CTMModal({
  open,
  onOpenChange,
  inhibitionState = {},
  onSaveCTMState,
}: CTMModalProps) {
  const [step, setStep] = useState(0);
  const [selectedSystems, setSelectedSystems] = useState<string[]>([]);
  const [activeSubModal, setActiveSubModal] = useState<CTMPhase["id"] | null>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [ctmState, setCTMState] = useState<CTMSelection>({});

  const goNext = useCallback(() => setStep((s) => Math.min(s + 1, CTM_PHASES.length - 1)), []);
  const goBack = useCallback(() => setStep((s) => Math.max(s - 1, 0)), []);
  const goToStep = useCallback((i: number) => setStep(i), []);

  const pathways = useMemo(() =>
    Object.keys(inhibitionState).filter((k) => {
      const val = inhibitionState[k];
      return val === true || val === "Inhibited" || val === "Inhibition" || val === false || val === "Clear";
    }),
    [inhibitionState]
  );

  const toggleSystem = useCallback((key: string) => {
    setSelectedSystems((prev) => {
      if (prev.includes(key)) return prev.filter((k) => k !== key);
      return prev.length < 3 ? [...prev, key] : prev;
    });
  }, []);

  const openSubModal = useCallback((systemKey: string) => {
    setActiveSubModal(systemKey as CTMPhase["id"]);
  }, []);

  const closeSubModal = useCallback(() => {
    setActiveSubModal(null);
  }, []);

  const saveSubSelection = useCallback((sel: CTMSelection) => {
    setCTMState((prev) => ({ ...prev, ...sel }));
    onSaveCTMState?.({ ...ctmState, ...sel });
  }, [ctmState, onSaveCTMState]);

  // Phase navigation shortcuts. Registered only while the CTM modal is open;
  // the page-level handler bails out whenever CTM is open, so the global
  // 1/2/3 timer shortcuts can never fire from inside this modal.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "Escape") {
        e.preventDefault();
        if (activeSubModal) closeSubModal();
        else onOpenChange(false);
        return;
      }

      if (e.key === "ArrowRight") { e.preventDefault(); goNext(); return; }
      if (e.key === "ArrowLeft") { e.preventDefault(); goBack(); return; }

      // 1..4 jump straight to a phase
      const phaseIndex = ["1", "2", "3", "4"].indexOf(e.key);
      if (phaseIndex !== -1 && phaseIndex < CTM_PHASES.length) {
        e.preventDefault();
        goToStep(phaseIndex);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, activeSubModal, closeSubModal, goNext, goBack, goToStep, onOpenChange]);

  if (!open) return null;

  // Render the appropriate sub-modal
  const renderSubModal = () => {
    if (!activeSubModal) return null;
    switch (activeSubModal) {
      case "heart-wall": return <HeartWallSubModal onClose={closeSubModal} saveSelection={saveSubSelection} />;
      case "brain-zones": return <BrainZonesSubModal onClose={closeSubModal} saveSelection={saveSubSelection} />;
      case "organs": return <OrgansSubModal onClose={closeSubModal} saveSelection={saveSubSelection} />;
      case "joints": return <JointsSubModal onClose={closeSubModal} saveSelection={saveSubSelection} />;
      case "cranial-sutures": return <CranialSuturesSubModal onClose={closeSubModal} saveSelection={saveSubSelection} />;
      case "fascia": return <FasciaSubModal onClose={closeSubModal} saveSelection={saveSubSelection} />;
      case "meridians": return <MeridiansSubModal onClose={closeSubModal} saveSelection={saveSubSelection} />;
      case "2026-update": return <CTMUpdateSubModal onClose={closeSubModal} />;
      default: return null;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="relative flex h-[min(92vh,860px)] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-border bg-background shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-gradient-to-r from-card to-muted/30 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-chart-primary/10 flex items-center justify-center">
              <Brain className="w-5 h-5 text-chart-primary" />
            </div>
            <div>
              <h2 className="font-bold text-foreground leading-tight">Cellular Tissue Memory</h2>
              <p className="text-[10px] text-muted-foreground font-medium tracking-wide uppercase">CTM — The full process · 2024 + 2026 revision</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setActiveSubModal("2026-update" as CTMPhase["id"])}
              title="What changed in the 2026 revision"
              className="h-8 gap-1.5 rounded-full px-3 text-[11px] font-semibold"
            >
              <Info className="h-3.5 w-3.5" /> 2026 update
            </Button>
            <Button size="sm" variant="ghost" aria-label="Close" title="Close" onClick={() => onOpenChange(false)} className="h-8 w-8 rounded-full p-0 hover:bg-muted">
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Stepper */}
        <div className="flex items-center gap-1 px-6 pt-4 pb-2 overflow-x-auto shrink-0">
          {CTM_PHASES.map((p, i) => (
            <button
              key={p.id}
              onClick={() => goToStep(i)}
              title={`Press ${i + 1}`}
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-all",
                i === step ? "bg-chart-primary text-white shadow-sm" : "bg-muted/50 text-muted-foreground hover:bg-muted"
              )}
            >
              <span className={cn("w-4 h-4 rounded-full text-[11px] flex items-center justify-center font-bold", i === step ? "bg-white/20" : "bg-muted-foreground/20")}>{i + 1}</span>
              {p.label}
            </button>
          ))}
        </div>

        {/* Main content */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {/* ----- STEP 1: SCREEN ----- */}
          {step === 0 && (
            <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-3">
                <h3 className="text-lg font-bold text-foreground">The Screen</h3>
                <p className="text-sm text-foreground/80 leading-relaxed">
                  CTM runs a <strong>screen</strong> — left limbic + inhalation + insula — that asks the body to surface a stored pattern holding a dysfunction in place. If the screen inhibits a strong indicator, there is a CTM stack to work. You find the <strong>primary memory node</strong> (where the file lives), then the <strong>three systems</strong> connected to it, then <strong>correct the whole stack</strong> together and calibrate with rocking or a tuning fork. Work inside the <strong className="text-amber-700">5–10 second indicator lag</strong>.
                </p>
                <p className="text-sm text-foreground/80 leading-relaxed">
                  The screen is three things held together simultaneously. It can be run <strong>in the clear</strong> (no reference point — body surfaces its highest priority) or <strong>targeted</strong> (TL a specific area first, then run the screen to find what is holding it in place).
                </p>
                <p className="text-sm text-foreground/70 leading-relaxed">
                  <strong>Two headline uses:</strong> bulletproof a correction you have just made (so it holds), and when you genuinely don't know what to do, let the body tell you what is underneath.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  { label: "Left Limbic", sub: "Past-threat memory", desc: "Where injuries & threat events are recorded.", icon: Brain },
                  { label: "Inhalation", sub: "SNS response", desc: "The in-breath couples with the stress response.", icon: Zap },
                  { label: "Insula", sub: "Homeostatic centre", desc: "Interoception — the brain watching the body's state.", icon: Activity },
                ].map((item) => (
                  <div key={item.label} className="bg-card border border-border rounded-xl p-3 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-7 h-7 rounded-md bg-chart-primary/10 flex items-center justify-center"><item.icon className="w-3.5 h-3.5 text-chart-primary" /></div>
                      <div>
                        <h4 className="text-[11px] font-bold leading-tight text-foreground">{item.label}</h4>
                        <p className="text-[10px] font-medium leading-tight text-primary-strong">{item.sub}</p>
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-snug">{item.desc}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-border/70 bg-muted/30 p-3 text-xs text-foreground/75 leading-relaxed">
                <strong className="text-foreground">Activate all three simultaneously.</strong> Localise the insula (L or R) by stroking arm hairs on the opposite side, or stroke eyebrows outside → inward.
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-3">
                <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-800 leading-relaxed">
                  <strong>Work inside the 5–10 second lag.</strong> Muscle testing has a 5–10 second indicator lag between stimulus and change. Once the screen opens the file, move immediately: find the node and the systems inside that window. If thirty seconds pass, the file has closed — re-activate and re-open. Time and sequencing are most of the skill here.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-muted/30 p-3 flex items-start gap-3">
                <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <p className="text-xs text-foreground/75 leading-relaxed">
                  <strong className="text-foreground">Hold the premise honestly.</strong> The neurotag and interoception science is well-established (Moseley &amp; Butler; van der Kolk). The broader claim that memory is distributed through the body's tissues is a powerful clinical model, not settled science. Use it for the results it gets — don't oversell the mechanism to clients.
                </p>
              </div>

              {/* Dropdown pathway list */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-[0.14em]">Inhibition / Pathway State (from session)</label>
                <div className="flex flex-wrap gap-2">
                  {pathways.length === 0 ? (
                    <span className="text-xs text-muted-foreground italic">No pathway state saved for this demo session.</span>
                  ) : (
                    pathways.map((key) => (
                      <span
                        key={key}
                        title="Pathway state recorded for this session"
                        className="text-[10px] font-medium px-2.5 py-1 rounded-full border border-border bg-card text-foreground/80"
                      >
                        {key}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ----- STEP 2: FIND NODE ----- */}
          {step === 1 && (
            <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
                <h3 className="text-lg font-bold text-foreground mb-2">Find the Primary Memory Node</h3>
                <p className="text-sm text-foreground/80 leading-relaxed">
                  A memory node is a "server" — a housing where the file is stored. Once the screen is open, circuit-locate or thought-localise each node within the 5–10 second window. Find <strong>one primary node</strong>. Have the client hold it with their hand so every system you find next reads off that node. A quick <strong className="text-primary-strong">head node vs body node</strong> localise narrows the field fast before naming the exact one.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {CTM_NODES.map((node) => (
                  <button
                    key={node.key}
                    onClick={() => setSelectedNode(node.key)}
                    className={cn(
                      "text-left bg-card border border-border rounded-xl p-3 shadow-sm hover:shadow transition-all",
                      selectedNode === node.key && "ring-2 ring-chart-primary/30 bg-chart-primary/5 border-chart-primary/40"
                    )}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <h4 className="text-sm font-bold text-foreground">{node.label}</h4>
                      <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground/70">{node.type}</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground font-medium">{node.loc}</p>
                    <p className="text-[11px] text-foreground/70 leading-snug mt-1.5">{node.role}</p>
                    <p className="mt-2 rounded-md border border-border/60 bg-muted/30 px-2 py-1.5 text-[11px] leading-snug text-foreground/70">
                      <span className="font-semibold text-foreground/85">Clinical note: </span>{node.note}
                    </p>
                  </button>
                ))}
              </div>
              {selectedNode && (
                <div className="bg-chart-primary/5 border border-chart-primary/20 rounded-xl p-4 animate-in fade-in slide-in-from-top-1 duration-200">
                  <h4 className="text-sm font-bold text-foreground mb-1">Selected node</h4>
                  <p className="text-xs font-bold text-foreground/80">{CTM_NODES.find((n) => n.key === selectedNode)?.label}</p>
                  <p className="text-[10px] text-muted-foreground mt-2">Client holds this node with their hand so every system reads off it.</p>
                </div>
              )}
              <div className="rounded-xl border border-border/70 bg-muted/30 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground mb-2">2026 refinement — removed from active list</p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  {CTM_REMOVED_NODES.map((node) => (
                    <span key={node.name} className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="line-through">{node.name}</span>
                      <span className="text-[10px] text-muted-foreground/70">(hard to isolate)</span>
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                  Keep these in the back pocket — they are valid anatomy, but rarely test as the primary node in practice.
                </p>
              </div>
            </div>
          )}

          {/* ----- STEP 3: FIND 3 SYSTEMS ----- */}
          {step === 2 && (
            <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
                <h3 className="text-lg font-bold text-foreground mb-2">Find 3 System Connections</h3>
                <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap">
                  With the node held, scan the connected systems — and take the top three only. The 2026 revision expanded the menu from 5 to 7 systems by adding Fascia and Meridians.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
                <span>Selected ({selectedSystems.length}/3):</span>
                {selectedSystems.map((key) => (
                  <span key={key} className="font-medium text-foreground bg-chart-primary/10 px-1.5 py-0.5 rounded-md">{key}</span>
                ))}
              </div>

              <div className="bg-card border border-border rounded-2xl p-4 shadow-sm grid grid-cols-2 gap-3">
                {CTM_SYSTEM_GROUPS.map((sys) => (
                  <button
                    key={sys.key}
                    onClick={() => {
                      toggleSystem(sys.key);
                      openSubModal(sys.key);
                    }}
                    className={cn(
                      "text-left bg-card border p-3 shadow-sm hover:shadow transition-all",
                      selectedSystems.includes(sys.key) ? "border-chart-primary/50 ring-1 ring-chart-primary/20 bg-chart-primary/5" : "border-border"
                    )}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <sys.icon className="w-4 h-4 shrink-0 text-chart-primary" />
                      <h4 className="text-sm font-bold text-foreground">{sys.label}</h4>
                    </div>
                    <p className="text-[11px] leading-snug text-muted-foreground">{sys.cue}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ----- STEP 4: CORRECTION ----- */}
          {step === 3 && (
            <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
                <h3 className="text-lg font-bold text-foreground mb-2">The Correction</h3>
                <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap">
                  You have now built a stack: the screen, one node, three systems. The correction re-activates all of it together, then calibrates the system down.
                </p>
              </div>
              <div className="bg-gradient-to-r from-chart-primary/5 to-chart-secondary/5 border border-chart-primary/20 rounded-2xl p-5 shadow-sm">
                <h4 className="text-sm font-bold text-foreground mb-3">The stack — activate all together</h4>
                <div className="flex flex-col flex-wrap items-center justify-center gap-2 sm:flex-row">
                  {([
                    { label: "Screen", sub: "Limbic + Inhale + Insula", tone: "bg-chart-primary/10 border-chart-primary/20" },
                    { sep: "+" },
                    { label: "Primary Node", sub: "Client holds it", tone: "bg-chart-secondary/10 border-chart-secondary/20" },
                    { sep: "+" },
                    { label: "3 Systems", sub: "All activated", tone: "bg-chart-primary/10 border-chart-primary/20" },
                    { sep: "→" },
                    { label: "Keystroke", sub: "All together", tone: "bg-warning/10 border-warning/25" },
                    { sep: "→" },
                    { label: "Calibrate", sub: "Rock / Tap / Tuning Fork", tone: "bg-chart-primary/10 border-chart-primary/20" },
                  ] as Array<{ label?: string; sub?: string; tone?: string; sep?: string }>).map((item, i) =>
                    item.sep ? (
                      <span key={i} className="text-base font-bold text-muted-foreground/50">{item.sep}</span>
                    ) : (
                      <div key={i} className={cn("min-w-[100px] rounded-lg border px-3 py-2 text-center", item.tone)}>
                        <div className="text-[11px] font-bold leading-tight text-foreground">{item.label}</div>
                        <div className="mt-0.5 text-[10px] leading-tight text-muted-foreground">{item.sub}</div>
                      </div>
                    ),
                  )}
                </div>
                <p className="mt-4 text-center text-[11px] leading-relaxed text-muted-foreground">
                  Re-activate the screen, the node and the three systems together — deliberately raising the charge ("show what's wrong") — then calibrate down into parasympathetic. That is where healing lands.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-muted/30 p-4">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Clinical notes format (2026)</p>
                <code className="block text-sm font-semibold leading-snug text-primary-strong">[Pathway screened off] — CTM — [Node] + [System 1] + [System 2] + [System 3]</code>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Example: <code className="text-foreground/80">Sacral Distortion — CTM — Umbilicus + Stomach + Pons + T8</code>
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-muted/30 p-4">
                <h4 className="mb-1.5 text-sm font-semibold text-foreground">Expect multiple layers for longstanding presentations</h4>
                <p className="text-xs leading-relaxed text-foreground/75">
                  After each correction, re-screen off the same pathway. Deep or lifelong patterns often need two or three passes — each correction opens the next layer. Re-assess after correcting: if the target is now clear in the clear, check whether there are still deeper CTM layers before moving on. Write as you go — note each piece as it surfaces or you will lose the stack.
                </p>
              </div>

              {Object.keys(ctmState).length > 0 && (
                <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
                  <h4 className="text-sm font-bold text-primary-strong mb-3">CTM Stack Summary</h4>
                  <dl className="space-y-1 text-xs text-foreground/80">
                    {selectedNode && (
                      <div className="flex gap-2">
                        <dt className="text-muted-foreground w-28 shrink-0">Node:</dt>
                        <dd>{CTM_NODES.find((n) => n.key === selectedNode)?.label ?? selectedNode}</dd>
                      </div>
                    )}
                    {selectedSystems.map((sys, i) => (
                      <div key={i} className="flex gap-2">
                        <dt className="text-muted-foreground w-28 shrink-0">System {i + 1}:</dt>
                        <dd>{CTM_SYSTEM_GROUPS.find((s) => s.key === sys)?.label ?? sys}</dd>
                      </div>
                    ))}
                    {Object.entries(ctmState).map(([k, v]) => (
                      <div key={k} className="flex gap-2">
                        <dt className="text-muted-foreground w-28 shrink-0">{k}:</dt>
                        <dd>{typeof v === 'object' ? JSON.stringify(v) : String(v)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              {/* Stage 4 — explicit submit. Selections are already merged into
                  ctmState as the practitioner clicks "Done" in each sub-modal;
                  this button is the single point that commits the whole stack
                  back to the session metadata. */}
              <div className="flex items-center gap-2 pt-1">
                <Button
                  size="sm"
                  onClick={() => {
                    onSaveCTMState?.({ ...ctmState });
                    if (Object.keys(ctmState).length === 0) {
                      showError("No CTM selections saved yet — pick a system first");
                    } else {
                      showSuccess("CTM stack saved to session");
                    }
                  }}
                  className="rounded-full h-9 px-4 bg-primary hover:bg-primary/90 text-white text-[11px] font-semibold shadow-sm"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> Submit CTM Stack
                </Button>
                <span className="text-[10px] text-muted-foreground/60 leading-tight">
                  Writes the full stack to session metadata
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Bottom controls */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-border bg-muted/20 shrink-0">
          <Button variant="outline" size="sm" onClick={goBack} disabled={step === 0} className="rounded-full h-8 px-3">
            <ChevronLeft className="w-3.5 h-3.5 mr-0.5" /> Back
          </Button>
          <span className="text-[10px] text-muted-foreground font-medium">
            Phase {step + 1} / {CTM_PHASES.length}
            <span className="hidden sm:inline text-muted-foreground/50"> · keys 1–4</span>
          </span>
          {step === CTM_PHASES.length - 1 ? (
            <Button
              size="sm"
              onClick={() => { onSaveCTMState?.({ ...ctmState }); onOpenChange(false); }}
              disabled={Object.keys(ctmState).length === 0}
              title={Object.keys(ctmState).length === 0 ? "Select at least one system first" : "Submit and close"}
              className="rounded-full h-8 px-4 bg-primary hover:bg-primary/90 text-white text-[11px] font-semibold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Submit &amp; Close
            </Button>
          ) : (
            <Button size="sm" onClick={goNext} className="rounded-full h-8 px-3 bg-chart-primary hover:bg-chart-primary/90 text-white">
              Next <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Sub-modal overlay */}
      {renderSubModal() && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30 backdrop-blur-sm p-4" onClick={closeSubModal}>
          <div
            className={cn(
              "flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl",
              activeSubModal && WIDE_SUBMODALS.includes(activeSubModal) ? "max-w-4xl" : "max-w-2xl"
            )}
            onClick={(e) => e.stopPropagation()}
          >
            {renderSubModal()}
          </div>
        </div>
      )}
    </div>
  );
}

