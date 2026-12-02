import { ChefHat, PackageCheck, RefreshCw } from 'lucide-react'
import { useState } from 'react'

import { ErrorNote, LoadingBlock, StatusPill } from '../../components/ui'
import { useAdminOrders, useAdminPayments, useAdvanceKitchen } from '../../hooks/useAdmin'
import { errorMessage } from '../../lib/api'
import { dateTime, rupees } from '../../lib/format'

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'PENDING_PAYMENT', label: 'Awaiting payment' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'PREPARING', label: 'Preparing' },
  { value: 'READY_FOR_PICKUP', label: 'Ready' },
  { value: 'OUT_FOR_DELIVERY', label: 'Out for delivery' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'PAYMENT_FAILED', label: 'Payment failed' },
]

export default function AdminOrders() {
  const [filter, setFilter] = useState('')
  const orders = useAdminOrders(filter)
  const payments = useAdminPayments()
  const advance = useAdvanceKitchen()

  const paymentByOrder = new Map(
    (payments.data ?? []).map((payment) => [payment.order_id, payment]),
  )

  if (orders.isLoading) return <LoadingBlock label="Loading orders" />

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="section-title text-2xl">Orders</h1>
          <p className="section-subtitle">
            Kitchen statuses are set here. Delivery progress is set on the
            Delivery page, because the delivery service owns it.
          </p>
        </div>
        <button type="button" onClick={() => void orders.refetch()} className="btn-secondary btn-sm">
          <RefreshCw
            className={`h-3.5 w-3.5 ${orders.isFetching ? 'animate-spin' : ''}`}
            aria-hidden
          />
          Refresh
        </button>
      </header>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setFilter(option.value)}
            className={`chip ${filter === option.value ? 'chip-active' : ''}`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {orders.isError ? <ErrorNote message={errorMessage(orders.error)} /> : null}
      {advance.isError ? <ErrorNote message={errorMessage(advance.error)} /> : null}

      <div className="table-wrap">
        <table className="table min-w-[980px]">
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Restaurant</th>
              <th>Items</th>
              <th>Payment</th>
              <th>Delivery</th>
              <th>Status</th>
              <th className="text-right">Total</th>
              <th className="text-right">Kitchen</th>
            </tr>
          </thead>
          <tbody>
            {(orders.data ?? []).map((order) => {
              const payment = paymentByOrder.get(order.id)
              return (
                <tr key={order.id}>
                  <td>
                    <p className="font-medium">{order.order_number}</p>
                    <p className="text-xs text-slate">{dateTime(order.placed_at)}</p>
                  </td>
                  <td className="text-sm">{order.customer_name}</td>
                  <td className="text-sm">{order.restaurant_name}</td>
                  <td className="max-w-[14rem] text-xs text-slate">
                    {order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ')}
                  </td>
                  <td>
                    <p className="text-xs text-slate">
                      {order.payment_method === 'COD' ? 'Cash' : 'Online'}
                    </p>
                    <StatusPill status={order.payment_status} />
                    {payment ? (
                      <p className="mt-1 font-mono text-[10px] text-slate">{payment.reference}</p>
                    ) : null}
                  </td>
                  <td className="text-xs">
                    {order.delivery_partner_name ? (
                      <>
                        <p className="font-medium text-ink">{order.delivery_partner_name}</p>
                        <p className="text-slate">{order.estimated_minutes ?? '—'} min</p>
                      </>
                    ) : (
                      <span className="text-slate">Not assigned</span>
                    )}
                  </td>
                  <td>
                    <StatusPill status={order.status} />
                  </td>
                  <td className="text-right font-medium">{rupees(order.total)}</td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      {/* Only the transitions the order service will accept
                          are offered; it rejects anything else with a 409. */}
                      {order.status === 'CONFIRMED' ? (
                        <button
                          type="button"
                          onClick={() =>
                            advance.mutate({ orderId: order.id, status: 'PREPARING' })
                          }
                          className="btn-secondary btn-sm"
                        >
                          <ChefHat className="h-3.5 w-3.5" aria-hidden />
                          Start
                        </button>
                      ) : order.status === 'PREPARING' ? (
                        <button
                          type="button"
                          onClick={() =>
                            advance.mutate({ orderId: order.id, status: 'READY_FOR_PICKUP' })
                          }
                          className="btn-secondary btn-sm"
                        >
                          <PackageCheck className="h-3.5 w-3.5" aria-hidden />
                          Ready
                        </button>
                      ) : (
                        <span className="text-xs text-slate">—</span>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}

            {(orders.data?.length ?? 0) === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-sm text-slate">
                  No orders match that filter.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  )
}
