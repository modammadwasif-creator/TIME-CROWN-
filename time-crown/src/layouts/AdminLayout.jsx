import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { LogoMark } from '../components/Logo';
import Icon from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import '../styles/admin.css';

const NAV = [
  ['/admin', 'Dashboard', 'chart', true],
  ['/admin/products', 'Products', 'box'],
  ['/admin/categories', 'Categories', 'grid'],
  ['/admin/orders', 'Orders', 'bag'],
  ['/admin/reviews', 'Reviews', 'star'],
  ['/admin/banners', 'Offers & Banners', 'tag'],
  ['/admin/customers', 'Customers', 'users'],
  ['/admin/subscribers', 'Subscribers', 'mail'],
  ['/admin/settings', 'Settings', 'settings'],
];

export default function AdminLayout() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); }, [pathname]);

  return (
    <div className="admin">
      <aside className={`admin-side ${open ? 'is-open' : ''}`}>
        <Link to="/admin" className="admin-side__brand"><LogoMark size={30} /><span>TIME CROWN<small>Admin</small></span></Link>
        <nav>
          {NAV.map(([to, label, icon, end]) => (
            <NavLink key={to} to={to} end={end}><Icon name={icon} size={18} />{label}</NavLink>
          ))}
        </nav>
        <div className="admin-side__foot">
          <Link to="/" target="_blank" rel="noopener"><Icon name="external" size={16} />View store</Link>
          <button type="button" onClick={signOut}><Icon name="logout" size={16} />Sign out</button>
          <span className="admin-side__user">{user?.email}</span>
        </div>
      </aside>
      {open && <div className="admin-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />}
      <div className="admin-main">
        <header className="admin-top">
          <button type="button" className="icon-btn admin-top__menu" aria-label="Open admin menu" onClick={() => setOpen(true)}><Icon name="menu" /></button>
          <span className="admin-top__title">Administration</span>
        </header>
        <div className="admin-content"><Outlet /></div>
      </div>
    </div>
  );
}