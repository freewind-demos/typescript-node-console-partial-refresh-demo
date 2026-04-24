export function buildFrames(
  lines: string[],
  lineWidth: number,
  lineCount: number,
): string[][] {
  // 把所有行拼平后，逐字截取，生成完整动画帧序列。
  // 每一帧仍然保持“二维行数组”结构，便于直接按行渲染。
  const chars = [...lines.join("")];
  return new Array(chars.length + 1).fill("").map((_, count) => {
    const visibleChars = chars.slice(0, count);

    return new Array(lineCount).fill("").map((_, index) =>
      // 每行不足 lineWidth 时右侧补空格。
      // 这样旧字符会被新帧完整覆盖，不会出现半行残影。
      visibleChars
        .slice(index * lineWidth, (index + 1) * lineWidth)
        .join("")
        .padEnd(lineWidth, " "),
    );
  });
}
