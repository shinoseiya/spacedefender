const key = 'space-defender:v1';
export function load() {
  let data;
  try { data = JSON.parse(localStorage.getItem(key)); } catch {}
  const saved = data && typeof data === 'object' ? data : {};
  return {
    score: Number.isSafeInteger(saved.score) && saved.score >= 0 ? saved.score : 0,
    stage: Number.isSafeInteger(saved.stage) && saved.stage >= 0 ? saved.stage : 0,
    mode: ['sensor', 'keyboard', 'touch'].includes(saved.mode) ? saved.mode : 'sensor',
    level: ['high', 'normal', 'low'].includes(saved.level) ? saved.level : 'normal',
    sound: typeof saved.sound === 'boolean' ? saved.sound : true
  };
}

export function save(data) {
  try { localStorage.setItem(key, JSON.stringify(data)); } catch {}
}
