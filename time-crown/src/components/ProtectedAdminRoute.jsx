import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Loader from './Loader';
import { LogoMark } from './Logo';

/**
 * UX gate for /admin. The real protection is in the database: every admin
 * table, RPC and storage bucket is guarded by RLS + public.is_admin().
 * Even if someone bypasses this component, they get no data and can write nothing.
 */
export default function ProtectedAdminRoute({ children }) {
  const { user, isAdmin, loading, signOut } = useAuth();
  const location = useLocation();

  if (loading) return <Loader full label="Verifying access" />;
  if (!user) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  if (!isAdmin) {
    return (
      <main className="config-notice">
        <LogoMark size={48} />
        <h1>Access restricted</h1>
        <p>This account is not authorized to use the TIME CROWN admin panel.</p>
        <button type="button" className="btn btn--gold" onClick={signOut}>Sign out</button>
      </main>
    );
  }
  return children;
}