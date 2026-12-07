import type { BusinessRuleId, ErrorCode } from '@dta/shared'

export class AppError extends Error {
  constructor(
    public status: number,
    public code: ErrorCode,
    message: string,
    public rule?: BusinessRuleId,
    public fields?: Record<string, string>,
  ) {
    super(message)
  }
}

/** Các hàm tạo lỗi gọn, message luôn là tiếng Việt cho người dùng đọc. */
export const fail = {
  validation: (message: string, fields?: Record<string, string>) => new AppError(400, 'VALIDATION', message, undefined, fields),
  unauthenticated: (message = 'Bạn cần đăng nhập để tiếp tục.', rule?: BusinessRuleId) => new AppError(401, 'UNAUTHENTICATED', message, rule),
  forbidden: (message = 'Bạn không có quyền làm việc này.', rule?: BusinessRuleId) => new AppError(403, 'FORBIDDEN', message, rule),
  notFound: (message = 'Không tìm thấy dữ liệu bạn cần.') => new AppError(404, 'NOT_FOUND', message),
  conflict: (message: string, rule?: BusinessRuleId, fields?: Record<string, string>) => new AppError(409, 'CONFLICT', message, rule, fields),
  rule: (rule: BusinessRuleId, message: string) => new AppError(422, 'BUSINESS_RULE', message, rule),
  business: (message: string) => new AppError(422, 'BUSINESS_RULE', message),
  tooMany: (message: string) => new AppError(429, 'RATE_LIMITED', message),
}
