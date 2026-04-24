import readline from "node:readline";

const sentence =
  "终端局部刷新最关键的不是重画得快，而是只改真正变化的那几行，这样信息稳定、闪烁更少、观察成本也更低。";

const textWidth = 18;
const textLines = wrapByWidth(sentence, textWidth);
const textHeight = textLines.length;
const textFrames = buildFrames(textLines);
const titleRow = 0;
const helpRow = 1;
const textLabelRow = 3;
const textTop = 4;

let frameIndex = 0;
let textTimer: NodeJS.Timeout | undefined;
let clockTimer: NodeJS.Timeout | undefined;
let visibleTextLineCount = 0;
let separatorRow = -1;
let clockLabelRow = -1;
let clockTop = -1;

readline.emitKeypressEvents(process.stdin);
if (process.stdin.isTTY) {
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.on("keypress", (_, key) => {
    if (key.ctrl && key.name === "c") {
      shutdown();
    }
  });
}

process.stdout.write("\x1b[?25l");
process.stdout.write("\x1b[2J");
process.stdout.write("\x1b[H");

drawLayout();
drawTextFrame(frameIndex);
drawClock();

textTimer = setInterval(() => {
  frameIndex = (frameIndex + 1) % textFrames.length;
  drawTextFrame(frameIndex);
  drawClock();
}, 100);

clockTimer = setInterval(() => {
  drawClock();
}, 1000);

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

function drawLayout() {
  writeLine(titleRow, "Console 局部刷新 demo");
  writeLine(helpRow, "Ctrl+C 退出");
  writeLine(textLabelRow, "区域 A: 多行文字，0.1 秒出 1 字");
}

function drawTextFrame(index: number) {
  const lines = textFrames[index];
  const nextVisibleTextLineCount = getVisibleLineCount(lines);
  syncClockPosition(nextVisibleTextLineCount);

  for (let offset = 0; offset < nextVisibleTextLineCount; offset += 1) {
    writeLine(textTop + offset, `  ${lines[offset]}`);
  }

  for (
    let offset = nextVisibleTextLineCount;
    offset < visibleTextLineCount;
    offset += 1
  ) {
    writeLine(textTop + offset, "");
  }

  visibleTextLineCount = nextVisibleTextLineCount;
}

function drawClock() {
  const now = new Date();
  const timeText = now.toLocaleString("zh-CN", {
    hour12: false,
  });

  writeLine(separatorRow, "------------------------------");
  writeLine(clockLabelRow, "区域 B: 当前时间，每秒更新");
  writeLine(clockTop, `  ${timeText}`);
  writeLine(clockTop + 1, "  仅这一小块按秒重绘");
}

function writeLine(row: number, content: string) {
  readline.cursorTo(process.stdout, 0, row);
  readline.clearLine(process.stdout, 0);
  process.stdout.write(content);
}

function wrapByWidth(
  input: string,
  width: number,
): string[] {
  const chars = Array.from(input);
  const lines: string[] = [];

  for (let i = 0; i < chars.length; i += width) {
    lines.push(chars.slice(i, i + width).join(""));
  }

  return lines;
}

function buildFrames(lines: string[]): string[][] {
  const flat = lines.join("");
  const frames: string[][] = [];

  for (let count = 0; count <= flat.length; count += 1) {
    const visible = flat.slice(0, count);
    const chars = Array.from(visible);
    const frameLines: string[] = [];

    for (let i = 0; i < textHeight; i += 1) {
      const line = chars.slice(i * textWidth, (i + 1) * textWidth).join("");
      frameLines.push(line.padEnd(textWidth, " "));
    }

    frames.push(frameLines);
  }

  return frames;
}

function syncClockPosition(nextVisibleTextLineCount: number): boolean {
  const nextSeparatorRow = textTop + nextVisibleTextLineCount;
  const nextClockLabelRow = nextSeparatorRow + 1;
  const nextClockTop = nextClockLabelRow + 1;

  if (nextClockLabelRow === clockLabelRow) {
    return false;
  }

  clearClockSection();
  separatorRow = nextSeparatorRow;
  clockLabelRow = nextClockLabelRow;
  clockTop = nextClockTop;
  return true;
}

function getVisibleLineCount(lines: string[]): number {
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (lines[i].trimEnd() !== "") {
      return i + 1;
    }
  }

  return 1;
}

function clearClockSection() {
  if (separatorRow < 0) {
    return;
  }

  writeLine(separatorRow, "");
  writeLine(clockLabelRow, "");
  writeLine(clockTop, "");
  writeLine(clockTop + 1, "");
}

function shutdown() {
  if (textTimer) {
    clearInterval(textTimer);
  }

  if (clockTimer) {
    clearInterval(clockTimer);
  }

  clearClockSection();
  writeLine(clockTop + 3, "");
  readline.cursorTo(process.stdout, 0, clockTop + 3);
  process.stdout.write("\x1b[?25h");

  if (process.stdin.isTTY) {
    process.stdin.setRawMode(false);
  }

  process.exit(0);
}
