import { supabase, BUCKETS } from '../lib/supabase';
import { uploadFile, removeFiles } from './storage';

export const PRODUCT_SELECT = `
  id, name, slug, title, description, category_id, subcategory_id,
  original_price, sale_price, discount_percent, effective_price, sku, stock_quantity,
  is_featured, is_trending, status, sold_count, created_at, updated_at,
  category:categories ( id, name, slug ),
  subcategory:subcategories ( id, name, slug ),
  images:product_images ( id, url, storage_path, alt_text, sort_order ),
  variants:product_variants ( id, name, value, sku, price_adjustment, stock_quantity, is_active, sort_order )
`;

const CARD_SELECT = `
  id, name, slug, original_price, sale_price, discount_percent, effective_price, stock_quantity,
  is_featured, is_trending, status, sold_count, created_at,
  category:categories ( name, slug ),
  images:product_images ( url, alt_text, sort_order ),
  variants:product_variants ( id, is_active )
`;

export const SORTS = {
  newest: { label: 'Newest', column: 'created_at', ascending: false },
  price_asc: { label: 'Price: Low to High', column: 'effective_price', ascending: true },
  price_desc: { label: 'Price: High to Low', column: 'effective_price', ascending: false },
  best_selling: { label: 'Best Selling', column: 'sold_count', ascending: false },
  discount: { label: 'Biggest Discount', column: 'discount_percent', ascending: false },
  name: { label: 'Name A–Z', column: 'name', ascending: true },
};

function sortImages(p) {
  if (p?.images) p.images.sort((a, b) => a.sort_order - b.sort_order);
  if (p?.variants) p.variants.sort((a, b) => a.sort_order - b.sort_order);
  return p;
}

function escapeLike(s) {
  return s.replace(/[%_\\,()]/g, ' ').trim();
}

/** Public product listing with filters, sorting and pagination. */
export async function listProducts({
  categoryId, subcategoryId, categoryIds, search, minPrice, maxPrice,
  inStock, onSale, featured, trending, sort = 'newest', page = 1, pageSize = 12,
} = {}) {
  let q = supabase.from('products').select(CARD_SELECT, { count: 'exact' }).eq('status', 'published');
  if (categoryId) q = q.eq('category_id', categoryId);
  if (categoryIds?.length) q = q.in('category_id', categoryIds);
  if (subcategoryId) q = q.eq('subcategory_id', subcategoryId);
  if (search) {
    const s = escapeLike(search);
    if (s) q = q.or(`name.ilike.%${s}%,title.ilike.%${s}%,sku.ilike.%${s}%`);
  }
  if (minPrice !== undefined && minPrice !== '') q = q.gte('effective_price', Number(minPrice));
  if (maxPrice !== undefined && maxPrice !== '') q = q.lte('effective_price', Number(maxPrice));
  if (inStock) q = q.gt('stock_quantity', 0);
  if (onSale) q = q.gt('discount_percent', 0);
  if (featured) q = q.eq('is_featured', true);
  if (trending) q = q.eq('is_trending', true);
  if (sort === 'best_selling') q = q.gt('sold_count', 0);
  const s = SORTS[sort] || SORTS.newest;
  q = q.order(s.column, { ascending: s.ascending }).order('created_at', { ascending: false });
  const from = (page - 1) * pageSize;
  q = q.range(from, from + pageSize - 1);
  const { data, error, count } = await q;
  if (error) throw error;
  return { items: data.map(sortImages), count: count ?? 0 };
}

export async function getProductBySlug(slug) {
  const { data, error } = await supabase.from('products').select(PRODUCT_SELECT).eq('slug', slug).maybeSingle();
  if (error) throw error;
  return sortImages(data);
}

export async function getProductsByIds(ids) {
  if (!ids.length) return [];
  const { data, error } = await supabase.from('products').select(PRODUCT_SELECT).in('id', ids);
  if (error) throw error;
  return data.map(sortImages);
}

export async function getRelatedProducts(product, limit = 4) {
  let q = supabase.from('products').select(CARD_SELECT).eq('status', 'published').neq('id', product.id).limit(limit);
  q = product.subcategory_id ? q.eq('subcategory_id', product.subcategory_id) : q.eq('category_id', product.category_id);
  let { data, error } = await q.order('sold_count', { ascending: false });
  if (error) throw error;
  if (data.length < limit && product.subcategory_id) {
    const more = await supabase.from('products').select(CARD_SELECT).eq('status', 'published')
      .eq('category_id', product.category_id).neq('id', product.id)
      .not('id', 'in', `(${data.map((d) => d.id).join(',') || '00000000-0000-0000-0000-000000000000'})`)
      .limit(limit - data.length);
    if (!more.error) data = data.concat(more.data);
  }
  return data.map(sortImages);
}

