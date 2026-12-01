import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { FaArrowLeft, FaCheckCircle, FaExclamationTriangle, FaRedo } from "react-icons/fa";
import Navbar from "../components/Navbar";
import TourManager from "../components/tour360/TourManager";
import { ListingDataContext } from "../context/contexts";

export default function Listingpage3() {
  const navigate = useNavigate();
  const {
    title,
    description,
    pricingModel,
    rentPerNight,
    rentPerMonth,
    city,
    landMark,
    category,
    maxGuests,
    bedrooms,
    bathrooms,
    amenities,
    bookingMode,
    cancellationPolicy,
    frontendimage1,
    frontendimage2,
    frontendimage3,
    draftTourScenes = [],
    setDraftTourScenes,
    createdListingId,
    tourUploadProgress = 0,
    tourUploadError = "",
    skipTourUploadAndViewProperty,
    handleaddListing,
    adding,
  } = useContext(ListingDataContext);

  const hasPendingRetry = Boolean(createdListingId);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      <Navbar showCategories={false} />
      <div className="max-w-4xl px-4 py-8 mx-auto">
        <div className="mb-6 text-center">
          <h1 className="text-3xl font-bold text-gray-800">Review & Publish Listing</h1>
          <p className="mt-1 text-sm text-gray-600">
            Step 3 of 3: Confirm your 3 mandatory photos, optional 360° virtual tour, pricing, and policies
          </p>
        </div>

        <div className="p-6 space-y-6 bg-white shadow-xl rounded-3xl md:p-8">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <img src={frontendimage1} alt="Photo 1" className="object-cover w-full h-56 md:col-span-2 rounded-2xl" />
            <div className="grid grid-cols-2 gap-4 md:grid-cols-1">
              <img src={frontendimage2} alt="Photo 2" className="object-cover w-full h-26 md:h-[104px] rounded-2xl" />
              <img src={frontendimage3} alt="Photo 3" className="object-cover w-full h-26 md:h-[104px] rounded-2xl" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="p-4 border border-gray-200 rounded-xl">
              <p className="text-xs font-semibold text-gray-500 uppercase">Title</p>
              <p className="mt-1 font-bold text-gray-800">{title}</p>
            </div>
            <div className="p-4 border border-gray-200 rounded-xl">
              <p className="text-xs font-semibold text-gray-500 uppercase">Location & Category</p>
              <p className="mt-1 font-bold text-gray-800">
                {landMark}, {city} ({category})
              </p>
            </div>
            <div className="p-4 border border-gray-200 rounded-xl">
              <p className="text-xs font-semibold text-gray-500 uppercase">Pricing ({pricingModel})</p>
              <p className="mt-1 font-bold text-gray-800">
                {rentPerNight ? `₹${rentPerNight}/night ` : ""}
                {rentPerMonth ? `₹${rentPerMonth}/month` : ""}
              </p>
            </div>
            <div className="p-4 border border-gray-200 rounded-xl">
              <p className="text-xs font-semibold text-gray-500 uppercase">Capacity & Policy</p>
              <p className="mt-1 text-sm font-semibold text-gray-800">
                {maxGuests} guests · {bedrooms} bd · {bathrooms} ba · {bookingMode} · {cancellationPolicy}
              </p>
            </div>
            <div className="p-4 border border-gray-200 sm:col-span-2 rounded-xl">
              <p className="text-xs font-semibold text-gray-500 uppercase">Description</p>
              <p className="mt-1 text-sm text-gray-700">{description}</p>
              {amenities?.length > 0 && (
                <p className="mt-2 text-xs text-blue-700">Amenities: {amenities.join(", ")}</p>
              )}
            </div>
          </div>

          {typeof setDraftTourScenes === "function" && (
            <TourManager
              draftScenes={draftTourScenes}
              onDraftScenesChange={setDraftTourScenes}
              disabled={adding}
            />
          )}

          {adding && tourUploadProgress > 0 && (
            <div className="p-4 space-y-2 border border-blue-200 bg-blue-50 rounded-2xl">
              <p className="text-xs font-bold text-blue-800">
                Uploading 360° Virtual Tour Panoramas ({tourUploadProgress}%)...
              </p>
              <div className="w-full h-2 overflow-hidden bg-blue-200 rounded-full">
                <div
                  className="h-full bg-blue-600 transition-all"
                  style={{ width: `${tourUploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {hasPendingRetry && tourUploadError && (
            <div
              role="alert"
              className="p-4 space-y-2 border border-amber-300 bg-amber-50 rounded-2xl"
            >
              <div className="flex items-start gap-2.5 text-amber-900">
                <FaExclamationTriangle className="w-4 h-4 mt-0.5 text-amber-600 shrink-0" />
                <div className="text-xs space-y-1">
                  <p className="font-bold">
                    Property published successfully, but 360° panorama upload failed
                  </p>
                  <p>{tourUploadError}</p>
                  <p className="text-amber-800">
                    Retry uploading your selected panoramas below (no duplicate listing will be
                    created), or skip for now and add tours later from Host Dashboard.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            {!hasPendingRetry ? (
              <button
                type="button"
                disabled={adding}
                onClick={() => navigate("/listingpage2")}
                className="flex items-center gap-2 px-6 py-3 font-semibold text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 disabled:opacity-50"
              >
                <FaArrowLeft /> Back
              </button>
            ) : (
              <button
                type="button"
                disabled={adding}
                onClick={skipTourUploadAndViewProperty}
                className="px-5 py-3 text-sm font-semibold text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 disabled:opacity-50"
              >
                Skip 360° Tour & View Property
              </button>
            )}

            <button
              type="button"
              disabled={adding}
              onClick={handleaddListing}
              className={`flex items-center justify-center flex-1 gap-2 py-3 font-bold text-white rounded-xl ${
                hasPendingRetry
                  ? "bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400"
                  : "bg-green-600 hover:bg-green-700 disabled:bg-green-400"
              }`}
            >
              {hasPendingRetry ? <FaRedo /> : <FaCheckCircle />}
              <span>
                {adding
                  ? hasPendingRetry
                    ? "Retrying 360° Upload..."
                    : "Publishing..."
                  : hasPendingRetry
                    ? "Retry 360° Upload"
                    : draftTourScenes.length > 0
                      ? `Publish Listing & ${draftTourScenes.length} 360° Scene(s)`
                      : "Publish Listing"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
