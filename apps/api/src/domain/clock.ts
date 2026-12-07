/** Đồng hồ có thể thay thế được: chạy thật dùng giờ hệ thống, test dùng FakeClock để kiểm tra BR07. */
export interface Clock {
  now(): Date
}

export const systemClock: Clock = { now: () => new Date() }

export class FakeClock implements Clock {
  private t: number
  constructor(start: Date | string) {
    this.t = new Date(start).getTime()
  }
  now() {
    return new Date(this.t)
  }
  set(d: Date | string) {
    this.t = new Date(d).getTime()
  }
  advanceMinutes(n: number) {
    this.t += n * 60_000
  }
}

/** Đồng hồ chạy lệch một số giờ so với giờ thật. Chỉ để trình diễn và thử nghiệm (TIME_SHIFT_HOURS), ví dụ demo lúc nửa đêm khi các quán đã đóng cửa. */
export class ShiftedClock implements Clock {
  constructor(private readonly shiftMs: number) {}
  now() {
    return new Date(Date.now() + this.shiftMs)
  }
}
