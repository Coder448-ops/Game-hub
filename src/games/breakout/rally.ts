/** Arcade controls/rewards, deliberately separate from character techniques. */
export function serveVelocity(aim: number) {
  const angle = Math.max(-1, Math.min(1, Number.isFinite(aim) ? aim : 0.4));
  return { vx: Math.sin(angle) * 385, vy: -Math.cos(angle) * 385 };
}
export const rallyGoal = 5;
