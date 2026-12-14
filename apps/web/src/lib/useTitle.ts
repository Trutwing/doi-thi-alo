import { useEffect } from 'react'
import { useI18n } from '../i18n'

/**
 * Đặt tiêu đề tab theo trang đang xem (người dùng trình đọc màn hình và người mở nhiều tab đều cần).
 * Nhận tiêu đề tiếng Việt, dịch theo ngôn ngữ đang chọn.
 */
export function useTitle(title: string | null | undefined) {
  const { tr } = useI18n()
  const shown = title ? tr(title) : null
  useEffect(() => {
    const prev = document.title
    document.title = shown ? `${shown} · Đói Thì Alo` : 'Đói Thì Alo'
    return () => { document.title = prev }
  }, [shown])
}
