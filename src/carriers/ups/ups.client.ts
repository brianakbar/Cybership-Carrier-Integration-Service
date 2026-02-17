import axios, { AxiosInstance } from "axios";
import { Carrier } from "../carrier";
import { RateRequest } from "../../domain/rate-request";
import { RateQuote } from "../../domain/rate-quote";
import { CarrierError } from "../../domain/carrier-error";
import { config } from "../../config/config";
import { UpsAuthService } from "./ups.auth";
import { mapRateRequestToUps, mapUpsResponseToRateQuotes } from "./ups.mapper";

export class UpsClient implements Carrier {
  readonly name = "UPS";

  private readonly http: AxiosInstance;
  private readonly authService: UpsAuthService;

  constructor(authService?: UpsAuthService, httpClient?: AxiosInstance) {
    this.http =
      httpClient ??
      axios.create({
        baseURL: config.ups.baseUrl,
        timeout: 15_000,
      });

    this.authService = authService ?? new UpsAuthService(this.http);
  }

  async getRates(request: RateRequest): Promise<RateQuote[]> {
    try {
      const token = await this.authService.getValidToken();

      const payload = mapRateRequestToUps(request);

      const response = await this.http.post("/api/rating/v1/Rate", payload, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      return mapUpsResponseToRateQuotes(response.data);
    } catch (error: any) {
      if (error instanceof CarrierError) {
        throw error;
      }

      if (error.response) {
        throw new CarrierError({
          carrier: "UPS",
          code:
            error.response.status === 429
              ? "RATE_LIMIT"
              : error.response.status >= 500
                ? "CARRIER_ERROR"
                : "CARRIER_ERROR",
          message: "UPS rate request failed",
          httpStatus: error.response.status,
          details: error.response.data,
          cause: error,
        });
      }

      if (error.code === "ECONNABORTED") {
        throw new CarrierError({
          carrier: "UPS",
          code: "TIMEOUT",
          message: "UPS rate request timed out",
          cause: error,
        });
      }

      throw new CarrierError({
        carrier: "UPS",
        code: "NETWORK_ERROR",
        message: "Network error calling UPS rate API",
        cause: error,
      });
    }
  }
}
