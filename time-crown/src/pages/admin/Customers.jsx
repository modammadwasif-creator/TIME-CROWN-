import { useState } from 'react';
import { Link } from 'react-router-dom';
import Loader from '../../components/Loader';
import { EmptyState, ErrorState, Modal, Pagination, StatusBadge } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { useSeo } from '../../hooks/useSeo';
import { adminListCustomers } from '../../services/misc';
import { listCustomerOrders } from '../../services/orders';
import { formatDate } from '../../utils/format';

const PAGE_SIZE = 25;

function CustomerOrders({ customer }) {
  const { formatPrice } = useStore();
  const { data, loading } = useAsync(() => listCustomerOrders(customer.id), [customer.id]);
  if (loading) return <Loader />;
  const spent = (data || []).filter((o) => o.status !== 'cancelled').reduce((s, o) => s + Number(o.total), 0);
  return (
    <div>
      <p>{customer.email}<br />{customer.phone}<br />{[customer.address_line, customer.city, customer.country].filter(Boolean).join(', ')}</p>
      <p><strong>{data.length}</strong> order{data.length !== 1 ? 's' : ''} · <strong>{formatPrice(spent)}</strong> lifetime spend</p>
      <ul className="mini-list">
        {data.map((o) => (
          <li key={o.id}><Link to={`/admin/orders/${o.id}`}>{o.order_number}</Link><StatusBadge status={o.status} /><span>{formatPrice(o.total)}</span></li>
        ))}
      </ul>
    </div>
  );
}

export default function Customers() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const debounced = useDebounce(search, 350);
  const { data, loading, error, reload } = useAsync(() => adminListCustomers({ search: debounced, page, pageSize: PAGE_SIZE }), [debounced, page]);
  useSeo({ title: 'Customers', noindex: true });

  return (
    <div className="admin-page">
      <header className="admin-page__head"><div><h1>Customers</h1><p className="muted">{data ? `${data.count} registered account${data.count !== 1 ? 's' : ''}` : ' '}</p></div></header>
      <div className="admin-filters">
        <input type="search" placeholder="Name, email or phone…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      </div>
      {loading && <Loader />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {!loading && !error && (data.items.length ? (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>City</th><th>Joined</th></tr></thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.id}>
                    <td><button type="button" className="link" onClick={() => setSelected(c)}>{c.full_name || '—'}</button></td>
                    <td>{c.email}</td>
                    <td>{c.phone || '—'}</td>
                    <td>{c.city || '—'}</td>
                    <td>{formatDate(c.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pageSize={PAGE_SIZE} count={data.count} onChange={setPage} />
        </>
      ) : <EmptyState icon="users" title="No customers found" />)}
      <Modal open={Boolean(selected)} title={selected?.full_name || selected?.email || 'Customer'} onClose={() => setSelected(null)}>
        {selected && <CustomerOrders customer={selected} />}
      </Modal>
    </div>
  );
}