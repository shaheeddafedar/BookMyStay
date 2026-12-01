import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ quiet: true });

export const FREE_GEMINI_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3.8-flash",
  "gemini-flash-latest",
];

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MONGODB_URI: z.string().trim().min(1, "MONGODB_URI is required"),
  JWT_SECRET: z.string().trim().min(12, "JWT_SECRET must be at least 12 characters"),
  CLIENT_URL: z.string().trim().url().default("http://localhost:5173"),
  CLOUDINARY_CLOUD_NAME: z.string().trim().optional().default(""),
  CLOUDINARY_API_KEY: z.string().trim().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().trim().optional().default(""),
  GEMINI_API_KEY: z.string().trim().optional().default(""),
  GEMINI_MODEL: z
    .string()
    .trim()
    .default("gemini-3.1-flash-lite")
    .refine((val) => FREE_GEMINI_MODELS.includes(val), {
      message: "GEMINI_MODEL must be an approved free-tier Gemini model",
    }),
  REQUIRE_TRANSACTIONS: z
    .union([z.boolean(), z.string()])
    .transform((val) => val === true || val === "true")
    .default(true),
});

const cleanEnvValue = (val) => {
  if (val === undefined || val === null) return val;
  if (typeof val !== "string") return val;
  let s = val.trim();
  if (s.endsWith(";")) {
    s = s.slice(0, -1).trim();
  }
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  return s;
};

export const validateEnv = (raw = process.env) => {
  const rawNodeEnv = cleanEnvValue(raw.NODE_ENV || raw.NODE_ENVIRONMENT || "development");
  const normalized = {
    PORT: cleanEnvValue(raw.PORT),
    NODE_ENV: typeof rawNodeEnv === "string" ? rawNodeEnv.toLowerCase() : rawNodeEnv,
    MONGODB_URI: cleanEnvValue(raw.MONGODB_URI || raw.Mangodb),
    JWT_SECRET: cleanEnvValue(raw.JWT_SECRET),
    CLIENT_URL: cleanEnvValue(raw.CLIENT_URL) || "http://localhost:5173",
    CLOUDINARY_CLOUD_NAME: cleanEnvValue(raw.CLOUDINARY_CLOUD_NAME || raw.CLOUD_NAME) || "",
    CLOUDINARY_API_KEY: cleanEnvValue(raw.CLOUDINARY_API_KEY || raw.API_KEY) || "",
    CLOUDINARY_API_SECRET: cleanEnvValue(raw.CLOUDINARY_API_SECRET || raw.API_SECRET) || "",
    GEMINI_API_KEY: cleanEnvValue(raw.GEMINI_API_KEY) || "",
    GEMINI_MODEL: cleanEnvValue(raw.GEMINI_MODEL) || "gemini-3.1-flash-lite",
    REQUIRE_TRANSACTIONS:
      raw.REQUIRE_TRANSACTIONS !== undefined ? cleanEnvValue(raw.REQUIRE_TRANSACTIONS) : "true",
  };

  return envSchema.parse(normalized);
};

let cachedEnv = null;

export const getEnv = () => {
  if (!cachedEnv) {
    cachedEnv = validateEnv(process.env);
  }
  return cachedEnv;
};

export const resetEnvCache = () => {
  cachedEnv = null;
};
