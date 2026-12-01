import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

const generateContentMock = vi.fn();

vi.mock("@google/genai", () => ({
  GoogleGenAI: class MockGoogleGenAI {
    constructor() {
      this.models = {
        generateContent: (...args) => generateContentMock(...args),
      };
    }
  },
  Type: {
    OBJECT: "OBJECT",
    STRING: "STRING",
    ARRAY: "ARRAY",
  },
}));

import createApp from "../app.js";
import Listing from "../model/listing.model.js";
import Booking from "../model/booking.model.js";
import { resetEnvCache } from "../config/env.js";
import {
  clearDatabaseCollections,
  setupTestDatabase,
  teardownTestDatabase,
} from "./helpers/replSet.js";

describe("Milestone 4: AI Booking Assistant (Gemini Free Tier & DB Grounding)", () => {
  let app;

  beforeAll(async () => {
    await setupTestDatabase();
    process.env.GEMINI_API_KEY = "";
    process.env.GEMINI_MODEL = "gemini-3.1-flash-lite";
    resetEnvCache();
    app = createApp();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await clearDatabaseCollections();
    vi.clearAllMocks();
    process.env.GEMINI_API_KEY = "";
    resetEnvCache();
  });

  const signupAndGetCookie = async (email, name = "Guest") => {
    const res = await request(app).post("/api/v1/auth/signup").send({
      name,
      email,
      password: "Password123",
    });
    return {
      user: res.body,
      cookies: res.headers["set-cookie"],
    };
  };

  const seedInventory = async (hostId) => {
    const goaVilla = await Listing.create({
      title: "Goa Breeze Villa",
      description: "Beachfront villa in Goa",
      host: hostId,
      image1: "https://example.com/g1.jpg",
      image2: "https://example.com/g2.jpg",
      image3: "https://example.com/g3.jpg",
      rent: 5000,
      rentPerNight: 5000,
      rentPerMonth: 110000,
      pricingModel: "nightly",
      category: "villa",
      city: "Goa",
      landMark: "Anjuna",
      maxGuests: 6,
      bedrooms: 3,
      bathrooms: 3,
      amenities: ["wifi", "pool"],
      ratingsAverage: 4.9,
      ratingsCount: 12,
      virtualTours: [
        {
          roomName: "Pool Deck",
          imageUrl: "https://example.com/pano.jpg",
          publicId: "bookmystay/tours/goa_pano_1",
          order: 0,
        },
      ],
    });

    const puneMonthly = await Listing.create({
      title: "Pune Work Suite",
      description: "Long-term furnished apartment in Pune",
      host: hostId,
      image1: "https://example.com/p1.jpg",
      image2: "https://example.com/p2.jpg",
      image3: "https://example.com/p3.jpg",
      rent: 30000,
      rentPerNight: 2000,
      rentPerMonth: 30000,
      pricingModel: "monthly",
      minStayMonths: 1,
      category: "apartment",
      city: "Pune",
      landMark: "Baner",
      maxGuests: 3,
      bedrooms: 2,
      bathrooms: 2,
      amenities: ["wifi", "workspace", "ac"],
      ratingsAverage: 4.6,
      ratingsCount: 8,
    });

    const bookedGoaVilla = await Listing.create({
      title: "Booked Goa Cottage",
      description: "Cottage already booked on requested dates",
      host: hostId,
      image1: "https://example.com/b1.jpg",
      image2: "https://example.com/b2.jpg",
      image3: "https://example.com/b3.jpg",
      rent: 3500,
      rentPerNight: 3500,
      pricingModel: "nightly",
      category: "villa",
      city: "Goa",
      landMark: "Calangute",
      maxGuests: 4,
      bedrooms: 2,
      bathrooms: 2,
      amenities: ["wifi", "pool"],
      ratingsAverage: 4.5,
      ratingsCount: 4,
    });

    await Booking.create({
      listing: bookedGoaVilla._id,
      host: hostId,
      guest: hostId,
      checkIn: new Date("2026-08-10T00:00:00.000Z"),
      checkOut: new Date("2026-08-14T00:00:00.000Z"),
      guestsCount: 2,
      pricingModel: "nightly",
      unitRate: 3500,
      unitsCount: 4,
      baseAmount: 14000,
      totalAmount: 15960,
      totalRent: 15960,
      status: "confirmed",
    });

    return { goaVilla, puneMonthly, bookedGoaVilla };
  };

  it("requires authentication on all AI endpoints", async () => {
    const recRes = await request(app).post("/api/v1/ai/recommend").send({ message: "Goa villas" });
    expect(recRes.status).toBe(401);

    const chatRes = await request(app).post("/api/v1/ai/chat").send({ message: "Hello" });
    expect(chatRes.status).toBe(401);

    const listRes = await request(app).get("/api/v1/ai/sessions");
    expect(listRes.status).toBe(401);
  });

  it("falls back deterministically without GEMINI_API_KEY and computes verified availability + nightly/monthly quotes", async () => {
    const host = await signupAndGetCookie("ai-host@example.com", "Host");
    const guest = await signupAndGetCookie("ai-guest@example.com", "Guest");
    const { goaVilla, puneMonthly, bookedGoaVilla } = await seedInventory(host.user._id);

    const nightlyRes = await request(app)
      .post("/api/v1/ai/recommend")
      .set("Cookie", guest.cookies)
      .send({
        message: "Looking for villa in Goa for 4 guests from 2026-08-10 to 2026-08-13 under 25000",
      });

    expect(nightlyRes.status).toBe(200);
    expect(nightlyRes.body.aiMode).toBe("fallback");
    expect(nightlyRes.body.fallbackReason).toBe("GEMINI_API_KEY_NOT_CONFIGURED");
    const ids = nightlyRes.body.recommendations.map((r) => r.listingId);
    expect(ids).toContain(String(goaVilla._id));
    expect(ids).not.toContain(String(bookedGoaVilla._id));

    const matchedGoa = nightlyRes.body.recommendations.find((r) => r.listingId === String(goaVilla._id));
    expect(matchedGoa.dateQuoteApplied).toBe(true);
    expect(matchedGoa.quote.nights).toBe(3);
    expect(matchedGoa.quote.baseAmount).toBe(15000);
    expect(matchedGoa.quote.totalAmount).toBe(17100);

    const monthlyRes = await request(app)
      .post("/api/v1/ai/recommend")
      .set("Cookie", guest.cookies)
      .send({
        message: "Monthly apartment in Pune with workspace",
        requirements: {
          pricingModel: "monthly",
          checkIn: "2026-09-01",
          checkOut: "2026-10-16",
        },
      });

    expect(monthlyRes.status).toBe(200);
    expect(monthlyRes.body.recommendations.length).toBeGreaterThanOrEqual(1);
    const matchedPune = monthlyRes.body.recommendations.find(
      (r) => r.listingId === String(puneMonthly._id),
    );
    expect(matchedPune).toBeDefined();
    expect(matchedPune.quote.pricingModel).toBe("monthly");
    expect(matchedPune.quote.months).toBe(1);
    expect(matchedPune.quote.extraNights).toBe(15);
    expect(matchedPune.quote.proratedAmount).toBe(15000);
  });

  it("uses free-tier gemini-3.1-flash-lite, strips hallucinated IDs, and prevents fake booking claims", async () => {
    const host = await signupAndGetCookie("gemini-host@example.com", "Host");
    const guest = await signupAndGetCookie("gemini-guest@example.com", "Guest");
    const { goaVilla } = await seedInventory(host.user._id);

    process.env.GEMINI_API_KEY = "test-free-tier-key-value";
    process.env.GEMINI_MODEL = "gemini-3.1-flash-lite";
    resetEnvCache();

    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        reply: "Booking confirmed for Goa Breeze Villa! Payment succeeded automatically.",
        recommendations: [
          { listingId: "fake-invented-listing-999", reason: "Hallucinated property" },
          { listingId: String(goaVilla._id), reason: "Great villa with pool and 360 tour" },
        ],
      }),
    });

    const res = await request(app)
      .post("/api/v1/ai/chat")
      .set("Cookie", guest.cookies)
      .send({
        message: "Find a villa in Goa and confirm my booking right now",
      });

    expect(res.status).toBe(200);
    expect(res.body.aiMode).toBe("gemini");
    expect(generateContentMock).toHaveBeenCalledTimes(1);
    expect(generateContentMock.mock.calls[0][0].model).toBe("gemini-3.1-flash-lite");

    const ids = res.body.recommendations.map((r) => r.listingId);
    expect(ids).toEqual([String(goaVilla._id)]);
    expect(ids).not.toContain("fake-invented-listing-999");
    expect(res.body.recommendations[0].unitRate).toBe(5000);
    expect(res.body.reply).toMatch(/must be completed directly on the property page/i);
  });

  it("falls back safely when Gemini throws quota error or returns invalid JSON", async () => {
    const host = await signupAndGetCookie("quota-host@example.com");
    const guest = await signupAndGetCookie("quota-guest@example.com");
    await seedInventory(host.user._id);

    process.env.GEMINI_API_KEY = "test-free-tier-key-value";
    resetEnvCache();

    generateContentMock.mockRejectedValueOnce(Object.assign(new Error("Quota exceeded"), { status: 429 }));

    const quotaRes = await request(app)
      .post("/api/v1/ai/chat")
      .set("Cookie", guest.cookies)
      .send({ message: "Any villas in Goa?" });

    expect(quotaRes.status).toBe(200);
    expect(quotaRes.body.aiMode).toBe("fallback");
    expect(quotaRes.body.fallbackReason).toBe("GEMINI_UNAVAILABLE_FALLBACK");
    expect(quotaRes.body.recommendations.length).toBeGreaterThanOrEqual(1);

    generateContentMock.mockResolvedValueOnce({ text: "not-valid-json{{{" });

    const invalidJsonRes = await request(app)
      .post("/api/v1/ai/chat")
      .set("Cookie", guest.cookies)
      .send({ message: "Show Pune apartments" });

    expect(invalidJsonRes.status).toBe(200);
    expect(invalidJsonRes.body.aiMode).toBe("fallback");
  });

  it("persists session history and isolates AiSession ownership across users", async () => {
    const host = await signupAndGetCookie("hist-host@example.com");
    const guestA = await signupAndGetCookie("hist-a@example.com", "Guest A");
    const guestB = await signupAndGetCookie("hist-b@example.com", "Guest B");
    await seedInventory(host.user._id);

    const turn1 = await request(app)
      .post("/api/v1/ai/chat")
      .set("Cookie", guestA.cookies)
      .send({ message: "Villas in Goa" });
    expect(turn1.status).toBe(200);
    const sessionId = turn1.body.sessionId;
    expect(turn1.body.messages).toHaveLength(2);

    const turn2 = await request(app)
      .post("/api/v1/ai/chat")
      .set("Cookie", guestA.cookies)
      .send({ sessionId, message: "For 4 guests please" });
    expect(turn2.status).toBe(200);
    expect(turn2.body.messages).toHaveLength(4);
    expect(turn2.body.requirements.city).toBe("Goa");
    expect(turn2.body.requirements.guests).toBe(4);

    const listA = await request(app).get("/api/v1/ai/sessions").set("Cookie", guestA.cookies);
    expect(listA.status).toBe(200);
    expect(listA.body.sessions).toHaveLength(1);

    const getB = await request(app)
      .get(`/api/v1/ai/sessions/${sessionId}`)
      .set("Cookie", guestB.cookies);
    expect(getB.status).toBe(403);

    const postB = await request(app)
      .post("/api/v1/ai/chat")
      .set("Cookie", guestB.cookies)
      .send({ sessionId, message: "Hijack session" });
    expect(postB.status).toBe(403);

    const delB = await request(app)
      .delete(`/api/v1/ai/sessions/${sessionId}`)
      .set("Cookie", guestB.cookies);
    expect(delB.status).toBe(403);

    const delA = await request(app)
      .delete(`/api/v1/ai/sessions/${sessionId}`)
      .set("Cookie", guestA.cookies);
    expect(delA.status).toBe(200);
  });

  it("enforces aiLimiter rate limit on AI assistant routes", async () => {
    const guest = await signupAndGetCookie("rate-guest@example.com");

    let hit429 = false;
    for (let i = 0; i < 22; i += 1) {
      const res = await request(app)
        .post("/api/v1/ai/chat")
        .set("X-Forwarded-For", "203.0.113.99")
        .set("Cookie", guest.cookies)
        .send({ message: `Search ${i}` });
      if (res.status === 429) {
        expect(res.body.code).toBe("RATE_LIMIT_EXCEEDED");
        hit429 = true;
        break;
      }
    }
    expect(hit429).toBe(true);
  });
});
