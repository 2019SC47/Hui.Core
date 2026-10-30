/**
 * 大屏固定按 1920×1080 设计。视口按短边等比缩放：宽屏留左右黑边、竖屏留上下黑边，
 * 不裁切内容，避免为了填满超宽屏而把面板推出可视区。
 */
export const STAGE_WIDTH = 1920
export const STAGE_HEIGHT = 1080

export function stageScale(viewportWidth: number, viewportHeight: number): number {
  return Math.min(viewportWidth / STAGE_WIDTH, viewportHeight / STAGE_HEIGHT)
}
