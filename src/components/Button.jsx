import { LoaderCircle } from 'lucide-react';

const variants = {
  primary: 'btn-gradient text-white',
  secondary: 'border-2 border-primary/15 bg-white/80 text-ink hover:border-primary/40 hover:bg-primary-light/60 active:scale-[0.97]',
  soft: 'bg-linear-to-r from-emerald-100 via-teal-50 to-lime-100 text-primary-dark ring-1 ring-primary/15 hover:ring-primary/40 active:scale-[0.97]',
  ghost: 'text-muted hover:bg-canvas hover:text-ink',
  danger: 'border-2 border-danger/25 bg-white/80 text-danger hover:bg-danger-light active:scale-[0.97]',
};

const sizes = {
  md: 'min-h-12 px-5 text-[15px]',
  sm: 'min-h-10 px-4 text-sm',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon: Icon,
  className = '',
  children,
  disabled,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl font-medium transition-all disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading ? (
        <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
      ) : (
        Icon && <Icon className="size-5" aria-hidden="true" />
      )}
      {children}
    </button>
  );
}
