export function wrapByWidth(
  input: string,
  width: number,
): string[] {
  // 用 Array.from 按字符拆分，避免直接按 UTF-16 code unit 切。
  const chars = Array.from(input);
  const lines: string[] = [];

  for (let i = 0; i < chars.length; i += width) {
    lines.push(chars.slice(i, i + width).join(""));
  }

  return lines;
}

export function buildFrames(
  lines: string[],
  lineWidth: number,
  lineCount: number,
): string[][] {
  // 把所有行拼平后，逐字截取，生成完整动画帧序列。
  // 每一帧仍然保持“二维行数组”结构，便于直接按行渲染。
  const flat = lines.join("");
  const frames: string[][] = [];

  for (let count = 0; count <= flat.length; count += 1) {
    const visible = flat.slice(0, count);
    const chars = Array.from(visible);
    const frameLines: string[] = [];

    for (let i = 0; i < lineCount; i += 1) {
      // 每行不足 lineWidth 时右侧补空格。
      // 这样旧字符会被新帧完整覆盖，不会出现半行残影。
      const line = chars.slice(i * lineWidth, (i + 1) * lineWidth).join("");
      frameLines.push(line.padEnd(lineWidth, " "));
    }

    frames.push(frameLines);
  }

  return frames;
}
