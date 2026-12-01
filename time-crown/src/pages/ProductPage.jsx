import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ImageGallery from '../components/ImageGallery';
import { ProductGrid } from '../components/ProductCard';
import ReviewForm from '../components/ReviewForm';
import Loader from '../components/Loader';
import Icon from '../components/Icon';
import { Breadcrumbs, ErrorState, QuantityControl, Reveal, SectionHeading, Stars } from '../components/ui';
import NotFound from './NotFound';
import { useStore } from '../context/StoreContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useAsync } from '../hooks/useAsync';
import { useSeo } from '../hooks/useSeo';
import { getProductBySlug, getRelatedProducts } from '../services/products';
import { listApprovedReviews } from '../services/reviews';
import { activeVariants, availableStock, originalUnitPrice, unitPrice } from '../utils/pricing';
import { formatDate } from '../utils/format';

export default function ProductPage() {
  const { slug } = useParams();
  const { formatPrice } = useStore();
  const { add } = useCart();
  const { has, toggle } = useWishlist();
  const { data: product, loading, error, reload } = useAsync(() => getProductBySlug(slug), [slug]);
  const { data: related } = useAsync(() => getRelatedProducts(product), [product?.id], { enabled: Boolean(product) });
  const { data: reviews } = useAsync(() => listApprovedReviews({ productId: product.id, limit: 20 }), [product?.id], { enabled: Boolean(product) });

  const variants = useMemo(() => activeVariants(product), [product]);
  const optionGroups = useMemo(() => {
    const groups = {};
    variants.forEach((v) => { (groups[v.name] ||= []).push(v); });
    return groups;
  }, [variants]);
  const [variantId, setVariantId] = useState(null);
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState('details');
  const [adding, setAdding] = useState(false);

  useEffect(() => { setVariantId(null); setQty(1); setTab('details'); }, [product?.id]);

  const variant = variants.find((v) => v.id === variantId) || null;
  const needsVariant = variants.length > 0 && !variant;
  const stock = product ? availableStock(product, variant) : 0;
  const price = unitPrice(product, variant);
  const original = originalUnitPrice(product, variant);
  const discount = original > price ? Math.round(((original - price) / original) * 100) : 0;
  const avg = reviews?.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;

  useSeo({
    title: product?.title || product?.name,
    description: product?.description?.slice(0, 155) || (product ? `${product.name} — available at TIME CROWN.` : undefined),
    image: product?.images?.[0]?.url,
  });

  // Structured data for search engines
  useEffect(() => {
    if (!product) return undefined;
    const el = document.createElement('script');
    el.type = 'application/ld+json';
    el.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      sku: product.sku,
      image: product.images?.map((i) => i.url),
      description: product.description,
      offers: {
        '@type': 'Offer',
        price: Number(product.effective_price),
        availability: product.stock_quantity > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      },
    });
    document.head.appendChild(el);
    return () => el.remove();
  }, [product]);

  if (loading) return <Loader full />;
  if (error) return <div className="container page"><ErrorState error="This product could not be loaded." onRetry={reload} /></div>;
  if (!product) return <NotFound />;

  const addToBag = async () => {
    if (needsVariant) return;
    setAdding(true);
    await add(product, variant, qty);
    setAdding(false);
  };

  const saved = has(product.id);
  const crumbs = [{ label: 'Home', to: '/' }];
  if (product.category) crumbs.push({ label: product.category.name, to: `/category/${product.category.slug}` });
  if (product.subcategory && product.category) crumbs.push({ label: product.subcategory.name, to: `/category/${product.category.slug}/${product.subcategory.slug}` });
  crumbs.push({ label: product.name });

  return (
    <div className="page product-page">
      <div className="container">
        <Breadcrumbs items={crumbs} />
        <div className="product-layout">
          <ImageGallery images={product.images} name={product.name} />

          <div className="product-info">
            {product.category && <Link to={`/category/${product.category.slug}`} className="eyebrow">{product.category.name}{product.subcategory ? ` · ${product.subcategory.name}` : ''}</Link>}
            <h1>{product.name}</h1>
            {product.title && <p className="product-info__title">{product.title}</p>}
            {reviews?.length > 0 && (
              <button type="button" className="product-info__rating" onClick={() => { setTab('reviews'); document.getElementById('product-tabs')?.scrollIntoView({ behavior: 'smooth' }); }}>
                <Stars value={avg} /> <span>{avg.toFixed(1)} · {reviews.length} review{reviews.length > 1 ? 's' : ''}</span>
              </button>
            )}

            <div className="price price--lg">
              <span className="price__now">{formatPrice(price)}</span>
              {discount > 0 && <><span className="price__was">{formatPrice(original)}</span><span className="badge badge--sale">Save {discount}%</span></>}
            </div>

            <p className={`stock ${stock <= 0 ? 'stock--out' : stock <= 3 ? 'stock--low' : ''}`}>
              <span className="stock__dot" />
              {needsVariant
                ? (product.stock_quantity > 0 ? 'Available — choose an option' : 'Out of stock')
                : stock <= 0 ? 'Out of stock' : stock <= 3 ? `Only ${stock} left` : 'In stock'}
            </p>

            {Object.entries(optionGroups).map(([name, opts]) => (
              <fieldset key={name} className="options">
                <legend>{name}{variant?.name === name ? `: ${variant.value}` : ''}</legend>
                <div className="options__list">
                  {opts.map((v) => (
                    <button key={v.id} type="button"
                      className={`option ${variantId === v.id ? 'is-active' : ''} ${v.stock_quantity <= 0 ? 'is-out' : ''}`}
                      disabled={v.stock_quantity <= 0}
                      aria-pressed={variantId === v.id}
                      onClick={() => { setVariantId(v.id); setQty(1); }}>
                      {v.value}
                      {Number(v.price_adjustment) !== 0 && <small>{Number(v.price_adjustment) > 0 ? '+' : '−'}{formatPrice(Math.abs(v.price_adjustment))}</small>}
                    </button>
                  ))}
                </div>
              </fieldset>
            ))}

            <div className="buy-row">
              <QuantityControl value={qty} onChange={setQty} max={Math.max(Math.min(stock, 99), 1)} />
              <button type="button" className="btn btn--gold btn--lg buy-row__add" disabled={stock <= 0 || needsVariant || adding} onClick={addToBag}>
                <Icon name="bag" size={18} />
                {stock <= 0 && !needsVariant ? 'Sold out' : needsVariant ? 'Select an option' : adding ? 'Adding…' : 'Add to Bag'}
              </button>
              <button type="button" className={`icon-btn icon-btn--boxed ${saved ? 'is-saved' : ''}`} aria-pressed={saved}
                aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'} onClick={() => toggle(product)}>
                <Icon name="heart" filled={saved} />
              </button>
            </div>

            <ul className="product-meta">
              <li><span>SKU</span>{variant?.sku || product.sku}</li>
              {product.category && <li><span>Category</span>{product.category.name}</li>}
              <li><span>Delivery</span>Nationwide, 2–5 working days</li>
              <li><span>Payment</span>Cash on delivery or bank transfer</li>
            </ul>
          </div>
        </div>

        <section className="product-tabs" id="product-tabs">
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'details'} className={tab === 'details' ? 'is-active' : ''} onClick={() => setTab('details')}>Description</button>
            <button type="button" role="tab" aria-selected={tab === 'reviews'} className={tab === 'reviews' ? 'is-active' : ''} onClick={() => setTab('reviews')}>Reviews ({reviews?.length || 0})</button>
          </div>
          {tab === 'details' && (
            <div className="prose" role="tabpanel">
              {product.description
                ? product.description.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)
                : <p>For sizing, materials or any other details about this piece, contact our concierge team.</p>}
            </div>
          )}
          {tab === 'reviews' && (
            <div className="reviews-panel" role="tabpanel">
              <div className="reviews-panel__list">
                {reviews?.length ? reviews.map((r) => (
                  <article key={r.id} className="review-item">
                    <Stars value={r.rating} />
                    <p>{r.comment}</p>
                    <span>{r.name} · {formatDate(r.created_at)}</span>
                  </article>
                )) : <p className="muted">No reviews yet. Be the first to share your thoughts.</p>}
              </div>
              <div className="reviews-panel__form">
                <h3>Write a review</h3>
                <ReviewForm productId={product.id} productName={product.name} />
              </div>
            </div>
          )}
        </section>

        {related?.length > 0 && (
          <section className="section section--tight">
            <SectionHeading eyebrow="You may also like" title="Related Products" />
            <Reveal><ProductGrid products={related} /></Reveal>
          </section>
        )}
      </div>
    </div>
  );
}