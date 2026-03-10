import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface InstituteSettings {
  id: string;
  setup_completed: boolean;
  setup_step_reached: number;
  color_primary: string | null;
  color_secondary: string | null;
  color_accent: string | null;
  color_background: string | null;
  color_surface: string | null;
  color_text_primary: string | null;
  color_text_secondary: string | null;
  color_success: string | null;
  color_warning: string | null;
  color_error: string | null;
}

export function useSetupCheck() {
  const { user, role } = useAuth();
  const [setupCompleted, setSetupCompleted] = useState<boolean | null>(null);
  const [instituteId, setInstituteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || role !== 'admin') {
      setLoading(false);
      setSetupCompleted(true); // Non-admin users don't need setup
      return;
    }

    const check = async () => {
      const { data, error } = await supabase
        .from('institute_settings')
        .select('id, setup_completed, setup_step_reached, color_primary, color_secondary, color_accent, color_background, color_surface, color_text_primary, color_text_secondary, color_success, color_warning, color_error')
        .limit(1)
        .maybeSingle();

      if (error) {
        console.error('Setup check error:', error);
        setSetupCompleted(true); // Don't block on error
      } else if (!data) {
        setSetupCompleted(false); // No settings row = needs setup
      } else {
        setInstituteId(data.id);
        setSetupCompleted(data.setup_completed ?? false);
        // Apply theme colors if they exist
        applyThemeColors(data);
      }
      setLoading(false);
    };
    check();
  }, [user, role]);

  return { setupCompleted, instituteId, loading };
}

function applyThemeColors(settings: Partial<InstituteSettings>) {
  const root = document.documentElement;
  const colorMap: Record<string, string | null | undefined> = {
    '--institute-primary': settings.color_primary,
    '--institute-secondary': settings.color_secondary,
    '--institute-accent': settings.color_accent,
    '--institute-background': settings.color_background,
    '--institute-surface': settings.color_surface,
    '--institute-text-primary': settings.color_text_primary,
    '--institute-text-secondary': settings.color_text_secondary,
    '--institute-success': settings.color_success,
    '--institute-warning': settings.color_warning,
    '--institute-error': settings.color_error,
  };

  Object.entries(colorMap).forEach(([prop, value]) => {
    if (value) {
      root.style.setProperty(prop, value);
    }
  });
}
