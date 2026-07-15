import { useState, useEffect } from 'react';
import Modal from './Modal';
import Spinner from './Spinner';
import client, { apiError } from '../api/client';
import { useToast } from '../context/ToastContext';

const SHORT_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

/**
 * Create or edit a link. Pass `link` to edit, omit to create.
 * `campaigns` is the list to populate the campaign dropdown.
 * onSaved(link) is called after a successful save.
 */
export default function LinkModal({ open, onClose, link, campaigns = [], onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(link);

  const [form, setForm] = useState({ title: '', originalUrl: '', customAlias: '', campaignId: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (link) {
      setForm({
        title: link.title || '',
        originalUrl: link.originalUrl || '',
        customAlias: link.customAlias || '',
        campaignId: link.campaignId || '',
      });
    } else {
      setForm({ title: '', originalUrl: '', customAlias: '', campaignId: '' });
    }
  }, [open, link]);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  const previewCode = form.customAlias.trim() || (isEdit ? link.shortCode : 'auto-generated');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        originalUrl: form.originalUrl.trim(),
        customAlias: form.customAlias.trim(),
        campaignId: form.campaignId || null,
      };
      let saved;
      if (isEdit) {
        const { data } = await client.put(`/links/${link._id}`, payload);
        saved = data;
        toast.success('Link updated');
      } else {
        const { data } = await client.post('/links', payload);
        saved = data;
        toast.success('Short link created');
      }
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(apiError(err, 'Could not save link'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Edit link' : 'Create short link'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Destination URL</label>
          <input
            className="input"
            type="url"
            placeholder="https://www.amazon.com/dp/B0XXXX?tag=aff-21"
            value={form.originalUrl}
            onChange={(e) => update('originalUrl', e.target.value)}
            required
            autoFocus
          />
        </div>

        <div>
          <label className="label">Title</label>
          <input
            className="input"
            type="text"
            placeholder="Summer Sale headphones"
            value={form.title}
            onChange={(e) => update('title', e.target.value)}
            required
          />
        </div>

        <div>
          <label className="label">
            Custom alias <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            className="input"
            type="text"
            placeholder="hp7"
            value={form.customAlias}
            onChange={(e) => update('customAlias', e.target.value)}
          />
          <p className="mt-1 text-xs text-slate-400">
            Letters, numbers, hyphen or underscore. Leave blank to auto-generate.
          </p>
        </div>

        <div>
          <label className="label">Campaign</label>
          <select
            className="input"
            value={form.campaignId}
            onChange={(e) => update('campaignId', e.target.value)}
          >
            <option value="">No campaign</option>
            {campaigns.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-lg bg-brand-50 px-3 py-2.5 text-sm text-brand-700">
          Short link:{' '}
          <span className="font-mono font-semibold">
            {SHORT_BASE.replace(/^https?:\/\//, '')}/{previewCode}
          </span>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? <Spinner className="h-4 w-4 text-white" /> : isEdit ? 'Save changes' : 'Create link'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
