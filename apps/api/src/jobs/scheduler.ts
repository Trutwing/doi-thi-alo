import type { Ctx } from '../context'
import { runExpiry } from '../services/orderService'

/** BR07: mỗi 30 giây quét đơn quá hạn xác nhận (10 phút) hoặc quá hạn thanh toán và tự hủy. */
export function startScheduler(ctx: Ctx, everyMs = 30_000): () => void {
  const timer = setInterval(() => {
    try {
      const n = runExpiry(ctx)
      if (n > 0) console.log(`[scheduler] đã tự hủy ${n} đơn quá hạn`)
    } catch (e) {
      console.error('[scheduler] lỗi', e)
    }
  }, everyMs)
  timer.unref()
  return () => clearInterval(timer)
}
