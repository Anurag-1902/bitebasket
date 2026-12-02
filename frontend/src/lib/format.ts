/** Formatting helpers. Money is a string from the API all the way to here. */

export function rupees(value: string | number | null | undefined): string {
  const amount = Number(value ?? 0)
  if (Number.isNaN(amount)) return '₹0'
  // Indian grouping, no decimals when the amount is whole.
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`
}

export function rating(value: string | number): string {
  return Number(value).toFixed(1)
}

export function ratingCount(count: number): string {
  if (count >= 1000) return `${(count / 1000).toFixed(1)}K`
  return String(count)
}

const STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: 'Awaiting payment',
  CONFIRMED: 'Confirmed',
  PREPARING: 'Being prepared',
  READY_FOR_PICKUP: 'Ready for pickup',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  PAYMENT_FAILED: 'Payment failed',
  ASSIGNED: 'Partner assigned',
  PICKED_UP: 'Picked up',
  PENDING: 'Pending',
  PAID: 'Paid',
  FAILED: 'Failed',
  PENDING_COLLECTION: 'Cash on delivery',
  COLLECTED: 'Cash collected',
  REFUNDED: 'Refunded',
  VOIDED: 'Voided',
}

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status.replaceAll('_', ' ').toLowerCase()
}

/** Tailwind classes for a status pill. */
export function statusTone(status: string): string {
  switch (status) {
    case 'DELIVERED':
    case 'PAID':
    case 'COLLECTED':
    case 'CONFIRMED':
      return 'bg-leaf-light text-leaf'
    case 'CANCELLED':
    case 'PAYMENT_FAILED':
    case 'FAILED':
    case 'VOIDED':
      return 'bg-red-50 text-chilli'
    case 'PENDING_PAYMENT':
    case 'PENDING':
    case 'PENDING_COLLECTION':
      return 'bg-amber-50 text-amber-700'
    default:
      return 'bg-carrot-light text-carrot-dark'
  }
}

export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return ''
  const seconds = Math.floor((Date.now() - then) / 1000)

  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hr ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days} days ago`
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

export function dateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
}
