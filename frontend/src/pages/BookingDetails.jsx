import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import { ErrorState } from "../components/common/UiPrimitives";
import axiosClient, { getApiErrorMessage } from "../api/axiosClient";

export default function BookingDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [booking, setBooking] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const [bookingRes, payRes] = await Promise.all([
        axiosClient.get(`/bookings/${id}`),
        axiosClient.get(`/payments/booking/${id}`),
      ]);
      setBooking(bookingRes.data.booking);
      setPayments(payRes.data.payments || []);
    } catch (error) {
      setErrorMsg(getApiErrorMessage(error, "Could not load booking receipt"));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => {
        if (!active) return null;
        setLoading(true);
        setErrorMsg("");
        return Promise.all([
          axiosClient.get(`/bookings/${id}`),
          axiosClient.get(`/payments/booking/${id}`),
        ]);
      })
      .then((results) => {
        if (!active || !results) return;
        const [bookingRes, payRes] = results;
        setBooking(bookingRes.data.booking);
        setPayments(payRes.data.payments || []);
      })
      .catch((error) => {
        if (active) setErrorMsg(getApiErrorMessage(error, "Could not load booking receipt"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar showCategories={false} />
      <main className="max-w-3xl px-4 py-8 mx-auto">
        {loading ? (
          <div className="h-72 bg-gray-200 animate-pulse rounded-2xl" />
        ) : errorMsg || !booking ? (
          <ErrorState message={errorMsg || "Booking not found"} onRetry={loadDetails} />
        ) : (
          <div className="p-6 space-y-6 bg-white border border-gray-200 shadow-lg rounded-3xl md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-gray-100">
              <div>
                <p className="text-xs font-bold tracking-wider text-blue-600 uppercase">
                  Simulated Reservation Receipt
                </p>
                <h1 className="text-2xl font-bold text-gray-900">
                  {booking.listing?.title || "Booking Details"}
                </h1>
              </div>
              <span className="px-3 py-1 text-xs font-bold text-emerald-800 uppercase rounded-full bg-emerald-100">
                {booking.status}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div className="p-3 bg-gray-50 rounded-xl">
                <p className="text-xs text-gray-500">Booking ID</p>
                <p className="font-mono text-xs font-bold text-gray-800">{booking._id}</p>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl">
                <p className="text-xs text-gray-500">Host</p>
                <p className="font-semibold text-gray-800">
                  {booking.host?.name} ({booking.host?.email})
                </p>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl">
                <p className="text-xs text-gray-500">Check In</p>
                <p className="font-semibold text-gray-800">{formatDate(booking.checkIn)}</p>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl">
                <p className="text-xs text-gray-500">Check Out</p>
                <p className="font-semibold text-gray-800">{formatDate(booking.checkOut)}</p>
              </div>
            </div>

            {booking.priceBreakdown && (
              <div className="p-4 space-y-2 text-sm border border-gray-200 bg-slate-50 rounded-2xl">
                <p className="text-xs font-bold text-gray-600 uppercase">
                  Price Breakdown ({booking.priceBreakdown.pricingModel})
                </p>
                <div className="flex justify-between">
                  <span>Base Rent ({booking.nights} nights)</span>
                  <span>₹{booking.priceBreakdown.baseAmount.toLocaleString()}</span>
                </div>
                {booking.priceBreakdown.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount ({booking.priceBreakdown.discountPercent}%)</span>
                    <span>-₹{booking.priceBreakdown.discountAmount.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Service Fee (7%)</span>
                  <span>₹{booking.priceBreakdown.serviceFee.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Taxes (7%)</span>
                  <span>₹{booking.priceBreakdown.tax.toLocaleString()}</span>
                </div>
                {booking.priceBreakdown.securityDeposit > 0 && (
                  <div className="flex justify-between">
                    <span>Security Deposit</span>
                    <span>₹{booking.priceBreakdown.securityDeposit.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 text-base font-bold border-t border-gray-200">
                  <span>Total (Simulated Test Payment)</span>
                  <span className="text-blue-700">
                    ₹{booking.priceBreakdown.totalAmount.toLocaleString()}
                  </span>
                </div>
              </div>
            )}

            {payments.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-gray-600 uppercase">
                  Simulated Payment Transactions (No Real Money Charged)
                </p>
                {payments.map((p) => (
                  <div
                    key={p._id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs border border-gray-200 rounded-xl"
                  >
                    <span className="font-mono font-semibold text-gray-800">{p.transactionRef}</span>
                    <span className="uppercase text-gray-600">{p.method}</span>
                    <span className="font-bold text-gray-900">
                      {p.status.toUpperCase()} — ₹{p.amount.toLocaleString()} (Simulated)
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              {booking.status === "pending_payment" && (
                <button
                  type="button"
                  onClick={() => navigate(`/checkout/${booking._id}`)}
                  className="flex-1 py-3 text-sm font-bold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700"
                >
                  Complete / Retry Simulated Payment
                </button>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-3 text-sm font-semibold text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
              >
                Print Receipt
              </button>
              <button
                type="button"
                onClick={() => navigate("/my-bookings")}
                className="flex-1 py-3 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700"
              >
                Back to My Bookings
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
