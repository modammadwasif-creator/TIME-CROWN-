import { Link } from 'react-router-dom';
import { SectionHeading, EmptyState, ErrorState } from '../ui';
import { ProductGrid } from '../ProductCard';
import { ProductGridSkeleton } from '../Loader';
import Icon from '../Icon';
import { useAsync } from '../../hooks/useAsync';
import { listProducts } from '../../services/products';

/** A homepage product section backed by a live Supabase query. */
export default function ProductRail({
  eyebrow, title, subtitle, query, viewAllTo, limit = 8, hideWhenEmpty = true, dark = false, enabled = true,
}) {
  const key = JSON.stringify(query);
  const { data, loading, error, reload } = useAsync(
    () => listProducts({ ...query, pageSize: limit }).then((r) => r.items),
    [key, limit],
    { enabled },
  );

  if (!enabled) return null;
  if (!loading && !error && hideWhenEmpty && !data?.length) return null;

  return (
    <section className={`section ${dark ? 'section--dark' : ''}`}>
      <div className="container">
        <SectionHeading
          eyebrow={eyebrow}
          title={title}
          subtitle={subtitle}
          align="split"
          action={viewAllTo && <Link to={viewAllTo} className="link-arrow">View all <Icon name="arrowRight" size={14} /></Link>}
        />
        {loading && <ProductGridSkeleton count={4} />}
        {error && <ErrorState error="Products could not be loaded." onRetry={reload} />}
        {!loading && !error && (data?.length
          ? <ProductGrid products={data} className="product-grid--rail" />
          : <EmptyState icon="box" title="New pieces are arriving soon" message="Our curators are preparing the first collection. Please check back shortly." />)}
      </div>
    </section>
  );
}