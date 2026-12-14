// 滑杆中点对应原始体型。两侧分别插值，保留各物种不同的缩放范围。
export function sizeMultiplier(level, min, max) {
  if (level <= 0) return min;
  if (level >= 10) return max;
  return 1 + (level - 5) / 5 * (level < 5 ? 1 - min : max - 1);
}
