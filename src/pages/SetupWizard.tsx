import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SetupWizardProvider, useSetupWizard } from '@/contexts/SetupWizardContext';
import WizardShell from '@/components/setup/WizardShell';
import Step1Identity from '@/components/setup/Step1Identity';
import Step2Branding from '@/components/setup/Step2Branding';
import Step3Contact from '@/components/setup/Step3Contact';
import Step4Academic from '@/components/setup/Step4Academic';
import Step5Financial from '@/components/setup/Step5Financial';
import Step6Review from '@/components/setup/Step6Review';
import SetupSuccess from '@/components/setup/SetupSuccess';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

function WizardContent() {
  const navigate = useNavigate();
  const { currentStep, setCurrentStep, data, markStepComplete, instituteId, setInstituteId } = useSetupWizard();
  const [launched, setLaunched] = useState(false);
  const [launching, setLaunching] = useState(false);

  const saveStepData = async () => {
    const updatePayload: Record<string, any> = {
      name: data.name,
      tagline: data.tagline,
      description: data.description,
      established_year: data.established_year ? parseInt(data.established_year) : null,
      registration_number: data.registration_number,
      institute_type: data.institute_type,
      student_count_estimate: data.student_count_estimate,
      branch_count: data.branch_count ? parseInt(data.branch_count) : 1,
      features_wanted: data.features_wanted || [],
      logo_url: data.logo_url || null,
      color_primary: data.color_primary || null,
      color_secondary: data.color_secondary || null,
      color_accent: data.color_accent || null,
      color_background: data.color_background || null,
      color_surface: data.color_surface || null,
      color_text_primary: data.color_text_primary || null,
      color_text_secondary: data.color_text_secondary || null,
      color_success: data.color_success || null,
      color_warning: data.color_warning || null,
      color_error: data.color_error || null,
      selected_palette_id: data.selected_palette_id || null,
      email: data.email || null,
      email_support: data.email_support || null,
      phone: data.phone || null,
      phone_secondary: data.phone_secondary || null,
      whatsapp_number: data.whatsapp_number || null,
      address: data.address || null,
      address_line2: data.address_line2 || null,
      city: data.city || null,
      state: data.state || null,
      pincode: data.pincode || null,
      country: data.country || 'India',
      google_maps_embed: data.google_maps_embed || null,
      website: data.website || null,
      facebook_url: data.facebook_url || null,
      instagram_url: data.instagram_url || null,
      youtube_url: data.youtube_url || null,
      twitter_url: data.twitter_url || null,
      linkedin_url: data.linkedin_url || null,
      telegram_url: data.telegram_url || null,
      academic_year_start: data.academic_year_start,
      academic_year_end: data.academic_year_end,
      grading_system: data.grading_system,
      passing_marks: parseInt(data.passing_marks) || 35,
      max_marks: parseInt(data.max_marks) || 100,
      working_days: data.working_days,
      working_hours_start: data.working_hours_start,
      working_hours_end: data.working_hours_end,
      timezone: data.timezone,
      currency: data.currency,
      currency_symbol: data.currency_symbol,
      gst_number: data.gst_number || null,
      gst_percentage: data.gst_percentage ? parseFloat(data.gst_percentage) : null,
      late_fee_amount: data.late_fee_amount ? parseFloat(data.late_fee_amount) : null,
      late_fee_after_days: parseInt(data.late_fee_after_days) || 10,
      receipt_prefix: data.receipt_prefix || 'RCP',
      setup_step_reached: currentStep,
    };

    if (instituteId) {
      const { error } = await supabase.from('institute_settings').update(updatePayload as any).eq('id', instituteId);
      if (error) throw error;
    } else {
      const { data: newRow, error } = await supabase.from('institute_settings').insert(updatePayload as any).select('id').single();
      if (error) throw error;
      setInstituteId(newRow.id);
    }
  };

  // Debounced auto-save whenever `data` changes
  React.useEffect(() => {
    // Only auto-save if we have at least the basic identity (name)
    if (!data.name || !data.name.trim()) return;
    
    // Save 2 seconds after the last change
    const timer = setTimeout(async () => {
      try {
        await saveStepData();
      } catch (e) {
        console.error('Auto-save failed:', e);
      }
    }, 2000);
    
    return () => clearTimeout(timer);
  }, [data, currentStep]);

  const handleNext = async () => {
    // Validate required fields per step
    if (currentStep === 1 && !data.name.trim()) {
      toast({ title: 'Institute name is required', variant: 'destructive' });
      return;
    }

    try {
      await saveStepData();
      markStepComplete(currentStep);
      if (currentStep < 6) {
        setCurrentStep(currentStep + 1);
      } else {
        // Launch!
        await handleLaunch();
      }
    } catch (e: any) {
      toast({ title: 'Failed to save', description: e.message, variant: 'destructive' });
    }
  };

  const handleLaunch = async () => {
    setLaunching(true);
    try {
      await saveStepData();
      if (instituteId) {
        await supabase.from('institute_settings').update({
          setup_completed: true,
          setup_completed_at: new Date().toISOString(),
        } as any).eq('id', instituteId);
      }
      setLaunched(true);
      toast({ title: '🎉 Your institute is live!' });
    } catch (e: any) {
      toast({ title: 'Launch failed', description: e.message, variant: 'destructive' });
    }
    setLaunching(false);
  };

  const handleBack = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1);
  };

  const handleSaveExit = async () => {
    try {
      await saveStepData();
      toast({ title: 'Progress saved!' });
      window.location.href = '/admin';
    } catch (e: any) {
      toast({ title: 'Failed to save', description: e.message, variant: 'destructive' });
    }
  };

  if (launched) return <SetupSuccess />;

  const stepContent: Record<number, React.ReactNode> = {
    1: <Step1Identity />,
    2: <Step2Branding />,
    3: <Step3Contact />,
    4: <Step4Academic />,
    5: <Step5Financial />,
    6: <Step6Review onGoToStep={(s) => setCurrentStep(s)} />,
  };

  return (
    <WizardShell
      onBack={handleBack}
      onNext={handleNext}
      onSaveExit={handleSaveExit}
      nextLabel={currentStep === 6 ? (launching ? 'Launching...' : '🚀 Launch My Institute!') : 'Continue'}
      nextDisabled={launching}
    >
      {stepContent[currentStep]}
    </WizardShell>
  );
}

export default function SetupWizard() {
  return (
    <SetupWizardProvider>
      <WizardContent />
    </SetupWizardProvider>
  );
}
