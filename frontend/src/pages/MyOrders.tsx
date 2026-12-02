import { ArrowRight, Package, RefreshCw, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import FoodArt from '../components/FoodArt'
import { EmptyState, ErrorNote, LoadingBlock, StatusPill } from '../components/ui'
import { useRestaurant } from '../hooks/useCatalogue'
import { useMyOrders } from '../hooks/useOrders'
import { errorMessage } from '../lib/api'
import { dateTime, rupees } from '../lib/format'
import { useCart } from '../store/cart'
import type { Order } from '../types'

const LIVE = new Set([
  'PENDING_PAYMENT',
  'CONFIRMED',
  'PREPARING',
  'READY_FOR_PICKUP',
  'OUT_FOR_DELIVERY',
])

export default function MyOrders() {
  const { data: orders, isLoading, isError, error, refetch, isFetching } = useMyOrders()
  const [tab, setTab] = useState<'live' | 'past'>('live')

  if (isLoading) return <LoadingBlock label="Loading your orders" />

  if (isError) {
    return (
      <div className="shell py-10">
        <ErrorNote message={errorMessage(error)} />
      </div>
    )
  }

  const live = (orders ?? []).filter((order) => LIVE.has(order.status))
  const past = (orders ?? []).filter((order) => !LIVE.has(order.status))
  const shown = tab === 'live' ? live : past

  return (
    <div className="shell py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="section-title text-2xl">My orders</h1>
          <p className="section-subtitle">
            {live.length} in progress · {past.length} completed
          </p>
        </div>
        <button type="button" onClick={() => void refetch()} className="btn-secondary btn-sm">
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} aria-hidden />
          Refresh
        </button>
      </header>

      <div className="mt-6 flex gap-2 border-b border-hairline">
        {(['live', 'past'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              tab === key
                ? 'border-carrot text-carrot-dark'
                : 'border-transparent text-slate hover:text-ink'
            }`}
          >
            {key === 'live' ? `Current (${live.length})` : `Previous (${past.length})`}
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-4">
        {shown.length === 0 ? (
          <EmptyState
            icon={<Package className="h-8 w-8" />}
            title={tab === 'live' ? 'Nothing on the way' : 'No past orders yet'}
            description={
              tab === 'live'
                ? 'When you place an order it will appear here while it is being prepared and delivered.'
                : 'Completed and cancelled orders will be listed here.'
            }
            action={
              <Link to="/restaurants" className="btn-primary btn-sm">
                Browse restaurants
              </Link>
            }
          />
        ) : (
          shown.map((order) => <OrderRow key={order.id} order={order} />)
        )}
      </div>
    </div>
  )
}

function OrderRow({ order }: { order: Order }) {
  const navigate = useNavigate()
  const replaceCart = useCart((state) => state.replaceWith)
  /* Reorder needs the restaurant's current delivery fee, which belongs to
     the catalogue, not to the order. So it is fetched rather than guessed. */
  const restaurant = useRestaurant(order.restaurant_id)

  function reorder() {
    if (!restaurant.data) return
    replaceCart(
      order.items.map((item) => ({
        menu_item_id: item.menu_item_id,
        name: item.name,
        price: item.unit_price,
        quantity: item.quantity,
        is_vegetarian: item.is_vegetarian,
        image_key: item.image_key,
      })),
      restaurant.data,
    )
    navigate('/cart')
  }

  return (
    <article className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 gap-4">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-sand">
            <FoodArt imageKey={order.items[0]?.image_key ?? 'thali'} name={order.restaurant_name} />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-ink">
              {order.restaurant_name}
            </h2>
            <p className="text-xs text-slate">
              {order.order_number} · {dateTime(order.placed_at)}
            </p>
            <p className="mt-1.5 truncate text-sm text-slate">
              {order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ')}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <StatusPill status={order.status} />
          <p className="font-display text-base font-semibold text-ink">{rupees(order.total)}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-hairline pt-4">
        <Link to={`/orders/${order.id}`} className="btn-secondary btn-sm">
          {LIVE.has(order.status) ? 'Track order' : 'View details'}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>

        <button
          type="button"
          onClick={reorder}
          disabled={!restaurant.data || !restaurant.data.is_active}
          className="btn-ghost btn-sm"
          title={
            restaurant.data && !restaurant.data.is_active
              ? 'That restaurant is closed right now'
              : 'Put these items back in your basket'
          }
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden />
          Reorder
        </button>

        {order.delivery_partner_name && LIVE.has(order.status) ? (
          <span className="ml-auto text-xs text-slate">
            {order.delivery_partner_name} is delivering
            {order.estimated_minutes ? ` · about ${order.estimated_minutes} min` : ''}
          </span>
        ) : null}
      </div>
    </article>
  )
}
