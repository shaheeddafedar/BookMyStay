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

describe("Milestone 3: 360° Virtual Tours & Showcase Video", () => {
  let app;
  let panoJpegBuffer;
  let validMp4Buffer;
  let longMp4Buffer;

  beforeAll(async () => {
    await setupTestDatabase();
    process.env.CLOUD_NAME = "demo-cloud";
    process.env.API_KEY = "demo-key";
    process.env.API_SECRET = "demo-secret";
    resetEnvCache();
    app = createApp();

    panoJpegBuffer = await sharp({
      create: {
        width: 800,
        height: 400,
        channels: 3,
        background: { r: 60, g: 130, b: 200 },
      },
    })
      .jpeg()
      .toBuffer();

    validMp4Buffer = buildMp4Buffer(15);
    longMp4Buffer = buildMp4Buffer(45);
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await clearDatabaseCollections();
    vi.clearAllMocks();
    destroyMock.mockResolvedValue({ result: "ok" });
  });

  const signupAndGetCookie = async (email, name = "Host") => {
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

  const createSampleListing = async (hostId) =>
    Listing.create({
      title: "Hilltop Villa",
      description: "Panoramic hilltop property with three photos",
      host: hostId,
      image1: "https://example.com/std-1.jpg",
      image2: "https://example.com/std-2.jpg",
      image3: "https://example.com/std-3.jpg",
      image1PublicId: "bookmystay/listings/std1",
      image2PublicId: "bookmystay/listings/std2",
      image3PublicId: "bookmystay/listings/std3",
      rent: 4500,
      rentPerNight: 4500,
      rentPerMonth: 90000,
      pricingModel: "nightly",
      category: "villa",
      city: "Lonavala",
      landMark: "Tiger Point",
    });

  it("enforces auth and host ownership on 360 tour and video mutations", async () => {
    const hostA = await signupAndGetCookie("tour-hosta@example.com", "Host A");
    const hostB = await signupAndGetCookie("tour-hostb@example.com", "Host B");
    const listing = await createSampleListing(hostA.user._id);

    const unauthRes = await request(app)
      .post(`/api/v1/listings/${listing._id}/tours`)
      .attach("panoramas", panoJpegBuffer, { filename: "living.jpg", contentType: "image/jpeg" });
    expect(unauthRes.status).toBe(401);

    const nonOwnerTourRes = await request(app)
      .post(`/api/v1/listings/${listing._id}/tours`)
      .set("Cookie", hostB.cookies)
      .attach("panoramas", panoJpegBuffer, { filename: "living.jpg", contentType: "image/jpeg" });
    expect(nonOwnerTourRes.status).toBe(403);

    const nonOwnerVideoRes = await request(app)
      .post(`/api/v1/listings/${listing._id}/video`)
      .set("Cookie", hostB.cookies)
      .attach("video", validMp4Buffer, { filename: "tour.mp4", contentType: "video/mp4" });
    expect(nonOwnerVideoRes.status).toBe(403);
  });

  it("uploads, updates, replaces, reorders, and deletes 360 panorama scenes without affecting standard photos", async () => {
    const host = await signupAndGetCookie("tour-owner@example.com");
    const listing = await createSampleListing(host.user._id);

    let seq = 0;
    uploadMock.mockImplementation(async (_filepath, opts) => {
      seq += 1;
      return {
        secure_url: `https://res.cloudinary.com/demo/image/upload/v1/pano_${seq}.jpg`,
        public_id: `${opts.folder}/pano_${seq}`,
        width: 800,
        height: 400,
      };
    });

    const addRes = await request(app)
      .post(`/api/v1/listings/${listing._id}/tours`)
      .set("Cookie", host.cookies)
      .field("roomNames", JSON.stringify(["Living Room", "Master Bedroom"]))
      .field("descriptions", JSON.stringify(["Sea view lounge", "King bed suite"]))
      .attach("panoramas", panoJpegBuffer, { filename: "living.jpg", contentType: "image/jpeg" })
      .attach("panoramas", panoJpegBuffer, { filename: "bed.jpg", contentType: "image/jpeg" });

    expect(addRes.status).toBe(201);
    expect(addRes.body.virtualTours).toHaveLength(2);
    expect(addRes.body.virtualTours[0].roomName).toBe("Living Room");
    expect(addRes.body.virtualTours[0].description).toBe("Sea view lounge");
    expect(addRes.body.virtualTours[1].roomName).toBe("Master Bedroom");

    const publicGet = await request(app).get(`/api/v1/listings/${listing._id}/tours`);
    expect(publicGet.status).toBe(200);
    expect(publicGet.body.virtualTours).toHaveLength(2);
    expect(publicGet.body.propertyVideo).toBeNull();

    const firstId = addRes.body.virtualTours[0]._id;
    const secondId = addRes.body.virtualTours[1]._id;
    const firstOldPublicId = addRes.body.virtualTours[0].publicId;

    const patchRes = await request(app)
      .patch(`/api/v1/listings/${listing._id}/tours/${firstId}`)
      .set("Cookie", host.cookies)
      .field("roomName", "Panoramic Lounge")
      .field("description", "Updated sunset view")
      .attach("panorama", panoJpegBuffer, { filename: "living-new.jpg", contentType: "image/jpeg" });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.virtualTours[0].roomName).toBe("Panoramic Lounge");
    expect(patchRes.body.virtualTours[0].description).toBe("Updated sunset view");
    expect(destroyMock).toHaveBeenCalledWith(firstOldPublicId, { resource_type: "image" });

    const reorderRes = await request(app)
      .patch(`/api/v1/listings/${listing._id}/tours/reorder`)
      .set("Cookie", host.cookies)
      .send({ sceneIds: [secondId, firstId] });

    expect(reorderRes.status).toBe(200);
    expect(reorderRes.body.virtualTours[0]._id).toBe(secondId);
    expect(reorderRes.body.virtualTours[0].order).toBe(0);
    expect(reorderRes.body.virtualTours[1]._id).toBe(firstId);
    expect(reorderRes.body.virtualTours[1].order).toBe(1);

    const deleteRes = await request(app)
      .delete(`/api/v1/listings/${listing._id}/tours/${secondId}`)
      .set("Cookie", host.cookies);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.virtualTours).toHaveLength(1);

    const refreshed = await Listing.findById(listing._id);
    expect(refreshed.image1).toBe("https://example.com/std-1.jpg");
    expect(refreshed.image2).toBe("https://example.com/std-2.jpg");
    expect(refreshed.image3).toBe("https://example.com/std-3.jpg");
    expect(refreshed.virtualTours).toHaveLength(1);
  });

  it("uploads, replaces, and deletes showcase video <= 30s and rejects > 30s or spoofed files", async () => {
    const host = await signupAndGetCookie("video-owner@example.com");
    const listing = await createSampleListing(host.user._id);

    const spoofRes = await request(app)
      .post(`/api/v1/listings/${listing._id}/video`)
      .set("Cookie", host.cookies)
      .attach("video", Buffer.from("not-a-real-mp4-binary"), {
        filename: "fake.mp4",
        contentType: "video/mp4",
      });
    expect(spoofRes.status).toBe(400);
    expect(spoofRes.body.code).toBe("INVALID_FILE_SIGNATURE");

    const overLimitPreRes = await request(app)
      .post(`/api/v1/listings/${listing._id}/video`)
      .set("Cookie", host.cookies)
      .attach("video", longMp4Buffer, {
        filename: "too-long.mp4",
        contentType: "video/mp4",
      });
    expect(overLimitPreRes.status).toBe(400);
    expect(overLimitPreRes.body.code).toBe("VIDEO_DURATION_EXCEEDED");
    expect(uploadMock).not.toHaveBeenCalled();

    uploadMock.mockResolvedValueOnce({
      secure_url: "https://res.cloudinary.com/demo/video/upload/v1/bookmystay/videos/too_long.mp4",
      public_id: "bookmystay/videos/too_long",
      duration: 36.2,
      format: "mp4",
      width: 1280,
      height: 720,
    });
    const overLimitServerRes = await request(app)
      .post(`/api/v1/listings/${listing._id}/video`)
      .set("Cookie", host.cookies)
      .attach("video", validMp4Buffer, {
        filename: "server-long.mp4",
        contentType: "video/mp4",
      });
    expect(overLimitServerRes.status).toBe(400);
    expect(overLimitServerRes.body.code).toBe("VIDEO_DURATION_EXCEEDED");
    expect(destroyMock).toHaveBeenCalledWith("bookmystay/videos/too_long", {
      resource_type: "video",
    });

    uploadMock.mockResolvedValueOnce({
      secure_url: "https://res.cloudinary.com/demo/video/upload/v1/bookmystay/videos/clip1.mp4",
      public_id: "bookmystay/videos/clip1",
      duration: 15,
      format: "mp4",
      width: 1280,
      height: 720,
    });
    const uploadRes = await request(app)
      .post(`/api/v1/listings/${listing._id}/video`)
      .set("Cookie", host.cookies)
      .attach("video", validMp4Buffer, {
        filename: "showcase.mp4",
        contentType: "video/mp4",
      });
    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.propertyVideo.url).toContain("clip1.mp4");
    expect(uploadRes.body.propertyVideo.posterUrl).toContain("so_0,f_jpg,q_auto");
    expect(uploadRes.body.propertyVideo.duration).toBe(15);

    uploadMock.mockResolvedValueOnce({
      secure_url: "https://res.cloudinary.com/demo/video/upload/v1/bookmystay/videos/clip2.mp4",
      public_id: "bookmystay/videos/clip2",
      duration: 22,
      format: "mp4",
      width: 1280,
      height: 720,
    });
    const replaceRes = await request(app)
      .put(`/api/v1/listings/${listing._id}/video`)
      .set("Cookie", host.cookies)
      .attach("video", validMp4Buffer, {
        filename: "showcase-v2.mp4",
        contentType: "video/mp4",
      });
    expect(replaceRes.status).toBe(200);
    expect(replaceRes.body.propertyVideo.publicId).toBe("bookmystay/videos/clip2");
    expect(destroyMock).toHaveBeenCalledWith("bookmystay/videos/clip1", {
      resource_type: "video",
    });

    const delRes = await request(app)
      .delete(`/api/v1/listings/${listing._id}/video`)
      .set("Cookie", host.cookies);
    expect(delRes.status).toBe(200);
    expect(delRes.body.propertyVideo).toBeNull();
    expect(destroyMock).toHaveBeenCalledWith("bookmystay/videos/clip2", {
      resource_type: "video",
    });
  });

  it("still enforces 3 mandatory standard photos when adding or updating a listing", async () => {
    const host = await signupAndGetCookie("photos-guard@example.com");

    const res = await request(app)
      .post("/api/v1/listings/add")
      .set("Cookie", host.cookies)
      .field("title", "Missing Photos")
      .field("description", "Attempt with only two photos")
      .field("rentPerNight", "2000")
      .field("pricingModel", "nightly")
      .field("category", "villa")
      .field("city", "Pune")
      .field("landMark", "KP")
      .attach("image1", panoJpegBuffer, { filename: "1.jpg", contentType: "image/jpeg" })
      .attach("image2", panoJpegBuffer, { filename: "2.jpg", contentType: "image/jpeg" });

    expect(res.status).toBe(400);
  });
});
