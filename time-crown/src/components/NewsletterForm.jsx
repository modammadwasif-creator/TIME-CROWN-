import { useState } from 'react';
import { subscribeNewsletter } from '../services/misc';
import { isEmail } from '../utils/validation';
import { friendlyError } from '../utils/errors';

export default function NewsletterForm({ variant = 'default' }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ status: 'idle', message: '' });

  const submit = async (e) => {
    e.preventDefault();
    if (!isEmail(email)) {
      setState({ status: 'error', message: 'Please enter a valid email address.' });
      return;
    }
    setState({ status: 'loading', message: '' });
    try {
      const { already } = await subscribeNewsletter(email);
      setState({ status: 'success', message: already ? 'You’re already on the list — thank you.' : 'Welcome to the inner circle.' });
      setEmail('');
    } catch (err) {
      setState({ status: 'error', message: friendlyError(err) });
    }
  };

  return (
    <form className={`newsletter-form newsletter-form--${variant}`} onSubmit={submit} noValidate>
      <div className="newsletter-form__row">
        <input
          type="email"
          placeholder="Your email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-label="Email address"
          autoComplete="email"
          maxLength={160}
        />
        <button type="submit" className="btn btn--gold" disabled={state.status === 'loading'}>
          {state.status === 'loading' ? 'Joining…' : 'Subscribe'}
        </button>
      </div>
      {state.message && (
        <p className={`newsletter-form__msg is-${state.status}`} role="status">{state.message}</p>
      )}
    </form>
  );
}