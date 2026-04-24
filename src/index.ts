// 引入 readline，后面用它控制终端光标与按键事件。
import readline from "node:readline";
// 负责把“当前显示文本 + 时间”转换成最终要画的整组行。
import { calculateLines } from "./calculateLines.js";
// 负责取当前时间字符串。
import { getTime } from "./utils/getTime.js";

// A 区正文每行最多显示 18 个字符。
const TEXT_WIDTH = 18;
// A 区要逐字展示的原始长句。
const SENTENCE =
  "终端局部刷新最关键的不是重画得快，而是只改真正变化的那几行，这样信息稳定、闪烁更少、观察成本也更低。";

// 记录当前屏幕上已经画过的完整行数组，用于后续逐行 diff。
let currentLines: string[] = [];
// 记录当前已经显示到原句的第几个字符。
let displayedTextEndIndex = 0;
// 记录 B 区当前时间文本。
let timeText = getTime();

// A 区逐字动画定时器。
let textTimer: NodeJS.Timeout | undefined;
// B 区时钟刷新定时器。
let clockTimer: NodeJS.Timeout | undefined;

// 直接进入程序主流程。
main();

function main() {
  // 当前已显示的动态文本。
  let displayedText = "";

  // 让 stdin 支持 keypress 事件。
  readline.emitKeypressEvents(process.stdin);
  // 只有在真实终端里才开启 raw mode。
  if (process.stdin.isTTY) {
    // 开 raw mode，按键无需回车即可捕获。
    process.stdin.setRawMode(true);
    // 确保 stdin 开始接收输入。
    process.stdin.resume();
    // 监听键盘输入。
    process.stdin.on("keypress", (_, key) => {
      // Ctrl+C 时走统一清理退出逻辑。
      if (key.ctrl && key.name === "c") {
        shutdown();
      }
    });
  }

  // 隐藏光标，避免动画时闪烁。
  process.stdout.write("\x1b[?25l");
  // 清空整个终端屏幕。
  process.stdout.write("\x1b[2J");
  // 把光标移回左上角。
  process.stdout.write("\x1b[H");

  // 先按初始空文本画一遍界面。
  redraw(displayedText);

  // 每 100ms 多显示 1 个字符。
  textTimer = setInterval(() => {
    // 字符下标循环递增；到末尾后回到 0。
    displayedTextEndIndex = (displayedTextEndIndex + 1) % (SENTENCE.length + 1);
    // 取出当前应该显示的前缀文本。
    displayedText = [...SENTENCE].slice(0, displayedTextEndIndex).join("");
    // 按新文本重绘。
    redraw(displayedText);
  }, 100);

  // 每秒更新时间文本。
  clockTimer = setInterval(() => {
    // 重新取当前时间。
    timeText = getTime();
    // 保持 A 区文本不变，只刷新整组行 diff。
    redraw(displayedText);
  }, 1000);

  // 系统级中断信号也走同一退出逻辑。
  process.on("SIGINT", shutdown);
  // 终止信号也走同一退出逻辑。
  process.on("SIGTERM", shutdown);
}

function redraw(displayedText: string): void {
  // 先根据当前文本和时间算出整屏应有的行数组，再做逐行刷新。
  drawLines(calculateLines(displayedText, TEXT_WIDTH, timeText));
}

function drawLines(newLines: string[]): void {
  // 旧行/新行谁更长，就按谁的长度遍历，确保多余旧行也能被清掉。
  const maxLineCount = Math.max(currentLines.length, newLines.length);

  for (let rowIndex = 0; rowIndex < maxLineCount; rowIndex += 1) {
    // 当前行旧内容；没有则视为空串。
    const previousLine = currentLines[rowIndex] ?? "";
    // 当前行新内容；没有则视为空串。
    const nextLine = newLines[rowIndex] ?? "";

    // 只有这一行真的变化了，才重写这一行。
    if (previousLine !== nextLine) {
      writeLine(rowIndex, nextLine);
    }
  }

  // 保存这次新结果，供下一次 diff。
  currentLines = [...newLines];
}

function writeLine(rowIndex: number, content: string): void {
  // 把光标移动到目标行的第 0 列。
  readline.cursorTo(process.stdout, 0, rowIndex);
  // 清空当前整行旧内容。
  readline.clearLine(process.stdout, 0);
  // 写入这一行的新内容。
  process.stdout.write(content);
}

function shutdown(): void {
  // 停掉 A 区动画定时器。
  if (textTimer) {
    clearInterval(textTimer);
  }

  // 停掉 B 区时钟定时器。
  if (clockTimer) {
    clearInterval(clockTimer);
  }

  // 退出时多画一个空行
  // 把 shell 提示符放到当前内容下方一行。
  const exitRowIndex = currentLines.length + 1;
  // 先保证目标行是空的。
  writeLine(exitRowIndex, "");
  // 光标移动到该安全行开头。
  readline.cursorTo(process.stdout, 0, exitRowIndex);
  // 恢复光标显示。
  process.stdout.write("\x1b[?25h");

  // 退出前恢复 raw mode，避免影响后续 shell。
  if (process.stdin.isTTY) {
    process.stdin.setRawMode(false);
  }

  // 以成功状态退出进程。
  process.exit(0);
}
