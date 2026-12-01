import { supabase } from '../lib/supabase';

export async function fetchWishlist() {
  const { data, error } = await supabase.from('wishlist_items').select('product_id').order('created_at', { ascending: false });
  if (error) throw error;
  return data.map((r) => r.product_id);
}

export async function addToWishlist(userId, productId) {
  const { error } = await supabase.from('wishlist_items').upsert(
    { user_id: userId, product_id: productId },
    { onConflict: 'user_id,product_id', ignoreDuplicates: true },
  );
  if (error) throw error;
}

export async function removeFromWishlist(productId) {
  const { error } = await supabase.from('wishlist_items').delete().eq('product_id', productId);
  if (error) throw error;
}