import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import sharp from "sharp";

const uploadMock = vi.fn();
const destroyMock = vi.fn();

vi.mock("cloudinary", () => ({
  v2: {
    config: vi.fn(),
    uploader: {
      upload: (...args) => uploadMock(...args),
      destroy: (...args) => destroyMock(...args),
    },
  },
}));

import createApp from "../app.js";
import Booking from "../model/booking.model.js";
import Listing from "../model/listing.model.js";
import { resetEnvCache } from "../config/env.js";
import {
  clearDatabaseCollections,
  setupTestDatabase,
  teardownTestDatabase,
} from "./helpers/replSet.js";

const buildMp4Buffer = (durationSeconds, timescale = 1000) => {
  const ftyp = Buffer.alloc(20);
  ftyp.writeUInt32BE(20, 0);
  ftyp.write("ftyp", 4, "ascii");
  ftyp.write("isom", 8, "ascii");
  ftyp.writeUInt32BE(512, 12);
  ftyp.write("isom", 16, "ascii");

  const mvhd = Buffer.alloc(108);
  mvhd.writeUInt32BE(108, 0);
  mvhd.write("mvhd", 4, "ascii");
  mvhd.writeUInt32BE(timescale, 20);
  mvhd.writeUInt32BE(Math.round(durationSeconds * timescale), 24);

  const moov = Buffer.alloc(8 + mvhd.length);
  moov.writeUInt32BE(8 + mvhd.length, 0);
  moov.write("moov", 4, "ascii");
  mvhd.copy(moov, 8);

  return Buffer.concat([ftyp, moov]);
};

