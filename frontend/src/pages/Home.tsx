import { ArrowRight, BadgePercent, Bike, ChefHat, Search, ShoppingBag, Timer } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import CategoryStrip from '../components/CategoryStrip'
import FoodArt from '../components/FoodArt'
import RestaurantCard from '../components/RestaurantCard'
import { CardSkeleton, EmptyState, ErrorNote, RatingBadge } from '../components/ui'
import { useCategories, useFeaturedDishes, useRestaurants } from '../hooks/useCatalogue'
import { errorMessage } from '../lib/api'
import { rupees } from '../lib/format'

export default function Home() {
  const navigate = useNavigate()
  const [term, setTerm] = useState('')

  const categories = useCategories()
  const popular = useRestaurants({ sort: 'rating' })
  const featured = useFeaturedDishes(8)

  function search(event: React.FormEvent) {
    event.preventDefault()
    const query = term.trim()
    navigate(query ? `/restaurants?search=${encodeURIComponent(query)}` : '/restaurants')
  }

  return (
    <>
      {/* ------------------------------ hero ------------------------------ */}
      <section className="hero-glow border-b border-hairline bg-sand/60">
        <div className="shell grid items-center gap-10 py-14 lg:grid-cols-2 lg:py-20">
          <div className="animate-fade-up">
            <span className="pill bg-surface text-carrot-dark">
              <Bike className="h-3.5 w-3.5" aria-hidden />
              Now delivering across Bengaluru
            </span>

            <h1 className="mt-5 text-4xl font-bold leading-[1.1] text-ink sm:text-5xl lg:text-[3.4rem]">
              Good food,
              <br />
              delivered to your door.
            </h1>

            <p className="mt-5 max-w-md text-base leading-relaxed text-slate">
              Dosas from Jayanagar, biryani from Koramangala, and a brownie on
              the side. Order from eleven kitchens we would happily eat at
              ourselves.
            </p>

            <form onSubmit={search} className="mt-8 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate"
                  aria-hidden
                />
                <input
                  value={term}
                  onChange={(event) => setTerm(event.target.value)}
                  placeholder="Search for biryani, pizza, dosa…"
                  aria-label="Search for a dish or a restaurant"
                  className="input h-12 rounded-full pl-11 shadow-card"
                />
              </div>
              <button type="submit" className="btn-primary h-12 shrink-0 px-7">
                Find food
                <ArrowRight className="h-4 w-4" aria-hidden />
              </button>
            </form>

            <dl className="mt-8 flex flex-wrap gap-x-8 gap-y-3 text-sm">
              <div>
                <dt className="text-slate">Restaurants</dt>
                <dd className="font-display text-lg font-semibold text-ink">
                  {popular.data?.length ?? 11}
                </dd>
              </div>
              <div>
                <dt className="text-slate">Typical delivery</dt>
                <dd className="font-display text-lg font-semibold text-ink">30 min</dd>
              </div>
              <div>
                <dt className="text-slate">Dishes on the menu</dt>
                <dd className="font-display text-lg font-semibold text-ink">66</dd>
              </div>
            </dl>
          </div>

          {/* A collage, built from the same drawings used on the cards. */}
          <div className="relative hidden lg:block">
            <div className="grid grid-cols-2 gap-4">
              <div className="card overflow-hidden">
                <div className="h-48">
                  <FoodArt imageKey="biryani" name="Biryani" />
                </div>
              </div>
              <div className="card mt-8 overflow-hidden">
                <div className="h-48">
                  <FoodArt imageKey="dosa" name="Masala dosa" />
                </div>
              </div>
              <div className="card -mt-2 overflow-hidden">
                <div className="h-48">
                  <FoodArt imageKey="pizza" name="Pizza" />
                </div>
              </div>
              <div className="card mt-6 overflow-hidden">
                <div className="h-48">
                  <FoodArt imageKey="dessert" name="Dessert" />
                </div>
              </div>
            </div>

            <div className="card absolute -bottom-6 left-6 flex items-center gap-3 px-4 py-3 shadow-lift">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-leaf-light text-leaf">
                <Timer className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">Live order tracking</p>
                <p className="text-xs text-slate">From the kitchen to your door</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------- categories --------------------------- */}
      <section className="shell py-12">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="section-title">Browse by category</h2>
            <p className="section-subtitle">Pick a craving and we will narrow it down.</p>
          </div>
          <Link to="/restaurants" className="btn-ghost btn-sm hidden sm:inline-flex">
            See all
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>

        <div className="mt-6">
          {categories.isLoading ? (
            <div className="flex gap-5">
              {Array.from({ length: 7 }, (_, index) => (
                <div key={index} className="flex w-20 shrink-0 flex-col items-center gap-2">
                  <div className="skeleton h-20 w-20 rounded-full" />
                  <div className="skeleton h-3 w-14" />
                </div>
              ))}
            </div>
          ) : categories.isError ? (
            <ErrorNote message={errorMessage(categories.error)} />
          ) : (
            <CategoryStrip
              categories={categories.data ?? []}
              selected={null}
              onSelect={(slug) =>
                navigate(slug ? `/restaurants?category=${slug}` : '/restaurants')
              }
            />
          )}
        </div>
      </section>

      {/* ------------------------------ offers ---------------------------- */}
      <section className="shell pb-12">
        <div className="grid gap-5 sm:grid-cols-3">
          <Offer
            tone="carrot"
            badge="50% off up to ₹100"
            title="First order on us"
            body="Use code BITE50 on your first order from any kitchen."
          />
          <Offer
            tone="leaf"
            badge="Free delivery"
            title="Orders above ₹399"
            body="No delivery fee when your basket crosses ₹399."
          />
          <Offer
            tone="sand"
            badge="Flat ₹75 off"
            title="Weekday lunch"
            body="On orders placed between noon and 3pm, Monday to Friday."
          />
        </div>
      </section>

      {/* --------------------------- restaurants -------------------------- */}
      <section className="shell pb-12">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="section-title">Popular restaurants</h2>
            <p className="section-subtitle">Highest rated kitchens near you.</p>
          </div>
          <Link to="/restaurants" className="btn-ghost btn-sm">
            All restaurants
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>

        <div className="mt-6">
          {popular.isLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
                <CardSkeleton key={index} />
              ))}
            </div>
          ) : popular.isError ? (
            <ErrorNote message={errorMessage(popular.error)} />
          ) : popular.data && popular.data.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {popular.data.slice(0, 6).map((restaurant) => (
                <RestaurantCard key={restaurant.id} restaurant={restaurant} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<ChefHat className="h-8 w-8" />}
              title="No restaurants yet"
              description="The catalogue seed may still be running. Refresh in a moment."
            />
          )}
        </div>
      </section>

      {/* ------------------------- featured dishes ------------------------ */}
      <section className="shell pb-12">
        <div>
          <h2 className="section-title">Featured dishes</h2>
          <p className="section-subtitle">The things people keep reordering.</p>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featured.isLoading
            ? Array.from({ length: 4 }, (_, index) => <CardSkeleton key={index} />)
            : (featured.data ?? []).map((dish) => (
                <Link
                  key={dish.id}
                  to={`/restaurants/${dish.restaurant_id}`}
                  className="card card-hover group overflow-hidden"
                >
                  <div className="h-36 overflow-hidden bg-sand">
                    <div className="h-full w-full transition duration-300 group-hover:scale-[1.05]">
                      <FoodArt imageKey={dish.image_key} name={dish.name} />
                    </div>
                  </div>
                  <div className="p-4">
                    <h3 className="truncate font-display text-sm font-semibold text-ink">
                      {dish.name}
                    </h3>
                    <p className="mt-1 flex items-center justify-between text-sm">
                      <span className="font-semibold text-ink">{rupees(dish.price)}</span>
                      <RatingBadge value={4.4} size="sm" />
                    </p>
                  </div>
                </Link>
              ))}
        </div>
      </section>

      {/* --------------------------- how it works ------------------------- */}
      <section className="border-y border-hairline bg-sand/60">
        <div className="shell py-14">
          <h2 className="section-title text-center">How it works</h2>
          <p className="section-subtitle text-center">Four steps, about half an hour.</p>

          <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <Step
              index="1"
              icon={<Search className="h-5 w-5" aria-hidden />}
              title="Find a kitchen"
              body="Search a dish or browse by category, then pick a restaurant."
            />
            <Step
              index="2"
              icon={<ShoppingBag className="h-5 w-5" aria-hidden />}
              title="Fill your basket"
              body="Add dishes and adjust quantities. One restaurant per basket."
            />
            <Step
              index="3"
              icon={<BadgePercent className="h-5 w-5" aria-hidden />}
              title="Pay your way"
              body="Pay online, or choose cash on delivery and settle at the door."
            />
            <Step
              index="4"
              icon={<Bike className="h-5 w-5" aria-hidden />}
              title="Track it in"
              body="Watch the order move from confirmed to out for delivery."
            />
          </ol>
        </div>
      </section>
    </>
  )
}

