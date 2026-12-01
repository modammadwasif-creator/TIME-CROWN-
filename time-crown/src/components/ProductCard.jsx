import { memo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from './Icon';
import { useStore } from '../context/StoreContext';
import { useWishlist } from '../context/WishlistContext';
import { useCart } from '../context/CartContext';
import { getProductsByIds } from '../services/products';

function ProductCard({ product, index = 0 }) {
  const { formatPrice } = useStore();
  const { has, toggle } = useWishlist();
  const { add } = useCart();
  const navigate = useNavigate();
  const images = product.images || [];
  const [first, second] = images;
  const hasVariants = (product.variants || []).some((v) => v.is_active);
  const soldOut = Number(product.stock_quantity) <= 0;
  const saved = has(product.id);
  const isNew = Date.now() - new Date(product.created_at).getTime() < 1000 * 60 * 60 * 24 * 21;

  const quickAdd = async () => {
    if (hasVariants) { navigate(`/product/${product.slug}`); return; }
    // Card data is a light projection — fetch full record so stock/variants are authoritative.
    const [full] = await getProductsByIds([product.id]).catch(() => []);
    if (full) add(full, null, 1);
  };

  return (
    <article className="product-card" style={{ '--i': index % 8 }}>
      <div className="product-card__media">
        <Link to={`/product/${product.slug}`} aria-label={product.name}>
          {first ? (
            <>
              <img src={first.url} alt={first.alt_text || product.name} loading="lazy" decoding="async" width="600" height="750" />
              {second && <img className="product-card__alt" src={second.url} alt="" loading="lazy" decoding="async" width="600" height="750" />}
            </>
          ) : (
            <span className="product-card__noimg"><Icon name="image" size={32} /></span>
          )}
        </Link>
        <div className="product-card__badges">
          {product.discount_percent > 0 && <span className="badge badge--sale">−{product.discount_percent}%</span>}
          {isNew && <span className="badge">New</span>}
          {soldOut && <span className="badge badge--dark">Sold out</span>}
        </div>
        <button
          type="button"
          className={`product-card__wish ${saved ? 'is-saved' : ''}`}
          aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
          aria-pressed={saved}
          onClick={() => toggle(product)}
        >
          <Icon name="heart" size={18} filled={saved} />
        </button>
        {!soldOut && (
          <button type="button" className="product-card__quick" onClick={quickAdd}>
            {hasVariants ? 'Choose options' : 'Add to bag'}
          </button>
        )}
      </div>
      <div className="product-card__body">
        {product.category?.name && <span className="product-card__cat">{product.category.name}</span>}
        <h3 className="product-card__name"><Link to={`/product/${product.slug}`}>{product.name}</Link></h3>
        <div className="price">
          <span className="price__now">{formatPrice(product.effective_price)}</span>
          {product.discount_percent > 0 && <span className="price__was">{formatPrice(product.original_price)}</span>}
        </div>
      </div>
    </article>
  );
}

export default memo(ProductCard);

export function ProductGrid({ products, className = '' }) {
  return (
    <div className={`product-grid ${className}`}>
      {products.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
    </div>
  );
} 