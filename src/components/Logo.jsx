export function LogoMark({ className = 'size-8' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="logo-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#10b981" />
          <stop offset="0.55" stopColor="#0d9488" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#logo-gradient)" />
      <rect x="7.5" y="7" width="17" height="3" rx="1.5" fill="#fff" />
      <path d="M9.5 11h13l-1.6 13.6a1.8 1.8 0 0 1-1.8 1.6h-6.2a1.8 1.8 0 0 1-1.8-1.6z" fill="#fff" />
      <path
        d="M13 22c0-3.6 2.4-6 6-6 0 3.6-2.4 6-6 6zm0 0 3-3"
        fill="none"
        stroke="var(--color-primary)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Logo({ size = 'md' }) {
  const large = size === 'lg';
  return (
    <span className={`inline-flex items-center ${large ? 'flex-col gap-3' : 'gap-2'}`}>
      <LogoMark className={`drop-shadow-[0_6px_14px_rgb(13_148_136/0.45)] ${large ? 'size-20' : 'size-9'}`} />
      <span className={`text-gradient font-display font-semibold ${large ? 'text-4xl' : 'text-xl'}`}>CupCare</span>
    </span>
  );
}
