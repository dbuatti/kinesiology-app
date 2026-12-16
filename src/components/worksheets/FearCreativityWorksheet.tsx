import { useState, useRef, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { WorksheetShell, WorksheetField, WorksheetCheck } from './WorksheetUI';

const FearCreativityWorksheet = ({ submissionId, onComplete, onBack }) => {
  const [localId, setLocalId] = useState<string | null>(submissionId || null);
  const autoSaveTimer = useRef<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [isCompleted, setIsCompleted] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const fetchUserId = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
      }
    };
    fetchUserId();
  }, []);

  useEffect(() => {
    if (submissionId && localId === submissionId) {
      const loadSubmission = async () => {
        const { data } = await supabase
          .from('fear_creativity_submissions')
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
        .from('fear_creativity_submissions')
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
          .from('fear_creativity_submissions')
          .insert({ user_id: userId, form_data: formData })
          .select('id')
          .single();
        if (created) setLocalId(created.id);
      }
    };
    init();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: effect/callback is keyed on its real inputs; adding this would re-run every render
  }, [userId, submissionId]);

  useEffect(() => {
    if (!userId || !localId) return;

    const saveData = async () => {
      setIsSaving(true);
      try {
        const { error } = await supabase
          .from('fear_creativity_submissions')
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

    if (autoSaveTimer.current) {
      clearTimeout(autoSaveTimer.current);
    }

    autoSaveTimer.current = window.setTimeout(saveData, 2000);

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
        .from('fear_creativity_submissions')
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
        .from('fear_creativity_submissions')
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
      category="Personal growth"
      title="Fear & Creativity"
      description="See how the fear-brain collapses your creative range, and expand it."
      onBack={onBack}
      isSaving={isSaving}
      isCompleted={isCompleted}
      onSave={handleSave}
      onComplete={handleComplete}
    >
      <WorksheetField
        label="What fear or creative block are you facing?"
        placeholder="Describe the fear or block that's limiting your creativity..."
        value={formData.fear_block || ''}
        onChange={(v) => handleFieldChange('fear_block', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What is the positive intention behind this fear?"
        placeholder="What is this fear trying to protect you from?"
        value={formData.positive_intention || ''}
        onChange={(v) => handleFieldChange('positive_intention', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="How does this fear limit your creativity?"
        placeholder="In what ways does this fear block your creative expression?"
        value={formData.creativity_limit || ''}
        onChange={(v) => handleFieldChange('creativity_limit', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What would you create if you weren't afraid?"
        placeholder="Describe your creative vision without fear."
        value={formData.creative_vision || ''}
        onChange={(v) => handleFieldChange('creative_vision', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What is one small creative step you can take?"
        placeholder="A tiny action you can take today toward your vision."
        value={formData.creative_step || ''}
        onChange={(v) => handleFieldChange('creative_step', v)}
        disabled={isSaving}
      />
    </WorksheetShell>
  );
};

export default FearCreativityWorksheet;
