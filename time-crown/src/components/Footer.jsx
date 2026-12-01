import { Link } from 'react-router-dom';
import Logo from './Logo';
import Icon from './Icon';
import NewsletterForm from './NewsletterForm';
import { useStore } from '../context/StoreContext';

function socialHref(key, value) {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (key === 'social_whatsapp') return `https://wa.me/${value.replace(/[^\d]/g, '')}`;
  return null;
}

export default function Footer() {
  const { settings, activeCategories } = useStore();
  const socials = [
    ['social_instagram', 'instagram', 'Instagram'],
    ['social_facebook', 'facebook', 'Facebook'],
    ['social_tiktok', 'tiktok', 'TikTok'],
    ['social_whatsapp', 'whatsapp', 'WhatsApp'],
  ].map(([key, icon, label]) => ({ href: socialHref(key, settings[key]), icon, label })).filter((s) => s.href);

  return (
    <footer className="site-footer">
      <div className="footer-border" aria-hidden="true"><span /></div>
      <div className="container footer-grid">
        <div className="footer-brand">
          <Logo />
          <p>
            TIME CROWN curates timepieces, refined technology and tailored fashion for people who
            value craftsmanship. Every piece is chosen to be worn, gifted and remembered.
          </p>
          {socials.length > 0 && (
            <div className="footer-social">
              {socials.map((s) => (
                <a key={s.icon} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}>
                  <Icon name={s.icon} size={18} />
                </a>
              ))}
            </div>
          )}
        </div>

        <div>
          <h4>Quick Links</h4>
          <ul>
            <li><Link to="/shop">Shop All</Link></li>
            <li><Link to="/shop?sort=newest">New Arrivals</Link></li>
            <li><Link to="/shop?sort=best_selling">Best Sellers</Link></li>
            <li><Link to="/shop?sale=1">Special Offers</Link></li>
            <li><Link to="/wishlist">Wishlist</Link></li>
          </ul>
        </div>

        <div>
          <h4>Shop</h4>
          <ul>
            {activeCategories.map((c) => (
              <li key={c.id}><Link to={`/category/${c.slug}`}>{c.name}</Link></li>
            ))}
          </ul>
        </div>

        <div>
          <h4>Customer Care</h4>
          <ul>
            <li><Link to="/account">My Account</Link></li>
            <li><Link to="/track-order">Track Your Order</Link></li>
            <li><Link to="/cart">Shopping Bag</Link></li>
          </ul>
          <ul className="footer-contact">
            {settings.contact_phone && <li><Icon name="phone" size={15} /><a href={`tel:${settings.contact_phone.replace(/\s/g, '')}`}>{settings.contact_phone}</a></li>}
            {settings.contact_email && <li><Icon name="mail" size={15} /><a href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a></li>}
            {settings.contact_address && <li><Icon name="pin" size={15} /><span>{settings.contact_address}</span></li>}
          </ul>
        </div>

        <div className="footer-news">
          <h4>The Crown Letter</h4>
          <p>New arrivals, private offers and stories of craft — never more than twice a month.</p>
          <NewsletterForm variant="footer" />
        </div>
      </div>

      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} {settings.store_name || 'TIME CROWN'}. All rights reserved.</span>
        <span className="footer-bottom__right">
          Crafted with precision
          {/* Discreet admin access indicator */}
          <Link to="/admin/login" className="admin-dot" aria-label="Administrator sign in" title="Admin">
            <span />
          </Link>
        </span>
      </div>
    </footer>
  );
}