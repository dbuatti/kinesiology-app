import { useState, useRef, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { WorksheetShell, WorksheetField, WorksheetCheck } from './WorksheetUI';

const AngerFlowWorksheet = ({ submissionId, onComplete, onBack }) => {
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
          .from('anger_flow_submissions')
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
        .from('anger_flow_submissions')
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
          .from('anger_flow_submissions')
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
          .from('anger_flow_submissions')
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
        .from('anger_flow_submissions')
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
        .from('anger_flow_submissions')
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
      title="Anger & Flow"
      description="Locate your anger, what it protects, and the flow beneath it."
      onBack={onBack}
      isSaving={isSaving}
      isCompleted={isCompleted}
      onSave={handleSave}
      onComplete={handleComplete}
    >
      <WorksheetField
        label="What triggered your anger?"
        placeholder="Describe the specific event, comment, or situation that sparked your anger."
        value={formData.trigger || ''}
        onChange={(v) => handleFieldChange('trigger', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What did you feel in your body?"
        placeholder="Describe physical sensations (heat, tension, clenched jaw, etc.)."
        value={formData.body_sensations || ''}
        onChange={(v) => handleFieldChange('body_sensations', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What was the story you told yourself?"
        placeholder="What meaning did you assign to what happened?"
        value={formData.story || ''}
        onChange={(v) => handleFieldChange('story', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What did you need in that moment?"
        placeholder="What would have helped you feel better?"
        value={formData.need || ''}
        onChange={(v) => handleFieldChange('need', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What is a healthier way to respond?"
        placeholder="What action aligns with your values?"
        value={formData.healthier_response || ''}
        onChange={(v) => handleFieldChange('healthier_response', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What repair or action is needed?"
        placeholder="What do you need to do to make things right?"
        value={formData.repair || ''}
        onChange={(v) => handleFieldChange('repair', v)}
        disabled={isSaving}
      />
    </WorksheetShell>
  );
};

export default AngerFlowWorksheet;
