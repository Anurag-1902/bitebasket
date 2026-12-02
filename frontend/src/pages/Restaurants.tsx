import { Search, SlidersHorizontal, Store, X } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import CategoryStrip from '../components/CategoryStrip'
import FoodArt from '../components/FoodArt'
import RestaurantCard from '../components/RestaurantCard'
import { EmptyState, ErrorNote, RatingBadge, SkeletonGrid, VegMark } from '../components/ui'
import { useCategories, useDishSearch, useRestaurants, type SortKey } from '../hooks/useCatalogue'
import { errorMessage } from '../lib/api'
import { rupees } from '../lib/format'

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'rating', label: 'Rating' },
  { key: 'delivery_time', label: 'Delivery time' },
  { key: 'price', label: 'Price for two' },
  { key: 'name', label: 'Name' },
]

export default function Restaurants() {
  /* Filters live in the URL, not in component state. That way a filtered
     list can be shared, bookmarked, and survives the back button. */
  const [params, setParams] = useSearchParams()

  const search = params.get('search') ?? ''
  const category = params.get('category')
  const sort = (params.get('sort') as SortKey | null) ?? 'rating'

  const filters = useMemo(
    () => ({ search, category: category ?? undefined, sort }),
    [search, category, sort],
  )

  const restaurants = useRestaurants(filters)
  const categories = useCategories()
  const dishes = useDishSearch(search)

  function update(next: Record<string, string | null>) {
    const merged = new URLSearchParams(params)
    for (const [key, value] of Object.entries(next)) {
      if (value === null || value === '') merged.delete(key)
      else merged.set(key, value)
    }
    setParams(merged, { replace: true })
  }

  const activeFilters = [
    search ? { key: 'search', label: `"${search}"` } : null,
    category
      ? {
          key: 'category',
          label: categories.data?.find((item) => item.slug === category)?.name ?? category,
        }
      : null,
  ].filter(Boolean) as { key: string; label: string }[]

  return (
    <div className="shell py-8">
      <header>
        <h1 className="section-title text-2xl">
          {search ? `Results for "${search}"` : 'All restaurants'}
        </h1>
        <p className="section-subtitle">
          {restaurants.data
            ? `${restaurants.data.length} ${restaurants.data.length === 1 ? 'kitchen' : 'kitchens'} in Bengaluru`
            : 'Loading kitchens…'}
        </p>
      </header>

      {/* search box */}
      <form
        className="mt-6"
        onSubmit={(event) => {
          event.preventDefault()
          const value = new FormData(event.currentTarget).get('search')
          update({ search: typeof value === 'string' ? value : null })
        }}
      >
        <div className="relative max-w-xl">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate"
            aria-hidden
          />
          <input
            name="search"
            defaultValue={search}
            key={search}
            placeholder="Search dishes, restaurants or areas"
            aria-label="Search"
            className="input h-11 rounded-full pl-11"
          />
        </div>
      </form>

      {/* categories */}
      <div className="mt-8">
        {categories.data ? (
          <CategoryStrip
            categories={categories.data}
            selected={category}
            onSelect={(slug) => update({ category: slug })}
          />
        ) : null}
      </div>

      {/* sort and active filters */}
      <div className="mt-8 flex flex-wrap items-center gap-3 border-y border-hairline py-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate">
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
          Sort by
        </span>
        {SORTS.map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => update({ sort: option.key })}
            className={`chip ${sort === option.key ? 'chip-active' : ''}`}
          >
            {option.label}
          </button>
        ))}

        {activeFilters.length > 0 ? (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {activeFilters.map((filter) => (
              <button
                key={filter.key}
                type="button"
                onClick={() => update({ [filter.key]: null })}
                className="chip chip-active"
              >
                {filter.label}
                <X className="h-3 w-3" aria-hidden />
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* matching dishes, when the customer searched for food rather than a place */}
      {search.length >= 2 && (dishes.data?.length ?? 0) > 0 ? (
        <section className="mt-8">
          <h2 className="section-title text-lg">Dishes matching "{search}"</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {dishes.data!.slice(0, 6).map((dish) => (
              <Link
                key={dish.id}
                to={`/restaurants/${dish.restaurant_id}`}
                className="card card-hover flex items-center gap-4 p-3"
              >
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-sand">
                  <FoodArt imageKey={dish.image_key} name={dish.name} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <VegMark vegetarian={dish.is_vegetarian} />
                    <h3 className="truncate font-display text-sm font-semibold text-ink">
                      {dish.name}
                    </h3>
                  </div>
                  <p className="truncate text-xs text-slate">{dish.restaurant_name}</p>
                  <p className="mt-1 flex items-center gap-2 text-sm">
                    <span className="font-semibold text-ink">{rupees(dish.price)}</span>
                    <RatingBadge value={dish.restaurant_rating} size="sm" />
                    <span className="text-xs text-slate">{dish.delivery_minutes} min</span>
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* restaurants */}
      <section className="mt-10">
        {restaurants.isLoading ? (
          <SkeletonGrid count={6} />
        ) : restaurants.isError ? (
          <ErrorNote message={errorMessage(restaurants.error)} />
        ) : (restaurants.data?.length ?? 0) === 0 ? (
          <EmptyState
            icon={<Store className="h-8 w-8" />}
            title="Nothing matched that"
            description="Try a different dish, or clear the filters and browse everything."
            action={
              <button type="button" onClick={() => setParams({})} className="btn-primary btn-sm">
                Clear filters
              </button>
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {restaurants.data!.map((restaurant) => (
              <RestaurantCard key={restaurant.id} restaurant={restaurant} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
