
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { showSuccess, showError } from "@/utils/toast";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  Loader2,
  Wand2,
  Target,
  Sparkles,
} from "lucide-react";

interface Task {
  id: string;
  title: string;
  description?: string | null;
  phase?: number | null;
  is_completed: boolean;
  completed_at?: string | null;
  created_at: string;
}

interface RoadmapTasksProps {
  /** Pass the real client rate data so generated tasks are specific */
  rateDistribution?: Record<string, number>;
  averageSessionRate?: number;
}

const PHASE_META = [
  { phase: 1, label: "Phase 1", sub: "Now → Q3 2026" },
  { phase: 2, label: "Phase 2", sub: "Q1 2027" },
  { phase: 3, label: "Phase 3", sub: "Q3 2027" },
  { phase: 4, label: "Phase 4", sub: "Q4 2027" },
];

const RoadmapTasks = ({ rateDistribution, averageSessionRate: _averageSessionRate }: RoadmapTasksProps) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [addingPhase, setAddingPhase] = useState<number | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);

  const fetchTasks = async () => {
    try {
      const { data, error } = await supabase
        .from("practice_tasks")
        .select("*")
        .order("created_at", { ascending: true });
      if (error) throw error;
      setTasks(data || []);
    } catch {
      showError("Could not load tasks.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchTasks(); }, []);

  const progress = useMemo(() => {
    if (!tasks.length) return 0;
    return Math.round((tasks.filter(t => t.is_completed).length / tasks.length) * 100);
  }, [tasks]);

  const byPhase = useMemo(() => {
    const map: Record<number, Task[]> = { 1: [], 2: [], 3: [], 4: [] };
    tasks.forEach(t => {
      const p = t.phase ?? 1;
      if (map[p]) map[p].push(t);
    });
    return map;
  }, [tasks]);

  const handleToggle = async (task: Task) => {
    setSavingId(task.id);
    const now = new Date().toISOString();
    const updates = { is_completed: !task.is_completed, completed_at: !task.is_completed ? now : null };
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, ...updates } : t));
    try {
      const { error } = await supabase.from("practice_tasks").update(updates).eq("id", task.id);
      if (error) throw error;
    } catch {
      showError("Failed to update task.");
      fetchTasks();
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setTasks(prev => prev.filter(t => t.id !== id));
    try {
      const { error } = await supabase.from("practice_tasks").delete().eq("id", id);
      if (error) throw error;
    } catch {
      showError("Failed to delete task.");
      fetchTasks();
    }
  };

  const handleAdd = async (phase: number) => {
    if (!newTitle.trim()) return;
    const title = newTitle.trim();
    setNewTitle("");
    setAddingPhase(null);
    const tmp = `tmp-${Date.now()}`;
    const optimistic: Task = { id: tmp, title, phase, is_completed: false, created_at: new Date().toISOString() };
    setTasks(prev => [...prev, optimistic]);
    try {
      const { data, error } = await supabase
        .from("practice_tasks")
        .insert({ title, phase })
        .select()
        .single();
      if (error) throw error;
      setTasks(prev => prev.map(t => t.id === tmp ? data : t));
    } catch {
      showError("Failed to add task.");
      setTasks(prev => prev.filter(t => t.id !== tmp));
    }
  };

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const suggestions: Omit<Task, "id" | "created_at">[] = [];

      // Phase 1 — move $30 clients
      const r30 = rateDistribution?.r30 ?? 0;
      if (r30 > 0) suggestions.push({ title: `Contact ${r30} client${r30 > 1 ? "s" : ""} on $30 about moving to $50`, phase: 1, is_completed: false });
      suggestions.push({ title: "Send rate increase email to all $30 clients", phase: 1, is_completed: false });
      suggestions.push({ title: "Set target rate to $50 for all $30 clients in Rates tab", phase: 1, is_completed: false });

      // Phase 2
      const r50 = rateDistribution?.r50 ?? 0;
      const r80 = rateDistribution?.r80 ?? 0;
      if (r50 > 0) suggestions.push({ title: `Move ${r50} client${r50 > 1 ? "s" : ""} from $50 → $80`, phase: 2, is_completed: false });
      if (r80 > 0) suggestions.push({ title: `Move ${r80} client${r80 > 1 ? "s" : ""} from $80 → $100`, phase: 2, is_completed: false });
      suggestions.push({ title: "Introduce 5-session package at $400 to smooth transitions", phase: 2, is_completed: false });

      // Phase 3
      const r100 = rateDistribution?.r100 ?? 0;
      if (r100 > 0) suggestions.push({ title: `Move ${r100} client${r100 > 1 ? "s" : ""} from $100 → $120`, phase: 3, is_completed: false });
      suggestions.push({ title: "Document 3 client wins to use when discussing rate increases", phase: 3, is_completed: false });

      // Phase 4
      suggestions.push({ title: "All active clients at $150", phase: 4, is_completed: false });
      suggestions.push({ title: "Set onboarding default rate to $150 for all new clients", phase: 4, is_completed: false });

      // Avoid duplicates
      const existingTitles = new Set(tasks.map(t => t.title.toLowerCase()));
      const toInsert = suggestions.filter(s => !existingTitles.has(s.title.toLowerCase()));

      if (!toInsert.length) {
        showSuccess("No new suggestions — you already have these tasks!");
        return;
      }

      const { data, error } = await supabase.from("practice_tasks").insert(toInsert).select();
      if (error) throw error;
      setTasks(prev => [...prev, ...(data || [])]);
      showSuccess(`Added ${toInsert.length} suggested tasks.`);
    } catch {
      showError("Failed to generate tasks.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Card className="overflow-hidden rounded-xl border border-border bg-card">
      <CardHeader className="border-b border-border px-4 py-3 sm:px-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Target size={15} className="text-primary" />
              Action plan
            </CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Trackable tasks for your $150/session goal by end of 2027.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {tasks.length > 0 && (
              <div className="flex items-center gap-2 min-w-[120px]">
                <Progress value={progress} className="h-1.5 flex-1" />
                <span className="shrink-0 text-[11px] font-medium tabular-nums text-muted-foreground">{progress}%</span>
              </div>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={handleGenerate}
              disabled={generating}
              className="h-8 gap-1.5 rounded-lg text-xs"
            >
              {generating
                ? <><Loader2 size={12} className="mr-1.5 animate-spin" />Generating…</>
                : <><Wand2 size={12} className="mr-1.5" />Generate tasks</>}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={24} className="animate-spin text-muted-foreground/40" />
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {PHASE_META.map(({ phase, label, sub }) => {
              const phaseTasks = byPhase[phase] || [];
              const done = phaseTasks.filter(t => t.is_completed).length;

              return (
                <div key={phase} className="space-y-2 px-4 py-4 sm:px-5">
                  {/* Phase header */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                      <span className="text-xs font-semibold text-foreground">{label}</span>
                      <span className="text-[11px] text-muted-foreground">{sub}</span>
                      {phaseTasks.length > 0 && (
                        <Badge variant="outline" className="border-border px-1.5 text-[11px] font-medium text-muted-foreground">
                          {done}/{phaseTasks.length}
                        </Badge>
                      )}
                    </div>
                    <button
                      onClick={() => { setAddingPhase(phase); setNewTitle(""); }}
                      className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <Plus size={12} /> Add
                    </button>
                  </div>

                  {/* Task list */}
                  <div className="space-y-1.5 pl-4">
                    {phaseTasks.map(task => (
                      <div
                        key={task.id}
                        className={cn(
                          "flex items-center gap-2.5 group p-2.5 rounded-xl transition-colors",
                          task.is_completed ? "opacity-50" : "hover:bg-muted/40"
                        )}
                      >
                        <button
                          onClick={() => handleToggle(task)}
                          disabled={savingId === task.id}
                          aria-label={task.is_completed ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`}
                          className="shrink-0 text-primary/70 hover:text-primary transition-colors"
                        >
                          {savingId === task.id
                            ? <Loader2 size={16} className="animate-spin text-muted-foreground" />
                            : task.is_completed
                            ? <CheckCircle2 size={16} className="text-primary-strong" />
                            : <Circle size={16} />}
                        </button>
                        <span className={cn(
                          "flex-1 text-[13px] font-medium leading-snug break-words",
                          task.is_completed ? "line-through text-muted-foreground" : "text-foreground"
                        )}>
                          {task.title}
                        </span>
                        <button
                          onClick={() => handleDelete(task.id)}
                          aria-label={`Delete ${task.title}`}
                          title="Delete task"
                          className="ml-1 shrink-0 text-muted-foreground/60 opacity-100 transition-opacity hover:text-destructive lg:opacity-0 lg:group-hover:opacity-100"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}

                    {phaseTasks.length === 0 && addingPhase !== phase && tasks.length > 0 && (
                      <p className="pl-1 text-[11px] italic text-muted-foreground">
                        No tasks in this phase yet — hit Add above.
                      </p>
                    )}

                    {/* Inline add form */}
                    {addingPhase === phase && (
                      <div className="flex items-center gap-2 pt-1 animate-in slide-in-from-top-2 duration-200">
                        <Input
                          autoFocus
                          value={newTitle}
                          onChange={e => setNewTitle(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === "Enter") handleAdd(phase);
                            if (e.key === "Escape") { setAddingPhase(null); setNewTitle(""); }
                          }}
                          placeholder="Task title… (Enter to save, Esc to cancel)"
                          className="h-8 rounded-lg border-border bg-card text-[13px]"
                        />
                        <Button
                          size="sm"
                          onClick={() => handleAdd(phase)}
                          className="h-8 rounded-lg px-3 text-xs"
                        >
                          Add task
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Empty state */}
        {!loading && tasks.length === 0 && (
          <div className="space-y-2 px-5 pb-6 pt-4 text-center">
            <Sparkles size={24} className="mx-auto text-muted-foreground/30" />
            <p className="text-[13px] font-medium text-muted-foreground">No tasks yet.</p>
            <p className="text-xs text-muted-foreground">
              Click <strong className="font-medium text-foreground">Generate tasks</strong> to get data-driven suggestions based on your current client rates, or add tasks manually under each phase.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default RoadmapTasks;
