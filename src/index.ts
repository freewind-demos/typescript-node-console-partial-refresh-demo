// 引入 Node 自带的 readline，后面用它控制光标位置、清行、接收按键。
import readline from "node:readline";

// 预置的长句。
// A 区会把它按固定宽度拆成多行，再做“逐字出现”的动画。
const sentence =
  "终端局部刷新最关键的不是重画得快，而是只改真正变化的那几行，这样信息稳定、闪烁更少、观察成本也更低。";

// A 区每行最多显示 18 个字符。
// 这里按“字符数”而不是终端真实列宽处理，目的是让 demo 逻辑简单、稳定、易读。
const textWidth = 18;
const separatorLine = "------------------------------";

// 只保留按需计算当前帧所需的最小数据。
// 例如：
// - 第 0 帧：一个字都不显示
// - 第 1 帧：显示 1 个字
// - 第 N 帧：显示前 N 个字
const textChars = [...sentence];
const textHeight = Math.max(1, Math.ceil(textChars.length / textWidth));
const totalTextFrameCount = textChars.length + 1;

// 终端布局基准坐标。
// 采用固定行号 + 局部重绘，避免整屏刷新导致闪烁。
// 标题固定在第 0 行。
const titleRow = 0;
// 帮助提示固定在第 1 行。
const helpRow = 1;
// A 区标题固定在第 3 行。
const textLabelRow = 3;
// A 区正文从第 4 行开始。
const textTop = 4;

type ClockLayout = {
  // 分隔线所在行。
  separatorRow: number;
  // B 区标题所在行。
  labelRow: number;
  // B 区时间内容所在行。
  contentRow: number;
};

// 当前播放到哪一帧。
// 0 表示还没显示任何字符。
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

// 直接进入程序主流程。
main();

function main() {
  // 把启动顺序收进入口函数，阅读时先看主流程。
  // 打开按键事件支持，让 stdin 能抛出 keypress。
  readline.emitKeypressEvents(process.stdin);
  // 只有真实终端才支持 raw mode。
  if (process.stdin.isTTY) {
    // 打开 raw mode，这样按键能立刻被捕获，不必等回车。
    process.stdin.setRawMode(true);
    // 确保 stdin 处于读取状态。
    process.stdin.resume();
    // 监听键盘输入。
    process.stdin.on("keypress", (_, key) => {
      // Ctrl+C 时走我们自己的退出逻辑，顺便恢复终端状态。
      if (key.ctrl && key.name === "c") {
        shutdown();
      }
    });
  }

  // 初始化终端状态：
  // - 隐藏光标，避免闪动
  // - 清空屏幕
  // - 光标回到左上角
  // 隐藏光标。
  process.stdout.write("\x1b[?25l");
  // 清空整个屏幕。
  process.stdout.write("\x1b[2J");
  // 光标移到左上角。
  process.stdout.write("\x1b[H");

  // 先画静态布局，再画首帧内容。
  // 画固定不变的标题和帮助说明。
  drawLayout();
  // 画第 0 帧文字，此时正文还是空白。
  drawTextFrame(frameIndex);
  // 画 B 区时间。
  drawClock();

  // A 区每 100ms 前进 1 帧。
  // 注意顺序：
  // 1. 先画 A 区
  // 2. 再画 B 区
  // 因为 A 区变化可能导致 B 区位置变化，必须让 B 最后覆盖到正确位置。
  textTimer = setInterval(() => {
    // 帧索引递增；到最后一帧后回到第 0 帧，形成循环动画。
    frameIndex = (frameIndex + 1) % totalTextFrameCount;
    // 先按新帧重绘 A 区。
    drawTextFrame(frameIndex);
    // 再按新布局重绘 B 区。
    drawClock();
  }, 100);

  // B 区每秒重绘一次当前时间。
  clockTimer = setInterval(() => {
    // 时间和 A 区逻辑独立，所以单独定时刷新。
    drawClock();
  }, 1000);

  // 处理系统信号，保证异常中断时也能恢复终端状态。
  // Ctrl+C 之外，系统层面的 SIGINT 也走同一套清理。
  process.on("SIGINT", shutdown);
  // 进程被终止时同样清理终端。
  process.on("SIGTERM", shutdown);
}

