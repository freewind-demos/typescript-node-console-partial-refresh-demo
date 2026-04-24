import type { ClockLayout } from "./clock-layout.js";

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
