import { useCallback, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { ConfirmModal, EmptyState, ErrorState } from "../components/common/UiPrimitives";
import axiosClient, { getApiErrorMessage } from "../api/axiosClient";
import { bookingDataContext } from "../context/contexts";

const STATUS_BADGE = {
  pending_payment: "bg-amber-100 text-amber-800",
  pending_host: "bg-blue-100 text-blue-800",
  confirmed: "bg-emerald-100 text-emerald-800",
  rejected: "bg-rose-100 text-rose-800",
  cancelled: "bg-gray-200 text-gray-700",
  expired: "bg-gray-100 text-gray-500",
  completed: "bg-indigo-100 text-indigo-800",
};

export default function MyBooking() {
  const navigate = useNavigate();
  const { cancelBookings } = useContext(bookingDataContext);

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await axiosClient.get("/bookings/my");
      setBookings(res.data.bookings || []);
    } catch (error) {
      setErrorMsg(getApiErrorMessage(error, "Failed to load your bookings"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => {
        if (!active) return null;
        setLoading(true);
        setErrorMsg("");
        return axiosClient.get("/bookings/my");
      })
      .then((res) => {
        if (active && res) setBookings(res.data.bookings || []);
      })
      .catch((error) => {
        if (active) setErrorMsg(getApiErrorMessage(error, "Failed to load your bookings"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    await cancelBookings(cancelTarget._id, "Cancelled by guest");
    setCancelling(false);
    setCancelTarget(null);
    await loadBookings();
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar showCategories={false} />
      <main className="max-w-5xl px-4 py-8 mx-auto">
        <h1 className="mb-6 text-2xl font-bold text-gray-900 md:text-3xl">My Bookings</h1>

        {loading ? (
          <div className="space-y-4 animate-pulse">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded-2xl" />
            ))}
          </div>
        ) : errorMsg ? (
          <ErrorState message={errorMsg} onRetry={loadBookings} />
        ) : bookings.length === 0 ? (
          <EmptyState
            title="No bookings yet"
            description="Browse available properties and reserve your stay."
            actionLabel="Explore Properties"
            onAction={() => navigate("/")}
          />
        ) : (
          <div className="space-y-4">
            {bookings.map((item) => (
              <div
                key={item._id}
                className="flex flex-col justify-between gap-4 p-4 bg-white border border-gray-200 shadow-sm md:flex-row rounded-2xl"
              >
                <div className="flex gap-4">
                  <img
                    src={item.listing?.image1}
                    alt={item.listing?.title || "Property"}
                    className="object-cover w-28 h-24 rounded-xl bg-gray-100"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-gray-800">
                        {item.listing?.title || "Listing"}
                      </h2>
                      <span
                        className={`px-2.5 py-0.5 text-[11px] font-bold uppercase rounded-full ${
                          STATUS_BADGE[item.status] || "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500">
                      {item.listing?.landMark}, {item.listing?.city}
                    </p>
                    <p className="mt-1 text-xs text-gray-700">
                      {new Date(item.checkIn).toLocaleDateString()} –{" "}
                      {new Date(item.checkOut).toLocaleDateString()} ({item.nights} nights ·{" "}
                      {item.pricingModel})
                    </p>
                    <p className="mt-1 text-sm font-bold text-gray-900">
                      ₹{Number(item.totalRent).toLocaleString()}{" "}
                      <span className="text-[11px] font-normal text-gray-500">(Simulated)</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 md:justify-end">
                  {item.status === "pending_payment" && (
                    <button
                      type="button"
                      onClick={() => navigate(`/checkout/${item._id}`)}
                      className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700"
                    >
                      Complete / Retry Payment
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => navigate(`/bookings/${item._id}`)}
                    className="px-4 py-2 text-xs font-semibold text-blue-700 bg-blue-50 rounded-xl hover:bg-blue-100"
                  >
                    View Details
                  </button>

                  {["pending_payment", "pending_host", "confirmed"].includes(item.status) && (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(item)}
                      className="px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 rounded-xl hover:bg-red-100"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Cancel Reservation?"
        message="This cancels your reservation according to the property's cancellation policy and releases the dates."
        confirmLabel="Yes, Cancel"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
