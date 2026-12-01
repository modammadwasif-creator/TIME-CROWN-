import { useStore } from '../context/StoreContext';

export default function OrderSummary({ totals, children, title = 'Order Summary' }) {
  const { formatPrice } = useStore();
  return (
    <aside className="summary">
      <h2>{title}</h2>
      <dl>
        <div><dt>Subtotal</dt><dd>{formatPrice(totals.subtotal)}</dd></div>
        {totals.discount > 0 && <div className="summary__save"><dt>Discount</dt><dd>−{formatPrice(totals.discount)}</dd></div>}
        <div><dt>Delivery</dt><dd>{totals.delivery === 0 ? 'Complimentary' : formatPrice(totals.delivery)}</dd></div>
        <div className="summary__total"><dt>Total</dt><dd>{formatPrice(totals.total)}</dd></div>
      </dl>
      {totals.remainingForFree > 0 && totals.subtotal > 0 && (
        <p className="summary__hint">Add {formatPrice(totals.remainingForFree)} more for complimentary delivery.</p>
      )}
      {children}
    </aside>
  );
}