import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";
import { UpsClient } from "../../../src/carriers/ups/ups.client";
import { UpsAuthService } from "../../../src/carriers/ups/ups.auth";
import type { RateRequest } from "../../../src/domain/rate-request";
import type { AxiosInstance } from "axios";

vi.mock("axios");

const mockedAxios = axios as unknown as {
  create: ReturnType<typeof vi.fn>;
};

describe("UpsClient - Successful Rate Flow", () => {
  let carrier: UpsClient;
  let postMock: ReturnType<typeof vi.fn>;
  let mockHttpClient: AxiosInstance;

  const mockRateRequest: RateRequest = {
    origin: {
      name: "John Doe",
      street1: "123 Main St",
      city: "New York",
      state: "NY",
      postalCode: "10001",
      country: "US",
    },
    destination: {
      name: "Jane Smith",
      street1: "456 Market St",
      city: "Los Angeles",
      state: "CA",
      postalCode: "90001",
      country: "US",
    },
    packages: [
      {
        weight: {
          value: 2,
          unit: "LB",
        },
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

    postMock = vi
      .fn()
      // OAuth call
      .mockResolvedValueOnce({
        data: {
          access_token: "mock-token",
          expires_in: 3600,
        },
      })
      // Rate call
      .mockResolvedValueOnce({
        data: {
          RateResponse: {
            RatedShipment: [
              {
                Service: { Code: "03", Description: "UPS Ground" },
                TotalCharges: {
                  CurrencyCode: "USD",
                  MonetaryValue: "12.34",
                },
              },
            ],
          },
        },
      });

    mockHttpClient = {
      post: postMock,
      get: vi.fn(),
    } as any;

    mockedAxios.create.mockReturnValue(mockHttpClient);

    const authService = new UpsAuthService(mockHttpClient);
    carrier = new UpsClient(authService, mockHttpClient);
  });

  it("returns normalized RateQuote[]", async () => {
    const rates = await carrier.getRates(mockRateRequest);

    // OAuth + Rate call
    expect(postMock).toHaveBeenCalledTimes(2);

    // -------------------------
    // Verify OAuth Call
    // -------------------------
    expect(postMock.mock.calls[0][0]).toContain("/security/v1/oauth/token");

    // -------------------------
    // Verify Rate Request Payload
    // -------------------------
    const rateCallArgs = postMock.mock.calls[1];
    const ratePayload = rateCallArgs[1];

    expect(ratePayload).toMatchObject({
      RateRequest: {
        Shipment: {
          Shipper: {
            Address: {
              City: "New York",
              PostalCode: "10001",
              CountryCode: "US",
            },
          },
          ShipTo: {
            Address: {
              City: "Los Angeles",
              PostalCode: "90001",
              CountryCode: "US",
            },
          },
          Package: [
            {
              PackageWeight: {
                Weight: "2",
                UnitOfMeasurement: {
                  Code: "LB",
                },
              },
            },
          ],
        },
      },
    });

    // -------------------------
    // Verify Normalized Output
    // -------------------------
    expect(rates).toHaveLength(1);
    expect(rates[0]).toMatchObject({
      carrier: "UPS",
      serviceCode: "03",
      serviceName: "UPS Ground",
      totalCharge: {
        amount: 12.34, // string → number conversion verified
        currency: "USD",
      },
    });
  });
});
