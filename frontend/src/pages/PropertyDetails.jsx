import { lazy, Suspense, useCallback, useContext, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  FaArrowLeft,
  FaBed,
  FaBath,
  FaEdit,
  FaHeart,
  FaMapMarkerAlt,
  FaRegHeart,
  FaStar,
  FaTrash,
  FaUsers,
} from "react-icons/fa";
import Navbar from "../components/Navbar";
import Booking from "../components/Booking";
import EditingCard from "../components/EditingCard";
import ReviewSection from "../components/property/ReviewSection";
import PropertyVideoSection from "../components/tour360/PropertyVideoSection";
import { ConfirmModal, ErrorState } from "../components/common/UiPrimitives";
import axiosClient, { getApiErrorMessage } from "../api/axiosClient";
import { ListingDataContext, userDataContext } from "../context/contexts";

const PanoramaViewer = lazy(() => import("../components/tour360/PanoramaViewer"));

export default function PropertyDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { UserData, favoriteIds, toggleFavorite, getCurrentUser } = useContext(userDataContext);
  const { setCardDetails, getListing } = useContext(ListingDataContext);

  const [details, setDetails] = useState(null);
  const [unavailableDates, setUnavailableDates] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [updatePopup, setUpdatePop] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadProperty = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await axiosClient.get(`/listings/${id}`);
      setDetails(res.data.listing);
      setCardDetails(res.data.listing);
      setUnavailableDates(res.data.unavailableDates || []);
      setReviews(res.data.reviews || []);
    } catch (error) {
      setErrorMsg(getApiErrorMessage(error, "Could not load property details"));
    } finally {
      setLoading(false);
    }
  }, [id, setCardDetails]);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => {
        if (!active) return null;
        setLoading(true);
        setErrorMsg("");
        return axiosClient.get(`/listings/${id}`);
      })
      .then((res) => {
        if (!active || !res) return;
        setDetails(res.data.listing);
        setCardDetails(res.data.listing);
        setUnavailableDates(res.data.unavailableDates || []);
        setReviews(res.data.reviews || []);
      })
      .catch((error) => {
        if (active) setErrorMsg(getApiErrorMessage(error, "Could not load property details"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, setCardDetails]);

  const handleDeleteListing = async () => {
    setDeleting(true);
    try {
      await axiosClient.delete(`/listings/${id}`);
      toast.success("Property deleted");
      await Promise.all([getCurrentUser(), getListing()]);
      navigate("/host/dashboard");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to delete listing"));
    } finally {
      setDeleting(false);
      setShowDeleteModal(false);
    }
  };

  const isHostOwner =
    UserData && details && String(details.host?._id || details.host) === String(UserData._id);
  const isLiked =
    details && favoriteIds instanceof Set ? favoriteIds.has(String(details._id)) : false;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar showCategories={false} />
      <main className="px-4 py-8 mx-auto max-w-6xl">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 mb-5 text-sm font-semibold text-blue-700 hover:underline"
        >
          <FaArrowLeft /> Back
        </button>

        {loading ? (
          <div className="space-y-6 animate-pulse">
            <div className="h-80 bg-gray-200 rounded-2xl" />
            <div className="h-40 bg-gray-200 rounded-2xl" />
          </div>
        ) : errorMsg || !details ? (
          <ErrorState message={errorMsg || "Property not found"} onRetry={loadProperty} />
        ) : (
          <div className="space-y-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-blue-700 uppercase">
                  <span>{details.category}</span>
                  <span>·</span>
                  <span className="flex items-center gap-1 text-gray-600">
                    <FaMapMarkerAlt className="text-red-500" />
                    {details.landMark}, {details.city}
                  </span>
                </div>
                <h1 className="mt-1 text-2xl font-extrabold text-gray-900 md:text-4xl">
                  {details.title}
                </h1>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-full">
                  <FaStar className="text-amber-500" />
                  <span className="text-sm font-bold text-gray-800">
                    {details.ratingsCount > 0 ? Number(details.ratingsAverage).toFixed(1) : "New"}
                  </span>
                  <span className="text-xs text-gray-500">({details.ratingsCount || 0})</span>
                </div>

                <button
                  type="button"
                  onClick={() => toggleFavorite(details._id)}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-white border border-gray-300 rounded-full hover:bg-gray-50"
                >
                  {isLiked ? <FaHeart className="text-red-500" /> : <FaRegHeart />}
                  <span>{isLiked ? "Saved" : "Save"}</span>
                </button>
              </div>
            </div>

            <div id="gallery" aria-label="Property Photo Gallery" className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="overflow-hidden md:col-span-2 rounded-2xl shadow">
                <img
                  src={details.image1}
                  alt={details.title}
                  className="object-cover w-full h-72 md:h-96"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-1">
                <img
                  src={details.image2}
                  alt={`${details.title} 2`}
                  className="object-cover w-full h-36 md:h-[186px] rounded-2xl shadow"
                />
                <img
                  src={details.image3}
                  alt={`${details.title} 3`}
                  className="object-cover w-full h-36 md:h-[186px] rounded-2xl shadow"
                />
              </div>
            </div>

            <nav aria-label="Property media sections" className="flex flex-wrap gap-2">
              <a
                href="#gallery"
                className="px-3.5 py-1.5 text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-full hover:bg-gray-100"
              >
                Photos (3)
              </a>
              <a
                href="#tour-360"
                className="px-3.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-full hover:bg-blue-100"
              >
                360° Tour ({details.virtualTours?.length || 0})
              </a>
              <a
                href="#showcase-video"
                className="px-3.5 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-full hover:bg-indigo-100"
              >
                Video ({details.propertyVideo?.url ? "1" : "0"})
              </a>
              <a
                href="#reviews"
                className="px-3.5 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-full hover:bg-amber-100"
              >
                Reviews ({details.ratingsCount || 0})
              </a>
            </nav>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <div className="p-6 bg-white border border-gray-200 shadow-sm rounded-2xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-gray-100">
                    <div>
                      <p className="text-sm text-gray-500">Hosted by</p>
                      <p className="font-bold text-gray-800">{details.host?.name || "Host"}</p>
                    </div>
                    <div className="flex flex-wrap gap-4 text-sm text-gray-700">
                      <span className="flex items-center gap-1.5">
                        <FaUsers className="text-blue-600" /> {details.maxGuests} Guests
                      </span>
                      <span className="flex items-center gap-1.5">
                        <FaBed className="text-blue-600" /> {details.bedrooms} Bedrooms
                      </span>
                      <span className="flex items-center gap-1.5">
                        <FaBath className="text-blue-600" /> {details.bathrooms} Bathrooms
                      </span>
                    </div>
                  </div>

                  <div>
                    <h2 className="text-lg font-bold text-gray-800">About this property</h2>
                    <p className="mt-2 text-sm leading-relaxed text-gray-700 whitespace-pre-line">
                      {details.description}
                    </p>
                  </div>

                  {details.amenities?.length > 0 && (
                    <div>
                      <h3 className="mb-2 text-sm font-bold text-gray-800">Amenities</h3>
                      <div className="flex flex-wrap gap-2">
                        {details.amenities.map((a) => (
                          <span
                            key={a}
                            className="px-3 py-1 text-xs font-medium text-blue-800 capitalize rounded-full bg-blue-50"
                          >
                            {a}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 pt-3 text-xs text-gray-600 border-t border-gray-100 sm:grid-cols-3">
                    <div>
                      <span className="font-semibold text-gray-800">Cancellation:</span>{" "}
                      <span className="capitalize">{details.cancellationPolicy}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-gray-800">Booking Mode:</span>{" "}
                      <span className="capitalize">{details.bookingMode}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-gray-800">Min Stay:</span>{" "}
                      {details.pricingModel === "monthly"
                        ? `${details.minStayMonths || 1} month(s)`
                        : `${details.minStayNights || 1} night(s)`}
                    </div>
                  </div>
                </div>

                {unavailableDates.length > 0 && (
                  <div className="p-5 bg-white border border-gray-200 shadow-sm rounded-2xl">
                    <h3 className="mb-3 text-sm font-bold text-gray-800">
                      Currently Booked / Unavailable Ranges
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {unavailableDates.map((range, idx) => (
                        <span
                          key={idx}
                          className="px-3 py-1 text-xs font-medium text-red-700 border border-red-200 rounded-full bg-red-50"
                        >
                          {new Date(range.startDate).toLocaleDateString()} –{" "}
                          {new Date(range.endDate).toLocaleDateString()} ({range.type})
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <section id="tour-360" className="p-6 bg-white border border-gray-200 shadow-sm rounded-2xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
                    <h2 className="text-xl font-bold text-gray-800">360° Virtual Tour</h2>
                    {details.virtualTours?.length > 0 && (
                      <span className="px-3 py-1 text-xs font-semibold text-blue-700 bg-blue-50 rounded-full">
                        {details.virtualTours.length} Interactive Room(s)
                      </span>
                    )}
                  </div>
                  <Suspense
                    fallback={
                      <div className="h-[300px] bg-slate-100 animate-pulse rounded-2xl flex items-center justify-center text-sm text-gray-500">
                        Loading 360° Virtual Tour...
                      </div>
                    }
                  >
                    <PanoramaViewer scenes={details.virtualTours || []} />
                  </Suspense>
                </section>

                <div id="showcase-video">
                  <PropertyVideoSection
                    video={details.propertyVideo}
                    fallbackPoster={details.image1}
                  />
                </div>

                <div id="reviews">
                  <ReviewSection
                    listingId={details._id}
                    reviews={reviews}
                    ratingsAverage={details.ratingsAverage}
                    ratingsCount={details.ratingsCount}
                    onReviewChanged={loadProperty}
                  />
                </div>
              </div>

              <div>
                {isHostOwner ? (
                  <div className="p-6 space-y-4 bg-white border border-gray-200 shadow-lg rounded-2xl">
                    <h3 className="text-lg font-bold text-gray-800">Host Controls</h3>
                    <p className="text-xs text-gray-500">
                      Manage listing details, photos, reservations, and blocked dates.
                    </p>
                    <button
                      type="button"
                      onClick={() => setUpdatePop(true)}
                      className="flex items-center justify-center w-full gap-2 py-2.5 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700"
                    >
                      <FaEdit /> Edit Listing
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate("/host/dashboard")}
                      className="w-full py-2.5 text-sm font-semibold text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
                    >
                      Open Host Dashboard
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDeleteModal(true)}
                      className="flex items-center justify-center w-full gap-2 py-2.5 text-sm font-bold text-white bg-red-600 rounded-xl hover:bg-red-700"
                    >
                      <FaTrash /> Delete Listing
                    </button>
                  </div>
                ) : (
                  <Booking
                    listing={details}
                    onAuthRequired={() => {
                      if (!UserData) {
                        toast.error("Please log in to reserve this stay");
                        navigate("/login", { state: { from: { pathname: `/properties/${id}` } } });
                        return true;
                      }
                      return false;
                    }}
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      <EditingCard updatePopup={updatePopup} setUpdatePop={setUpdatePop} onUpdated={loadProperty} />

      <ConfirmModal
        open={showDeleteModal}
        title="Delete Property?"
        message="This permanently removes your property listing. Listings with active reservations cannot be deleted."
        confirmLabel="Yes, Delete"
        loading={deleting}
        onConfirm={handleDeleteListing}
        onCancel={() => setShowDeleteModal(false)}
      />
    </div>
  );
}
