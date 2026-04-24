export function getTime(): string {
    // 取当前系统时间。
    const now = new Date();
    // 格式化为中文本地时间，且使用 24 小时制。
    const timeText = now.toLocaleString("zh-CN", {
        hour12: false,
    });
    return timeText;
}