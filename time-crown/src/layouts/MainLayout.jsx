import { Outlet, useLocation } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { useStore } from '../context/StoreContext';

export default function MainLayout() {
  const { pathname } = useLocation();
  const { error } = useStore();
  const overlay = pathname === '/';

  return (
    <div className="site">
      <a href="#main" className="skip-link">Skip to content</a>
      <Header overlay={overlay} />
      {error && (
        <div className="site-alert" role="alert">
          We’re having trouble reaching the store right now. Some content may be unavailable.
        </div>
      )}
      <main id="main" className={overlay ? 'main main--overlay' : 'main'}>
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}