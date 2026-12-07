// Giao diện cổng thanh toán mà nghiệp vụ phụ thuộc vào. Đổi cổng thật chỉ cần viết thêm một Adapter.
export interface ChargeRequest {
  orderCode: string
  amount: number
  /** chỉ cổng giả lập dùng: ép kết quả để demo và test */
  simulate: 'success' | 'failed'
}
export interface GatewayResult {
  ok: boolean
  reference: string
  message: string
}
export interface PaymentGateway {
  charge(req: ChargeRequest): GatewayResult
  refund(req: { orderCode: string; amount: number; reference: string | null }): GatewayResult
}
