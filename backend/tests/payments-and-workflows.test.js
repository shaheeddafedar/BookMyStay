import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import createApp from "../app.js";
import Booking from "../model/booking.model.js";
import Listing from "../model/listing.model.js";
import Payment from "../model/payment.model.js";
import {
  clearDatabaseCollections,
  setupTestDatabase,
  teardownTestDatabase,
} from "./helpers/replSet.js";

describe("Simulated Payments, Retries, Holds, Reviews, Wishlist, and Search", () => {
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
      title: "Beach Retreat",
      description: "Spacious beachfront home with full amenities",
      host: hostId,
      image1: "https://example.com/1.jpg",
      image2: "https://example.com/2.jpg",
      image3: "https://example.com/3.jpg",
      pricingModel: "both",
      rentPerNight: 2000,
      rentPerMonth: 40000,
      maxGuests: 4,
      bedrooms: 2,
      amenities: ["wifi", "kitchen"],
      city: "Goa",
      landMark: "Baga",
      category: "villa",
      ...overrides,
    });

  it("keeps pending_payment on simulated failure, allows retry within hold, and enforces idempotency", async () => {
    const host = await createUser("phost@example.com", "Pay Host");
    const guest = await createUser("pguest@example.com", "Pay Guest");
    const listing = await seedListing(host.user._id);

    const holdRes = await request(app)
      .post("/api/v1/bookings")
      .set("Cookie", guest.cookies)
      .send({
        listingId: listing._id,
        checkIn: "2027-08-10",
        checkOut: "2027-08-13",
        guestsCount: 2,
        pricingModel: "nightly",
      });
    expect(holdRes.status).toBe(201);
    const bookingId = holdRes.body.booking._id;

    const failPay = await request(app)
      .post("/api/v1/payments/simulate")
      .set("Cookie", guest.cookies)
      .send({
        bookingId,
        outcome: "failure",
        method: "simulated_card",
        failureReason: "Simulated card declined",
      });

    expect(failPay.status).toBe(200);
    expect(failPay.body.isSimulated).toBe(true);
    expect(failPay.body.payment.status).toBe("failed");
    expect(failPay.body.booking.status).toBe("pending_payment");
    expect(failPay.body.booking.paymentSummary.attemptCount).toBe(1);

    const retryPay = await request(app)
      .post("/api/v1/payments/simulate")
      .set("Cookie", guest.cookies)
      .send({
        bookingId,
        outcome: "success",
        method: "simulated_upi",
        idempotencyKey: "retry-success-key-1",
      });

    expect(retryPay.status).toBe(200);
    expect(retryPay.body.payment.status).toBe("succeeded");
    expect(retryPay.body.booking.status).toBe("confirmed");
    expect(retryPay.body.booking.holdExpiresAt).toBeNull();
    expect(retryPay.body.booking.paymentSummary.attemptCount).toBe(2);

    const duplicatePay = await request(app)
      .post("/api/v1/payments/simulate")
      .set("Cookie", guest.cookies)
      .send({
        bookingId,
        outcome: "success",
        method: "simulated_upi",
        idempotencyKey: "retry-success-key-1",
      });

    expect(duplicatePay.status).toBe(200);
    expect(duplicatePay.body.idempotentReplay).toBe(true);

    const allPayments = await Payment.find({ booking: bookingId });
    expect(allPayments).toHaveLength(2);
  });

  it("expires timed-out holds on payment attempt and releases dates for new bookings", async () => {
    const host = await createUser("ehost@example.com", "Exp Host");
    const guest1 = await createUser("eguest1@example.com", "G1");
    const guest2 = await createUser("eguest2@example.com", "G2");
    const listing = await seedListing(host.user._id);

    const holdRes = await request(app)
      .post("/api/v1/bookings")
      .set("Cookie", guest1.cookies)
      .send({
        listingId: listing._id,
        checkIn: "2027-09-01",
        checkOut: "2027-09-04",
        guestsCount: 2,
      });
    const bookingId = holdRes.body.booking._id;

    await Booking.findByIdAndUpdate(bookingId, {
      $set: { holdExpiresAt: new Date(Date.now() - 60_000) },
    });

    const expiredPay = await request(app)
      .post("/api/v1/payments/simulate")
      .set("Cookie", guest1.cookies)
      .send({ bookingId, outcome: "success" });

    expect(expiredPay.status).toBe(410);
    expect(expiredPay.body.code).toBe("HOLD_EXPIRED");

    const updated = await Booking.findById(bookingId);
    expect(updated.status).toBe("expired");

    const nextGuestHold = await request(app)
      .post("/api/v1/bookings")
      .set("Cookie", guest2.cookies)
      .send({
        listingId: listing._id,
        checkIn: "2027-09-01",
        checkOut: "2027-09-04",
        guestsCount: 2,
      });
    expect(nextGuestHold.status).toBe(201);
  });

  it("supports host-approval bookings, explicit hold release, and policy cancellations", async () => {
    const host = await createUser("rhost@example.com", "Req Host");
    const guest1 = await createUser("rguest1@example.com", "G1");
    const guest2 = await createUser("rguest2@example.com", "G2");
    const listing = await seedListing(host.user._id, {
      bookingMode: "request",
      cancellationPolicy: "flexible",
    });

    const hold1 = await request(app)
      .post("/api/v1/bookings")
      .set("Cookie", guest1.cookies)
      .send({ listingId: listing._id, checkIn: "2028-04-01", checkOut: "2028-04-04" });

    const releaseRes = await request(app)
      .patch(`/api/v1/bookings/${hold1.body.booking._id}/release`)
      .set("Cookie", guest1.cookies);
    expect(releaseRes.status).toBe(200);
    expect(releaseRes.body.booking.status).toBe("expired");

    const hold2 = await request(app)
      .post("/api/v1/bookings")
      .set("Cookie", guest2.cookies)
      .send({ listingId: listing._id, checkIn: "2028-04-01", checkOut: "2028-04-04" });
    const bookingId = hold2.body.booking._id;

    const payRes = await request(app)
      .post("/api/v1/payments/simulate")
      .set("Cookie", guest2.cookies)
      .send({ bookingId, outcome: "success" });
    expect(payRes.status).toBe(200);
    expect(payRes.body.booking.status).toBe("pending_host");

    const acceptRes = await request(app)
      .patch(`/api/v1/bookings/${bookingId}/host-action`)
      .set("Cookie", host.cookies)
      .send({ action: "accept" });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.booking.status).toBe("confirmed");

    const hostStats = await request(app)
      .get("/api/v1/bookings/host")
      .set("Cookie", host.cookies);
    expect(hostStats.status).toBe(200);
    expect(hostStats.body.stats.isSimulatedVolume).toBe(true);
    expect(hostStats.body.stats.confirmedCount).toBe(1);

    const cancelRes = await request(app)
      .patch(`/api/v1/bookings/${bookingId}/cancel`)
      .set("Cookie", guest2.cookies)
      .send({ reason: "Plans changed" });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe("cancelled");
    expect(cancelRes.body.booking.cancellation.simulatedRefundAmount).toBe(
      hold2.body.booking.totalRent,
    );
  });

  it("handles wishlist, verified guest reviews, and search/availability filtering", async () => {
    const host = await createUser("whost@example.com", "W Host");
    const guest = await createUser("wguest@example.com", "W Guest");
    const unbooked = await createUser("unbooked@example.com", "Unbooked");
    const goaVilla = await seedListing(host.user._id, { city: "Goa", maxGuests: 4 });
    const delhiApt = await seedListing(host.user._id, {
      title: "Delhi Loft",
      city: "Delhi",
      category: "apartment",
      pricingModel: "nightly",
      rentPerNight: 1500,
      maxGuests: 2,
      amenities: ["wifi"],
    });

    const fav1 = await request(app)
      .post(`/api/v1/users/me/favorites/${goaVilla._id}`)
      .set("Cookie", guest.cookies);
    expect(fav1.status).toBe(200);
    expect(fav1.body.favorited).toBe(true);

    const unbookedReview = await request(app)
      .post(`/api/v1/listings/${goaVilla._id}/reviews`)
      .set("Cookie", unbooked.cookies)
      .send({ rating: 5, comment: "I never stayed here" });
    expect(unbookedReview.status).toBe(403);

    const booking = await request(app)
      .post("/api/v1/bookings")
      .set("Cookie", guest.cookies)
      .send({ listingId: goaVilla._id, checkIn: "2028-05-01", checkOut: "2028-05-04" });
    await request(app)
      .post("/api/v1/payments/simulate")
      .set("Cookie", guest.cookies)
      .send({ bookingId: booking.body.booking._id, outcome: "success" });

    const reviewRes = await request(app)
      .post(`/api/v1/listings/${goaVilla._id}/reviews`)
      .set("Cookie", guest.cookies)
      .send({
        bookingId: booking.body.booking._id,
        rating: 5,
        comment: "Wonderful beachfront stay and responsive host",
      });
    expect(reviewRes.status).toBe(201);
    expect(reviewRes.body.ratingSummary.ratingsAverage).toBe(5);
    expect(reviewRes.body.ratingSummary.ratingsCount).toBe(1);

    const dupReview = await request(app)
      .post(`/api/v1/listings/${goaVilla._id}/reviews`)
      .set("Cookie", guest.cookies)
      .send({
        bookingId: booking.body.booking._id,
        rating: 4,
        comment: "Trying to review the same stay twice",
      });
    expect(dupReview.status).toBe(409);

    const searchAvailable = await request(app).get(
      "/api/v1/listings?checkIn=2028-05-02&checkOut=2028-05-03",
    );
    expect(searchAvailable.status).toBe(200);
    expect(searchAvailable.body.items).toHaveLength(1);
    expect(String(searchAvailable.body.items[0]._id)).toBe(String(delhiApt._id));
  });
});
