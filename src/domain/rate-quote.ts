import { z } from "zod";

export const MoneySchema = z.object({
  amount: z.number().nonnegative(),
  currency: z.string().length(3),
});

export type Money = z.infer<typeof MoneySchema>;

export const RateQuoteSchema = z.object({
  carrier: z.string(), // "UPS", "FEDEX"
  serviceCode: z.string(), // UPS_GROUND
  serviceName: z.string(), // UPS® Ground

  totalCharge: MoneySchema,
  baseCharge: MoneySchema.optional(),
  taxes: MoneySchema.optional(),

  estimatedDeliveryDate: z.string().optional(),

  metadata: z.record(z.any()).optional(), // raw carrier data
});

export type RateQuote = z.infer<typeof RateQuoteSchema>;
