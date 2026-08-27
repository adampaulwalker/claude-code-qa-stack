// lib/auth.js - Shared storageState load/save for .qa-auth/
// Compatible with Playwright's storageState format and /qa SKILL.md Phase 0 auth.

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'fs';
import { join } from 'path';

const QA_AUTH_DIR = '.qa-auth';
const DEFAULT_TTL_SECONDS = 1800; // 30 minutes

export function hostnameSlug(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.port ? `${parsed.hostname}-${parsed.port}` : parsed.hostname;
    return host.replace(/[.:]/g, '-');
  } catch {
    return url.replace(/[^a-zA-Z0-9]/g, '-');
  }
}

export function getAuthPath(projectDir, url) {
  const dir = join(projectDir, QA_AUTH_DIR);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return join(dir, `${hostnameSlug(url)}.json`);
}

export function loadStorageState(projectDir, url, ttlSeconds = DEFAULT_TTL_SECONDS) {
  const authPath = getAuthPath(projectDir, url);
  if (!existsSync(authPath)) return null;

  const stat = statSync(authPath);
  const ageSeconds = (Date.now() - stat.mtimeMs) / 1000;
  if (ageSeconds >= ttlSeconds) return null;

  try {
    return JSON.parse(readFileSync(authPath, 'utf-8'));
  } catch {
    return null;
  }
}

export function saveStorageState(projectDir, url, state) {
  const authPath = getAuthPath(projectDir, url);
  writeFileSync(authPath, JSON.stringify(state, null, 2));
  return authPath;
}
