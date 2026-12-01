/** Turn Supabase / Postgres errors into short, human messages. */
export function friendlyError(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  const msg = error.message || String(error);
  const code = error.code;
  if (code === '23505') {
    if (/slug/i.test(msg)) return 'That URL slug is already used. Please choose another.';
    if (/sku/i.test(msg)) return 'That SKU is already used by another product.';
    if (/email/i.test(msg)) return 'This email is already registered.';
    return 'This item already exists.';
  }
  if (code === '23503') return 'This item is still in use (e.g. products are assigned to it) and cannot be removed.';
  if (code === '42501' || /row-level security/i.test(msg)) return 'You are not authorized to perform this action.';
  if (code === '23514') return 'Some values are invalid. Please check the form.';
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Network error — please check your connection.';
  if (/Invalid login credentials/i.test(msg)) return 'Incorrect email or password.';
  if (/Email not confirmed/i.test(msg)) return 'Please confirm your email address first (check your inbox).';
  return msg.length < 160 ? msg : fallback;
}