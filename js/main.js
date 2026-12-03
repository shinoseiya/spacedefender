import { config as C } from './config.js';
import { Game } from './game.js';
import { art, drawSprite, makeRenderer } from './renderer.js';
import { TiltSensor } from './sensor.js';
import { Input } from './input.js';
import { GameAudio } from './audio.js';
import { load, save } from './storage.js';

const $ = id => document.getElementById(id);
const data = load();
const sensor = new TiltSensor();
const audio = new GameAudio();
const field = $('field');
field.width = C.width;
field.height = C.height;
const render = makeRenderer(field);
const input = new Input(sensor, $('controls'), () => view === 'play', togglePause);
const views = { title: $('titleView'), pause: $('pauseView'), over: $('overView') };
const messages = { title: $('titleStatus'), pause: $('pauseStatus'), over: $('overStatus') };
const instructions = {
  sensor: '端末を左右に傾けて移動。射撃ボタンは長押しで連射。',
  keyboard: '← → または A D で移動。Space で射撃、Esc で一時停止。',
  touch: '左右ボタンで移動。移動しながら射撃でき、長押しで連射。'
};
let view = 'title';
let busy = false;
let activeMode = null;
let recordAtStart = 0;
let accumulator = 0;

const game = new Game(handleEvent);
const format = value => String(value).padStart(6, '0');
const displayNumber = value => String(value).padStart(2, '0');
const settings = [$('titleOptions'), $('pauseOptions')];

for (const [row, color] of [[3, '#54ecff'], [0, '#ff8ae6'], [1, '#c49cff']]) {
  const sprite = document.createElement('canvas');
  sprite.width = 24;
  sprite.height = 18;
  drawSprite(sprite.getContext('2d'), art[row], 0, 0, 3, color);
  $('fleet').append(sprite);
}
for (const panel of settings) {
  panel.append($('settings').content.cloneNode(true));
  panel.addEventListener('change', ({ target }) => {
    if (target.name === 'mode') {
      data.mode = target.value;
      input.reset();
      message('');
    }
    if (target.name === 'level') {
      data.level = target.value;
      sensor.direction = 0;
    }
    if (target.name === 'sound') data.sound = target.checked;
    syncSettings();
    audio.unlock();
    save(data);
  });
}
syncSettings();
show('title');

function syncSettings() {
  for (const panel of settings) {
    for (const radio of panel.querySelectorAll('[name="mode"]')) radio.checked = radio.value === data.mode;
    panel.querySelector('select').value = data.level;
    panel.querySelector('[name="sound"]').checked = data.sound;
  }
  sensor.level = data.level;
  audio.enabled = data.sound;
  $('instructions').textContent = instructions[data.mode];
  $('calibrate').hidden = data.mode !== 'sensor';
}

function message(value) {
  const status = messages[view];
  if (!status) return;
  status.textContent = value;
  status.hidden = !value;
}

function updateHud() {
  $('score').textContent = format(game.score);
  $('best').textContent = format(data.score);
  $('titleBest').textContent = format(data.score);
  $('lives').textContent = displayNumber(game.lives);
  $('stage').textContent = displayNumber(game.stage);
  $('clear').hidden = view !== 'play' || game.state !== 'clear';
}

function handleEvent(name, state) {
  audio.play(name);
  if (state.score > data.score || state.stage > data.stage) {
    data.score = Math.max(data.score, state.score);
    data.stage = Math.max(data.stage, state.stage);
    save(data);
  }
  if (name === 'over') {
    $('finalScore').textContent = format(state.score);
    $('result').textContent = '到達ステージ ' + state.stage + ' / ' +
      (state.score > recordAtStart ? 'ハイスコア更新！' : 'ハイスコア更新なし');
    show('over');
  }
  updateHud();
}

function show(next) {
  input.reset();
  accumulator = 0;
  view = next;
  $('screen').dataset.view = next;
  for (const [name, panel] of Object.entries(views)) panel.hidden = name !== next;
  $('hud').hidden = next === 'title';
  $('pause').disabled = next !== 'play';
  $('controls').hidden = next !== 'play';
  $('keyboardHelp').hidden = activeMode !== 'keyboard';
  for (const button of $('controls').querySelectorAll('[data-input]')) {
    button.hidden = activeMode === 'keyboard' || (activeMode === 'sensor' && button.dataset.input !== 'fire');
  }
  message('');
  updateHud();
}

async function activate(action, button) {
  if (busy) return;
  audio.unlock();
  busy = true;
  button.disabled = true;
  const mode = data.mode;
  const from = view;
  try {
    if (mode === 'sensor' && (action !== 'resume' || activeMode !== mode || !sensor.fresh())) {
      message('端末を自然な向きに構え、センサーの準備をお待ちください。');
      await sensor.enable();
    }
    if (from !== view || mode !== data.mode) return;
    activeMode = mode;
    input.mode = mode;
    if (action !== 'resume') {
      recordAtStart = data.score;
      game.reset();
      handleEvent('stage', game);
    }
    show(document.hidden ? 'pause' : 'play');
  } catch (error) {
    if (from === view && mode === data.mode) {
      message(error.message + ' タッチまたはキーボードを選択してください。');
    }
  } finally {
    button.disabled = false;
    busy = false;
  }
}

function togglePause() {
  if (view === 'play') show('pause');
  else if (view === 'pause') activate('resume', $('resume'));
}
for (const action of ['start', 'resume', 'retry']) {
  $(action).addEventListener('click', () => activate(action, $(action)));
}
$('pause').addEventListener('click', togglePause);
$('calibrate').addEventListener('click', async () => {
  if (busy) return;
  busy = true;
  $('calibrate').disabled = true;
  try {
    if (input.mode !== 'sensor' || !sensor.calibrate()) await sensor.enable();
    activeMode = 'sensor';
    input.mode = 'sensor';
    if (view === 'pause' && data.mode === 'sensor') message('現在の姿勢を基準に設定しました。');
  } catch (error) {
    message(error.message + ' タッチまたはキーボードを選択してください。');
  } finally {
    $('calibrate').disabled = false;
    busy = false;
  }
});
for (const button of document.querySelectorAll('[data-title]')) button.addEventListener('click', () => show('title'));
window.addEventListener('blur', () => input.reset());
document.addEventListener('visibilitychange', () => {
  if (document.hidden && view === 'play') show('pause');
  if (document.hidden) input.reset();
});
window.addEventListener('pagehide', () => {
  if (view === 'play') show('pause');
});

let previous;
function frame(now) {
  const dt = previous === undefined ? 0 : Math.min(C.maxFrame, Math.max(0, (now - previous) / 1000));
  previous = now;
  if (view === 'play') {
    accumulator += dt;
    while (accumulator >= C.step && view === 'play') {
      accumulator -= C.step;
      game.step(C.step, input.read());
    }
  }
  render(game, view === 'title');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(() => {
    $('offline').textContent = 'OFFLINE READY';
  }).catch(() => { $('offline').textContent = 'PWA'; });
}
