import { useState } from 'react';
import { Link } from 'react-router-dom';
import Loader from '../../components/Loader';
import Icon from '../../components/Icon';
import { ErrorState, StatusBadge } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { useAsync } from '../../hooks/useAsync';
import { useSeo } from '../../hooks/useSeo';
import { fetchDashboardStats } from '../../services/misc';
import { formatDate, formatNumber, ORDER_STATUSES } from '../../utils/format';

function RevenueChart({ series, formatPrice }) {
  const [hover, setHover] = useState(null);
  const W = 720; const H = 220; const P = { t: 16, r: 8, b: 26, l: 8 };
  const max = Math.max(...series.map((d) => Number(d.revenue)), 1);
  const bw = (W - P.l - P.r) / series.length;
  const total = series.reduce((s, d) => s + Number(d.revenue), 0);
  const orders = series.reduce((s, d) => s + Number(d.orders), 0);
  const h = hover != null ? series[hover] : null;

  return (
    <div className="chart">
      <div className="chart__head">
        <div><span className="muted">Revenue · last 30 days</span><strong>{formatPrice(total)}</strong></div>
        <div className="chart__readout">
          {h ? <>{formatDate(h.day)} · <strong>{formatPrice(h.revenue)}</strong> · {h.orders} order{h.orders !== 1 ? 's' : ''}</> : <>{orders} orders</>}
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Revenue per day for the last 30 days" onMouseLeave={() => setHover(null)}>
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1={P.l} x2={W - P.r} y1={P.t + (H - P.t - P.b) * (1 - f)} y2={P.t + (H - P.t - P.b) * (1 - f)} className="chart__grid" />
        ))}
        {series.map((d, i) => {
          const bh = ((H - P.t - P.b) * Number(d.revenue)) / max;
          return (
            <g key={d.day} onMouseEnter={() => setHover(i)}>
              <rect x={P.l + i * bw} y={P.t} width={bw} height={H - P.t - P.b} fill="transparent" />
              <rect x={P.l + i * bw + bw * 0.18} y={H - P.b - bh} width={bw * 0.64} height={Math.max(bh, Number(d.revenue) > 0 ? 2 : 0)}
                rx="2" className={`chart__bar ${hover === i ? 'is-hover' : ''}`} />
            </g>
          );
        })}
        <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} className="chart__axis" />
        {series.map((d, i) => (i % 5 === 0 || i === series.length - 1) && (
          <text key={d.day} x={P.l + i * bw + bw / 2} y={H - 8} textAnchor="middle" className="chart__label">
            {new Date(d.day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
          </text>
        ))}
      </svg>
    </div>
  );
}

function StatusBars({ byStatus }) {
  const total = Object.values(byStatus).reduce((s, n) => s + n, 0) || 1;
  return (
    <ul className="status-bars">
      {ORDER_STATUSES.map((s) => (
        <li key={s}>
          <span className="status-bars__label"><StatusBadge status={s} /></span>
          <span className="status-bars__track"><span className={`status-bars__fill fill--${s}`} style={{ width: `${((byStatus[s] || 0) / total) * 100}%` }} /></span>
          <span className="status-bars__n">{byStatus[s] || 0}</span>
        </li>
      ))}
    </ul>
  );
}

export default function Dashboard() {
  const { formatPrice } = useStore();
  const { data, loading, error, reload } = useAsync(fetchDashboardStats, []);
  useSeo({ title: 'Dashboard', noindex: true });

  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const kpis = [
    ['Total Products', formatNumber(data.total_products), 'box', '/admin/products', `${data.published_products} published`],
    ['Total Orders', formatNumber(data.total_orders), 'bag', '/admin/orders'],
    ['Total Customers', formatNumber(data.total_customers), 'users', '/admin/customers'],
    ['Total Revenue', formatPrice(data.total_revenue), 'chart', '/admin/orders', 'Excludes cancelled'],
    ['Pending Orders', formatNumber(data.pending_orders), 'refresh', '/admin/orders?status=pending'],
    ['Completed Orders', formatNumber(data.completed_orders), 'check', '/admin/orders?status=delivered'],
  ];

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div><h1>Dashboard</h1><p className="muted">Store performance at a glance</p></div>
        <button type="button" className="btn btn--outline btn--sm" onClick={reload}><Icon name="refresh" size={16} /> Refresh</button>
      </header>

      <div className="kpi-grid">
        {kpis.map(([label, value, icon, to, sub]) => (
          <Link key={label} to={to} className="kpi">
            <span className="kpi__icon"><Icon name={icon} size={18} /></span>
            <span className="kpi__label">{label}</span>
            <strong className="kpi__value" title={String(value)}>{value}</strong>
            {sub && <span className="kpi__sub">{sub}</span>}
          </Link>
        ))}
      </div>

      {(data.pending_reviews > 0 || data.low_stock > 0) && (
        <div className="alerts">
          {data.pending_reviews > 0 && <Link to="/admin/reviews?status=pending" className="alert-chip"><Icon name="star" size={14} /> {data.pending_reviews} review{data.pending_reviews > 1 ? 's' : ''} awaiting approval</Link>}
          {data.low_stock > 0 && <Link to="/admin/products?stock=low" className="alert-chip alert-chip--warn"><Icon name="box" size={14} /> {data.low_stock} product{data.low_stock > 1 ? 's' : ''} low on stock</Link>}
        </div>
      )}

      <div className="dash-grid">
        <section className="panel panel--wide"><RevenueChart series={data.revenue_by_day} formatPrice={formatPrice} /></section>
        <section className="panel"><h2>Orders by status</h2><StatusBars byStatus={data.orders_by_status || {}} /></section>
        <section className="panel">
          <h2>Top sellers</h2>
          {data.top_products.length ? (
            <ol className="top-list">
              {data.top_products.map((p) => (
                <li key={p.id}><Link to={`/admin/products/${p.id}`}>{p.name}</Link><span>{p.sold_count} sold · {p.stock_quantity} left</span></li>
              ))}
            </ol>
          ) : <p className="muted">No sales yet.</p>}
        </section>
        <section className="panel panel--wide">
          <h2>Recent activity</h2>
          {data.recent_activity.length ? (
            <ul className="activity">
              {data.recent_activity.map((a, i) => (
                <li key={`${a.ref}-${a.at}-${i}`}>
                  <span className={`activity__dot activity__dot--${a.kind}`} />
                  <span className="activity__text">
                    {a.kind === 'order' ? (
                      <><Link to={`/admin/orders/${a.ref}`}>{a.label}</Link> by {a.who} → <StatusBadge status={a.detail} /> <span className="muted">{formatPrice(a.amount)}</span></>
                    ) : (
                      <><Link to="/admin/reviews">Review</Link> from {a.who} on {a.label} · {a.amount}★ <StatusBadge status={a.detail} /></>
                    )}
                  </span>
                  <time className="muted">{formatDate(a.at, true)}</time>
                </li>
              ))}
            </ul>
          ) : <p className="muted">No activity yet. Orders and reviews will appear here.</p>}
        </section>
      </div>
      <p className="muted small">{data.subscribers} newsletter subscriber{data.subscribers !== 1 ? 's' : ''}</p>
    </div>
  );
}