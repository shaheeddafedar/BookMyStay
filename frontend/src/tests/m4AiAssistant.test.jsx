import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AiAssistant from "../pages/AiAssistant";
import { ListingDataContext, userDataContext } from "../context/contexts";
import axiosClient from "../api/axiosClient";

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
    delete: vi.fn(),
  },
  API_BASE_URL: "http://localhost:3000/api/v1",
  getApiErrorMessage: (err, fallback) => err?.response?.data?.message || fallback,
}));

const renderAiPage = () =>
  render(
    <MemoryRouter initialEntries={["/ai-assistant"]}>
      <userDataContext.Provider
        value={{ UserData: { _id: "u1", name: "Alex", email: "alex@test.com" }, setUserData: vi.fn() }}
      >
        <ListingDataContext.Provider
          value={{ filters: { search: "", category: "all" }, updateFilters: vi.fn() }}
        >
          <Routes>
            <Route path="/ai-assistant" element={<AiAssistant />} />
            <Route path="/properties/:id" element={<div>Property Detail Screen</div>} />
          </Routes>
        </ListingDataContext.Provider>
      </userDataContext.Provider>
    </MemoryRouter>,
  );

describe("Milestone 4: AI Booking Assistant Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("loads session history, sends chat query, shows fallback notice, and displays verified property cards", async () => {
    axiosClient.get.mockResolvedValueOnce({
      data: {
        sessions: [
          {
            sessionId: "sess-old",
            title: "Earlier Goa query",
            messageCount: 2,
          },
        ],
      },
    });

    axiosClient.post.mockResolvedValueOnce({
      data: {
        sessionId: "sess-1",
        aiMode: "fallback",
        fallbackReason: "GEMINI_API_KEY_NOT_CONFIGURED",
        requirements: { city: "Goa", guests: 4, pricingModel: "nightly" },
        reply: "Here are the top verified properties from BookMyStay matching your criteria:",
        messages: [
          { role: "user", content: "Villas in Goa for 4 guests" },
          {
            role: "assistant",
            content: "Here are the top verified properties from BookMyStay matching your criteria:",
            aiMode: "fallback",
            recommendations: [
              {
                listingId: "lst-goa-1",
                title: "Goa Sunset Villa",
                city: "Goa",
                category: "villa",
                image1: "https://example.com/v1.jpg",
                unitRate: 5000,
                effectivePricingModel: "nightly",
                ratingsAverage: 4.9,
                hasVirtualTour: true,
                hasVideo: true,
                reason: "Goa · ₹5000/night · includes 360° virtual tour",
                dateQuoteApplied: true,
                quote: { totalAmount: 17100 },
              },
            ],
          },
        ],
      },
    });

    axiosClient.get.mockResolvedValueOnce({
      data: {
        sessions: [{ sessionId: "sess-1", title: "Villas in Goa for 4 guests", messageCount: 2 }],
      },
    });

    renderAiPage();

    expect(await screen.findByText("Earlier Goa query")).toBeInTheDocument();

    const input = screen.getByLabelText("Ask AI Booking Assistant");
    fireEvent.change(input, { target: { value: "Villas in Goa for 4 guests" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));

    await waitFor(() => {
      expect(axiosClient.post).toHaveBeenCalledWith(
        "/ai/chat",
        expect.objectContaining({ message: "Villas in Goa for 4 guests" }),
      );
    });

    expect(await screen.findByText("Goa Sunset Villa")).toBeInTheDocument();
    expect(screen.getByText(/Stay Total: ₹17,100/i)).toBeInTheDocument();
    expect(screen.getByText(/Verified DB Fallback/i)).toBeInTheDocument();
    expect(screen.getByText(/GEMINI_API_KEY_NOT_CONFIGURED/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^View$/i }));
    expect(await screen.findByText("Property Detail Screen")).toBeInTheDocument();
  });

  it("opens saved sessions and deletes a conversation", async () => {
    axiosClient.get.mockResolvedValueOnce({
      data: {
        sessions: [{ sessionId: "sess-saved", title: "Pune monthly apartment", messageCount: 2 }],
      },
    });
    axiosClient.get.mockResolvedValueOnce({
      data: {
        sessionId: "sess-saved",
        requirements: { city: "Pune", pricingModel: "monthly" },
        messages: [
          { role: "user", content: "Pune monthly apartment" },
          { role: "assistant", content: "Found 1 monthly apartment.", aiMode: "gemini", recommendations: [] },
        ],
      },
    });
    axiosClient.delete.mockResolvedValueOnce({ data: { deleted: true } });

    renderAiPage();

    const savedItem = await screen.findByText("Pune monthly apartment");
    fireEvent.click(savedItem);

    expect(await screen.findByText("Found 1 monthly apartment.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete conversation" }));
    await waitFor(() => {
      expect(axiosClient.delete).toHaveBeenCalledWith("/ai/sessions/sess-saved");
    });
  });
});
