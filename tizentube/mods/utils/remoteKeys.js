export const SPEED_PRESETS = [1, 1.25, 1.5, 2];

// The next preset above the current speed, wrapping back to the first.
export function nextSpeed(current) {
  const speed = Number(current) || 1;
  return SPEED_PRESETS.find((p) => p > speed + 0.001) ?? SPEED_PRESETS[0];
}
