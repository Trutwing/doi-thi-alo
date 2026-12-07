import { useEffect } from 'react'

/**
 * Sau khi gửi một form mà có ô báo lỗi (lỗi tại chỗ hoặc lỗi từ máy chủ trả về muộn hơn một chút),
 * đưa con trỏ về ô lỗi đầu tiên để người dùng sửa ngay. Chỉ theo dõi 4 giây sau mỗi lần gửi.
 */
export function useFocusFirstInvalid() {
  useEffect(() => {
    let form: HTMLFormElement | null = null
    let until = 0
    let timer = 0
    const focusFirst = () => {
      if (!form || Date.now() > until) return
      const bad = form.querySelector<HTMLElement>('[aria-invalid="true"]')
      if (bad) { bad.focus({ preventScroll: false }); form = null }
    }
    const schedule = () => { window.clearTimeout(timer); timer = window.setTimeout(focusFirst, 60) }
    const onSubmit = (e: Event) => { form = e.target as HTMLFormElement; until = Date.now() + 4000; schedule() }
    const observer = new MutationObserver(() => { if (form) schedule() })
    document.addEventListener('submit', onSubmit, true)
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['aria-invalid'] })
    return () => { document.removeEventListener('submit', onSubmit, true); observer.disconnect(); window.clearTimeout(timer) }
  }, [])
}
