import { z } from "zod";
import { AddressSchema } from "./address";
import { PackageSchema } from "./package";

export const RateRequestSchema = z.object({
  shipmentDate: z.string().datetime().optional(),

  origin: AddressSchema,
  destination: AddressSchema,

  packages: z.array(PackageSchema).min(1),

  serviceCode: z.string().optional(), // e.g., UPS_GROUND
  currency: z.string().length(3).default("USD"),
});

export type RateRequest = z.infer<typeof RateRequestSchema>;
