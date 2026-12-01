/** Display-side price helpers. Final totals are always recalculated by the database in place_order(). */

export function unitPrice(product, variant) {
  if (!product) return 0;
  const base = Number(product.sale_price ?? product.original_price);
  return Math.max(base + Number(variant?.price_adjustment || 0), 0);
}

export function originalUnitPrice(product, variant) {
  if (!product) return 0;
  return Math.max(Number(product.original_price) + Number(variant?.price_adjustment || 0), 0);
}

export function discountPercent(original, sale) {
  const o = Number(original);
  const s = Number(sale);
  if (!o || !s || s >= o) return 0;
  return Math.round(((o - s) / o) * 100);
}

export function availableStock(product, variant) {
  if (!product) return 0;
  return variant ? Number(variant.stock_quantity) : Number(product.stock_quantity);
}

export function activeVariants(product) {
  return (product?.variants || []).filter((v) => v.is_active).sort((a, b) => a.sort_order - b.sort_order);
}

export function calculateTotals(lines, settings) {
  let subtotal = 0;
  let discount = 0;
  for (const line of lines) {
    if (!line.product || line.unavailable) continue;
    const orig = originalUnitPrice(line.product, line.variant);
    const unit = unitPrice(line.product, line.variant);
    subtotal += orig * line.quantity;
    discount += (orig - unit) * line.quantity;
  }
  const afterDiscount = subtotal - discount;
  const fee = Number(settings?.delivery_charge || 0);
  const threshold = Number(settings?.free_delivery_threshold || 0);
  const delivery = afterDiscount === 0 ? 0 : threshold > 0 && afterDiscount >= threshold ? 0 : fee;
  return {
    subtotal,
    discount,
    delivery,
    total: afterDiscount + delivery,
    threshold,
    remainingForFree: threshold > 0 ? Math.max(threshold - afterDiscount, 0) : 0,
  };
}