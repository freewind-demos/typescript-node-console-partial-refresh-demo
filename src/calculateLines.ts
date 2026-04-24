import { wrapByWidth } from "./utils/wrapByWidth.js";

const TITLE_LINES = [
  "Console 局部刷新 demo",
  "Ctrl+C 退出",
  "区域 A: 多行文字，0.1 秒出 1 字",
];

const SEPARATOR_LINE = "------------------------------";
const CLOCK_LINES = [
  "区域 B: 当前时间，每秒更新",
  "  仅这一小块按秒重绘",
];

export function calculateLines(
  displayedText: string,
  textWidth: number,
  timeText: string,
): string[] {
  return [
    ...TITLE_LINES,
    ...wrapByWidth(displayedText, textWidth).map((line) => line.padEnd(textWidth, " ")),
    SEPARATOR_LINE,
    CLOCK_LINES[0],
    `  ${timeText}`,
    CLOCK_LINES[1],
  ];
}
