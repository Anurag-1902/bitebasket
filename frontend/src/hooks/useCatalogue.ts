/** Catalogue queries. All public: no token needed to browse. */
import { useQuery } from '@tanstack/react-query'

import { api } from '../lib/api'
import type {
  Category,
  DishSearchResult,
  MenuItem,
  Restaurant,
  RestaurantDetail,
} from '../types'

export type SortKey = 'rating' | 'delivery_time' | 'price' | 'name'

export interface RestaurantFilters {
  search?: string
  cuisine?: string
  category?: string
  sort?: SortKey
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get<Category[]>('/categories')).data,
    // Categories change about never, so there is no point refetching them.
    staleTime: 10 * 60 * 1000,
  })
}

export function useRestaurants(filters: RestaurantFilters = {}) {
  return useQuery({
    queryKey: ['restaurants', filters],
    queryFn: async () => {
      const { data } = await api.get<Restaurant[]>('/restaurants', {
        params: {
          search: filters.search || undefined,
          cuisine: filters.cuisine || undefined,
          category: filters.category || undefined,
          sort: filters.sort ?? 'rating',
        },
      })
      return data
    },
    staleTime: 60 * 1000,
  })
}

export function useRestaurant(restaurantId: string | undefined) {
  return useQuery({
    queryKey: ['restaurant', restaurantId],
    queryFn: async () =>
      (await api.get<RestaurantDetail>(`/restaurants/${restaurantId}`)).data,
    enabled: Boolean(restaurantId),
  })
}

export function useFeaturedDishes(limit = 8) {
  return useQuery({
    queryKey: ['featured', limit],
    queryFn: async () =>
      (await api.get<MenuItem[]>('/restaurants/featured', { params: { limit } })).data,
    staleTime: 5 * 60 * 1000,
  })
}

export function useDishSearch(term: string) {
  const query = term.trim()
  return useQuery({
    queryKey: ['dish-search', query],
    queryFn: async () =>
      (await api.get<DishSearchResult[]>('/menu-items/search', { params: { q: query } }))
        .data,
    enabled: query.length >= 2,
  })
}
