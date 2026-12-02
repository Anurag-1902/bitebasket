/** Profile and saved addresses. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '../lib/api'
import type { Address, AddressInput, User } from '../types'

export function useAddresses(enabled = true) {
  return useQuery({
    queryKey: ['addresses'],
    queryFn: async () => (await api.get<Address[]>('/users/me/addresses')).data,
    enabled,
  })
}

export function useSaveAddress() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: AddressInput }) => {
      const path = id ? `/users/me/addresses/${id}` : '/users/me/addresses'
      const { data } = id
        ? await api.patch<Address>(path, input)
        : await api.post<Address>(path, input)
      return data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['addresses'] }),
  })
}

export function useDeleteAddress() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (addressId: string) => {
      await api.delete(`/users/me/addresses/${addressId}`)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['addresses'] }),
  })
}

export function useUpdateProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { full_name?: string; phone?: string }) =>
      (await api.patch<User>('/users/me', input)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profile'] }),
  })
}