describe("Milestone 5: Customer Feedback with Images & Short Video", () => {
  let app;
  let jpegBuf;
  let validMp4Buf;
  let longMp4Buf;

  beforeAll(async () => {
    await setupTestDatabase();
    process.env.CLOUD_NAME = "demo-cloud";
    process.env.API_KEY = "demo-key";
    process.env.API_SECRET = "demo-secret";
    resetEnvCache();
    app = createApp();

    jpegBuf = await sharp({
      create: { width: 400, height: 300, channels: 3, background: { r: 80, g: 160, b: 190 } },
    })
      .jpeg()
      .toBuffer();

    validMp4Buf = buildMp4Buffer(12);
    longMp4Buf = buildMp4Buffer(40);
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await clearDatabaseCollections();
    vi.clearAllMocks();
    destroyMock.mockResolvedValue({ result: "ok" });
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

  const setupConfirmedStay = async () => {
    const host = await signupAndGetCookie("rev-host@example.com", "Host");
    const guest = await signupAndGetCookie("rev-guest@example.com", "Guest");
    const stranger = await signupAndGetCookie("rev-stranger@example.com", "Stranger");

    const listing = await Listing.create({
      title: "Lakefront House",
      description: "Quiet lakefront stay with 360 tour and video",
      host: host.user._id,
      image1: "https://example.com/prop-1.jpg",
      image2: "https://example.com/prop-2.jpg",
      image3: "https://example.com/prop-3.jpg",
      imagePublicIds: {
        image1: "bookmystay/listings/prop1",
        image2: "bookmystay/listings/prop2",
        image3: "bookmystay/listings/prop3",
      },
      virtualTours: [
        {
          roomName: "Lake Terrace",
          imageUrl: "https://example.com/tour-1.jpg",
          publicId: "bookmystay/tours/prop_tour1",
          order: 0,
        },
      ],
      propertyVideo: {
        url: "https://example.com/prop-video.mp4",
        publicId: "bookmystay/videos/prop_vid1",
        duration: 18,
      },
      rent: 3500,
      rentPerNight: 3500,
      pricingModel: "nightly",
      category: "villa",
      city: "Udaipur",
      landMark: "Pichola",
    });

    const booking = await Booking.create({
      listing: listing._id,
      host: host.user._id,
      guest: guest.user._id,
      checkIn: new Date("2026-07-01T00:00:00.000Z"),
      checkOut: new Date("2026-07-04T00:00:00.000Z"),
      guestsCount: 2,
      pricingModel: "nightly",
      unitRate: 3500,
      unitsCount: 3,
      baseAmount: 10500,
      totalAmount: 11970,
      totalRent: 11970,
      status: "confirmed",
    });

    return { host, guest, stranger, listing, booking };
  };

  it("allows verified guest to submit photos and <= 30s video, edit, and delete without affecting property assets", async () => {
    const { guest, stranger, listing } = await setupConfirmedStay();

    let seq = 0;
    uploadMock.mockImplementation(async (_path, opts) => {
      seq += 1;
      const isVid = opts.resource_type === "video";
      return {
        secure_url: isVid
          ? `https://res.cloudinary.com/demo/video/upload/v1/bookmystay/reviews/vid_${seq}.mp4`
          : `https://res.cloudinary.com/demo/image/upload/v1/bookmystay/reviews/img_${seq}.jpg`,
        public_id: `${opts.folder}/asset_${seq}`,
        duration: isVid ? 12 : undefined,
        format: isVid ? "mp4" : "jpg",
        width: 400,
        height: 300,
      };
    });

    const strangerRes = await request(app)
      .post(`/api/v1/listings/${listing._id}/reviews`)
      .set("Cookie", stranger.cookies)
      .field("rating", "5")
      .field("comment", "Never stayed here")
      .attach("images", jpegBuf, { filename: "p1.jpg", contentType: "image/jpeg" });
    expect(strangerRes.status).toBe(403);
    expect(strangerRes.body.code).toBe("REVIEW_NOT_ELIGIBLE");

    const createRes = await request(app)
      .post(`/api/v1/listings/${listing._id}/reviews`)
      .set("Cookie", guest.cookies)
      .field("rating", "5")
      .field("comment", "Clean rooms, calm lakefront terrace!")
      .attach("images", jpegBuf, { filename: "room1.jpg", contentType: "image/jpeg" })
      .attach("images", jpegBuf, { filename: "room2.jpg", contentType: "image/jpeg" })
      .attach("video", validMp4Buf, { filename: "walk.mp4", contentType: "video/mp4" });

    expect(createRes.status).toBe(201);
    const created = createRes.body.review;
    expect(created.media).toHaveLength(3);
    expect(created.media.filter((m) => m.type === "image")).toHaveLength(2);
    expect(created.media.filter((m) => m.type === "video")).toHaveLength(1);
    expect(createRes.body.ratingSummary.ratingsAverage).toBe(5);
    expect(createRes.body.ratingSummary.ratingsCount).toBe(1);

    const firstImg = created.media[0];
    const secondImg = created.media[1];
    const revVid = created.media[2];

    const forbidEdit = await request(app)
      .patch(`/api/v1/listings/${listing._id}/reviews/${created._id}`)
      .set("Cookie", stranger.cookies)
      .field("rating", "1")
      .field("comment", "Malicious edit");
    expect(forbidEdit.status).toBe(403);

    const editRes = await request(app)
      .patch(`/api/v1/listings/${listing._id}/reviews/${created._id}`)
      .set("Cookie", guest.cookies)
      .field("rating", "4")
      .field("comment", "Updated honest review after checkout")
      .field("retainMediaIds", JSON.stringify([secondImg._id, revVid._id]));

    expect(editRes.status).toBe(200);
    expect(editRes.body.review.rating).toBe(4);
    expect(editRes.body.review.comment).toBe("Updated honest review after checkout");
    expect(editRes.body.review.media).toHaveLength(2);
    expect(destroyMock).toHaveBeenCalledWith(firstImg.publicId, { resource_type: "image" });
    expect(destroyMock).not.toHaveBeenCalledWith("bookmystay/listings/prop1", expect.anything());

    const deleteRes = await request(app)
      .delete(`/api/v1/listings/${listing._id}/reviews/${created._id}`)
      .set("Cookie", guest.cookies);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.ratingSummary.ratingsCount).toBe(0);
    expect(destroyMock).toHaveBeenCalledWith(secondImg.publicId, { resource_type: "image" });
    expect(destroyMock).toHaveBeenCalledWith(revVid.publicId, { resource_type: "video" });

    const listingAfter = await Listing.findById(listing._id);
    expect(listingAfter.imagePublicIds.image1).toBe("bookmystay/listings/prop1");
    expect(listingAfter.virtualTours).toHaveLength(1);
    expect(listingAfter.propertyVideo.publicId).toBe("bookmystay/videos/prop_vid1");
  });

  it("rejects review videos exceeding 30s and rejects empty content", async () => {
    const { guest, listing } = await setupConfirmedStay();

    const overLimitRes = await request(app)
      .post(`/api/v1/listings/${listing._id}/reviews`)
      .set("Cookie", guest.cookies)
      .field("rating", "5")
      .field("comment", "Review with long video")
      .attach("video", longMp4Buf, { filename: "too-long.mp4", contentType: "video/mp4" });

    expect(overLimitRes.status).toBe(400);
    expect(overLimitRes.body.code).toBe("VIDEO_DURATION_EXCEEDED");

    const emptyRes = await request(app)
      .post(`/api/v1/listings/${listing._id}/reviews`)
      .set("Cookie", guest.cookies)
      .send({ rating: 5, comment: "ok" });

    expect(emptyRes.status).toBe(400);
    expect(emptyRes.body.code).toBe("REVIEW_CONTENT_REQUIRED");
  });
});
