import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import Loader from '../components/Loader';
import Icon from '../components/Icon';
import { Field, StatusBadge } from '../components/ui';
import { useStore } from '../context/StoreContext';
import { useSeo } from '../hooks/useSeo';
import { getOrderSummary } from '../services/orders';
import { formatDate } from '../utils/format';
import { isEmail } from '../utils/validation';
import { friendlyError } from '../utils/errors';

const STEPS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

/**
 * Order confirmation + guest order tracking.
 * Lookup requires BOTH the order number and the email used at checkout (enforced by get_order_summary()).
 */
export default function OrderConfirmation() {
  const { orderNumber: paramNumber } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { formatPrice } = useStore();
  useSeo({ title: paramNumber ? `Order ${paramNumber}` : 'Track your order', noindex: true });

  const storedEmail = (() => {
    if (location.state?.email) return location.state.email;
    try { return paramNumber ? sessionStorage.getItem(`tc_order_${paramNumber}`) || '' : ''; } catch { return ''; }
  })();

  const [form, setForm] = useState({ number: paramNumber || '', email: storedEmail });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(Boolean(paramNumber && storedEmail));
  const [error, setError] = useState('');

  const lookup = async (number, email) => {
    setLoading(true);
    setError('');
    try {
      const data = await getOrderSummary(number.trim(), email.trim());
      if (!data) setError('We couldn’t find an order with those details.');
      setResult(data);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (paramNumber && storedEmail) lookup(paramNumber, storedEmail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramNumber]);

  const submit = (e) => {
    e.preventDefault();
    if (!form.number.trim()) { setError('Please enter your order number.'); return; }
    if (!isEmail(form.email)) { setError('Please enter the email used at checkout.'); return; }
    if (form.number.trim().toUpperCase() !== paramNumber) {
      try { sessionStorage.setItem(`tc_order_${form.number.trim().toUpperCase()}`, form.email.trim().toLowerCase()); } catch { /* ignore */ }
    }
    lookup(form.number, form.email);
  };

  if (loading) return <Loader full />;

  if (!result) {
    return (
      <div className="page">
        <div className="container narrow">
          <header className="page-head center"><h1>Track your order</h1><p>Enter your order number and the email you used at checkout.</p></header>
          <form className="card-form" onSubmit={submit} noValidate>
            <Field label="Order number"><input value={form.number} onChange={(e) => setForm((f) => ({ ...f, number: e.target.value }))} placeholder="TC-261130-AB12CD" maxLength={40} /></Field>
            <Field label="Email"><input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} autoComplete="email" maxLength={160} /></Field>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="btn btn--gold btn--block">Find my order</button>
          </form>
        </div>
      </div>
    );
  }

  const { order, items } = result;
  const stepIndex = STEPS.indexOf(order.status);
  const justPlaced = location.state?.justPlaced;

  return (
    <div className="page">
      <div className="container narrow">
        <header className="page-head center confirm-head">
          {justPlaced && <span className="confirm-head__icon"><Icon name="check" size={30} /></span>}
          <h1>{justPlaced ? 'Thank you for your order' : `Order ${order.order_number}`}</h1>
          <p>
            {justPlaced ? <>Your order <strong>{order.order_number}</strong> has been received. Our team will contact you on your phone number to confirm delivery. Keep your order number and <strong>{order.customer_email}</strong> to track it anytime.</> : <>Placed on {formatDate(order.created_at, true)}</>}
          </p>
        </header>

        {order.status === 'cancelled' ? (
          <p className="notice notice--danger center">This order has been cancelled.</p>
        ) : (
          <ol className="order-steps">
            {STEPS.map((s, i) => (
              <li key={s} className={i <= stepIndex ? 'is-done' : ''}><span />{s}</li>
            ))}
          </ol>
        )}

        <div className="confirm-grid">
          <section className="card">
            <h2>Items</h2>
            <ul className="confirm-items">
              {items.map((it) => (
                <li key={it.id}>
                  <span className="confirm-items__img">{it.image_url ? <img src={it.image_url} alt="" loading="lazy" /> : <Icon name="image" />}</span>
                  <span className="confirm-items__name">{it.product_name}{it.variant_label && <small>{it.variant_label}</small>}<small>Qty {it.quantity}</small></span>
                  <span>{formatPrice(it.line_total)}</span>
                </li>
              ))}
            </ul>
            <dl className="summary-dl">
              <div><dt>Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
              {Number(order.discount_total) > 0 && <div><dt>Discount</dt><dd>−{formatPrice(order.discount_total)}</dd></div>}
              <div><dt>Delivery</dt><dd>{Number(order.delivery_charge) === 0 ? 'Complimentary' : formatPrice(order.delivery_charge)}</dd></div>
              <div className="summary__total"><dt>Total</dt><dd>{formatPrice(order.total)}</dd></div>
            </dl>
          </section>
          <section className="card">
            <h2>Delivery</h2>
            <p><strong>{order.customer_name}</strong><br />{order.shipping_address}<br />{order.city}{order.postal_code ? ` ${order.postal_code}` : ''}, {order.country}<br />{order.customer_phone}</p>
            <h2>Payment</h2>
            <p>{order.payment_method === 'cod' ? 'Cash on delivery' : 'Bank transfer — our team will contact you with details.'}</p>
            <h2>Status</h2>
            <p><StatusBadge status={order.status} /></p>
          </section>
        </div>

        <div className="center mt-lg actions-row">
          <Link to="/shop" className="btn btn--gold">Continue shopping</Link>
          <button type="button" className="btn btn--ghost" onClick={() => { setResult(null); navigate('/track-order'); }}>Track another order</button>
        </div>
      </div>
    </div>
  );
}