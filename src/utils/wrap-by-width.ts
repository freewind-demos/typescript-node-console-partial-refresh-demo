export function wrapByWidth(
  input: string,
  width: number,
): string[] {
  // 用展开按字符拆分，避免直接按 UTF-16 code unit 切。
  const chars = [...input];
  return new Array(Math.ceil(chars.length / width))
    .fill("")
    .map((_, index) => chars.slice(index * width, (index + 1) * width).join(""));
}
