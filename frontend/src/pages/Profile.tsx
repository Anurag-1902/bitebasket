import { Check, Home, LogOut, MapPin, Pencil, Plus, Trash2, User } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { ErrorNote, Field, Spinner, StatusPill, SuccessNote } from '../components/ui'
import { useMyOrders } from '../hooks/useOrders'
import {
  useAddresses,
  useDeleteAddress,
  useSaveAddress,
  useUpdateProfile,
} from '../hooks/useProfile'
import { errorMessage } from '../lib/api'
import { dateTime, rupees } from '../lib/format'
import { useAuth } from '../store/auth'
import type { Address, AddressInput } from '../types'

const BLANK: AddressInput = {
  label: 'Home',
  line1: '',
  landmark: '',
  city: 'Bengaluru',
  pincode: '',
  is_default: false,
}

export default function Profile() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const addresses = useAddresses()
  const saveAddress = useSaveAddress()
  const deleteAddress = useDeleteAddress()
  const updateProfile = useUpdateProfile()
  const orders = useMyOrders()

  const [editing, setEditing] = useState<Address | null>(null)
  const [draft, setDraft] = useState<AddressInput>(BLANK)
  const [showForm, setShowForm] = useState(false)
  const [profileDraft, setProfileDraft] = useState({
    full_name: user?.full_name ?? '',
    phone: user?.phone ?? '',
  })
  const [saved, setSaved] = useState(false)

  if (!user) return null

  async function submitAddress(event: React.FormEvent) {
    event.preventDefault()
    await saveAddress.mutateAsync({ id: editing?.id, input: draft })
    setShowForm(false)
    setEditing(null)
    setDraft(BLANK)
  }

  async function submitProfile(event: React.FormEvent) {
    event.preventDefault()
    await updateProfile.mutateAsync(profileDraft)
    await useAuth.getState().restore()
    setSaved(true)
    setTimeout(() => setSaved(false), 4000)
  }

  const recent = (orders.data ?? []).slice(0, 5)

  return (
    <div className="shell py-8">
      <h1 className="section-title text-2xl">My profile</h1>
      <p className="section-subtitle">Your details, addresses and recent orders.</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[20rem_1fr]">
        {/* ----------------------------- identity ---------------------------- */}
        <aside className="space-y-6">
          <div className="card p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-carrot-light font-display text-xl font-bold text-carrot-dark">
                {user.full_name.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-base font-semibold text-ink">
                  {user.full_name}
                </p>
                <p className="truncate text-sm text-slate">{user.email}</p>
                {user.role === 'ADMIN' ? (
                  <span className="pill mt-1.5 bg-carrot-light text-carrot-dark">
                    Administrator
                  </span>
                ) : null}
              </div>
            </div>

            <dl className="mt-5 space-y-2 border-t border-hairline pt-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate">Phone</dt>
                <dd className="text-ink">{user.phone ?? 'Not added'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate">Member since</dt>
                <dd className="text-ink">{dateTime(user.created_at)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate">Orders placed</dt>
                <dd className="text-ink">{orders.data?.length ?? 0}</dd>
              </div>
            </dl>

            {user.role === 'ADMIN' ? (
              <Link to="/admin" className="btn-secondary btn-sm mt-4 w-full">
                Open admin dashboard
              </Link>
            ) : null}

            <button
              type="button"
              onClick={() => {
                logout()
                navigate('/')
              }}
              className="btn-danger btn-sm mt-2 w-full"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden />
              Sign out
            </button>
          </div>

          <form onSubmit={submitProfile} className="card space-y-4 p-5">
            <h2 className="inline-flex items-center gap-2 font-display text-base font-semibold text-ink">
              <User className="h-4 w-4 text-carrot" aria-hidden />
              Personal information
            </h2>

            <Field label="Full name">
              <input
                required
                minLength={2}
                value={profileDraft.full_name}
                onChange={(event) =>
                  setProfileDraft({ ...profileDraft, full_name: event.target.value })
                }
                className="input"
              />
            </Field>

            <Field label="Phone">
              <input
                value={profileDraft.phone}
                onChange={(event) =>
                  setProfileDraft({ ...profileDraft, phone: event.target.value })
                }
                placeholder="9845012345"
                className="input"
              />
            </Field>

            {saved ? <SuccessNote message="Your details have been updated." /> : null}
            {updateProfile.isError ? (
              <ErrorNote message={errorMessage(updateProfile.error)} />
            ) : null}

            <button type="submit" disabled={updateProfile.isPending} className="btn-primary btn-sm w-full">
              {updateProfile.isPending ? <Spinner className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" aria-hidden />}
              Save changes
            </button>
          </form>
        </aside>

        {/* ----------------------------- content ---------------------------- */}
        <div className="space-y-8">
          {/* addresses */}
          <section className="card p-5">
            <header className="flex items-center justify-between gap-3">
              <h2 className="inline-flex items-center gap-2 font-display text-base font-semibold text-ink">
                <MapPin className="h-4 w-4 text-carrot" aria-hidden />
                Saved addresses
              </h2>
              {!showForm ? (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(BLANK)
                    setEditing(null)
                    setShowForm(true)
                  }}
                  className="btn-secondary btn-sm"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                  Add address
                </button>
              ) : null}
            </header>

            {addresses.isLoading ? (
              <div className="flex items-center gap-2 py-6 text-sm text-slate">
                <Spinner className="h-4 w-4" />
                Loading
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {(addresses.data ?? []).map((address) => (
                  <div key={address.id} className="rounded-xl border border-hairline p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                          {address.label}
                          {address.is_default ? (
                            <span className="pill bg-leaf-light text-leaf">Default</span>
                          ) : null}
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-slate">
                          {address.line1}
                          {address.landmark ? `, ${address.landmark}` : ''}
                          <br />
                          {address.city} {address.pincode}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${address.label}`}
                          onClick={() => {
                            setEditing(address)
                            setDraft({
                              label: address.label,
                              line1: address.line1,
                              landmark: address.landmark ?? '',
                              city: address.city,
                              pincode: address.pincode,
                              is_default: address.is_default,
                            })
                            setShowForm(true)
                          }}
                          className="grid h-8 w-8 place-items-center rounded-full text-slate transition hover:bg-sand hover:text-ink"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${address.label}`}
                          onClick={() => deleteAddress.mutate(address.id)}
                          className="grid h-8 w-8 place-items-center rounded-full text-slate transition hover:bg-danger-soft hover:text-chilli"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                {(addresses.data?.length ?? 0) === 0 && !showForm ? (
                  <p className="rounded-xl bg-sand px-4 py-8 text-center text-sm text-slate sm:col-span-2">
                    No addresses saved yet.
                  </p>
                ) : null}
              </div>
            )}

            {showForm ? (
              <form onSubmit={submitAddress} className="mt-4 space-y-4 rounded-xl bg-sand p-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Label">
                    <input
                      required
                      value={draft.label}
                      onChange={(event) => setDraft({ ...draft, label: event.target.value })}
                      className="input"
                    />
                  </Field>
                  <Field label="Pincode">
                    <input
                      required
                      inputMode="numeric"
                      value={draft.pincode}
                      onChange={(event) => setDraft({ ...draft, pincode: event.target.value })}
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
                    className="input"
                  />
                </Field>
                <Field label="Landmark">
                  <input
                    value={draft.landmark ?? ''}
                    onChange={(event) => setDraft({ ...draft, landmark: event.target.value })}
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

                {saveAddress.isError ? <ErrorNote message={errorMessage(saveAddress.error)} /> : null}

                <div className="flex gap-2">
                  <button type="submit" disabled={saveAddress.isPending} className="btn-primary btn-sm">
                    {editing ? 'Update address' : 'Save address'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowForm(false)
                      setEditing(null)
                    }}
                    className="btn-ghost btn-sm"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : null}
          </section>

          {/* order history */}
          <section className="card p-5">
            <header className="flex items-center justify-between gap-3">
              <h2 className="inline-flex items-center gap-2 font-display text-base font-semibold text-ink">
                <Home className="h-4 w-4 text-carrot" aria-hidden />
                Recent orders
              </h2>
              <Link to="/orders" className="btn-ghost btn-sm">
                See all
              </Link>
            </header>

            {recent.length === 0 ? (
              <p className="mt-4 rounded-xl bg-sand px-4 py-8 text-center text-sm text-slate">
                No orders yet.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-hairline">
                {recent.map((order) => (
                  <li key={order.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/orders/${order.id}`}
                        className="truncate text-sm font-semibold text-ink hover:text-carrot-dark"
                      >
                        {order.restaurant_name}
                      </Link>
                      <p className="text-xs text-slate">
                        {order.order_number} · {dateTime(order.placed_at)}
                      </p>
                    </div>
                    <StatusPill status={order.status} />
                    <p className="w-20 shrink-0 text-right text-sm font-semibold text-ink">
                      {rupees(order.total)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
