export const sensitivity = Object.freeze({ high: [3, 2], normal: [5, 3], low: [8, 5] });

export function tiltDirection(angle, previous, [start, stop]) {
  if (angle >= start) return 1;
  if (angle <= -start) return -1;
  return angle * previous > stop ? previous : 0;
}

export class TiltSensor {
  constructor() {
    this.sample = null;
    this.neutral = null;
    this.direction = 0;
    this.level = 'normal';
    window.addEventListener('deviceorientation', event => {
      if (!Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return;
      const orientation = ((screen.orientation?.angle ?? window.orientation ?? 0) + 360) % 360;
      const angle = ({ 90: event.beta, 180: -event.gamma, 270: -event.beta })[orientation] ?? event.gamma;
      this.sample = { angle, orientation, time: performance.now() };
    });
  }

  async enable() {
    const sensor = window.DeviceOrientationEvent;
    if (!window.isSecureContext || !sensor) throw new Error('この環境では傾きセンサーを利用できません。');
    if (typeof sensor.requestPermission === 'function') {
      let permission;
      try { permission = await sensor.requestPermission(); }
      catch { throw new Error('傾きセンサーの利用許可を取得できませんでした。'); }
      if (permission !== 'granted') throw new Error('傾きセンサーの利用が許可されませんでした。');
    }
    const since = performance.now();
    while (performance.now() - since < 1500) {
      if (this.sample?.time >= since && this.calibrate()) return;
      await new Promise(resolve => setTimeout(resolve, 35));
    }
    throw new Error('傾きセンサーの信号を受信できませんでした。');
  }

  fresh() {
    return this.sample && performance.now() - this.sample.time < 600;
  }

  calibrate() {
    this.direction = 0;
    if (!this.fresh()) return false;
    this.neutral = this.sample;
    return true;
  }

  read() {
    if (!this.fresh() || !this.neutral) return (this.direction = 0);
    if (this.neutral.orientation !== this.sample.orientation) {
      this.calibrate();
      return 0;
    }
    const delta = ((this.sample.angle - this.neutral.angle + 540) % 360) - 180;
    this.direction = tiltDirection(delta, this.direction, sensitivity[this.level]);
    return this.direction;
  }
}
