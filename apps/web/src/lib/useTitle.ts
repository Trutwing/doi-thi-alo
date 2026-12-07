import { useEffect } from 'react'

/** Đặt tiêu đề tab theo trang đang xem (người dùng trình đọc màn hình và người mở nhiều tab đều cần). */
export function useTitle(title: string | null | undefined) {
  useEffect(() => {
    const prev = document.title
    document.title = title ? `${title} · Đói Thì Alo` : 'Đói Thì Alo'
    return () => { document.title = prev }
  }, [title])
}
