export type CarrierErrorCode =
  | "VALIDATION_ERROR"
  | "AUTH_ERROR"
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "RATE_LIMIT"
  | "NOT_FOUND"
  | "BAD_RESPONSE"
  | "CARRIER_ERROR"
  | "UNKNOWN_ERROR";

export interface CarrierErrorOptions {
  carrier: string;
  code: CarrierErrorCode;
  message: string;
  httpStatus?: number;
  details?: unknown;
  cause?: unknown;
}

export class CarrierError extends Error {
  public readonly carrier: string;
  public readonly code: CarrierErrorCode;
  public readonly httpStatus?: number;
  public readonly details?: unknown;
  public readonly cause?: unknown;

  constructor(options: CarrierErrorOptions) {
    super(options.message);

    this.name = "CarrierError";
    this.carrier = options.carrier;
    this.code = options.code;
    this.httpStatus = options.httpStatus;
    this.details = options.details;
    this.cause = options.cause;

    Error.captureStackTrace?.(this, CarrierError);
  }
}
