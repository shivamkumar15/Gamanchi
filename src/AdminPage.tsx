import { type FormEvent, useEffect, useState } from 'react';
import type { LabelId, SoapId } from './lib/emberleaf-data';
import {
  DEFAULT_CONTENT,
  type EditableContent,
  type ImageKey,
  IMAGE_KEYS,
} from './lib/editable-content';

type Screen = 'loading' | 'login' | 'editor';

const IMAGE_LABELS: Record<ImageKey, string> = {
  logo: 'Site logo',
  soap_l: 'Left soap bar',
  soap_r: 'Right soap bar',
  i_haldi: 'Haldi',
  i_tulsi: 'Tulsi',
  i_kesar: 'Kesar',
  i_sandal: 'Red sandalwood',
  i_neem: 'Neem',
};

async function readJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'same-origin', ...init });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return (await res.json()) as T;
}

function Field({
  label,
  value,
  onChange,
  multiline,
  type = 'text',
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  multiline?: boolean;
  type?: string;
}) {
  return (
    <label className="admin-field">
      <span>{label}</span>
      {multiline ? (
        <textarea rows={3} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input type={type} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}

export function AdminPage() {
  const [screen, setScreen] = useState<Screen>('loading');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [draft, setDraft] = useState<EditableContent | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    readJson('/api/session')
      .then(() => readJson<EditableContent>('/api/content'))
      .then((content) => {
        setDraft(content);
        setScreen('editor');
      })
      .catch(() => setScreen('login'));
  }, []);

  const login = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    try {
      await readJson('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const content = await readJson<EditableContent>('/api/content');
      setDraft(content);
      setPassword('');
      setScreen('editor');
    } catch {
      setError('Sign-in failed. Check your details and try again.');
    }
  };

  const logout = async () => {
    try {
      await readJson('/api/logout', { method: 'POST' });
    } finally {
      setDraft(null);
      setScreen('login');
    }
  };

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!draft) return;
    setMessage('');
    try {
      await readJson('/api/content', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      setMessage('Saved. Site visitors see the change on their next page load.');
    } catch {
      setMessage('Could not save. Please try again.');
    }
  };

  const setBrand = (key: keyof EditableContent['brand'], value: string) =>
    setDraft((d) => (d ? { ...d, brand: { ...d.brand, [key]: value } } : d));
  const setSoap = (id: SoapId, key: keyof EditableContent['soaps'][SoapId], value: string) =>
    setDraft((d) =>
      d
        ? {
            ...d,
            soaps: {
              ...d.soaps,
              [id]: { ...d.soaps[id], [key]: key === 'price' || key === 'regularPrice' ? Number(value) : value },
            },
          }
        : d,
    );
  const setLabel = (key: LabelId, value: string) =>
    setDraft((d) => (d ? { ...d, ingredientLabels: { ...d.ingredientLabels, [key]: value } } : d));

  const uploadImage = async (key: ImageKey, file: File) => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Could not read the file.'));
      reader.readAsDataURL(file);
    });
    try {
      const { url } = await readJson<{ url: string }>('/api/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, dataUrl }),
      });
      setDraft((d) => (d ? { ...d, images: { ...d.images, [key]: url } } : d));
      setMessage('Image uploaded. Save changes to publish it.');
    } catch {
      setMessage('Upload failed. Use a JPG, PNG, WebP, GIF or AVIF under 5 MB.');
    }
  };

  return (
    <div className="info-page admin-page">
      <div className="info-wrap">
        <header className="admin-head">
          <a
            href="#/"
            aria-label="Gamanchi's Home"
            onClick={(e) => {
              if (window.location.pathname.endsWith('/admin')) {
                e.preventDefault();
                window.history.pushState({}, '', `${import.meta.env?.BASE_URL ?? '/'}#/`);
                window.dispatchEvent(new PopStateEvent('popstate'));
              }
            }}
          >
            <img
              src={draft?.images.logo ?? DEFAULT_CONTENT.images.logo}
              alt="Gamanchi's"
              style={{ height: 30, width: 'auto' }}
            />
          </a>
          <span>ADMIN</span>
        </header>

        {screen === 'loading' ? (
          <p className="shop-status">LOADING…</p>
        ) : screen === 'login' || !draft ? (
          <form className="info-form admin-login" onSubmit={login}>
            <h1 className="info-title">Admin</h1>
            <p className="info-lead">Sign in to edit the site content.</p>
            <label>
              Username
              <input
                name="username"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            <button type="submit">SIGN IN</button>
            {error ? <p className="admin-error">{error}</p> : null}
          </form>
        ) : (
          <form className="admin-form" onSubmit={save}>
            <p className="info-eyebrow">CONTENT</p>
            <h1 className="info-title">Site editor</h1>

            <fieldset className="admin-section">
              <legend>Brand &amp; contact</legend>
              <Field label="Tagline" value={draft.brand.tagline} onChange={(v) => setBrand('tagline', v)} />
              <Field label="Story" value={draft.brand.story} onChange={(v) => setBrand('story', v)} multiline />
              <Field label="Email" value={draft.brand.email} onChange={(v) => setBrand('email', v)} />
              <Field label="Support email" value={draft.brand.supportEmail} onChange={(v) => setBrand('supportEmail', v)} />
              <Field label="Phone" value={draft.brand.phone} onChange={(v) => setBrand('phone', v)} />
              <Field label="Instagram URL" value={draft.brand.instagramUrl} onChange={(v) => setBrand('instagramUrl', v)} />
              <Field label="YouTube URL" value={draft.brand.youtubeUrl} onChange={(v) => setBrand('youtubeUrl', v)} />
            </fieldset>

            <fieldset className="admin-section">
              <legend>Story soaps</legend>
              {(['soap_l', 'soap_r'] as const).map((id) => (
                <div className="admin-group" key={id}>
                  <h2>{id === 'soap_l' ? 'Left bar' : 'Right bar'}</h2>
                  <Field label="Title" value={draft.soaps[id].title} onChange={(v) => setSoap(id, 'title', v)} />
                  <Field label="Pack" value={draft.soaps[id].pack} onChange={(v) => setSoap(id, 'pack', v)} />
                  <Field label="Price (Rs.)" type="number" value={draft.soaps[id].price} onChange={(v) => setSoap(id, 'price', v)} />
                  <Field label="Regular price (Rs.)" type="number" value={draft.soaps[id].regularPrice} onChange={(v) => setSoap(id, 'regularPrice', v)} />
                  <Field label="Image alt text" value={draft.soaps[id].alt} onChange={(v) => setSoap(id, 'alt', v)} />
                </div>
              ))}
            </fieldset>

            <fieldset className="admin-section">
              <legend>Ingredient labels</legend>
              {(Object.keys(draft.ingredientLabels) as LabelId[]).map((key) => (
                <Field key={key} label={key.replace('t_', '').toUpperCase()} value={draft.ingredientLabels[key]} onChange={(v) => setLabel(key, v)} />
              ))}
            </fieldset>

            <fieldset className="admin-section">
              <legend>Images</legend>
              {IMAGE_KEYS.map((key) => (
                <div className="admin-media-row" key={key}>
                  <img src={draft.images[key]} alt="" />
                  <span>{IMAGE_LABELS[key]}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void uploadImage(key, file);
                    }}
                  />
                  <button
                    type="button"
                    className="ghost"
                    onClick={() =>
                      setDraft((d) =>
                        d
                          ? { ...d, images: { ...d.images, [key]: DEFAULT_CONTENT.images[key] } }
                          : d,
                      )
                    }
                  >
                    RESET
                  </button>
                </div>
              ))}
            </fieldset>

            <div className="admin-actions">
              <button type="submit">SAVE CHANGES</button>
              <button type="button" className="ghost" onClick={logout}>SIGN OUT</button>
              {message ? <span className="admin-note">{message}</span> : null}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
