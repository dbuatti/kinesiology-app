
import { useState, useEffect, useMemo } from 'react';
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { supabase } from "@/integrations/supabase/client";
import {
  Layers,
  Sparkles,
  Loader2,
  Wand2,
  Info,
  X,
  CheckCircle2,
  ChevronRight,
  Crown,
  AlertCircle,
  Merge,
  Clock,
} from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { showSuccess, showError } from "@/utils/toast";
import FractalNode from './FractalNode';
import { useNavigate } from 'react-router-dom';
import { Alert, AlertDescription } from "@/components/ui/alert";
import { formatDistanceToNow } from 'date-fns';

const SUGGESTIONS_CACHE_KEY = "rk_fractal_suggestions_cache";

/** An identity_backlog row (untyped Supabase client). */
export interface BacklogItem {
  id: string;
  content?: string;
  type?: string;
  parent_id?: string | null;
  is_primary_primary?: boolean;
  priority_score?: number | null;
  muscle_test_stars?: number | null;
  [key: string]: unknown;
}

/** A backlog item with its resolved children, for tree rendering. */
export interface FractalTreeNode extends BacklogItem {
  children: FractalTreeNode[];
}

/** One parent→child suggestion from the analyze-fractals edge function. */
export interface ProposedRelationship {
  parent_id: string;
  child_id: string;
  reasoning?: string;
  [key: string]: unknown;
}

/** One merge suggestion from analyze-fractals. */
export interface ProposedMerge {
  ids: string[];
  suggested_content?: string;
  reasoning?: string;
  [key: string]: unknown;
}

/** The proposed primary-primary backlog item (with the AI's reasoning). */
export type ProposedPrimary = BacklogItem & { reasoning?: string };

