import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Loader from '../../components/Loader';
import Icon from '../../components/Icon';
import { ConfirmDialog, ErrorState, StatusBadge } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { useSeo } from '../../hooks/useSeo';
import { adminGetOrder, listCustomerOrders, updateOrderStatus } from '../../services/orders';
import { formatDate, ORDER_STATUSES } from '../../utils/format';
import { friendlyError } from '../../utils/errors';

export default function OrderDetail() {
  const { id } = useParams();
  const { formatPrice } = useStore();
  const { toast } = useToast();
  const { data: order, loading, error, reload } = useAsync(() => adminGetOrder(id), [id]);
  const { data: otherOrders } = useAsync(() => listCustomerOrders(order.user_id), [order?.user_id], { enabled: Boolean(order?.user_id) });
  const [nextStatus, setNextStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  useSeo({ title: order ? `Order ${order.order_number}` : 'Order', noindex: true });

  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const apply = async (status) => {
    setBusy(true);
    try {
      await updateOrderStatus(order.id, status);
      toast(`Order marked as ${status}`);
      setNextStatus('');
      setConfirmCancel(false);
      await reload();
    } catch (e) {
      toast(friendlyError(e), { type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const cancelled = order.status === 'cancelled';

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div>
          <Link to="/admin/orders" className="link small">← All orders</Link>
          <h1>{order.order_number} <StatusBadge status={order.status} /></h1>
          <p className="muted">Placed {formatDate(order.created_at, true)} · Last updated {formatDate(order.updated_at, true)}</p>
        </div>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => window.print()}><Icon name="external" size={14} /> Print</button>
      </header>

      <div className="editor-grid">
        <div className="editor-main">
          <section className="panel">
            <h2>Items</h2>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Product</th><th>Unit</th><th>Qty</th><th>Total</th></tr></thead>
                <tbody>
                  {order.items.map((it) => (
                    <tr key={it.id}>
                      <td>
                        <div className="table-product">
                          <span className="table-product__img">{it.image_url ? <img src={it.image_url} alt="" /> : <Icon name="image" size={14} />}</span>
                          <span>
                            {it.product_id ? <Link to={`/admin/products/${it.product_id}`}>{it.product_name}</Link> : it.product_name}
                            <small>{it.product_sku}{it.variant_label ? ` · ${it.variant_label}` : ''}</small>
                          </span>
                        </div>
                      </td>
                      <td>{formatPrice(it.unit_price)}{Number(it.original_unit_price) > Number(it.unit_price) && <small className="block muted"><s>{formatPrice(it.original_unit_price)}</s></small>}</td>
                      <td>{it.quantity}</td>
                      <td>{formatPrice(it.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="summary-dl">
              <div><dt>Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
              <div><dt>Discount</dt><dd>−{formatPrice(order.discount_total)}</dd></div>
              <div><dt>Delivery</dt><dd>{formatPrice(order.delivery_charge)}</dd></div>
              <div className="summary__total"><dt>Total</dt><dd>{formatPrice(order.total)}</dd></div>
            </dl>
          </section>

          <section className="panel">
            <h2>Order history</h2>
            <ol className="timeline">
              {order.history.map((h) => (
                <li key={h.id}><StatusBadge status={h.status} /><time>{formatDate(h.created_at, true)}</time></li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="editor-side">
          <section className="panel">
            <h2>Update status</h2>
            {cancelled ? (
              <p className="muted">This order is cancelled. Stock has been returned to inventory.</p>
            ) : (
              <>
                <select value={nextStatus || order.status} onChange={(e) => setNextStatus(e.target.value)} aria-label="New status">
                  {ORDER_STATUSES.filter((s) => s !== 'cancelled').map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <button type="button" className="btn btn--gold btn--block mt-sm" disabled={busy || !nextStatus || nextStatus === order.status} onClick={() => apply(nextStatus)}>
                  {busy ? 'Updating…' : 'Update status'}
                </button>
                <button type="button" className="btn btn--danger-outline btn--block mt-sm" disabled={busy} onClick={() => setConfirmCancel(true)}>Cancel order</button>
              </>
            )}
          </section>

          <section className="panel">
            <h2>Customer</h2>
            <p><strong>{order.customer_name}</strong></p>
            <p><a href={`mailto:${order.customer_email}`}>{order.customer_email}</a><br /><a href={`tel:${order.customer_phone}`}>{order.customer_phone}</a></p>
            <p className="muted small">{order.user_id ? 'Registered customer' : 'Guest checkout'}</p>
            {otherOrders?.length > 1 && (
              <>
                <h3 className="small">Other orders ({otherOrders.length - 1})</h3>
                <ul className="mini-list">
                  {otherOrders.filter((o) => o.id !== order.id).slice(0, 5).map((o) => (
                    <li key={o.id}><Link to={`/admin/orders/${o.id}`}>{o.order_number}</Link><span>{formatPrice(o.total)}</span></li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="panel">
            <h2>Delivery</h2>
            <p>{order.shipping_address}<br />{order.city}{order.postal_code ? ` ${order.postal_code}` : ''}<br />{order.country}</p>
            <h2>Payment</h2>
            <p>{order.payment_method === 'cod' ? 'Cash on delivery' : 'Bank transfer'}</p>
            {order.notes && <><h2>Customer notes</h2><p className="pre">{order.notes}</p></>}
          </section>
        </aside>
      </div>

      <ConfirmDialog open={confirmCancel} busy={busy} title="Cancel this order?" confirmLabel="Cancel order"
        message="Items will be returned to stock. A cancelled order cannot be reopened."
        onConfirm={() => apply('cancelled')} onCancel={() => setConfirmCancel(false)} />
    </div>
  );
}