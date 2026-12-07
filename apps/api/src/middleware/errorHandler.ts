import type { NextFunction, Request, Response } from 'express'
import type { ApiErrorBody } from '@dta/shared'
import { AppError } from '../http/errors'

// Bước cuối của chuỗi: mọi lỗi đi về một chỗ, trả cùng một dạng JSON.
export function errorHandler(err: unknown, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(err)
  if (err instanceof AppError) {
    const body: ApiErrorBody = { error: { code: err.code, message: err.message, ...(err.rule ? { rule: err.rule } : {}), ...(err.fields ? { fields: err.fields } : {}) } }
    res.status(err.status).json(body)
    return
  }
  const e = err as { type?: string; status?: number; message?: string }
  if (e?.type === 'entity.parse.failed' || e?.type === 'entity.too.large') {
    const body: ApiErrorBody = { error: { code: 'VALIDATION', message: e.type === 'entity.too.large' ? 'Dữ liệu gửi lên quá lớn.' : 'Dữ liệu gửi lên không đúng dạng JSON.' } }
    res.status(400).json(body)
    return
  }
  // ràng buộc duy nhất của CSDL là lớp chặn cuối cho BR15, BR16, BR17 khi hai yêu cầu chạy cùng lúc
  if (typeof e?.message === 'string' && /UNIQUE constraint failed/i.test(e.message)) {
    const body: ApiErrorBody = { error: { code: 'CONFLICT', message: 'Dữ liệu này đã tồn tại. Hãy thử lại với giá trị khác.' } }
    res.status(409).json(body)
    return
  }
  console.error('[api] lỗi không lường trước', err)
  const body: ApiErrorBody = { error: { code: 'INTERNAL', message: 'Hệ thống đang gặp sự cố. Bạn thử lại sau ít phút nhé.' } }
  res.status(500).json(body)
}

export function notFoundHandler(_req: Request, res: Response) {
  const body: ApiErrorBody = { error: { code: 'NOT_FOUND', message: 'Đường dẫn này không tồn tại.' } }
  res.status(404).json(body)
}