function drawLayout() {
  // 这里只画稳定不变的静态标题。
  // 主标题。
  writeLine(titleRow, "Console 局部刷新 demo");
  // 退出提示。
  writeLine(helpRow, "Ctrl+C 退出");
  // A 区说明。
  writeLine(textLabelRow, "区域 A: 多行文字，0.1 秒出 1 字");
}

function drawTextFrame(index: number) {
  // 当前帧只显示前 index 个字符。
  const visibleChars = textChars.slice(0, index);
  // 把当前可见字符重新切回多行。
  const lines = new Array(textHeight).fill("").map((_, lineIndex) =>
    // 取出当前行对应的字符片段。
    visibleChars
      .slice(lineIndex * textWidth, (lineIndex + 1) * textWidth)
      // 字符数组重新拼成字符串。
      .join("")
      // 用空格补齐整行，避免旧字符残留。
      .padEnd(textWidth, " "),
  );

  // 当前帧可能只显示 1 行，也可能显示 2/3/...行。
  // 先算出 A 区当前实际占用了多少行，再同步 B 区位置。
  // 算出 A 区当前真正非空的行数。
  const nextVisibleTextLineCount = getVisibleLineCount(lines);
  // 根据 A 区行数推导 B 区应该放在哪。
  const nextClockLayout = getClockLayout(textTop, nextVisibleTextLineCount);

  // 只有 B 区位置真的变了，才需要先清旧位置。
  if (!isSameClockLayout(clockLayout, nextClockLayout)) {
    // 清掉旧 B 区，避免旧位置残影。
    clearClockSection(writeLine, clockLayout);
    // 记录新的 B 区布局。
    clockLayout = nextClockLayout;
  }

  // 按当前帧内容重绘 A 区。
  renderTextLines(
    writeLine,
    textTop,
    lines,
    nextVisibleTextLineCount,
    visibleTextLineCount,
  );
  // 更新“上一帧可见行数”，供下一次比较。
  visibleTextLineCount = nextVisibleTextLineCount;
}

function drawClock() {
  // B 区每次都按“当前时间”重绘。
  // 取当前系统时间。
  const now = new Date();
  // 格式化为中文本地时间，且使用 24 小时制。
  const timeText = now.toLocaleString("zh-CN", {
    hour12: false,
  });

  // 分隔线、B 标题、B 内容一起视为 B 区。
  // 这样位置变化后，只要重画一次 B 区，界面就能恢复稳定。
  renderClockSection(writeLine, clockLayout, separatorLine, timeText);
}

function getVisibleLineCount(lines: string[]): number {
  // 从后往前找最后一个非空行。
  // 这样能知道当前帧的 A 区真正占了几行。
  // 先把每一行右侧空格去掉。
  const visibleLineCount = lines
    .map((line) => line.trimEnd())
    // 再过滤掉空行。
    .filter(Boolean)
    // 剩下多少行，就说明当前真正显示了多少行。
    .length;

  // 至少按 1 行处理，保证分隔线/B 区不会顶到 A 标题上。
  return visibleLineCount || 1;
}

function getClockLayout(
  textStartRow: number,
  visibleLineCount: number,
): ClockLayout {
  // B 区位置始终贴着 A 区当前可见内容：
  // A 内容最后一行之后放分隔线
  // 分隔线之后放 B 标题
  // 再下一行放 B 时间
  // 分隔线紧跟在 A 区最后一行后面。
  const separatorRow = textStartRow + visibleLineCount;
  // B 区标题放在分隔线下一行。
  const labelRow = separatorRow + 1;
  // B 区内容放在标题下一行。
  const contentRow = labelRow + 1;

  // 返回完整布局对象。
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
  // 旧布局不存在时，必然不相同。
  if (!left) {
    return false;
  }

  // 三个关键行号都相同，才算同一布局。
  return (
    left.separatorRow === right.separatorRow &&
    left.labelRow === right.labelRow &&
    left.contentRow === right.contentRow
  );
}

