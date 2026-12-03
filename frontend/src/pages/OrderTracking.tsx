import {
  ArrowLeft,
  Ban,
  Bike,
  Clock,
  MapPin,
  Phone,
  RefreshCw,
  Workflow,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'

import FoodArt from '../components/FoodArt'
import StatusTimeline from '../components/StatusTimeline'
import {
  ErrorNote,
  LoadingBlock,
  StatusPill,
  SuccessNote,
  VegMark,
} from '../components/ui'
import { useCancelOrder, useOrder, useOrderSaga } from '../hooks/useOrders'
import { errorMessage } from '../lib/api'
import { dateTime, rupees, statusLabel } from '../lib/format'
import type { Payment } from '../types'

/** Common reasons, offered so the recorded cancel reason is meaningful. */
const CANCEL_REASONS = [
  'Changed my mind',
  'Ordered by mistake',
  'Taking too long',
  'Wrong address or items',
  'Found it cheaper elsewhere',
]

export default function OrderTracking() {
  const { orderId } = useParams()
  const location = useLocation()
  const state = (location.state ?? {}) as { warning?: string | null; payment?: Payment | null }

  const { data: order, isLoading, isError, error, isFetching, refetch } = useOrder(orderId, {
    poll: true,
  })
  const saga = useOrderSaga(orderId)
  const cancel = useCancelOrder()

  const [showSaga, setShowSaga] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)
  // Cancellation fires refunds and releases the rider, so it is deliberately
  // two steps: the button arms a confirmation panel rather than cancelling
  // outright. The reason the customer picks is the one recorded on the order.
  const [confirming, setConfirming] = useState(false)
  const [reason, setReason] = useState(CANCEL_REASONS[0])

  if (isLoading) return <LoadingBlock label="Fetching your order" />

  if (isError || !order) {
    return (
      <div className="shell py-10">
        <ErrorNote message={errorMessage(error, 'That order could not be loaded.')} />
        <Link to="/orders" className="btn-secondary btn-sm mt-4">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          My orders
        </Link>
      </div>
    )
  }

  const cancellable = ['PENDING_PAYMENT', 'CONFIRMED', 'PREPARING'].includes(order.status)
  const settled = ['DELIVERED', 'CANCELLED', 'PAYMENT_FAILED'].includes(order.status)

  async function cancelOrder() {
    setCancelError(null)
    try {
      await cancel.mutateAsync({ orderId: order!.id, reason })
      setConfirming(false)
    } catch (err) {
      setCancelError(errorMessage(err, 'That order could not be cancelled.'))
    }
  }

  return (
    <div className="shell py-8">
      <Link to="/orders" className="btn-ghost btn-sm -ml-3">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        My orders
      </Link>

      <header className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="section-title text-2xl">Order {order.order_number}</h1>
          <p className="section-subtitle">
            {order.restaurant_name} · placed {dateTime(order.placed_at)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <StatusPill status={order.status} />
          {!settled ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate">
              <RefreshCw
                className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-carrot' : ''}`}
                aria-hidden
              />
              Updating every 4s
            </span>
          ) : null}
        </div>
      </header>

      {state.warning ? (
        <div className="mt-5">
          <ErrorNote message={state.warning} />
        </div>
      ) : null}

      {order.status === 'PENDING_PAYMENT' ? (
        <div className="mt-5 rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn">
          Waiting for the payment service to confirm. This page updates on its
          own — the confirmation arrives as an event, not in the response to
          your click.
        </div>
      ) : null}

      {order.status === 'DELIVERED' ? (
        <div className="mt-5">
          <SuccessNote
            message={`Delivered${order.delivered_at ? ` at ${dateTime(order.delivered_at)}` : ''}. We hope it was good.`}
          />
        </div>
      ) : null}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          {/* --------------------------- progress --------------------------- */}
          <section className="card p-5">
            <h2 className="font-display text-base font-semibold text-ink">Progress</h2>

            <div className="mt-6 hidden lg:block">
              <StatusTimeline
                status={order.status}
                history={order.history}
                orientation="horizontal"
              />
            </div>
            <div className="mt-6 lg:hidden">
              <StatusTimeline status={order.status} history={order.history} />
            </div>
          </section>

          {/* --------------------------- rider ----------------------------- */}
          {order.delivery_partner_name ? (
            <section className="card flex flex-wrap items-center gap-4 p-5">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-leaf-light text-leaf">
                <Bike className="h-6 w-6" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate">
                  Delivery partner
                </p>
                <p className="font-display text-base font-semibold text-ink">
                  {order.delivery_partner_name}
                </p>
                {order.delivery_partner_phone ? (
                  <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-slate">
                    <Phone className="h-3.5 w-3.5" aria-hidden />
                    {order.delivery_partner_phone}
                  </p>
                ) : null}
              </div>
              {order.estimated_minutes ? (
                <div className="text-right">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate">
                    Estimated
                  </p>
                  <p className="inline-flex items-center gap-1.5 font-display text-base font-semibold text-ink">
                    <Clock className="h-4 w-4 text-carrot" aria-hidden />
                    {order.estimated_minutes} min
                  </p>
                </div>
              ) : null}
            </section>
          ) : null}

          {/* ---------------------------- items ---------------------------- */}
          <section className="card p-5">
            <h2 className="font-display text-base font-semibold text-ink">
              {order.items.length} {order.items.length === 1 ? 'item' : 'items'}
            </h2>

            <ul className="mt-4 divide-y divide-hairline">
              {order.items.map((item) => (
                <li key={item.menu_item_id} className="flex items-center gap-4 py-3">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-sand">
                    <FoodArt imageKey={item.image_key} name={item.name} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <VegMark vegetarian={item.is_vegetarian} />
                      <p className="truncate text-sm font-semibold text-ink">{item.name}</p>
                    </div>
                    <p className="text-xs text-slate">
                      {rupees(item.unit_price)} × {item.quantity}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-ink">
                    {rupees(item.line_total)}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          {/* ---------------------------- saga ----------------------------- */}
          <section className="card p-5">
            <button
              type="button"
              onClick={() => setShowSaga((value) => !value)}
              className="flex w-full items-center justify-between gap-3 text-left"
            >
              <span>
                <span className="inline-flex items-center gap-2 font-display text-base font-semibold text-ink">
                  <Workflow className="h-4 w-4 text-carrot" aria-hidden />
                  Saga routing slip
                </span>
                <span className="mt-0.5 block text-xs text-slate">
                  Every step of this order's distributed transaction, and
                  whether it has been compensated.
                </span>
              </span>
              <span className="shrink-0 text-xs font-semibold text-carrot-dark">
                {showSaga ? 'Hide' : 'Show'}
              </span>
            </button>

            {showSaga ? (
              <div className="mt-4 overflow-x-auto">
                <table className="table min-w-[560px]">
                  <thead>
                    <tr>
                      <th>Step</th>
                      <th>State</th>
                      <th>Compensating action</th>
                      <th>Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(saga.data ?? []).map((step, index) => (
                      <tr key={`${step.step}-${index}`}>
                        <td className="font-mono text-xs">{step.step}</td>
                        <td>
                          <span
                            className={`pill ${
                              step.status === 'DONE'
                                ? 'bg-leaf-light text-leaf'
                                : step.status === 'COMPENSATED'
                                  ? 'bg-warn-soft text-warn'
                                  : step.status === 'FAILED'
                                    ? 'bg-danger-soft text-chilli'
                                    : 'bg-sand text-slate'
                            }`}
                          >
                            {step.status.toLowerCase()}
                          </span>
                        </td>
                        <td className="text-xs text-slate">
                          {step.compensation || 'nothing to undo'}
                        </td>
                        <td className="text-xs text-slate">{step.detail || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {(saga.data?.length ?? 0) === 0 ? (
                  <p className="py-4 text-center text-sm text-slate">No steps recorded.</p>
                ) : null}
              </div>
            ) : null}
          </section>
        </div>

        {/* ----------------------------- aside ----------------------------- */}
        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <div className="card p-5">
            <h2 className="font-display text-base font-semibold text-ink">Bill</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate">Item total</dt>
                <dd className="font-medium text-ink">{rupees(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate">Delivery fee</dt>
                <dd className="font-medium text-ink">{rupees(order.delivery_fee)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate">GST</dt>
                <dd className="font-medium text-ink">{rupees(order.tax)}</dd>
              </div>
              <div className="flex items-center justify-between border-t border-hairline pt-3">
                <dt className="font-semibold text-ink">Total</dt>
                <dd className="font-display text-lg font-semibold text-ink">
                  {rupees(order.total)}
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex items-center justify-between border-t border-hairline pt-4 text-sm">
              <span className="text-slate">
                {order.payment_method === 'COD' ? 'Cash on delivery' : 'Paid online'}
              </span>
              <StatusPill status={order.payment_status} />
            </div>
          </div>

          <div className="card p-5">
            <h2 className="inline-flex items-center gap-2 font-display text-base font-semibold text-ink">
              <MapPin className="h-4 w-4 text-carrot" aria-hidden />
              Delivering to
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate">{order.delivery_address}</p>
          </div>

          {order.cancel_reason ? (
            <div className="card p-5">
              <h2 className="font-display text-base font-semibold text-ink">
                Why it did not go through
              </h2>
              <p className="mt-2 text-sm text-slate">{order.cancel_reason}</p>
            </div>
          ) : null}

          {cancellable ? (
            <div className="card p-5">
              {cancelError ? <ErrorNote message={cancelError} className="mb-3" /> : null}

              {confirming ? (
                <div className="animate-fade-up">
                  <p className="text-sm font-semibold text-ink">Cancel this order?</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate">
                    This runs the saga's compensations: an online payment is refunded
                    and the rider is released. It cannot be undone.
                  </p>

                  <label className="label mt-4" htmlFor="cancel-reason">
                    Reason
                  </label>
                  <select
                    id="cancel-reason"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    className="select"
                    disabled={cancel.isPending}
                  >
                    {CANCEL_REASONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>

                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={cancelOrder}
                      disabled={cancel.isPending}
                      className="btn-danger flex-1"
                    >
                      <Ban className="h-4 w-4" aria-hidden />
                      {cancel.isPending ? 'Cancelling…' : 'Yes, cancel'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirming(false)}
                      disabled={cancel.isPending}
                      className="btn-secondary"
                    >
                      Keep order
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setCancelError(null)
                      setConfirming(true)
                    }}
                    className="btn-danger w-full"
                  >
                    <Ban className="h-4 w-4" aria-hidden />
                    Cancel this order
                  </button>
                  <p className="mt-2 text-center text-[11px] leading-relaxed text-slate">
                    Still cancellable while the order is pending, confirmed or being
                    prepared — not once it is out for delivery.
                  </p>
                </>
              )}
            </div>
          ) : (
            <div className="card p-5 text-center">
              <p className="text-sm text-slate">
                This order is {statusLabel(order.status).toLowerCase()} and can no longer
                be cancelled.
              </p>
              <button type="button" onClick={() => void refetch()} className="btn-ghost btn-sm mt-3">
                <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                Refresh
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
