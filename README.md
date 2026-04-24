# typescript-node-console-partial-refresh-demo

Node.js + TypeScript console 局部刷新 demo。

## 运行

```bash
pnpm install
pnpm start
```

## 效果

- 区域 A：预置中文长句，按多行排版，每 `0.1` 秒出现 `1` 个字
- 区域 B：显示当前时间，每秒更新
- 通过 `readline.cursorTo` + `clearLine` 定点重绘，只刷新各自区域

## 退出

```bash
Ctrl+C
```
