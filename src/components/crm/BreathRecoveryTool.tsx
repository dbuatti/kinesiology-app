import { useState, useEffect, useRef, useCallback } from "react";
import { Heart, Play, Pause, RotateCcw, ArrowRight, CheckCircle2, Plus, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Breath Recovery Exercise (FNH Phase E · Embed) ──────────────────────────
// Guided nasal-breathing protocol to rebuild a low BOLT score:
// Settle 30s → gentle air hunger 3–4 min → optional small holds → wind down 1 min.
// Gentle reduced breathing only — never forced big breaths, never straining.

type PhaseKey = "settle" | "airHunger" | "holds" | "windDown";

const PHASES: { key: PhaseKey; title: string; subtitle: string; secs: number }[] = [
  { key: "settle", title: "Settle", subtitle: "Easy nasal breathing — let the system settle.", secs: 30 },
  { key: "airHunger", title: "Gentle air hunger", subtitle: "Slow and quieten the breath until a slight, comfortable air hunger.", secs: 180 },
  { key: "holds", title: "Small holds (optional)", subtitle: "After a gentle exhale, hold only until a mild urge — then recover.", secs: 0 },
  { key: "windDown", title: "Wind down", subtitle: "Easy, quiet nasal breathing to finish.", secs: 60 },
];

const HOLD_RECOVER_SECS = 20;
const HOLD_ROUNDS = 3;

const C = {
  card: "bg-card border border-border",
  muted: "bg-muted/50 border border-border text-muted-foreground",
};

function fmt(totalSecs: number) {
  const m = Math.floor(totalSecs / 60);
  const s = totalSecs % 60;
  return m > 0 ? `${m}:${String(s).padStart(2, "0")}` : `${s}s`;
}

interface Props {
  onSave: (organSummary: string) => void;
  onDone: () => void;
}

export default function BreathRecoveryTool({ onSave, onDone }: Props) {
  const [started, setStarted] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [secsLeft, setSecsLeft] = useState(PHASES[0].secs);
  const [phaseTotal, setPhaseTotal] = useState(PHASES[0].secs);
  const [running, setRunning] = useState(false);
  const [boltBefore, setBoltBefore] = useState("");
  const [boltAfter, setBoltAfter] = useState("");
  const [saved, setSaved] = useState(false);
  // Holds state machine
  const [holdRound, setHoldRound] = useState(1);
  const [holding, setHolding] = useState(false);
  const [holdSecs, setHoldSecs] = useState(0);
  const [recoverLeft, setRecoverLeft] = useState(0);
  const wakeLock = useRef<{ release: () => void } | null>(null);

  const phase = PHASES[phaseIdx];
  const done = phaseIdx >= PHASES.length;

  const haptic = (type: "light" | "medium" | "heavy" = "light") => {
    if ("vibrate" in navigator) navigator.vibrate(type === "light" ? 10 : type === "medium" ? 20 : 30);
  };

  // Soft in-app chime using the Web Audio API — no external asset needed.
  const playChime = () => {
    try {
      const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(528, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(264, ctx.currentTime + 0.6);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.65);
    } catch { /* audio blocked or unsupported — non-fatal */ }
  };

  // Keep the screen awake during the practice (iPhone sleeps mid-session otherwise).
  const lockScreen = useCallback(async () => {
    try {
      if ("wakeLock" in navigator) {
        wakeLock.current = await (navigator as unknown as { wakeLock: { request: (t: string) => Promise<{ release: () => void }> } }).wakeLock.request("screen");
      }
    } catch { /* unsupported — non-fatal */ }
  }, []);
  const unlockScreen = useCallback(() => {
    try { wakeLock.current?.release(); } catch { /* noop */ }
    wakeLock.current = null;
  }, []);
  useEffect(() => () => unlockScreen(), [unlockScreen]);

  // Timed phases countdown
  useEffect(() => {
    if (!running || done || phase.key === "holds") return;
    if (secsLeft <= 0) {
      haptic("medium");
      playChime();
      if (phaseIdx + 1 >= PHASES.length) {
        setRunning(false);
        setPhaseIdx(PHASES.length);
        unlockScreen();
      } else {
        const next = PHASES[phaseIdx + 1];
        setPhaseIdx(phaseIdx + 1);
        setSecsLeft(next.secs);
        setPhaseTotal(next.secs);
      }
      return;
    }
    const t = setTimeout(() => setSecsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [running, secsLeft, phaseIdx, done, phase.key, unlockScreen]);

  // Holds: count-up while pinching, countdown while recovering
  useEffect(() => {
    if (!running || phase.key !== "holds") return;
    if (holding) {
      const t = setTimeout(() => setHoldSecs((s) => s + 1), 1000);
      return () => clearTimeout(t);
    }
    if (recoverLeft > 0) {
      if (recoverLeft <= 1) {
        haptic("medium");
        playChime();
        if (holdRound >= HOLD_ROUNDS) {
          const next = PHASES[phaseIdx + 1];
          setPhaseIdx(phaseIdx + 1);
          setSecsLeft(next.secs);
          setPhaseTotal(next.secs);
        } else {
          setHoldRound((r) => r + 1);
          setHoldSecs(0);
        }
        setRecoverLeft(0);
        return;
      }
      const t = setTimeout(() => setRecoverLeft((s) => s - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [running, holding, recoverLeft, phase.key, phaseIdx, holdRound]);

  const begin = () => {
    haptic();
    setStarted(true);
    setRunning(true);
    lockScreen();
  };

  const skipPhase = () => {
    haptic("light");
    setHolding(false);
    setRecoverLeft(0);
    if (phaseIdx + 1 >= PHASES.length) {
      setRunning(false);
      setPhaseIdx(PHASES.length);
      unlockScreen();
    } else {
      const next = PHASES[phaseIdx + 1];
      setPhaseIdx(phaseIdx + 1);
      setSecsLeft(next.secs);
      setPhaseTotal(next.secs);
      if (next.key === "holds") { setHoldRound(1); setHoldSecs(0); }
    }
  };

  const restart = () => {
    haptic();
    setPhaseIdx(0);
    setSecsLeft(PHASES[0].secs);
    setPhaseTotal(PHASES[0].secs);
    setHoldRound(1);
    setHolding(false);
    setHoldSecs(0);
    setRecoverLeft(0);
    setRunning(true);
    lockScreen();
  };

  const progress = phase.key === "holds" || phaseTotal === 0 ? 0 : 1 - secsLeft / phaseTotal;

  // ── Start screen: dosing + BOLT baseline + safety ──
  if (!started) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl p-4 border border-border bg-card">
          <div className="mb-3">
            <h2 className="text-[17px] font-semibold tracking-tight mb-1 text-foreground">Breath recovery</h2>
            <p className="text-[12px] text-muted-foreground">FNH Phase E · ~5–10 min · nasal breathing only</p>
          </div>
          <div className="space-y-2 text-[13px] leading-relaxed text-foreground">
            <p><strong className="font-semibold text-primary-strong">1 · Settle (30s)</strong> — easy nose breathing.</p>
            <p><strong className="font-semibold text-primary-strong">2 · Air hunger (3–4 min)</strong> — slow and quieten until a slight, comfortable urge for air. Never strain or gasp.</p>
            <p><strong className="font-semibold text-primary-strong">3 · Small holds (optional)</strong> — exhale, pinch, hold to a <em>mild</em> urge only, recover calmly. ×3.</p>
            <p><strong className="font-semibold text-primary-strong">4 · Wind down (1 min)</strong> — easy quiet breathing.</p>
          </div>
        </div>

        <div className="rounded-xl p-4 bg-card border border-border">
          <label className="text-[11px] font-medium text-muted-foreground">BOLT before (optional)</label>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="number" inputMode="numeric" min={0} max={80} placeholder="e.g. 18"
              value={boltBefore} onChange={(e) => setBoltBefore(e.target.value)}
              className="w-full h-11 rounded-lg text-[16px] font-medium text-center bg-background border border-border text-foreground"
            />
            <span className="text-[12px] shrink-0 text-muted-foreground">secs</span>
          </div>
          <p className="mt-2 text-[12px] text-muted-foreground">Target 25+ functional · building toward 40+. Practice twice daily.</p>
        </div>

        <div className="rounded-xl p-4 border border-destructive/20 bg-destructive/5">
          <p className="text-[12px] leading-relaxed flex gap-2 text-foreground">
            <TriangleAlert size={15} className="shrink-0 mt-0.5 text-destructive" />
            <span>Gentle reduced breathing only — no big deep breaths. Stop and breathe normally if lightheaded, anxious, or stirred up.</span>
          </p>
        </div>

        <button
          onClick={begin}
          className="w-full rounded-xl py-4 px-5 text-[15px] font-semibold transition-all min-h-[52px] flex items-center justify-center gap-2.5 bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[0.99]"
        >
          <Play size={18} className="shrink-0" /> Begin practice
        </button>
      </div>
    );
  }

  // ── Completion screen ──
  if (done) {
    if (saved) {
      return (
        <div className="rounded-2xl p-4 border border-border bg-card text-center">
          <div className="w-14 h-14 rounded-full mx-auto mb-4 flex items-center justify-center bg-primary/10 text-primary-strong">
            <CheckCircle2 size={26} />
          </div>
          <h2 className="text-[17px] font-semibold tracking-tight mb-1 text-foreground">Practice complete</h2>
          <p className="text-[12px] text-muted-foreground mb-5">Logged — twice daily builds CO₂ tolerance.</p>
          <button onClick={() => { haptic("light"); onDone(); }} className="w-full rounded-lg px-5 py-2.5 text-[13px] font-medium transition-all min-h-[44px] bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[0.99]">Finish practice</button>
        </div>
      );
    }
    return (
      <div className="rounded-2xl p-4 border border-border bg-card">
        <div className="mb-4 text-center">
          <h2 className="text-[17px] font-semibold tracking-tight mb-1 text-foreground">Wind down complete</h2>
          <p className="text-[12px] text-muted-foreground">Note any shift — calmer, warmer hands, clearer nose.</p>
        </div>
        <div className="rounded-xl p-4 mb-4 bg-muted/40 border border-border">
          <label className="text-[11px] font-medium text-muted-foreground">BOLT after (optional)</label>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="number" inputMode="numeric" min={0} max={80} placeholder="e.g. 22"
              value={boltAfter} onChange={(e) => setBoltAfter(e.target.value)}
              className="w-full h-11 rounded-lg text-[16px] font-medium text-center bg-background border border-border text-foreground"
            />
            <span className="text-[12px] shrink-0 text-muted-foreground">secs</span>
          </div>
        </div>
        <button
          onClick={() => {
            haptic("medium");
            const b = boltBefore.trim();
            const a = boltAfter.trim();
            onSave(b || a ? `BOLT ${b || "?"}→${a || "?"}` : "No BOLT recorded");
            setSaved(true);
          }}
          className="w-full rounded-lg px-5 py-2.5 text-[13px] font-medium transition-all min-h-[44px] bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[0.99]"
        >
          Save to session log
        </button>
      </div>
    );
  }

  // ── Active practice ──
  return (
    <div className="space-y-4">
      {/* Progress dots */}
      <div className="flex items-center justify-center gap-2 px-2">
        {PHASES.map((p, i) => (
          <div key={p.key} className="flex items-center gap-1.5">
            <div className={cn(
              "w-2.5 h-2.5 rounded-full transition-all duration-300",
              i === phaseIdx ? "bg-primary scale-125 ring-2 ring-primary/25" : i < phaseIdx ? "bg-primary/40" : "bg-muted"
            )} />
            {i < PHASES.length - 1 && <div className={cn("w-5 h-[1px]", i < phaseIdx ? "bg-primary/30" : "bg-border")} />}
          </div>
        ))}
      </div>

      <div className="rounded-2xl p-5 border border-border bg-card text-center">
        <p className="text-[11px] font-medium mb-1 text-muted-foreground">Phase {phaseIdx + 1} of {PHASES.length}</p>
        <h2 className="text-[17px] font-semibold tracking-tight mb-1 text-foreground">{phase.title}</h2>
        <p className="text-[12px] mb-5 text-muted-foreground">{phase.subtitle}</p>

        {phase.key === "holds" ? (
          <div className="space-y-4">
            <p className="text-[11px] font-medium text-muted-foreground">Round {holdRound} of {HOLD_ROUNDS}</p>
            {!holding && recoverLeft <= 0 ? (
              <>
                <p className="text-[13px] leading-relaxed text-foreground">
                  Breathe out gently through the nose, pinch, and hold.
                  Tap the moment you feel a <strong className="font-semibold">mild</strong> urge — never push to strong.
                </p>
                <button
                  onClick={() => { haptic(); setHolding(true); setHoldSecs(0); }}
                  className="w-full rounded-lg px-5 py-3 text-[13px] font-medium transition-all min-h-[48px] bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[0.99]"
                >
                  Start hold
                </button>
              </>
            ) : holding ? (
              <>
                <div className="text-3xl font-semibold tabular-nums text-primary">{fmt(holdSecs)}</div>
                <p className="text-[12px] text-muted-foreground">Holding… release at the first mild urge</p>
                <button
                  onClick={() => { haptic("medium"); setHolding(false); setRecoverLeft(HOLD_RECOVER_SECS); }}
                  className="w-full rounded-lg px-5 py-3 text-[13px] font-medium transition-all min-h-[48px] bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[0.99]"
                >
                  I feel the urge — release
                </button>
              </>
            ) : (
              <>
                <div className="text-3xl font-semibold tabular-nums text-primary">{fmt(recoverLeft)}</div>
                <p className="text-[12px] text-muted-foreground">Recover — small, calm nasal breaths</p>
              </>
            )}
          </div>
        ) : (
          <>
            <div className="text-3xl font-semibold tabular-nums text-primary mb-4">{fmt(secsLeft)}</div>
            <div className="h-1.5 rounded-full overflow-hidden mb-5 bg-muted">
              <div className="h-full rounded-full transition-all duration-1000 bg-primary" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          </>
        )}

        {/* Transport controls */}
        <div className="flex items-center justify-center gap-3 mt-2">
          <button
            onClick={() => { haptic("light"); setRunning((r) => !r); }}
            aria-label={running ? "Pause" : "Resume"}
            className="w-12 h-12 rounded-full flex items-center justify-center bg-primary text-primary-foreground active:scale-95 transition-transform"
          >
            {running ? <Pause size={20} /> : <Play size={20} className="ml-0.5" />}
          </button>
          <button
            onClick={restart}
            aria-label="Restart phase"
            className="w-10 h-10 rounded-full flex items-center justify-center bg-muted border border-border text-muted-foreground hover:text-foreground active:scale-95 transition-all"
          >
            <RotateCcw size={16} />
          </button>
          <button
            onClick={skipPhase}
            aria-label="Skip phase"
            className="h-10 px-3.5 rounded-full flex items-center gap-1 bg-muted border border-border text-muted-foreground hover:text-foreground text-[12px] font-medium active:scale-95 transition-all"
          >
            Skip <ArrowRight size={14} />
          </button>
        </div>

        {phase.key === "airHunger" && (
          <button
            onClick={() => { haptic("light"); setSecsLeft((s) => s + 60); setPhaseTotal((t) => t + 60); }}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 min-h-[44px] text-[12px] font-medium bg-muted/50 border border-border text-muted-foreground hover:text-foreground active:scale-[0.98]"
          >
            <Plus size={14} /> Extend 1 min (to 4 min)
          </button>
        )}
      </div>

      <div className="rounded-xl p-4 border border-destructive/20 bg-destructive/5">
        <p className="text-[12px] leading-relaxed flex gap-2 text-foreground">
          <TriangleAlert size={15} className="shrink-0 mt-0.5 text-destructive" />
          <span>Lightheaded? Stop, breathe normally through the nose. Never strain or gasp.</span>
        </p>
      </div>

      <p className="text-center text-[11px] text-muted-foreground/70">
        <Heart size={11} className="inline mr-1" /> Nose only · screen stays awake during practice
      </p>
    </div>
  );
}
