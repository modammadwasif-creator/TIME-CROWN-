import { useState } from 'react';
import Loader from '../../components/Loader';
import Icon from '../../components/Icon';
import { ConfirmDialog, EmptyState, ErrorState, Field, Modal } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { useSeo } from '../../hooks/useSeo';
import { adminListBanners, deleteBanner, saveBanner } from '../../services/misc';
import { validateFile } from '../../utils/validation';
import { friendlyError } from '../../utils/errors';
import { formatDate } from '../../utils/format';

const toLocalInput = (iso) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');

function BannerForm({ initial, onCancel, onSaved }) {
  const { toast } = useToast();
  const [values, setValues] = useState({ ...initial, starts_at: toLocalInput(initial.starts_at), ends_at: toLocalInput(initial.ends_at) });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(initial.image_url || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (values.title.trim().length < 2) { setError('Title is required.'); return; }
    if (values.link_url && !/^(\/|https?:\/\/)/.test(values.link_url)) { setError('Link must start with / (store page) or https://'); return; }
    if (values.starts_at && values.ends_at && new Date(values.ends_at) <= new Date(values.starts_at)) { setError('End date must be after the start date.'); return; }
    setBusy(true);
    setError('');
    try {
      await saveBanner({
        ...values,
        title: values.title.trim(),
        subtitle: values.subtitle?.trim() || null,
        link_url: values.link_url?.trim() || null,
        cta_label: values.cta_label?.trim() || null,
        sort_order: parseInt(values.sort_order, 10) || 0,
        starts_at: values.starts_at ? new Date(values.starts_at).toISOString() : null,
        ends_at: values.ends_at ? new Date(values.ends_at).toISOString() : null,
      }, file);
      toast('Banner saved');
      onSaved();
    } catch (err) {
      setError(friendlyError(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <Field label="Title *"><input value={values.title} onChange={set('title')} maxLength={120} autoFocus /></Field>
      <Field label="Subtitle"><input value={values.subtitle || ''} onChange={set('subtitle')} maxLength={300} /></Field>
      <div className="form-grid">
        <Field label="Button label"><input value={values.cta_label || ''} onChange={set('cta_label')} maxLength={40} placeholder="Shop the offer" /></Field>
        <Field label="Link" hint="/category/watches or https://…"><input value={values.link_url || ''} onChange={set('link_url')} maxLength={500} /></Field>
        <Field label="Starts"><input type="datetime-local" value={values.starts_at} onChange={set('starts_at')} /></Field>
        <Field label="Ends"><input type="datetime-local" value={values.ends_at} onChange={set('ends_at')} /></Field>
        <Field label="Sort order"><input type="number" value={values.sort_order} onChange={set('sort_order')} /></Field>
      </div>
      <Field label="Image" hint="Wide images look best · max 5 MB">
        <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const err = validateFile(f);
          if (err) { setError(err); return; }
          setFile(f);
          setPreview(URL.createObjectURL(f));
        }} />
      </Field>
      {preview && <div className="cover-preview cover-preview--wide"><img src={preview} alt="" /></div>}
      <label className="check"><input type="checkbox" checked={values.is_active} onChange={set('is_active')} /> Active</label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="modal__actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="submit" className="btn btn--gold" disabled={busy}>{busy ? 'Saving…' : 'Save banner'}</button>
      </div>
    </form>
  );
}

export default function Banners() {
  const { toast } = useToast();
  const { data, loading, error, reload } = useAsync(adminListBanners, []);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  useSeo({ title: 'Offers & Banners', noindex: true });

  const blank = { title: '', subtitle: '', image_url: '', storage_path: null, link_url: '', cta_label: '', placement: 'offer', sort_order: (data?.length || 0) + 1, is_active: true, starts_at: null, ends_at: null };

  const confirmDelete = async () => {
    setBusy(true);
    try { await deleteBanner(toDelete); toast('Banner deleted'); setToDelete(null); reload(); } catch (e) { toast(friendlyError(e), { type: 'error' }); } finally { setBusy(false); }
  };

  const liveState = (b) => {
    const now = Date.now();
    if (!b.is_active) return 'Inactive';
    if (b.starts_at && new Date(b.starts_at) > now) return `Starts ${formatDate(b.starts_at)}`;
    if (b.ends_at && new Date(b.ends_at) <= now) return 'Ended';
    return 'Live';
  };

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div><h1>Offers & Banners</h1><p className="muted">Shown in the homepage “Special Offers” section (up to 3 at a time).</p></div>
        <button type="button" className="btn btn--gold" onClick={() => setEditing(blank)}><Icon name="plus" size={16} /> Add banner</button>
      </header>
      {loading && <Loader />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {!loading && !error && (data.length ? (
        <div className="banner-admin">
          {data.map((b) => (
            <article key={b.id} className="panel banner-admin__item">
              <span className="banner-admin__img">{b.image_url ? <img src={b.image_url} alt="" /> : <Icon name="image" />}</span>
              <div className="banner-admin__info">
                <strong>{b.title}</strong>
                {b.subtitle && <span className="muted small">{b.subtitle}</span>}
                <span className={`small ${liveState(b) === 'Live' ? 'text-ok' : 'muted'}`}>{liveState(b)} · order {b.sort_order}</span>
              </div>
              <button type="button" className="icon-btn" aria-label="Edit" onClick={() => setEditing(b)}><Icon name="edit" size={16} /></button>
              <button type="button" className="icon-btn icon-btn--danger" aria-label="Delete" onClick={() => setToDelete(b)}><Icon name="trash" size={16} /></button>
            </article>
          ))}
        </div>
      ) : <EmptyState icon="tag" title="No banners yet" message="Without banners, the Special Offers section shows your discounted products." />)}

      <Modal open={Boolean(editing)} title={editing?.id ? 'Edit banner' : 'New banner'} onClose={() => setEditing(null)} wide>
        {editing && <BannerForm key={editing.id || 'new'} initial={editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      </Modal>
      <ConfirmDialog open={Boolean(toDelete)} busy={busy} title="Delete banner?" message={`“${toDelete?.title}” will be removed.`} onConfirm={confirmDelete} onCancel={() => setToDelete(null)} />
    </div>
  );
}