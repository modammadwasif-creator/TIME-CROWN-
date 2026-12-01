import { Link } from 'react-router-dom';
import { ProductGrid } from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/Loader';
import { EmptyState, ErrorState } from '../components/ui';
import { useWishlist } from '../context/WishlistContext';
import { useAsync } from '../hooks/useAsync';
import { useSeo } from '../hooks/useSeo';
import { getProductsByIds } from '../services/products';

export default function Wishlist() {
  const { ids } = useWishlist();
  useSeo({ title: 'Wishlist', noindex: true });
  const key = [...ids].sort().join(',');
  const { data, loading, error, reload } = useAsync(
    () => getProductsByIds(ids).then((list) => {
      const order = new Map(ids.map((id, i) => [id, i]));
      return list.filter((p) => p.status === 'published').sort((a, b) => order.get(a.id) - order.get(b.id));
    }),
    [key],
  );

  return (
    <div className="page">
      <div className="container">
        <header className="page-head"><h1>Wishlist</h1>{data?.length > 0 && <p>{data.length} saved piece{data.length > 1 ? 's' : ''}</p>}</header>
        {loading && ids.length > 0 && <ProductGridSkeleton count={Math.min(ids.length, 4)} />}
        {error && <ErrorState error="Your wishlist could not be loaded." onRetry={reload} />}
        {!loading && !error && (!data?.length || !ids.length) && (
          <EmptyState icon="heart" title="Your wishlist is empty" message="Tap the heart on any piece to save it here."
            action={<Link to="/shop" className="btn btn--gold">Explore the collection</Link>} />
        )}
        {!loading && !error && data?.length > 0 && ids.length > 0 && <ProductGrid products={data} />}
      </div>
    </div>
  );
}