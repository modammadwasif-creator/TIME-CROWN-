import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Loader from '../../components/Loader';
import Icon from '../../components/Icon';
import { ConfirmDialog, ErrorState, Field } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { useSeo } from '../../hooks/useSeo';
import {
  adminGetProduct, deleteProductImage, saveProduct, syncVariants, updateImageOrder, uploadProductImages,
} from '../../services/products';
import { slugify } from '../../utils/slugify';
import { discountPercent } from '../../utils/pricing';
import { validateFile, IMAGE_TYPES } from '../../utils/validation';
import { friendlyError } from '../../utils/errors';

const EMPTY = {
  name: '', slug: '', title: '', description: '', category_id: '', subcategory_id: '',
  original_price: '', sale_price: '', sku: '', stock_quantity: 0,
  is_featured: false, is_trending: false, status: 'draft',
};
const MAX_IMAGES = 12;

export default function ProductEditor() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const { categories, formatPrice } = useStore();
  const { toast } = useToast();
  const [values, setValues] = useState(EMPTY);
  const [slugTouched, setSlugTouched] = useState(false);
  const [images, setImages] = useState([]);
  const [newFiles, setNewFiles] = useState([]); // [{ file, preview }]
  const [variants, setVariants] = useState([]);
  const [original, setOriginal] = useState(null);
  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [fileErrors, setFileErrors] = useState([]);
  const [imgToDelete, setImgToDelete] = useState(null);
  const fileInput = useRef(null);
  useSeo({ title: isNew ? 'New product' : 'Edit product', noindex: true });

  useEffect(() => {
    if (isNew) return;
    let cancelled = false;
    setLoading(true);
    adminGetProduct(id)
      .then((p) => {
        if (cancelled) return;
        setOriginal(p);
        setValues({
          name: p.name, slug: p.slug, title: p.title || '', description: p.description || '',
          category_id: p.category_id, subcategory_id: p.subcategory_id || '',
          original_price: p.original_price, sale_price: p.sale_price ?? '', sku: p.sku,
          stock_quantity: p.stock_quantity, is_featured: p.is_featured, is_trending: p.is_trending, status: p.status,
        });
        setSlugTouched(true);
        setImages(p.images);
        setVariants(p.variants.map((v) => ({ ...v })));
      })
      .catch((e) => !cancelled && setLoadError(e))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [id, isNew]);

  // Revoke preview object URLs on unmount
  const previewsRef = useRef([]);
  previewsRef.current = newFiles;
  useEffect(() => () => previewsRef.current.forEach((f) => URL.revokeObjectURL(f.preview)), []);

  const category = categories.find((c) => c.id === values.category_id);
  const subcats = category?.subcategories || [];
  const discount = discountPercent(values.original_price, values.sale_price);
  const hasVariants = variants.some((v) => v.is_active !== false);
  const variantStock = useMemo(
    () => variants.filter((v) => v.is_active !== false).reduce((s, v) => s + (parseInt(v.stock_quantity, 10) || 0), 0),
    [variants],
  );

  const set = (k) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setValues((v) => {
      const next = { ...v, [k]: value };
      if (k === 'name' && !slugTouched) next.slug = slugify(value);
      if (k === 'category_id') next.subcategory_id = '';
      return next;
    });
  };

  const setDiscount = (pct) => {
    const o = Number(values.original_price);
    const p = Math.min(Math.max(Number(pct) || 0, 0), 95);
    setValues((v) => ({ ...v, sale_price: o && p ? (Math.round(o * (1 - p / 100) * 100) / 100).toString() : '' }));
  };

  const addFiles = (fileList) => {
    const errs = [];
    const accepted = [];
    const room = MAX_IMAGES - images.length - newFiles.length;
    Array.from(fileList).forEach((file, i) => {
      if (i >= room) { errs.push(`${file.name}: maximum of ${MAX_IMAGES} images per product`); return; }
      const err = validateFile(file, { types: IMAGE_TYPES, maxMB: 5 });
      if (err) errs.push(err); else accepted.push({ file, preview: URL.createObjectURL(file) });
    });
    setFileErrors(errs);
    setNewFiles((f) => [...f, ...accepted]);
    if (fileInput.current) fileInput.current.value = '';
  };

  const removeNewFile = (i) => setNewFiles((f) => {
    URL.revokeObjectURL(f[i].preview);
    return f.filter((_, j) => j !== i);
  });

  const moveImage = (i, dir) => setImages((arr) => {
    const next = [...arr];
    const j = i + dir;
    if (j < 0 || j >= next.length) return arr;
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });

  const confirmDeleteImage = async () => {
    try {
      await deleteProductImage(imgToDelete);
      setImages((arr) => arr.filter((x) => x.id !== imgToDelete.id));
      toast('Image removed');
    } catch (e) {
      toast(friendlyError(e), { type: 'error' });
    } finally {
      setImgToDelete(null);
    }
  };

  const setVariant = (i, k, v) => setVariants((arr) => arr.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const addVariant = () => setVariants((arr) => [...arr, {
    name: arr[arr.length - 1]?.name || 'Size', value: '', sku: '', price_adjustment: 0, stock_quantity: 0, is_active: true,
  }]);

  const validateForm = () => {
    const e = {};
    if (values.name.trim().length < 2) e.name = 'Name must be at least 2 characters';
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(values.slug)) e.slug = 'Use lowercase letters, numbers and hyphens';
    if (!values.category_id) e.category_id = 'Choose a category';
    if (!(Number(values.original_price) > 0)) e.original_price = 'Enter a price greater than 0';
    if (values.sale_price !== '' && values.sale_price !== null) {
      const s = Number(values.sale_price);
      if (!(s > 0)) e.sale_price = 'Sale price must be greater than 0';
      else if (s > Number(values.original_price)) e.sale_price = 'Sale price cannot exceed the original price';
    }
    if (values.sku.trim().length < 2) e.sku = 'SKU is required';
    if (!hasVariants && (parseInt(values.stock_quantity, 10) < 0 || Number.isNaN(parseInt(values.stock_quantity, 10)))) e.stock_quantity = 'Stock must be 0 or more';
    const seen = new Set();
    variants.forEach((v, i) => {
      const key = `${v.name.trim().toLowerCase()}|${v.value.trim().toLowerCase()}`;
      if (!v.name.trim() || !v.value.trim()) e[`variant_${i}`] = 'Option name and value are required';
      else if (seen.has(key)) e[`variant_${i}`] = 'Duplicate option';
      seen.add(key);
      if ((parseInt(v.stock_quantity, 10) || 0) < 0) e[`variant_${i}`] = 'Stock must be 0 or more';
    });
    if (values.status === 'published' && images.length + newFiles.length === 0) e.images = 'Add at least one image before publishing';
    return e;
  };

  const save = async (ev) => {
    ev.preventDefault();
    const e = validateForm();
    setErrors(e);
    if (Object.keys(e).length) {
      toast('Please fix the highlighted fields', { type: 'error' });
      return;
    }
    setSaving(true);
    try {
      const fields = {
        name: values.name.trim(),
        slug: values.slug,
        title: values.title.trim() || null,
        description: values.description.trim() || null,
        category_id: values.category_id,
        subcategory_id: values.subcategory_id || null,
        original_price: Number(values.original_price),
        sale_price: values.sale_price === '' || values.sale_price === null ? null : Number(values.sale_price),
        sku: values.sku.trim(),
        is_featured: values.is_featured,
        is_trending: values.is_trending,
        status: values.status,
      };
      if (!hasVariants) fields.stock_quantity = Math.max(parseInt(values.stock_quantity, 10) || 0, 0);

      const saved = await saveProduct(fields, id);
      const productId = saved.id;
      await syncVariants(productId, variants, original?.variants || []);
      if (images.length) await updateImageOrder(images);
      if (newFiles.length) {
        await uploadProductImages(productId, newFiles.map((f) => f.file), images.length, values.name.trim());
        newFiles.forEach((f) => URL.revokeObjectURL(f.preview));
        setNewFiles([]);
      }
      toast(isNew ? 'Product created' : 'Product saved');
      if (isNew) navigate(`/admin/products/${productId}`, { replace: true });
      else {
        const fresh = await adminGetProduct(productId);
        setOriginal(fresh);
        setImages(fresh.images);
        setVariants(fresh.variants.map((v) => ({ ...v })));
        setValues((v) => ({ ...v, stock_quantity: fresh.stock_quantity }));
      }
    } catch (err) {
      toast(friendlyError(err), { type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader />;
  if (loadError) return <ErrorState error={loadError} />;

  return (
    <form className="admin-page" onSubmit={save} noValidate>
      <header className="admin-page__head">
        <div>
          <Link to="/admin/products" className="link small">← All products</Link>
          <h1>{isNew ? 'New product' : values.name || 'Edit product'}</h1>
        </div>
        <div className="actions-row">
          {!isNew && values.status === 'published' && <a className="btn btn--ghost btn--sm" href={`/product/${values.slug}`} target="_blank" rel="noopener noreferrer"><Icon name="eye" size={16} /> View</a>}
          <button type="submit" className="btn btn--gold" disabled={saving}>{saving ? 'Saving…' : 'Save product'}</button>
        </div>
      </header>

      <div className="editor-grid">
        <div className="editor-main">
          <section className="panel">
            <h2>Basic information</h2>
            <Field label="Product name *" error={errors.name}><input value={values.name} onChange={set('name')} maxLength={200} /></Field>
            <Field label="URL slug *" error={errors.slug} hint={`/product/${values.slug || 'your-product'}`}>
              <input value={values.slug} onChange={(e) => { setSlugTouched(true); setValues((v) => ({ ...v, slug: slugify(e.target.value) })); }} maxLength={80} />
            </Field>
            <Field label="Product title (SEO / headline)"><input value={values.title} onChange={set('title')} maxLength={250} placeholder="e.g. Swiss automatic chronograph, 42mm sapphire" /></Field>
            <Field label="Description" hint="Leave a blank line between paragraphs."><textarea rows={8} value={values.description} onChange={set('description')} maxLength={10000} /></Field>
          </section>

          <section className="panel">
            <h2>Images</h2>
            {errors.images && <p className="form-error">{errors.images}</p>}
            <div className="img-grid">
              {images.map((img, i) => (
                <div key={img.id} className="img-tile">
                  <img src={img.url} alt={img.alt_text || ''} />
                  {i === 0 && <span className="img-tile__main">Main</span>}
                  <div className="img-tile__bar">
                    <button type="button" className="icon-btn" aria-label="Move left" disabled={i === 0} onClick={() => moveImage(i, -1)}><Icon name="chevronLeft" size={14} /></button>
                    <button type="button" className="icon-btn" aria-label="Move right" disabled={i === images.length - 1} onClick={() => moveImage(i, 1)}><Icon name="chevronRight" size={14} /></button>
                    <button type="button" className="icon-btn icon-btn--danger" aria-label="Delete image" onClick={() => setImgToDelete(img)}><Icon name="trash" size={14} /></button>
                  </div>
                </div>
              ))}
              {newFiles.map((f, i) => (
                <div key={f.preview} className="img-tile img-tile--new">
                  <img src={f.preview} alt="" />
                  <span className="img-tile__main">New</span>
                  <div className="img-tile__bar">
                    <button type="button" className="icon-btn icon-btn--danger" aria-label="Remove" onClick={() => removeNewFile(i)}><Icon name="close" size={14} /></button>
                  </div>
                </div>
              ))}
              {images.length + newFiles.length < MAX_IMAGES && (
                <label className="img-drop"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}>
                  <Icon name="image" size={24} />
                  <span>Add images</span>
                  <small>JPG, PNG, WebP, AVIF · max 5 MB</small>
                  <input ref={fileInput} type="file" accept={IMAGE_TYPES.join(',')} multiple hidden onChange={(e) => addFiles(e.target.files)} />
                </label>
              )}
            </div>
            {fileErrors.length > 0 && <ul className="form-error-list">{fileErrors.map((m) => <li key={m}>{m}</li>)}</ul>}
            {newFiles.length > 0 && <p className="muted small">New images upload when you save. Reorder existing images with the arrows — the first image is the main one.</p>}
          </section>

          <section className="panel">
            <div className="panel__head">
              <h2>Variants</h2>
              <button type="button" className="btn btn--outline btn--sm" onClick={addVariant}><Icon name="plus" size={14} /> Add option</button>
            </div>
            <p className="muted small">Sizes, colours or straps. When variants exist, product stock is the sum of active variant stock.</p>
            {variants.length > 0 && (
              <div className="variant-table">
                <div className="variant-row variant-row--head"><span>Option</span><span>Value</span><span>SKU</span><span>Price ±</span><span>Stock</span><span>Active</span><span /></div>
                {variants.map((v, i) => (
                  <div key={v.id || `new-${i}`} className={`variant-row ${errors[`variant_${i}`] ? 'has-error' : ''}`}>
                    <input aria-label="Option name" value={v.name} onChange={(e) => setVariant(i, 'name', e.target.value)} placeholder="Size" maxLength={40} />
                    <input aria-label="Option value" value={v.value} onChange={(e) => setVariant(i, 'value', e.target.value)} placeholder="M" maxLength={60} />
                    <input aria-label="Variant SKU" value={v.sku || ''} onChange={(e) => setVariant(i, 'sku', e.target.value)} placeholder="optional" maxLength={64} />
                    <input aria-label="Price adjustment" type="number" step="0.01" value={v.price_adjustment} onChange={(e) => setVariant(i, 'price_adjustment', e.target.value)} />
                    <input aria-label="Variant stock" type="number" min="0" value={v.stock_quantity} onChange={(e) => setVariant(i, 'stock_quantity', e.target.value)} />
                    <label className="switch"><input type="checkbox" checked={v.is_active !== false} onChange={(e) => setVariant(i, 'is_active', e.target.checked)} aria-label="Active" /><span /></label>
                    <button type="button" className="icon-btn icon-btn--danger" aria-label="Remove variant" onClick={() => setVariants((arr) => arr.filter((_, j) => j !== i))}><Icon name="trash" size={14} /></button>
                    {errors[`variant_${i}`] && <span className="field__error variant-row__err">{errors[`variant_${i}`]}</span>}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="editor-side">
          <section className="panel">
            <h2>Visibility</h2>
            <Field label="Status">
              <select value={values.status} onChange={set('status')}>
                <option value="draft">Draft — hidden</option>
                <option value="published">Published — live on store</option>
                <option value="archived">Archived — hidden</option>
              </select>
            </Field>
            <label className="check"><input type="checkbox" checked={values.is_featured} onChange={set('is_featured')} /> Featured product</label>
            <label className="check"><input type="checkbox" checked={values.is_trending} onChange={set('is_trending')} /> Show in Trending</label>
          </section>

          <section className="panel">
            <h2>Organisation</h2>
            <Field label="Category *" error={errors.category_id}>
              <select value={values.category_id} onChange={set('category_id')}>
                <option value="">Select…</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}{c.is_active ? '' : ' (hidden)'}</option>)}
              </select>
            </Field>
            <Field label="Subcategory">
              <select value={values.subcategory_id} onChange={set('subcategory_id')} disabled={!subcats.length}>
                <option value="">{subcats.length ? 'None' : 'Choose a category first'}</option>
                {subcats.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
          </section>

          <section className="panel">
            <h2>Pricing</h2>
            <Field label="Original price *" error={errors.original_price}>
              <input type="number" min="0" step="0.01" value={values.original_price} onChange={set('original_price')} />
            </Field>
            <Field label="Sale price" error={errors.sale_price} hint="Leave empty for no discount">
              <input type="number" min="0" step="0.01" value={values.sale_price} onChange={set('sale_price')} />
            </Field>
            <Field label="…or set discount %">
              <input type="number" min="0" max="95" value={discount || ''} onChange={(e) => setDiscount(e.target.value)} placeholder="e.g. 15" />
            </Field>
            {discount > 0 && <p className="discount-preview">Customers pay <strong>{formatPrice(values.sale_price)}</strong> <s>{formatPrice(values.original_price)}</s> · <span className="badge badge--sale">−{discount}%</span></p>}
          </section>

          <section className="panel">
            <h2>Inventory</h2>
            <Field label="SKU *" error={errors.sku}><input value={values.sku} onChange={set('sku')} maxLength={64} /></Field>
            <Field label="Stock quantity" error={errors.stock_quantity} hint={hasVariants ? 'Calculated from variants' : undefined}>
              <input type="number" min="0" value={hasVariants ? variantStock : values.stock_quantity} onChange={set('stock_quantity')} disabled={hasVariants} />
            </Field>
            {!isNew && original && <p className="muted small">{original.sold_count} sold · created {new Date(original.created_at).toLocaleDateString()} · updated {new Date(original.updated_at).toLocaleString()}</p>}
          </section>
        </aside>
      </div>

      <ConfirmDialog open={Boolean(imgToDelete)} title="Delete image?" message="The image will be removed from this product and from storage."
        onConfirm={confirmDeleteImage} onCancel={() => setImgToDelete(null)} />
    </form>
  );
}