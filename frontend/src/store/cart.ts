/**
 * The basket.
 *
 * Two rules worth noting:
 *
 * 1. One restaurant per basket. Enforced here and again by the restaurant
 *    service's validate endpoint, which rejects an item that belongs to
 *    another restaurant.
 * 2. The price kept here is for display only. The order is priced by the
 *    catalogue at checkout, so editing these numbers in devtools changes
 *    nothing about what is charged.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import type { MenuItem } from '../types'

export interface CartLine {
  menu_item_id: string
  name: string
  price: string
  quantity: number
  is_vegetarian: boolean
  image_key: string
}

interface CartState {
  restaurantId: string | null
  restaurantName: string
  deliveryFee: string
  deliveryMinutes: number
  lines: CartLine[]

  add: (
    item: MenuItem,
    restaurant: { id: string; name: string; delivery_fee: string; delivery_minutes: number },
  ) => { replaced: boolean }
  setQuantity: (menuItemId: string, quantity: number) => void
  remove: (menuItemId: string) => void
  clear: () => void
  replaceWith: (
    lines: CartLine[],
    restaurant: { id: string; name: string; delivery_fee: string; delivery_minutes: number },
  ) => void

  count: () => number
  subtotal: () => number
  quantityOf: (menuItemId: string) => number
}

export const TAX_RATE = 0.05

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      restaurantId: null,
      restaurantName: '',
      deliveryFee: '0',
      deliveryMinutes: 30,
      lines: [],

      add: (item, restaurant) => {
        const state = get()
        const switching = state.restaurantId !== null && state.restaurantId !== restaurant.id

        const base = switching
          ? []
          : state.lines

        const existing = base.find((line) => line.menu_item_id === item.id)
        const lines = existing
          ? base.map((line) =>
              line.menu_item_id === item.id
                ? { ...line, quantity: line.quantity + 1 }
                : line,
            )
          : [
              ...base,
              {
                menu_item_id: item.id,
                name: item.name,
                price: item.price,
                quantity: 1,
                is_vegetarian: item.is_vegetarian,
                image_key: item.image_key,
              },
            ]

        set({
          lines,
          restaurantId: restaurant.id,
          restaurantName: restaurant.name,
          deliveryFee: restaurant.delivery_fee,
          deliveryMinutes: restaurant.delivery_minutes,
        })

        return { replaced: switching }
      },

      setQuantity: (menuItemId, quantity) => {
        if (quantity <= 0) {
          get().remove(menuItemId)
          return
        }
        set({
          lines: get().lines.map((line) =>
            line.menu_item_id === menuItemId ? { ...line, quantity } : line,
          ),
        })
      },

      remove: (menuItemId) => {
        const lines = get().lines.filter((line) => line.menu_item_id !== menuItemId)
        // An empty basket forgets its restaurant, so the next dish added
        // from anywhere does not look like a cross-restaurant basket.
        set(lines.length === 0 ? emptyCart() : { lines })
      },

      clear: () => set(emptyCart()),

      replaceWith: (lines, restaurant) =>
        set({
          lines,
          restaurantId: restaurant.id,
          restaurantName: restaurant.name,
          deliveryFee: restaurant.delivery_fee,
          deliveryMinutes: restaurant.delivery_minutes,
        }),

      count: () => get().lines.reduce((total, line) => total + line.quantity, 0),

      subtotal: () =>
        get().lines.reduce(
          (total, line) => total + Number(line.price) * line.quantity,
          0,
        ),

      quantityOf: (menuItemId) =>
        get().lines.find((line) => line.menu_item_id === menuItemId)?.quantity ?? 0,
    }),
    { name: 'bitebasket.cart' },
  ),
)

function emptyCart() {
  return {
    lines: [] as CartLine[],
    restaurantId: null,
    restaurantName: '',
    deliveryFee: '0',
    deliveryMinutes: 30,
  }
}
