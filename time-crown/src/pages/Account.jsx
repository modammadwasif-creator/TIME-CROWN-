import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Loader from '../components/Loader';
import { EmptyState, ErrorState, Field, StatusBadge } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { useSeo } from '../hooks/useSeo';
import { listMyOrders } from '../services/orders';
import { updateMyProfile } from '../services/misc';
import { isEmail, minLen, required, validate } from '../utils/validation';
import { friendlyError } from '../utils/errors';
import { formatDate } from '../utils/format';

function AuthForms() {
  const { signIn, signUp, resetPassword } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState('signin');
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const rules = { email: [[required, 'Email is required'], [isEmail, 'Enter a valid email']] };
    if (mode !== 'reset') rules.password = [[required, 'Password is required'], [minLen(mode === 'signup' ? 8 : 1), 'Use at least 8 characters']];
    if (mode === 'signup') rules.name = [[required, 'Your name is required'], [minLen(2), 'Name is too short']];
    const errs = validate(values, rules);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setMessage({ type: '', text: '' });
    try {
      if (mode === 'signin') {
        await signIn(values.email, values.password);
        if (location.state?.from) navigate(location.state.from, { replace: true });
      } else if (mode === 'signup') {
        const data = await signUp(values.email, values.password, values.name.trim());
        if (!data.session) setMessage({ type: 'success', text: 'Almost there — check your inbox to confirm your email, then sign in.' });
        else if (location.state?.from) navigate(location.state.from, { replace: true });
      } else {
        await resetPassword(values.email);
        setMessage({ type: 'success', text: 'If an account exists for that email, a reset link is on its way.' });
      }
    } catch (err) {
      setMessage({ type: 'error', text: friendlyError(err) });
    } finally {
      setBusy(false);
    }
  };

  const titles = { signin: 'Welcome back', signup: 'Create your account', reset: 'Reset your password' };

  return (
    <div className="container narrow">
      <header className="page-head center"><h1>{titles[mode]}</h1></header>
      {mode !== 'reset' && (
        <div className="tabs tabs--center" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'is-active' : ''} onClick={() => { setMode('signin'); setMessage({}); }}>Sign in</button>
          <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'is-active' : ''} onClick={() => { setMode('signup'); setMessage({}); }}>Register</button>
        </div>
      )}
      <form className="card-form" onSubmit={submit} noValidate>
        {mode === 'signup' && <Field label="Full name" error={errors.name}><input value={values.name} onChange={set('name')} autoComplete="name" maxLength={120} /></Field>}
        <Field label="Email" error={errors.email}><input type="email" value={values.email} onChange={set('email')} autoComplete="email" maxLength={160} /></Field>
        {mode !== 'reset' && (
          <Field label="Password" error={errors.password} hint={mode === 'signup' ? 'At least 8 characters' : undefined}>
            <input type="password" value={values.password} onChange={set('password')} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} maxLength={128} />
          </Field>
        )}
        {message.text && <p className={message.type === 'error' ? 'form-error' : 'form-success'} role="status">{message.text}</p>}
        <button type="submit" className="btn btn--gold btn--block" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'}
        </button>
        {mode === 'signin' && <button type="button" className="link center-block" onClick={() => { setMode('reset'); setMessage({}); }}>Forgot your password?</button>}
        {mode === 'reset' && <button type="button" className="link center-block" onClick={() => { setMode('signin'); setMessage({}); }}>Back to sign in</button>}
      </form>
    </div>
  );
}

function ProfileForm() {
  const { user, profile, refreshProfile } = useAuth();
  const { toast } = useToast();
  const [values, setValues] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setValues({
      full_name: profile?.full_name || '', phone: profile?.phone || '', address_line: profile?.address_line || '',
      city: profile?.city || '', postal_code: profile?.postal_code || '', country: profile?.country || 'Pakistan',
    });
  }, [profile]);
  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const clean = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim() || null]));
      await updateMyProfile(user.id, clean);
      await refreshProfile();
      toast('Your details have been saved');
    } catch (err) {
      toast(friendlyError(err), { type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" onSubmit={save}>
      <h2>Your details</h2>
      <p className="muted">Saved details pre-fill checkout.</p>
      <div className="form-grid">
        <Field label="Full name"><input value={values.full_name || ''} onChange={set('full_name')} maxLength={120} /></Field>
        <Field label="Phone"><input value={values.phone || ''} onChange={set('phone')} maxLength={30} /></Field>
        <Field label="Address" className="span-2"><input value={values.address_line || ''} onChange={set('address_line')} maxLength={300} /></Field>
        <Field label="City"><input value={values.city || ''} onChange={set('city')} maxLength={80} /></Field>
        <Field label="Postal code"><input value={values.postal_code || ''} onChange={set('postal_code')} maxLength={20} /></Field>
        <Field label="Country" className="span-2"><input value={values.country || ''} onChange={set('country')} maxLength={80} /></Field>
      </div>
      <button type="submit" className="btn btn--gold" disabled={busy}>{busy ? 'Saving…' : 'Save details'}</button>
    </form>
  );
}

function MyOrders() {
  const { formatPrice } = useStore();
  const { data, loading, error, reload } = useAsync(listMyOrders, []);
  if (loading) return <Loader />;
  if (error) return <ErrorState error="Orders could not be loaded." onRetry={reload} />;
  if (!data.length) return <EmptyState icon="bag" title="No orders yet" action={<Link to="/shop" className="btn btn--outline">Start shopping</Link>} />;
  return (
    <ul className="my-orders">
      {data.map((o) => (
        <li key={o.id} className="card my-order">
          <div className="my-order__head">
            <strong>{o.order_number}</strong>
            <StatusBadge status={o.status} />
          </div>
          <span className="muted">{formatDate(o.created_at, true)} · {o.items.length} item{o.items.length !== 1 ? 's' : ''}</span>
          <div className="my-order__items">
            {o.items.slice(0, 4).map((it) => <span key={it.id}>{it.product_name}{it.variant_label ? ` (${it.variant_label})` : ''} × {it.quantity}</span>)}
          </div>
          <div className="my-order__foot"><span>Total <strong>{formatPrice(o.total)}</strong></span></div>
        </li>
      ))}
    </ul>
  );
}

export default function Account() {
  const { user, profile, isAdmin, loading, signOut } = useAuth();
  const [tab, setTab] = useState('orders');
  useSeo({ title: 'My Account', noindex: true });

  if (loading) return <Loader full />;
  if (!user) return <div className="page"><AuthForms /></div>;

  return (
    <div className="page">
      <div className="container">
        <header className="page-head account-head">
          <div>
            <h1>Hello{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}</h1>
            <p className="muted">{user.email}</p>
          </div>
          <div className="actions-row">
            {isAdmin && <Link to="/admin" className="btn btn--outline btn--sm">Admin panel</Link>}
            <button type="button" className="btn btn--ghost btn--sm" onClick={signOut}>Sign out</button>
          </div>
        </header>
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'orders'} className={tab === 'orders' ? 'is-active' : ''} onClick={() => setTab('orders')}>Order history</button>
          <button type="button" role="tab" aria-selected={tab === 'profile'} className={tab === 'profile' ? 'is-active' : ''} onClick={() => setTab('profile')}>Profile</button>
        </div>
        {tab === 'orders' ? <MyOrders /> : <ProfileForm />}
      </div>
    </div>
  );
}