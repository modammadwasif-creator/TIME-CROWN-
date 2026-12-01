import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LogoMark } from '../../components/Logo';
import Loader from '../../components/Loader';
import { Field } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useSeo } from '../../hooks/useSeo';
import { isEmail } from '../../utils/validation';
import { friendlyError } from '../../utils/errors';

/**
 * Dedicated admin sign-in. Credentials are checked by Supabase Auth; admin rights
 * are then verified in the database (user_roles via is_admin()). Accounts without
 * the admin role are signed straight back out.
 */
export default function AdminLogin() {
  const { user, isAdmin, loading, signIn, signOut, verifyAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useSeo({ title: 'Admin sign in', noindex: true });

  if (loading && !busy) return <Loader full />;
  if (user && isAdmin && !busy) return <Navigate to={location.state?.from || '/admin'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (!isEmail(email) || !password) { setError('Enter your email and password.'); return; }
    setBusy(true);
    setError('');
    try {
      await signIn(email, password);
      const ok = await verifyAdmin();
      if (!ok) {
        await signOut();
        setError('This account does not have administrator access.');
        setBusy(false);
        return;
      }
      navigate(location.state?.from || '/admin', { replace: true });
    } catch (err) {
      setError(friendlyError(err));
      setBusy(false);
    }
  };

  return (
    <main className="admin-login">
      <div className="admin-login__panel">
        <LogoMark size={56} />
        <h1>TIME CROWN</h1>
        <p className="eyebrow">Administration</p>
        {user && !isAdmin && (
          <p className="notice">You’re signed in as {user.email}, which isn’t an administrator account.</p>
        )}
        <form onSubmit={submit} noValidate>
          <Field label="Email"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" maxLength={160} /></Field>
          <Field label="Password"><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" maxLength={128} /></Field>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="btn btn--gold btn--block" disabled={busy}>{busy ? 'Verifying…' : 'Sign in'}</button>
        </form>
        <Link to="/" className="link">← Back to store</Link>
      </div>
    </main>
  );
}