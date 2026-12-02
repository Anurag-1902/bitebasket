import { Bike, PackageCheck, Phone, RefreshCw, Truck } from 'lucide-react'
import { useState } from 'react'

import { ErrorNote, LoadingBlock, RatingBadge, StatTile, StatusPill } from '../../components/ui'
import { useAdvanceDelivery, useDeliveries, usePartners } from '../../hooks/useAdmin'
import { errorMessage } from '../../lib/api'
import { dateTime } from '../../lib/format'
import type { DeliveryStatus } from '../../types'

/* The delivery service only accepts a move forward, one step at a time.
   Offering exactly those keeps the UI honest about the state machine. */
const NEXT: Partial<Record<DeliveryStatus, { status: DeliveryStatus; label: string }>> = {
  ASSIGNED: { status: 'PICKED_UP', label: 'Mark picked up' },
  PICKED_UP: { status: 'OUT_FOR_DELIVERY', label: 'Mark out for delivery' },
  OUT_FOR_DELIVERY: { status: 'DELIVERED', label: 'Mark delivered' },
}

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'ASSIGNED', label: 'Assigned' },
  { value: 'PICKED_UP', label: 'Picked up' },
  { value: 'OUT_FOR_DELIVERY', label: 'Out for delivery' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

export default function AdminDelivery() {
  const [filter, setFilter] = useState('')
  const partners = usePartners()
  const deliveries = useDeliveries(filter)
  const advance = useAdvanceDelivery()

  if (partners.isLoading || deliveries.isLoading) {
    return <LoadingBlock label="Loading the fleet" />
  }

  const fleet = partners.data ?? []
  const active = fleet.filter((partner) => partner.active_deliveries > 0).length

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="section-title text-2xl">Delivery</h1>
          <p className="section-subtitle">
            Advancing a delivery publishes <code className="font-mono text-xs">delivery.status_updated</code>,
            which the order service consumes to move the order along.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void deliveries.refetch()}
          className="btn-secondary btn-sm"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${deliveries.isFetching ? 'animate-spin' : ''}`}
            aria-hidden
          />
          Refresh
        </button>
      </header>

      {deliveries.isError ? <ErrorNote message={errorMessage(deliveries.error)} /> : null}
      {advance.isError ? <ErrorNote message={errorMessage(advance.error)} /> : null}

      <div className="grid gap-5 sm:grid-cols-3">
        <StatTile
          label="Fleet size"
          value={fleet.length}
          caption={`${active} currently on a run`}
          icon={<Bike className="h-5 w-5" aria-hidden />}
          tone="accent"
        />
        <StatTile
          label="Free partners"
          value={fleet.filter((p) => p.is_active && p.active_deliveries === 0).length}
          caption="Next order goes to the least loaded"
        />
        <StatTile
          label="Deliveries completed"
          value={fleet.reduce((total, partner) => total + partner.total_deliveries, 0)}
          caption="Across the whole fleet"
          icon={<PackageCheck className="h-5 w-5" aria-hidden />}
          tone="leaf"
        />
      </div>

      {/* ------------------------------ fleet ------------------------------ */}
      <section>
        <h2 className="section-title text-lg">Delivery partners</h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {fleet.map((partner) => (
            <article key={partner.id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-carrot-light font-display text-base font-bold text-carrot-dark">
                    {partner.name.charAt(0)}
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-sm font-semibold text-ink">
                      {partner.name}
                    </h3>
                    <p className="inline-flex items-center gap-1 text-xs text-slate">
                      <Phone className="h-3 w-3" aria-hidden />
                      {partner.phone}
                    </p>
                  </div>
                </div>
                <RatingBadge value={partner.rating} size="sm" />
              </div>

              <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-hairline pt-3 text-xs">
                <div>
                  <dt className="text-slate">Vehicle</dt>
                  <dd className="truncate font-medium text-ink">{partner.vehicle}</dd>
                </div>
                <div>
                  <dt className="text-slate">On a run</dt>
                  <dd className="font-medium text-ink">{partner.active_deliveries}</dd>
                </div>
                <div>
                  <dt className="text-slate">Completed</dt>
                  <dd className="font-medium text-ink">{partner.total_deliveries}</dd>
                </div>
              </dl>

              <p className="mt-3 text-xs text-slate">{partner.zone}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ---------------------------- deliveries --------------------------- */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="section-title text-lg">Deliveries</h2>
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
        </div>

        <div className="table-wrap mt-4">
          <table className="table min-w-[880px]">
            <thead>
              <tr>
                <th>Order</th>
                <th>Partner</th>
                <th>Pickup</th>
                <th>Drop</th>
                <th>ETA</th>
                <th>Status</th>
                <th className="text-right">Advance</th>
              </tr>
            </thead>
            <tbody>
              {(deliveries.data ?? []).map((delivery) => {
                const next = NEXT[delivery.status]
                return (
                  <tr key={delivery.id}>
                    <td>
                      <p className="font-medium">{delivery.order_number || '—'}</p>
                      <p className="text-xs text-slate">{dateTime(delivery.assigned_at)}</p>
                    </td>
                    <td className="text-sm">
                      {delivery.partner ? (
                        delivery.partner.name
                      ) : (
                        <span className="text-slate">Unassigned</span>
                      )}
                    </td>
                    <td className="text-sm">{delivery.pickup_name || '—'}</td>
                    <td className="max-w-[16rem] truncate text-xs text-slate">
                      {delivery.drop_address || '—'}
                    </td>
                    <td className="text-sm">{delivery.eta_minutes} min</td>
                    <td>
                      <StatusPill status={delivery.status} />
                    </td>
                    <td className="text-right">
                      {next ? (
                        <button
                          type="button"
                          onClick={() =>
                            advance.mutate({ deliveryId: delivery.id, status: next.status })
                          }
                          disabled={advance.isPending}
                          className="btn-secondary btn-sm"
                        >
                          <Truck className="h-3.5 w-3.5" aria-hidden />
                          {next.label}
                        </button>
                      ) : (
                        <span className="text-xs text-slate">—</span>
                      )}
                    </td>
                  </tr>
                )
              })}

              {(deliveries.data?.length ?? 0) === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-slate">
                    No deliveries yet. Place an order and the delivery service
                    will assign one when it consumes{' '}
                    <code className="font-mono text-xs">order.confirmed</code>.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
