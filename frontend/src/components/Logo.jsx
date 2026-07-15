// LinkEagle brand mark: stacked chevrons ("wing") over a chain link, echoing
// the provided logo, rendered as inline SVG so it stays crisp at any size.
export function LogoMark({ className = 'h-7 w-7' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M24 8L38 18L24 15L10 18L24 8Z" fill="currentColor" />
      <path d="M24 16L36 24.5L24 22L12 24.5L24 16Z" fill="currentColor" opacity="0.8" />
      <path d="M24 23.5L34 30L24 28L14 30L24 23.5Z" fill="currentColor" opacity="0.6" />
      <rect x="15" y="34" width="10" height="6" rx="3" stroke="currentColor" strokeWidth="2.2" />
      <rect x="23" y="34" width="10" height="6" rx="3" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  );
}

export function Logo({ className = '', markClass = 'h-7 w-7 text-brand-500', textClass = 'text-white' }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <LogoMark className={markClass} />
      <span className={`text-lg font-bold tracking-tight ${textClass}`}>LinkEagle</span>
    </div>
  );
}

export default Logo;
