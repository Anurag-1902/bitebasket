import { Plus } from 'lucide-react'

import { rupees } from '../lib/format'
import { useCart } from '../store/cart'
import type { MenuItem, Restaurant } from '../types'
import FoodArt from './FoodArt'
import { QuantityStepper, VegMark } from './ui'

type Props = {
  item: MenuItem
  restaurant: Pick<Restaurant, 'id' | 'name' | 'delivery_fee' | 'delivery_minutes'>
  /** Called when adding this dish cleared a basket from another restaurant. */
  onBasketReplaced?: (restaurantName: string) => void
}

export default function DishCard({ item, restaurant, onBasketReplaced }: Props) {
  const add = useCart((state) => state.add)
  const setQuantity = useCart((state) => state.setQuantity)
  // Subscribing to `lines` keeps this component in step with the basket;
  // subscribing to the `quantityOf` function would not re-render.
  const quantity =
    useCart((state) => state.lines.find((line) => line.menu_item_id === item.id)?.quantity) ?? 0

  function handleAdd() {
    const { replaced } = add(item, restaurant)
    if (replaced) onBasketReplaced?.(restaurant.name)
  }

  return (
    <div className="flex gap-4 border-b border-hairline py-5 last:border-b-0">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <VegMark vegetarian={item.is_vegetarian} />
          {item.is_bestseller ? (
            <span className="pill bg-carrot-light text-carrot-dark">Bestseller</span>
          ) : null}
        </div>

        <h4 className="mt-1.5 font-display text-base font-semibold text-ink">{item.name}</h4>
        <p className="mt-0.5 text-sm font-medium text-ink">{rupees(item.price)}</p>
        {item.description ? (
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate">
            {item.description}
          </p>
        ) : null}

        {!item.is_available ? (
          <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-chilli">
            Out of stock
          </p>
        ) : null}
      </div>

      <div className="flex w-28 shrink-0 flex-col items-center gap-2 sm:w-32">
        <div className="h-24 w-full overflow-hidden rounded-xl bg-sand sm:h-28">
          <FoodArt imageKey={item.image_key} name={item.name} />
        </div>

        {quantity > 0 ? (
          <QuantityStepper
            quantity={quantity}
            size="sm"
            disabled={!item.is_available}
            onChange={(next) => setQuantity(item.id, next)}
          />
        ) : (
          <button
            type="button"
            onClick={handleAdd}
            disabled={!item.is_available}
            className="btn-secondary btn-sm w-full"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Add
          </button>
        )}
      </div>
    </div>
  )
}
