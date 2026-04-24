# typescript-node-console-partial-refresh-demo

## 简介

这个 Demo 演示 Node.js + TypeScript 在 console 里做“局部刷新”。

画面分两块：

- 区域 A：多行中文长句，每 `0.1` 秒出现 `1` 个字
- 区域 B：当前时间，每秒更新

重点不是整屏重画，而是只重画变化的那几行。

## 快速开始

### 环境要求

- Node.js 18+
- pnpm

### 运行

```bash
pnpm install
pnpm start
```

### 构建

```bash
pnpm build
```

### 退出

```bash
Ctrl+C
```

## 概念讲解

### 第一部分：终端局部刷新

核心原语只有 3 步：

1. 把光标移动到目标行
2. 清掉这一整行旧内容
3. 写入新内容

代码：

```ts
function writeLine(row: number, content: string) {
  readline.cursorTo(process.stdout, 0, row);
  readline.clearLine(process.stdout, 0);
  process.stdout.write(content);
}
```

这段代码的作用：

- `cursorTo`：把光标移到指定行首
- `clearLine`：清掉旧内容，避免残影
- `write`：写入新行

因为每次只改少数几行，所以终端看起来更稳定，不会像整屏刷新那样闪。

### 第二部分：把长句拆成多行

为了让 A 区能按多行显示，先把一句中文按固定宽度切成多行。

代码：

```ts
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
```

这段代码的作用：

- `Array.from(input)`：按字符拆分字符串
- 每 `width` 个字符切成一行
- 返回一个字符串数组，后面可直接按行渲染

### 第三部分：预生成逐字动画帧

A 区不是运行时临时拼字符串，而是先生成所有帧。

代码：

```ts
function buildFrames(lines: string[]): string[][] {
  const flat = lines.join("");
  const frames: string[][] = [];

  for (let count = 0; count <= flat.length; count += 1) {
    const visible = flat.slice(0, count);
    const chars = Array.from(visible);
    const frameLines: string[] = [];

    for (let i = 0; i < lines.length; i += 1) {
      const line = chars.slice(i * textWidth, (i + 1) * textWidth).join("");
      frameLines.push(line.padEnd(textWidth, " "));
    }

    frames.push(frameLines);
  }

  return frames;
}
```

这段代码的作用：

- 把所有行重新拼成一个完整字符串
- 从 `0` 个字开始，逐步增加到全部字符
- 每一步都重新切回多行结构
- `padEnd` 用空格补齐，避免旧字符残留

这样每 `100ms` 只要切换到下一帧即可。

### 第四部分：B 区跟着 A 区当前行数移动

B 区不是固定写死位置，而是始终贴着 A 区当前已经显示出来的内容。

代码：

```ts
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
```

这段代码的作用：

- 先算 A 区当前可见了几行
- 分隔线放在 A 内容下一行
- B 标题放在分隔线下一行
- B 时间放在标题下一行

所以：

- A 当前只显示 1 行 → B 紧贴 1 行
- A 当前显示 2 行 → B 自动下移 1 行

## 完整示例

完整代码如下：

```ts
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
```

完整流程：

1. 启动时先清屏、隐藏光标、画静态标题
2. 把长句切成多行，再预生成逐字动画帧
3. A 区每 `100ms` 切到下一帧
4. 每次 A 区变化时，重新计算 B 区应当贴在哪一行
5. B 区每秒重绘一次当前时间
6. 退出时清掉 B 区、恢复光标、关闭 raw mode

## 注意事项

- 这里按“字符数”拆行，不处理中文全角宽度与 emoji 宽度差异
- 如果把句子换成超长内容，A 区会继续变高，B 区也会继续下移
- 如果想做更复杂的 TUI，可考虑 `terminal-kit`、`blessed`、`ink`
- 这个 Demo 的目标是解释“局部刷新原理”，不是做完整终端 UI 框架

## 完整讲解

这个 Demo 的核心思想很简单：不要每次都 `console.log` 一堆新内容把旧内容冲下去，也不要每次都整屏清空重画，而是像在画布上一样，精确找到要改的那一行，只改那一行。

所以代码里最重要的不是动画，不是时间，而是 `writeLine()`。它决定了“局部刷新”这件事能成立。先把光标移到某一行，再把该行清空，再写入新内容，这样旧内容就被原位替换了。

A 区看起来像流式输出，其实不是边算边拼，而是先把整句拆行，再提前生成所有帧。这样做的好处是逻辑很直：第 `n` 帧就是“前 `n` 个字可见”，渲染时只拿 `textFrames[n]` 画出来即可。

真正容易出 bug 的地方在 A 和 B 的相对位置。因为 A 一开始可能只显示 1 行，过一会儿会变成 2 行、3 行，所以 B 不能写死在固定坐标。这个 Demo 里让 B 始终跟着 A 当前“真正可见”的行数走：A 显示几行，分隔线和 B 就放到几行之后。

另一个关键点是：A 不能每次都把自己的最大高度整块重画。否则 A 的空白尾行会覆盖掉下面的分隔线和 B 标题，画面就会抖、闪、丢字。现在的实现只画 A 当前实际可见行，多余旧行单独清掉，所以 A/B 两块互不干扰。

最终效果就是：A 像打字机一样逐字出现，B 像状态栏一样稳定更新时间，两块区域各画各的，但又能通过坐标联动保持正确布局。这就是 console 里“局部刷新”的一个最小可运行实现。
