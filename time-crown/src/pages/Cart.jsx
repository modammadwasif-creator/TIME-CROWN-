import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import Loader from '../components/Loader';
import OrderSummary from '../components/OrderSummary';
import { EmptyState, QuantityControl } from '../components/ui';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useSeo } from '../hooks/useSeo';
import { unitPrice } from '../utils/pricing';

export default function Cart() {
  const { lines, totals, loading, updateQuantity, remove } = useCart();
  const { formatPrice } = useStore();
  const navigate = useNavigate();
  useSeo({ title: 'Shopping Bag', noindex: true });

  if (loading) return <Loader full />;

  const blocked = lines.some((l) => l.unavailable || l.overStock || !l.product);

  return (
    <div className="page">
      <div className="container">
        <header className="page-head"><h1>Shopping Bag</h1></header>
        {!lines.length ? (
          <EmptyState icon="bag" title="Your bag is empty" message="Discover pieces worth treasuring."
            action={<Link to="/shop" className="btn btn--gold">Continue shopping</Link>} />
        ) : (
          <div className="cart-layout">
            <ul className="cart-lines">
              {lines.map((l) => {
                const p = l.product;
                if (p === undefined) return <li key={l.key} className="cart-line cart-line--loading"><Loader /></li>;
                if (!p) {
                  return (
                    <li key={l.key} className="cart-line is-unavailable">
                      <div className="cart-line__info"><strong>This product is no longer available</strong></div>
                      <button type="button" className="link" onClick={() => remove(l)}>Remove</button>
                    </li>
                  );
                }
                const img = p.images?.[0];
                return (
                  <li key={l.key} className={`cart-line ${l.unavailable ? 'is-unavailable' : ''}`}>
                    <Link to={`/product/${p.slug}`} className="cart-line__img">
                      {img ? <img src={img.url} alt={p.name} loading="lazy" /> : <Icon name="image" />}
                    </Link>
                    <div className="cart-line__info">
                      <Link to={`/product/${p.slug}`} className="cart-line__name">{p.name}</Link>
                      {l.variant && <span className="cart-line__variant">{l.variant.name}: {l.variant.value}</span>}
                      <span className="cart-line__unit">{formatPrice(unitPrice(p, l.variant))}</span>
                      {l.unavailable && <span className="cart-line__warn">Currently unavailable — please remove to continue</span>}
                      {!l.unavailable && l.overStock && <span className="cart-line__warn">Only {l.stock} available — please reduce the quantity</span>}
                    </div>
                    <div className="cart-line__actions">
                      {!l.unavailable && (
                        <QuantityControl size="sm" value={l.quantity} max={Math.max(Math.min(l.stock, 99), 1)}
                          onChange={(q) => updateQuantity(l, q)} />
                      )}
                      <span className="cart-line__total">{formatPrice(unitPrice(p, l.variant) * l.quantity)}</span>
                      <button type="button" className="icon-btn" aria-label={`Remove ${p.name}`} onClick={() => remove(l)}><Icon name="trash" size={18} /></button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <OrderSummary totals={totals}>
              <button type="button" className="btn btn--gold btn--block btn--lg" disabled={blocked} onClick={() => navigate('/checkout')}>
                Proceed to checkout
              </button>
              {blocked && <p className="summary__hint">Please resolve the highlighted items first.</p>}
              <Link to="/shop" className="btn btn--ghost btn--block">Continue shopping</Link>
            </OrderSummary>
          </div>
        )}
      </div>
    </div>
  );
}