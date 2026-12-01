import { useContext, useState } from "react";
import toast from "react-hot-toast";
import { RxCross1 } from "react-icons/rx";
import { FaCheckCircle } from "react-icons/fa";
import { MdUpload } from "react-icons/md";
import axiosClient, { getApiErrorMessage } from "../api/axiosClient";
import { ListingDataContext } from "../context/contexts";
import TourManager from "./tour360/TourManager";
import VideoManager from "./tour360/VideoManager";

const CATEGORIES = [
  "villa",
  "farmHouse",
  "poolHouse",
  "rooms",
  "apartment",
  "pg",
  "cabin",
  "shop",
];

const AMENITIES = ["wifi", "kitchen", "ac", "parking", "pool", "workspace", "laundry"];

function EditingCardForm({ cardDetails, setUpdatePop, onUpdated }) {
  const { setCardDetails, updating, setUpdating, getListing } = useContext(ListingDataContext);

  const [title, setTitle] = useState(cardDetails.title || "");
  const [description, setDescription] = useState(cardDetails.description || "");
  const [category, setCategory] = useState(cardDetails.category || "apartment");
  const [pricingModel, setPricingModel] = useState(cardDetails.pricingModel || "nightly");
  const [rentPerNight, setRentPerNight] = useState(cardDetails.rentPerNight || cardDetails.rent || "");
  const [rentPerMonth, setRentPerMonth] = useState(cardDetails.rentPerMonth || "");
  const [weeklyDiscountPercent] = useState(cardDetails.weeklyDiscountPercent || 0);
  const [monthlyDiscountPercent] = useState(cardDetails.monthlyDiscountPercent || 0);
  const [securityDeposit] = useState(cardDetails.securityDeposit || 0);
  const [maxGuests, setMaxGuests] = useState(cardDetails.maxGuests || 2);
  const [showMediaManagers, setShowMediaManagers] = useState(false);
  const [bedrooms, setBedrooms] = useState(cardDetails.bedrooms ?? 1);
  const [bathrooms, setBathrooms] = useState(cardDetails.bathrooms ?? 1);
  const [amenities, setAmenities] = useState(cardDetails.amenities || []);
  const [bookingMode, setBookingMode] = useState(cardDetails.bookingMode || "instant");
  const [cancellationPolicy, setCancellationPolicy] = useState(
    cardDetails.cancellationPolicy || "flexible",
  );
  const [city, setCity] = useState(cardDetails.city || "");
  const [landMark, setLandMark] = useState(cardDetails.landMark || "");

  const [previews, setPreviews] = useState({ image1: null, image2: null, image3: null });
  const [files, setFiles] = useState({ image1: null, image2: null, image3: null });

  const handleImagePick = (key, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Only JPG, PNG, and WEBP images are allowed");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Each photo must be under 5MB");
      return;
    }
    setFiles((prev) => ({ ...prev, [key]: file }));
    setPreviews((prev) => ({ ...prev, [key]: URL.createObjectURL(file) }));
  };

  const toggleAmenity = (item) => {
    setAmenities((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item],
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setUpdating(true);
    try {
      const formData = new FormData();
      formData.append("title", title);
      formData.append("description", description);
      formData.append("category", category);
      formData.append("pricingModel", pricingModel);
      if (pricingModel === "nightly" || pricingModel === "both") {
        formData.append("rentPerNight", String(rentPerNight));
      }
      if (pricingModel === "monthly" || pricingModel === "both") {
        formData.append("rentPerMonth", String(rentPerMonth));
      }
      formData.append("weeklyDiscountPercent", String(weeklyDiscountPercent || 0));
      formData.append("monthlyDiscountPercent", String(monthlyDiscountPercent || 0));
      formData.append("securityDeposit", String(securityDeposit || 0));
      formData.append("maxGuests", String(maxGuests));
      formData.append("bedrooms", String(bedrooms));
      formData.append("bathrooms", String(bathrooms));
      formData.append("amenities", JSON.stringify(amenities));
      formData.append("bookingMode", bookingMode);
      formData.append("cancellationPolicy", cancellationPolicy);
      formData.append("city", city);
      formData.append("landMark", landMark);

      if (files.image1) formData.append("image1", files.image1);
      if (files.image2) formData.append("image2", files.image2);
      if (files.image3) formData.append("image3", files.image3);

      const res = await axiosClient.patch(`/listings/${cardDetails._id}`, formData);
      setCardDetails(res.data);
      toast.success("Listing updated");
      setUpdatePop(false);
      await getListing();
      if (onUpdated) onUpdated(res.data);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to update listing"));
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center p-4 overflow-y-auto bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-4xl my-6 overflow-hidden bg-white shadow-2xl rounded-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-xl font-bold text-gray-800">Edit Property</h2>
          <button
            type="button"
            onClick={() => setUpdatePop(false)}
            className="p-2 text-gray-600 rounded-full hover:bg-gray-100"
            aria-label="Close edit modal"
          >
            <RxCross1 />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="block mb-1 text-xs font-semibold text-gray-700">Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block mb-1 text-xs font-semibold text-gray-700">Description *</label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
              />
            </div>

            <div>
              <label className="block mb-1 text-xs font-semibold text-gray-700">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block mb-1 text-xs font-semibold text-gray-700">Pricing Model *</label>
              <select
                value={pricingModel}
                onChange={(e) => setPricingModel(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
              >
                <option value="nightly">Nightly (Short-Term)</option>
                <option value="monthly">Monthly (Long-Term)</option>
                <option value="both">Both Nightly & Monthly</option>
              </select>
            </div>

            {(pricingModel === "nightly" || pricingModel === "both") && (
              <div>
                <label className="block mb-1 text-xs font-semibold text-gray-700">
                  Rent per Night (₹) *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={rentPerNight}
                  onChange={(e) => setRentPerNight(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                />
              </div>
            )}

            {(pricingModel === "monthly" || pricingModel === "both") && (
              <div>
                <label className="block mb-1 text-xs font-semibold text-gray-700">
                  Rent per Month (₹) *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={rentPerMonth}
                  onChange={(e) => setRentPerMonth(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                />
              </div>
            )}

            <div>
              <label className="block mb-1 text-xs font-semibold text-gray-700">City *</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
              />
            </div>

            <div>
              <label className="block mb-1 text-xs font-semibold text-gray-700">Landmark *</label>
              <input
                type="text"
                required
                value={landMark}
                onChange={(e) => setLandMark(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block mb-1 text-xs font-semibold text-gray-700">Guests</label>
                <input
                  type="number"
                  min={1}
                  value={maxGuests}
                  onChange={(e) => setMaxGuests(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block mb-1 text-xs font-semibold text-gray-700">Bedrooms</label>
                <input
                  type="number"
                  min={0}
                  value={bedrooms}
                  onChange={(e) => setBedrooms(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block mb-1 text-xs font-semibold text-gray-700">Bathrooms</label>
                <input
                  type="number"
                  min={0}
                  value={bathrooms}
                  onChange={(e) => setBathrooms(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block mb-1 text-xs font-semibold text-gray-700">Booking Mode</label>
                <select
                  value={bookingMode}
                  onChange={(e) => setBookingMode(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                >
                  <option value="instant">Instant Book</option>
                  <option value="request">Host Approval</option>
                </select>
              </div>
              <div>
                <label className="block mb-1 text-xs font-semibold text-gray-700">
                  Cancellation Policy
                </label>
                <select
                  value={cancellationPolicy}
                  onChange={(e) => setCancellationPolicy(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                >
                  <option value="flexible">Flexible</option>
                  <option value="moderate">Moderate</option>
                  <option value="strict">Strict</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-gray-700">Amenities</p>
            <div className="flex flex-wrap gap-2">
              {AMENITY_CHOICES(amenities, toggleAmenity)}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-gray-700">
              Standard Property Photos (All 3 required; click a photo to replace)
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {["image1", "image2", "image3"].map((key, idx) => (
                <label
                  key={key}
                  className="relative block overflow-hidden border border-gray-200 cursor-pointer h-36 rounded-xl group"
                >
                  <img
                    src={previews[key] || cardDetails?.[key]}
                    alt={`Photo ${idx + 1}`}
                    className="object-cover w-full h-full"
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-white transition-opacity opacity-0 bg-black/50 group-hover:opacity-100">
                    <MdUpload className="w-6 h-6" />
                    <span className="text-xs font-semibold">Replace Photo {idx + 1}</span>
                  </div>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleImagePick(key, e)}
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setShowMediaManagers((prev) => !prev)}
              className="px-4 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-xl hover:bg-blue-100"
            >
              {showMediaManagers ? "Hide 360° Tours & Video" : "Manage 360° Tours & Video"}
            </button>
            <div className="flex items-center gap-3 ml-auto">
              <button
                type="button"
                onClick={() => setUpdatePop(false)}
                className="px-5 py-2.5 text-sm font-semibold text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updating}
                className="flex items-center gap-2 px-6 py-2.5 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700 disabled:bg-blue-400"
              >
                <FaCheckCircle />
                <span>{updating ? "Saving..." : "Save Changes"}</span>
              </button>
            </div>
          </div>
        </form>
        {showMediaManagers && (
          <div className="px-6 pb-6 space-y-5 border-t border-gray-100 pt-5 bg-gray-50/40">
            <TourManager
              listingId={cardDetails._id}
              scenes={cardDetails.virtualTours || []}
              onUpdated={(virtualTours) => {
                const updated = { ...cardDetails, virtualTours };
                setCardDetails(updated);
                onUpdated?.(updated);
              }}
            />
            <VideoManager
              listingId={cardDetails._id}
              video={cardDetails.propertyVideo}
              onUpdated={(propertyVideo) => {
                const updated = { ...cardDetails, propertyVideo };
                setCardDetails(updated);
                onUpdated?.(updated);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

const AMENITY_CHOICES = (amenities, toggleAmenity) =>
  AMENITIES.map((a) => (
    <button
      key={a}
      type="button"
      onClick={() => toggleAmenity(a)}
      className={`px-3 py-1 text-xs font-medium capitalize rounded-full border ${
        amenities.includes(a)
          ? "bg-blue-600 text-white border-blue-600"
          : "bg-gray-50 text-gray-700 border-gray-200"
      }`}
    >
      {a}
    </button>
  ));

export default function EditingCard({ updatePopup, setUpdatePop, onUpdated }) {
  const { cardDetails } = useContext(ListingDataContext);
  if (!updatePopup || !cardDetails) return null;
  return (
    <EditingCardForm
      key={cardDetails._id}
      cardDetails={cardDetails}
      setUpdatePop={setUpdatePop}
      onUpdated={onUpdated}
    />
  );
}
