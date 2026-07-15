import { LogoMark } from './Logo';

// Split-screen auth shell: brand panel on the left, form on the right.
export default function AuthLayout({ children }) {
  return (
    <div className="flex min-h-screen bg-white">
      {/* Brand panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-sidebar p-10 text-white lg:flex">
        <div className="flex items-center gap-2">
          <LogoMark className="h-8 w-8 text-white" />
          <span className="text-xl font-bold">LinkEagle</span>
        </div>

        <div className="relative z-10 max-w-md">
          <h1 className="text-4xl font-extrabold leading-tight">
            Every affiliate link,
            <br /> one dashboard.
          </h1>
          <p className="mt-4 text-brand-100">
            Shorten, organize, and track affiliate links with real-time clicks, conversions,
            devices, and locations.
          </p>
        </div>

        <div className="text-sm text-brand-200">© {new Date().getFullYear()} LinkEagle</div>

        {/* Decorative chevrons */}
        <svg
          className="pointer-events-none absolute -right-10 bottom-10 h-72 w-72 text-white/10"
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
        >
          <path d="M24 8L40 20L24 16L8 20L24 8Z" fill="currentColor" />
          <path d="M24 18L38 28L24 24L10 28L24 18Z" fill="currentColor" opacity="0.7" />
          <path d="M24 28L36 36L24 32L12 36L24 28Z" fill="currentColor" opacity="0.5" />
        </svg>
      </div>

      {/* Form panel */}
      <div className="flex w-full items-center justify-center px-6 py-12 lg:w-1/2">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <LogoMark className="h-8 w-8 text-brand-600" />
            <span className="text-xl font-bold text-slate-900">LinkEagle</span>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
