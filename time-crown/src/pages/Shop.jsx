import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ProductGrid } from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/Loader';
import { Breadcrumbs, EmptyState, ErrorState, Pagination } from '../components/ui';
import Icon from '../components/Icon';
import NotFound from './NotFound';
import { useStore } from '../context/StoreContext';
import { useAsync } from '../hooks/useAsync';
import { useSeo } from '../hooks/useSeo';
import { listProducts, SORTS } from '../services/products';

const PAGE_SIZE = 12;

export default function Shop() {
  const { categorySlug, subSlug } = useParams();
  const [params, setParams] = useSearchParams();
  const { activeCategories, loading: storeLoading, formatPrice } = useStore();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const category = activeCategories.find((c) => c.slug === categorySlug);
  const subcategory = category?.subcategories.find((s) => s.slug === subSlug);

  const q = params.get('q') || '';
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'newest';
  const page = Math.max(parseInt(params.get('page'), 10) || 1, 1);
  const minPrice = params.get('min') || '';
  const maxPrice = params.get('max') || '';
  const onSale = params.get('sale') === '1';
  const inStock = params.get('stock') === '1';
  const trending = params.get('trending') === '1';
  const featured = params.get('featured') === '1';

  const [priceDraft, setPriceDraft] = useState({ min: minPrice, max: maxPrice });
  useEffect(() => { setPriceDraft({ min: minPrice, max: maxPrice }); }, [minPrice, maxPrice]);

  const waitingForCategory = Boolean(categorySlug) && storeLoading;
  const missing = !storeLoading && ((categorySlug && !category) || (subSlug && !subcategory));

  const query = useMemo(() => ({
    categoryId: category?.id, subcategoryId: subcategory?.id, search: q, sort, page, pageSize: PAGE_SIZE,
    minPrice, maxPrice, onSale, inStock, trending, featured,
  }), [category?.id, subcategory?.id, q, sort, page, minPrice, maxPrice, onSale, inStock, trending, featured]);

  const { data, loading, error, reload } = useAsync(
    () => listProducts(query), [JSON.stringify(query)], { enabled: !waitingForCategory && !missing },
  );

  const heading = subcategory?.name || category?.name || (q ? `Results for “${q}”` : onSale ? 'Special Offers' : trending ? 'Trending Now' : 'The Collection');
  useSeo({
    title: heading.replace(/[“”]/g, ''),
    description: category?.description || `Shop ${heading} at TIME CROWN — premium lifestyle & luxury shopping.`,
  });

  const update = (changes, resetPage = true) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => {
      if (v === '' || v === null || v === undefined || v === false) next.delete(k);
      else next.set(k, v === true ? '1' : String(v));
    });
    if (resetPage) next.delete('page');
    setParams(next);
  };

  const applyPrice = (e) => {
    e.preventDefault();
    let { min, max } = priceDraft;
    if (min && max && Number(min) > Number(max)) [min, max] = [max, min];
    update({ min: min && Math.max(Number(min), 0), max: max && Math.max(Number(max), 0) });
  };

  const clearAll = () => setParams(q ? new URLSearchParams({ q }) : new URLSearchParams());
  const activeFilterCount = [minPrice, maxPrice, onSale, inStock, trending, featured].filter(Boolean).length;

  if (missing) return <NotFound />;

  const crumbs = [{ label: 'Home', to: '/' }, { label: 'Shop', to: '/shop' }];
  if (category) crumbs.push({ label: category.name, to: `/category/${category.slug}` });
  if (subcategory) crumbs.push({ label: subcategory.name });

  return (
    <div className="page shop">
      <header className="page-hero">
        <div className="container">
          <Breadcrumbs items={crumbs} />
          <h1>{heading}</h1>
          {category?.description && !subcategory && <p>{category.description}</p>}
          {category && category.subcategories.length > 0 && (
            <div className="chip-row">
              <Link to={`/category/${category.slug}`} className={`chip ${!subcategory ? 'is-active' : ''}`}>All</Link>
              {category.subcategories.map((s) => (
                <Link key={s.id} to={`/category/${category.slug}/${s.slug}`} className={`chip ${subcategory?.id === s.id ? 'is-active' : ''}`}>{s.name}</Link>
              ))}
            </div>
          )}
        </div>
      </header>

      <div className="container shop__layout">
        <aside className={`filters ${filtersOpen ? 'is-open' : ''}`} aria-label="Filters">
          <div className="filters__head">
            <h2>Refine</h2>
            <button type="button" className="icon-btn filters__close" aria-label="Close filters" onClick={() => setFiltersOpen(false)}><Icon name="close" /></button>
          </div>

          <div className="filters__group">
            <h3>Category</h3>
            <ul className="filters__cats">
              <li><Link to={`/shop${q ? `?q=${encodeURIComponent(q)}` : ''}`} className={!category ? 'is-active' : ''}>All products</Link></li>
              {activeCategories.map((c) => (
                <li key={c.id}>
                  <Link to={`/category/${c.slug}`} className={category?.id === c.id ? 'is-active' : ''}>{c.name}</Link>
                  {category?.id === c.id && c.subcategories.length > 0 && (
                    <ul>
                      {c.subcategories.map((s) => (
                        <li key={s.id}><Link to={`/category/${c.slug}/${s.slug}`} className={subcategory?.id === s.id ? 'is-active' : ''}>{s.name}</Link></li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <form className="filters__group" onSubmit={applyPrice}>
            <h3>Price</h3>
            <div className="price-inputs">
              <input type="number" min="0" inputMode="numeric" placeholder="Min" value={priceDraft.min} aria-label="Minimum price"
                onChange={(e) => setPriceDraft((d) => ({ ...d, min: e.target.value }))} />
              <span>–</span>
              <input type="number" min="0" inputMode="numeric" placeholder="Max" value={priceDraft.max} aria-label="Maximum price"
                onChange={(e) => setPriceDraft((d) => ({ ...d, max: e.target.value }))} />
            </div>
            <button type="submit" className="btn btn--outline btn--sm btn--block">Apply price</button>
            {(minPrice || maxPrice) && (
              <p className="filters__note">{minPrice ? formatPrice(minPrice) : 'Any'} – {maxPrice ? formatPrice(maxPrice) : 'Any'}</p>
            )}
          </form>

          <div className="filters__group">
            <h3>Availability</h3>
            <label className="check"><input type="checkbox" checked={inStock} onChange={(e) => update({ stock: e.target.checked })} /> In stock only</label>
            <label className="check"><input type="checkbox" checked={onSale} onChange={(e) => update({ sale: e.target.checked })} /> On sale</label>
            <label className="check"><input type="checkbox" checked={trending} onChange={(e) => update({ trending: e.target.checked })} /> Trending</label>
            <label className="check"><input type="checkbox" checked={featured} onChange={(e) => update({ featured: e.target.checked })} /> Featured</label>
          </div>

          {activeFilterCount > 0 && <button type="button" className="btn btn--ghost btn--block" onClick={clearAll}>Clear all filters</button>}
          <button type="button" className="btn btn--gold btn--block filters__done" onClick={() => setFiltersOpen(false)}>Show results</button>
        </aside>
        {filtersOpen && <div className="filters__backdrop" onClick={() => setFiltersOpen(false)} aria-hidden="true" />}

        <section className="shop__results">
          <div className="toolbar">
            <button type="button" className="btn btn--outline btn--sm toolbar__filter" onClick={() => setFiltersOpen(true)}>
              Filters{activeFilterCount ? ` (${activeFilterCount})` : ''}
            </button>
            <span className="toolbar__count">{loading ? 'Loading…' : `${data?.count ?? 0} ${data?.count === 1 ? 'piece' : 'pieces'}`}</span>
            <label className="toolbar__sort">
              <span className="sr-only">Sort by</span>
              <select value={sort} onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })}>
                {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
              </select>
            </label>
          </div>

          {q && (
            <p className="search-note">
              Showing results for <strong>“{q}”</strong> · <button type="button" className="link" onClick={() => update({ q: '' })}>clear search</button>
            </p>
          )}

          {(loading || waitingForCategory) && <ProductGridSkeleton count={8} />}
          {error && <ErrorState error="We couldn’t load products." onRetry={reload} />}
          {!loading && !error && data && (data.items.length ? (
            <>
              <ProductGrid products={data.items} />
              <Pagination page={page} pageSize={PAGE_SIZE} count={data.count}
                onChange={(p) => { update({ page: p > 1 ? p : '' }, false); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
            </>
          ) : (
            <EmptyState
              icon="search"
              title="No pieces found"
              message={activeFilterCount || q ? 'Try removing a filter or searching for something else.' : 'This collection is being curated. Please check back soon.'}
              action={(activeFilterCount > 0 || q) && <button type="button" className="btn btn--outline" onClick={() => setParams(new URLSearchParams())}>Reset filters</button>}
            />
          ))}
        </section>
      </div>
    </div>
  );
}