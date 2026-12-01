import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import createApp from "../app.js";
import Listing from "../model/listing.model.js";
import Booking from "../model/booking.model.js";
import Payment from "../model/payment.model.js";
import { runInTransaction } from "../config/db.js";
import {
  clearDatabaseCollections,
  setupTestDatabase,
  teardownTestDatabase,
} from "./helpers/replSet.js";

const PNG_HEADER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89,
]);

describe("Security Guards, Upload Validation, and Atomic Transactions", () => {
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

  const signupAndGetCookie = async (email, name = "User") => {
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

  it("blocks IDOR updates and deletes from non-owner users and validates ObjectIds", async () => {
    const hostA = await signupAndGetCookie("hosta@example.com", "Host A");
    const hostB = await signupAndGetCookie("hostb@example.com", "Host B");

    const listing = await Listing.create({
      title: "Ocean Villa",
      description: "Beachfront villa with three photos",
      host: hostA.user._id,
      image1: "https://example.com/1.jpg",
      image2: "https://example.com/2.jpg",
      image3: "https://example.com/3.jpg",
      pricingModel: "nightly",
      rentPerNight: 4500,
      city: "Goa",
      landMark: "Calangute",
      category: "villa",
    });

    const invalidIdRes = await request(app).get("/api/v1/listing/findlistingbyid/not-an-id");
    expect(invalidIdRes.status).toBe(400);
    expect(invalidIdRes.body.code).toBe("VALIDATION_ERROR");

    const foreignUpdate = await request(app)
      .post(`/api/v1/listing/update/${listing._id}`)
      .set("Cookie", hostB.cookies)
      .send({ title: "Hacked Title" });
    expect(foreignUpdate.status).toBe(403);

    const foreignDelete = await request(app)
      .delete(`/api/v1/listing/delete/${listing._id}`)
      .set("Cookie", hostB.cookies);
    expect(foreignDelete.status).toBe(403);
  });

  it("enforces minimum 3 standard photos and rejects spoofed non-image signatures", async () => {
    const host = await signupAndGetCookie("uploadhost@example.com", "Upload Host");

    const fewerThanThree = await request(app)
      .post("/api/v1/listing/add")
      .set("Cookie", host.cookies)
      .field("title", "Test Home")
      .field("description", "Nice stay")
      .field("rent", "2000")
      .field("city", "Pune")
      .field("landMark", "Baner")
      .field("category", "apartment")
      .attach("image1", PNG_HEADER, { filename: "p1.png", contentType: "image/png" })
      .attach("image2", PNG_HEADER, { filename: "p2.png", contentType: "image/png" });

    expect(fewerThanThree.status).toBe(400);
    expect(fewerThanThree.body.code).toBe("MIN_PHOTOS_REQUIRED");

    const spoofedFile = await request(app)
      .post("/api/v1/listing/add")
      .set("Cookie", host.cookies)
      .field("title", "Test Home")
      .field("description", "Nice stay")
      .field("rent", "2000")
      .field("city", "Pune")
      .field("landMark", "Baner")
      .field("category", "apartment")
      .attach("image1", Buffer.from("not actually an image"), {
        filename: "fake.png",
        contentType: "image/png",
      })
      .attach("image2", PNG_HEADER, { filename: "p2.png", contentType: "image/png" })
      .attach("image3", PNG_HEADER, { filename: "p3.png", contentType: "image/png" });

    expect(spoofedFile.status).toBe(400);
    expect(spoofedFile.body.code).toBe("INVALID_FILE_SIGNATURE");
  });

  it("commits simulated payment and booking update atomically and rolls back on failure", async () => {
    const host = await signupAndGetCookie("txhost@example.com", "Tx Host");
    const guest = await signupAndGetCookie("txguest@example.com", "Tx Guest");

    const listing = await Listing.create({
      title: "Tx Condo",
      description: "Modern apartment",
      host: host.user._id,
      image1: "https://example.com/1.jpg",
      image2: "https://example.com/2.jpg",
      image3: "https://example.com/3.jpg",
      pricingModel: "nightly",
      rentPerNight: 2500,
      city: "Mumbai",
      landMark: "Bandra",
      category: "apartment",
    });

    const booking = await Booking.create({
      host: host.user._id,
      guest: guest.user._id,
      listing: listing._id,
      status: "pending_payment",
      pricingModel: "nightly",
      checkIn: new Date("2027-07-01T00:00:00.000Z"),
      checkOut: new Date("2027-07-04T00:00:00.000Z"),
      nights: 3,
      totalRent: 8550,
    });

    await expect(
      runInTransaction(async (session) => {
        await Payment.create(
          [
            {
              booking: booking._id,
              user: guest.user._id,
              amount: 8550,
              status: "succeeded",
              transactionRef: "SIM-TX-ROLLBACK",
            },
          ],
          { session },
        );
        throw new Error("Simulated mid-transaction failure");
      }),
    ).rejects.toThrow("Simulated mid-transaction failure");

    const rolledBackPayments = await Payment.find({ booking: booking._id });
    expect(rolledBackPayments).toHaveLength(0);

    await runInTransaction(async (session) => {
      await Payment.create(
        [
          {
            booking: booking._id,
            user: guest.user._id,
            amount: 8550,
            status: "succeeded",
            transactionRef: "SIM-TX-COMMIT",
          },
        ],
        { session },
      );
      await Booking.findByIdAndUpdate(
        booking._id,
        {
          $set: {
            status: "confirmed",
            "paymentSummary.status": "succeeded",
            "paymentSummary.latestTransactionRef": "SIM-TX-COMMIT",
          },
        },
        { session },
      );
    });

    const committedPayments = await Payment.find({ booking: booking._id });
    const updatedBooking = await Booking.findById(booking._id);
    expect(committedPayments).toHaveLength(1);
    expect(committedPayments[0].isSimulated).toBe(true);
    expect(updatedBooking.status).toBe("confirmed");
    expect(updatedBooking.paymentSummary.status).toBe("succeeded");
  });

  it("strips dangerous NoSQL operators from request bodies", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: { $ne: null },
        password: "Password123",
      });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VALIDATION_ERROR");
  });

  it("fails safely when replica set transactions are unavailable", async () => {
    const adminSpy = vi.spyOn(mongoose.connection.db, "admin").mockReturnValue({
      command: async () => ({ setName: undefined }),
    });

    await expect(runInTransaction(async () => {})).rejects.toMatchObject({
      statusCode: 503,
      code: "TRANSACTION_UNAVAILABLE",
    });

    adminSpy.mockRestore();
  });

  it("returns 400 INVALID_JSON on malformed JSON payload", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email": "bad"');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("INVALID_JSON");
  });

  it("enforces cross-field pricing invariants on updateListing", async () => {
    const host = await signupAndGetCookie("updatehost@example.com", "Update Host");
    const listing = await Listing.create({
      title: "City Studio",
      description: "Clean central studio",
      host: host.user._id,
      image1: "https://example.com/1.jpg",
      image2: "https://example.com/2.jpg",
      image3: "https://example.com/3.jpg",
      pricingModel: "nightly",
      rentPerNight: 1800,
      city: "Delhi",
      landMark: "CP",
      category: "apartment",
    });

    const invalidModelUpdate = await request(app)
      .post(`/api/v1/listing/update/${listing._id}`)
      .set("Cookie", host.cookies)
      .send({ pricingModel: "monthly" });

    expect(invalidModelUpdate.status).toBe(400);
    expect(invalidModelUpdate.body.code).toBe("SCHEMA_VALIDATION_ERROR");

    const negativeRentUpdate = await request(app)
      .post(`/api/v1/listing/update/${listing._id}`)
      .set("Cookie", host.cookies)
      .send({ rent: -100 });

    expect(negativeRentUpdate.status).toBe(400);
  });

  it("enforces transactional booking guards, server pricing, concurrency, and cancellation auth", async () => {
    const host = await signupAndGetCookie("bhost@example.com", "Booking Host");
    const guest1 = await signupAndGetCookie("bguest1@example.com", "Guest 1");
    const guest2 = await signupAndGetCookie("bguest2@example.com", "Guest 2");
    const intruder = await signupAndGetCookie("intruder@example.com", "Intruder");

    const listing = await Listing.create({
      title: "Mountain Cabin",
      description: "Cozy wooden cabin",
      host: host.user._id,
      image1: "https://example.com/1.jpg",
      image2: "https://example.com/2.jpg",
      image3: "https://example.com/3.jpg",
      pricingModel: "nightly",
      rentPerNight: 3000,
      maxGuests: 3,
      city: "Manali",
      landMark: "Old Manali",
      category: "cabin",
    });

    const pastRes = await request(app)
      .post(`/api/v1/booking/create/${listing._id}`)
      .set("Cookie", guest1.cookies)
      .send({ checkIn: "2020-01-01", checkOut: "2020-01-03", guestsCount: 2 });
    expect(pastRes.status).toBe(400);
    expect(pastRes.body.code).toBe("PAST_CHECKIN_DATE");

    const overCapRes = await request(app)
      .post(`/api/v1/booking/create/${listing._id}`)
      .set("Cookie", guest1.cookies)
      .send({ checkIn: "2027-09-10", checkOut: "2027-09-12", guestsCount: 5 });
    expect(overCapRes.status).toBe(400);
    expect(overCapRes.body.code).toBe("MAX_GUESTS_EXCEEDED");

    const selfBookRes = await request(app)
      .post(`/api/v1/booking/create/${listing._id}`)
      .set("Cookie", host.cookies)
      .send({ checkIn: "2027-09-10", checkOut: "2027-09-12", guestsCount: 1 });
    expect(selfBookRes.status).toBe(400);
    expect(selfBookRes.body.code).toBe("SELF_BOOKING_FORBIDDEN");

    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/v1/booking/create/${listing._id}`)
        .set("Cookie", guest1.cookies)
        .send({ checkIn: "2027-09-10", checkOut: "2027-09-12", totalRent: 1, guestsCount: 2 }),
      request(app)
        .post(`/api/v1/booking/create/${listing._id}`)
        .set("Cookie", guest2.cookies)
        .send({ checkIn: "2027-09-10", checkOut: "2027-09-12", totalRent: 1, guestsCount: 2 }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const winningRes = resA.status === 201 ? resA : resB;
    const winningGuestCookies = resA.status === 201 ? guest1.cookies : guest2.cookies;
    expect(winningRes.body.booking.totalRent).toBe(6840);

    const intruderCancel = await request(app)
      .delete(`/api/v1/booking/cancel/${listing._id}`)
      .set("Cookie", intruder.cookies);
    expect(intruderCancel.status).toBe(403);

    const validCancel = await request(app)
      .delete(`/api/v1/booking/cancel/${listing._id}`)
      .set("Cookie", winningGuestCookies);
    expect(validCancel.status).toBe(200);

    const updatedListing = await Listing.findById(listing._id);
    const updatedBooking = await Booking.findById(winningRes.body.booking._id);
    expect(updatedListing.isBooked).toBe(false);
    expect(updatedBooking.status).toBe("cancelled");
  });
});
