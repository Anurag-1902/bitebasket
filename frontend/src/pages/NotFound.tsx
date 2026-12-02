import { Home, Search } from 'lucide-react'
import { Link } from 'react-router-dom'

import FoodArt from '../components/FoodArt'

export default function NotFound() {
  return (
    <div className="shell flex flex-col items-center py-24 text-center">
      <div className="h-40 w-40 overflow-hidden rounded-full border border-hairline bg-sand">
        <FoodArt imageKey="soup" name="An empty bowl" />
      </div>

      <h1 className="mt-8 font-display text-3xl font-bold text-ink">
        Nothing on this plate
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate">
        That page does not exist. It may have been removed, or the link may
        have a typo in it.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link to="/" className="btn-primary btn-sm">
          <Home className="h-3.5 w-3.5" aria-hidden />
          Home
        </Link>
        <Link to="/restaurants" className="btn-secondary btn-sm">
          <Search className="h-3.5 w-3.5" aria-hidden />
          Browse restaurants
        </Link>
      </div>
    </div>
  )
}
