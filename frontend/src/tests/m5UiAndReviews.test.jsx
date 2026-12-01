import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ReviewSection from "../components/property/ReviewSection";
import Home from "../pages/Home";
import { ListingDataContext, userDataContext } from "../context/contexts";
import axiosClient from "../api/axiosClient";
import toast from "react-hot-toast";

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
    delete: vi.fn(),
  },
  API_BASE_URL: "http://localhost:3000/api/v1",
  getApiErrorMessage: (err, fallback) => err?.response?.data?.message || fallback,
}));

describe("Milestone 5: Reviews with Media & UI Polish", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders guest review photos, loads guest video on demand, and submits edit/delete", async () => {
    const onReviewChanged = vi.fn();
    axiosClient.patch.mockResolvedValue({ data: { success: true } });
    axiosClient.delete.mockResolvedValue({ data: { success: true } });

    render(
      <userDataContext.Provider value={{ UserData: { _id: "u1", name: "Riya" } }}>
        <ReviewSection
          listingId="lst1"
          ratingsAverage={4.8}
          ratingsCount={1}
          onReviewChanged={onReviewChanged}
          reviews={[
            {
              _id: "rev1",
              guest: { _id: "u1", name: "Riya" },
              rating: 5,
              comment: "Lovely stay with great sunrise views.",
              createdAt: "2026-07-05T00:00:00.000Z",
              media: [
                { _id: "m1", type: "image", url: "https://example.com/r1.jpg" },
                {
                  _id: "m2",
                  type: "video",
                  url: "https://example.com/r-vid.mp4",
                  posterUrl: "https://example.com/r-poster.jpg",
                  duration: 14,
                },
              ],
            },
          ]}
        />
      </userDataContext.Provider>,
    );

    expect(document.querySelector('img[src="https://example.com/r1.jpg"]')).not.toBeNull();
    expect(document.querySelector("video")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Play Guest Video/i }));
    const videoEl = document.querySelector("video");
    expect(videoEl).not.toBeNull();
    expect(videoEl.getAttribute("src")).toBe("https://example.com/r-vid.mp4");

    fireEvent.click(screen.getByRole("button", { name: "Edit review" }));
    fireEvent.click(screen.getByRole("button", { name: "Save Review" }));

    await waitFor(() => {
      expect(axiosClient.patch).toHaveBeenCalledWith(
        "/listings/lst1/reviews/rev1",
        expect.any(FormData),
      );
      expect(onReviewChanged).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole("button", { name: "Delete review" }));
    await waitFor(() => {
      expect(axiosClient.delete).toHaveBeenCalledWith("/listings/lst1/reviews/rev1");
    });
  });

  it("rejects client-side review videos exceeding 30s", async () => {
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn(() => "blob:rev-vid"),
      revokeObjectURL: vi.fn(),
    });

    const originalCreate = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag) => {
      const el = originalCreate(tag);
      if (tag === "video") {
        Object.defineProperty(el, "duration", { value: 45, configurable: true });
        Object.defineProperty(el, "src", {
          set() {
            setTimeout(() => el.onloadedmetadata && el.onloadedmetadata(), 0);
          },
        });
      }
      return el;
    });

    const { container } = render(
      <userDataContext.Provider value={{ UserData: { _id: "u1", name: "Riya" } }}>
        <ReviewSection listingId="lst1" reviews={[]} ratingsAverage={0} ratingsCount={0} />
      </userDataContext.Provider>,
    );

    const vidInput = container.querySelector('input[accept="video/mp4,video/webm,video/quicktime"]');
    const file = new File([new Uint8Array([1, 2])], "long.mp4", { type: "video/mp4" });
    fireEvent.change(vidInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/Maximum allowed is 30 seconds/i));
    });

    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("Home renders hero CTA, pricing model toggles, and media badges on property cards", () => {
    const updateFilters = vi.fn();

    render(
      <MemoryRouter initialEntries={["/"]}>
        <userDataContext.Provider
          value={{ UserData: null, favoriteIds: new Set(), toggleFavorite: vi.fn() }}
        >
          <ListingDataContext.Provider
            value={{
              newlistingdata: [
                {
                  _id: "lst-home-1",
                  title: "Mountain Escape",
                  city: "Manali",
                  landMark: "Old Manali",
                  category: "cabin",
                  pricingModel: "nightly",
                  rentPerNight: 4200,
                  image1: "https://example.com/1.jpg",
                  image2: "https://example.com/2.jpg",
                  image3: "https://example.com/3.jpg",
                  virtualTours: [{ roomName: "Deck", imageUrl: "https://example.com/p.jpg" }],
                  propertyVideo: { url: "https://example.com/v.mp4" },
                  ratingsAverage: 4.9,
                  ratingsCount: 5,
                },
              ],
              pagination: { page: 1, totalPages: 1, total: 1 },
              filters: { search: "", city: "", pricingModel: "", category: "all", amenities: [], sort: "newest" },
              loadingListings: false,
              listingsError: "",
              updateFilters,
              clearFilters: vi.fn(),
              getListing: vi.fn(),
            }}
          >
            <Routes>
              <Route path="/" element={<Home />} />
            </Routes>
          </ListingDataContext.Provider>
        </userDataContext.Provider>
      </MemoryRouter>,
    );

    expect(screen.getByText(/Discover Stays You Can Preview Inside & Out/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Ask AI Stay Assistant/i })).toBeInTheDocument();
    expect(screen.getByText("Mountain Escape")).toBeInTheDocument();
    expect(screen.getByText(/^360°$/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Monthly$/i }));
    expect(updateFilters).toHaveBeenCalledWith({ pricingModel: "monthly" });
  });
});
