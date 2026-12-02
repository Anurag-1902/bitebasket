import {
  AlertTriangle,
  Bike,
  IndianRupee,
  Package,
  Store,
  Users,
  Utensils,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { ErrorNote, LoadingBlock, StatTile, StatusPill } from '../../components/ui'
import { useAdminOrders, useDashboard } from '../../hooks/useAdmin'
import { errorMessage } from '../../lib/api'
import { dateTime, rupees, statusLabel } from '../../lib/format'

/* Bar colours, keyed by order status. Deliberately not a chart library:
   eight numbers and a div each is less code than a dependency. */
const BAR_TONES: Record<string, string> = {
  PENDING_PAYMENT: 'bg-amber-400',
  CONFIRMED: 'bg-leaf',
  PREPARING: 'bg-carrot',
  READY_FOR_PICKUP: 'bg-carrot-dark',
  OUT_FOR_DELIVERY: 'bg-sky-500',
  DELIVERED: 'bg-leaf',
  CANCELLED: 'bg-slate',
  PAYMENT_FAILED: 'bg-chilli',
}

export default function Dashboard() {
  const dashboard = useDashboard()
  const recent = useAdminOrders()

  if (dashboard.isLoading) return <LoadingBlock label="Composing the dashboard" />

  if (dashboard.isError) {
    return <ErrorNote message={errorMessage(dashboard.error)} />
  }

  const data = dashboard.data!
  const breakdown = data.orders?.status_breakdown ?? {}
  const maxCount = Math.max(1, ...Object.values(breakdown))
  const recentOrders = (recent.data ?? []).slice(0, 8)

  return (
    <div className="space-y-8">
      <header>
        <h1 className="section-title text-2xl">Dashboard</h1>
        <p className="section-subtitle">
          One request to the gateway; the gateway fans out to five services and
          merges the answers.
        </p>
      </header>

      {/* A service being down degrades the view instead of breaking it. */}
      {data.unavailable.length > 0 ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            <strong className="font-semibold">
              {data.unavailable.join(', ')} did not respond.
            </strong>{' '}
            The tiles below show everything the other services returned. This is
            partial degradation, not an outage.
          </span>
        </div>
      ) : null}

      {/* ----------------------------- tiles ----------------------------- */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Total orders"
          value={data.orders?.total_orders ?? '—'}
          caption={`${data.orders?.active_orders ?? 0} in progress right now`}
          icon={<Package className="h-5 w-5" aria-hidden />}
          tone="accent"
        />
        <StatTile
          label="Revenue collected"
          value={rupees(data.payments?.collected_revenue ?? 0)}
          caption={`${rupees(data.payments?.pending_collection ?? 0)} still to collect on delivery`}
          icon={<IndianRupee className="h-5 w-5" aria-hidden />}
          tone="leaf"
        />
        <StatTile
          label="Restaurants"
          value={data.catalogue?.total_restaurants ?? '—'}
          caption={`${data.catalogue?.total_menu_items ?? 0} dishes on the menus`}
          icon={<Store className="h-5 w-5" aria-hidden />}
        />
        <StatTile
          label="Customers"
          value={data.customers?.total_customers ?? '—'}
          caption={`${data.customers?.customers_this_week ?? 0} joined this week`}
          icon={<Users className="h-5 w-5" aria-hidden />}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Delivered"
          value={data.orders?.delivered_orders ?? '—'}
          caption="Completed end to end"
          icon={<Bike className="h-5 w-5" aria-hidden />}
          tone="leaf"
        />
        <StatTile
          label="Cancelled or failed"
          value={data.orders?.cancelled_orders ?? '—'}
          caption="Each one ran the saga's compensations"
        />
        <StatTile
          label="Delivery partners"
          value={`${data.delivery?.available_partners ?? 0} / ${data.delivery?.total_partners ?? 0}`}
          caption="Free right now, out of the fleet"
          icon={<Bike className="h-5 w-5" aria-hidden />}
        />
        <StatTile
          label="Unavailable dishes"
          value={data.catalogue?.unavailable_menu_items ?? '—'}
          caption="Marked out of stock by an administrator"
          icon={<Utensils className="h-5 w-5" aria-hidden />}
        />
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        {/* -------------------------- recent orders ------------------------ */}
        <section>
          <div className="flex items-end justify-between gap-3">
            <h2 className="section-title text-lg">Recent orders</h2>
            <Link to="/admin/orders" className="btn-ghost btn-sm">
              Manage orders
            </Link>
          </div>

          <div className="table-wrap mt-4">
            <table className="table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Restaurant</th>
                  <th>Status</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <p className="font-medium">{order.order_number}</p>
                      <p className="text-xs text-slate">{dateTime(order.placed_at)}</p>
                    </td>
                    <td className="text-sm">{order.customer_name}</td>
                    <td className="text-sm">{order.restaurant_name}</td>
                    <td>
                      <StatusPill status={order.status} />
                    </td>
                    <td className="text-right font-medium">{rupees(order.total)}</td>
                  </tr>
                ))}
                {recentOrders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate">
                      No orders yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>

        {/* ------------------------ status distribution -------------------- */}
        <section>
          <h2 className="section-title text-lg">Order status</h2>
          <p className="section-subtitle">Straight from the order service.</p>

          <div className="card mt-4 space-y-3 p-5">
            {Object.entries(breakdown).map(([status, count]) => (
              <div key={status}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate">{statusLabel(status)}</span>
                  <span className="font-semibold text-ink">{count}</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-sand">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      BAR_TONES[status] ?? 'bg-slate'
                    }`}
                    style={{ width: `${(count / maxCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
            {Object.keys(breakdown).length === 0 ? (
              <p className="py-6 text-center text-sm text-slate">
                The order service did not respond.
              </p>
            ) : null}
          </div>

          <div className="card mt-5 p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate">
              Payment outcomes
            </h3>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate">Successful</dt>
                <dd className="font-semibold text-leaf">
                  {data.payments?.successful_payments ?? '—'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate">Declined</dt>
                <dd className="font-semibold text-chilli">
                  {data.payments?.failed_payments ?? '—'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate">Refunded</dt>
                <dd className="font-semibold text-ink">
                  {rupees(data.payments?.refunded ?? 0)}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </div>
    </div>
  )
}
