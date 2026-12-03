export const config = Object.freeze({
  width: 360, height: 540,
  playerSpeed: 180, playerY: 505, playerWidth: 24, playerHeight: 14,
  playerBulletSpeed: 360, enemyBulletSpeed: 130, fireInterval: 0.35, maxPlayerBullets: 2,
  rows: 5, columns: 8, enemyWidth: 24, enemyHeight: 16, columnGap: 34, rowGap: 32,
  enemySpeed: 25, maxEnemySpeed: 160, speedPerStage: 9, descent: 12,
  firstShotInterval: 1.26, minimumShotInterval: 0.32, shotRateMultiplier: 0.88,
  wallCount: 4, wallY: 425, wallCell: 4,
  startingLives: 3, invulnerability: 1.5, stageDelay: 1.25, points: [30, 20, 20, 10, 10],
  step: 1 / 120, maxFrame: 0.1
});
