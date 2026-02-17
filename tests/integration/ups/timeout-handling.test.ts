import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";
import { UpsClient } from "../../../src/carriers/ups/ups.client";
import { UpsAuthService } from "../../../src/carriers/ups/ups.auth";
import { CarrierError } from "../../../src/domain/carrier-error";
import type { RateRequest } from "../../../src/domain/rate-request";
import type { AxiosInstance } from "axios";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

describe("TEST 6 — Timeout", () => {
  let carrier: UpsClient;
  let mockHttpClient: AxiosInstance;

  const mockRateRequest: RateRequest = {
    origin: {
      name: "Test Shipper",
      street1: "123 Shipper St",
      city: "New York",
      state: "NY",
      postalCode: "10001",
      country: "US",
    },
    destination: {
      name: "Test Recipient",
      street1: "456 Receiver Ave",
      city: "Los Angeles",
      state: "CA",
      postalCode: "90001",
      country: "US",
    },
    packages: [
      {
        weight: { value: 5, unit: "LB" },
        dimensions: {
          length: 10,
          width: 5,
          height: 4,
          unit: "IN",
        },
      },
    ],
    currency: "USD",
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mockHttpClient = {
      post: vi.fn(),
      get: vi.fn(),
    } as any;

    const authService = new UpsAuthService(mockHttpClient);
    carrier = new UpsClient(authService, mockHttpClient);
  });

  it("maps axios timeout to TIMEOUT error", async () => {
    const postMock = vi
      .fn()
      // Token call succeeds
      .mockResolvedValueOnce({
        data: {
          access_token: "mock-token",
          expires_in: 3600,
        },
      })
      // Rate call times out
      .mockRejectedValueOnce({
        code: "ECONNABORTED",
        message: "timeout exceeded",
      });

    mockHttpClient.post = postMock;

    try {
      await carrier.getRates(mockRateRequest);
      expect.fail("Should have thrown CarrierError");
    } catch (err) {
      expect(err).toBeInstanceOf(CarrierError);
      const carrierError = err as CarrierError;
      expect(carrierError).toMatchObject({
        carrier: "UPS",
        code: "TIMEOUT",
        message: expect.stringContaining("timed out"),
      });
    }

    // Ensure token + failed rate call occurred
    expect(postMock).toHaveBeenCalledTimes(2);
  });
});
