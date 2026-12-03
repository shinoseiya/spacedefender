import { config as C } from './config.js';

export const art = [
  ['00011000','00111100','01100110','11111111','10100101','01011010'],
  ['01000010','11100111','10111101','01111110','00100100','01000010'],
  ['00011000','00111100','11111111','11011011','01111110','00100100'],
  ['10000001','11000011','01111110','11100111','00111100','01000010'],
  ['01011010','01111110','11011011','11111111','00100100','01100110'],
  ['000010000','000111000','000101000','100111001','111111111','011111110','001000100']
];
const colors = ['#ff8ae6', '#c49cff', '#8bafff', '#54ecff', '#54ecff', '#b7ff84'];
const stars = Array.from({ length: 105 }, (_, i) => ({
  x: (i * 271 + i * i * 17) % C.width,
  y: (i * 103 + i * i * 7) % C.height,
  size: i % 11 === 0 ? 2 : 1,
  opacity: 0.17 + (i % 8) / 14
}));

export function drawSprite(ctx, pattern, x, y, size, color) {
  ctx.fillStyle = color;
  pattern.forEach((row, j) => [...row].forEach((pixel, i) => {
    if (pixel === '1') ctx.fillRect(Math.round(x + i * size), Math.round(y + j * size), size, size);
  }));
}

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return (game, title) => {
    ctx.fillStyle = '#070b19';
    ctx.fillRect(0, 0, C.width, C.height);
    for (const star of stars) {
      ctx.fillStyle = 'rgba(158,193,255,' + star.opacity + ')';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    if (title) return;
    ctx.fillStyle = '#243756';
    ctx.fillRect(0, C.playerY + 23, C.width, 1);
    for (const enemy of game.enemies) {
      const frame = Math.floor(game.elapsed * 5) % 2;
      const sprite = art[enemy.row];
      drawSprite(ctx, frame ? [...sprite.slice(0, -1), sprite.at(-1).replace(/0/g, 'x').replace(/1/g, '0').replace(/x/g, '1')] : sprite,
        enemy.x, enemy.y, 3, colors[enemy.row]);
    }
    ctx.fillStyle = '#4ccca1';
    for (const wall of game.walls) ctx.fillRect(wall.x, wall.y, wall.w - 0.65, wall.h - 0.65);
    for (const [color, bullets] of [['#f7ff96', game.playerBullets], ['#ff806f', game.enemyBullets]]) {
      ctx.fillStyle = color;
      for (const bullet of bullets) ctx.fillRect(bullet.x - bullet.w / 2, bullet.y - bullet.h / 2, bullet.w, bullet.h);
    }
    if (!game.invulnerable || Math.floor(game.invulnerable * 14) % 2 === 0) {
      drawSprite(ctx, art[5], game.player.x + 3, game.player.y, 2, colors[5]);
    }
    for (const effect of game.effects) {
      ctx.fillStyle = colors[effect.color];
      ctx.globalAlpha = effect.life / 0.34;
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        const distance = 4 + (0.34 - effect.life) * 48;
        ctx.fillRect(effect.x + Math.cos(angle) * distance, effect.y + Math.sin(angle) * distance, 3, 3);
      }
      ctx.globalAlpha = 1;
    }
  };
}
