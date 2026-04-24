import type { ClockLayout } from "./clock-layout.js";

export function isSameClockLayout(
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
