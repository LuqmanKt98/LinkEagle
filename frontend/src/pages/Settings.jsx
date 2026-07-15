import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { IconLogout } from '../components/icons';

export default function Settings() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : '—';

  return (
    <Layout title="Settings" search={false}>
      <div className="mx-auto max-w-2xl space-y-5">
        {/* Account */}
        <div className="card p-6">
          <h3 className="font-semibold text-slate-800">Account</h3>
          <p className="text-sm text-slate-400">Your LinkEagle profile details.</p>

          <div className="mt-5 flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-xl font-bold text-white">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div>
              <p className="text-lg font-bold text-slate-900">{user?.name}</p>
              <p className="text-sm text-slate-500">{user?.email}</p>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
            <div>
              <dt className="stat-label">Full name</dt>
              <dd className="mt-1 text-sm font-medium text-slate-700">{user?.name}</dd>
            </div>
            <div>
              <dt className="stat-label">Email</dt>
              <dd className="mt-1 text-sm font-medium text-slate-700">{user?.email}</dd>
            </div>
            <div>
              <dt className="stat-label">Plan</dt>
              <dd className="mt-1 text-sm font-medium text-slate-700">Free plan</dd>
            </div>
            <div>
              <dt className="stat-label">Member since</dt>
              <dd className="mt-1 text-sm font-medium text-slate-700">{memberSince}</dd>
            </div>
          </dl>
        </div>

        {/* Session */}
        <div className="card p-6">
          <h3 className="font-semibold text-slate-800">Session</h3>
          <p className="mt-1 text-sm text-slate-500">Sign out of your account on this device.</p>
          <button className="btn-secondary mt-4" onClick={handleLogout}>
            <IconLogout className="h-4 w-4" /> Log out
          </button>
        </div>

        {/* About */}
        <div className="card p-6">
          <h3 className="font-semibold text-slate-800">About LinkEagle</h3>
          <p className="mt-1 text-sm text-slate-500">
            LinkEagle is a local, self-hosted affiliate link management and analytics platform.
            Links, clicks, conversions, and campaigns are stored in your local MongoDB database.
          </p>
        </div>
      </div>
    </Layout>
  );
}
