export function focusedScrollOffset(y: number, inputHeight: number, viewportHeight: number, offset: number) {
  const bottom = y + inputHeight + 12;
  return bottom > offset + viewportHeight ? Math.max(0, Math.min(y, bottom - viewportHeight)) : undefined;
}
