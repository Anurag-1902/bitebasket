import FoodArt from './FoodArt'
import type { Category } from '../types'

type Props = {
  categories: Category[]
  selected?: string | null
  onSelect: (slug: string | null) => void
}

export default function CategoryStrip({ categories, selected, onSelect }: Props) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
      {categories.map((category) => {
        const active = selected === category.slug
        return (
          <button
            key={category.id}
            type="button"
            onClick={() => onSelect(active ? null : category.slug)}
            aria-pressed={active}
            className="group flex w-20 shrink-0 flex-col items-center gap-2 text-center"
          >
            <span
              className={`grid h-20 w-20 place-items-center overflow-hidden rounded-full border-2 bg-sand transition ${
                active
                  ? 'border-carrot shadow-lift'
                  : 'border-transparent group-hover:border-carrot/40'
              }`}
            >
              <FoodArt imageKey={category.image_key} name={category.name} />
            </span>
            <span
              className={`text-xs font-semibold leading-tight ${
                active ? 'text-carrot-dark' : 'text-slate group-hover:text-ink'
              }`}
            >
              {category.name}
            </span>
          </button>
        )
      })}
    </div>
  )
}
