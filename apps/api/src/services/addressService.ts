import type { Address } from '@dta/shared'
import type { Ctx } from '../context'
import { transaction } from '../db/connection'
import { fail } from '../http/errors'
import { addressById, addressesOf, clearDefault, deleteAddress, insertAddress, setDefault, updateAddress } from '../repositories/addresses'
import { areaById } from '../repositories/areas'
import { toAddress, type Viewer } from './common'

export interface AddressInput { label: string; recipientName: string; phone: string; street: string; areaId: number; isDefault?: boolean }

const own = (ctx: Ctx, v: Viewer, id: number) => {
  const a = addressById(ctx.db, id)
  if (!a || a.user_id !== v.id) throw fail.notFound('Không tìm thấy địa chỉ này.')
  return a
}
const needArea = (ctx: Ctx, areaId: number) => {
  if (!areaById(ctx.db, areaId)) throw fail.validation('Khu vực không hợp lệ.', { areaId: 'Chọn khu vực trong danh sách.' })
}

export const listAddresses = (ctx: Ctx, v: Viewer): Address[] => addressesOf(ctx.db, v.id).map(toAddress)

export function createAddress(ctx: Ctx, v: Viewer, input: AddressInput): Address {
  needArea(ctx, input.areaId)
  return transaction(ctx.db, () => {
    const first = addressesOf(ctx.db, v.id).length === 0
    const makeDefault = first || !!input.isDefault
    if (makeDefault) clearDefault(ctx.db, v.id)
    const id = insertAddress(ctx.db, { userId: v.id, ...input, isDefault: makeDefault })
    return toAddress(addressById(ctx.db, id)!)
  })
}

export function editAddress(ctx: Ctx, v: Viewer, id: number, p: Partial<AddressInput>): Address {
  own(ctx, v, id)
  if (p.areaId) needArea(ctx, p.areaId)
  return transaction(ctx.db, () => {
    updateAddress(ctx.db, id, p)
    if (p.isDefault) {
      clearDefault(ctx.db, v.id)
      setDefault(ctx.db, id)
    }
    return toAddress(addressById(ctx.db, id)!)
  })
}

export function removeAddress(ctx: Ctx, v: Viewer, id: number) {
  const a = own(ctx, v, id)
  transaction(ctx.db, () => {
    deleteAddress(ctx.db, id)
    if (a.is_default) {
      const next = addressesOf(ctx.db, v.id)[0]
      if (next) setDefault(ctx.db, next.id)
    }
  })
}
