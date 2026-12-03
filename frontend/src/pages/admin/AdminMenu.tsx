import { ArrowLeft, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import FoodArt, { type FoodKey } from '../../components/FoodArt'
import { ErrorNote, Field, LoadingBlock, Spinner, VegMark } from '../../components/ui'
import { useCategories, useRestaurant } from '../../hooks/useCatalogue'
import { useDeleteMenuItem, useSaveMenuItem, useSetAvailability } from '../../hooks/useAdmin'
import { errorMessage } from '../../lib/api'
import { rupees } from '../../lib/format'
import type { MenuItem, MenuItemInput } from '../../types'

const IMAGE_KEYS: FoodKey[] = [
  'thali', 'dosa', 'biryani', 'curry', 'pizza', 'burger', 'noodles',
  'dessert', 'beverage', 'salad', 'fries', 'kebab', 'roll', 'icecream', 'soup',
]

const BLANK: MenuItemInput = {
  name: '',
  description: '',
  price: '100',
  category_id: null,
  image_key: 'thali',
  is_vegetarian: true,
  is_available: true,
  is_bestseller: false,
}

export default function AdminMenu() {
  const { restaurantId = '' } = useParams()
  const restaurant = useRestaurant(restaurantId)
  const categories = useCategories()
  const save = useSaveMenuItem()
  const setAvailability = useSetAvailability()
  const remove = useDeleteMenuItem()

  const [editing, setEditing] = useState<MenuItem | null>(null)
  const [draft, setDraft] = useState<MenuItemInput>(BLANK)
  const [open, setOpen] = useState(false)

  if (restaurant.isLoading) return <LoadingBlock label="Loading the menu" />
  if (restaurant.isError || !restaurant.data) {
    return <ErrorNote message={errorMessage(restaurant.error, 'Restaurant not found.')} />
  }

  const items = restaurant.data.menu.flatMap((section) => section.items)

  function startCreate() {
    setEditing(null)
    setDraft({ ...BLANK, category_id: categories.data?.[0]?.id ?? null })
    setOpen(true)
  }

  function startEdit(item: MenuItem) {
    setEditing(item)
    setDraft({
      name: item.name,
      description: item.description,
      price: item.price,
      category_id: item.category_id,
      image_key: item.image_key,
      is_vegetarian: item.is_vegetarian,
      is_available: item.is_available,
      is_bestseller: item.is_bestseller,
    })
    setOpen(true)
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    await save.mutateAsync({ restaurantId, itemId: editing?.id, input: draft })
    setOpen(false)
    setEditing(null)
  }

  return (
    <div className="space-y-6">
      <Link to="/admin/restaurants" className="btn-ghost btn-sm -ml-3">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        All restaurants
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="section-title text-2xl">{restaurant.data.name}</h1>
          <p className="section-subtitle">
            {items.length} dishes · {items.filter((item) => !item.is_available).length} out of
            stock
          </p>
        </div>
        <button type="button" onClick={startCreate} className="btn-primary btn-sm">
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Add dish
        </button>
      </header>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Dish</th>
              <th>Category</th>
              <th className="text-right">Price</th>
              <th>Available</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {restaurant.data.menu.map((section) =>
              section.items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-sand">
                        <FoodArt imageKey={item.image_key} name={item.name} />
                      </div>
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 font-medium">
                          <VegMark vegetarian={item.is_vegetarian} />
                          {item.name}
                          {item.is_bestseller ? (
                            <span className="pill bg-carrot-light text-carrot-dark">Best</span>
                          ) : null}
                        </p>
                        <p className="max-w-sm truncate text-xs text-slate">
                          {item.description || '—'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="text-sm text-slate">{section.category}</td>
                  <td className="text-right font-medium">{rupees(item.price)}</td>
                  <td>
                    {/* Toggling availability is the quickest thing to show
                        live: flip it here, then reload the customer page. */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.is_available}
                      onClick={() =>
                        setAvailability.mutate({
                          itemId: item.id,
                          isAvailable: !item.is_available,
                          restaurantId,
                        })
                      }
                      className={`relative h-6 w-11 rounded-full transition ${
                        item.is_available ? 'bg-leaf' : 'bg-hairline'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-all ${
                          item.is_available ? 'left-[1.375rem]' : 'left-0.5'
                        }`}
                      />
                    </button>
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        aria-label={`Edit ${item.name}`}
                        className="grid h-8 w-8 place-items-center rounded-full text-slate transition hover:bg-sand hover:text-ink"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => remove.mutate({ itemId: item.id, restaurantId })}
                        aria-label={`Delete ${item.name}`}
                        className="grid h-8 w-8 place-items-center rounded-full text-slate transition hover:bg-danger-soft hover:text-chilli"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </div>
                  </td>
                </tr>
              )),
            )}
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-sm text-slate">
                  This menu is empty. Add the first dish.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {/* ------------------------------ editor ------------------------------ */}
      {open ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-card bg-surface shadow-lift">
            <header className="sticky top-0 flex items-center justify-between border-b border-hairline bg-surface px-6 py-4">
              <h2 className="font-display text-lg font-semibold text-ink">
                {editing ? `Edit ${editing.name}` : 'Add a dish'}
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
              <Field label="Name">
                <input
                  required
                  minLength={2}
                  value={draft.name}
                  onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                  className="input"
                />
              </Field>

              <Field label="Description">
                <textarea
                  rows={2}
                  value={draft.description}
                  onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                  className="input resize-none"
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Price (₹)">
                  <input
                    type="number"
                    required
                    min="1"
                    step="1"
                    value={draft.price}
                    onChange={(event) => setDraft({ ...draft, price: event.target.value })}
                    className="input"
                  />
                </Field>
                <Field label="Category">
                  <select
                    value={draft.category_id ?? ''}
                    onChange={(event) =>
                      setDraft({ ...draft, category_id: event.target.value || null })
                    }
                    className="select"
                  >
                    <option value="">No category</option>
                    {(categories.data ?? []).map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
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

              <div className="flex flex-wrap gap-5 text-sm text-slate">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={draft.is_vegetarian}
                    onChange={(event) =>
                      setDraft({ ...draft, is_vegetarian: event.target.checked })
                    }
                    className="h-4 w-4 accent-leaf"
                  />
                  Vegetarian
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={draft.is_available}
                    onChange={(event) =>
                      setDraft({ ...draft, is_available: event.target.checked })
                    }
                    className="h-4 w-4 accent-carrot"
                  />
                  In stock
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={draft.is_bestseller}
                    onChange={(event) =>
                      setDraft({ ...draft, is_bestseller: event.target.checked })
                    }
                    className="h-4 w-4 accent-carrot"
                  />
                  Bestseller
                </label>
              </div>

              {save.isError ? <ErrorNote message={errorMessage(save.error)} /> : null}

              <div className="flex gap-2 border-t border-hairline pt-5">
                <button type="submit" disabled={save.isPending} className="btn-primary">
                  {save.isPending ? <Spinner className="h-4 w-4" /> : null}
                  {editing ? 'Save changes' : 'Add dish'}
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
