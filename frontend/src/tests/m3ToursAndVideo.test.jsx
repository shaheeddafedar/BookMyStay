import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PanoramaViewer from "../components/tour360/PanoramaViewer";
import PropertyVideoSection from "../components/tour360/PropertyVideoSection";
import TourManager from "../components/tour360/TourManager";
import VideoManager from "../components/tour360/VideoManager";
import PropertyDetails from "../pages/PropertyDetails";
import {
  bookingDataContext,
  ListingDataContext,
  userDataContext,
} from "../context/contexts";
import axiosClient from "../api/axiosClient";
import toast from "react-hot-toast";

const viewerDestroySpy = vi.fn();
const viewerConstructorSpy = vi.fn();

vi.mock("@photo-sphere-viewer/core", () => ({
  Viewer: class MockViewer {
    constructor(opts) {
      viewerConstructorSpy(opts);
    }
    destroy() {
      viewerDestroySpy();
    }
  },
}));

vi.mock("@photo-sphere-viewer/core/index.css", () => ({}));

vi.mock("react-hot-toast", () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("../api/axiosClient", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
  API_BASE_URL: "http://localhost:3000/api/v1",
  getApiErrorMessage: (err, fallback) => err?.response?.data?.message || fallback,
}));

describe("Milestone 3: 360° Virtual Tours & Showcase Video Components", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("PanoramaViewer shows graceful fallback when scenes are empty and switches rooms when scenes exist", () => {
    const { rerender, unmount } = render(<PanoramaViewer scenes={[]} />);
    expect(screen.getByText(/360° virtual tour not available for this property\./i)).toBeInTheDocument();

    rerender(
      <PanoramaViewer
        scenes={[
          { _id: "t1", roomName: "Living Lounge", description: "Bright ocean view", imageUrl: "https://example.com/p1.jpg", order: 0 },
          { _id: "t2", roomName: "Master Suite", description: "King bed room", imageUrl: "https://example.com/p2.jpg", order: 1 },
        ]}
      />,
    );

    expect(viewerConstructorSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        panorama: "https://example.com/p1.jpg",
        caption: "Living Lounge",
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: /Master Suite/i }));
    expect(viewerConstructorSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        panorama: "https://example.com/p2.jpg",
        caption: "Master Suite",
      }),
    );

    unmount();
    expect(viewerDestroySpy).toHaveBeenCalled();
  });

  it("PropertyVideoSection renders fallback when missing and loads video element on demand", () => {
    const { rerender } = render(<PropertyVideoSection video={null} />);
    expect(screen.getByText(/No showcase video available for this property\./i)).toBeInTheDocument();

    rerender(
      <PropertyVideoSection
        video={{
          url: "https://example.com/showcase.mp4",
          posterUrl: "https://example.com/poster.jpg",
          duration: 18,
        }}
      />,
    );

    expect(document.querySelector("video")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Play Showcase Video/i }));
    const videoEl = document.querySelector("video");
    expect(videoEl).not.toBeNull();
    expect(videoEl.getAttribute("src")).toBe("https://example.com/showcase.mp4");
  });

  it("TourManager deletes a scene and notifies parent callback", async () => {
    const onUpdated = vi.fn();
    axiosClient.delete.mockResolvedValue({ data: { virtualTours: [] } });

    render(
      <TourManager
        listingId="lst1"
        scenes={[
          {
            _id: "scene1",
            roomName: "Studio Hall",
            description: "Spacious studio",
            imageUrl: "https://example.com/pano.jpg",
            order: 0,
          },
        ]}
        onUpdated={onUpdated}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Delete/i }));
    await waitFor(() => {
      expect(axiosClient.delete).toHaveBeenCalledWith("/listings/lst1/tours/scene1");
      expect(onUpdated).toHaveBeenCalledWith([]);
    });
  });

  it("VideoManager rejects client-side videos longer than 30 seconds", async () => {
    const createObjectUrlSpy = vi.fn(() => "blob:mock-video");
    const revokeObjectUrlSpy = vi.fn();
    vi.stubGlobal("URL", {
      createObjectURL: createObjectUrlSpy,
      revokeObjectURL: revokeObjectUrlSpy,
    });

    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag) => {
      const el = originalCreateElement(tag);
      if (tag === "video") {
        Object.defineProperty(el, "duration", { value: 42, configurable: true });
        Object.defineProperty(el, "src", {
          set() {
            setTimeout(() => el.onloadedmetadata && el.onloadedmetadata(), 0);
          },
        });
      }
      return el;
    });

    const { container } = render(<VideoManager listingId="lst1" video={null} onUpdated={vi.fn()} />);
    const input = container.querySelector('input[type="file"]');
    const file = new File([new Uint8Array([0, 1, 2])], "long.mp4", { type: "video/mp4" });
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/Maximum allowed duration is 30 seconds/i));
    });

    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("PropertyDetails keeps standard 3 photos independent from 360 tour and showcase video", async () => {
    const listing = {
      _id: "lst-detail",
      title: "Coastal Retreat",
      description: "Beautiful seaside stay with 3 standard photos.",
      image1: "https://example.com/1.jpg",
      image2: "https://example.com/2.jpg",
      image3: "https://example.com/3.jpg",
      pricingModel: "nightly",
      rent: 3000,
      rentPerNight: 3000,
      rentPerMonth: 65000,
      city: "Goa",
      landMark: "Baga",
      maxGuests: 4,
      bedrooms: 2,
      bathrooms: 2,
      amenities: ["wifi", "pool"],
      host: { _id: "host1", name: "Host One" },
      virtualTours: [],
      propertyVideo: null,
      ratingsAverage: 4.8,
      ratingsCount: 3,
    };

    axiosClient.get.mockImplementation(async () => ({
      data: { listing, unavailableDates: [], reviews: [] },
    }));

    render(
      <MemoryRouter initialEntries={["/properties/lst-detail"]}>
        <userDataContext.Provider value={{ UserData: null, favoriteIds: new Set(), toggleFavorite: vi.fn() }}>
          <ListingDataContext.Provider
            value={{
              cardDetails: null,
              setCardDetails: vi.fn(),
              viewCardDetails: vi.fn(),
              getListing: vi.fn(),
              filters: { search: "", category: "all" },
              updateFilters: vi.fn(),
            }}
          >
            <bookingDataContext.Provider
              value={{
                activeBooking: null,
                bookingLoading: false,
                createBookingHold: vi.fn(),
              }}
            >
              <Routes>
                <Route path="/properties/:id" element={<PropertyDetails />} />
              </Routes>
            </bookingDataContext.Provider>
          </ListingDataContext.Provider>
        </userDataContext.Provider>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Coastal Retreat")).toBeInTheDocument();
    expect(document.querySelector('img[src="https://example.com/1.jpg"]')).not.toBeNull();
    expect(document.querySelector('img[src="https://example.com/2.jpg"]')).not.toBeNull();
    expect(document.querySelector('img[src="https://example.com/3.jpg"]')).not.toBeNull();
    expect(await screen.findByText(/360° virtual tour not available for this property\./i)).toBeInTheDocument();
    expect(screen.getByText(/No showcase video available for this property\./i)).toBeInTheDocument();
  });
});
