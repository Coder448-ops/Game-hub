/** Straight-line arcade hint: reflects off side walls, ignores future block/ability impacts. */
export function predictLanding(
  ball: { x: number; y: number; vx: number; vy: number },
  rail = 550,
): number | null {
  if (
    ![ball.x, ball.y, ball.vx, ball.vy, rail].every(Number.isFinite) ||
    ball.vy <= 0 ||
    ball.y > rail
  )
    return null;
  const span = 1000;
  const projected = ball.x + (ball.vx * (rail - ball.y)) / ball.vy - 60;
  const folded = ((projected % (2 * span)) + 2 * span) % (2 * span);
  return 60 + (folded <= span ? folded : 2 * span - folded);
}
