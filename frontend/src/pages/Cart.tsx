import { ArrowRight, Info, ShoppingBag, Store, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import FoodArt from '../components/FoodArt'
import { EmptyState, QuantityStepper, VegMark } from '../components/ui'
import { rupees } from '../lib/format'
import { TAX_RATE, useCart } from '../store/cart'

export default function Cart() {
  const navigate = useNavigate()
  const {
    lines,
    restaurantId,
    restaurantName,
    deliveryFee,
    deliveryMinutes,
    setQuantity,
    remove,
    clear,
  } = useCart()

  const subtotal = lines.reduce((total, line) => total + Number(line.price) * line.quantity, 0)
  const fee = lines.length > 0 ? Number(deliveryFee) : 0
  const tax = Math.round(subtotal * TAX_RATE * 100) / 100
  const total = subtotal + fee + tax

  if (lines.length === 0) {
    return (
      <div className="shell py-16">
        <EmptyState
          icon={<ShoppingBag className="h-9 w-9" />}
          title="Your basket is empty"
          description="Find something you fancy and add it here."
          action={
            <Link to="/restaurants" className="btn-primary btn-sm">
              Browse restaurants
            </Link>
          }
        />
      </div>
    )
  }

  return (
    <div className="shell py-8">
      <h1 className="section-title text-2xl">Your basket</h1>
      <p className="section-subtitle">
        From {restaurantName} · about {deliveryMinutes} minutes
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_22rem]">
        {/* ------------------------------ lines ----------------------------- */}
        <div>
          <div className="card divide-y divide-hairline">
            {lines.map((line) => (
              <div key={line.menu_item_id} className="flex items-center gap-4 p-4">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-sand">
                  <FoodArt imageKey={line.image_key} name={line.name} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <VegMark vegetarian={line.is_vegetarian} />
                    <h2 className="truncate font-display text-sm font-semibold text-ink">
                      {line.name}
                    </h2>
                  </div>
                  <p className="mt-0.5 text-xs text-slate">{rupees(line.price)} each</p>
                </div>

                <QuantityStepper
                  quantity={line.quantity}
                  size="sm"
                  onChange={(next) => setQuantity(line.menu_item_id, next)}
                />

                <p className="w-20 shrink-0 text-right text-sm font-semibold text-ink">
                  {rupees(Number(line.price) * line.quantity)}
                </p>

                <button
                  type="button"
                  onClick={() => remove(line.menu_item_id)}
                  aria-label={`Remove ${line.name}`}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-slate transition hover:bg-danger-soft hover:text-chilli"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <Link
              to={restaurantId ? `/restaurants/${restaurantId}` : '/restaurants'}
              className="btn-secondary btn-sm"
            >
              <Store className="h-3.5 w-3.5" aria-hidden />
              Add more from {restaurantName}
            </Link>
            <button type="button" onClick={clear} className="btn-ghost btn-sm">
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              Empty basket
            </button>
          </div>

          <p className="mt-6 flex items-start gap-2 rounded-xl bg-sand px-4 py-3 text-xs leading-relaxed text-slate">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            A basket holds dishes from one restaurant at a time. These prices
            are shown from the menu you browsed; the final bill is recalculated
            by the restaurant service when you place the order, so a price
            change between now and checkout is always applied in your favour
            of accuracy, not from this page.
          </p>
        </div>

        {/* ------------------------------- bill ----------------------------- */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-5">
            <h2 className="font-display text-base font-semibold text-ink">Bill summary</h2>

            <dl className="mt-4 space-y-2.5 text-sm">
              <Row label="Item total" value={rupees(subtotal)} />
              <Row
                label="Delivery fee"
                value={fee === 0 ? 'Free' : rupees(fee)}
                muted={fee === 0}
              />
              <Row label={`GST (${Math.round(TAX_RATE * 100)}%)`} value={rupees(tax)} />
              <div className="border-t border-hairline pt-3">
                <Row label="To pay" value={rupees(total)} strong />
              </div>
            </dl>

            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="btn-primary mt-5 w-full"
            >
              Continue to checkout
              <ArrowRight className="h-4 w-4" aria-hidden />
            </button>

            <p className="mt-3 text-center text-[11px] text-slate">
              You will choose an address and a payment method next.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Row({
  label,
  value,
  strong = false,
  muted = false,
}: {
  label: string
  value: string
  strong?: boolean
  muted?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className={strong ? 'font-semibold text-ink' : 'text-slate'}>{label}</dt>
      <dd
        className={
          strong
            ? 'font-display text-lg font-semibold text-ink'
            : muted
              ? 'font-medium text-leaf'
              : 'font-medium text-ink'
        }
      >
        {value}
      </dd>
    </div>
  )
}
