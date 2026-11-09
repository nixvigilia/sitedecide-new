export const RETENTION_MS = {
  audit: 365 * 24 * 60 * 60 * 1000,
  security: 180 * 24 * 60 * 60 * 1000,
  app: 30 * 24 * 60 * 60 * 1000,
} as const;

export const PURGE_BATCH_SIZE = 500;
export const PURGE_MAX_BATCHES = 20;
