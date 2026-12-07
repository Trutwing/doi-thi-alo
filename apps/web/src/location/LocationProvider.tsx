import type { Area } from '@dta/shared'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, qk } from '../api/client'
import { useAuth } from '../auth/AuthProvider'

interface LocationApi { areaId: number | null; area: Area | null; areas: Area[]; setAreaId: (id: number | null) => void }
const Ctx = createContext<LocationApi | null>(null)
const KEY = 'dta.area.v1'

/** Khu vực giao hàng đang chọn (FR04, BR13). Khách vãng lai chọn tay, khách đã đăng nhập mặc định theo địa chỉ mặc định. */
export function LocationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const areas = useQuery({ queryKey: qk.areas, queryFn: api.catalog.areas, staleTime: Infinity })
  const addresses = useQuery({ queryKey: qk.addresses, queryFn: api.me.addresses.list, enabled: user?.role === 'customer' })
  const [areaId, setAreaIdState] = useState<number | null>(() => {
    try { const v = localStorage.getItem(KEY); return v ? Number(v) : null } catch { return null }
  })
  const setAreaId = (id: number | null) => {
    setAreaIdState(id)
    try { if (id === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, String(id)) } catch { /* bỏ qua */ }
  }
  const defaultArea = addresses.data?.find((a) => a.isDefault)?.areaId ?? null
  useEffect(() => { if (areaId === null && defaultArea !== null) setAreaIdState(defaultArea) }, [areaId, defaultArea])

  const value = useMemo<LocationApi>(() => ({
    areaId, areas: areas.data ?? [], area: areas.data?.find((a) => a.id === areaId) ?? null, setAreaId,
  }), [areaId, areas.data])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useDeliveryArea(): LocationApi {
  const v = useContext(Ctx)
  if (!v) throw new Error('useDeliveryArea cần nằm trong LocationProvider')
  return v
}
