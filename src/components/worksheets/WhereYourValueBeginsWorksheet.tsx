import { useState, useRef, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { WorksheetShell, WorksheetField, WorksheetCheck } from './WorksheetUI';

const WhereYourValueBeginsWorksheet = ({ submissionId, onComplete, onBack }) => {
  const [userId, setUserId] = useState<string | null>(null);
  const [localId, setLocalId] = useState<string | null>(submissionId || null);
  const autoSaveTimer = useRef<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [isCompleted, setIsCompleted] = useState(false);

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
          .from('where_your_value_begins_worksheets')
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
        .from('where_your_value_begins_worksheets')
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
          .from('where_your_value_begins_worksheets')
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
          .from('where_your_value_begins_worksheets')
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
        .from('where_your_value_begins_worksheets')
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
        .from('where_your_value_begins_worksheets')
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
      title="Where Your Value Begins"
      description="Uncover how you've been giving your value away before it's received."
      onBack={onBack}
      isSaving={isSaving}
      isCompleted={isCompleted}
      onSave={handleSave}
      onComplete={handleComplete}
    >
      <WorksheetField
        label="What are your core strengths?"
        placeholder="What do you naturally excel at?"
        value={formData.core_strengths || ''}
        onChange={(v) => handleFieldChange('core_strengths', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What problems do you love solving?"
        placeholder="What challenges energize you?"
        value={formData.problems_loved || ''}
        onChange={(v) => handleFieldChange('problems_loved', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What do people thank you for?"
        placeholder="What specific help do you provide that others appreciate?"
        value={formData.thanked_for || ''}
        onChange={(v) => handleFieldChange('thanked_for', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="When do you lose track of time?"
        placeholder="What activities put you in a flow state?"
        value={formData.flow_state || ''}
        onChange={(v) => handleFieldChange('flow_state', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What feedback do you consistently receive?"
        placeholder="What do others consistently say about your strengths?"
        value={formData.feedback_received || ''}
        onChange={(v) => handleFieldChange('feedback_received', v)}
        disabled={isSaving}
      />
    </WorksheetShell>
  );
};

export default WhereYourValueBeginsWorksheet;
