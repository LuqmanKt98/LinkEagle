import { useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Logo } from './Logo';
import {
  IconDashboard,
  IconLink,
  IconCampaign,
  IconAnalytics,
  IconSettings,
  IconSearch,
  IconPlus,
  IconLogout,
  IconMenu,
  IconClose,
} from './icons';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: IconDashboard },
  { to: '/links', label: 'Links', icon: IconLink },
  { to: '/campaigns', label: 'Campaigns', icon: IconCampaign },
  { to: '/analytics', label: 'Analytics', icon: IconAnalytics },
  { to: '/settings', label: 'Settings', icon: IconSettings },
];

function SidebarContent({ user, onLogout, onNavigate }) {
  return (
    <div className="flex h-full flex-col bg-sidebar text-slate-300">
      <div className="px-5 py-5">
        <Logo />
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-sidebar-hover text-white'
                  : 'text-slate-400 hover:bg-sidebar-hover hover:text-slate-100'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`h-1.5 w-1.5 rounded-full transition ${
                    isActive ? 'bg-brand-500' : 'bg-transparent group-hover:bg-slate-600'
                  }`}
                />
                <Icon className="h-[18px] w-[18px]" />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
            {user?.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user?.name || 'User'}</p>
            <p className="truncate text-xs text-slate-500">Free plan</p>
          </div>
          <button
            onClick={onLogout}
            title="Log out"
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-sidebar-hover hover:text-white"
          >
            <IconLogout className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Layout({ children, title, actions, search }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  function submitSearch(e) {
    e.preventDefault();
    // Global search jumps to the Links page filtered by the term.
    navigate(`/links?search=${encodeURIComponent(searchValue.trim())}`);
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-100">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 md:block">
        <SidebarContent user={user} onLogout={handleLogout} />
      </aside>

      {/* Mobile sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <div className="absolute left-0 top-0 h-full w-60">
            <SidebarContent user={user} onLogout={handleLogout} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 md:px-6">
          <button
            className="rounded-md p-2 text-slate-500 hover:bg-slate-100 md:hidden"
            onClick={() => setMobileOpen(true)}
          >
            <IconMenu className="h-5 w-5" />
          </button>

          <h1 className="text-lg font-bold text-slate-900 md:text-xl">{title}</h1>

          <div className="ml-auto flex items-center gap-3">
            {search !== false && (
              <form onSubmit={submitSearch} className="relative hidden sm:block">
                <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  placeholder="Search links"
                  className="w-44 rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm placeholder-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 lg:w-56"
                />
              </form>
            )}
            {actions}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

// Convenience "+ New" button used by several pages.
export function NewButton({ label = 'New', onClick }) {
  return (
    <button onClick={onClick} className="btn-primary whitespace-nowrap">
      <IconPlus className="h-4 w-4" />
      {label}
    </button>
  );
}
