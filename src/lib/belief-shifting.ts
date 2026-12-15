// Belief Shifting (Psych Alchemy 3.3) — protocol, prompts, and coaching notes.
// Source of record: docs/coaching/source/psych-alchemy-processes.md §3.3.
// The loop and check wording is standardised — keep it verbatim.

export type BeliefStage =
  | "settle"
  | "entry"
  | "identity"
  | "permission"
  | "loop"
  | "checks"
  | "integration"
  | "complete";

export interface LoopResponses {
  q1: string; // Feel yourself believing [belief] — what does it feel like?
  q2: string; // Feel [response] — what does that feel like?
  q3: string; // What would you rather feel?
  q4: string; // What would [preferred] feel like?
  q5: string; // Feel [response] — what does that feel like?
  still: "yes" | "no" | null; // Do you still believe [belief]?
}

export interface LoopRound {
  /** "" | "future" | "scenario" */
  context: string;
  scenario?: string;
  responses: LoopResponses;
}

export interface BeliefChecks {
  part: "yes" | "no" | null;
  future: "yes" | "no" | null;
  scenario: "yes" | "no" | null;
  scenarioWhat: string;
}

export interface SettleState {
  neck: boolean;
  jaw: boolean;
  eyes: boolean;
  brain: boolean;
  trunk: boolean;
  ready: "yes" | "no" | null;
}

export interface DetectiveState {
  ableToDo: string;
  howFeel: string;
  whyNotNow: string;
  ifNothingChanged: string;
}

export interface IntegrationState {
  feelingsNow: string;
  moreConsciousOf: string;
  newNarrative: string;
  action: string;
  actionDate: string;
}

export interface BeliefSessionState {
  version: 2;
  stage: BeliefStage;
  loopStep: number; // 0..5
  problem: string;
  belief: string;
  positiveBelief: string;
  settle: SettleState;
  detective: DetectiveState;
  identityCheck: "answer" | "blank" | null;
  identityCheckAnswer: string;
  permission: "yes" | "no" | null;
  permissionNote: string;
  rounds: LoopRound[];
  checks: BeliefChecks;
  integration: IntegrationState;
}

export const emptyChecks = (): BeliefChecks => ({
  part: null,
  future: null,
  scenario: null,
  scenarioWhat: "",
});

export const newRound = (context = "", scenario = ""): LoopRound => ({
  context,
  scenario,
  responses: { q1: "", q2: "", q3: "", q4: "", q5: "", still: null },
});

export const createBeliefState = (problem = "", belief = ""): BeliefSessionState => ({
  version: 2,
  stage: "settle",
  loopStep: 0,
  problem,
  belief,
  positiveBelief: "",
  settle: { neck: false, jaw: false, eyes: false, brain: false, trunk: false, ready: null },
  detective: { ableToDo: "", howFeel: "", whyNotNow: "", ifNothingChanged: "" },
  identityCheck: null,
  identityCheckAnswer: "",
  permission: null,
  permissionNote: "",
  rounds: [],
  checks: emptyChecks(),
  integration: {
    feelingsNow: "",
    moreConsciousOf: "",
    newNarrative: "",
    action: "",
    actionDate: "",
  },
});

/** Is this a dissolve_log from the v2 belief-shifting workspace? */
export const isBeliefState = (log: unknown): log is BeliefSessionState => {
  if (!log || typeof log !== "object" || Array.isArray(log)) return false;
  const candidate = log as Partial<BeliefSessionState>;
  return candidate.version === 2 && typeof candidate.stage === "string";
};

export const STAGE_ORDER: BeliefStage[] = [
  "settle",
  "entry",
  "identity",
  "permission",
  "loop",
  "checks",
  "integration",
  "complete",
];

export const stageIndex = (stage: BeliefStage): number => Math.max(0, STAGE_ORDER.indexOf(stage));

export const PRE_STEP_SCRIPT =
  'Close your eyes. Soften the back of your neck and let your shoulders drop. Let your jaw go — teeth apart, tongue soft. Let your eyes soften behind the lids, like they\'re resting back in their head. Now relax your brain, consciously — let it go soft and heavy. Good. Now bring your attention down into the body.';

