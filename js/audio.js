const sounds = {
  shoot: ['square', [[630, 310, 0.085]]],
  destroy: ['triangle', [[320, 72, 0.16]]],
  hit: ['sawtooth', [[165, 52, 0.23]]],
  clear: ['triangle', [[440, 440, 0.11], [554, 554, 0.11], [659, 880, 0.24]]],
  over: ['triangle', [[330, 330, 0.16], [247, 247, 0.18], [165, 64, 0.28]]]
};
export class GameAudio {
  enabled = true;
  unlock() {
    if (!this.enabled) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      this.context ??= new Audio();
      if (this.context.state !== 'running') this.context.resume().catch(() => {});
    } catch {}
  }

  play(name) {
    if (!this.enabled || this.context?.state !== 'running' || !sounds[name]) return;
    const [type, notes] = sounds[name];
    let time = this.context.currentTime;
    for (const [from, to, length] of notes) {
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(from, time);
      oscillator.frequency.exponentialRampToValueAtTime(to, time + length);
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.exponentialRampToValueAtTime(0.065, time + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.001, time + length);
      oscillator.connect(gain).connect(this.context.destination);
      oscillator.start(time);
      oscillator.stop(time + length);
      time += length;
    }
  }
}
