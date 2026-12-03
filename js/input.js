const leftKeys = ['ArrowLeft', 'KeyA'];
const rightKeys = ['ArrowRight', 'KeyD'];
const gameKeys = [...leftKeys, ...rightKeys, 'Space'];

export class Input {
  constructor(sensor, controls, isPlaying, togglePause) {
    this.sensor = sensor;
    this.mode = 'keyboard';
    this.keys = new Set();
    this.pointers = new Map();
    this.firePressed = false;

    window.addEventListener('keydown', event => {
      if (event.code === 'Escape' && !event.repeat) togglePause();
      if (!isPlaying() || this.mode !== 'keyboard' || !gameKeys.includes(event.code)) return;
      event.preventDefault();
      if (event.code === 'Space' && !event.repeat) this.firePressed = true;
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', event => this.keys.delete(event.code));
    for (const button of controls.querySelectorAll('[data-input]')) {
      button.addEventListener('pointerdown', event => {
        if (!isPlaying() || event.button !== 0) return;
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        this.pointers.set(event.pointerId, button.dataset.input);
        if (button.dataset.input === 'fire') this.firePressed = true;
      });
      for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        button.addEventListener(name, event => this.pointers.delete(event.pointerId));
      }
      button.addEventListener('contextmenu', event => event.preventDefault());
    }
  }

  reset() {
    this.keys.clear();
    this.pointers.clear();
    this.firePressed = false;
    this.sensor.direction = 0;
  }

  read() {
    const pressed = [...this.pointers.values()];
    const keyboard = this.mode === 'keyboard';
    const left = keyboard ? leftKeys.some(key => this.keys.has(key)) : pressed.includes('left');
    const right = keyboard ? rightKeys.some(key => this.keys.has(key)) : pressed.includes('right');
    const moveDirection = this.mode === 'sensor' ? this.sensor.read() : Number(right) - Number(left);
    const fire = this.firePressed || (keyboard ? this.keys.has('Space') : pressed.includes('fire'));
    this.firePressed = false;
    return { moveDirection, fire };
  }
}
