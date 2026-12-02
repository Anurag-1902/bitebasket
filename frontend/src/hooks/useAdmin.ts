/** Admin queries and mutations, spread across five services. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '../lib/api'
import type {
  Architecture,
  ConsumerStats,
  DashboardResponse,
  Delivery,
  DeliveryPartner,
  DeliveryStatus,
  MenuItem,
  MenuItemInput,
  Order,
  Payment,
  Restaurant,
  RestaurantInput,
  SystemHealth,
} from '../types'

/* ------------------------------ dashboard ------------------------------ */
export function useDashboard() {
  return useQuery({
    queryKey: ['admin-dashboard'],
    // One request to the gateway; the gateway fans out to five services.
    queryFn: async () => (await api.get<DashboardResponse>('/system/dashboard')).data,
    refetchInterval: 30000,
  })
}

/* ------------------------------- orders -------------------------------- */
export function useAdminOrders(status?: string) {
  return useQuery({
    queryKey: ['admin-orders', status ?? 'all'],
    queryFn: async () =>
      (await api.get<Order[]>('/orders/admin/all', { params: { status: status || undefined } }))
        .data,
    refetchInterval: 15000,
  })
}

export function useAdvanceKitchen() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      orderId,
      status,
    }: {
      orderId: string
      status: 'PREPARING' | 'READY_FOR_PICKUP'
    }) => (await api.patch<Order>(`/orders/admin/${orderId}/status`, { status })).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] })
    },
  })
}

/* ------------------------------ payments ------------------------------- */
export function useAdminPayments() {
  return useQuery({
    queryKey: ['admin-payments'],
    queryFn: async () => (await api.get<Payment[]>('/payments/admin/all')).data,
  })
}

/* ------------------------------ catalogue ------------------------------ */
export function useAdminRestaurants() {
  return useQuery({
    queryKey: ['admin-restaurants'],
    queryFn: async () =>
      (
        await api.get<Restaurant[]>('/restaurants', {
          params: { include_inactive: true, sort: 'name' },
        })
      ).data,
  })
}

export function useSaveRestaurant() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: RestaurantInput }) => {
      const { data } = id
        ? await api.patch<Restaurant>(`/restaurants/admin/${id}`, input)
        : await api.post<Restaurant>('/restaurants/admin', input)
      return data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-restaurants'] })
      void queryClient.invalidateQueries({ queryKey: ['restaurants'] })
    },
  })
}

export function useDeleteRestaurant() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (restaurantId: string) => {
      await api.delete(`/restaurants/admin/${restaurantId}`)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-restaurants'] })
      void queryClient.invalidateQueries({ queryKey: ['restaurants'] })
    },
  })
}

export function useSaveMenuItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      restaurantId,
      itemId,
      input,
    }: {
      restaurantId: string
      itemId?: string
      input: MenuItemInput
    }) => {
      const { data } = itemId
        ? await api.patch<MenuItem>(`/restaurants/admin/menu-items/${itemId}`, input)
        : await api.post<MenuItem>(`/restaurants/admin/${restaurantId}/menu-items`, input)
      return data
    },
    onSuccess: (_item, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['restaurant', variables.restaurantId] })
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] })
    },
  })
}

export function useSetAvailability() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      itemId,
      isAvailable,
    }: {
      itemId: string
      isAvailable: boolean
      restaurantId: string
    }) =>
      (
        await api.patch<MenuItem>(`/restaurants/admin/menu-items/${itemId}/availability`, {
          is_available: isAvailable,
        })
      ).data,
    onSuccess: (_item, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['restaurant', variables.restaurantId] })
    },
  })
}

export function useDeleteMenuItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ itemId }: { itemId: string; restaurantId: string }) => {
      await api.delete(`/restaurants/admin/menu-items/${itemId}`)
    },
    onSuccess: (_result, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['restaurant', variables.restaurantId] })
    },
  })
}

/* ------------------------------ delivery ------------------------------- */
export function usePartners() {
  return useQuery({
    queryKey: ['partners'],
    queryFn: async () => (await api.get<DeliveryPartner[]>('/delivery-partners')).data,
    refetchInterval: 20000,
  })
}

export function useDeliveries(status?: string) {
  return useQuery({
    queryKey: ['deliveries', status ?? 'all'],
    queryFn: async () =>
      (await api.get<Delivery[]>('/deliveries', { params: { status: status || undefined } }))
        .data,
    refetchInterval: 15000,
  })
}

export function useAdvanceDelivery() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      deliveryId,
      status,
    }: {
      deliveryId: string
      status: DeliveryStatus
    }) =>
      (await api.patch<Delivery>(`/deliveries/${deliveryId}/status`, { status })).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['deliveries'] })
      void queryClient.invalidateQueries({ queryKey: ['partners'] })
      void queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
    },
  })
}

/* ------------------------------ monitoring ----------------------------- */
export function useSystemHealth(intervalMs = 5000) {
  return useQuery({
    queryKey: ['system-health'],
    queryFn: async () => (await api.get<SystemHealth>('/system/health')).data,
    refetchInterval: intervalMs,
    retry: 0,
  })
}

export function useArchitecture() {
  return useQuery({
    queryKey: ['architecture'],
    queryFn: async () => (await api.get<Architecture>('/system/architecture')).data,
    staleTime: Infinity,
  })
}

export function useConsumerStats() {
  return useQuery({
    queryKey: ['consumer-stats'],
    queryFn: async () =>
      (await api.get<ConsumerStats>('/notifications/admin/consumer-stats')).data,
    refetchInterval: 5000,
    retry: 0,
  })
}
