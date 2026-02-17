import { z } from "zod";

export const DimensionsSchema = z.object({
  length: z.number().positive(),
  width: z.number().positive(),
  height: z.number().positive(),
  unit: z.enum(["CM", "IN"]),
});

export type Dimensions = z.infer<typeof DimensionsSchema>;

export const WeightSchema = z.object({
  value: z.number().positive(),
  unit: z.enum(["KG", "LB"]),
});

export type Weight = z.infer<typeof WeightSchema>;

export const PackageSchema = z.object({
  weight: WeightSchema,
  dimensions: DimensionsSchema.optional(),
  insuredValue: z
    .object({
      amount: z.number().positive(),
      currency: z.string().length(3),
    })
    .optional(),
});

export type Package = z.infer<typeof PackageSchema>;
