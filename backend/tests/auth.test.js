import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import createApp from "../app.js";
import {
  clearDatabaseCollections,
  setupTestDatabase,
  teardownTestDatabase,
} from "./helpers/replSet.js";

describe("Authentication, Cookies, and Health Endpoint", () => {
  let app;

  beforeAll(async () => {
    await setupTestDatabase();
    app = createApp();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await clearDatabaseCollections();
  });

  it("reports healthy replica set database and transaction capability", async () => {
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.database.connected).toBe(true);
    expect(res.body.database.transactionsSupported).toBe(true);
  });

  it("signs up user without exposing password hash and rejects duplicate email", async () => {
    const signupRes = await request(app).post("/api/v1/auth/signup").send({
      name: "Test User",
      email: "TestUser@Example.com",
      password: "Password123",
    });

    expect(signupRes.status).toBe(201);
    expect(signupRes.body.email).toBe("testuser@example.com");
    expect(signupRes.body.password).toBeUndefined();
    expect(signupRes.body.role).toBe("guest");
    expect(signupRes.headers["set-cookie"]?.[0]).toContain("HttpOnly");

    const dupRes = await request(app).post("/api/v1/auth/signup").send({
      name: "Test User 2",
      email: "testuser@example.com",
      password: "Password123",
    });

    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe("EMAIL_ALREADY_EXISTS");
  });

  it("logs in without mutating NODE_ENVIRONMENT and rejects bad credentials with 401", async () => {
    await request(app).post("/api/v1/auth/signup").send({
      name: "Alice",
      email: "alice@example.com",
      password: "Password123",
    });

    const badLogin = await request(app).post("/api/v1/auth/login").send({
      email: "alice@example.com",
      password: "WrongPassword",
    });
    expect(badLogin.status).toBe(401);

    const loginRes = await request(app).post("/api/v1/auth/login").send({
      email: "alice@example.com",
      password: "Password123",
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.password).toBeUndefined();
    expect(process.env.NODE_ENVIRONMENT).toBe("test");
    const cookieHeader = loginRes.headers["set-cookie"]?.[0] || "";
    expect(cookieHeader).toContain("token=");
    expect(cookieHeader).not.toContain("Secure");

    const meRes = await request(app)
      .get("/api/v1/user/currentuser")
      .set("Cookie", loginRes.headers["set-cookie"]);
    expect(meRes.status).toBe(200);
    expect(meRes.body.email).toBe("alice@example.com");
    expect(meRes.body.password).toBeUndefined();
  });

  it("returns 401 for missing or invalid auth tokens and clears cookie on logout", async () => {
    const unauthRes = await request(app).get("/api/v1/user/currentuser");
    expect(unauthRes.status).toBe(401);

    const badTokenRes = await request(app)
      .get("/api/v1/user/currentuser")
      .set("Cookie", ["token=invalid.jwt.token"]);
    expect(badTokenRes.status).toBe(401);

    const logoutRes = await request(app).post("/api/v1/auth/logout");
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers["set-cookie"]?.[0]).toContain("token=;");
  });
});
