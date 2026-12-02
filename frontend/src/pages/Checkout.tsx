import {
  Banknote,
  CreditCard,
  FlaskConical,
  Home,
  Loader2,
  MapPin,
  Plus,
  ShieldCheck,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { ErrorNote, Field, Spinner, VegMark } from '../components/ui'
import { useCheckout } from '../hooks/useOrders'
import { useAddresses, useSaveAddress } from '../hooks/useProfile'
import { errorMessage } from '../lib/api'
import { rupees } from '../lib/format'
import { TAX_RATE, useCart } from '../store/cart'
import type { AddressInput, PaymentMethod } from '../types'

const BLANK: AddressInput = {
  label: 'Home',
  line1: '',
  landmark: '',
  city: 'Bengaluru',
  pincode: '',
  is_default: false,
}

export default function Checkout() {
  const navigate = useNavigate()
  const cart = useCart()
  const addresses = useAddresses()
  const saveAddress = useSaveAddress()
  const checkout = useCheckout()

  const [addressId, setAddressId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [draft, setDraft] = useState<AddressInput>(BLANK)
  const [method, setMethod] = useState<PaymentMethod>('ONLINE')
  const [forceOutcome, setForceOutcome] = useState<'success' | 'failure' | ''>('')
  const [failure, setFailure] = useState<string | null>(null)

  const subtotal = cart.lines.reduce(
    (total, line) => total + Number(line.price) * line.quantity,
    0,
  )
  const fee = Number(cart.deliveryFee)
  const tax = Math.round(subtotal * TAX_RATE * 100) / 100
  const total = subtotal + fee + tax

  // Preselect the default address once they load.
  useEffect(() => {
    if (addressId || !addresses.data?.length) return
    const preferred = addresses.data.find((item) => item.is_default) ?? addresses.data[0]
    setAddressId(preferred.id)
  }, [addresses.data, addressId])

  // An empty basket has nothing to check out.
  useEffect(() => {
    if (cart.lines.length === 0) navigate('/cart', { replace: true })
  }, [cart.lines.length, navigate])

  const selected = addresses.data?.find((item) => item.id === addressId) ?? null

  async function addAddress(event: React.FormEvent) {
    event.preventDefault()
    const created = await saveAddress.mutateAsync({ input: draft })
    setAddressId(created.id)
    setDraft(BLANK)
    setShowForm(false)
  }

  async function placeOrder() {
    if (!selected || !cart.restaurantId) return
    setFailure(null)

    const address = [selected.line1, selected.landmark, selected.city, selected.pincode]
      .filter(Boolean)
      .join(', ')

    try {
      const result = await checkout.mutateAsync({
        restaurant_id: cart.restaurantId,
        items: cart.lines.map((line) => ({
          menu_item_id: line.menu_item_id,
          quantity: line.quantity,
        })),
        delivery_address: address,
        payment_method: method,
        force_outcome: forceOutcome || null,
      })

      // The order exists either way, so the basket has done its job.
      cart.clear()
      navigate(`/orders/${result.order.id}`, {
        state: { warning: result.warning, payment: result.payment },
      })
    } catch (error) {
      setFailure(errorMessage(error, 'Your order could not be placed.'))
    }
  }

  return (
    <div className="shell py-8">
      <h1 className="section-title text-2xl">Checkout</h1>
      <p className="section-subtitle">
        {cart.lines.length} {cart.lines.length === 1 ? 'item' : 'items'} from{' '}
        {cart.restaurantName}
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          {/* --------------------------- address --------------------------- */}
          <section className="card p-5">
            <header className="flex items-center justify-between gap-3">
              <h2 className="inline-flex items-center gap-2 font-display text-base font-semibold text-ink">
                <MapPin className="h-4 w-4 text-carrot" aria-hidden />
                Delivery address
              </h2>
              {!showForm ? (
                <button
                  type="button"
                  onClick={() => setShowForm(true)}
                  className="btn-ghost btn-sm"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                  Add new
                </button>
              ) : null}
            </header>

            {addresses.isLoading ? (
              <div className="flex items-center gap-2 py-6 text-sm text-slate">
                <Spinner className="h-4 w-4" />
                Loading your addresses
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {(addresses.data ?? []).map((address) => (
                  <label
                    key={address.id}
                    className={`flex cursor-pointer gap-3 rounded-xl border p-4 transition ${
                      addressId === address.id
                        ? 'border-carrot bg-carrot-light/50'
                        : 'border-hairline hover:border-carrot/40'
                    }`}
                  >
                    <input
                      type="radio"
                      name="address"
                      checked={addressId === address.id}
                      onChange={() => setAddressId(address.id)}
                      className="mt-1 h-4 w-4 accent-carrot"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-ink">{address.label}</span>
                        {address.is_default ? (
                          <span className="pill bg-leaf-light text-leaf">Default</span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block text-sm text-slate">
                        {address.line1}
                        {address.landmark ? `, ${address.landmark}` : ''}
                      </span>
                      <span className="block text-sm text-slate">
                        {address.city} {address.pincode}
                      </span>
                    </span>
                  </label>
                ))}

                {(addresses.data?.length ?? 0) === 0 && !showForm ? (
                  <p className="rounded-xl bg-sand px-4 py-6 text-center text-sm text-slate">
                    No saved addresses yet. Add one to continue.
                  </p>
                ) : null}
              </div>
            )}

            {showForm ? (
              <form onSubmit={addAddress} className="mt-4 space-y-4 rounded-xl bg-sand p-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Label">
                    <input
                      required
                      value={draft.label}
                      onChange={(event) => setDraft({ ...draft, label: event.target.value })}
                      placeholder="Home, Work, Hostel"
                      className="input"
                    />
                  </Field>
                  <Field label="Pincode">
                    <input
                      required
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      value={draft.pincode}
                      onChange={(event) => setDraft({ ...draft, pincode: event.target.value })}
                      placeholder="560011"
                      className="input"
                    />
                  </Field>
                </div>
                <Field label="Address">
                  <input
                    required
                    minLength={5}
                    value={draft.line1}
                    onChange={(event) => setDraft({ ...draft, line1: event.target.value })}
                    placeholder="Flat, building, street, area"
                    className="input"
                  />
                </Field>
                <Field label="Landmark" hint="Optional, but it helps the rider.">
                  <input
                    value={draft.landmark ?? ''}
                    onChange={(event) => setDraft({ ...draft, landmark: event.target.value })}
                    placeholder="Near the bus stop"
                    className="input"
                  />
                </Field>

                <label className="flex items-center gap-2 text-sm text-slate">
                  <input
                    type="checkbox"
                    checked={draft.is_default}
                    onChange={(event) => setDraft({ ...draft, is_default: event.target.checked })}
                    className="h-4 w-4 accent-carrot"
                  />
                  Make this my default address
                </label>

                {saveAddress.isError ? (
                  <ErrorNote message={errorMessage(saveAddress.error)} />
                ) : null}

                <div className="flex gap-2">
                  <button type="submit" disabled={saveAddress.isPending} className="btn-primary btn-sm">
                    {saveAddress.isPending ? <Spinner className="h-3.5 w-3.5" /> : null}
                    Save address
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowForm(false)
                      setDraft(BLANK)
                    }}
                    className="btn-ghost btn-sm"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : null}
          </section>

          {/* --------------------------- payment --------------------------- */}
          <section className="card p-5">
            <h2 className="font-display text-base font-semibold text-ink">Payment method</h2>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <MethodCard
                selected={method === 'ONLINE'}
                onSelect={() => setMethod('ONLINE')}
                icon={<CreditCard className="h-5 w-5" aria-hidden />}
                title="Pay online"
                body="Simulated instantly. No card details are requested."
              />
              <MethodCard
                selected={method === 'COD'}
                onSelect={() => setMethod('COD')}
                icon={<Banknote className="h-5 w-5" aria-hidden />}
                title="Cash on delivery"
                body="Order is confirmed now, you pay the rider at the door."
              />
            </div>

            <p className="mt-4 flex items-start gap-2 rounded-xl bg-leaf-light px-4 py-3 text-xs leading-relaxed text-leaf">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              This is an academic project with a simulated payment service. No
              card, UPI or bank details are ever asked for or stored.
            </p>

            {/* Demo control, deliberately visible rather than hidden in an
                env var: an evaluator can force the failure path on the spot. */}
            {method === 'ONLINE' ? (
              <div className="mt-4 rounded-xl border border-dashed border-hairline p-4">
                <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate">
                  <FlaskConical className="h-3.5 w-3.5" aria-hidden />
                  Demonstration control
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate">
                  Force the simulated gateway's outcome, to show the saga
                  compensating when a payment is declined.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {[
                    { value: '', label: 'Random (85% success)' },
                    { value: 'success', label: 'Force success' },
                    { value: 'failure', label: 'Force failure' },
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setForceOutcome(option.value as typeof forceOutcome)}
                      className={`chip ${forceOutcome === option.value ? 'chip-active' : ''}`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        </div>

        {/* ---------------------------- summary ---------------------------- */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-5">
            <h2 className="font-display text-base font-semibold text-ink">Order summary</h2>

            <ul className="mt-4 space-y-2.5">
              {cart.lines.map((line) => (
                <li key={line.menu_item_id} className="flex items-start gap-2 text-sm">
                  <VegMark vegetarian={line.is_vegetarian} />
                  <span className="min-w-0 flex-1 truncate text-slate">
                    {line.name}
                    <span className="text-ink"> × {line.quantity}</span>
                  </span>
                  <span className="shrink-0 font-medium text-ink">
                    {rupees(Number(line.price) * line.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2 border-t border-hairline pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate">Item total</dt>
                <dd className="font-medium text-ink">{rupees(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate">Delivery fee</dt>
                <dd className="font-medium text-ink">{rupees(fee)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate">GST ({Math.round(TAX_RATE * 100)}%)</dt>
                <dd className="font-medium text-ink">{rupees(tax)}</dd>
              </div>
              <div className="flex items-center justify-between border-t border-hairline pt-3">
                <dt className="font-semibold text-ink">To pay</dt>
                <dd className="font-display text-lg font-semibold text-ink">{rupees(total)}</dd>
              </div>
            </dl>

            {failure ? (
              <div className="mt-4">
                <ErrorNote message={failure} />
              </div>
            ) : null}

            <button
              type="button"
              onClick={placeOrder}
              disabled={!selected || checkout.isPending}
              className="btn-primary mt-5 w-full"
            >
              {checkout.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  Placing your order
                </>
              ) : method === 'COD' ? (
                `Place order · ${rupees(total)}`
              ) : (
                `Pay ${rupees(total)}`
              )}
            </button>

            {!selected ? (
              <p className="mt-3 text-center text-[11px] text-slate">
                Choose a delivery address to continue.
              </p>
            ) : null}

            <Link to="/cart" className="btn-ghost btn-sm mt-2 w-full">
              <Home className="h-3.5 w-3.5" aria-hidden />
              Back to basket
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}

function MethodCard({
  selected,
  onSelect,
  icon,
  title,
  body,
}: {
  selected: boolean
  onSelect: () => void
  icon: React.ReactNode
  title: string
  body: string
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`rounded-xl border p-4 text-left transition ${
        selected ? 'border-carrot bg-carrot-light/50' : 'border-hairline hover:border-carrot/40'
      }`}
    >
      <span className={`inline-grid h-9 w-9 place-items-center rounded-lg ${
        selected ? 'bg-carrot text-white' : 'bg-sand text-slate'
      }`}>
        {icon}
      </span>
      <span className="mt-3 block text-sm font-semibold text-ink">{title}</span>
      <span className="mt-0.5 block text-xs leading-relaxed text-slate">{body}</span>
    </button>
  )
}
