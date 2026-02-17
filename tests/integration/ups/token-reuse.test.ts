import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";
import { UpsClient } from "../../../src/carriers/ups/ups.client";
import { UpsAuthService } from "../../../src/carriers/ups/ups.auth";
import type { RateRequest } from "../../../src/domain/rate-request";
import type { AxiosInstance } from "axios";

// Mock axios
vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

describe("UpsClient - Token Reuse", () => {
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
          Service: { Code: "03" },
          TotalCharges: {
            MonetaryValue: "15.50",
            CurrencyCode: "USD",
          },
        },
      ],
    },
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

  it("reuses valid token", async () => {
    const postMock = vi
      .fn()
      // First call -> token endpoint
      .mockResolvedValueOnce({
        data: {
          access_token: "mock-token",
          expires_in: 3600,
        },
      })
      // First rate call
      .mockResolvedValueOnce({
        data: mockRateResponse,
      })
      // Second rate call (should reuse token)
      .mockResolvedValueOnce({
        data: mockRateResponse,
      });

    mockHttpClient.post = postMock;

    // Call twice
    await carrier.getRates(mockRateRequest);
    await carrier.getRates(mockRateRequest);

    // 1 token call + 2 rate calls
    expect(postMock).toHaveBeenCalledTimes(3);

    // Ensure token endpoint was only called once
    const tokenCalls = postMock.mock.calls.filter((call) =>
      call[0].includes("/security/v1/oauth/token"),
    );

    expect(tokenCalls.length).toBe(1);
  });
});
