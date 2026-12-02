/** Order queries and the checkout mutation. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '../lib/api'
import type { CheckoutRequest, CheckoutResponse, Order, SagaStep } from '../types'

/** Statuses after which nothing more will change on its own. */
const SETTLED = new Set(['DELIVERED', 'CANCELLED', 'PAYMENT_FAILED'])

export function useMyOrders() {
  return useQuery({
    queryKey: ['orders'],
    queryFn: async () => (await api.get<Order[]>('/orders')).data,
  })
}

export function useOrder(orderId: string | undefined, { poll = false } = {}) {
  return useQuery({
    queryKey: ['order', orderId],
    queryFn: async () => (await api.get<Order>(`/orders/${orderId}`)).data,
    enabled: Boolean(orderId),
    /**
     * Polling, not websockets, and on purpose.
     *
     * Confirmation, delivery assignment and progress all arrive by event,
     * so the order row changes a second or two after the browser last saw
     * it. Polling is the simplest honest way to show that: it keeps the
     * eventual consistency visible instead of hiding it behind a socket.
     * It stops once the order can no longer change.
     */
    refetchInterval: (query) => {
      if (!poll) return false
      const status = query.state.data?.status
      return status && SETTLED.has(status) ? false : 4000
    },
  })
}

export function useOrderSaga(orderId: string | undefined) {
  return useQuery({
    queryKey: ['order-saga', orderId],
    queryFn: async () => (await api.get<SagaStep[]>(`/orders/${orderId}/saga`)).data,
    enabled: Boolean(orderId),
  })
}

export function useCheckout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CheckoutRequest) =>
      (await api.post<CheckoutResponse>('/checkout', payload)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
    },
  })
}

export function useCancelOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ orderId, reason }: { orderId: string; reason: string }) =>
      (await api.post<Order>(`/orders/${orderId}/cancel`, { reason })).data,
    onSuccess: (order) => {
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
      void queryClient.invalidateQueries({ queryKey: ['order', order.id] })
      void queryClient.invalidateQueries({ queryKey: ['order-saga', order.id] })
    },
  })
}
