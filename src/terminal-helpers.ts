export type ClockLayout = {
  separatorRow: number;
  labelRow: number;
  contentRow: number;
};

export type WriteLine = (row: number, content: string) => void;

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

export function getClockLayout(
  textStartRow: number,
  visibleLineCount: number,
): ClockLayout {
  // B 区位置始终贴着 A 区当前可见内容：
  // A 内容最后一行之后放分隔线
  // 分隔线之后放 B 标题
  // 再下一行放 B 时间
  const separatorRow = textStartRow + visibleLineCount;
  const labelRow = separatorRow + 1;
  const contentRow = labelRow + 1;

  return {
    separatorRow,
    labelRow,
    contentRow,
  };
}

export function isSameClockLayout(
  left: ClockLayout | undefined,
  right: ClockLayout,
): boolean {
  if (!left) {
    return false;
  }

  return (
    left.separatorRow === right.separatorRow &&
    left.labelRow === right.labelRow &&
    left.contentRow === right.contentRow
  );
}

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

export function renderTextLines(
  write: WriteLine,
  startRow: number,
  lines: string[],
  nextVisibleLineCount: number,
  prevVisibleLineCount: number,
) {
  // 只重绘当前真正可见的 A 区内容。
  // 这样不会把 B 区所在区域误清空。
  for (let offset = 0; offset < nextVisibleLineCount; offset += 1) {
    write(startRow + offset, `  ${lines[offset]}`);
  }

  // 如果上一帧比当前帧显示的行更多，需要把多余旧行清掉。
  // 例如动画从多行状态回到第 0 帧时，旧字符不能残留。
  for (let offset = nextVisibleLineCount; offset < prevVisibleLineCount; offset += 1) {
    write(startRow + offset, "");
  }
}

export function renderClockSection(
  write: WriteLine,
  layout: ClockLayout | undefined,
  separator: string,
  timeText: string,
) {
  if (!layout) {
    return;
  }

  write(layout.separatorRow, separator);
  write(layout.labelRow, "区域 B: 当前时间，每秒更新");
  write(layout.contentRow, `  ${timeText}`);
  write(layout.contentRow + 1, "  仅这一小块按秒重绘");
}

export function clearClockSection(
  write: WriteLine,
  layout: ClockLayout | undefined,
) {
  // 初始状态下 B 区还没有坐标，直接跳过。
  if (!layout) {
    return;
  }

  // 清掉旧分隔线、旧标题、旧时间内容。
  write(layout.separatorRow, "");
  write(layout.labelRow, "");
  write(layout.contentRow, "");
  write(layout.contentRow + 1, "");
}
