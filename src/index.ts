import readline from "node:readline";

// 预置的长句。
// A 区会把它按固定宽度拆成多行，再做“逐字出现”的动画。
const sentence =
  "终端局部刷新最关键的不是重画得快，而是只改真正变化的那几行，这样信息稳定、闪烁更少、观察成本也更低。";

// A 区每行最多显示 18 个字符。
// 这里按“字符数”而不是终端真实列宽处理，目的是让 demo 逻辑简单、稳定、易读。
const textWidth = 18;
const separatorLine = "------------------------------";

// 先把整句切成目标行，再预生成所有动画帧。
// 例如：
// - 第 0 帧：一个字都不显示
// - 第 1 帧：显示 1 个字
// - 第 N 帧：显示前 N 个字
const textLines = wrapByWidth(sentence, textWidth);
const textHeight = textLines.length;
const textFrames = buildFrames(textLines, textWidth, textHeight);

// 终端布局基准坐标。
// 采用固定行号 + 局部重绘，避免整屏刷新导致闪烁。
const titleRow = 0;
const helpRow = 1;
const textLabelRow = 3;
const textTop = 4;

type ClockLayout = {
  separatorRow: number;
  labelRow: number;
  contentRow: number;
};

// 当前播放到哪一帧。
let frameIndex = 0;

// 两个独立定时器：
// - textTimer：驱动 A 区逐字动画
// - clockTimer：驱动 B 区时间更新
let textTimer: NodeJS.Timeout | undefined;
let clockTimer: NodeJS.Timeout | undefined;

// A 区当前实际可见了多少行。
// 这个值很关键：
// - A 区只重绘当前可见行，避免误伤 B 区
// - B 区的位置要根据它动态下移
let visibleTextLineCount = 0;

// B 区当前布局。
// 这里只保留“当前结果”这个状态；
// 布局计算本身交给纯函数，根据参数现算。
let clockLayout: ClockLayout | undefined;

// 打开按键事件，支持 Ctrl+C 平滑退出。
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

// 初始化终端状态：
// - 隐藏光标，避免闪动
// - 清空屏幕
// - 光标回到左上角
process.stdout.write("\x1b[?25l");
process.stdout.write("\x1b[2J");
process.stdout.write("\x1b[H");

// 先画静态布局，再画首帧内容。
drawLayout();
drawTextFrame(frameIndex);
drawClock();

// A 区每 100ms 前进 1 帧。
// 注意顺序：
// 1. 先画 A 区
// 2. 再画 B 区
// 因为 A 区变化可能导致 B 区位置变化，必须让 B 最后覆盖到正确位置。
textTimer = setInterval(() => {
  frameIndex = (frameIndex + 1) % textFrames.length;
  drawTextFrame(frameIndex);
  drawClock();
}, 100);

// B 区每秒重绘一次当前时间。
clockTimer = setInterval(() => {
  drawClock();
}, 1000);

// 处理系统信号，保证异常中断时也能恢复终端状态。
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

function drawLayout() {
  // 这里只画稳定不变的静态标题。
  writeLine(titleRow, "Console 局部刷新 demo");
  writeLine(helpRow, "Ctrl+C 退出");
  writeLine(textLabelRow, "区域 A: 多行文字，0.1 秒出 1 字");
}

function drawTextFrame(index: number) {
  const lines = textFrames[index];

  // 当前帧可能只显示 1 行，也可能显示 2/3/...行。
  // 先算出 A 区当前实际占用了多少行，再同步 B 区位置。
  const nextVisibleTextLineCount = getVisibleLineCount(lines);
  const nextClockLayout = getClockLayout(textTop, nextVisibleTextLineCount);

  if (!isSameClockLayout(clockLayout, nextClockLayout)) {
    clearClockSection(writeLine, clockLayout);
    clockLayout = nextClockLayout;
  }

  renderTextLines(
    writeLine,
    textTop,
    lines,
    nextVisibleTextLineCount,
    visibleTextLineCount,
  );
  visibleTextLineCount = nextVisibleTextLineCount;
}

function drawClock() {
  // B 区每次都按“当前时间”重绘。
  const now = new Date();
  const timeText = now.toLocaleString("zh-CN", {
    hour12: false,
  });

  // 分隔线、B 标题、B 内容一起视为 B 区。
  // 这样位置变化后，只要重画一次 B 区，界面就能恢复稳定。
  renderClockSection(writeLine, clockLayout, separatorLine, timeText);
}

function writeLine(row: number, content: string) {
  // 终端局部刷新的基础原语：
  // 1. 把光标移动到指定行
  // 2. 清掉这一整行旧内容
  // 3. 写入新内容
  readline.cursorTo(process.stdout, 0, row);
  readline.clearLine(process.stdout, 0);
  process.stdout.write(content);
}

function wrapByWidth(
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

function buildFrames(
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
      // 每行不足 textWidth 时右侧补空格。
      // 这样旧字符会被新帧完整覆盖，不会出现半行残影。
      const line = chars.slice(i * lineWidth, (i + 1) * lineWidth).join("");
      frameLines.push(line.padEnd(lineWidth, " "));
    }

    frames.push(frameLines);
  }

  return frames;
}

function getClockLayout(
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

function isSameClockLayout(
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

function getVisibleLineCount(lines: string[]): number {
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

function renderTextLines(
  write: typeof writeLine,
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

function renderClockSection(
  write: typeof writeLine,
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

function clearClockSection(
  write: typeof writeLine,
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

function shutdown() {
  // 停掉所有定时器，避免退出过程中继续写终端。
  if (textTimer) {
    clearInterval(textTimer);
  }

  if (clockTimer) {
    clearInterval(clockTimer);
  }

  // 清理 B 区，恢复光标显示，并把光标移到较下方安全位置。
  // 否则退出后 shell 提示符可能落在动画区域里。
  clearClockSection(writeLine, clockLayout);
  const exitRow = clockLayout ? clockLayout.contentRow + 3 : textTop + textHeight + 4;
  writeLine(exitRow, "");
  readline.cursorTo(process.stdout, 0, exitRow);
  process.stdout.write("\x1b[?25h");

  if (process.stdin.isTTY) {
    // 退出前恢复 raw mode，避免影响后续 shell 输入。
    process.stdin.setRawMode(false);
  }

  process.exit(0);
}
