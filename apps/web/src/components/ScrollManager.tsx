import { useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

/**
 * Vào trang mới thì cuộn lên đầu (BrowserRouter không tự làm việc này).
 * Chỉ tính khi đường dẫn đổi: đổi bộ lọc trên cùng trang (?q=...) giữ nguyên vị trí cuộn.
 * Bấm Quay lại thì để trình duyệt tự khôi phục vị trí.
 */
export function ScrollManager() {
  const { pathname } = useLocation()
  const type = useNavigationType()
  const last = useRef(pathname)
  useEffect(() => {
    if (last.current !== pathname && type !== 'POP') window.scrollTo({ top: 0 })
    last.current = pathname
  }, [pathname, type])
  return null
}
