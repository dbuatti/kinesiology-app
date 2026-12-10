import { ArrowUp, ArrowDown, ChevronsUp, HelpCircle, CircleSlash, LucideIcon } from "lucide-react";

export interface MuscleStatus {
  value: 'Normotonic' | 'Inhibition' | 'Hypertonic' | 'Switching' | 'Dysfunctional';
  label: string;
  description: string;
  icon: LucideIcon;
  color: string;
}

export const MUSCLE_STATUSES: MuscleStatus[] = [
  {
    value: 'Normotonic',
    label: 'Normotonic',
    description: 'Facilitates and inhibits normally.',
    icon: ArrowUp,
    // Status colours follow DESIGN.md §2: clear = indigo tint, never green.
    color: 'bg-primary/10 text-primary-strong dark:text-primary border-primary/30',
  },
  {
    value: 'Inhibition',
    label: 'Inhibition',
    description: 'Cannot facilitate, is in a state of inhibition in the clear.',
    icon: ArrowDown,
    color: 'bg-rose-500/[0.06] border-rose-500/25 text-rose-700 dark:text-rose-300',
  },
  {
    value: 'Hypertonic',
    label: 'Hypertonic',
    description: 'Too much facilitation, cannot inhibit when challenged.',
    icon: ChevronsUp,
    color: 'bg-amber-500/[0.08] border-amber-500/25 text-amber-700 dark:text-amber-300',
  },
  {
    value: 'Switching',
    label: 'Switching',
    description: 'Muscle or nervous system is confused. Firing in opposites.',
    icon: HelpCircle,
    color: 'bg-muted text-muted-foreground border-border',
  },
  {
    value: 'Dysfunctional',
    label: 'Dysfunctional',
    description: 'Appears strong but inhibits when tested again with IM.',
    icon: CircleSlash,
    // Inhibits on retest — an inhibition finding, so rose (DESIGN.md §2).
    color: 'bg-rose-500/[0.06] border-rose-500/25 text-rose-700 dark:text-rose-300',
  },
];

export const PRIMARY_14_MUSCLES = [
  'Supraspinatus', 'Teres Major', 'Pectoralis Major (Clavicular)', 'Latissimus Dorsi', 
  'Subscapularis', 'Quadriceps Group', 'Peroneus Longus', 'Psoas', 'Gluteus Medius', 
  'Teres Minor', 'Deltoids (Anterior)', 'Pectoralis Major (Sternal)', 'Serratus Anterior', 'Middle Trapezius'
];

// Muscles that are tested on the midline and don't need L/R separation
export const MIDLINE_MUSCLES = [
  'Diaphragm'
];

export const MUSCLE_GROUPS: Record<string, string[]> = {
  'Intrinsic Stabilisation': [
    'Transverse Abdominals',
    'Diaphragm',
    'Pelvic Floor (Anterior)',
    'Pelvic Floor (Posterior)',
    'Multifidi',
    'Sacrospinalis',
    'Psoas',
    'Quadratus Lumborum',
    'Erector Spinae',
  ],
  'Upper Body & Shoulder': [
    'Supraspinatus',
    'Subscapularis',
    'Teres Major',
    'Teres Minor',
    'Infraspinatus',
    'Latissimus Dorsi',
    'Rhomboids',
    'Deltoids (Anterior)',
    'Deltoids (Middle)',
    'Deltoids (Posterior)',
    'Pectoralis Major (Clavicular)',
    'Pectoralis Major (Sternal)',
    'Pec Minor',
    'Serratus Anterior',
    'Levator Scapula',
    'Upper Trapezius',
    'Middle Trapezius',
    'Lower Trapezius',
  ],
  'Arm & Hand': [
    'Biceps',
    'Triceps',
    'Coracobrachialis',
    'Brachioradialis',
    'Dorsal Interossei',
  ],
  'Head & Neck': [
    'Sternocleidomastoid (SCM)',
    'Buccinator',
    'Masseter',
    'External Pterygoid',
    'Orbicularis Oris',
    'Occipitalis',
    'Neck Extensors',
    'Scalenes',
    'Deep Neck Flexors',
  ],
  'Lower Body': [
    'Quadriceps Group',
    'Vastus Lateralis',
    'Hamstrings',
    'Tensor Fasciae Latae (TFL)',
    'Gluteus Maximus',
    'Gluteus Medius',
    'Gluteus Minimus',
    'Piriformis',
    'Sartorius',
    'Gracilis',
    'Adductors',
  ],
  'Lower Leg & Foot': [
    'Gastrocnemius',
    'Soleus',
    'Popliteus',
    'Tibialis Anterior',
    'Tibialis Posterior',
    'Peroneus Longus',
    'Flexor Hallucis Longus',
    'Extensor Hallucis Longus',
    'Flexor Digitorum Longus',
    'Extensor Digitorum Longus',
  ],
};

// Muscles tested in the Preliminary Assessment (P in PEACE) - Direct Muscle Tests
export const PRELIMINARY_MUSCLES: Record<string, string[]> = {
  'Intrinsic Stabilisation': [
    'Transverse Abdominals',
    'Diaphragm',
    'Pelvic Floor (Anterior)',
    'Pelvic Floor (Posterior)',
    'Multifidi',
    'Sacrospinalis',
  ],
  'Quadriceps & Hamstrings': [
    'Quadriceps Group',
    'Hamstrings',
  ],
  'Gluteals & TFL': [
    'Gluteus Medius',
    'Gluteus Maximus',
    'Tensor Fasciae Latae (TFL)',
  ],
  'Shoulder Girdle': [
    'Deltoids (Anterior)',
    'Deltoids (Middle)',
    'Deltoids (Posterior)',
    'Middle Trapezius',
    'Lower Trapezius',
    'Pectoralis Major (Clavicular)',
    'Pectoralis Major (Sternal)',
    'Serratus Anterior',
  ],
  'Arms': [
    'Biceps',
    'Triceps',
  ],
  'Head & Neck': [
    'Upper Trapezius',
    'Sternocleidomastoid (SCM)',
  ],
};

export const MUSCLE_TEST_ASSISTANCE = {
  title: "What to do if an indicator muscle doesn't unlock...",
  steps: [
    {
      title: "General Clearing",
      details: "Harmonic Rocking, TL Emotion Reflex point, Check Hydration, or do Cross Crawls."
    },
    {
      title: "Emotional Stress",
      details: "Hold Emotion Reflex Point, think of current stress, and tap on Cranium or Ki27s."
    },
    {
      title: "Hydration Check",
      details: "Pull hair, drink water with a pinch of salt, and rub Large Intestine Reflex."
    },
    {
      title: "Injury Recall",
      details: "Rub over injury site, client recalls the event, and practitioner taps on the head."
    },
  ],
};