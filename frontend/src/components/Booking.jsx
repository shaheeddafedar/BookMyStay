import { useContext, useEffect, useState } from "react";
import { FaCheckCircle, FaExclamationTriangle } from "react-icons/fa";
import axiosClient, { getApiErrorMessage } from "../api/axiosClient";
import { bookingDataContext } from "../context/contexts";

export default function Booking({ listing, onAuthRequired }) {
  const { createBookingHold, booking } = useContext(bookingDataContext);

  const [selectedModel, setSelectedModel] = useState("nightly");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guestsCount, setGuestsCount] = useState(1);
  const [quoteData, setQuoteData] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState("");

  const pricingModel =
    listing?.pricingModel === "both"
      ? selectedModel
      : listing?.pricingModel === "monthly"
        ? "monthly"
        : "nightly";

  const todayStr = new Date().toISOString().split("T")[0];
  const hasDatePair = Boolean(listing?._id && checkIn && checkOut);

  useEffect(() => {
    if (!hasDatePair) {
      return undefined;
    }

    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (cancelled) return null;
        setQuoteLoading(true);
        setQuoteError("");
        return axiosClient.get(`/listings/${listing._id}/quote`, {
          params: { checkIn, checkOut, pricingModel },
        });
      })
      .then((res) => {
        if (!cancelled && res) {
          setQuoteData(res.data);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setQuoteData(null);
          setQuoteError(getApiErrorMessage(error, "Unable to calculate quote"));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setQuoteLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [hasDatePair, listing?._id, checkIn, checkOut, pricingModel]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (onAuthRequired && onAuthRequired()) return;
    if (!quoteData?.available) return;
    await createBookingHold({
      listingId: listing._id,
      checkIn,
      checkOut,
      guestsCount,
      pricingModel,
    });
  };

  const activeQuoteData = hasDatePair ? quoteData : null;
  const quote = activeQuoteData?.quote;

  return (
    <form
      onSubmit={handleSubmit}
      className="p-5 bg-white border border-gray-200 shadow-lg rounded-2xl space-y-4"
    >
      <div className="flex items-baseline justify-between pb-3 border-b border-gray-100">
        <div>
          <span className="text-2xl font-extrabold text-gray-900">
            ₹
            {Number(
              pricingModel === "monthly"
                ? listing?.rentPerMonth || 0
                : listing?.rentPerNight || listing?.rent || 0,
            ).toLocaleString()}
          </span>
          <span className="text-sm text-gray-500">
            {pricingModel === "monthly" ? " /month" : " /night"}
          </span>
        </div>
        <span className="px-2.5 py-1 text-xs font-semibold text-blue-700 capitalize rounded-full bg-blue-50">
          {listing?.bookingMode === "request" ? "Host Approval" : "Instant Book"}
        </span>
      </div>

      {listing?.pricingModel === "both" && (
        <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-xl">
          <button
            type="button"
            onClick={() => setSelectedModel("nightly")}
            className={`py-2 text-xs font-semibold rounded-lg transition-all ${
              pricingModel === "nightly" ? "bg-white text-blue-700 shadow" : "text-gray-600"
            }`}
          >
            Short-Term (Nightly)
          </button>
          <button
            type="button"
            onClick={() => setSelectedModel("monthly")}
            className={`py-2 text-xs font-semibold rounded-lg transition-all ${
              pricingModel === "monthly" ? "bg-white text-blue-700 shadow" : "text-gray-600"
            }`}
          >
            Long-Term (Monthly)
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="booking-checkin" className="block mb-1 text-xs font-semibold text-gray-700">
            Check In
          </label>
          <input
            id="booking-checkin"
            type="date"
            required
            min={todayStr}
            value={checkIn}
            onChange={(e) => setCheckIn(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
        </div>

        <div>
          <label htmlFor="booking-checkout" className="block mb-1 text-xs font-semibold text-gray-700">
            Check Out
          </label>
          <input
            id="booking-checkout"
            type="date"
            required
            min={checkIn || todayStr}
            value={checkOut}
            onChange={(e) => setCheckOut(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
        </div>
      </div>

      <div>
        <label htmlFor="booking-guests" className="block mb-1 text-xs font-semibold text-gray-700">
          Guests (Max {listing?.maxGuests || 2})
        </label>
        <input
          id="booking-guests"
          type="number"
          min={1}
          max={listing?.maxGuests || 2}
          required
          value={guestsCount}
          onChange={(e) => setGuestsCount(Number(e.target.value))}
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
        />
      </div>

      {quoteLoading && (
        <p className="text-xs font-medium text-blue-600">Checking availability and pricing...</p>
      )}

      {hasDatePair && quoteError && (
        <div className="flex items-start gap-2 p-3 text-xs text-red-700 border border-red-200 bg-red-50 rounded-xl">
          <FaExclamationTriangle className="flex-shrink-0 mt-0.5" />
          <span>{quoteError}</span>
        </div>
      )}

      {activeQuoteData && !activeQuoteData.available && (
        <div className="flex items-start gap-2 p-3 text-xs text-amber-800 border border-amber-200 bg-amber-50 rounded-xl">
          <FaExclamationTriangle className="flex-shrink-0 mt-0.5" />
          <span>Selected dates are unavailable due to an existing booking or host block.</span>
        </div>
      )}

      {quote && activeQuoteData?.available && (
        <div className="p-3.5 space-y-2 text-sm border border-gray-200 bg-gray-50 rounded-xl">
          <div className="flex justify-between text-gray-700">
            <span>
              {quote.pricingModel === "monthly"
                ? `${quote.months} mo${quote.extraNights > 0 ? ` + ${quote.extraNights} extra nights` : ""}`
                : `${quote.nights} nights x ₹${quote.unitRate.toLocaleString()}`}
            </span>
            <span>₹{quote.baseAmount.toLocaleString()}</span>
          </div>

          {quote.discountAmount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Stay discount ({quote.discountPercent}%)</span>
              <span>-₹{quote.discountAmount.toLocaleString()}</span>
            </div>
          )}

          <div className="flex justify-between text-gray-600">
            <span>Service fee (7%)</span>
            <span>₹{quote.serviceFee.toLocaleString()}</span>
          </div>

          <div className="flex justify-between text-gray-600">
            <span>Taxes (7%)</span>
            <span>₹{quote.tax.toLocaleString()}</span>
          </div>

          {quote.securityDeposit > 0 && (
            <div className="flex justify-between text-gray-600">
              <span>Refundable security deposit</span>
              <span>₹{quote.securityDeposit.toLocaleString()}</span>
            </div>
          )}

          <div className="flex justify-between pt-2 font-bold text-gray-900 border-t border-gray-200">
            <span>Total (Simulated Checkout)</span>
            <span className="text-blue-700">₹{quote.totalAmount.toLocaleString()}</span>
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={booking || quoteLoading || !activeQuoteData?.available}
        className="flex items-center justify-center w-full gap-2 py-3 text-sm font-bold text-white transition-all bg-blue-600 rounded-xl hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
      >
        <FaCheckCircle />
        <span>
          {booking ? "Holding Dates..." : "Reserve & Proceed to Simulated Payment"}
        </span>
      </button>

      <p className="text-[11px] text-center text-gray-500">
        Dates are held for 15 minutes while you complete the simulated payment step.
      </p>
    </form>
  );
}
