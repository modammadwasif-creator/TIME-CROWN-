import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import Logo from './Logo';
import Icon from './Icon';
import SearchBox from './SearchBox';
import { useStore } from '../context/StoreContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useAuth } from '../context/AuthContext';

export default function Header({ overlay = false }) {
  const { activeCategories } = useStore();
  const { count: cartCount } = useCart();
  const { count: wishCount } = useWishlist();
  const { user } = useAuth();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close menus on navigation
  useEffect(() => { setDrawer(false); setSearchOpen(false); }, [location.pathname, location.search]);

  useEffect(() => {
    document.body.style.overflow = drawer ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [drawer]);

  const solid = !overlay || scrolled || searchOpen;

  return (
    <>
      <header className={`site-header ${solid ? 'is-solid' : 'is-overlay'}`}>
        <div className="announcement">Complimentary delivery on qualifying orders · Cash on delivery available</div>
        <div className="container site-header__bar">
          <button type="button" className="icon-btn site-header__menu" aria-label="Open menu" onClick={() => setDrawer(true)}>
            <Icon name="menu" size={22} />
          </button>

          <Logo />

          <nav className="main-nav" aria-label="Main">
            <NavLink to="/shop" end>Shop All</NavLink>
            {activeCategories.map((c) => (
              <div key={c.id} className="main-nav__item">
                <NavLink to={`/category/${c.slug}`}>{c.name}</NavLink>
                {c.subcategories.length > 0 && (
                  <div className="mega">
                    <div className="mega__inner">
                      <span className="eyebrow">{c.name}</span>
                      {c.subcategories.map((s) => (
                        <Link key={s.id} to={`/category/${c.slug}/${s.slug}`}>{s.name}</Link>
                      ))}
                      <Link to={`/category/${c.slug}`} className="mega__all">View all {c.name} <Icon name="arrowRight" size={14} /></Link>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </nav>

          <div className="site-header__actions">
            <button type="button" className="icon-btn" aria-label="Search" aria-expanded={searchOpen} onClick={() => setSearchOpen((v) => !v)}>
              <Icon name={searchOpen ? 'close' : 'search'} />
            </button>
            <Link to="/account" className="icon-btn hide-sm" aria-label={user ? 'My account' : 'Sign in'}>
              <Icon name="user" />
            </Link>
            <Link to="/wishlist" className="icon-btn" aria-label={`Wishlist (${wishCount})`}>
              <Icon name="heart" />
              {wishCount > 0 && <span className="badge-count">{wishCount}</span>}
            </Link>
            <Link to="/cart" className="icon-btn" aria-label={`Shopping bag (${cartCount})`}>
              <Icon name="bag" />
              {cartCount > 0 && <span className="badge-count">{cartCount}</span>}
            </Link>
          </div>
        </div>
        {searchOpen && (
          <div className="site-header__search">
            <div className="container"><SearchBox autoFocus onDone={() => setSearchOpen(false)} /></div>
          </div>
        )}
      </header>

      {/* Mobile drawer */}
      <div className={`drawer-backdrop ${drawer ? 'is-open' : ''}`} onClick={() => setDrawer(false)} aria-hidden="true" />
      <aside className={`drawer ${drawer ? 'is-open' : ''}`} aria-label="Mobile menu" aria-hidden={!drawer}>
        <div className="drawer__head">
          <Logo compact onClick={() => setDrawer(false)} />
          <button type="button" className="icon-btn" aria-label="Close menu" onClick={() => setDrawer(false)}>
            <Icon name="close" size={22} />
          </button>
        </div>
        <div className="drawer__search"><SearchBox onDone={() => setDrawer(false)} /></div>
        <nav className="drawer__nav">
          <Link to="/shop" className="drawer__link">Shop All</Link>
          {activeCategories.map((c, i) => (
            <div key={c.id} className={`drawer__group ${expanded === c.id ? 'is-open' : ''}`} style={{ '--i': i }}>
              <div className="drawer__row">
                <Link to={`/category/${c.slug}`} className="drawer__link">{c.name}</Link>
                {c.subcategories.length > 0 && (
                  <button type="button" className="icon-btn" aria-label={`Show ${c.name} subcategories`} aria-expanded={expanded === c.id}
                    onClick={() => setExpanded(expanded === c.id ? null : c.id)}>
                    <Icon name="chevronDown" size={18} />
                  </button>
                )}
              </div>
              <div className="drawer__subs">
                {c.subcategories.map((s) => (
                  <Link key={s.id} to={`/category/${c.slug}/${s.slug}`}>{s.name}</Link>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="drawer__foot">
          <Link to="/account"><Icon name="user" size={18} /> {user ? 'My Account' : 'Sign in / Register'}</Link>
          <Link to="/wishlist"><Icon name="heart" size={18} /> Wishlist ({wishCount})</Link>
          <Link to="/track-order"><Icon name="truck" size={18} /> Track an order</Link>
        </div>
      </aside>
    </>
  );
}