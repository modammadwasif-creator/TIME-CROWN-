import { supabase } from '../lib/supabase';

export const DEFAULT_SETTINGS = {
  store_name: 'TIME CROWN',
  tagline: 'Where every second wears a crown.',
  currency: 'PKR',
  locale: 'en-PK',
  delivery_charge: 0,
  free_delivery_threshold: 0,
  hero_video_url: '',
  hero_poster_url: '',
  hero_audio_url: '',
  contact_email: '',
  contact_phone: '',
  contact_address: '',
  social_instagram: '',
  social_facebook: '',
  social_tiktok: '',
  social_whatsapp: '',
};

export async function fetchSettings() {
  const { data, error } = await supabase.from('site_settings').select('key, value');
  if (error) throw error;
  const map = { ...DEFAULT_SETTINGS };
  for (const row of data) map[row.key] = row.value;
  return map;
}

export async function saveSettings(values) {
  const rows = Object.entries(values).map(([key, value]) => ({ key, value }));
  const { error } = await supabase.from('site_settings').upsert(rows, { onConflict: 'key' });
  if (error) throw error;
}