import { useCallback, useContext, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { FaCheckCircle, FaClock, FaExclamationTriangle, FaTimesCircle } from "react-icons/fa";
import Navbar from "../components/Navbar";
import { ErrorState } from "../components/common/UiPrimitives";
import axiosClient, { getApiErrorMessage } from "../api/axiosClient";
import { bookingDataContext } from "../context/contexts";

export default function SimulatedPayment() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const { releaseHold } = useContext(bookingDataContext);

  const [booking, setBooking] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [method, setMethod] = useState("simulated_card");
  const [processing, setProcessing] = useState(false);
  const [lastFailure, setLastFailure] = useState("");
  const [remainingSeconds, setRemainingSeconds] = useState(null);

  const loadCheckout = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
    }
    setErrorMsg("");
    try {
      const [bookingRes, payRes] = await Promise.all([
        axiosClient.get(`/bookings/${bookingId}`),
        axiosClient.get(`/payments/booking/${bookingId}`),
      ]);
      setBooking(bookingRes.data.booking);
      setPayments(payRes.data.payments || []);
    } catch (error) {
      setErrorMsg(getApiErrorMessage(error, "Unable to load simulated checkout"));
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [bookingId]);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => {
        if (!active) return null;
        setLoading(true);
        setErrorMsg("");
        return Promise.all([
          axiosClient.get(`/bookings/${bookingId}`),
          axiosClient.get(`/payments/booking/${bookingId}`),
        ]);
      })
      .then((results) => {
        if (!active || !results) return;
        const [bookingRes, payRes] = results;
        setBooking(bookingRes.data.booking);
        setPayments(payRes.data.payments || []);
      })
      .catch((error) => {
        if (active) setErrorMsg(getApiErrorMessage(error, "Unable to load simulated checkout"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [bookingId]);

  useEffect(() => {
    if (!booking) return undefined;
    const updateTimer = () => {
      if (!booking.holdExpiresAt || booking.status !== "pending_payment") {
        setRemainingSeconds(0);
        return;
      }
      const diff = Math.max(
        0,
        Math.floor((new Date(booking.holdExpiresAt).getTime() - Date.now()) / 1000),
      );
      setRemainingSeconds(diff);
    };
    const kickoff = setTimeout(updateTimer, 0);
    const timer = setInterval(updateTimer, 1000);
    return () => {
      clearTimeout(kickoff);
      clearInterval(timer);
    };
  }, [booking]);

  const handleSimulate = async (outcome) => {
    setProcessing(true);
    setLastFailure("");
    try {
      const idempotencyKey = `sim-${bookingId}-${outcome}-${Date.now()}`;
      const res = await axiosClient.post("/payments/simulate", {
        bookingId,
        outcome,
        method,
        idempotencyKey,
        failureReason: outcome === "failure" ? "Simulated card authorization declined" : undefined,
      });

      setBooking(res.data.booking);
      if (outcome === "success") {
        toast.success("Simulated payment succeeded!");
        navigate(`/bookings/${bookingId}`, { replace: true });
      } else {
        setLastFailure(
          "Simulated payment failed. Your 15-minute reservation hold is still active — you can retry payment below.",
        );
        toast.error("Simulated payment failed — retry available while hold is active");
        await loadCheckout(true);
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Payment simulation failed"));
      await loadCheckout(true);
    } finally {
      setProcessing(false);
    }
  };

  const handleRelease = async () => {
    const released = await releaseHold(bookingId);
    if (released) {
      navigate(`/properties/${booking.listing?._id || booking.listing}`);
    }
  };

  const formatCountdown = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar showCategories={false} />
      <main className="max-w-3xl px-4 py-8 mx-auto">
        <div className="p-4 mb-6 text-amber-900 border border-amber-300 bg-amber-50 rounded-2xl flex items-start gap-3">
          <FaExclamationTriangle className="flex-shrink-0 mt-1 text-amber-600" />
          <div className="text-sm">
            <p className="font-bold">SIMULATED TEST PAYMENT — NO REAL MONEY CHARGED</p>
            <p className="text-xs text-amber-800">
              Use the simulation controls below to test payment success or failure and retry logic.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="h-64 bg-gray-200 animate-pulse rounded-2xl" />
        ) : errorMsg || !booking ? (
          <ErrorState message={errorMsg || "Booking not found"} onRetry={loadCheckout} />
        ) : (
          <div className="p-6 space-y-6 bg-white border border-gray-200 shadow-lg rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
              <div>
                <h1 className="text-xl font-bold text-gray-900">{booking.listing?.title}</h1>
                <p className="text-xs text-gray-500">
                  {new Date(booking.checkIn).toLocaleDateString()} –{" "}
                  {new Date(booking.checkOut).toLocaleDateString()} · {booking.guestsCount} guest(s)
                </p>
              </div>
              <span className="px-3 py-1 text-xs font-bold text-blue-700 uppercase rounded-full bg-blue-50">
                Status: {booking.status}
              </span>
            </div>

            {booking.status === "pending_payment" && (
              <div className="flex items-center justify-between p-3 text-sm bg-blue-50 border border-blue-200 rounded-xl">
                <span className="flex items-center gap-2 font-medium text-blue-800">
                  <FaClock /> Active 15-Minute Hold Time Remaining
                </span>
                <span className="font-mono text-base font-bold text-blue-900">
                  {formatCountdown(remainingSeconds ?? 0)}
                </span>
              </div>
            )}

            {lastFailure && (
              <div className="p-3 text-xs font-medium text-red-700 border border-red-200 bg-red-50 rounded-xl">
                {lastFailure}
              </div>
            )}

            <div className="p-4 space-y-2 text-sm bg-gray-50 border border-gray-200 rounded-xl">
              <div className="flex justify-between">
                <span className="text-gray-600">Pricing Model</span>
                <span className="font-semibold capitalize">{booking.pricingModel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Total Simulated Amount</span>
                <span className="text-lg font-bold text-gray-900">
                  ₹{Number(booking.totalRent).toLocaleString()}
                </span>
              </div>
            </div>

            {booking.status === "pending_payment" ? (
              <>
                <div>
                  <label className="block mb-2 text-xs font-semibold text-gray-700 uppercase">
                    Simulated Payment Method
                  </label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-xl"
                  >
                    <option value="simulated_card">Simulated Card (Test)</option>
                    <option value="simulated_upi">Simulated UPI (Test)</option>
                    <option value="simulated_netbanking">Simulated NetBanking (Test)</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={processing || remainingSeconds === 0}
                    onClick={() => handleSimulate("success")}
                    className="flex items-center justify-center gap-2 py-3 text-sm font-bold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 disabled:bg-gray-300"
                  >
                    <FaCheckCircle /> Simulate Payment Success
                  </button>
                  <button
                    type="button"
                    disabled={processing || remainingSeconds === 0}
                    onClick={() => handleSimulate("failure")}
                    className="flex items-center justify-center gap-2 py-3 text-sm font-bold text-white bg-rose-600 rounded-xl hover:bg-rose-700 disabled:bg-gray-300"
                  >
                    <FaTimesCircle /> Simulate Payment Failure
                  </button>
                </div>

                <button
                  type="button"
                  disabled={processing}
                  onClick={handleRelease}
                  className="w-full py-2.5 text-xs font-semibold text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200"
                >
                  Cancel & Release Reservation Hold
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => navigate(`/bookings/${booking._id}`)}
                className="w-full py-3 font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700"
              >
                View Booking Details
              </button>
            )}

            {payments.length > 0 && (
              <div className="pt-4 border-t border-gray-100">
                <h3 className="mb-2 text-xs font-bold text-gray-600 uppercase">
                  Simulated Attempt History
                </h3>
                <div className="space-y-2">
                  {payments.map((p) => (
                    <div
                      key={p._id}
                      className="flex items-center justify-between px-3 py-2 text-xs border border-gray-100 rounded-lg bg-slate-50"
                    >
                      <span className="font-mono text-gray-700">{p.transactionRef}</span>
                      <span
                        className={`font-bold uppercase ${
                          p.status === "succeeded" ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {p.status} (Simulated)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
