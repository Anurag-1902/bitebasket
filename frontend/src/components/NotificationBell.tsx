import { Bell, CheckCheck, Package, Truck, Wallet } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { timeAgo } from '../lib/format'
import { useMarkAllRead, useMarkRead, useNotifications } from '../hooks/useNotifications'
import type { Notification } from '../types'
import { Spinner } from './ui'

const ICONS = {
  ORDER: Package,
  PAYMENT: Wallet,
  DELIVERY: Truck,
} as const

export default function NotificationBell({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)

  const { data, isLoading, isError } = useNotifications(signedIn)
  const markRead = useMarkRead()
  const markAllRead = useMarkAllRead()

  // Close on an outside click or Escape.
  useEffect(() => {
    if (!open) return
    function onPointerDown(event: MouseEvent) {
      if (!panelRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  if (!signedIn) return null

  const unread = data?.unread_count ?? 0
  const items = data?.notifications ?? []

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        className="relative grid h-10 w-10 place-items-center rounded-full text-slate transition hover:bg-sand hover:text-ink"
      >
        <Bell className="h-5 w-5" aria-hidden />
        {unread > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-carrot px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-[22rem] origin-top-right animate-fade-up overflow-hidden rounded-card border border-hairline bg-surface shadow-lift">
          <header className="flex items-center justify-between border-b border-hairline bg-sand px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-ink">Notifications</p>
              <p className="text-[11px] text-slate">
                {unread > 0 ? `${unread} unread` : 'All caught up'}
              </p>
            </div>
            {unread > 0 ? (
              <button
                type="button"
                onClick={() => markAllRead.mutate()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-carrot-dark hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden />
                Mark all read
              </button>
            ) : null}
          </header>

          <div className="max-h-[26rem] overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate">
                <Spinner className="h-4 w-4" />
                Loading
              </div>
            ) : isError ? (
              /* The notification service may be stopped - that is a demo, not
                 a crash. Say so plainly and leave the rest of the site alone. */
              <p className="px-4 py-10 text-center text-sm text-slate">
                Notifications are unavailable right now.
                <br />
                <span className="text-xs">
                  Everything else still works, including placing orders.
                </span>
              </p>
            ) : items.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-slate">
                Nothing yet. Place an order and updates will appear here.
              </p>
            ) : (
              <ul>
                {items.map((item) => (
                  <Row key={item.id} item={item} onRead={() => markRead.mutate(item.id)} />
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function Row({ item, onRead }: { item: Notification; onRead: () => void }) {
  const Icon = ICONS[item.category] ?? Package
  return (
    <li className={`border-b border-hairline last:border-b-0 ${item.is_read ? '' : 'bg-carrot-light/40'}`}>
      <button
        type="button"
        onClick={() => {
          if (!item.is_read) onRead()
        }}
        className="flex w-full gap-3 px-4 py-3 text-left transition hover:bg-sand"
      >
        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface text-carrot-dark">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate text-sm font-semibold text-ink">{item.title}</span>
            <span className="shrink-0 text-[11px] text-slate">{timeAgo(item.created_at)}</span>
          </span>
          <span className="mt-0.5 block text-xs leading-relaxed text-slate">{item.body}</span>
        </span>
        {!item.is_read ? (
          <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-carrot" aria-label="Unread" />
        ) : null}
      </button>
    </li>
  )
}
