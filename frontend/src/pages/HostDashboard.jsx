import { useCallback, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import Navbar from "../components/Navbar";
import Card from "../components/Card";
import TourManager from "../components/tour360/TourManager";
import VideoManager from "../components/tour360/VideoManager";
import { ConfirmModal, EmptyState, ErrorState } from "../components/common/UiPrimitives";
import axiosClient, { getApiErrorMessage } from "../api/axiosClient";
import { ListingDataContext, userDataContext } from "../context/contexts";

export default function HostDashboard() {
  const navigate = useNavigate();
  const { UserData, getCurrentUser } = useContext(userDataContext);
  const { getListing } = useContext(ListingDataContext);

  const [tab, setTab] = useState("properties");
  const [hostBookings, setHostBookings] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [blockListingId, setBlockListingId] = useState("");
  const [blockStart, setBlockStart] = useState("");
  const [blockEnd, setBlockEnd] = useState("");
  const [blockReason, setBlockReason] = useState("");
  const [cancelTarget, setCancelTarget] = useState(null);
  const [mediaListingId, setMediaListingId] = useState("");

  const loadHostData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const [bookingsRes] = await Promise.all([
        axiosClient.get("/bookings/host"),
        getCurrentUser(),
      ]);
      setHostBookings(bookingsRes.data.bookings || []);
      setStats(bookingsRes.data.stats || null);
    } catch (error) {
      setErrorMsg(getApiErrorMessage(error, "Failed to load host dashboard"));
    } finally {
      setLoading(false);
    }
  }, [getCurrentUser]);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => {
        if (!active) return null;
        setLoading(true);
        setErrorMsg("");
        return Promise.all([axiosClient.get("/bookings/host"), getCurrentUser()]);
      })
      .then((results) => {
        if (!active || !results) return;
        const [bookingsRes] = results;
        setHostBookings(bookingsRes.data.bookings || []);
        setStats(bookingsRes.data.stats || null);
      })
      .catch((error) => {
        if (active) setErrorMsg(getApiErrorMessage(error, "Failed to load host dashboard"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [getCurrentUser]);

  const handleHostAction = async (bookingId, action) => {
    try {
      await axiosClient.patch(`/bookings/${bookingId}/host-action`, { action });
      toast.success(`Reservation ${action}ed`);
      await loadHostData();
    } catch (error) {
      toast.error(getApiErrorMessage(error, `Could not ${action} reservation`));
    }
  };

  const handleCancelReservation = async () => {
    if (!cancelTarget) return;
    try {
      await axiosClient.patch(`/bookings/${cancelTarget._id}/cancel`, {
        reason: "Cancelled by host",
      });
      toast.success("Reservation cancelled");
      setCancelTarget(null);
      await loadHostData();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not cancel reservation"));
    }
  };

  const handleAddBlock = async (e) => {
    e.preventDefault();
    if (!blockListingId || !blockStart || !blockEnd) return;
    try {
      const listing = (UserData?.listing || []).find((l) => l._id === blockListingId);
      const existingBlocks = (listing?.blockedDates || []).map((b) => ({
        startDate: new Date(b.startDate).toISOString().split("T")[0],
        endDate: new Date(b.endDate).toISOString().split("T")[0],
        reason: b.reason,
      }));
      await axiosClient.patch(`/listings/${blockListingId}/availability`, {
        blockedDates: [
          ...existingBlocks,
          { startDate: blockStart, endDate: blockEnd, reason: blockReason || "Host unavailable" },
        ],
      });
      toast.success("Blocked dates updated");
      setBlockStart("");
      setBlockEnd("");
      setBlockReason("");
      await Promise.all([loadHostData(), getListing()]);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not block dates"));
    }
  };

  const myListings = UserData?.listing || [];

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar showCategories={false} />
      <main className="px-4 py-8 mx-auto max-w-7xl">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 md:text-3xl">Host Dashboard</h1>
            <p className="text-sm text-gray-500">
              Manage properties, blocked dates, reservations, and simulated booking volume
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/listingpage1")}
            className="px-5 py-2.5 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700"
          >
            + Add New Property
          </button>
        </div>

        {stats && (
          <div className="grid grid-cols-1 gap-4 mb-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="p-4 bg-white border border-gray-200 rounded-2xl">
              <p className="text-xs font-semibold text-gray-500 uppercase">Total Reservations</p>
              <p className="mt-1 text-2xl font-extrabold text-gray-900">
                {stats.totalReservations}
              </p>
            </div>
            <div className="p-4 bg-white border border-gray-200 rounded-2xl">
              <p className="text-xs font-semibold text-gray-500 uppercase">Confirmed Stays</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                {stats.confirmedCount}
              </p>
            </div>
            <div className="p-4 bg-white border border-gray-200 rounded-2xl">
              <p className="text-xs font-semibold text-gray-500 uppercase">Pending Approval</p>
              <p className="mt-1 text-2xl font-extrabold text-blue-700">
                {stats.pendingApprovalCount}
              </p>
            </div>
            <div className="p-4 border border-amber-200 bg-amber-50 rounded-2xl">
              <p className="text-xs font-semibold text-amber-800 uppercase">
                Confirmed Simulated Booking Volume
              </p>
              <p className="mt-1 text-2xl font-extrabold text-amber-900">
                ₹{Number(stats.confirmedSimulatedBookingVolume || 0).toLocaleString()}
              </p>
              <p className="mt-0.5 text-[11px] text-amber-700">
                Test mode total only (no real money received)
              </p>
            </div>
          </div>
        )}

        <div className="flex gap-2 mb-6 border-b border-gray-200">
          {[
            { key: "properties", label: `My Properties (${myListings.length})` },
            { key: "reservations", label: `Reservations (${hostBookings.length})` },
            { key: "availability", label: "Block Dates" },
            { key: "media", label: "360° Tours & Video" },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
                tab === item.key
                  ? "border-blue-600 text-blue-700"
                  : "border-transparent text-gray-600 hover:text-gray-800"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="h-48 bg-gray-200 animate-pulse rounded-2xl" />
        ) : errorMsg ? (
          <ErrorState message={errorMsg} onRetry={loadHostData} />
        ) : tab === "properties" ? (
          myListings.length === 0 ? (
            <EmptyState
              title="No properties listed yet"
              description="Publish your first property with at least 3 standard photos."
              actionLabel="List a Property"
              onAction={() => navigate("/listingpage1")}
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 justify-items-center">
              {myListings.map((list) => (
                <Card key={list._id} listing={list} />
              ))}
            </div>
          )
        ) : tab === "reservations" ? (
          hostBookings.length === 0 ? (
            <EmptyState
              title="No incoming reservations"
              description="Guest bookings for your listed properties will appear here."
            />
          ) : (
            <div className="space-y-4">
              {hostBookings.map((b) => (
                <div
                  key={b._id}
                  className="flex flex-col justify-between gap-4 p-4 bg-white border border-gray-200 rounded-2xl md:flex-row"
                >
                  <div>
                    <p className="font-bold text-gray-800">{b.listing?.title}</p>
                    <p className="text-xs text-gray-600">
                      Guest: {b.guest?.name} ({b.guest?.email}) · {b.guestsCount} guest(s)
                    </p>
                    <p className="text-xs text-gray-500">
                      {new Date(b.checkIn).toLocaleDateString()} –{" "}
                      {new Date(b.checkOut).toLocaleDateString()} · Status:{" "}
                      <span className="font-bold uppercase">{b.status}</span>
                    </p>
                    <p className="mt-1 text-sm font-bold text-gray-900">
                      ₹{Number(b.totalRent).toLocaleString()} (Simulated Booking Value)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {b.status === "pending_host" && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleHostAction(b._id, "accept")}
                          className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => handleHostAction(b._id, "reject")}
                          className="px-4 py-2 text-xs font-bold text-white bg-rose-600 rounded-xl hover:bg-rose-700"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {["pending_host", "confirmed"].includes(b.status) && (
                      <button
                        type="button"
                        onClick={() => setCancelTarget(b)}
                        className="px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 rounded-xl hover:bg-red-100"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : tab === "availability" ? (
          <form
            onSubmit={handleAddBlock}
            className="max-w-xl p-6 space-y-4 bg-white border border-gray-200 rounded-2xl"
          >
            <h2 className="text-lg font-bold text-gray-800">Block Unavailable Dates</h2>
            <select
              required
              value={blockListingId}
              onChange={(e) => setBlockListingId(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-xl"
            >
              <option value="">Select Property</option>
              {myListings.map((l) => (
                <option key={l._id} value={l._id}>
                  {l.title} ({l.city})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                required
                value={blockStart}
                onChange={(e) => setBlockStart(e.target.value)}
                className="px-3 py-2 text-sm border border-gray-300 rounded-xl"
              />
              <input
                type="date"
                required
                min={blockStart || undefined}
                value={blockEnd}
                onChange={(e) => setBlockEnd(e.target.value)}
                className="px-3 py-2 text-sm border border-gray-300 rounded-xl"
              />
            </div>
            <input
              type="text"
              placeholder="Reason (e.g. Maintenance)"
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
            />
            <button
              type="submit"
              className="px-6 py-2.5 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700"
            >
              Save Date Block
            </button>
          </form>
        ) : (
          <div className="space-y-6">
            <div className="max-w-xl p-4 bg-white border border-gray-200 rounded-2xl">
              <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">
                Select Property to Manage 360° Tours & Showcase Video
              </label>
              <select
                value={mediaListingId || myListings[0]?._id || ""}
                onChange={(e) => setMediaListingId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-xl"
              >
                {myListings.map((l) => (
                  <option key={l._id} value={l._id}>
                    {l.title} ({l.city})
                  </option>
                ))}
              </select>
            </div>
            {myListings.length > 0 && (() => {
              const selected =
                myListings.find((l) => l._id === (mediaListingId || myListings[0]?._id)) ||
                myListings[0];
              return (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <TourManager
                    listingId={selected._id}
                    scenes={selected.virtualTours || []}
                    onUpdated={loadHostData}
                  />
                  <VideoManager
                    listingId={selected._id}
                    video={selected.propertyVideo}
                    onUpdated={loadHostData}
                  />
                </div>
              );
            })()}
          </div>
        )}
      </main>

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Cancel Guest Reservation?"
        message="Cancelling a guest reservation triggers a full simulated refund and frees those dates."
        confirmLabel="Confirm Cancellation"
        onConfirm={handleCancelReservation}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
