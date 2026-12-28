import { appendFileSync, existsSync, mkdirSync, renameSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";

export type LogLevel = "info" | "warn" | "error";

export interface RotatingLogger {
  log(level: LogLevel, event: string, fields?: Record<string, unknown>): void;
  request(fields: { method: string; path: string; status: number; durationMs: number; error?: string }): void;
  error(event: string, error: unknown, fields?: Record<string, unknown>): void;
}

const DEFAULT_MAX_BYTES = 2 * 1024 * 1024; // 2 MiB per file
const DEFAULT_MAX_FILES = 5; // <= 10 MiB total across rotations

function positiveInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}

/**
 * Bounded JSON-lines logger with size-based file rotation so cPanel disk quotas
 * cannot be exhausted. Never throws into request handlers.
 */
export function createRotatingLogger(logDir: string, options: { maxBytes?: number; maxFiles?: number; fileName?: string } = {}): RotatingLogger {
  const maxBytes = options.maxBytes ?? positiveInt(process.env.REBORN_LOG_MAX_BYTES, DEFAULT_MAX_BYTES, 16_384, 50 * 1024 * 1024);
  const maxFiles = options.maxFiles ?? positiveInt(process.env.REBORN_LOG_MAX_FILES, DEFAULT_MAX_FILES, 1, 20);
  const filePath = join(logDir, options.fileName ?? "app.jsonl");
  let ready = false;

  function ensureDir() {
    if (ready) return;
    mkdirSync(logDir, { recursive: true, mode: 0o700 });
    ready = true;
  }

  function rotateIfNeeded(nextBytes: number) {
    if (!existsSync(filePath)) return;
    let size = 0;
    try { size = statSync(filePath).size; } catch { return; }
    if (size + nextBytes <= maxBytes) return;

    const oldest = `${filePath}.${maxFiles}`;
    if (existsSync(oldest)) {
      try { unlinkSync(oldest); } catch {}
    }
    for (let i = maxFiles - 1; i >= 1; i--) {
      const from = `${filePath}.${i}`;
      const to = `${filePath}.${i + 1}`;
      if (existsSync(from)) {
        try { renameSync(from, to); } catch {}
      }
    }
    try { renameSync(filePath, `${filePath}.1`); } catch {}
  }

  function write(level: LogLevel, event: string, fields: Record<string, unknown> = {}) {
    try {
      ensureDir();
      const line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...fields }) + "\n";
      const bytes = Buffer.byteLength(line, "utf8");
      rotateIfNeeded(bytes);
      appendFileSync(filePath, line, { encoding: "utf8", mode: 0o600 });
    } catch {
      // Logging must never take down serving on a full or read-only filesystem.
    }
  }

  return {
    log: write,
    request(fields) {
      const level: LogLevel = fields.status >= 500 ? "error" : fields.status >= 400 ? "warn" : "info";
      write(level, "http_request", {
        method: fields.method,
        path: fields.path,
        status: fields.status,
        durationMs: fields.durationMs,
        ...(fields.error ? { error: fields.error.slice(0, 200) } : {}),
      });
    },
    error(event, error, fields = {}) {
      const name = error instanceof Error ? error.name : typeof error;
      const message = error instanceof Error ? error.message : String(error);
      write("error", event, { ...fields, errorName: name, errorMessage: message.slice(0, 300) });
    },
  };
}
