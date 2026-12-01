import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Loader from '../../components/Loader';
import { EmptyState, ErrorState, Pagination, StatusBadge } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { useSeo } from '../../hooks/useSeo';
import { adminListOrders } from '../../services/orders';
import { formatDate, ORDER_STATUSES } from '../../utils/format';

const PAGE_SIZE = 20;

export default function Orders() {
  const { formatPrice } = useStore();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') || '');
  const debounced = useDebounce(search, 350);
  const status = params.get('status') || '';
  const from = params.get('from') || '';
  const to = params.get('to') || '';
  const page = Math.max(parseInt(params.get('page'), 10) || 1, 1);
  useSeo({ title: 'Orders', noindex: true });

  const { data, loading, error, reload } = useAsync(
    () => adminListOrders({ search: debounced, status, from, to, page, pageSize: PAGE_SIZE }),
    [debounced, status, from, to, page],
  );

  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    if (k !== 'page') next.delete('page');
    setParams(next);
  };

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div><h1>Orders</h1><p className="muted">{data ? `${data.count} order${data.count !== 1 ? 's' : ''}` : ' '}</p></div>
      </header>

      <div className="chip-row">
        <button type="button" className={`chip ${!status ? 'is-active' : ''}`} onClick={() => setParam('status', '')}>All</button>
        {ORDER_STATUSES.map((s) => (
          <button key={s} type="button" className={`chip ${status === s ? 'is-active' : ''}`} onClick={() => setParam('status', s)}>{s}</button>
        ))}
      </div>

      <div className="admin-filters">
        <input type="search" placeholder="Order #, name, email or phone…" value={search} onChange={(e) => { setSearch(e.target.value); setParam('page', ''); }} />
        <label className="inline-field">From <input type="date" value={from} onChange={(e) => setParam('from', e.target.value)} /></label>
        <label className="inline-field">To <input type="date" value={to} onChange={(e) => setParam('to', e.target.value)} /></label>
        {(status || from || to || search) && <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setSearch(''); setParams(new URLSearchParams()); }}>Clear</button>}
      </div>

      {loading && <Loader />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {!loading && !error && (data.items.length ? (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead>
              <tbody>
                {data.items.map((o) => (
                  <tr key={o.id}>
                    <td><Link to={`/admin/orders/${o.id}`}><strong>{o.order_number}</strong></Link></td>
                    <td>{formatDate(o.created_at, true)}</td>
                    <td>{o.customer_name}<small className="block muted">{o.customer_phone}</small></td>
                    <td>{o.items?.[0]?.count ?? 0}</td>
                    <td>{formatPrice(o.total)}</td>
                    <td>{o.payment_method === 'cod' ? 'COD' : 'Bank'}</td>
                    <td><StatusBadge status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pageSize={PAGE_SIZE} count={data.count} onChange={(p) => setParam('page', p > 1 ? String(p) : '')} />
        </>
      ) : <EmptyState icon="bag" title="No orders found" message={status || search || from || to ? 'Try different filters.' : 'Orders placed on the store will appear here.'} />)}
    </div>
  );
}