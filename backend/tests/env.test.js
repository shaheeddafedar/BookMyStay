import { describe, expect, it } from "vitest";
import { validateEnv } from "../config/env.js";

describe("Environment Validation and Free-Tier Gemini Allowlist", () => {
  const baseValid = {
    MONGODB_URI: "mongodb://127.0.0.1:27017/bookmystay",
    JWT_SECRET: "a_secure_secret_key_for_testing",
  };

  it("accepts valid canonical environment variables with free-tier Gemini default", () => {
    const parsed = validateEnv(baseValid);
    expect(parsed.GEMINI_MODEL).toBe("gemini-3.1-flash-lite");
    expect(parsed.PORT).toBe(5000);
    expect(parsed.REQUIRE_TRANSACTIONS).toBe(true);
  });

  it("supports legacy environment variable aliases", () => {
    const parsed = validateEnv({
      Mangodb: "mongodb://127.0.0.1:27017/legacy",
      JWT_SECRET: "a_secure_secret_key_for_testing",
      NODE_ENVIRONMENT: "production",
      CLOUD_NAME: "demo-cloud",
      API_KEY: "demo-key",
      API_SECRET: "demo-secret",
    });

    expect(parsed.MONGODB_URI).toBe("mongodb://127.0.0.1:27017/legacy");
    expect(parsed.NODE_ENV).toBe("production");
    expect(parsed.CLOUDINARY_CLOUD_NAME).toBe("demo-cloud");
  });

  it("normalizes trailing semicolons and surrounding quotes in legacy .env entries", () => {
    const parsed = validateEnv({
      ...baseValid,
      NODE_ENVIRONMENT: '"development";',
      JWT_SECRET: '"a_secure_secret_key_for_testing";',
    });
    expect(parsed.NODE_ENV).toBe("development");
    expect(parsed.JWT_SECRET).toBe("a_secure_secret_key_for_testing");
  });

  it("rejects paid or non-allowlisted AI models", () => {
    expect(() =>
      validateEnv({
        ...baseValid,
        GEMINI_MODEL: "gemini-2.5-pro",
      }),
    ).toThrow(/approved free-tier Gemini model/);
  });

  it("rejects missing JWT_SECRET or MONGODB_URI", () => {
    expect(() => validateEnv({ MONGODB_URI: "mongodb://localhost/x" })).toThrow();
    expect(() => validateEnv({ JWT_SECRET: "long_enough_secret" })).toThrow();
  });
});