export const PRE_STEP_STEPS = [
  { key: "neck" as const, label: "Neck and shoulders", detail: "Soften the back of the neck; let the shoulders drop." },
  { key: "jaw" as const, label: "Jaw", detail: "Teeth apart, tongue soft." },
  { key: "eyes" as const, label: "Eyes", detail: "Soften behind the lids, resting back in the head." },
  { key: "brain" as const, label: "Relax the brain", detail: "Consciously let it go soft and heavy." },
  { key: "trunk" as const, label: "Attention into the body", detail: "Bring attention down into the trunk." },
];

export const DETECTIVE_SEQUENCE = [
  { key: "ableToDo" as const, question: "If you weren't struggling with this, what would you be able to do?" },
  { key: "howFeel" as const, question: "How would that make you feel?" },
  { key: "whyNotNow" as const, question: "Why can't you feel that now?" },
  { key: "ifNothingChanged" as const, question: "If nothing changed, how would you feel?" },
];

export const COMMON_PROMPTS = [
  "I am alone",
  "I am unsafe",
  "I am bad",
  "I am not good enough",
  "I am not worthy",
  "I am unlovable",
  "I am powerless / I have no control",
  "I am broken / something is wrong with me",
];

export const IDENTITY_CHECK_QUESTION =
  "What kind of person believes that?";

export const PERMISSION_QUESTION =
  "Is this a priority now? Do I have permission to correct this?";

export const LOOP_STEPS: {
  id: 0 | 1 | 2 | 3 | 4 | 5;
  label: string;
  short: string;
}[] = [
  { id: 0, label: "Feel yourself believing it", short: "Feel yourself believing [belief] — what does it feel like?" },
  { id: 1, label: "Follow the felt sense", short: "Feel [response] — what does that feel like?" },
  { id: 2, label: "What would you rather feel?", short: "What would you rather feel?" },
  { id: 3, label: "Feel the preferred state", short: "What would [preferred] feel like?" },
  { id: 4, label: "Deepen the new feeling", short: "Feel [response] — what does that feel like?" },
  { id: 5, label: "Does it still feel true?", short: "Do you still believe [belief]?" },
];

const quote = (value: string): string => {
  const v = value.trim();
  return v ? `"${v}"` : "[response]";
};

/** Verbatim prompt for a step, with the client's own words filled in. */
export const loopPrompt = (step: number, belief: string, responses: LoopResponses): string => {
  const b = belief.trim() || "[belief]";
  switch (step) {
    case 0:
      return `Feel yourself believing "${b}" — what does it feel like?`;
    case 1:
      return `Feel ${quote(responses.q1)} — what does ${quote(responses.q1)} feel like?`;
    case 2:
      return "What would you rather feel?";
    case 3:
      return `What would ${quote(responses.q3)} feel like?`;
    case 4:
      return `Feel ${quote(responses.q4)} — what does that feel like?`;
    case 5:
      return `Do you still believe "${b}"?`;
    default:
      return "";
  }
};

export const CHECK_QUESTIONS: { key: "part" | "future" | "scenario"; question: string; yesHint: string }[] = [
  {
    key: "part",
    question: "Does any part of you still believe it?",
    yesHint: "Yes → run the loop again.",
  },
  {
    key: "future",
    question: "Could you believe it again in the future?",
    yesHint: "Yes → loop oriented to the future.",
  },
  {
    key: "scenario",
    question: "Is there any scenario in which you'd still believe it?",
    yesHint: "Yes → loop inside that scenario.",
  },
];

export interface CoachTip {
  title: string;
  points: string[];
}

