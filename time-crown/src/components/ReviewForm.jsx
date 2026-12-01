import { useState } from 'react';
import { Field, StarInput } from './ui';
import { submitReview } from '../services/reviews';
import { validate, required, minLen } from '../utils/validation';
import { friendlyError } from '../utils/errors';
import { useAuth } from '../context/AuthContext';

/** Customer review submission. Reviews are stored as 'pending' and appear only after admin approval. */
export default function ReviewForm({ productId, productName, onSubmitted }) {
  const { profile } = useAuth();
  const [values, setValues] = useState({ name: profile?.full_name || '', rating: 5, comment: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [serverError, setServerError] = useState('');

  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e?.target ? e.target.value : e }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = validate(values, {
      name: [[required, 'Please enter your name'], [minLen(2), 'Name is too short']],
      rating: [[(v) => v >= 1 && v <= 5, 'Choose a rating']],
      comment: [[required, 'Please write a few words'], [minLen(5), 'Review must be at least 5 characters']],
    });
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setServerError('');
    try {
      await submitReview({ ...values, product_id: productId });
      setDone(true);
      onSubmitted?.();
    } catch (err) {
      setServerError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="review-form review-form--done">
        <h4>Thank you for your review</h4>
        <p>It will appear on the site once our team has approved it.</p>
      </div>
    );
  }

  return (
    <form className="review-form" onSubmit={submit} noValidate>
      {productName && <p className="review-form__for">Reviewing <strong>{productName}</strong></p>}
      <Field label="Your rating" error={errors.rating}>
        <StarInput value={values.rating} onChange={set('rating')} />
      </Field>
      <Field label="Name" error={errors.name}>
        <input value={values.name} onChange={set('name')} maxLength={80} autoComplete="name" />
      </Field>
      <Field label="Your review" error={errors.comment}>
        <textarea rows={4} value={values.comment} onChange={set('comment')} maxLength={2000} />
      </Field>
      {serverError && <p className="form-error" role="alert">{serverError}</p>}
      <button type="submit" className="btn btn--gold" disabled={busy}>{busy ? 'Submitting…' : 'Submit review'}</button>
    </form>
  );
}