export async function searchSuggestions(term) {
  const s = escapeLike(term);
  if (s.length < 2) return [];
  const { data, error } = await supabase.from('products')
    .select('id, name, slug, effective_price, images:product_images ( url, sort_order )')
    .eq('status', 'published').or(`name.ilike.%${s}%,sku.ilike.%${s}%`).limit(6);
  if (error) throw error;
  return data.map(sortImages);
}

/* ------------------------------- ADMIN ------------------------------- */

export async function adminListProducts({ search, status, categoryId, lowStock, page = 1, pageSize = 20 } = {}) {
  let q = supabase.from('products').select(PRODUCT_SELECT, { count: 'exact' });
  if (lowStock) q = q.lte('stock_quantity', 3);
  if (search) {
    const s = escapeLike(search);
    if (s) q = q.or(`name.ilike.%${s}%,sku.ilike.%${s}%`);
  }
  if (status) q = q.eq('status', status);
  if (categoryId) q = q.eq('category_id', categoryId);
  const from = (page - 1) * pageSize;
  const { data, error, count } = await q.order('created_at', { ascending: false }).range(from, from + pageSize - 1);
  if (error) throw error;
  return { items: data.map(sortImages), count: count ?? 0 };
}

export async function adminGetProduct(id) {
  const { data, error } = await supabase.from('products').select(PRODUCT_SELECT).eq('id', id).single();
  if (error) throw error;
  return sortImages(data);
}

export async function saveProduct(fields, id) {
  const query = id
    ? supabase.from('products').update(fields).eq('id', id)
    : supabase.from('products').insert(fields);
  const { data, error } = await query.select('id, slug').single();
  if (error) throw error;
  return data;
}

export async function updateProductFlags(id, flags) {
  const { error } = await supabase.from('products').update(flags).eq('id', id);
  if (error) throw error;
}

export async function deleteProduct(product) {
  const paths = (product.images || []).map((i) => i.storage_path);
  const { error } = await supabase.from('products').delete().eq('id', product.id);
  if (error) throw error;
  try { await removeFiles(BUCKETS.products, paths); } catch { /* files are orphaned but harmless */ }
}

/** Replace a product's variants with the given list (insert / update / delete). */
export async function syncVariants(productId, variants, existing = []) {
  const keepIds = variants.filter((v) => v.id).map((v) => v.id);
  const toDelete = existing.filter((v) => !keepIds.includes(v.id)).map((v) => v.id);
  if (toDelete.length) {
    const { error } = await supabase.from('product_variants').delete().in('id', toDelete);
    if (error) throw error;
  }
  for (const [i, v] of variants.entries()) {
    const row = {
      product_id: productId,
      name: v.name.trim(),
      value: v.value.trim(),
      sku: v.sku?.trim() || null,
      price_adjustment: Number(v.price_adjustment) || 0,
      stock_quantity: Math.max(parseInt(v.stock_quantity, 10) || 0, 0),
      is_active: v.is_active !== false,
      sort_order: i,
    };
    const { error } = v.id
      ? await supabase.from('product_variants').update(row).eq('id', v.id)
      : await supabase.from('product_variants').insert(row);
    if (error) throw error;
  }
}

export async function uploadProductImages(productId, files, startOrder = 0, altText = '') {
  const rows = [];
  for (const [i, file] of files.entries()) {
    const { path, url } = await uploadFile(BUCKETS.products, file, productId);
    rows.push({ product_id: productId, url, storage_path: path, alt_text: altText || null, sort_order: startOrder + i });
  }
  if (rows.length) {
    const { error } = await supabase.from('product_images').insert(rows);
    if (error) {
      await removeFiles(BUCKETS.products, rows.map((r) => r.storage_path)).catch(() => {});
      throw error;
    }
  }
}

export async function deleteProductImage(image) {
  const { error } = await supabase.from('product_images').delete().eq('id', image.id);
  if (error) throw error;
  if (image.storage_path) await removeFiles(BUCKETS.products, [image.storage_path]).catch(() => {});
}

export async function updateImageOrder(images) {
  const results = await Promise.all(
    images.map((img, i) => supabase.from('product_images').update({ sort_order: i, alt_text: img.alt_text || null }).eq('id', img.id)),
  );
  const failed = results.find((r) => r.error);
  if (failed) throw failed.error;
}