import { supabase } from '../lib/supabase';

/** items: [{ product_id, variant_id, quantity }] — prices are computed server-side. */
export async function placeOrder(items, customer) {
  const { data, error } = await supabase.rpc('place_order', { p_items: items, p_customer: customer });
  if (error) throw error;
  return data;
}

export async function getOrderSummary(orderNumber, email) {
  const { data, error } = await supabase.rpc('get_order_summary', { p_order_number: orderNumber, p_email: email });
  if (error) throw error;
  return data;
}

export async function listMyOrders() {
  const { data, error } = await supabase
    .from('orders')
    .select('*, items:order_items(*)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

/* ------------------------------- ADMIN ------------------------------- */

export async function adminListOrders({ search, status, from, to, page = 1, pageSize = 20 } = {}) {
  let q = supabase.from('orders').select('*, items:order_items(count)', { count: 'exact' });
  if (status) q = q.eq('status', status);
  if (from) q = q.gte('created_at', new Date(from).toISOString());
  if (to) {
    const end = new Date(to);
    end.setDate(end.getDate() + 1);
    q = q.lt('created_at', end.toISOString());
  }
  if (search) {
    const s = search.replace(/[%_\\,()]/g, ' ').trim();
    if (s) q = q.or(`order_number.ilike.%${s}%,customer_name.ilike.%${s}%,customer_email.ilike.%${s}%,customer_phone.ilike.%${s}%`);
  }
  const start = (page - 1) * pageSize;
  const { data, error, count } = await q.order('created_at', { ascending: false }).range(start, start + pageSize - 1);
  if (error) throw error;
  return { items: data, count: count ?? 0 };
}

export async function adminGetOrder(id) {
  const { data, error } = await supabase
    .from('orders')
    .select('*, items:order_items(*), history:order_status_history(*)')
    .eq('id', id)
    .single();
  if (error) throw error;
  data.history.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  return data;
}

export async function updateOrderStatus(id, status) {
  const { error } = await supabase.from('orders').update({ status }).eq('id', id);
  if (error) throw error;
}

export async function listCustomerOrders(userId) {
  const { data, error } = await supabase.from('orders')
    .select('id, order_number, total, status, created_at').eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}