import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  UPS_CLIENT_ID: z.string().min(1, "UPS_CLIENT_ID is required"),
  UPS_CLIENT_SECRET: z.string().min(1, "UPS_CLIENT_SECRET is required"),
  UPS_BASE_URL: z.url("UPS_BASE_URL must be a valid URL"),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment configuration:");
  console.error(parsed.error.format());
  process.exit(1);
}

export const config = {
  nodeEnv: parsed.data.NODE_ENV,

  ups: {
    clientId: parsed.data.UPS_CLIENT_ID,
    clientSecret: parsed.data.UPS_CLIENT_SECRET,
    baseUrl: parsed.data.UPS_BASE_URL,
  },
} as const;
