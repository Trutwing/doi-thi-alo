// Bảng màu "bát sứ lam": lấy từ gốm lam Bát Tràng, không dùng đỏ cam quen thuộc của app giao đồ ăn.
export const color = {
  lam: '#1D3E9A', // màu chính: nút, liên kết, thanh điều hướng
  lamDam: '#132B73',
  lamNhat: '#E6EBF9',
  nghe: '#F6B800', // nút chính tạo tiền, mỗi màn hình chỉ một
  ngheDam: '#D9A000',
  ngheNhat: '#FFF3C4',
  ot: '#B92B18', // giá khuyến mãi, hủy, lỗi
  otNhat: '#FBE4DF',
  laDua: '#167245', // thành công, đã giao, đang mở
  laNhat: '#DDF1E7',
  muc: '#14213D', // chữ chính
  mucNhat: '#566079', // chữ phụ
  su: '#F3F5F9', // nền trang
  trang: '#FFFFFF',
  vien: '#DCE1EC',
} as const

export const radius = { sm: 8, md: 14, pill: 999 } as const

/** Phông chữ: Bricolage Grotesque cho tiêu đề, Be Vietnam Pro (thiết kế cho dấu tiếng Việt) cho nội dung. */
export const font = {
  display: "'Bricolage Grotesque Variable', 'Be Vietnam Pro', system-ui, sans-serif",
  body: "'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
} as const
