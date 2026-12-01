import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Loader from '../../components/Loader';
import Icon from '../../components/Icon';
import { ConfirmDialog, EmptyState, ErrorState, Stars, StatusBadge } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { useSeo } from '../../hooks/useSeo';
import { adminListReviews, deleteReview, setReviewStatus } from '../../services/reviews';
import { formatDate } from '../../utils/format';
import { friendlyError } from '../../utils/errors';

export default function Reviews() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const { toast } = useToast();
  const { data, loading, error, reload, setData } = useAsync(() => adminListReviews({ status }), [status]);
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  useSeo({ title: 'Reviews', noindex: true });

  const changeStatus = async (r, next) => {
    try {
      await setReviewStatus(r.id, next);
      setData((list) => (status ? list.filter((x) => x.id !== r.id) : list.map((x) => (x.id === r.id ? { ...x, status: next } : x))));
      toast(`Review ${next}`);
    } catch (e) {
      toast(friendlyError(e), { type: 'error' });
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await deleteReview(toDelete.id);
      setData((list) => list.filter((x) => x.id !== toDelete.id));
      setToDelete(null);
      toast('Review deleted');
    } catch (e) {
      toast(friendlyError(e), { type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-page">
      <header className="admin-page__head"><div><h1>Reviews</h1><p className="muted">Only approved reviews appear on the store.</p></div></header>
      <div className="chip-row">
        {[['', 'All'], ['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected']].map(([v, l]) => (
          <button key={l} type="button" className={`chip ${status === v ? 'is-active' : ''}`} onClick={() => setParams(v ? { status: v } : {})}>{l}</button>
        ))}
      </div>

      {loading && <Loader />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {!loading && !error && (data.length ? (
        <ul className="review-admin">
          {data.map((r) => (
            <li key={r.id} className="panel">
              <div className="review-admin__head">
                <Stars value={r.rating} />
                <strong>{r.name}</strong>
                <StatusBadge status={r.status} />
                <time className="muted small">{formatDate(r.created_at, true)}</time>
              </div>
              <p>{r.comment}</p>
              <p className="muted small">{r.product ? <>On <Link to={`/product/${r.product.slug}`} target="_blank">{r.product.name}</Link></> : 'General store review'}</p>
              <div className="actions-row">
                {r.status !== 'approved' && <button type="button" className="btn btn--gold btn--sm" onClick={() => changeStatus(r, 'approved')}><Icon name="check" size={14} /> Approve</button>}
                {r.status !== 'rejected' && <button type="button" className="btn btn--outline btn--sm" onClick={() => changeStatus(r, 'rejected')}>Reject</button>}
                <button type="button" className="btn btn--ghost btn--sm text-danger" onClick={() => setToDelete(r)}><Icon name="trash" size={14} /> Delete</button>
              </div>
            </li>
          ))}
        </ul>
      ) : <EmptyState icon="star" title={status ? `No ${status} reviews` : 'No reviews yet'} />)}

      <ConfirmDialog open={Boolean(toDelete)} busy={busy} title="Delete review?" message="This permanently removes the review."
        onConfirm={confirmDelete} onCancel={() => setToDelete(null)} />
    </div>
  );
}