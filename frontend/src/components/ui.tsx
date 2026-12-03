/**
 * Small shared primitives.
 *
 * Kept in one file on purpose: these are five-line components, and a folder
 * of five-line files is harder to read than one file you can scroll.
 * Anything with real behaviour gets its own module.
 */
import { AlertCircle, Check, Loader2, Minus, Plus, Star } from 'lucide-react'
import type { ReactNode } from 'react'

import { statusLabel, statusTone } from '../lib/format'

/* ------------------------------- spinner ------------------------------- */
export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return <Loader2 className={`animate-spin text-carrot ${className}`} aria-hidden />
}

export function LoadingBlock({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate">
      <Spinner />
      <span>{label}…</span>
    </div>
  )
}

/* ------------------------------ skeletons ------------------------------ */
export function CardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <div className="skeleton h-40 w-full rounded-none" />
      <div className="space-y-2 p-4">
        <div className="skeleton h-4 w-2/3" />
        <div className="skeleton h-3 w-1/2" />
        <div className="skeleton h-3 w-1/3" />
      </div>
    </div>
  )
}

export function SkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, index) => (
        <CardSkeleton key={index} />
      ))}
    </div>
  )
}

/* ----------------------------- empty state ----------------------------- */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
      {icon ? <div className="text-carrot">{icon}</div> : null}
      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      {description ? <p className="max-w-md text-sm text-slate">{description}</p> : null}
      {action}
    </div>
  )
}

/* ------------------------------- alerts -------------------------------- */
export function ErrorNote({ message, className = '' }: { message: string; className?: string }) {
  return (
    <div
      role="alert"
      className={`flex items-start gap-2.5 rounded-xl border border-danger-line bg-danger-soft px-4 py-3 text-sm text-chilli ${className}`}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>{message}</span>
    </div>
  )
}

export function SuccessNote({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-leaf/30 bg-leaf-light px-4 py-3 text-sm text-leaf">
      <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>{message}</span>
    </div>
  )
}

/* -------------------------------- pills -------------------------------- */
export function StatusPill({ status }: { status: string }) {
  return <span className={`pill ${statusTone(status)}`}>{statusLabel(status)}</span>
}

export function RatingBadge({
  value,
  count,
  size = 'md',
}: {
  value: string | number
  count?: number
  size?: 'sm' | 'md'
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md bg-leaf px-1.5 font-semibold text-white ${
        size === 'sm' ? 'py-0.5 text-[11px]' : 'py-1 text-xs'
      }`}
    >
      <Star className="h-3 w-3 fill-current" aria-hidden />
      {Number(value).toFixed(1)}
      {count !== undefined ? (
        <span className="font-normal opacity-80">({count})</span>
      ) : null}
    </span>
  )
}

/**
 * The square green/red mark used on Indian menus. An icon, not an emoji:
 * it scales, it inherits colour, and it reads the same on every platform.
 */
export function VegMark({ vegetarian }: { vegetarian: boolean }) {
  const tone = vegetarian ? 'border-leaf text-leaf' : 'border-chilli text-chilli'
  return (
    <span
      title={vegetarian ? 'Vegetarian' : 'Non-vegetarian'}
      aria-label={vegetarian ? 'Vegetarian' : 'Non-vegetarian'}
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border-2 ${tone}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
    </span>
  )
}

/* --------------------------- quantity stepper -------------------------- */
export function QuantityStepper({
  quantity,
  onChange,
  disabled = false,
  size = 'md',
}: {
  quantity: number
  onChange: (next: number) => void
  disabled?: boolean
  size?: 'sm' | 'md'
}) {
  const button =
    size === 'sm'
      ? 'h-7 w-7 text-carrot-dark'
      : 'h-9 w-9 text-carrot-dark'

  return (
    <div
      className={`inline-flex items-center overflow-hidden rounded-full border border-carrot bg-carrot-light ${
        disabled ? 'opacity-50' : ''
      }`}
    >
      <button
        type="button"
        aria-label="Reduce quantity"
        disabled={disabled}
        onClick={() => onChange(quantity - 1)}
        className={`${button} grid place-items-center transition hover:bg-carrot hover:text-white disabled:cursor-not-allowed`}
      >
        <Minus className="h-3.5 w-3.5" aria-hidden />
      </button>
      <span
        aria-live="polite"
        className={`min-w-7 text-center font-semibold text-carrot-dark ${
          size === 'sm' ? 'text-xs' : 'text-sm'
        }`}
      >
        {quantity}
      </span>
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={disabled}
        onClick={() => onChange(quantity + 1)}
        className={`${button} grid place-items-center transition hover:bg-carrot hover:text-white disabled:cursor-not-allowed`}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
      </button>
    </div>
  )
}

/* -------------------------------- fields ------------------------------- */
export function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-slate">{hint}</span> : null}
    </label>
  )
}

/* ------------------------------ stat tile ------------------------------ */
export function StatTile({
  label,
  value,
  caption,
  icon,
  tone = 'default',
}: {
  label: string
  value: ReactNode
  caption?: string
  icon?: ReactNode
  tone?: 'default' | 'accent' | 'leaf'
}) {
  const accent = {
    default: 'bg-sand text-slate',
    accent: 'bg-carrot-light text-carrot-dark',
    leaf: 'bg-leaf-light text-leaf',
  }[tone]

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate">{label}</p>
          <p className="mt-2 font-display text-2xl font-semibold text-ink">{value}</p>
          {caption ? <p className="mt-1 text-xs text-slate">{caption}</p> : null}
        </div>
        {icon ? (
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${accent}`}>
            {icon}
          </span>
        ) : null}
      </div>
    </div>
  )
}
