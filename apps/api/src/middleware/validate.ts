import { z } from 'zod'
import type { NextFunction, Request, Response } from 'express'
import { fail } from '../http/errors'

// Thông báo lỗi mặc định bằng tiếng Việt cho mọi schema. Schema nào cần câu riêng thì tự đặt.
z.config({
  customError: (iss) => {
    switch (iss.code) {
      case 'invalid_type': return iss.input === undefined || iss.input === null ? 'Vui lòng nhập thông tin này.' : 'Giá trị chưa đúng kiểu.'
      case 'too_small': return iss.origin === 'string' ? `Cần ít nhất ${iss.minimum} ký tự.` : iss.origin === 'array' ? 'Chọn ít nhất một mục.' : `Giá trị tối thiểu là ${iss.minimum}.`
      case 'too_big': return iss.origin === 'string' ? `Tối đa ${iss.maximum} ký tự.` : iss.origin === 'array' ? `Tối đa ${iss.maximum} mục.` : `Giá trị tối đa là ${iss.maximum}.`
      case 'invalid_format': return 'Định dạng chưa đúng.'
      case 'invalid_value': return 'Giá trị không nằm trong danh sách cho phép.'
      default: return 'Giá trị chưa hợp lệ.'
    }
  },
})

type Source = 'body' | 'query'

// Bước 4 của chuỗi trách nhiệm: kiểm tra dữ liệu vào bằng zod, lỗi trả theo từng ô.
export const validate = <T extends z.ZodType>(schema: T, source: Source = 'body') => (req: Request, _res: Response, next: NextFunction) => {
  const r = schema.safeParse(source === 'body' ? (req.body ?? {}) : req.query)
  if (!r.success) {
    const fields: Record<string, string> = {}
    for (const i of r.error.issues) {
      const key = i.path.join('.') || '_'
      if (!(key in fields)) fields[key] = i.message
    }
    const first = Object.values(fields)[0]
    throw fail.validation(Object.keys(fields).length === 1 ? first : 'Một số thông tin chưa hợp lệ. Hãy kiểm tra lại các ô được đánh dấu.', fields)
  }
  ;(req as unknown as Record<string, unknown>)[source === 'body' ? 'data' : 'qdata'] = r.data
  next()
}

export const bodyOf = <T>(req: Request): T => (req as unknown as { data: T }).data
export const queryOf = <T>(req: Request): T => (req as unknown as { qdata: T }).qdata
