import { Link } from 'react-router-dom';
import { LogoMark } from '../components/Logo';
import { useSeo } from '../hooks/useSeo';

export default function NotFound() {
  useSeo({ title: 'Page not found', noindex: true });
  return (
    <div className="page">
      <div className="container narrow center not-found">
        <LogoMark size={56} />
        <span className="eyebrow">404</span>
        <h1>This moment doesn’t exist</h1>
        <p className="muted">The page you’re looking for may have moved or is no longer available.</p>
        <div className="actions-row center">
          <Link to="/" className="btn btn--gold">Return home</Link>
          <Link to="/shop" className="btn btn--outline">Browse the collection</Link>
        </div>
      </div>
    </div>
  );
}