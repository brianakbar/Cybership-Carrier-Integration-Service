import axios, { AxiosInstance } from "axios";
import { config } from "../../config/config";
import { CarrierError } from "../../domain/carrier-error";

interface UpsTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number; // seconds
}

export class UpsAuthService {
  private token?: string;
  private expiresAt?: number; // epoch ms
  private readonly http: AxiosInstance;

  constructor(httpClient?: AxiosInstance) {
    // Allow injection for testing
    this.http =
      httpClient ??
      axios.create({
        baseURL: config.ups.baseUrl,
        timeout: 10_000,
      });
  }

  async getValidToken(): Promise<string> {
    const now = Date.now();

    if (this.token && this.expiresAt && now < this.expiresAt) {
      return this.token;
    }

    return this.fetchNewToken();
  }

  private async fetchNewToken(): Promise<string> {
    try {
      const response = await this.http.post<UpsTokenResponse>(
        "/security/v1/oauth/token",
        "grant_type=client_credentials",
        {
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
          auth: {
            username: config.ups.clientId,
            password: config.ups.clientSecret,
          },
        },
      );

      const data = response.data;

      if (!data?.access_token || !data?.expires_in) {
        throw new CarrierError({
          carrier: "UPS",
          code: "BAD_RESPONSE",
          message: "Invalid token response from UPS",
          details: data,
        });
      }

      this.token = data.access_token;

      // Subtract 30 seconds for safety buffer
      const safetyBufferMs = 30 * 1000;
      this.expiresAt = Date.now() + data.expires_in * 1000 - safetyBufferMs;

      return this.token;
    } catch (error: any) {
      if (error.response) {
        throw new CarrierError({
          carrier: "UPS",
          code: error.response.status === 401 ? "AUTH_ERROR" : "CARRIER_ERROR",
          message: "UPS authentication failed",
          httpStatus: error.response.status,
          details: error.response.data,
          cause: error,
        });
      }

      if (error.code === "ECONNABORTED") {
        throw new CarrierError({
          carrier: "UPS",
          code: "TIMEOUT",
          message: "UPS authentication request timed out",
          cause: error,
        });
      }

      throw new CarrierError({
        carrier: "UPS",
        code: "NETWORK_ERROR",
        message: "Failed to authenticate with UPS",
        cause: error,
      });
    }
  }
}
