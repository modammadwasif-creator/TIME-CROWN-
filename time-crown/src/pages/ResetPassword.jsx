import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Field } from '../components/ui';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useSeo } from '../hooks/useSeo';
import { friendlyError } from '../utils/errors';

/** Reached from the password-recovery email; Supabase signs the user in with a recovery session. */
export default function ResetPassword() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useSeo({ title: 'Set a new password', noindex: true });

  const submit = async (e) => {
    e.preventDefault();
    if (password.length < 8) { setError('Use at least 8 characters.'); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setBusy(true);
    setError('');
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) setError(friendlyError(err));
    else navigate('/account', { replace: true });
  };

  return (
    <div className="page">
      <div className="container narrow">
        <header className="page-head center"><h1>Set a new password</h1></header>
        {loading ? null : !user ? (
          <p className="notice center">This reset link is invalid or has expired. <Link to="/account">Request a new one</Link>.</p>
        ) : (
          <form className="card-form" onSubmit={submit} noValidate>
            <Field label="New password" hint="At least 8 characters"><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" maxLength={128} /></Field>
            <Field label="Confirm password"><input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" maxLength={128} /></Field>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="btn btn--gold btn--block" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
          </form>
        )}
      </div>
    </div>
  );
}