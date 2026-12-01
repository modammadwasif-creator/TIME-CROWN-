import { supabase } from '../lib/supabase';

export async function listApprovedReviews({ productId, limit = 12 } = {}) {
  let q = supabase.from('reviews')
    .select('id, name, rating, comment, created_at, product:products ( name, slug )')
    .eq('status', 'approved').order('created_at', { ascending: false }).limit(limit);
  if (productId) q = q.eq('product_id', productId);
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

export async function submitReview({ name, rating, comment, product_id }) {
  const { error } = await supabase.from('reviews').insert({
    name: name.trim(), rating: Number(rating), comment: comment.trim(), product_id: product_id || null,
  });
  if (error) throw error;
}

export async function adminListReviews({ status } = {}) {
  let q = supabase.from('reviews').select('*, product:products ( name, slug )').order('created_at', { ascending: false });
  if (status) q = q.eq('status', status);
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

export async function setReviewStatus(id, status) {
  const { error } = await supabase.from('reviews').update({ status }).eq('id', id);
  if (error) throw error;
}

export async function deleteReview(id) {
  const { error } = await supabase.from('reviews').delete().eq('id', id);
  if (error) throw error;
}