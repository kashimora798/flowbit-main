import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface WizardData {
  // Step 1 - Identity
  name: string;
  tagline: string;
  description: string;
  established_year: string;
  registration_number: string;
  institute_type: string;
  student_count_estimate: string;
  branch_count: string;
  // Step 2 - Branding
  logo_url: string;
  color_primary: string;
  color_secondary: string;
  color_accent: string;
  color_background: string;
  color_surface: string;
  color_text_primary: string;
  color_text_secondary: string;
  color_success: string;
  color_warning: string;
  color_error: string;
  selected_palette_id: string;
  // Step 3 - Contact
  email: string;
  email_support: string;
  phone: string;
  phone_secondary: string;
  whatsapp_number: string;
  address: string;
  address_line2: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  google_maps_embed: string;
  website: string;
  facebook_url: string;
  instagram_url: string;
  youtube_url: string;
  twitter_url: string;
  linkedin_url: string;
  telegram_url: string;
  // Step 4 - Academic
  academic_year_start: string;
  academic_year_end: string;
  grading_system: string;
  passing_marks: string;
  max_marks: string;
  working_days: string[];
  working_hours_start: string;
  working_hours_end: string;
  timezone: string;
  // Step 5 - Financial
  currency: string;
  currency_symbol: string;
  gst_number: string;
  gst_percentage: string;
  late_fee_amount: string;
  late_fee_after_days: string;
  late_fee_after_days: string;
  receipt_prefix: string;
  // Extra
  features_wanted: string[];
}

const defaultData: WizardData = {
  name: '', tagline: '', description: '', established_year: '', registration_number: '', institute_type: 'coaching',
  student_count_estimate: '1-50', branch_count: '1', features_wanted: [],
  logo_url: '', color_primary: '', color_secondary: '', color_accent: '', color_background: '', color_surface: '',
  color_text_primary: '', color_text_secondary: '', color_success: '', color_warning: '', color_error: '', selected_palette_id: '',
  email: '', email_support: '', phone: '', phone_secondary: '', whatsapp_number: '',
  address: '', address_line2: '', city: '', state: '', pincode: '', country: 'India', google_maps_embed: '',
  website: '', facebook_url: '', instagram_url: '', youtube_url: '', twitter_url: '', linkedin_url: '', telegram_url: '',
  academic_year_start: '04', academic_year_end: '03', grading_system: 'percentage', passing_marks: '35', max_marks: '100',
  working_days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], working_hours_start: '09:00', working_hours_end: '18:00', timezone: 'Asia/Kolkata',
  currency: 'INR', currency_symbol: '₹', gst_number: '', gst_percentage: '', late_fee_amount: '', late_fee_after_days: '10', receipt_prefix: 'RCP',
};

interface SetupWizardContextType {
  currentStep: number;
  setCurrentStep: (step: number) => void;
  data: WizardData;
  updateData: (partial: Partial<WizardData>) => void;
  completedSteps: number[];
  markStepComplete: (step: number) => void;
  instituteId: string | null;
  setInstituteId: (id: string) => void;
  saving: boolean;
}

const SetupWizardContext = createContext<SetupWizardContextType | undefined>(undefined);

export const SetupWizardProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [data, setData] = useState<WizardData>(defaultData);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [instituteId, setInstituteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const autoSaveTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load existing institute data
  useEffect(() => {
    const loadExisting = async () => {
      const { data: inst } = await supabase
        .from('institute_settings')
        .select('*')
        .limit(1)
        .maybeSingle();
      
      if (inst) {
        setInstituteId(inst.id);
        setCurrentStep((inst as any).setup_step_reached ? Math.max(1, (inst as any).setup_step_reached) : 1);
        // Merge existing data
        setData(prev => ({
          ...prev,
          name: inst.name || '',
          email: inst.email || '',
          phone: inst.phone || '',
          address: inst.address || '',
          city: inst.city || '',
          state: inst.state || '',
          pincode: inst.pincode || '',
          website: inst.website || '',
          gst_number: inst.gst_number || '',
          receipt_prefix: inst.receipt_prefix || 'RCP',
          logo_url: inst.logo_url || '',
          tagline: (inst as any).tagline || '',
          description: (inst as any).description || '',
          established_year: (inst as any).established_year?.toString() || '',
          registration_number: (inst as any).registration_number || '',
          institute_type: (inst as any).institute_type || 'coaching',
          student_count_estimate: (inst as any).student_count_estimate || '1-50',
          branch_count: (inst as any).branch_count?.toString() || '1',
          features_wanted: (inst as any).features_wanted || [],
          color_primary: (inst as any).color_primary || '',
          color_secondary: (inst as any).color_secondary || '',
          color_accent: (inst as any).color_accent || '',
          color_background: (inst as any).color_background || '',
          color_surface: (inst as any).color_surface || '',
          color_text_primary: (inst as any).color_text_primary || '',
          color_text_secondary: (inst as any).color_text_secondary || '',
          color_success: (inst as any).color_success || '',
          color_warning: (inst as any).color_warning || '',
          color_error: (inst as any).color_error || '',
          selected_palette_id: (inst as any).selected_palette_id || '',
          email_support: (inst as any).email_support || '',
          phone_secondary: (inst as any).phone_secondary || '',
          whatsapp_number: (inst as any).whatsapp_number || '',
          address_line2: (inst as any).address_line2 || '',
          country: (inst as any).country || 'India',
          google_maps_embed: (inst as any).google_maps_embed || '',
          facebook_url: (inst as any).facebook_url || '',
          instagram_url: (inst as any).instagram_url || '',
          youtube_url: (inst as any).youtube_url || '',
          twitter_url: (inst as any).twitter_url || '',
          linkedin_url: (inst as any).linkedin_url || '',
          telegram_url: (inst as any).telegram_url || '',
          academic_year_start: (inst as any).academic_year_start || '04',
          academic_year_end: (inst as any).academic_year_end || '03',
          grading_system: (inst as any).grading_system || 'percentage',
          passing_marks: ((inst as any).passing_marks ?? 35).toString(),
          max_marks: ((inst as any).max_marks ?? 100).toString(),
          working_days: inst.working_days || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
          working_hours_start: inst.working_hours_start?.slice(0, 5) || '09:00',
          working_hours_end: inst.working_hours_end?.slice(0, 5) || '18:00',
          timezone: (inst as any).timezone || 'Asia/Kolkata',
          currency: (inst as any).currency || 'INR',
          currency_symbol: (inst as any).currency_symbol || '₹',
          gst_percentage: (inst as any).gst_percentage?.toString() || '',
          late_fee_amount: (inst as any).late_fee_amount?.toString() || '',
          late_fee_after_days: ((inst as any).late_fee_after_days ?? 10).toString(),
        }));
      }
    };
    loadExisting();
  }, []);

  const updateData = useCallback((partial: Partial<WizardData>) => {
    setData(prev => ({ ...prev, ...partial }));
  }, []);

  const markStepComplete = useCallback((step: number) => {
    setCompletedSteps(prev => prev.includes(step) ? prev : [...prev, step]);
  }, []);

  // Removed the 30s auto-save interval here since it's now handled by the debounced full-save in SetupWizard.tsx

  return (
    <SetupWizardContext.Provider value={{
      currentStep, setCurrentStep, data, updateData,
      completedSteps, markStepComplete, instituteId, setInstituteId, saving
    }}>
      {children}
    </SetupWizardContext.Provider>
  );
};

export const useSetupWizard = () => {
  const ctx = useContext(SetupWizardContext);
  if (!ctx) throw new Error('useSetupWizard must be used within SetupWizardProvider');
  return ctx;
};
