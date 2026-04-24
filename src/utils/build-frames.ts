export function buildFrames(
  lines: string[],
  lineWidth: number,
  lineCount: number,
): string[][] {
  // 把所有行拼平后，逐字截取，生成完整动画帧序列。
  // 每一帧仍然保持“二维行数组”结构，便于直接按行渲染。
  const flat = lines.join("");
  return Array.from({ length: flat.length + 1 }, (_, count) => {
    const chars = Array.from(flat.slice(0, count));

    return Array.from({ length: lineCount }, (_, index) =>
      // 每行不足 lineWidth 时右侧补空格。
      // 这样旧字符会被新帧完整覆盖，不会出现半行残影。
      chars
        .slice(index * lineWidth, (index + 1) * lineWidth)
        .join("")
        .padEnd(lineWidth, " "),
    );
  });
}
