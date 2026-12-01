import { useEffect, useState } from 'react';
import Icon from '../../components/Icon';
import { Field } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { useSeo } from '../../hooks/useSeo';
import { saveSettings } from '../../services/settings';
import { uploadFile } from '../../services/storage';
import { BUCKETS } from '../../lib/supabase';
import { AUDIO_TYPES, IMAGE_TYPES, VIDEO_TYPES, validateFile } from '../../utils/validation';
import { friendlyError } from '../../utils/errors';

const MEDIA = [
  { key: 'hero_video_url', label: 'Hero video', types: VIDEO_TYPES, maxMB: 50, hint: 'MP4 (H.264) or WebM, ideally under 8 MB, 1080p, 10–20s loop' },
  { key: 'hero_poster_url', label: 'Hero poster image', types: IMAGE_TYPES, maxMB: 5, hint: 'Shown while the video loads and to data-saver visitors' },
  { key: 'hero_audio_url', label: 'Background sound (optional)', types: AUDIO_TYPES, maxMB: 10, hint: 'MP3/OGG. Only plays when a visitor presses the sound button' },
];

function MediaField({ item, value, onChange }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const upload = async (file) => {
    const err = validateFile(file, { types: item.types, maxMB: item.maxMB });
    if (err) { toast(err, { type: 'error' }); return; }
    setBusy(true);
    try {
      const { url } = await uploadFile(BUCKETS.media, file, 'hero');
      onChange(url);
      toast(`${item.label} uploaded — remember to save`);
    } catch (e) {
      toast(friendlyError(e), { type: 'error' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="media-field">
      <Field label={item.label} hint={item.hint}>
        <input value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder="Upload a file or paste a URL" />
      </Field>
      <div className="actions-row">
        <label className="btn btn--outline btn--sm">
          {busy ? 'Uploading…' : 'Upload file'}
          <input type="file" hidden accept={item.types.join(',')} disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ''; }} />
        </label>
        {value && <button type="button" className="btn btn--ghost btn--sm" onClick={() => onChange('')}>Remove</button>}
      </div>
      {value && item.key === 'hero_video_url' && <video className="media-field__preview" src={value} muted controls preload="metadata" />}
      {value && item.key === 'hero_poster_url' && <img className="media-field__preview" src={value} alt="" />}
      {value && item.key === 'hero_audio_url' && <audio src={value} controls preload="none" />}
    </div>
  );
}

export default function Settings() {
  const { settings, reload } = useStore();
  const { toast } = useToast();
  const [values, setValues] = useState(settings);
  const [busy, setBusy] = useState(false);
  useSeo({ title: 'Settings', noindex: true });
  useEffect(() => { setValues(settings); }, [settings]);

  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    const fee = Number(values.delivery_charge);
    const threshold = Number(values.free_delivery_threshold);
    if (!(fee >= 0) || !(threshold >= 0)) { toast('Delivery values must be 0 or more', { type: 'error' }); return; }
    if (!/^[A-Z]{3}$/.test(values.currency)) { toast('Currency must be a 3-letter ISO code, e.g. PKR', { type: 'error' }); return; }
    setBusy(true);
    try {
      await saveSettings({
        ...Object.fromEntries(Object.entries(values).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])),
        delivery_charge: fee,
        free_delivery_threshold: threshold,
      });
      await reload();
      toast('Settings saved');
    } catch (err) {
      toast(friendlyError(err), { type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="admin-page" onSubmit={save} noValidate>
      <header className="admin-page__head">
        <div><h1>Settings</h1><p className="muted">Store-wide configuration</p></div>
        <button type="submit" className="btn btn--gold" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
      </header>

      <div className="settings-grid">
        <section className="panel">
          <h2>Brand</h2>
          <Field label="Store name"><input value={values.store_name || ''} onChange={set('store_name')} maxLength={60} /></Field>
          <Field label="Hero tagline"><input value={values.tagline || ''} onChange={set('tagline')} maxLength={120} /></Field>
        </section>

        <section className="panel">
          <h2>Pricing & delivery</h2>
          <div className="form-grid">
            <Field label="Currency (ISO)"><input value={values.currency || ''} onChange={(e) => setValues((v) => ({ ...v, currency: e.target.value.toUpperCase() }))} maxLength={3} /></Field>
            <Field label="Number format locale" hint="e.g. en-PK, en-US"><input value={values.locale || ''} onChange={set('locale')} maxLength={10} /></Field>
            <Field label="Delivery charge"><input type="number" min="0" value={values.delivery_charge} onChange={set('delivery_charge')} /></Field>
            <Field label="Free delivery from" hint="0 = never free"><input type="number" min="0" value={values.free_delivery_threshold} onChange={set('free_delivery_threshold')} /></Field>
          </div>
          <p className="muted small"><Icon name="shield" size={12} /> Delivery is recalculated by the database when each order is placed.</p>
        </section>

        <section className="panel panel--wide">
          <h2>Hero media</h2>
          {MEDIA.map((m) => <MediaField key={m.key} item={m} value={values[m.key]} onChange={(url) => setValues((v) => ({ ...v, [m.key]: url }))} />)}
        </section>

        <section className="panel">
          <h2>Contact</h2>
          <Field label="Email"><input type="email" value={values.contact_email || ''} onChange={set('contact_email')} /></Field>
          <Field label="Phone"><input value={values.contact_phone || ''} onChange={set('contact_phone')} /></Field>
          <Field label="Address"><input value={values.contact_address || ''} onChange={set('contact_address')} /></Field>
        </section>

        <section className="panel">
          <h2>Social media</h2>
          <Field label="Instagram URL"><input value={values.social_instagram || ''} onChange={set('social_instagram')} placeholder="https://instagram.com/…" /></Field>
          <Field label="Facebook URL"><input value={values.social_facebook || ''} onChange={set('social_facebook')} placeholder="https://facebook.com/…" /></Field>
          <Field label="TikTok URL"><input value={values.social_tiktok || ''} onChange={set('social_tiktok')} placeholder="https://tiktok.com/@…" /></Field>
          <Field label="WhatsApp number" hint="International format, e.g. +923001234567"><input value={values.social_whatsapp || ''} onChange={set('social_whatsapp')} /></Field>
        </section>
      </div>
    </form>
  );
}