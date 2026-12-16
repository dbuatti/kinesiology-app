import { useState, useRef, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { WorksheetShell, WorksheetField, WorksheetCheck } from './WorksheetUI';

const Week3Worksheet = ({ submissionId, onComplete, onBack }) => {
  const [userId, setUserId] = useState<string | null>(null);
  const autoSaveTimer = useRef<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [localId, setLocalId] = useState<string | null>(submissionId || null);
  const [isCompleted, setIsCompleted] = useState(false);

  // Fetch user ID and existing submission
  useEffect(() => {
    const fetchUserId = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
      }
    };
    fetchUserId();
  }, []);

  // Load existing submission if editing
  useEffect(() => {
    if (submissionId && localId === submissionId) {
      const loadSubmission = async () => {
        const { data } = await supabase
          .from('week3_worksheets')
          .select('*')
          .eq('id', submissionId)
          .single();
        if (data) {
          setFormData(data.form_data || {});
          setIsCompleted(data.is_released || false);
        }
      };
      loadSubmission();
    }
  }, [submissionId, localId]);

  // Self-initialise: auto-load or create this user's row so answers always persist
  useEffect(() => {
    if (!userId || submissionId) return;
    const init = async () => {
      const { data: existing } = await supabase
        .from('week3_worksheets')
        .select('id, form_data, is_released')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (existing) {
        setLocalId(existing.id);
        if (existing.form_data) setFormData(prev => ({ ...prev, ...existing.form_data }));
        setIsCompleted(existing.is_released || false);
      } else {
        const { data: created } = await supabase
          .from('week3_worksheets')
          .insert({ user_id: userId, form_data: formData })
          .select('id')
          .single();
        if (created) setLocalId(created.id);
      }
    };
    init();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: effect/callback is keyed on its real inputs; adding this would re-run every render
  }, [userId, submissionId]);

  // Auto-save form data
  useEffect(() => {
    if (!userId || !localId) return;

    const saveData = async () => {
      setIsSaving(true);
      try {
        const { error } = await supabase
          .from('week3_worksheets')
          .upsert({
            id: localId,
            user_id: userId,
            form_data: formData,
            updated_at: new Date().toISOString(),
          });
        if (error) throw error;
      } catch (error) {
        console.error('Error saving worksheet:', error);
      } finally {
        setIsSaving(false);
      }
    };

    // Clear existing timer
    if (autoSaveTimer.current) {
      clearTimeout(autoSaveTimer.current);
    }

    // Set new auto-save timer
    autoSaveTimer.current = window.setTimeout(saveData, 2000);

    // Cleanup on unload
    return () => {
      if (autoSaveTimer.current) {
        clearTimeout(autoSaveTimer.current);
      }
    };
  }, [userId, localId, formData]);

  const handleSave = useCallback(async () => {
    if (!userId || !localId) return;
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('week3_worksheets')
        .upsert({
          id: localId,
          user_id: userId,
          form_data: formData,
          updated_at: new Date().toISOString(),
        });
      if (error) throw error;
    } catch (error) {
      console.error('Error saving worksheet:', error);
    } finally {
      setIsSaving(false);
    }
  }, [userId, localId, formData]);

  const handleFieldChange = useCallback((field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
  }, []);

  const handleComplete = useCallback(async () => {
    if (!userId || !localId) return;
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('week3_worksheets')
        .update({
          is_released: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', localId);
      if (error) throw error;
      setIsCompleted(true);
      if (onComplete) onComplete();
    } catch (error) {
      console.error('Error completing worksheet:', error);
    } finally {
      setIsSaving(false);
    }
  }, [userId, localId, onComplete]);

  return (
    <WorksheetShell
      category="Course"
      title="Week 3 — Releasing Limiting Beliefs"
      description="The Week 3 companion worksheet from the Mechano course."
      onBack={onBack}
      isSaving={isSaving}
      isCompleted={isCompleted}
      onSave={handleSave}
      onComplete={handleComplete}
    >
      <WorksheetField
        label="What limiting belief are you ready to release?"
        placeholder="Describe the belief that's holding you back..."
        value={formData.limiting_belief || ''}
        onChange={(v) => handleFieldChange('limiting_belief', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="How does this belief serve you or protect you?"
        placeholder="What positive intention does this belief have?"
        value={formData.protection || ''}
        onChange={(v) => handleFieldChange('protection', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What is the cost of holding onto this belief?"
        placeholder="How does this belief limit your life?"
        value={formData.cost || ''}
        onChange={(v) => handleFieldChange('cost', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What would you believe instead?"
        placeholder="State your new empowering belief in the present tense."
        value={formData.new_belief || ''}
        onChange={(v) => handleFieldChange('new_belief', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What evidence supports your new belief?"
        placeholder="List examples that prove your new belief is true."
        value={formData.evidence || ''}
        onChange={(v) => handleFieldChange('evidence', v)}
        disabled={isSaving}
      />
      <WorksheetCheck
        label="I have taken action based on my new belief"
        checked={!!formData.action_taken}
        onChange={(checked) => handleFieldChange('action_taken', checked)}
        disabled={isSaving}
      />
    </WorksheetShell>
  );
};

export default Week3Worksheet;
