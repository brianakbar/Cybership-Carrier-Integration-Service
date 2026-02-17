import { RateRequest } from "../../domain/rate-request";
import { RateQuote } from "../../domain/rate-quote";
import { CarrierError } from "../../domain/carrier-error";

/**
 * Maps internal RateRequest → UPS Rating API payload
 */
export function mapRateRequestToUps(request: RateRequest): any {
  return {
    RateRequest: {
      Shipment: {
        Shipper: {
          Address: {
            AddressLine: [request.origin.street1],
            City: request.origin.city,
            StateProvinceCode: request.origin.state,
            PostalCode: request.origin.postalCode,
            CountryCode: request.origin.country,
          },
        },
        ShipTo: {
          Address: {
            AddressLine: [request.destination.street1],
            City: request.destination.city,
            StateProvinceCode: request.destination.state,
            PostalCode: request.destination.postalCode,
            CountryCode: request.destination.country,
          },
        },
        Package: request.packages.map((pkg) => ({
          PackagingType: {
            Code: "02", // Customer supplied package
          },
          PackageWeight: {
            UnitOfMeasurement: {
              Code: pkg.weight.unit,
            },
            Weight: pkg.weight.value.toString(),
          },
        })),
        ...(request.serviceCode && {
          Service: {
            Code: request.serviceCode,
          },
        }),
      },
    },
  };
}

/**
 * Maps UPS raw response → normalized RateQuote[]
 */
export function mapUpsResponseToRateQuotes(data: any): RateQuote[] {
  try {
    const ratedShipment = data?.RateResponse?.RatedShipment;

    if (!ratedShipment) {
      throw new Error("Missing RatedShipment");
    }

    const shipments = Array.isArray(ratedShipment)
      ? ratedShipment
      : [ratedShipment];

    return shipments.map((shipment: any) => ({
      carrier: "UPS",
      serviceCode: shipment.Service?.Code ?? "UNKNOWN",
      serviceName:
        shipment.Service?.Description ??
        shipment.Service?.Code ??
        "Unknown Service",

      totalCharge: {
        amount: Number(shipment.TotalCharges?.MonetaryValue ?? 0),
        currency: shipment.TotalCharges?.CurrencyCode ?? "USD",
      },

      metadata: shipment,
    }));
  } catch (error) {
    throw new CarrierError({
      carrier: "UPS",
      code: "BAD_RESPONSE",
      message: "Failed to parse UPS rate response",
      details: data,
      cause: error,
    });
  }
}
