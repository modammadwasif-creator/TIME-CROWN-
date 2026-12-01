import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import OrderSummary from '../components/OrderSummary';
import Loader from '../components/Loader';
import { Field } from '../components/ui';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useSeo } from '../hooks/useSeo';
import { placeOrder } from '../services/orders';
import { isEmail, isPhone, minLen, required, validate } from '../utils/validation';
import { friendlyError } from '../utils/errors';
import { unitPrice } from '../utils/pricing';

const EMPTY = { name: '', email: '', phone: '', address: '', city: '', postal_code: '', country: 'Pakistan', notes: '', payment_method: 'cod' };

export default function Checkout() {
  const { lines, totals, loading, clearAfterOrder } = useCart();
  const { user, profile } = useAuth();
  const { formatPrice } = useStore();
  const navigate = useNavigate();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [placed, setPlaced] = useState(false);
  useSeo({ title: 'Checkout', noindex: true });

  // Prefill from the signed-in customer's profile
  useEffect(() => {
    if (!profile && !user) return;
    setValues((v) => ({
      ...v,
      name: v.name || profile?.full_name || '',
      email: v.email || profile?.email || user?.email || '',
      phone: v.phone || profile?.phone || '',
      address: v.address || profile?.address_line || '',
      city: v.city || profile?.city || '',
      postal_code: v.postal_code || profile?.postal_code || '',
      country: profile?.country || v.country,
    }));
  }, [profile, user]);

  if (loading) return <Loader full />;
  if (!lines.length && !placed) return <Navigate to="/cart" replace />;

  const blocked = lines.some((l) => l.unavailable || l.overStock || !l.product);
  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = validate(values, {
      name: [[required, 'Full name is required'], [minLen(2), 'Name is too short']],
      email: [[required, 'Email is required'], [isEmail, 'Enter a valid email']],
      phone: [[required, 'Phone is required'], [isPhone, 'Enter a valid phone number']],
      address: [[required, 'Address is required'], [minLen(5), 'Please enter your full address']],
      city: [[required, 'City is required'], [minLen(2), 'City is too short']],
    });
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.querySelector('.has-error input, .has-error textarea')?.focus();
      return;
    }
    if (blocked) { setServerError('Some items in your bag need attention.'); return; }

    setSubmitting(true);
    setServerError('');
    try {
      // Only IDs + quantities are sent. The database prices every line, checks stock and computes totals.
      const items = lines.map((l) => ({ product_id: l.product_id, variant_id: l.variant_id || null, quantity: l.quantity }));
      const result = await placeOrder(items, values);
      setPlaced(true);
      clearAfterOrder();
      try { sessionStorage.setItem(`tc_order_${result.order_number}`, values.email.trim().toLowerCase()); } catch { /* ignore */ }
      navigate(`/order/${result.order_number}`, { replace: true, state: { email: values.email.trim().toLowerCase(), justPlaced: true } });
    } catch (err) {
      setServerError(friendlyError(err, 'We couldn’t place your order. Please try again.'));
      setSubmitting(false);
    }
  };

  return (
    <div className="page">
      <div className="container">
        <header className="page-head"><h1>Checkout</h1></header>
        {!user && (
          <p className="notice">
            Have an account? <Link to="/account" state={{ from: '/checkout' }}>Sign in</Link> for faster checkout and order history — or continue as a guest.
          </p>
        )}
        <form className="checkout-layout" onSubmit={submit} noValidate>
          <div className="checkout-form">
            <fieldset>
              <legend>Contact</legend>
              <div className="form-grid">
                <Field label="Full name *" error={errors.name}><input value={values.name} onChange={set('name')} autoComplete="name" maxLength={120} /></Field>
                <Field label="Phone *" error={errors.phone}><input type="tel" value={values.phone} onChange={set('phone')} autoComplete="tel" maxLength={30} /></Field>
                <Field label="Email *" error={errors.email} className="span-2"><input type="email" value={values.email} onChange={set('email')} autoComplete="email" maxLength={160} /></Field>
              </div>
            </fieldset>
            <fieldset>
              <legend>Delivery address</legend>
              <div className="form-grid">
                <Field label="Street address *" error={errors.address} className="span-2"><input value={values.address} onChange={set('address')} autoComplete="street-address" maxLength={300} /></Field>
                <Field label="City *" error={errors.city}><input value={values.city} onChange={set('city')} autoComplete="address-level2" maxLength={80} /></Field>
                <Field label="Postal code"><input value={values.postal_code} onChange={set('postal_code')} autoComplete="postal-code" maxLength={20} /></Field>
                <Field label="Country" className="span-2"><input value={values.country} onChange={set('country')} autoComplete="country-name" maxLength={80} /></Field>
                <Field label="Order notes (optional)" className="span-2"><textarea rows={3} value={values.notes} onChange={set('notes')} maxLength={1000} placeholder="Gift message, delivery instructions…" /></Field>
              </div>
            </fieldset>
            <fieldset>
              <legend>Payment</legend>
              <label className={`pay-option ${values.payment_method === 'cod' ? 'is-active' : ''}`}>
                <input type="radio" name="payment" value="cod" checked={values.payment_method === 'cod'} onChange={set('payment_method')} />
                <span><strong>Cash on delivery</strong><small>Pay when your order arrives.</small></span>
              </label>
              <label className={`pay-option ${values.payment_method === 'bank_transfer' ? 'is-active' : ''}`}>
                <input type="radio" name="payment" value="bank_transfer" checked={values.payment_method === 'bank_transfer'} onChange={set('payment_method')} />
                <span><strong>Bank transfer</strong><small>Our team will send bank details to confirm your order.</small></span>
              </label>
            </fieldset>
          </div>

          <OrderSummary totals={totals}>
            <ul className="summary__items">
              {lines.filter((l) => l.product).map((l) => (
                <li key={l.key}>
                  <span>{l.product.name}{l.variant ? ` (${l.variant.value})` : ''} × {l.quantity}</span>
                  <span>{formatPrice(unitPrice(l.product, l.variant) * l.quantity)}</span>
                </li>
              ))}
            </ul>
            {serverError && <p className="form-error" role="alert">{serverError}</p>}
            <button type="submit" className="btn btn--gold btn--block btn--lg" disabled={submitting || blocked}>
              {submitting ? 'Placing order…' : `Place order · ${formatPrice(totals.total)}`}
            </button>
            {blocked && <p className="summary__hint"><Link to="/cart">Return to your bag</Link> to resolve unavailable items.</p>}
            <p className="summary__fine">Final prices and stock are confirmed securely when you place your order.</p>
          </OrderSummary>
        </form>
      </div>
    </div>
  );
}