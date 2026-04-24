export function getVisibleLineCount(lines: string[]): number {
  // 从后往前找最后一个非空行。
  // 这样能知道当前帧的 A 区真正占了几行。
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (lines[i].trimEnd() !== "") {
      return i + 1;
    }
  }

  // 至少按 1 行处理，保证分隔线/B 区不会顶到 A 标题上。
  return 1;
}
