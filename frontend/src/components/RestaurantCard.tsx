import { Bike, Clock, IndianRupee } from 'lucide-react'
import { Link } from 'react-router-dom'

import { rupees, ratingCount } from '../lib/format'
import type { Restaurant } from '../types'
import FoodArt from './FoodArt'
import { RatingBadge } from './ui'

export default function RestaurantCard({ restaurant }: { restaurant: Restaurant }) {
  return (
    <Link
      to={`/restaurants/${restaurant.id}`}
      className="card card-hover group block overflow-hidden"
    >
      <div className="relative h-44 overflow-hidden bg-sand">
        <div className="h-full w-full transition duration-300 group-hover:scale-[1.04]">
          <FoodArt imageKey={restaurant.image_key} name={restaurant.name} />
        </div>
        <div className="absolute left-3 top-3">
          <RatingBadge value={restaurant.rating} count={undefined} />
        </div>
        {!restaurant.is_active ? (
          <div className="absolute inset-0 grid place-items-center bg-ink/55">
            <span className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-ink">
              Currently closed
            </span>
          </div>
        ) : null}
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-base font-semibold leading-snug text-ink">
            {restaurant.name}
          </h3>
          <span className="shrink-0 text-xs text-slate">
            {ratingCount(restaurant.rating_count)} ratings
          </span>
        </div>

        <p className="mt-1 truncate text-sm text-slate">{restaurant.cuisine}</p>
        <p className="text-xs text-slate">{restaurant.area}</p>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-hairline pt-3 text-xs text-slate">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            {restaurant.delivery_minutes} min
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Bike className="h-3.5 w-3.5" aria-hidden />
            {Number(restaurant.delivery_fee) === 0
              ? 'Free delivery'
              : `${rupees(restaurant.delivery_fee)} delivery`}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <IndianRupee className="h-3.5 w-3.5" aria-hidden />
            {rupees(restaurant.price_for_two)} for two
          </span>
        </div>
      </div>
    </Link>
  )
}
