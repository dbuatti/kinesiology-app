import { useState, useRef, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { WorksheetShell, WorksheetField, WorksheetCheck } from './WorksheetUI';

const BusinessModelWorksheet = ({ submissionId, onComplete, onBack }) => {
  const [userId, setUserId] = useState<string | null>(null);
  const autoSaveTimer = useRef<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [localId, setLocalId] = useState<string | null>(submissionId || null);
  const [isCompleted, setIsCompleted] = useState(false);

  // Fetch user ID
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
          .from('business_model_worksheets')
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
        .from('business_model_worksheets')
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
          .from('business_model_worksheets')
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
          .from('business_model_worksheets')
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
        .from('business_model_worksheets')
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
        .from('business_model_worksheets')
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
      category="Business"
      title="Business Model Canvas"
      description="Define your ideal customer, the problem you solve, and your revenue streams."
      onBack={onBack}
      isSaving={isSaving}
      isCompleted={isCompleted}
      onSave={handleSave}
      onComplete={handleComplete}
    >
      <WorksheetField
        label="Who is your ideal customer?"
        placeholder="Describe your perfect client in detail."
        value={formData.ideal_customer || ''}
        onChange={(v) => handleFieldChange('ideal_customer', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What problem do you solve for them?"
        placeholder="What specific pain point or desire do you address?"
        value={formData.problem_solved || ''}
        onChange={(v) => handleFieldChange('problem_solved', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="How do you solve this problem?"
        placeholder="What is your unique solution or approach?"
        value={formData.solution || ''}
        onChange={(v) => handleFieldChange('solution', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What makes you different?"
        placeholder="What is your unique value proposition?"
        value={formData.uvp || ''}
        onChange={(v) => handleFieldChange('uvp', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="How do you make money?"
        placeholder="What are your revenue streams?"
        value={formData.revenue_streams || ''}
        onChange={(v) => handleFieldChange('revenue_streams', v)}
        disabled={isSaving}
      />
      <WorksheetField
        label="What are your key activities?"
        placeholder="What do you do regularly to deliver your value?"
        value={formData.key_activities || ''}
        onChange={(v) => handleFieldChange('key_activities', v)}
        disabled={isSaving}
      />
    </WorksheetShell>
  );
};

export default BusinessModelWorksheet;
