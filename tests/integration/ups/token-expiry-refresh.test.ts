import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import axios from "axios";
import { UpsClient } from "../../../src/carriers/ups/ups.client";
import { UpsAuthService } from "../../../src/carriers/ups/ups.auth";
import type { RateRequest } from "../../../src/domain/rate-request";
import type { AxiosInstance } from "axios";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

describe("UpsClient - Token Expiry Refresh", () => {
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

  const mockRateResponse = {
    RateResponse: {
      RatedShipment: [
        {
          Service: { Code: "03", Description: "UPS Ground" },
          TotalCharges: {
            MonetaryValue: "15.50",
            CurrencyCode: "USD",
          },
        },
      ],
    },
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();

    mockHttpClient = {
      post: vi.fn(),
      get: vi.fn(),
    } as any;

    const authService = new UpsAuthService(mockHttpClient);
    carrier = new UpsClient(authService, mockHttpClient);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("refreshes token after expiry", async () => {
    // Initial time
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));

    const postMock = vi
      .fn()
      // First token
      .mockResolvedValueOnce({
        data: {
          access_token: "first-token",
          expires_in: 3600, // 1 hour
        },
      })
      // First rate call
      .mockResolvedValueOnce({
        data: mockRateResponse,
      })
      // Second token (after expiry)
      .mockResolvedValueOnce({
        data: {
          access_token: "second-token",
          expires_in: 3600,
        },
      })
      // Second rate call
      .mockResolvedValueOnce({
        data: mockRateResponse,
      });

    mockHttpClient.post = postMock;

    // First call -> gets first-token
    await carrier.getRates(mockRateRequest);

    // Move time forward 2 hours (token expired)
    vi.setSystemTime(new Date("2026-01-01T02:00:00Z"));

    // Second call -> should fetch new token
    await carrier.getRates(mockRateRequest);

    // Expect:
    // token, rate, token again, rate again
    expect(postMock).toHaveBeenCalledTimes(4);

    // Verify token endpoint called twice
    const tokenCalls = postMock.mock.calls.filter((call) =>
      call[0].includes("/security/v1/oauth/token"),
    );

    expect(tokenCalls.length).toBe(2);
  });
});
