export type EngineErrorCode =
  | 'NOT_INITIALIZED'
  | 'INSUFFICIENT_CREDITS'
  | 'DUPLICATE_TRANSACTION'
  | 'INVALID_AMOUNT'
  | 'INVALID_IDEMPOTENCY_KEY'
  | 'UNLOCK_IN_PROGRESS'
  | 'COLLECTION_NOT_FOUND'
  | 'INVALID_THEME_CONFIG'
  | 'INVALID_PROBABILITY_CONFIG'
  | 'NO_CARDS_AVAILABLE'
  | 'STORAGE_ERROR'
  | 'LEDGER_INCONSISTENCY';

export class EngineError extends Error {
  public readonly code: EngineErrorCode;
  public readonly cause?: unknown;

  constructor(code: EngineErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = 'EngineError';
    this.code = code;
    this.cause = cause;
  }
}
