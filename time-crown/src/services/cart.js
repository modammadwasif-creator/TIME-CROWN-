import { supabase } from '../lib/supabase';

export async function fetchCart() {
  const { data, error } = await supabase.from('cart_items').select('product_id, variant_id, quantity').order('created_at');
  if (error) throw error;
  return data;
}

export async function upsertCartItem(userId, { product_id, variant_id, quantity }) {
  const { data: existing, error: e1 } = await supabase.from('cart_items').select('id')
    .eq('product_id', product_id)
    .filter('variant_id', variant_id ? 'eq' : 'is', variant_id || null)
    .maybeSingle();
  if (e1) throw e1;
  const { error } = existing
    ? await supabase.from('cart_items').update({ quantity }).eq('id', existing.id)
    : await supabase.from('cart_items').insert({ user_id: userId, product_id, variant_id: variant_id || null, quantity });
  if (error) throw error;
}

export async function removeCartItem({ product_id, variant_id }) {
  const { error } = await supabase.from('cart_items').delete()
    .eq('product_id', product_id).filter('variant_id', variant_id ? 'eq' : 'is', variant_id || null);
  if (error) throw error;
}

export async function clearCart() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { error } = await supabase.from('cart_items').delete().eq('user_id', user.id);
  if (error) throw error;
}