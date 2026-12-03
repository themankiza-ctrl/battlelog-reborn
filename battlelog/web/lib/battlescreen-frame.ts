export type MapFrame = { zoom: number; x: number; y: number };
export type FrameSize = { width: number; height: number };

export const DEFAULT_MAP_FRAME: MapFrame = { zoom: 1, x: 0, y: 0 };
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const finite = (value: unknown, fallback: number) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;

export function normalizeMapFrame(input: unknown): MapFrame {
  const frame = input && typeof input === 'object' ? input as Partial<MapFrame> : {};
  const zoom = Math.round(clamp(finite(frame.zoom, 1), 1, 3) * 10) / 10;
  return {
    zoom,
    x: zoom === 1 ? 0 : clamp(finite(frame.x, 0), -1, 1),
    y: zoom === 1 ? 0 : clamp(finite(frame.y, 0), -1, 1),
  };
}

export function panLimits(stage: FrameSize, video: FrameSize, zoom: number) {
  if (!video.width || !video.height) return { x: 0, y: 0 };
  const scale = Math.min(stage.width / video.width, stage.height / video.height) * zoom;
  return {
    x: Math.max(0, (video.width * scale - stage.width) / 2),
    y: Math.max(0, (video.height * scale - stage.height) / 2),
  };
}
