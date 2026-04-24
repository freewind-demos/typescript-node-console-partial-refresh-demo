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
