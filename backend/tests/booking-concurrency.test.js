import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import createApp from "../app.js";
import Booking from "../model/booking.model.js";
import Listing from "../model/listing.model.js";
import { createBookingHold } from "../services/booking.service.js";
import {
  clearDatabaseCollections,
  setupTestDatabase,
  teardownTestDatabase,
} from "./helpers/replSet.js";

describe("Booking Concurrency, Fencing-Token Lock Safety, and Availability", () => {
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

  const createUser = async (email, name = "User") => {
    const res = await request(app).post("/api/v1/auth/signup").send({
      name,
      email,
      password: "Password123",
    });
    return { user: res.body, cookies: res.headers["set-cookie"] };
  };

  const seedListing = async (hostId, overrides = {}) =>
    Listing.create({
      title: "Concurrency Villa",
      description: "Test property for concurrency and availability",
      host: hostId,
      image1: "https://example.com/1.jpg",
      image2: "https://example.com/2.jpg",
      image3: "https://example.com/3.jpg",
      pricingModel: "both",
      rentPerNight: 2500,
      rentPerMonth: 45000,
      maxGuests: 4,
      city: "Goa",
      landMark: "Anjuna",
      category: "villa",
      ...overrides,
    });

  it("aborts stalled Guest A when lock expires and Guest B acquires a new fencing token", async () => {
    const host = await createUser("lockhost@example.com", "Host");
    const guestA = await createUser("guesta@example.com", "Guest A");
    const guestB = await createUser("guestb@example.com", "Guest B");
    const listing = await seedListing(host.user._id);

    let guestATookLock;
    const guestALockReady = new Promise((resolve) => {
      guestATookLock = resolve;
    });

    const guestAPromise = createBookingHold(
      {
        listingId: listing._id,
        guestId: guestA.user._id,
        checkIn: "2027-10-10",
        checkOut: "2027-10-14",
        guestsCount: 2,
        pricingModel: "nightly",
      },
      {
        lockTtlMs: 80,
        heartbeatIntervalMs: 0,
        onBeforeCommit: async () => {
          guestATookLock();
          await new Promise((r) => setTimeout(r, 400));
        },
      },
    );

    await guestALockReady;
    await new Promise((r) => setTimeout(r, 120));

    const guestBBooking = await createBookingHold({
      listingId: listing._id,
      guestId: guestB.user._id,
      checkIn: "2027-10-10",
      checkOut: "2027-10-14",
      guestsCount: 2,
      pricingModel: "nightly",
    });

    expect(guestBBooking.status).toBe("pending_payment");
    await expect(guestAPromise).rejects.toMatchObject({
      statusCode: 409,
      code: "LOCK_EXPIRED",
    });

    const allBookings = await Booking.find({ listing: listing._id });
    expect(allBookings).toHaveLength(1);
    expect(String(allBookings[0].guest)).toBe(String(guestB.user._id));

    const freshListing = await Listing.findById(listing._id);
    expect(freshListing.bookingLockToken).toBeNull();
    expect(freshListing.bookingLockExpiresAt).toBeNull();
  });

  it("keeps lock alive via heartbeat for long-running reservation processing", async () => {
    const host = await createUser("hbhost@example.com", "HB Host");
    const guest = await createUser("hbguest@example.com", "HB Guest");
    const listing = await seedListing(host.user._id);

    const booking = await createBookingHold(
      {
        listingId: listing._id,
        guestId: guest.user._id,
        checkIn: "2027-10-20",
        checkOut: "2027-10-23",
        guestsCount: 2,
        pricingModel: "nightly",
      },
      {
        lockTtlMs: 120,
        heartbeatIntervalMs: 30,
        onBeforeTransaction: async () => {
          await new Promise((r) => setTimeout(r, 200));
        },
      },
    );

    expect(booking.status).toBe("pending_payment");
    const freshListing = await Listing.findById(listing._id);
    expect(freshListing.bookingLockToken).toBeNull();
  });

  it("allows strictly one booking across simultaneous overlapping HTTP requests", async () => {
    const host = await createUser("simhost@example.com", "Sim Host");
    const g1 = await createUser("simg1@example.com", "G1");
    const g2 = await createUser("simg2@example.com", "G2");
    const g3 = await createUser("simg3@example.com", "G3");
    const g4 = await createUser("simg4@example.com", "G4");
    const listing = await seedListing(host.user._id);

    const responses = await Promise.all(
      [g1, g2, g3, g4].map((g) =>
        request(app)
          .post("/api/v1/bookings")
          .set("Cookie", g.cookies)
          .send({
            listingId: listing._id,
            checkIn: "2027-11-01",
            checkOut: "2027-11-05",
            guestsCount: 2,
            pricingModel: "nightly",
          }),
      ),
    );

    const created = responses.filter((r) => r.status === 201);
    const rejected = responses.filter((r) => r.status === 409);
    expect(created).toHaveLength(1);
    expect(rejected).toHaveLength(3);
  });

  it("allows back-to-back bookings and prevents cross-model monthly/nightly overlap", async () => {
    const host = await createUser("crosshost@example.com", "Cross Host");
    const g1 = await createUser("crossg1@example.com", "G1");
    const g2 = await createUser("crossg2@example.com", "G2");
    const listing = await seedListing(host.user._id);

    const first = await request(app)
      .post("/api/v1/bookings")
      .set("Cookie", g1.cookies)
      .send({
        listingId: listing._id,
        checkIn: "2027-12-01",
        checkOut: "2027-12-31",
        guestsCount: 2,
        pricingModel: "monthly",
      });
    expect(first.status).toBe(201);
    expect(first.body.booking.pricingModel).toBe("monthly");

    const backToBack = await request(app)
      .post("/api/v1/bookings")
      .set("Cookie", g2.cookies)
      .send({
        listingId: listing._id,
        checkIn: "2027-12-31",
        checkOut: "2028-01-03",
        guestsCount: 2,
        pricingModel: "nightly",
      });
    expect(backToBack.status).toBe(201);

    const crossOverlap = await request(app)
      .post("/api/v1/bookings")
      .set("Cookie", g2.cookies)
      .send({
        listingId: listing._id,
        checkIn: "2027-12-10",
        checkOut: "2027-12-13",
        guestsCount: 2,
        pricingModel: "nightly",
      });
    expect(crossOverlap.status).toBe(409);
    expect(crossOverlap.body.code).toBe("DATES_UNAVAILABLE");
  });

  it("recovers cleanly after a failed transaction and releases the listing lock", async () => {
    const host = await createUser("failhost@example.com", "Fail Host");
    const guest = await createUser("failguest@example.com", "Fail Guest");
    const listing = await seedListing(host.user._id);

    await expect(
      createBookingHold(
        {
          listingId: listing._id,
          guestId: guest.user._id,
          checkIn: "2028-02-01",
          checkOut: "2028-02-04",
          guestsCount: 1,
          pricingModel: "nightly",
        },
        {
          onBeforeCommit: async () => {
            throw new Error("Simulated transaction abort");
          },
        },
      ),
    ).rejects.toThrow("Simulated transaction abort");

    const bookingsAfterFail = await Booking.find({ listing: listing._id });
    expect(bookingsAfterFail).toHaveLength(0);

    const listingAfterFail = await Listing.findById(listing._id);
    expect(listingAfterFail.bookingLockToken).toBeNull();

    const recoveryBooking = await createBookingHold({
      listingId: listing._id,
      guestId: guest.user._id,
      checkIn: "2028-02-01",
      checkOut: "2028-02-04",
      guestsCount: 1,
      pricingModel: "nightly",
    });
    expect(recoveryBooking.status).toBe("pending_payment");
  });

  it("enforces host blocked dates and prevents blocking dates over active bookings", async () => {
    const host = await createUser("blockhost@example.com", "Block Host");
    const guest = await createUser("blockguest@example.com", "Block Guest");
    const listing = await seedListing(host.user._id);

    const blockRes = await request(app)
      .patch(`/api/v1/listings/${listing._id}/availability`)
      .set("Cookie", host.cookies)
      .send({
        blockedDates: [
          { startDate: "2028-03-10", endDate: "2028-03-15", reason: "Maintenance" },
        ],
      });
    expect(blockRes.status).toBe(200);

    const blockedBook = await request(app)
      .post("/api/v1/bookings")
      .set("Cookie", guest.cookies)
      .send({
        listingId: listing._id,
        checkIn: "2028-03-12",
        checkOut: "2028-03-14",
        guestsCount: 2,
      });
    expect(blockedBook.status).toBe(409);
    expect(blockedBook.body.code).toBe("DATES_BLOCKED");

    const openBook = await request(app)
      .post("/api/v1/bookings")
      .set("Cookie", guest.cookies)
      .send({
        listingId: listing._id,
        checkIn: "2028-03-20",
        checkOut: "2028-03-23",
        guestsCount: 2,
      });
    expect(openBook.status).toBe(201);

    const conflictingBlock = await request(app)
      .patch(`/api/v1/listings/${listing._id}/availability`)
      .set("Cookie", host.cookies)
      .send({
        blockedDates: [
          { startDate: "2028-03-21", endDate: "2028-03-25", reason: "Conflict" },
        ],
      });
    expect(conflictingBlock.status).toBe(409);
    expect(conflictingBlock.body.code).toBe("BLOCK_CONFLICTS_WITH_BOOKING");
  });
});
