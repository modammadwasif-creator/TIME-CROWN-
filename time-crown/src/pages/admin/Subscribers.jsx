import { useState } from 'react';
import Loader from '../../components/Loader';
import Icon from '../../components/Icon';
import { ConfirmDialog, EmptyState, ErrorState } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { useSeo } from '../../hooks/useSeo';
import { adminListSubscribers, deleteSubscriber } from '../../services/misc';
import { formatDate } from '../../utils/format';
import { friendlyError } from '../../utils/errors';

export default function Subscribers() {
  const { toast } = useToast();
  const { data, loading, error, reload, setData } = useAsync(adminListSubscribers, []);
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  useSeo({ title: 'Subscribers', noindex: true });

  const exportCsv = () => {
    const rows = [['email', 'subscribed_at'], ...data.map((s) => [s.email, s.created_at])];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `time-crown-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const confirmDelete = async () => {
    setBusy(true);
    try { await deleteSubscriber(toDelete.id); setData((d) => d.filter((x) => x.id !== toDelete.id)); setToDelete(null); toast('Subscriber removed'); } catch (e) { toast(friendlyError(e), { type: 'error' }); } finally { setBusy(false); }
  };

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div><h1>Newsletter subscribers</h1><p className="muted">{data ? `${data.length} subscriber${data.length !== 1 ? 's' : ''}` : ' '}</p></div>
        {data?.length > 0 && <button type="button" className="btn btn--outline" onClick={exportCsv}>Export CSV</button>}
      </header>
      {loading && <Loader />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {!loading && !error && (data.length ? (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Email</th><th>Subscribed</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {data.map((s) => (
                <tr key={s.id}>
                  <td>{s.email}</td>
                  <td>{formatDate(s.created_at, true)}</td>
                  <td className="table-actions"><button type="button" className="icon-btn icon-btn--danger" aria-label="Remove" onClick={() => setToDelete(s)}><Icon name="trash" size={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState icon="mail" title="No subscribers yet" />)}
      <ConfirmDialog open={Boolean(toDelete)} busy={busy} title="Remove subscriber?" message={toDelete?.email} confirmLabel="Remove" onConfirm={confirmDelete} onCancel={() => setToDelete(null)} />
    </div>
  );
}