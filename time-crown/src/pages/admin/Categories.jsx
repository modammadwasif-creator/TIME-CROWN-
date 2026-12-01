import { useState } from 'react';
import Icon from '../../components/Icon';
import { ConfirmDialog, EmptyState, Field, Modal } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { useSeo } from '../../hooks/useSeo';
import { deleteCategory, deleteSubcategory, reorder, saveCategory, saveSubcategory } from '../../services/categories';
import { uploadFile } from '../../services/storage';
import { BUCKETS } from '../../lib/supabase';
import { slugify } from '../../utils/slugify';
import { validateFile } from '../../utils/validation';
import { friendlyError } from '../../utils/errors';

function CategoryForm({ initial, isSub, onCancel, onSaved }) {
  const { toast } = useToast();
  const [values, setValues] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(initial.image_url || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (values.name.trim().length < 2) { setError('Name must be at least 2 characters.'); return; }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(values.slug)) { setError('Slug may contain lowercase letters, numbers and hyphens.'); return; }
    setBusy(true);
    setError('');
    try {
      const payload = { ...values, name: values.name.trim() };
      if (!isSub) payload.description = values.description?.trim() || null;
      if (file) payload.image_url = (await uploadFile(BUCKETS.media, file, 'categories')).url;
      if (isSub) await saveSubcategory(payload); else await saveCategory(payload);
      toast(`${isSub ? 'Subcategory' : 'Category'} saved`);
      onSaved();
    } catch (err) {
      setError(friendlyError(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <Field label="Name">
        <input value={values.name} maxLength={80} autoFocus
          onChange={(e) => setValues((v) => ({ ...v, name: e.target.value, slug: slugTouched ? v.slug : slugify(e.target.value) }))} />
      </Field>
      <Field label="Slug" hint="Used in the page address">
        <input value={values.slug} maxLength={80} onChange={(e) => { setSlugTouched(true); setValues((v) => ({ ...v, slug: slugify(e.target.value) })); }} />
      </Field>
      {!isSub && (
        <>
          <Field label="Description"><textarea rows={3} maxLength={500} value={values.description || ''} onChange={(e) => setValues((v) => ({ ...v, description: e.target.value }))} /></Field>
          <Field label="Cover image" hint="JPG, PNG, WebP · max 5 MB">
            <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const err = validateFile(f);
              if (err) { setError(err); return; }
              setFile(f);
              setPreview(URL.createObjectURL(f));
            }} />
          </Field>
          {preview && (
            <div className="cover-preview">
              <img src={preview} alt="" />
              <button type="button" className="link" onClick={() => { setFile(null); setPreview(''); setValues((v) => ({ ...v, image_url: null })); }}>Remove image</button>
            </div>
          )}
        </>
      )}
      <label className="check"><input type="checkbox" checked={values.is_active} onChange={(e) => setValues((v) => ({ ...v, is_active: e.target.checked }))} /> Visible on store</label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="modal__actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="submit" className="btn btn--gold" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  );
}

export default function Categories() {
  const { categories, reload } = useStore();
  const { toast } = useToast();
  const [editing, setEditing] = useState(null); // { item, isSub }
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  useSeo({ title: 'Categories', noindex: true });

  const move = async (list, index, dir, table) => {
    const j = index + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[index], next[j]] = [next[j], next[index]];
    try {
      await reorder(table, next.map((x, i) => ({ id: x.id, sort_order: i + 1 })));
      await reload();
    } catch (e) {
      toast(friendlyError(e), { type: 'error' });
    }
  };

  const toggleActive = async (item, isSub) => {
    try {
      if (isSub) await saveSubcategory({ id: item.id, is_active: !item.is_active });
      else await saveCategory({ id: item.id, is_active: !item.is_active });
      await reload();
    } catch (e) {
      toast(friendlyError(e), { type: 'error' });
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      if (toDelete.isSub) await deleteSubcategory(toDelete.item.id); else await deleteCategory(toDelete.item.id);
      toast('Deleted');
      setToDelete(null);
      await reload();
    } catch (e) {
      toast(friendlyError(e), { type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const newCategory = () => setEditing({ isSub: false, item: { name: '', slug: '', description: '', image_url: null, is_active: true, sort_order: categories.length + 1 } });
  const newSub = (c) => setEditing({ isSub: true, item: { category_id: c.id, name: '', slug: '', is_active: true, sort_order: (c.subcategories?.length || 0) + 1 } });

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div><h1>Categories</h1><p className="muted">Organise the store navigation. Use the arrows to reorder.</p></div>
        <button type="button" className="btn btn--gold" onClick={newCategory}><Icon name="plus" size={16} /> Add category</button>
      </header>

      {!categories.length && <EmptyState icon="grid" title="No categories yet" action={<button type="button" className="btn btn--gold" onClick={newCategory}>Add category</button>} />}

      <div className="cat-admin">
        {categories.map((c, ci) => (
          <section key={c.id} className={`panel cat-admin__item ${c.is_active ? '' : 'is-hidden'}`}>
            <div className="cat-admin__row">
              <div className="cat-admin__order">
                <button type="button" className="icon-btn" aria-label="Move up" disabled={ci === 0} onClick={() => move(categories, ci, -1, 'categories')}><Icon name="arrowUp" size={14} /></button>
                <button type="button" className="icon-btn" aria-label="Move down" disabled={ci === categories.length - 1} onClick={() => move(categories, ci, 1, 'categories')}><Icon name="arrowDown" size={14} /></button>
              </div>
              <span className="cat-admin__thumb">{c.image_url ? <img src={c.image_url} alt="" /> : <Icon name="grid" size={16} />}</span>
              <div className="cat-admin__name"><strong>{c.name}</strong><small>/category/{c.slug} · {c.subcategories.length} subcategories</small></div>
              <label className="switch" title="Visible on store"><input type="checkbox" checked={c.is_active} onChange={() => toggleActive(c, false)} aria-label={`${c.name} visible`} /><span /></label>
              <button type="button" className="icon-btn" aria-label="Edit" onClick={() => setEditing({ isSub: false, item: c })}><Icon name="edit" size={16} /></button>
              <button type="button" className="icon-btn icon-btn--danger" aria-label="Delete" onClick={() => setToDelete({ item: c, isSub: false })}><Icon name="trash" size={16} /></button>
            </div>
            <ul className="cat-admin__subs">
              {c.subcategories.map((s, si) => (
                <li key={s.id} className={s.is_active ? '' : 'is-hidden'}>
                  <div className="cat-admin__order">
                    <button type="button" className="icon-btn" aria-label="Move up" disabled={si === 0} onClick={() => move(c.subcategories, si, -1, 'subcategories')}><Icon name="arrowUp" size={12} /></button>
                    <button type="button" className="icon-btn" aria-label="Move down" disabled={si === c.subcategories.length - 1} onClick={() => move(c.subcategories, si, 1, 'subcategories')}><Icon name="arrowDown" size={12} /></button>
                  </div>
                  <span className="cat-admin__name">{s.name}<small>{s.slug}</small></span>
                  <label className="switch"><input type="checkbox" checked={s.is_active} onChange={() => toggleActive(s, true)} aria-label={`${s.name} visible`} /><span /></label>
                  <button type="button" className="icon-btn" aria-label="Edit" onClick={() => setEditing({ isSub: true, item: s })}><Icon name="edit" size={14} /></button>
                  <button type="button" className="icon-btn icon-btn--danger" aria-label="Delete" onClick={() => setToDelete({ item: s, isSub: true })}><Icon name="trash" size={14} /></button>
                </li>
              ))}
              <li><button type="button" className="link" onClick={() => newSub(c)}><Icon name="plus" size={12} /> Add subcategory</button></li>
            </ul>
          </section>
        ))}
      </div>

      <Modal open={Boolean(editing)} title={editing ? `${editing.item.id ? 'Edit' : 'New'} ${editing.isSub ? 'subcategory' : 'category'}` : ''} onClose={() => setEditing(null)}>
        {editing && (
          <CategoryForm key={editing.item.id || 'new'} initial={editing.item} isSub={editing.isSub}
            onCancel={() => setEditing(null)} onSaved={async () => { setEditing(null); await reload(); }} />
        )}
      </Modal>

      <ConfirmDialog open={Boolean(toDelete)} busy={busy} title={`Delete ${toDelete?.isSub ? 'subcategory' : 'category'}?`}
        message={toDelete?.isSub
          ? `“${toDelete?.item.name}” will be removed. Products in it stay in the parent category.`
          : `“${toDelete?.item.name}” and its subcategories will be removed. A category that still has products cannot be deleted — move or delete those products first.`}
        onConfirm={confirmDelete} onCancel={() => setToDelete(null)} />
    </div>
  );
}