export const STAGE_TIPS: Record<BeliefStage, CoachTip> = {
  settle: {
    title: "Settle before the belief",
    points: [
      "Before any belief work, the system settles — every process, every time.",
      "Order matters: neck → jaw → eyes → brain soft and heavy → attention into the trunk.",
      "If they can't get past the jaw, they are not ready for the belief yet. Stay here or go back to nervous-system work.",
      "Self-screen: run the same sequence silently for 30 seconds before you start.",
    ],
  },
  entry: {
    title: "Find the belief, word for word",
    points: [
      "Use their exact words — never tidy a belief into what sounds clinical.",
      "If several beliefs branch from one, the root is the one the others logically depend on.",
      "If nothing surfaces, use the detective questions. Take what falls out — never suggest the belief.",
      "State it as an identity statement ('I am …'). Does the nervous system hold it as true?",
    ],
  },
  identity: {
    title: "Route before you loop",
    points: [
      "Ask it exactly: \"What kind of person believes [belief]?\"",
      "An answer came → identity work first. A blank → it's belief work; stay in the loop.",
      "This one question stops you working the wrong layer.",
    ],
  },
  permission: {
    title: "Ask, don't assume",
    points: [
      "Consent is ongoing and conscious — never inferred from a muscle test or a moment of momentum.",
      "Ask: \"Is this a priority now? Do I have permission to correct this?\"",
      "If no, don't push. Name what resource is needed, or what clears first.",
    ],
  },
  loop: {
    title: "Run the loop, stay in the body",
    points: [
      "Eyes closed, answers brief, first thing that comes.",
      "Use the standardised wording verbatim — the wording does real work. Everything around it (warmth, pacing, pauses) is yours.",
      "Story → return to the body: \"And what does that feel like?\"",
      "\"I don't know\" → \"Guess what it would feel like.\" Or: \"Feel that you don't know — what does that feel like?\"",
      "A new belief or identity surfaces → stop, re-route to that process.",
    ],
  },
  checks: {
    title: "Test the part, the future, the scenario",
    points: [
      "Loop until no part still believes it — then test the future and any scenario.",
      "Any yes → one more loop, oriented to that future or that scenario.",
      "Re-test: the negative belief unlocks; the positive belief locks.",
      "Not settled after three rounds → check permission and resources, or go back to nervous-system work.",
    ],
  },
  integration: {
    title: "Integrate — don't clear",
    points: [
      "Integration is not clearing. Real grief or mortality isn't supposed to resolve.",
      "New narrative in their words; one small dated action from the new state.",
      "Daily 5 minutes feeling into the new state.",
      "Never pressure an irreversible or high-impact decision.",
    ],
  },
  complete: {
    title: "Close and carry it forward",
    points: [
      "Record the new belief and one dated action.",
      "If the belief returns, re-test the future and scenario checks, or look for another identity underneath.",
    ],
  },
};

export const COACH_GUIDE: { heading: string; body: string }[] = [
  {
    heading: "Meet the person before the process",
    body: "A person arrives with a feeling, not a protocol. Stay with what's actually here, in the body, before naming anything. Cranial brakes first; consent for the specific correction after.",
  },
  {
    heading: "Keep the script pure",
    body: "The loop questions and the identity check are standardised verbatim. Don't paraphrase them mid-loop. Your warmth, pacing and read-between-the-lines are generative — the spine is not.",
  },
  {
    heading: "Stay out of story and fixing",
    body: "When they go into story, come back to the felt sense: 'And what does that feel like?' Preferred state is what they'd rather feel, not a plan or reassurance.",
  },
  {
    heading: "Hard stops and scope",
    body: "Going blank, drifting, or dorsal shutdown is a hard stop — regulate, don't push technique. Never use muscle testing alone as consent. Don't diagnose or replace clinical care; refer or co-manage when needed. If there is any risk to life, be direct, be present, point to real crisis resources.",
  },
];

export const toBeliefRow = (state: BeliefSessionState) => {
  const checksDone =
    state.checks.part === "no" &&
    state.checks.future === "no" &&
    state.checks.scenario === "no";
  const complete = state.stage === "complete";
  return {
    problem: state.problem.trim() || state.belief.trim() || "(not named yet)",
    limiting_belief: state.belief.trim() || "(not named yet)",
    positive_belief: state.positiveBelief.trim() || state.belief.trim() || "(not named yet)",
    felt_sense: state.rounds[0]?.responses.q1?.trim() || null,
    dissolve_log: state,
    integration_awareness:
      [state.integration.moreConsciousOf.trim(), state.integration.newNarrative.trim()]
        .filter(Boolean)
        .join("\n\n") || null,
    integration_action:
      [state.integration.action.trim(), state.integration.actionDate.trim()]
        .filter(Boolean)
        .join(" — ") || null,
    check_belief_result: complete || checksDone ? false : null,
    check_problem_result: complete ? false : null,
    is_complete: complete,
    current_step: stageIndex(state.stage) + 1,
  };
};
