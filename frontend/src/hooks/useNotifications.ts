/** The bell menu. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '../lib/api'
import type { NotificationFeed } from '../types'

export function useNotifications(enabled: boolean) {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await api.get<NotificationFeed>('/notifications')).data,
    enabled,
    // Notifications are produced by a consumer reacting to events, so the
    // only way to know one arrived is to ask again.
    refetchInterval: enabled ? 15000 : false,
    // If the notification service is stopped, the bell should quietly show
    // nothing rather than throwing an error banner over the whole site.
    retry: 1,
  })
}

export function useMarkRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (notificationId: string) =>
      (await api.patch(`/notifications/${notificationId}/read`)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })
}

export function useMarkAllRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => (await api.post('/notifications/read-all')).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })
}
