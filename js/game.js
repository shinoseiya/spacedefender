import { config as C } from './config.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const wallPattern = ['0111111110', '1111111111', '1111111111', '1111111111', '1110000111', '1100000011'];

export class Game {
  constructor(onEvent = () => {}, random = Math.random) {
    this.onEvent = onEvent;
    this.random = random;
    this.reset();
  }

  reset() {
    this.score = 0;
    this.stage = 1;
    this.lives = C.startingLives;
    this.invulnerable = 0;
    this.setupStage();
  }

  setupStage() {
    this.state = 'active';
    this.player = { x: C.width / 2 - C.playerWidth / 2, y: C.playerY, w: C.playerWidth, h: C.playerHeight };
    this.enemies = Array.from({ length: C.rows * C.columns }, (_, i) => {
      const row = Math.floor(i / C.columns);
      const column = i % C.columns;
      const left = (C.width - (C.columns - 1) * C.columnGap - C.enemyWidth) / 2;
      return { row, column, x: left + column * C.columnGap, y: 66 + row * C.rowGap, w: C.enemyWidth, h: C.enemyHeight };
    });
    const spacing = C.width / (C.wallCount + 1);
    this.walls = Array.from({ length: C.wallCount }, (_, i) =>
      wallPattern.flatMap((line, row) => [...line].flatMap((cell, column) => cell === '1' ? [{
        x: (i + 1) * spacing + (column - line.length / 2) * C.wallCell,
        y: C.wallY + row * C.wallCell, w: C.wallCell, h: C.wallCell
      }] : []))).flat();
    this.playerBullets = [];
    this.enemyBullets = [];
    this.effects = [];
    this.direction = 1;
    this.fireTime = 0;
    this.shotTime = this.shotInterval();
    this.transitionTime = 0;
    this.elapsed = 0;
  }

  shotInterval() {
    return Math.max(C.minimumShotInterval, C.firstShotInterval * C.shotRateMultiplier ** (this.stage - 1) * (0.8 + this.random() * 0.4));
  }

  step(dt, { moveDirection, fire }) {
    if (this.state === 'over') return;
    this.elapsed += dt;
    for (const effect of this.effects) effect.life -= dt;
    this.effects = this.effects.filter(effect => effect.life > 0);
    if (this.state === 'clear') {
      this.transitionTime -= dt;
      if (this.transitionTime <= 0) {
        this.stage++;
        this.setupStage();
        this.onEvent('stage', this);
      }
      return;
    }

    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.player.x = clamp(this.player.x + moveDirection * C.playerSpeed * dt, 5, C.width - this.player.w - 5);
    this.fireTime = Math.max(0, this.fireTime - dt);
    if (fire && this.fireTime <= 1e-9 && this.playerBullets.length < C.maxPlayerBullets) {
      this.playerBullets.push({ x: this.player.x + this.player.w / 2, y: this.player.y - 4, w: 3, h: 9 });
      this.fireTime = C.fireInterval;
      this.onEvent('shoot', this);
    }

    this.moveEnemies(dt);
    if (this.state === 'over') return;

    this.advanceBullets(this.playerBullets, -C.playerBulletSpeed * dt, this.enemies, enemy => {
      this.enemies.splice(this.enemies.indexOf(enemy), 1);
      this.score += C.points[enemy.row];
      this.burst(enemy, enemy.row);
      this.onEvent('destroy', this);
    });

    if (!this.enemies.length) {
      this.state = 'clear';
      this.transitionTime = C.stageDelay;
      this.onEvent('clear', this);
      return;
    }

    this.shotTime -= dt;
    if (this.shotTime <= 0) {
      const bottom = new Map();
      for (const enemy of this.enemies) {
        if (!bottom.has(enemy.column) || bottom.get(enemy.column).row < enemy.row) bottom.set(enemy.column, enemy);
      }
      const shooter = [...bottom.values()][Math.floor(this.random() * bottom.size)];
      this.enemyBullets.push({ x: shooter.x + shooter.w / 2, y: shooter.y + shooter.h + 4, w: 4, h: 8 });
      this.shotTime = this.shotInterval();
    }

    this.advanceBullets(this.enemyBullets, C.enemyBulletSpeed * dt, [this.player], () => {
      if (this.invulnerable > 0 || this.state === 'over') return;
      this.lives--;
      this.invulnerable = C.invulnerability;
      this.burst(this.player, 5);
      this.onEvent('hit', this);
      if (!this.lives) this.end();
    });
  }

  moveEnemies(dt) {
    const left = Math.min(...this.enemies.map(enemy => enemy.x));
    const right = Math.max(...this.enemies.map(enemy => enemy.x + enemy.w));
    const progress = (C.rows * C.columns - this.enemies.length) / (C.rows * C.columns - 1);
    const speed = Math.min(C.maxEnemySpeed, C.enemySpeed + (this.stage - 1) * C.speedPerStage +
      (C.maxEnemySpeed - C.enemySpeed) * progress ** 1.5);
    const distance = this.direction * speed * dt;
    const shift = clamp(distance, 8 - left, C.width - 8 - right);
    const turn = this.direction < 0 ? left + shift <= 8 : right + shift >= C.width - 8;
    for (const enemy of this.enemies) {
      enemy.x += shift;
      if (turn) enemy.y += C.descent;
    }
    if (turn) this.direction *= -1;
    if (this.enemies.some(enemy => enemy.y + enemy.h >= this.player.y)) this.end();
  }

  advanceBullets(bullets, dy, targets, impact) {
    for (let i = 0; i < bullets.length;) {
      const bullet = bullets[i];
      let nearest = Infinity;
      let hit = null;
      let wallHit = false;
      // Sweep the bullet's center against each collider expanded by its half size.
      for (const [isWall, rectangles] of [[true, this.walls], [false, targets]]) {
        for (const rect of rectangles) {
          if (bullet.x + bullet.w / 2 <= rect.x || bullet.x - bullet.w / 2 >= rect.x + rect.w) continue;
          const low = rect.y - bullet.h / 2;
          const high = rect.y + rect.h + bullet.h / 2;
          const entry = ((dy > 0 ? low : high) - bullet.y) / dy;
          const exit = ((dy > 0 ? high : low) - bullet.y) / dy;
          const time = Math.max(0, entry);
          if (exit >= 0 && time <= 1 && time < nearest) {
            nearest = time;
            hit = rect;
            wallHit = isWall;
          }
        }
      }
      if (hit) {
        if (wallHit) this.walls.splice(this.walls.indexOf(hit), 1);
        else impact(hit);
      }
      bullet.y += dy;
      if (hit || bullet.y < -bullet.h || bullet.y > C.height + bullet.h) bullets.splice(i, 1);
      else i++;
    }
  }

  burst(rect, color) {
    this.effects.push({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2, color, life: 0.34 });
  }

  end() {
    this.state = 'over';
    this.onEvent('over', this);
  }
}
