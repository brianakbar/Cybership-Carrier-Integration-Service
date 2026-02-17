import { z } from "zod";

export const AddressSchema = z.object({
  name: z.string().min(1),
  company: z.string().optional(),

  street1: z.string().min(1),
  street2: z.string().optional(),
  city: z.string().min(1),
  state: z.string().min(1), // ISO subdivision code preferred
  postalCode: z.string().min(1),
  country: z.string().length(2), // ISO 3166-1 alpha-2
  phone: z.string().optional(),
  email: z.email().optional(),
});

export type Address = z.infer<typeof AddressSchema>;
