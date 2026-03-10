import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface InstituteSettings {
  id: string;
  name: string;
  tagline: string | null;
  description: string | null;
  established_year: number | null;
  institute_type: string | null;
  logo_url: string | null;
  favicon_url: string | null;
  email: string | null;
  email_support: string | null;
  phone: string | null;
  phone_secondary: string | null;
  whatsapp_number: string | null;
  address: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  country: string | null;
  google_maps_embed: string | null;
  website: string | null;
  facebook_url: string | null;
  instagram_url: string | null;
  youtube_url: string | null;
  twitter_url: string | null;
  linkedin_url: string | null;
  telegram_url: string | null;
  working_hours_start: string | null;
  working_hours_end: string | null;
  working_days: string[] | null;
  color_primary: string | null;
  color_secondary: string | null;
  color_accent: string | null;
  setup_completed: boolean | null;
  about_stats: any[] | null;
  about_vision: string | null;
  about_mission: string | null;
  about_story: string | null;
  page_content: Record<string, any> | null;
  gst_number: string | null;
  gst_percentage: number | null;
  pan_number: string | null;
  receipt_prefix: string | null;
}

let cachedSettings: InstituteSettings | null = null;
let fetchPromise: Promise<InstituteSettings | null> | null = null;

function fetchSettings(): Promise<InstituteSettings | null> {
  if (cachedSettings) return Promise.resolve(cachedSettings);
  if (fetchPromise) return fetchPromise;

  fetchPromise = (async () => {
    const { data } = await supabase
      .from('institute_settings')
      .select('*')
      .limit(1)
      .maybeSingle();
    cachedSettings = data as InstituteSettings | null;
    fetchPromise = null;
    return cachedSettings;
  })();

  return fetchPromise;
}

export function useInstituteSettings() {
  const [settings, setSettings] = useState<InstituteSettings | null>(cachedSettings);
  const [loading, setLoading] = useState(!cachedSettings);

  useEffect(() => {
    fetchSettings().then((s) => {
      setSettings(s);
      setLoading(false);
    });
  }, []);

  return { settings, loading };
}

// Allow cache invalidation after setup wizard completes
export function invalidateInstituteSettingsCache() {
  cachedSettings = null;
  fetchPromise = null;
}
