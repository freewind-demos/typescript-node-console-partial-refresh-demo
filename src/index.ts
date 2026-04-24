import readline from "node:readline";
import { calculateLines } from "./calculateLines.js";
import { getTime } from "./utils/getTime.js";

const TEXT_WIDTH = 18;
const SENTENCE =
  "终端局部刷新最关键的不是重画得快，而是只改真正变化的那几行，这样信息稳定、闪烁更少、观察成本也更低。";

const textChars = [...SENTENCE];

let currentLines: string[] = [];
let displayedTextEndIndex = 0;
let timeText = getTime();

let textTimer: NodeJS.Timeout | undefined;
let clockTimer: NodeJS.Timeout | undefined;

main();

function main() {
  let displayedText = "";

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

  redraw(displayedText);

  textTimer = setInterval(() => {
    displayedTextEndIndex = (displayedTextEndIndex + 1) % (textChars.length + 1);
    displayedText = textChars.slice(0, displayedTextEndIndex).join("");
    redraw(displayedText);
  }, 100);

  clockTimer = setInterval(() => {
    timeText = getTime();
    redraw(displayedText);
  }, 1000);

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

function redraw(displayedText: string): void {
  drawLines(calculateLines(displayedText, TEXT_WIDTH, timeText));
}

function drawLines(newLines: string[]): void {
  const maxLineCount = Math.max(currentLines.length, newLines.length);

  for (let rowIndex = 0; rowIndex < maxLineCount; rowIndex += 1) {
    const previousLine = currentLines[rowIndex] ?? "";
    const nextLine = newLines[rowIndex] ?? "";

    if (previousLine !== nextLine) {
      writeLine(rowIndex, nextLine);
    }
  }

  currentLines = [...newLines];
}

function writeLine(rowIndex: number, content: string): void {
  readline.cursorTo(process.stdout, 0, rowIndex);
  readline.clearLine(process.stdout, 0);
  process.stdout.write(content);
}

function shutdown(): void {
  if (textTimer) {
    clearInterval(textTimer);
  }

  if (clockTimer) {
    clearInterval(clockTimer);
  }

  const exitRowIndex = currentLines.length + 1;
  writeLine(exitRowIndex, "");
  readline.cursorTo(process.stdout, 0, exitRowIndex);
  process.stdout.write("\x1b[?25h");

  if (process.stdin.isTTY) {
    process.stdin.setRawMode(false);
  }

  process.exit(0);
}
