import { useContext, useEffect, useRef } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ListingContext from "../context/ListingContext";
import Listingpage3 from "../pages/Listingpage3";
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

function SeedListingDraft({ children }) {
  const ctx = useContext(ListingDataContext);
  const seededRef = useRef(false);
  useEffect(() => {
    if (seededRef.current) return;
    seededRef.current = true;
    ctx.setTitle("Oceanfront Penthouse");
    ctx.setDescription("Three bedrooms overlooking the bay");
    ctx.setCity("Goa");
    ctx.setLandMark("Anjuna Beach");
    ctx.setCategory("villa");
    ctx.setPricingModel("nightly");
    ctx.setRentPerNight("6500");
    ctx.setbackendImage1(new File(["img1"], "1.jpg", { type: "image/jpeg" }));
    ctx.setbackendImage2(new File(["img2"], "2.jpg", { type: "image/jpeg" }));
    ctx.setbackendImage3(new File(["img3"], "3.jpg", { type: "image/jpeg" }));
    ctx.setfrontendImage1("blob:std-1");
    ctx.setfrontendImage2("blob:std-2");
    ctx.setfrontendImage3("blob:std-3");
  }, [ctx]);
  return children;
}

const renderStep3WithContext = () =>
  render(
    <MemoryRouter initialEntries={["/listingpage3"]}>
      <userDataContext.Provider
        value={{
          UserData: { _id: "host1", name: "Host One" },
          setUserData: vi.fn(),
          getCurrentUser: vi.fn().mockResolvedValue({}),
        }}
      >
        <ListingContext>
          <SeedListingDraft>
            <Routes>
              <Route path="/listingpage3" element={<Listingpage3 />} />
              <Route path="/properties/:id" element={<div>Published Property View</div>} />
            </Routes>
          </SeedListingDraft>
        </ListingContext>
      </userDataContext.Provider>
    </MemoryRouter>,
  );

describe("Create Listing Workflow with Optional 360° Virtual Tours", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axiosClient.get.mockResolvedValue({
      data: { items: [], pagination: { page: 1, limit: 12, total: 0, totalPages: 1 } },
    });
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn((file) => `blob:${file?.name || "preview"}`),
      revokeObjectURL: vi.fn(),
    });
  });

  it("publishes a listing cleanly without 360° images", async () => {
    axiosClient.post.mockResolvedValueOnce({ data: { _id: "lst-no-tour" } });

    renderStep3WithContext();

    const publishBtn = await screen.findByRole("button", { name: /^Publish Listing$/i });
    fireEvent.click(publishBtn);

    await waitFor(() => {
      expect(axiosClient.post).toHaveBeenCalledTimes(1);
      expect(axiosClient.post).toHaveBeenCalledWith("/listings", expect.any(FormData));
    });

    expect(await screen.findByText("Published Property View")).toBeInTheDocument();
  });

  it("validates 360° panoramas, creates listing first, and uploads queued panoramas to /listings/:id/tours", async () => {
    axiosClient.post
      .mockResolvedValueOnce({ data: { _id: "lst-with-tour" } })
      .mockResolvedValueOnce({
        data: {
          virtualTours: [
            { _id: "t1", roomName: "Living Room", description: "Sea deck" },
            { _id: "t2", roomName: "Master Suite", description: "King bed" },
          ],
        },
      });

    renderStep3WithContext();

    const fileInput = await screen.findByLabelText(/Select 360° Panoramas/i);
    const badFile = new File(["pdf"], "doc.pdf", { type: "application/pdf" });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/must be JPG\/PNG\/WEBP under 15MB/i));

    fireEvent.change(screen.getByPlaceholderText(/Room names/i), {
      target: { value: "Living Room, Master Suite" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Room descriptions/i), {
      target: { value: "Sea deck, King bed" },
    });

    const p1 = new File(["p1"], "living.jpg", { type: "image/jpeg" });
    const p2 = new File(["p2"], "suite.png", { type: "image/png" });
    fireEvent.change(fileInput, { target: { files: [p1, p2] } });

    expect(await screen.findByText("Optional (2/6 queued)")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Living Room")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Master Suite")).toBeInTheDocument();
    expect(document.querySelector('img[src="blob:living.jpg"]')).not.toBeNull();

    const publishBtn = screen.getByRole("button", { name: /Publish Listing & 2 360° Scene\(s\)/i });
    fireEvent.click(publishBtn);

    await waitFor(() => {
      expect(axiosClient.post).toHaveBeenCalledTimes(2);
    });

    expect(axiosClient.post.mock.calls[0][0]).toBe("/listings");
    expect(axiosClient.post.mock.calls[1][0]).toBe("/listings/lst-with-tour/tours");

    const tourForm = axiosClient.post.mock.calls[1][1];
    expect(tourForm.getAll("panoramas")).toHaveLength(2);
    expect(JSON.parse(tourForm.get("roomNames"))).toEqual(["Living Room", "Master Suite"]);
    expect(JSON.parse(tourForm.get("descriptions"))).toEqual(["Sea deck", "King bed"]);

    expect(await screen.findByText("Published Property View")).toBeInTheDocument();
  });

  it("handles partial failure gracefully and retries 360° upload without creating duplicate listings", async () => {
    axiosClient.post
      .mockResolvedValueOnce({ data: { _id: "lst-partial-1" } })
      .mockRejectedValueOnce({ response: { data: { message: "Cloudinary timeout" } } })
      .mockResolvedValueOnce({ data: { virtualTours: [{ _id: "t1", roomName: "Lounge" }] } });

    renderStep3WithContext();

    const fileInput = await screen.findByLabelText(/Select 360° Panoramas/i);
    const p1 = new File(["p1"], "lounge.jpg", { type: "image/jpeg" });
    fireEvent.change(fileInput, { target: { files: [p1] } });

    fireEvent.click(screen.getByRole("button", { name: /Publish Listing & 1 360° Scene\(s\)/i }));

    expect(
      await screen.findByText(/Property published successfully, but 360° panorama upload failed/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Cloudinary timeout")).toBeInTheDocument();
    expect(screen.queryByText("Published Property View")).not.toBeInTheDocument();

    const retryBtn = screen.getByRole("button", { name: /Retry 360° Upload/i });
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(axiosClient.post).toHaveBeenCalledTimes(3);
    });

    const listingPostCalls = axiosClient.post.mock.calls.filter((c) => c[0] === "/listings");
    const tourPostCalls = axiosClient.post.mock.calls.filter(
      (c) => c[0] === "/listings/lst-partial-1/tours",
    );
    expect(listingPostCalls).toHaveLength(1);
    expect(tourPostCalls).toHaveLength(2);

    expect(await screen.findByText("Published Property View")).toBeInTheDocument();
  });

  it("allows skipping 360° upload after partial failure to view the published property", async () => {
    axiosClient.post
      .mockResolvedValueOnce({ data: { _id: "lst-skip-1" } })
      .mockRejectedValueOnce({ response: { data: { message: "Network interrupted" } } });

    renderStep3WithContext();

    const fileInput = await screen.findByLabelText(/Select 360° Panoramas/i);
    fireEvent.change(fileInput, {
      target: { files: [new File(["p1"], "patio.jpg", { type: "image/jpeg" })] },
    });

    fireEvent.click(screen.getByRole("button", { name: /Publish Listing & 1 360° Scene\(s\)/i }));

    const skipBtn = await screen.findByRole("button", {
      name: /Skip 360° Tour & View Property/i,
    });
    fireEvent.click(skipBtn);

    expect(await screen.findByText("Published Property View")).toBeInTheDocument();
  });
});