function renderTextLines(
  writeLine: (row: number, content: string) => void,
  startRow: number,
  lines: string[],
  nextVisibleLineCount: number,
  prevVisibleLineCount: number,
) {
  // 只重绘当前真正可见的 A 区内容。
  // 这样不会把 B 区所在区域误清空。
  for (let offset = 0; offset < nextVisibleLineCount; offset += 1) {
    // 每一行正文前加两个空格，形成缩进。
    writeLine(startRow + offset, `  ${lines[offset]}`);
  }

  // 如果上一帧比当前帧显示的行更多，需要把多余旧行清掉。
  // 例如动画从多行状态回到第 0 帧时，旧字符不能残留。
  for (let offset = nextVisibleLineCount; offset < prevVisibleLineCount; offset += 1) {
    // 把多出来的旧行直接清空。
    writeLine(startRow + offset, "");
  }
}

function renderClockSection(
  writeLine: (row: number, content: string) => void,
  layout: ClockLayout | undefined,
  separator: string,
  timeText: string,
) {
  // 还没拿到 B 区布局时，没法渲染，直接返回。
  if (!layout) {
    return;
  }

  // 分隔线。
  writeLine(layout.separatorRow, separator);
  // B 区标题。
  writeLine(layout.labelRow, "区域 B: 当前时间，每秒更新");
  // 当前时间内容。
  writeLine(layout.contentRow, `  ${timeText}`);
  // 补充说明。
  writeLine(layout.contentRow + 1, "  仅这一小块按秒重绘");
}

function clearClockSection(
  writeLine: (row: number, content: string) => void,
  layout: ClockLayout | undefined,
) {
  // 初始状态下 B 区还没有坐标，直接跳过。
  if (!layout) {
    return;
  }

  // 清掉旧分隔线、旧标题、旧时间内容。
  // 清分隔线。
  writeLine(layout.separatorRow, "");
  // 清标题。
  writeLine(layout.labelRow, "");
  // 清时间。
  writeLine(layout.contentRow, "");
  // 清补充说明。
  writeLine(layout.contentRow + 1, "");
}

function writeLine(row: number, content: string) {
  // 终端局部刷新的基础原语：
  // 1. 把光标移动到指定行
  // 2. 清掉这一整行旧内容
  // 3. 写入新内容
  // 把光标移动到目标行的第 0 列。
  readline.cursorTo(process.stdout, 0, row);
  // 清空当前整行旧内容。
  readline.clearLine(process.stdout, 0);
  // 写入新内容。
  process.stdout.write(content);
}

function shutdown() {
  // 停掉所有定时器，避免退出过程中继续写终端。
  if (textTimer) {
    // 停止 A 区动画定时器。
    clearInterval(textTimer);
  }

  if (clockTimer) {
    // 停止 B 区时钟定时器。
    clearInterval(clockTimer);
  }

  // 清理 B 区，恢复光标显示，并把光标移到较下方安全位置。
  // 否则退出后 shell 提示符可能落在动画区域里。
  // 清掉旧 B 区内容。
  clearClockSection(writeLine, clockLayout);
  // 计算 shell 提示符应该落在哪一行更安全。
  const exitRow = clockLayout ? clockLayout.contentRow + 3 : textTop + textHeight + 4;
  // 先确保这一行本身是空的。
  writeLine(exitRow, "");
  // 光标移动到安全行开头。
  readline.cursorTo(process.stdout, 0, exitRow);
  // 恢复光标可见。
  process.stdout.write("\x1b[?25h");

  if (process.stdin.isTTY) {
    // 退出前恢复 raw mode，避免影响后续 shell 输入。
    process.stdin.setRawMode(false);
  }

  // 以成功状态码退出进程。
  process.exit(0);
}
