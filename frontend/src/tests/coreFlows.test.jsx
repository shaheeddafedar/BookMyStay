import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi, beforeEach } from "vitest";
import ProtectedRoute from "../components/common/ProtectedRoute";
import Booking from "../components/Booking";
import SimulatedPayment from "../pages/SimulatedPayment";
import Listingpage1 from "../pages/Listingpage1";
import {
  bookingDataContext,
  ListingDataContext,
  userDataContext,
} from "../context/contexts";
import axiosClient from "../api/axiosClient";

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

describe("Milestone 2 Core Frontend Flows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("ProtectedRoute waits for authLoading instead of redirecting prematurely", () => {
    render(
      <MemoryRouter initialEntries={["/protected"]}>
        <userDataContext.Provider value={{ UserData: null, authLoading: true }}>
          <Routes>
            <Route
              path="/protected"
              element={
                <ProtectedRoute>
                  <div>Private Content</div>
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<div>Login Screen</div>} />
          </Routes>
        </userDataContext.Provider>
      </MemoryRouter>,
    );

    expect(screen.getByText(/Loading your session/i)).toBeInTheDocument();
    expect(screen.queryByText("Login Screen")).not.toBeInTheDocument();
  });

  it("Booking displays server-calculated nightly/monthly quote and submits reservation hold", async () => {
    const createBookingHold = vi.fn().mockResolvedValue({ _id: "b1" });
    axiosClient.get.mockResolvedValue({
      data: {
        available: true,
        quote: {
          pricingModel: "nightly",
          unitRate: 2000,
          nights: 3,
          months: 0,
          extraNights: 0,
          baseAmount: 6000,
          discountPercent: 0,
          discountAmount: 0,
          serviceFee: 420,
          tax: 420,
          securityDeposit: 0,
          totalAmount: 6840,
        },
      },
    });

    const listing = {
      _id: "listing-1",
      pricingModel: "both",
      rentPerNight: 2000,
      rentPerMonth: 35000,
      maxGuests: 4,
      bookingMode: "instant",
    };

    render(
      <bookingDataContext.Provider value={{ createBookingHold, booking: false }}>
        <Booking listing={listing} />
      </bookingDataContext.Provider>,
    );

    expect(screen.getByText("Short-Term (Nightly)")).toBeInTheDocument();
    expect(screen.getByText("Long-Term (Monthly)")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Check In"), { target: { value: "2027-10-10" } });
    fireEvent.change(screen.getByLabelText("Check Out"), { target: { value: "2027-10-13" } });

    await waitFor(() => {
      expect(screen.getByText("₹6,840")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Reserve & Proceed/i }));
    await waitFor(() => {
      expect(createBookingHold).toHaveBeenCalledWith({
        listingId: "listing-1",
        checkIn: "2027-10-10",
        checkOut: "2027-10-13",
        guestsCount: 1,
        pricingModel: "nightly",
      });
    });
  });

  it("SimulatedPayment shows test banner and supports retry after simulated failure", async () => {
    const futureHold = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    axiosClient.get.mockImplementation((url) => {
      if (url.startsWith("/bookings/")) {
        return Promise.resolve({
          data: {
            booking: {
              _id: "b1",
              status: "pending_payment",
              holdExpiresAt: futureHold,
              checkIn: "2027-10-10",
              checkOut: "2027-10-13",
              guestsCount: 2,
              pricingModel: "nightly",
              totalRent: 6840,
              listing: { _id: "l1", title: "Beach House" },
            },
          },
        });
      }
      return Promise.resolve({ data: { payments: [] } });
    });

    axiosClient.post.mockResolvedValueOnce({
      data: {
        booking: {
          _id: "b1",
          status: "pending_payment",
          holdExpiresAt: futureHold,
          checkIn: "2027-10-10",
          checkOut: "2027-10-13",
          guestsCount: 2,
          pricingModel: "nightly",
          totalRent: 6840,
          listing: { _id: "l1", title: "Beach House" },
        },
        payment: { status: "failed", transactionRef: "SIM-FAIL-1" },
      },
    });

    render(
      <MemoryRouter initialEntries={["/checkout/b1"]}>
        <userDataContext.Provider value={{ UserData: { _id: "u1", name: "Guest" }, setUserData: vi.fn() }}>
          <ListingDataContext.Provider value={{ filters: { search: "", category: "trending" }, updateFilters: vi.fn() }}>
            <bookingDataContext.Provider value={{ releaseHold: vi.fn() }}>
              <Routes>
                <Route path="/checkout/:bookingId" element={<SimulatedPayment />} />
              </Routes>
            </bookingDataContext.Provider>
          </ListingDataContext.Provider>
        </userDataContext.Provider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Simulate Payment Failure/i })).toBeEnabled();
    });

    fireEvent.click(screen.getByRole("button", { name: /Simulate Payment Failure/i }));

    await waitFor(() => {
      expect(axiosClient.post).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(screen.getByText(/hold is still active/i)).toBeInTheDocument();
    });

    expect(screen.getByRole("button", { name: /Simulate Payment Success/i })).toBeEnabled();
  });

  it("Listingpage1 prevents proceeding when fewer than 3 standard photos are provided", () => {
    const contextVal = {
      title: "Nice Villa",
      setTitle: vi.fn(),
      description: "Lovely place to stay",
      setDescription: vi.fn(),
      pricingModel: "nightly",
      setPricingModel: vi.fn(),
      rentPerNight: "2500",
      setRentPerNight: vi.fn(),
      rentPerMonth: "",
      setRentPerMonth: vi.fn(),
      weeklyDiscountPercent: 0,
      setWeeklyDiscountPercent: vi.fn(),
      monthlyDiscountPercent: 0,
      setMonthlyDiscountPercent: vi.fn(),
      securityDeposit: 0,
      setSecurityDeposit: vi.fn(),
      city: "Goa",
      setCity: vi.fn(),
      landMark: "Calangute",
      setLandMark: vi.fn(),
      maxGuests: 4,
      setMaxGuests: vi.fn(),
      bedrooms: 2,
      setBedrooms: vi.fn(),
      bathrooms: 2,
      setBathrooms: vi.fn(),
      amenities: [],
      setAmenities: vi.fn(),
      bookingMode: "instant",
      setBookingMode: vi.fn(),
      cancellationPolicy: "flexible",
      setCancellationPolicy: vi.fn(),
      frontendimage1: "blob:1",
      setfrontendImage1: vi.fn(),
      frontendimage2: "blob:2",
      setfrontendImage2: vi.fn(),
      frontendimage3: null,
      setfrontendImage3: vi.fn(),
      backendimage1: new File(["x"], "1.png", { type: "image/png" }),
      setbackendImage1: vi.fn(),
      backendimage2: new File(["x"], "2.png", { type: "image/png" }),
      setbackendImage2: vi.fn(),
      backendimage3: null,
      setbackendImage3: vi.fn(),
      filters: { search: "", category: "trending" },
      updateFilters: vi.fn(),
    };

    render(
      <MemoryRouter initialEntries={["/listingpage1"]}>
        <userDataContext.Provider value={{ UserData: { _id: "u1", name: "Host" }, setUserData: vi.fn() }}>
          <ListingDataContext.Provider value={contextVal}>
            <Routes>
              <Route path="/listingpage1" element={<Listingpage1 />} />
              <Route path="/listingpage2" element={<div>Step 2 Page</div>} />
            </Routes>
          </ListingDataContext.Provider>
        </userDataContext.Provider>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Next: Select Category/i }));
    expect(screen.queryByText("Step 2 Page")).not.toBeInTheDocument();
  });
});
