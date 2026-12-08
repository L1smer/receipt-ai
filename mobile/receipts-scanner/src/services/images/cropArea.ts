export type Size = { width: number; height: number };
export type Area = Size & { x: number; y: number };

/** Extra room around the frame, so a slightly misplaced receipt is not cut off. */
const MARGIN = 0.05;

/**
 * Finds the part of the photo inside the frame the user saw. The camera preview is scaled to cover
 * its view, so the photo reaches beyond the view on one axis.
 */
export function cropArea(photo: Size, preview: Size, frame: Area): Area {
  const scale = Math.max(preview.width / photo.width, preview.height / photo.height);
  const hiddenX = (photo.width * scale - preview.width) / 2;
  const hiddenY = (photo.height * scale - preview.height) / 2;
  const marginX = frame.width * MARGIN;
  const marginY = frame.height * MARGIN;

  const left = Math.max(0, Math.round((frame.x - marginX + hiddenX) / scale));
  const top = Math.max(0, Math.round((frame.y - marginY + hiddenY) / scale));
  const right = Math.round((frame.x + frame.width + marginX + hiddenX) / scale);
  const bottom = Math.round((frame.y + frame.height + marginY + hiddenY) / scale);

  return {
    x: left,
    y: top,
    width: Math.min(photo.width, right) - left,
    height: Math.min(photo.height, bottom) - top,
  };
}
