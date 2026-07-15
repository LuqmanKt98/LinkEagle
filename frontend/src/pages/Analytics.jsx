import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import LinkAnalyticsView from '../components/LinkAnalyticsView';
import { PageLoader } from '../components/Spinner';
import { IconChart } from '../components/icons';
import client, { apiError } from '../api/client';
import { useToast } from '../context/ToastContext';

// Analytics hub: choose a link and drill into its per-link analytics.
export default function Analytics() {
  const toast = useToast();
  const [links, setLinks] = useState([]);
  const [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const { data } = await client.get('/links');
        setLinks(data);
        if (data.length) setSelected(data[0]._id);
      } catch (err) {
        toast.error(apiError(err, 'Failed to load links'));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [toast]);

  const picker = links.length > 0 && (
    <select className="input w-56" value={selected} onChange={(e) => setSelected(e.target.value)}>
      {links.map((l) => (
        <option key={l._id} value={l._id}>
          {l.title}
        </option>
      ))}
    </select>
  );

  return (
    <Layout title="Analytics" actions={picker} search={false}>
      {loading ? (
        <PageLoader label="Loading analytics…" />
      ) : links.length === 0 ? (
        <div className="card flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
            <IconChart className="h-6 w-6" />
          </div>
          <p className="font-semibold text-slate-700">No links to analyze yet</p>
          <p className="mt-1 text-sm text-slate-400">Create a link to see its analytics here.</p>
        </div>
      ) : (
        <LinkAnalyticsView key={selected} linkId={selected} />
      )}
    </Layout>
  );
}
