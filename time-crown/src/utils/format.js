const formatters = new Map();

export function formatPrice(amount, currency = 'PKR', locale = 'en-PK') {
  const key = `${currency}|${locale}`;
  if (!formatters.has(key)) {
    try {
      formatters.set(key, new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }));
    } catch {
      formatters.set(key, new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }));
    }
  }
  return formatters.get(key).format(Number(amount) || 0);
}

export function formatDate(value, withTime = false) {
  if (!value) return '';
  const d = new Date(value);
  return d.toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function formatNumber(n) {
  return new Intl.NumberFormat('en-US').format(Number(n) || 0);
}

export const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];

export function titleCase(s = '') {
  return s.charAt(0).toUpperCase() + s.slice(1);
}