import { useParams, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import LinkAnalyticsView from '../components/LinkAnalyticsView';

export default function LinkAnalytics() {
  const { id } = useParams();
  const navigate = useNavigate();

  return (
    <Layout
      title="Link analytics"
      actions={
        <button className="btn-secondary" onClick={() => navigate('/links')}>
          ← Back to links
        </button>
      }
    >
      <LinkAnalyticsView linkId={id} />
    </Layout>
  );
}
