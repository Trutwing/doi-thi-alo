import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Role, User } from '@dta/shared'
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { api, qk } from '../api/client'
import { roleHome } from '../lib/labels'
import { PageLoading } from '../components/States'

interface AuthApi {
  user: User | null
  loading: boolean
  signIn: (identifier: string, password: string) => Promise<User>
  signUp: (b: Parameters<typeof api.auth.register>[0]) => Promise<User>
  signUpRestaurant: (b: Parameters<typeof api.auth.registerRestaurant>[0]) => Promise<User>
  signOut: () => Promise<void>
  setUser: (u: User) => void
}
const Ctx = createContext<AuthApi | null>(null)

// Mẫu Provider/Context: trạng thái đăng nhập dùng chung cho cả cây giao diện.
export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const me = useQuery({ queryKey: qk.me, queryFn: api.auth.me, staleTime: 5 * 60_000, retry: false })
  const setUser = useCallback((u: User) => qc.setQueryData(qk.me, u), [qc])
  // Đổi người dùng: bỏ dữ liệu của người cũ nhưng giữ nguyên truy vấn `me` đang được theo dõi. Nếu xóa luôn truy vấn này
  // (qc.clear) thì ô trạng thái đăng nhập mất liên kết và không nhận giá trị mới cho tới khi tải lại trang.
  const switchUser = useCallback(async (u: User | null) => {
    await qc.cancelQueries({ queryKey: qk.me })
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== qk.me[0] })
    qc.setQueryData(qk.me, u)
  }, [qc])
  const value = useMemo<AuthApi>(() => ({
    user: me.data ?? null,
    loading: me.isLoading,
    signIn: async (i, p) => { const u = await api.auth.login(i, p); await switchUser(u); return u },
    signUp: async (b) => { const u = await api.auth.register(b); await switchUser(u); return u },
    signUpRestaurant: async (b) => { const u = await api.auth.registerRestaurant(b); await switchUser(u); return u },
    signOut: async () => { await api.auth.logout(); await switchUser(null) },
    setUser,
  }), [me.data, me.isLoading, switchUser, setUser])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth(): AuthApi {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth cần nằm trong AuthProvider')
  return v
}

/** Chặn vào khu vực theo vai trò: khách vãng lai về trang đăng nhập, sai vai trò về trang của vai trò mình. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <PageLoading />
  if (!user) return <Navigate to={`/dang-nhap?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  if (!roles.includes(user.role)) return <Navigate to={roleHome(user.role)} replace />
  return <>{children}</>
}
