import { ArrowLeft, Bike, Clock, IndianRupee, ShoppingBag, Store } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import DishCard from '../components/DishCard'
import FoodArt from '../components/FoodArt'
import { EmptyState, ErrorNote, LoadingBlock, RatingBadge, SuccessNote } from '../components/ui'
import { useRestaurant } from '../hooks/useCatalogue'
import { errorMessage } from '../lib/api'
import { ratingCount, rupees } from '../lib/format'
import { useCart } from '../store/cart'

export default function RestaurantDetail() {
  const { restaurantId } = useParams()
  const { data: restaurant, isLoading, isError, error } = useRestaurant(restaurantId)

  const cartCount = useCart((state) => state.lines.reduce((n, line) => n + line.quantity, 0))
  const subtotal = useCart((state) =>
    state.lines.reduce((total, line) => total + Number(line.price) * line.quantity, 0),
  )
  const [replacedNotice, setReplacedNotice] = useState<string | null>(null)
  const [activeSection, setActiveSection] = useState<string | null>(null)

  useEffect(() => {
    if (!replacedNotice) return
    const timer = setTimeout(() => setReplacedNotice(null), 6000)
    return () => clearTimeout(timer)
  }, [replacedNotice])

  if (isLoading) return <LoadingBlock label="Opening the menu" />

  if (isError) {
    return (
      <div className="shell py-10">
        <ErrorNote message={errorMessage(error, 'That restaurant could not be loaded.')} />
        <Link to="/restaurants" className="btn-secondary btn-sm mt-4">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Back to restaurants
        </Link>
      </div>
    )
  }

  if (!restaurant) return null

  const sections = restaurant.menu.filter((section) => section.items.length > 0)
  const visible = activeSection
    ? sections.filter((section) => section.category === activeSection)
    : sections

  return (
    <div className="pb-24">
      {/* ----------------------------- banner ----------------------------- */}
      <div className="relative h-56 overflow-hidden bg-sand sm:h-72">
        <FoodArt imageKey={restaurant.image_key} name={restaurant.name} />
        {/* Fixed dark scrim in both themes: white title/subtitle sit on it,
            so it must darken the image regardless of the active appearance. */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
        <div className="shell absolute inset-x-0 bottom-0 pb-6">
          <Link
            to="/restaurants"
            className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-surface/90 px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-surface"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            All restaurants
          </Link>
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
            {restaurant.name}
          </h1>
          <p className="mt-1 text-sm text-white/85">
            {restaurant.cuisine} · {restaurant.area}
          </p>
        </div>
      </div>

      {/* ------------------------------ facts ----------------------------- */}
      <div className="shell -mt-8 relative z-10">
        <div className="card flex flex-wrap items-center gap-x-8 gap-y-4 p-5">
          <div className="flex items-center gap-2">
            <RatingBadge value={restaurant.rating} />
            <span className="text-xs text-slate">
              {ratingCount(restaurant.rating_count)} ratings
            </span>
          </div>
          <Fact icon={<Clock className="h-4 w-4" aria-hidden />} label={`${restaurant.delivery_minutes} min delivery`} />
          <Fact
            icon={<Bike className="h-4 w-4" aria-hidden />}
            label={
              Number(restaurant.delivery_fee) === 0
                ? 'Free delivery'
                : `${rupees(restaurant.delivery_fee)} delivery fee`
            }
          />
          <Fact
            icon={<IndianRupee className="h-4 w-4" aria-hidden />}
            label={`${rupees(restaurant.price_for_two)} for two`}
          />
          {!restaurant.is_active ? (
            <span className="pill bg-danger-soft text-chilli">Closed right now</span>
          ) : null}
        </div>

        {restaurant.description ? (
          <p className="mt-5 max-w-3xl text-sm leading-relaxed text-slate">
            {restaurant.description}
          </p>
        ) : null}

        {replacedNotice ? (
          <div className="mt-5">
            <SuccessNote message={replacedNotice} />
          </div>
        ) : null}

        {/* ------------------------------ menu ----------------------------- */}
        <div className="mt-10 grid gap-10 lg:grid-cols-[14rem_1fr]">
          {/* category rail */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <h2 className="label">Menu</h2>
            <nav className="no-scrollbar flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:gap-1 lg:overflow-visible">
              <button
                type="button"
                onClick={() => setActiveSection(null)}
                className={`shrink-0 rounded-xl px-3 py-2 text-left text-sm font-medium transition ${
                  activeSection === null
                    ? 'bg-carrot-light text-carrot-dark'
                    : 'text-slate hover:bg-sand hover:text-ink'
                }`}
              >
                Everything
                <span className="ml-2 text-xs text-slate">
                  {sections.reduce((total, section) => total + section.items.length, 0)}
                </span>
              </button>
              {sections.map((section) => (
                <button
                  key={section.category}
                  type="button"
                  onClick={() => setActiveSection(section.category)}
                  className={`shrink-0 rounded-xl px-3 py-2 text-left text-sm font-medium transition ${
                    activeSection === section.category
                      ? 'bg-carrot-light text-carrot-dark'
                      : 'text-slate hover:bg-sand hover:text-ink'
                  }`}
                >
                  {section.category}
                  <span className="ml-2 text-xs text-slate">{section.items.length}</span>
                </button>
              ))}
            </nav>
          </aside>

          {/* dishes */}
          <div>
            {visible.length === 0 ? (
              <EmptyState
                icon={<Store className="h-8 w-8" />}
                title="This menu is empty"
                description="An administrator has not added any dishes here yet."
              />
            ) : (
              visible.map((section) => (
                <section key={section.category} className="mb-10">
                  <h2 className="section-title text-lg">{section.category}</h2>
                  <p className="section-subtitle">
                    {section.items.length} {section.items.length === 1 ? 'dish' : 'dishes'}
                  </p>
                  <div className="mt-2">
                    {section.items.map((item) => (
                      <DishCard
                        key={item.id}
                        item={item}
                        restaurant={restaurant}
                        onBasketReplaced={(name) =>
                          setReplacedNotice(
                            `Your basket now holds items from ${name}. A basket can only contain dishes from one restaurant.`,
                          )
                        }
                      />
                    ))}
                  </div>
                </section>
              ))
            )}
          </div>
        </div>
      </div>

      {/* --------------------------- basket bar --------------------------- */}
      {cartCount > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-surface/95 backdrop-blur">
          <div className="shell flex items-center justify-between gap-4 py-3.5">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-carrot-light text-carrot-dark">
                <ShoppingBag className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">
                  {cartCount} {cartCount === 1 ? 'item' : 'items'}
                </p>
                <p className="text-xs text-slate">{rupees(subtotal)} plus fees and taxes</p>
              </div>
            </div>
            <Link to="/cart" className="btn-primary">
              View basket
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function Fact({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-slate">
      <span className="text-carrot">{icon}</span>
      {label}
    </span>
  )
}