function Offer({
  tone,
  badge,
  title,
  body,
}: {
  tone: 'carrot' | 'leaf' | 'sand'
  badge: string
  title: string
  body: string
}) {
  const styles = {
    carrot: 'bg-carrot text-white',
    leaf: 'bg-leaf text-white',
    sand: 'border border-hairline bg-surface text-ink',
  }[tone]
  const badgeStyles = {
    carrot: 'bg-white/20 text-white',
    leaf: 'bg-white/20 text-white',
    sand: 'bg-carrot-light text-carrot-dark',
  }[tone]

  return (
    <article className={`rounded-card p-5 shadow-card ${styles}`}>
      <span className={`pill ${badgeStyles}`}>{badge}</span>
      <h3 className="mt-3 font-display text-lg font-semibold">{title}</h3>
      <p className={`mt-1 text-sm ${tone === 'sand' ? 'text-slate' : 'text-white/85'}`}>{body}</p>
    </article>
  )
}

function Step({
  index,
  icon,
  title,
  body,
}: {
  index: string
  icon: React.ReactNode
  title: string
  body: string
}) {
  return (
    <li className="relative">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-surface text-carrot shadow-card">
          {icon}
        </span>
        <span className="font-display text-3xl font-bold text-hairline">{index}</span>
      </div>
      <h3 className="mt-4 font-display text-base font-semibold text-ink">{title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-slate">{body}</p>
    </li>
  )
}
