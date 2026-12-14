import { dict as admin } from './admin'
import { dict as common } from './common'
import { dict as components } from './components'
import { dict as customer } from './customer'
import { dict as customerAccount } from './customerAccount'
import { dict as restaurant } from './restaurant'
import { dict as server } from './server'
import { dict as shared } from './shared'
import { dict as shipper } from './shipper'

/** Mỗi file một mảng việc. Dùng chung với script kiểm tra để bắt khóa trùng mà dịch khác nhau. */
export const dicts = { common, shared, components, server, customer, customerAccount, restaurant, shipper, admin }

/** Từ điển Việt → Anh. Khóa trùng giữa các file thì file sau thắng, nên giữ một nghĩa cho một khóa. */
export const en: Record<string, string> = Object.assign({}, ...Object.values(dicts))
