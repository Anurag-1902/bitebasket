import { Pencil, Plus, Store, Trash2, Utensils, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import FoodArt, { type FoodKey } from '../../components/FoodArt'
import { ErrorNote, Field, LoadingBlock, RatingBadge, Spinner } from '../../components/ui'
import {
  useAdminRestaurants,
  useDeleteRestaurant,
  useSaveRestaurant,
} from '../../hooks/useAdmin'
import { errorMessage } from '../../lib/api'
import { rupees } from '../../lib/format'
import type { Restaurant, RestaurantInput } from '../../types'

const IMAGE_KEYS: FoodKey[] = [
  'thali', 'dosa', 'biryani', 'curry', 'pizza', 'burger', 'noodles',
  'dessert', 'beverage', 'salad', 'fries', 'kebab', 'roll', 'icecream', 'soup',
]

const BLANK: RestaurantInput = {
  name: '',
  description: '',
  cuisine: '',
  area: 'Bengaluru',
  image_key: 'thali',
  rating: '4.0',
  rating_count: 0,
  delivery_fee: '25',
  delivery_minutes: 30,
  price_for_two: '400',
  is_active: true,
}

export default function AdminRestaurants() {
  const restaurants = useAdminRestaurants()
  const save = useSaveRestaurant()
  const remove = useDeleteRestaurant()

  const [editing, setEditing] = useState<Restaurant | null>(null)
  const [draft, setDraft] = useState<RestaurantInput>(BLANK)
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState<string | null>(null)

  function startCreate() {
    setEditing(null)
    setDraft(BLANK)
    setOpen(true)
  }

  function startEdit(restaurant: Restaurant) {
    setEditing(restaurant)
    setDraft({
      name: restaurant.name,
      description: restaurant.description,
      cuisine: restaurant.cuisine,
      area: restaurant.area,
      image_key: restaurant.image_key,
      rating: restaurant.rating,
      rating_count: restaurant.rating_count,
      delivery_fee: restaurant.delivery_fee,
      delivery_minutes: restaurant.delivery_minutes,
      price_for_two: restaurant.price_for_two,
      is_active: restaurant.is_active,
    })
    setOpen(true)
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    await save.mutateAsync({ id: editing?.id, input: draft })
    setOpen(false)
    setEditing(null)
  }

  if (restaurants.isLoading) return <LoadingBlock label="Loading the catalogue" />

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="section-title text-2xl">Restaurants</h1>
          <p className="section-subtitle">
            {restaurants.data?.length ?? 0} in the catalogue. Writes go to the
            restaurant service, which checks the administrator role itself.
          </p>
        </div>
        <button type="button" onClick={startCreate} className="btn-primary btn-sm">
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Add restaurant
        </button>
      </header>

      {restaurants.isError ? <ErrorNote message={errorMessage(restaurants.error)} /> : null}
      {remove.isError ? <ErrorNote message={errorMessage(remove.error)} /> : null}

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {(restaurants.data ?? []).map((restaurant) => (
          <article key={restaurant.id} className="card overflow-hidden">
            <div className="relative h-32 bg-sand">
              <FoodArt imageKey={restaurant.image_key} name={restaurant.name} />
              {!restaurant.is_active ? (
                <span className="absolute left-3 top-3 pill bg-surface text-chilli">Closed</span>
              ) : null}
            </div>

            <div className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate font-display text-base font-semibold text-ink">
                    {restaurant.name}
                  </h2>
                  <p className="truncate text-xs text-slate">
                    {restaurant.cuisine} · {restaurant.area}
                  </p>
                </div>
                <RatingBadge value={restaurant.rating} size="sm" />
              </div>

              <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-hairline pt-3 text-xs">
                <div>
                  <dt className="text-slate">Fee</dt>
                  <dd className="font-medium text-ink">{rupees(restaurant.delivery_fee)}</dd>
                </div>
                <div>
                  <dt className="text-slate">Time</dt>
                  <dd className="font-medium text-ink">{restaurant.delivery_minutes}m</dd>
                </div>
                <div>
                  <dt className="text-slate">For two</dt>
                  <dd className="font-medium text-ink">{rupees(restaurant.price_for_two)}</dd>
                </div>
              </dl>

              <div className="mt-4 flex flex-wrap gap-2">
                <Link to={`/admin/restaurants/${restaurant.id}`} className="btn-secondary btn-sm">
                  <Utensils className="h-3.5 w-3.5" aria-hidden />
                  Menu
                </Link>
                <button
                  type="button"
                  onClick={() => startEdit(restaurant)}
                  className="btn-ghost btn-sm"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden />
                  Edit
                </button>

                {confirming === restaurant.id ? (
                  <span className="ml-auto flex items-center gap-1">
                    <button
                      type="button"
                      onClick={async () => {
                        await remove.mutateAsync(restaurant.id)
                        setConfirming(null)
                      }}
                      className="btn-danger btn-sm"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirming(null)}
                      className="btn-ghost btn-sm"
                    >
                      No
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirming(restaurant.id)}
                    className="btn-ghost btn-sm ml-auto text-chilli"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </article>
        ))}

        {(restaurants.data?.length ?? 0) === 0 ? (
          <div className="card col-span-full p-12 text-center">
            <Store className="mx-auto h-8 w-8 text-carrot" aria-hidden />
            <p className="mt-3 text-sm text-slate">No restaurants in the catalogue.</p>
          </div>
        ) : null}
      </div>

      {/* ------------------------------ editor ------------------------------ */}
      {open ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-card bg-surface shadow-lift">
            <header className="sticky top-0 flex items-center justify-between border-b border-hairline bg-surface px-6 py-4">
              <h2 className="font-display text-lg font-semibold text-ink">
                {editing ? `Edit ${editing.name}` : 'Add a restaurant'}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="grid h-9 w-9 place-items-center rounded-full text-slate hover:bg-sand"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </header>

            <form onSubmit={submit} className="space-y-5 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name">
                  <input
                    required
                    minLength={2}
                    value={draft.name}
                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                    className="input"
                  />
                </Field>
                <Field label="Cuisine" hint="Comma separated, e.g. South Indian, Breakfast">
                  <input
                    required
                    minLength={2}
                    value={draft.cuisine}
                    onChange={(event) => setDraft({ ...draft, cuisine: event.target.value })}
                    className="input"
                  />
                </Field>
              </div>

              <Field label="Description">
                <textarea
                  rows={3}
                  value={draft.description}
                  onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                  className="input resize-none"
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Area">
                  <input
                    value={draft.area}
                    onChange={(event) => setDraft({ ...draft, area: event.target.value })}
                    className="input"
                  />
                </Field>
                <Field label="Rating" hint="0 to 5">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="5"
                    value={draft.rating}
                    onChange={(event) => setDraft({ ...draft, rating: event.target.value })}
                    className="input"
                  />
                </Field>
                <Field label="Rating count">
                  <input
                    type="number"
                    min="0"
                    value={draft.rating_count}
                    onChange={(event) =>
                      setDraft({ ...draft, rating_count: Number(event.target.value) })
                    }
                    className="input"
                  />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Delivery fee (₹)">
                  <input
                    type="number"
                    min="0"
                    value={draft.delivery_fee}
                    onChange={(event) => setDraft({ ...draft, delivery_fee: event.target.value })}
                    className="input"
                  />
                </Field>
                <Field label="Delivery minutes">
                  <input
                    type="number"
                    min="1"
                    value={draft.delivery_minutes}
                    onChange={(event) =>
                      setDraft({ ...draft, delivery_minutes: Number(event.target.value) })
                    }
                    className="input"
                  />
                </Field>
                <Field label="Price for two (₹)">
                  <input
                    type="number"
                    min="0"
                    value={draft.price_for_two}
                    onChange={(event) => setDraft({ ...draft, price_for_two: event.target.value })}
                    className="input"
                  />
                </Field>
              </div>

              <Field label="Illustration">
                <div className="flex flex-wrap gap-2">
                  {IMAGE_KEYS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setDraft({ ...draft, image_key: key })}
                      aria-pressed={draft.image_key === key}
                      className={`h-14 w-14 overflow-hidden rounded-xl border-2 transition ${
                        draft.image_key === key
                          ? 'border-carrot'
                          : 'border-transparent hover:border-hairline'
                      }`}
                    >
                      <FoodArt imageKey={key} name={key} />
                    </button>
                  ))}
                </div>
              </Field>

              <label className="flex items-center gap-2 text-sm text-slate">
                <input
                  type="checkbox"
                  checked={draft.is_active}
                  onChange={(event) => setDraft({ ...draft, is_active: event.target.checked })}
                  className="h-4 w-4 accent-carrot"
                />
                Accepting orders
              </label>

              {save.isError ? <ErrorNote message={errorMessage(save.error)} /> : null}

              <div className="flex gap-2 border-t border-hairline pt-5">
                <button type="submit" disabled={save.isPending} className="btn-primary">
                  {save.isPending ? <Spinner className="h-4 w-4" /> : null}
                  {editing ? 'Save changes' : 'Create restaurant'}
                </button>
                <button type="button" onClick={() => setOpen(false)} className="btn-ghost">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  )
}
