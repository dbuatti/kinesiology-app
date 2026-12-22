
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { CranialNerveTest } from "@/types/crm";
import { showError } from "@/utils/toast";
import { CRANIAL_NERVES } from "@/data/cranial-nerve-data";
import { isLateralStim, cranialSideKey, nerveStimLines } from "@/components/crm/pathway-reflex-stim-data";
import { DEMO_APPOINTMENT_ID } from "@/data/demo-session";
import { safeParse } from "@/utils/safe-json";
import { cranialStimPatternFindings } from "@/lib/cranial-stim-findings";

export function useCranialNerveTests(
  appointmentId: string | undefined,
  priorityPattern?: string | null,
  updatePriorityPattern?: (category: string, itemName: string, status: string | null, side?: 'L' | 'R') => Promise<any>
) {
  const [tests, setTests] = useState<CranialNerveTest[]>([]);
  const [loading, setLoading] = useState(true);
  /** Demo fixture has no backend rows — stay in memory, stay silent. */
  const isDemo = appointmentId === DEMO_APPOINTMENT_ID;

  const fetchTests = useCallback(async () => {
    if (!appointmentId) return;
    if (isDemo) {
      setTests([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('cranial_nerve_tests')
        .select('*')
        .eq('appointment_id', appointmentId);

      if (error) throw error;
      setTests(data || []);
    } catch (err) {
      console.error("Error fetching cranial nerve tests:", err);
      showError("Failed to load cranial nerve tests.");
    } finally {
      setLoading(false);
    }
  }, [appointmentId, isDemo]);

  const updateTest = async (nerveId: string, updates: Partial<CranialNerveTest>, side?: 'L' | 'R') => {
    if (!appointmentId) return;

    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("User not authenticated");

      let latestPattern = null;

      // Grid stim marks are authoritative: retire any legacy stim rows for
      // this nerve so a checked stim can never outlive the nerve that owns it.
      if (updates.stim_results !== undefined && updatePriorityPattern) {
        const pattern = safeParse<Record<string, Record<string, unknown>>>(priorityPattern, {});
        const legacyStims = cranialStimPatternFindings(pattern.cranialNerves)
          .filter((p) => p.nerve.id.toString() === nerveId && (side ? !p.side || p.side === side : true));
        for (const stim of legacyStims) {
          await updatePriorityPattern('cranialNerves', stim.nerveName, null, stim.side);
        }
      }

      // Handle inhibition sync to priority_pattern
      if (updates.is_inhibited !== undefined && updatePriorityPattern) {
        // Find the full name to match PathwayAssessment (e.g. "CN I: Olfactory")
        const nerveData = CRANIAL_NERVES.find(n => n.id.toString() === nerveId);
        const nerveName = nerveData ? `${nerveData.name}: ${nerveData.latinName}` : `CN ${nerveId}`;
        const isLat = nerveData?.isLateralized;
        const hasLatStims = nerveData
          ? nerveStimLines(nerveData).some((_, i) => isLateralStim(nerveData.id, i))
          : false;

        // Wait for the priority pattern to update and get the absolute latest pattern
        if (hasLatStims && updates.stim_results !== undefined) {
          // Grid path: per-side stim_results are authoritative. Sync each side
          // from its own lateral stim keys so one side never mirrors to the
          // other, and stale mirrored entries heal.
          for (const s of ['L', 'R'] as const) {
            const marked = nerveStimLines(nerveData!).some(
              (_, i) => isLateralStim(nerveData!.id, i) && !!updates.stim_results![cranialSideKey(nerveData!.id, i, s)]
            );
            await updatePriorityPattern('cranialNerves', nerveName, marked ? 'Inhibited' : null, s);
          }
        } else if (isLat && !side) {
          await updatePriorityPattern('cranialNerves', nerveName, updates.is_inhibited ? 'Inhibited' : null, 'L');
          latestPattern = await updatePriorityPattern('cranialNerves', nerveName, updates.is_inhibited ? 'Inhibited' : null, 'R');
        } else if (side) {
          latestPattern = await updatePriorityPattern('cranialNerves', nerveName, updates.is_inhibited ? 'Inhibited' : null, side);
        } else if (!isLat) {
          // Midline nerves (e.g. CN XII) are stored without a side suffix.
          latestPattern = await updatePriorityPattern('cranialNerves', nerveName, updates.is_inhibited ? 'Inhibited' : null);
        }
        
        // Keep the legacy row-level is_inhibited flag true while either side is
        // still inhibited — but do NOT re-inhibit the side the user just cleared.
        if (isLat && latestPattern) {
          const nervePattern = latestPattern.cranialNerves || {};
          const sidesToCheck = side ? [side] : ['L', 'R'];
          for (const s of sidesToCheck) {
            const otherSide = s === 'L' ? 'R' : 'L';
            const otherSideStatus = nervePattern[`${nerveName} (${otherSide})`] || '';
            const isOtherSideInhibited = otherSideStatus.startsWith('Inhibited');

            if (!updates.is_inhibited && isOtherSideInhibited) {
              updates.is_inhibited = true;
            }
          }
        }
      }

      if (updates.is_primary_priority) {
        if (!isDemo) {
          await supabase
            .from('cranial_nerve_tests')
            .update({ is_primary_priority: false })
            .eq('appointment_id', appointmentId);
        }

        setTests(prev => prev.map(t => ({ ...t, is_primary_priority: false })));
      }

      // Demo writes stay in local state — never touch client tables.
      if (isDemo) {
        setTests(prev => {
          const row = {
            ...(prev.find(t => t.nerve_id === nerveId) ?? {}),
            ...updates,
            id: `demo-${nerveId}`,
            appointment_id: appointmentId,
            nerve_id: nerveId,
          } as CranialNerveTest;
          return prev.some(t => t.nerve_id === nerveId)
            ? prev.map(t => (t.nerve_id === nerveId ? row : t))
            : [...prev, row];
        });
        return;
      }

      const { data: existing } = await supabase
        .from('cranial_nerve_tests')
        .select('id')
        .eq('appointment_id', appointmentId)
        .eq('nerve_id', nerveId)
        .maybeSingle();

      let data: CranialNerveTest | null = null;

      if (existing) {
        const { data: updated, error: updateErr } = await supabase
          .from('cranial_nerve_tests')
          .update({ ...updates, updated_at: new Date().toISOString() })
          .eq('id', existing.id)
          .select()
          .single();
        if (updateErr) throw updateErr;
        data = updated;
      } else {
        const { data: inserted, error: insertErr } = await supabase
          .from('cranial_nerve_tests')
          .insert({
            ...updates,
            appointment_id: appointmentId,
            nerve_id: nerveId,
            user_id: userData.user.id,
            updated_at: new Date().toISOString()
          })
          .select()
          .single();
        if (insertErr) throw insertErr;
        data = inserted;
      }

      if (!data) throw new Error("No data returned");

      setTests(prev => {
        const exists = prev.some(t => t.id === data.id);
        if (exists) {
          return prev.map(t => t.id === data.id ? data : t);
        }
        return [...prev, data];
      });
    } catch (err: any) {
      console.error("Error updating cranial nerve test:", err);
      showError(err.message || "Failed to save changes.");
    }
  };

  const toggleStim = async (
    nerveId: string,
    stimKey: string,
    checked: boolean
  ) => {
    const existing = tests.find(t => t.nerve_id === nerveId);
    const current = (existing && existing.stim_results) || {};
    const next = { ...current };
    if (checked) next[stimKey] = true;
    else delete next[stimKey];
    const isInhibited = Object.values(next).some(Boolean);
    await updateTest(nerveId, {
      stim_results: next,
      is_inhibited: isInhibited
    });
  };

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  return {
    tests,
    loading,
    updateTest,
    toggleStim,
    refresh: fetchTests
  };
}