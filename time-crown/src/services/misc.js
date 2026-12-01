import { supabase, BUCKETS } from '../lib/supabase';
import { uploadFile, removeFiles } from './storage';

/* Newsletter */
export async function subscribeNewsletter(email) {
  const { error } = await supabase.from('newsletter_subscribers').insert({ email: email.trim().toLowerCase() });
  if (error && error.code === '23505') return { already: true };
  if (error) throw error;
  return { already: false };
}

export async function adminListSubscribers() {
  const { data, error } = await supabase.from('newsletter_subscribers').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function deleteSubscriber(id) {
  const { error } = await supabase.from('newsletter_subscribers').delete().eq('id', id);
  if (error) throw error;
}

/* Banners / special offers */
export async function listActiveBanners(placement = 'offer') {
  const { data, error } = await supabase.from('banners').select('*')
    .eq('placement', placement).eq('is_active', true).order('sort_order');
  if (error) throw error;
  return data;
}

export async function adminListBanners() {
  const { data, error } = await supabase.from('banners').select('*').order('placement').order('sort_order');
  if (error) throw error;
  return data;
}

export async function saveBanner(banner, imageFile) {
  const { id, created_at, updated_at, ...fields } = banner;
  let oldPath = null;
  if (imageFile) {
    const { path, url } = await uploadFile(BUCKETS.media, imageFile, 'banners');
    oldPath = fields.storage_path;
    fields.storage_path = path;
    fields.image_url = url;
  }
  fields.starts_at = fields.starts_at || null;
  fields.ends_at = fields.ends_at || null;
  const { error } = id
    ? await supabase.from('banners').update(fields).eq('id', id)
    : await supabase.from('banners').insert(fields);
  if (error) throw error;
  if (oldPath) await removeFiles(BUCKETS.media, [oldPath]).catch(() => {});
}

export async function deleteBanner(banner) {
  const { error } = await supabase.from('banners').delete().eq('id', banner.id);
  if (error) throw error;
  if (banner.storage_path) await removeFiles(BUCKETS.media, [banner.storage_path]).catch(() => {});
}

/* Admin */
export async function fetchDashboardStats() {
  const { data, error } = await supabase.rpc('admin_dashboard_stats');
  if (error) throw error;
  return data;
}

export async function adminListCustomers({ search, page = 1, pageSize = 25 } = {}) {
  let q = supabase.from('profiles').select('*', { count: 'exact' });
  if (search) {
    const s = search.replace(/[%_\\,()]/g, ' ').trim();
    if (s) q = q.or(`full_name.ilike.%${s}%,email.ilike.%${s}%,phone.ilike.%${s}%`);
  }
  const start = (page - 1) * pageSize;
  const { data, error, count } = await q.order('created_at', { ascending: false }).range(start, start + pageSize - 1);
  if (error) throw error;
  return { items: data, count: count ?? 0 };
}

export async function updateMyProfile(userId, fields) {
  const { error } = await supabase.from('profiles').update(fields).eq('id', userId);
  if (error) throw error;
}