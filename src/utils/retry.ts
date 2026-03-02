import { sleep } from "./time.js";

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  factor?: number;
  jitter?: boolean;
  shouldRetry?: (error: unknown) => boolean;
  getDelayMs?: (attempt: number, error: unknown) => number | undefined;
  onRetry?: (context: RetryContext) => void;
  sleepFn?: (ms: number) => Promise<void>;
}

export interface RetryContext {
  attempt: number;
  delayMs: number;
  error: unknown;
}

export interface RetryableErrorLike {
  status?: number;
  code?: string;
  retryAfterMs?: number;
  name?: string;
}

export function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

export function parseRetryAfterHeader(header: string | null): number | undefined {
  if (!header) {
    return undefined;
  }

  const asSeconds = Number(header);
  if (!Number.isNaN(asSeconds) && asSeconds >= 0) {
    return asSeconds * 1000;
  }

  const asDate = Date.parse(header);
  if (Number.isNaN(asDate)) {
    return undefined;
  }

  return Math.max(0, asDate - Date.now());
}

export function isRetryableError(error: unknown): boolean {
  const candidate = error as RetryableErrorLike;

  if (typeof candidate?.status === "number") {
    return isRetryableStatus(candidate.status);
  }

  if (candidate?.code === "ETIMEDOUT") {
    return true;
  }

  if (candidate?.name === "AbortError") {
    return true;
  }

  return false;
}

export function exponentialBackoffDelay(
  attempt: number,
  baseDelayMs: number,
  factor: number,
  maxDelayMs: number,
  jitter: boolean
): number {
  const rawDelay = Math.min(maxDelayMs, Math.round(baseDelayMs * factor ** (attempt - 1)));

  if (!jitter) {
    return rawDelay;
  }

  const min = Math.floor(rawDelay * 0.8);
  const max = Math.floor(rawDelay * 1.2);
  return min + Math.floor(Math.random() * (max - min + 1));
}

export async function withRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 4;
  const baseDelayMs = options.baseDelayMs ?? 300;
  const maxDelayMs = options.maxDelayMs ?? 5000;
  const factor = options.factor ?? 2;
  const jitter = options.jitter ?? true;
  const shouldRetry = options.shouldRetry ?? isRetryableError;
  const sleepFn = options.sleepFn ?? sleep;

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation(attempt);
    } catch (error) {
      lastError = error;

      const canRetry = shouldRetry(error);
      if (!canRetry || attempt === maxAttempts) {
        throw error;
      }

      const customDelay = options.getDelayMs?.(attempt, error);
      const delayMs =
        customDelay ??
        exponentialBackoffDelay(attempt, baseDelayMs, factor, maxDelayMs, jitter);

      options.onRetry?.({
        attempt,
        delayMs,
        error
      });

      await sleepFn(delayMs);
    }
  }

  throw lastError;
}
