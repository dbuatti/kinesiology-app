import { useState, useRef, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { WorksheetShell, WorksheetField, WorksheetCheck } from './WorksheetUI';

const InnerAwarenessWorksheet = ({ submissionId, onComplete, onBack }) => {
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
          .from('inner_awareness_submissions')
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
        .from('inner_awareness_submissions')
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
          .from('inner_awareness_submissions')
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
          .from('inner_awareness_submissions')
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
        .from('inner_awareness_submissions')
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
        .from('inner_awareness_submissions')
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
      title="Inner Awareness"
      description="Track presence, triggers and choice across a real week."
      onBack={onBack}
      isSaving={isSaving}
      isCompleted={isCompleted}
      onSave={handleSave}
      onComplete={handleComplete}
    >
      <WorksheetField
        label="What situation triggered your emotional reaction?"
        placeholder="Describe the event, conversation, or circumstance that triggered you."
        value={formData.trigger_context || ''}
        onChange={(v) => handleFieldChange('trigger_context', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What emotions came up for you?"
        placeholder="Name the specific emotions you felt (anger, sadness, fear, etc.)."
        value={formData.emotions || ''}
        onChange={(v) => handleFieldChange('emotions', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="Where did you feel these emotions in your body?"
        placeholder="Describe the physical sensations (tight chest, clenched jaw, butterflies, etc.)."
        value={formData.body_sensations || ''}
        onChange={(v) => handleFieldChange('body_sensations', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What story did you tell yourself about this situation?"
        placeholder="What meaning did you assign to what happened?"
        value={formData.self_story || ''}
        onChange={(v) => handleFieldChange('self_story', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What is a more balanced or truthful perspective?"
        placeholder="How might a wise friend view this situation?"
        value={formData.balanced_perspective || ''}
        onChange={(v) => handleFieldChange('balanced_perspective', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What do you need right now?"
        placeholder="What would help you feel more settled or empowered?"
        value={formData.needs || ''}
        onChange={(v) => handleFieldChange('needs', v)}
        disabled={isSaving}
      />
    </WorksheetShell>
  );
};

export default InnerAwarenessWorksheet;
