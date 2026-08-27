// lib/viewport.js - Shared viewport defaults matching Playwright MCP
// Hardcoded to 1280x720 (Playwright MCP default). Override via VIEWPORT env var.

const DEFAULT_VIEWPORT = { width: 1280, height: 720 };

export function getViewport() {
  const env = process.env.VIEWPORT;
  if (env) {
    const [w, h] = env.split('x').map(Number);
    if (w > 0 && h > 0) return { width: w, height: h };
  }
  return { ...DEFAULT_VIEWPORT };
}

export function getViewportString() {
  const vp = getViewport();
  return `${vp.width}x${vp.height}`;
}
