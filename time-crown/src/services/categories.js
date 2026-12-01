import { supabase } from '../lib/supabase';

export async function fetchCategoryTree() {
  const { data, error } = await supabase
    .from('categories')
    .select('*, subcategories(*)')
    .order('sort_order')
    .order('sort_order', { referencedTable: 'subcategories' });
  if (error) throw error;
  return data;
}

export async function saveCategory(category) {
  const { id, subcategories, created_at, updated_at, ...fields } = category;
  const query = id
    ? supabase.from('categories').update(fields).eq('id', id)
    : supabase.from('categories').insert(fields);
  const { data, error } = await query.select().single();
  if (error) throw error;
  return data;
}

export async function deleteCategory(id) {
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) throw error;
}

export async function saveSubcategory(sub) {
  const { id, created_at, updated_at, ...fields } = sub;
  const query = id
    ? supabase.from('subcategories').update(fields).eq('id', id)
    : supabase.from('subcategories').insert(fields);
  const { data, error } = await query.select().single();
  if (error) throw error;
  return data;
}

export async function deleteSubcategory(id) {
  const { error } = await supabase.from('subcategories').delete().eq('id', id);
  if (error) throw error;
}

/** rows: [{ id, sort_order }] */
export async function reorder(table, rows) {
  const results = await Promise.all(
    rows.map((r) => supabase.from(table).update({ sort_order: r.sort_order }).eq('id', r.id)),
  );
  const failed = results.find((r) => r.error);
  if (failed) throw failed.error;
}