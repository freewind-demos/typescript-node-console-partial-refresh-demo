export function wrapByWidth(
  input: string,
  width: number,
): string[] {
  // 用 Array.from 按字符拆分，避免直接按 UTF-16 code unit 切。
  const chars = Array.from(input);
  return Array.from(
    { length: Math.ceil(chars.length / width) },
    (_, index) => chars.slice(index * width, (index + 1) * width).join(""),
  );
}
