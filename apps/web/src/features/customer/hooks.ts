import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api, qk, type RestaurantQuery } from '../../api/client'

export const useRestaurants = (q: RestaurantQuery) =>
  useQuery({ queryKey: qk.restaurants(q), queryFn: () => api.catalog.restaurants(q), placeholderData: keepPreviousData })

export const usePromotions = () => useQuery({ queryKey: qk.promotions, queryFn: api.catalog.promotions, staleTime: 60_000 })

export { useTitle } from '../../lib/useTitle'
