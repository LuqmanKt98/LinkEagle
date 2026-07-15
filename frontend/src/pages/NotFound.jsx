import { Link } from 'react-router-dom';
import { LogoMark } from '../components/Logo';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 px-6 text-center">
      <LogoMark className="h-12 w-12 text-brand-600" />
      <h1 className="mt-6 text-5xl font-extrabold text-slate-900">404</h1>
      <p className="mt-2 text-slate-500">This page could not be found.</p>
      <Link to="/dashboard" className="btn-primary mt-6">
        Back to dashboard
      </Link>
    </div>
  );
}