const FractalTool = () => {
  const navigate = useNavigate();
  const [backlog, setBacklog] = useState<BacklogItem[]>([]);
  const [sessionCounts, setSessionCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  
  // Suggestions State
  const [proposedRelationships, setProposedRelationships] = useState<ProposedRelationship[]>([]);
  const [proposedMerges, setProposedMerges] = useState<ProposedMerge[]>([]);
  const [proposedPrimary, setProposedPrimary] = useState<ProposedPrimary | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: backlogData, error: backlogError } = await supabase
        .from('identity_backlog')
        .select('*')
        .eq('user_id', user.id)
        .eq('status', 'pending');

      if (backlogError) throw backlogError;

      const [shiftingRes, alignmentRes, beliefsRes] = await Promise.all([
        supabase.from('identity_shifting_sessions').select('backlog_id, is_complete'),
        supabase.from('identity_alignment_sessions').select('backlog_id, is_complete'),
        supabase.from('limiting_belief_sessions').select('backlog_id, is_complete')
      ]);

      const allSessions = [
        ...(shiftingRes.data || []),
        ...(alignmentRes.data || []),
        ...(beliefsRes.data || [])
      ];

      const counts: Record<string, number> = {};
      allSessions.forEach(s => {
        if (s.backlog_id) counts[s.backlog_id] = (counts[s.backlog_id] || 0) + 1;
      });

      setBacklog(backlogData || []);
      setSessionCounts(counts);

      const cached = localStorage.getItem(SUGGESTIONS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        setProposedRelationships(parsed.suggestions || []);
        setProposedMerges(parsed.merges || []);
        setProposedPrimary(parsed.primary_primary || null);
        setLastScanned(parsed.last_scanned || null);
      }

    } catch (err) {
      console.error("Error fetching backlog:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleScan = async () => {
    setIsScanning(true);
    setScanError(null);
    try {
      const { data, error } = await supabase.functions.invoke('analyze-fractals');
      
      if (error) throw error;
      
      setProposedRelationships(data.suggestions || []);
      setProposedMerges(data.merges || []);
      setProposedPrimary(data.primary_primary || null);
      setLastScanned(data.last_scanned || new Date().toISOString());
      
      localStorage.setItem(SUGGESTIONS_CACHE_KEY, JSON.stringify(data));
      showSuccess("AI analysis complete. Review the suggestions below.");
    } catch (err) {
      console.error("[FractalTool] Scan Error:", err);
      const msg = err instanceof Error && err.message ? err.message : null;
      setScanError(msg || "An unexpected error occurred during the scan.");
      showError(msg || "Scan failed.");
    } finally {
      setIsScanning(false);
    }
  };

  const handleAcceptRelationship = async (rel: ProposedRelationship) => {
    try {
      const { error } = await supabase
        .from('identity_backlog')
        .update({ parent_id: rel.parent_id })
        .eq('id', rel.child_id);

      if (error) throw error;
      
      const newRels = proposedRelationships.filter(r => r.child_id !== rel.child_id);
      setProposedRelationships(newRels);
      updateCache(newRels, proposedMerges, proposedPrimary);
      fetchData();
    } catch {
      showError("Failed to update relationship.");
    }
  };

  const handleAcceptMerge = async (merge: ProposedMerge) => {
    try {
      const [keepId, ...removeIds] = merge.ids;
      
      await supabase
        .from('identity_backlog')
        .update({ content: merge.suggested_content })
        .eq('id', keepId);

      await supabase
        .from('identity_backlog')
        .update({ parent_id: keepId })
        .in('parent_id', removeIds);

      await supabase
        .from('identity_backlog')
        .delete()
        .in('id', removeIds);

      const newMerges = proposedMerges.filter(m => m.ids[0] !== keepId);
      setProposedMerges(newMerges);
      updateCache(proposedRelationships, newMerges, proposedPrimary);
      fetchData();
      showSuccess("Identities merged successfully.");
    } catch {
      showError("Failed to merge identities.");
    }
  };

  const handleAcceptAll = async (parentId: string, rels: ProposedRelationship[]) => {
    try {
      const promises = rels.map(rel => 
        supabase
          .from('identity_backlog')
          .update({ parent_id: rel.parent_id })
          .eq('id', rel.child_id)
      );

      await Promise.all(promises);

      const newRels = proposedRelationships.filter(r => r.parent_id !== parentId);
      setProposedRelationships(newRels);
      updateCache(newRels, proposedMerges, proposedPrimary);
      fetchData();
      showSuccess(`Accepted ${rels.length} relationships.`);
    } catch {
      showError("Failed to update relationships.");
    }
  };

  const handleAcceptPrimary = async () => {
    if (!proposedPrimary) return;
    try {
      await supabase.from('identity_backlog').update({ is_primary_primary: false }).eq('is_primary_primary', true);
      
      const { error } = await supabase
        .from('identity_backlog')
        .update({ is_primary_primary: true })
        .eq('id', proposedPrimary.id);

      if (error) throw error;
      
      setProposedPrimary(null);
      updateCache(proposedRelationships, proposedMerges, null);
      fetchData();
      showSuccess("Primary Primary pattern established.");
    } catch {
      showError("Failed to set primary.");
    }
  };

  const updateCache = (rels: ProposedRelationship[], merges: ProposedMerge[], primary: ProposedPrimary | null) => {
    localStorage.setItem(SUGGESTIONS_CACHE_KEY, JSON.stringify({
      suggestions: rels,
      merges: merges,
      primary_primary: primary,
      last_scanned: lastScanned
    }));
  };

  const clearSuggestions = () => {
    setProposedRelationships([]);
    setProposedMerges([]);
    setProposedPrimary(null);
    localStorage.removeItem(SUGGESTIONS_CACHE_KEY);
  };

  const handleUpdateRating = async (id: string, rating: number) => {
    try {
      const { error } = await supabase
        .from('identity_backlog')
        .update({ muscle_test_stars: rating })
        .eq('id', id);

      if (error) throw error;
      setBacklog(prev => prev.map(item => item.id === id ? { ...item, muscle_test_stars: rating } : item));
    } catch {
      showError("Failed to update rating.");
    }
  };

  const handleMove = async (id: string, parentId: string | null) => {
    try {
      const { error } = await supabase
        .from('identity_backlog')
        .update({ parent_id: parentId })
        .eq('id', id);

      if (error) throw error;
      showSuccess("Hierarchy updated.");
      fetchData();
    } catch {
      showError("Failed to move item.");
    }
  };

  const executeDelete = async () => {
    setShowDeleteConfirm(false);
    if (!deleteTargetId) return;
    try {
      const { error } = await supabase.from('identity_backlog').delete().eq('id', deleteTargetId);
      if (error) throw error;
      fetchData();
    } catch {
      showError("Failed to delete.");
    }
  };

  const handleProcess = (item: BacklogItem) => {
    const path = item.type === 'alignment' ? '/identity-alignment' : 
                 item.type === 'belief' ? '/limiting-beliefs' : 
                 '/identity-shifting';
    navigate(path, { state: { prefill: item.content, backlogId: item.id } });
  };

  const hierarchicalData = useMemo(() => {
    const itemMap: Record<string, FractalTreeNode> = {};
    backlog.forEach(item => {
      itemMap[item.id] = { ...item, children: [] };
    });

    const roots: FractalTreeNode[] = [];
    Object.values(itemMap).forEach(item => {
      if (item.parent_id && itemMap[item.parent_id]) {
        itemMap[item.parent_id].children.push(item);
      } else {
        roots.push(item);
      }
    });

    return roots.sort((a, b) => {
        if (a.is_primary_primary) return -1;
        if (b.is_primary_primary) return 1;
        return (b.priority_score || 0) - (a.priority_score || 0);
    });
  }, [backlog]);

  const groupedSuggestions = useMemo(() => {
    const groups: Record<string, ProposedRelationship[]> = {};
    proposedRelationships.forEach(rel => {
      if (!groups[rel.parent_id]) groups[rel.parent_id] = [];
      groups[rel.parent_id].push(rel);
    });
    return groups;
  }, [proposedRelationships]);

  const renderTree = (nodes: FractalTreeNode[], level = 0) => {
    return nodes.map(node => (
      <FractalNode 
        key={node.id} 
        item={node} 
        level={level}
        onUpdateRating={handleUpdateRating}
        onDelete={(id) => { setDeleteTargetId(id); setShowDeleteConfirm(true); }}
        onMove={handleMove}
        onProcess={handleProcess}
        allPossibleParents={backlog}
        sessionCount={sessionCounts[node.id] || 0}
      >
        {node.children.length > 0 && renderTree(node.children, level + 1)}
      </FractalNode>
    ));
  };

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 className="animate-spin text-muted-foreground" size={22} />
    </div>
  );

  const proposedPrimaryContent = proposedPrimary ? backlog.find(b => b.id === proposedPrimary.id)?.content : null;

  return (
    <div className="space-y-6 animate-in fade-in duration-700">
      {scanError && (
        <Alert variant="destructive" className="bg-destructive/5 border-destructive/20 rounded-xl animate-in slide-in-from-top-2">
          <AlertCircle className="h-4 w-4 text-destructive" />
          <AlertDescription className="text-[13px] text-foreground flex items-center justify-between gap-3">
            {scanError}
            <Button variant="outline" size="sm" onClick={handleScan} className="h-8 border-border text-[12px]">
              Retry scan
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {proposedPrimary && proposedPrimaryContent && (
        <Card className="border border-border bg-card text-card-foreground rounded-xl overflow-hidden animate-in fade-in slide-in-from-top-4 duration-500">
          <CardContent className="p-5 sm:p-6 flex flex-col md:flex-row items-center gap-5">
            <div className="w-14 h-14 rounded-xl bg-muted flex items-center justify-center shrink-0">
              <Crown size={26} className="text-muted-foreground" />
            </div>
            <div className="space-y-2.5 flex-1 min-w-0">
              <Badge className="bg-primary/10 text-primary-strong border-none font-medium text-[11px] px-2.5 py-0.5 rounded-full shadow-none">AI root discovery</Badge>
              <h3 className="text-[15px] font-semibold tracking-tight">Proposed root identity</h3>
              <p className="text-[15px] font-serif italic text-muted-foreground">
                “{proposedPrimaryContent}”
              </p>
              <p className="text-[13px] text-muted-foreground leading-relaxed max-w-2xl">
                {proposedPrimary.reasoning}
              </p>
              <div className="flex gap-2 pt-1">
                <Button size="sm" onClick={handleAcceptPrimary} className="h-9 px-3.5 rounded-lg text-[12px] font-medium">
                  Establish as root
                </Button>
                <Button variant="ghost" size="sm" onClick={() => { setProposedPrimary(null); updateCache(proposedRelationships, proposedMerges, null); }} className="h-9 rounded-lg text-[12px] text-muted-foreground hover:text-foreground">
                  Dismiss
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {proposedMerges.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 px-1">
            <Merge size={16} className="text-destructive" />
            <h3 className="text-[15px] font-semibold tracking-tight text-foreground">Merge suggestions</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {proposedMerges.map((merge, idx) => (
              <Card key={idx} className="border border-border shadow-none bg-card rounded-xl overflow-hidden">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <p className="text-[11px] font-medium text-destructive">Duplicate cluster</p>
                      <h4 className="text-[15px] font-semibold text-foreground break-words">“{merge.suggested_content}”</h4>
                    </div>
                    <Button 
                      variant="outline"
                      size="sm"
                      onClick={() => handleAcceptMerge(merge)}
                      className="h-9 px-3 rounded-lg border-border text-[12px] font-medium shrink-0"
                    >
                      Merge items
                    </Button>
                  </div>
                  <div className="p-3 bg-muted/50 rounded-lg">
                    <p className="text-[12px] text-muted-foreground leading-relaxed">“{merge.reasoning}”</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {proposedRelationships.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2.5">
              <Sparkles size={16} className="text-muted-foreground" />
              <h3 className="text-[15px] font-semibold tracking-tight text-foreground">Proposed fractal groups</h3>
            </div>
            <Button variant="ghost" size="sm" onClick={clearSuggestions} className="h-8 text-[12px] font-medium text-muted-foreground hover:text-foreground">
              Clear all suggestions
            </Button>
          </div>
          
          <div className="grid grid-cols-1 gap-4">
            {Object.entries(groupedSuggestions).map(([parentId, rels]) => {
              const parent = backlog.find(b => b.id === parentId);
              if (!parent) return null;

              return (
                <Card key={parentId} className="border border-border shadow-none bg-card rounded-xl overflow-hidden">
                  <CardHeader className="bg-primary/5 border-b border-border p-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary-strong flex items-center justify-center shrink-0">
                          <Layers size={16} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-muted-foreground">Parent pattern</p>
                          <h4 className="text-[15px] font-semibold tracking-tight break-words">“{parent.content}”</h4>
                        </div>
                      </div>
                      <Button 
                        size="sm"
                        onClick={() => handleAcceptAll(parentId, rels)}
                        className="h-9 px-3.5 rounded-lg text-[12px] font-medium shrink-0"
                      >
                        <CheckCircle2 size={14} className="mr-1.5" /> Accept all ({rels.length})
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="p-4 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {rels.map((rel, idx) => {
                        const child = backlog.find(b => b.id === rel.child_id);
                        if (!child) return null;

                        return (
                          <div key={idx} className="p-3.5 bg-muted/40 rounded-xl border border-border group hover:border-primary/30 transition-colors">
                            <div className="flex items-start justify-between gap-3 mb-2.5">
                              <div className="flex items-start gap-2 min-w-0">
                                <Badge variant="outline" className="bg-card border-border text-primary-strong text-[11px] font-medium px-2 py-0.5 shrink-0">Child</Badge>
                                <p className="text-[13px] font-medium text-foreground break-words">“{child.content}”</p>
                              </div>
                              <button 
                                onClick={() => {
                                    const newRels = proposedRelationships.filter(r => r.child_id !== rel.child_id);
                                    setProposedRelationships(newRels);
                                    updateCache(newRels, proposedMerges, proposedPrimary);
                                }}
                                className="h-7 w-7 rounded-lg text-muted-foreground hover:text-destructive flex items-center justify-center shrink-0 transition-colors"
                                aria-label="Remove suggestion"
                              >
                                <X size={14} />
                              </button>
                            </div>
                            <p className="text-[12px] text-muted-foreground leading-relaxed pl-2 border-l-2 border-primary/40">
                              {rel.reasoning}
                            </p>
                            <div className="mt-3 flex justify-end">
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                onClick={() => handleAcceptRelationship(rel)}
                                className="h-8 px-2.5 rounded-lg text-[12px] font-medium text-primary-strong"
                              >
                                Accept single <ChevronRight size={13} className="ml-1" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="font-serif text-[18px] font-medium tracking-[-0.01em] text-foreground flex items-center gap-2.5">
            <Layers size={17} className="text-primary" /> Fractal hierarchy
          </h2>
          <p className="text-[13px] text-muted-foreground">Organise specific patterns under overarching motivators.</p>
        </div>
        <div className="flex flex-col items-start md:items-end gap-1.5">
          <Button 
            size="sm"
            onClick={handleScan} 
            disabled={isScanning || backlog.length < 2}
            className="h-9 px-3.5 rounded-lg text-[12px] font-medium"
          >
            {isScanning ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Wand2 size={15} className="mr-1.5" />}
            Scan for fractals
          </Button>
          {lastScanned && (
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Clock size={11} /> Last analysed {formatDistanceToNow(new Date(lastScanned), { addSuffix: true })}
            </div>
          )}
        </div>
      </div>

      <div className="space-y-3">
        {backlog.length > 0 ? (
          <div className="space-y-2">
            {renderTree(hierarchicalData)}
          </div>
        ) : (
          <div className="text-center py-14 bg-muted/50 rounded-xl border border-dashed border-border">
            <div className="w-10 h-10 bg-card border border-border rounded-xl flex items-center justify-center mx-auto mb-3">
              <Layers className="text-muted-foreground/60" size={20} />
            </div>
            <h3 className="text-[15px] font-semibold text-foreground">No active identities</h3>
            <p className="text-[13px] text-muted-foreground mt-1">Add items to your backlog from Identity Map or Journal to begin fractal analysis.</p>
          </div>
        )}
      </div>

      <div className="p-5 bg-primary/5 border border-primary/10 rounded-2xl">
        <div className="flex flex-col md:flex-row items-start gap-5">
          <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary-strong flex items-center justify-center shrink-0">
            <Info size={17} />
          </div>
          <div className="space-y-1.5">
            <h4 className="text-[13px] font-semibold tracking-tight text-foreground">The fractal principle</h4>
            <p className="text-[13px] text-muted-foreground leading-relaxed max-w-3xl">
              “The nervous system works in fractal patterns. A single overarching identity often ‘runs’ dozens of smaller beliefs. By identifying and shifting the parent pattern, you create a cascade of resolution across the entire system.”
            </p>
          </div>
        </div>
      </div>
      <ConfirmDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm} title="Delete item?" description="This cannot be undone." confirmLabel="Delete" onConfirm={executeDelete} />
    </div>
  );
};

export default FractalTool;