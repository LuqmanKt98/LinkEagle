import { useState, useEffect } from 'react';
import Modal from './Modal';
import Spinner from './Spinner';
import client, { apiError } from '../api/client';
import { useToast } from '../context/ToastContext';

/** Create or edit a campaign. Pass `campaign` to edit, omit to create. */
export default function CampaignModal({ open, onClose, campaign, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(campaign);

  const [form, setForm] = useState({ name: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm({
      name: campaign?.name || '',
      description: campaign?.description || '',
    });
  }, [open, campaign]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = { name: form.name.trim(), description: form.description.trim() };
      let saved;
      if (isEdit) {
        const { data } = await client.put(`/campaigns/${campaign._id}`, payload);
        saved = data;
        toast.success('Campaign updated');
      } else {
        const { data } = await client.post('/campaigns', payload);
        saved = data;
        toast.success('Campaign created');
      }
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(apiError(err, 'Could not save campaign'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Edit campaign' : 'New campaign'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Name</label>
          <input
            className="input"
            type="text"
            placeholder="Summer Sale"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            required
            autoFocus
          />
        </div>
        <div>
          <label className="label">
            Description <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <textarea
            className="input min-h-[90px] resize-y"
            placeholder="Seasonal promotion across social and blog channels."
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? <Spinner className="h-4 w-4 text-white" /> : isEdit ? 'Save changes' : 'Create campaign'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
