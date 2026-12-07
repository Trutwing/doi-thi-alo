import type { ChargeRequest, GatewayResult, PaymentGateway } from './gateway'

/** "Cổng ngoài" giả lập có giao diện riêng, khác hẳn PaymentGateway (mã trả về dạng chuỗi, tham số khác tên). */
export class MockPayProvider {
  private seq = 0
  process(input: { txnRef: string; amountVnd: number; outcome: 'OK' | 'DECLINED' }): { respCode: '00' | '51'; gatewayTxn: string } {
    this.seq += 1
    return { respCode: input.outcome === 'OK' ? '00' : '51', gatewayTxn: `MOCK-${input.txnRef}-${String(this.seq).padStart(4, '0')}` }
  }
  reverse(input: { gatewayTxn: string; amountVnd: number }): { respCode: '00'; reversalTxn: string } {
    return { respCode: '00', reversalTxn: `RV-${input.gatewayTxn}` }
  }
}

// Mẫu Adapter: bọc MockPayProvider để nghiệp vụ chỉ nói chuyện qua PaymentGateway.
export class MockGatewayAdapter implements PaymentGateway {
  constructor(private readonly provider = new MockPayProvider()) {}

  charge(req: ChargeRequest): GatewayResult {
    const r = this.provider.process({ txnRef: req.orderCode, amountVnd: req.amount, outcome: req.simulate === 'success' ? 'OK' : 'DECLINED' })
    return r.respCode === '00'
      ? { ok: true, reference: r.gatewayTxn, message: 'Thanh toán thành công' }
      : { ok: false, reference: r.gatewayTxn, message: 'Ngân hàng từ chối giao dịch' }
  }

  refund(req: { orderCode: string; amount: number; reference: string | null }): GatewayResult {
    const r = this.provider.reverse({ gatewayTxn: req.reference ?? `MOCK-${req.orderCode}`, amountVnd: req.amount })
    return { ok: r.respCode === '00', reference: r.reversalTxn, message: 'Đã hoàn tiền' }
  }
}
