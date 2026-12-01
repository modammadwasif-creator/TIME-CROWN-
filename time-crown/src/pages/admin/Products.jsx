import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Loader from '../../components/Loader';
import Icon from '../../components/Icon';
import { ConfirmDialog, EmptyState, ErrorState, Pagination, StatusBadge } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { useSeo } from '../../hooks/useSeo';
import { adminListProducts, deleteProduct, updateProductFlags } from '../../services/products';
import { friendlyError } from '../../utils/errors';

const PAGE_SIZE = 20;

export default function Products() {
  const { categories, formatPrice } = useStore();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') || '');
  const debounced = useDebounce(search, 350);
  const status = params.get('status') || '';
  const categoryId = params.get('category') || '';
  const lowStock = params.get('stock') === 'low';
  const page = Math.max(parseInt(params.get('page'), 10) || 1, 1);
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  useSeo({ title: 'Products', noindex: true });

  const { data, loading, error, reload, setData } = useAsync(
    () => adminListProducts({ search: debounced, status, categoryId, lowStock, page, pageSize: PAGE_SIZE }),
    [debounced, status, categoryId, lowStock, page],
  );

  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    if (k !== 'page') next.delete('page');
    setParams(next);
  };

  const flag = async (p, changes) => {
    setData((d) => ({ ...d, items: d.items.map((x) => (x.id === p.id ? { ...x, ...changes } : x)) }));
    try {
      await updateProductFlags(p.id, changes);
    } catch (e) {
      toast(friendlyError(e), { type: 'error' });
      reload();
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await deleteProduct(toDelete);
      toast(`“${toDelete.name}” deleted`);
      setToDelete(null);
      reload();
    } catch (e) {
      toast(friendlyError(e), { type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div><h1>Products</h1><p className="muted">{data ? `${data.count} total` : ' '}</p></div>
        <Link to="/admin/products/new" className="btn btn--gold"><Icon name="plus" size={16} /> Add product</Link>
      </header>

      <div className="admin-filters">
        <input type="search" placeholder="Search name or SKU…" value={search} onChange={(e) => { setSearch(e.target.value); setParam('page', ''); }} />
        <select value={status} onChange={(e) => setParam('status', e.target.value)} aria-label="Status">
          <option value="">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <select value={categoryId} onChange={(e) => setParam('category', e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <label className="check"><input type="checkbox" checked={lowStock} onChange={(e) => setParam('stock', e.target.checked ? 'low' : '')} /> Low stock (≤3)</label>
      </div>

      {loading && <Loader />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {!loading && !error && (data.items.length ? (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Featured</th><th>Trending</th><th aria-label="Actions" /></tr>
              </thead>
              <tbody>
                {data.items.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="table-product">
                        <span className="table-product__img">{p.images[0] ? <img src={p.images[0].url} alt="" loading="lazy" /> : <Icon name="image" size={16} />}</span>
                        <span><Link to={`/admin/products/${p.id}`}>{p.name}</Link><small>{p.sku}</small></span>
                      </div>
                    </td>
                    <td>{p.category?.name}<small className="block muted">{p.subcategory?.name}</small></td>
                    <td>
                      {formatPrice(p.effective_price)}
                      {p.discount_percent > 0 && <small className="block muted"><s>{formatPrice(p.original_price)}</s> −{p.discount_percent}%</small>}
                    </td>
                    <td className={p.stock_quantity <= 3 ? 'text-warn' : ''}>{p.stock_quantity}{p.variants.length > 0 && <small className="block muted">{p.variants.length} variants</small>}</td>
                    <td>
                      <select className={`status-select status--${p.status}`} value={p.status} onChange={(e) => flag(p, { status: e.target.value })} aria-label="Status">
                        <option value="published">published</option>
                        <option value="draft">draft</option>
                        <option value="archived">archived</option>
                      </select>
                    </td>
                    <td><label className="switch"><input type="checkbox" checked={p.is_featured} onChange={(e) => flag(p, { is_featured: e.target.checked })} aria-label="Featured" /><span /></label></td>
                    <td><label className="switch"><input type="checkbox" checked={p.is_trending} onChange={(e) => flag(p, { is_trending: e.target.checked })} aria-label="Trending" /><span /></label></td>
                    <td className="table-actions">
                      {p.status === 'published' && <a href={`/product/${p.slug}`} target="_blank" rel="noopener noreferrer" className="icon-btn" aria-label="View on store"><Icon name="eye" size={16} /></a>}
                      <Link to={`/admin/products/${p.id}`} className="icon-btn" aria-label="Edit"><Icon name="edit" size={16} /></Link>
                      <button type="button" className="icon-btn icon-btn--danger" aria-label="Delete" onClick={() => setToDelete(p)}><Icon name="trash" size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pageSize={PAGE_SIZE} count={data.count} onChange={(p) => setParam('page', p > 1 ? String(p) : '')} />
        </>
      ) : (
        <EmptyState icon="box" title={debounced || status || categoryId || lowStock ? 'No products match these filters' : 'No products yet'}
          message="Products you add appear on the storefront once published."
          action={<Link to="/admin/products/new" className="btn btn--gold">Add your first product</Link>} />
      ))}

      <ConfirmDialog open={Boolean(toDelete)} busy={busy} title="Delete product?"
        message={`“${toDelete?.name}” and its images will be permanently deleted. Past orders keep their own copy of the product details.`}
        onConfirm={confirmDelete} onCancel={() => setToDelete(null)} />
    </div>
  );
}