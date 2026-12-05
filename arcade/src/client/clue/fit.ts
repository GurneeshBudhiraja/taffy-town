/** Shrinks long clues to the sign's width (container query units). The CSS size class is the fallback. */
export const fitText = (text: string, max: number): { fontSize: string } => ({
  fontSize: `min(${max}px, ${(118 / Math.max(3, text.length)).toFixed(1)}cqw)`,
});
