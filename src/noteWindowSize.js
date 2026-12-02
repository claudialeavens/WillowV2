const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const limits = (width, height) => ({ minWidth: Math.min(360, width - 16), minHeight: Math.min(420, height - 16) });

export function fitNoteWindow(rect, viewportWidth, viewportHeight) {
  const { minWidth, minHeight } = limits(viewportWidth, viewportHeight);
  const width = clamp(rect.width, minWidth, viewportWidth - 16);
  const height = clamp(rect.height, minHeight, viewportHeight - 16);
  return { width, height, left: clamp(rect.left, 8, viewportWidth - width - 8), top: clamp(rect.top, 8, viewportHeight - height - 8) };
}

export function moveNoteWindow(rect, deltaX, deltaY, viewportWidth, viewportHeight) {
  const fitted = fitNoteWindow(rect, viewportWidth, viewportHeight);
  return { ...fitted, left: clamp(fitted.left + deltaX, 8, viewportWidth - fitted.width - 8), top: clamp(fitted.top + deltaY, 8, viewportHeight - fitted.height - 8) };
}

export function resizeNoteWindow(rect, corner, deltaX, deltaY, viewportWidth, viewportHeight) {
  const { minWidth, minHeight } = limits(viewportWidth, viewportHeight);
  let { left, top } = rect;
  let right = left + rect.width;
  let bottom = top + rect.height;
  if (corner.includes('w')) left = clamp(left + deltaX, 8, right - minWidth);
  else right = clamp(right + deltaX, left + minWidth, viewportWidth - 8);
  if (corner.includes('n')) top = clamp(top + deltaY, 8, bottom - minHeight);
  else bottom = clamp(bottom + deltaY, top + minHeight, viewportHeight - 8);
  return { left, top, width: right - left, height: bottom - top };
}
