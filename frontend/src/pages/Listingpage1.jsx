import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { FaArrowLeftLong } from "react-icons/fa6";
import { FaTrash } from "react-icons/fa";
import { MdUpload } from "react-icons/md";
import Navbar from "../components/Navbar";
import { ListingDataContext } from "../context/contexts";

const AMENITY_CHOICES = ["wifi", "kitchen", "ac", "parking", "pool", "workspace", "laundry"];

const Listingpage1 = () => {
  const navigate = useNavigate();
  const {
    title,
    setTitle,
    description,
    setDescription,
    pricingModel,
    setPricingModel,
    rentPerNight,
    setRentPerNight,
    rentPerMonth,
    setRentPerMonth,
    weeklyDiscountPercent,
    setWeeklyDiscountPercent,
    monthlyDiscountPercent,
    setMonthlyDiscountPercent,
    securityDeposit,
    setSecurityDeposit,
    city,
    setCity,
    landMark,
    setLandMark,
    maxGuests,
    setMaxGuests,
    bedrooms,
    setBedrooms,
    bathrooms,
    setBathrooms,
    amenities,
    setAmenities,
    bookingMode,
    setBookingMode,
    cancellationPolicy,
    setCancellationPolicy,
    frontendimage1,
    setfrontendImage1,
    frontendimage2,
    setfrontendImage2,
    frontendimage3,
    setfrontendImage3,
    backendimage1,
    setbackendImage1,
    backendimage2,
    setbackendImage2,
    backendimage3,
    setbackendImage3,
  } = useContext(ListingDataContext);

  const handlePhotoSelect = (e, setBackend, setFrontend) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Only JPG, PNG, and WEBP images are allowed");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Each photo must be smaller than 5MB");
      return;
    }
    setBackend(file);
    setFrontend(URL.createObjectURL(file));
  };

  const toggleAmenity = (item) => {
    setAmenities((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item],
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title || !description || !city || !landMark) {
      toast.error("Please fill all required text fields");
      return;
    }
    if ((pricingModel === "nightly" || pricingModel === "both") && !(Number(rentPerNight) > 0)) {
      toast.error("Please enter a valid nightly rent");
      return;
    }
    if ((pricingModel === "monthly" || pricingModel === "both") && !(Number(rentPerMonth) > 0)) {
      toast.error("Please enter a valid monthly rent");
      return;
    }
    if (!backendimage1 || !backendimage2 || !backendimage3) {
      toast.error("Please upload all 3 mandatory standard property photos");
      return;
    }
    navigate("/listingpage2");
  };

  const photoSlots = [
    {
      label: "Photo 1 (Cover) *",
      frontend: frontendimage1,
      setFrontend: setfrontendImage1,
      setBackend: setbackendImage1,
    },
    {
      label: "Photo 2 *",
      frontend: frontendimage2,
      setFrontend: setfrontendImage2,
      setBackend: setbackendImage2,
    },
    {
      label: "Photo 3 *",
      frontend: frontendimage3,
      setFrontend: setfrontendImage3,
      setBackend: setbackendImage3,
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      <Navbar showCategories={false} />
      <div className="max-w-4xl px-4 py-8 mx-auto">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="inline-flex items-center gap-2 mb-4 text-sm font-semibold text-blue-700 hover:underline"
        >
          <FaArrowLeftLong /> Back to Home
        </button>

        <div className="overflow-hidden bg-white shadow-xl rounded-3xl">
          <div className="h-2 bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600" />
          <form onSubmit={handleSubmit} className="p-6 space-y-6 md:p-8">
            <div>
              <h1 className="text-2xl font-bold text-gray-800 md:text-3xl">List Your Property</h1>
              <p className="text-sm text-gray-500">
                Step 1 of 3: Details, Pricing & Mandatory Standard Photos (Min 3)
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="block mb-1 text-xs font-semibold text-gray-700">
                  Property Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Sunset Villa near Anjuna Beach"
                  className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-xl"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block mb-1 text-xs font-semibold text-gray-700">
                  Description *
                </label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe space, neighborhood, and highlights..."
                  className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block mb-1 text-xs font-semibold text-gray-700">City *</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block mb-1 text-xs font-semibold text-gray-700">Landmark *</label>
                <input
                  type="text"
                  required
                  value={landMark}
                  onChange={(e) => setLandMark(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block mb-1 text-xs font-semibold text-gray-700">
                  Pricing Model *
                </label>
                <select
                  value={pricingModel}
                  onChange={(e) => setPricingModel(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-xl"
                >
                  <option value="nightly">Nightly (Short-Term Stays)</option>
                  <option value="monthly">Monthly (Long-Term Rentals)</option>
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
                    className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-xl"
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
                    className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-xl"
                  />
                </div>
              )}

              <div>
                <label className="block mb-1 text-xs font-semibold text-gray-700">
                  Weekly Discount (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={weeklyDiscountPercent}
                  onChange={(e) => setWeeklyDiscountPercent(Number(e.target.value))}
                  className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block mb-1 text-xs font-semibold text-gray-700">
                  Monthly Discount (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={monthlyDiscountPercent}
                  onChange={(e) => setMonthlyDiscountPercent(Number(e.target.value))}
                  className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-xl"
                />
              </div>

              {(pricingModel === "monthly" || pricingModel === "both") && (
                <div>
                  <label className="block mb-1 text-xs font-semibold text-gray-700">
                    Security Deposit (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={securityDeposit}
                    onChange={(e) => setSecurityDeposit(Number(e.target.value))}
                    className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-xl"
                  />
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block mb-1 text-xs font-semibold text-gray-700">Max Guests</label>
                  <input
                    type="number"
                    min={1}
                    value={maxGuests}
                    onChange={(e) => setMaxGuests(Number(e.target.value))}
                    className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block mb-1 text-xs font-semibold text-gray-700">Bedrooms</label>
                  <input
                    type="number"
                    min={0}
                    value={bedrooms}
                    onChange={(e) => setBedrooms(Number(e.target.value))}
                    className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block mb-1 text-xs font-semibold text-gray-700">Bathrooms</label>
                  <input
                    type="number"
                    min={0}
                    value={bathrooms}
                    onChange={(e) => setBathrooms(Number(e.target.value))}
                    className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block mb-1 text-xs font-semibold text-gray-700">Booking Mode</label>
                <select
                  value={bookingMode}
                  onChange={(e) => setBookingMode(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-xl"
                >
                  <option value="instant">Instant Booking</option>
                  <option value="request">Host Approval Required</option>
                </select>
              </div>

              <div>
                <label className="block mb-1 text-xs font-semibold text-gray-700">
                  Cancellation Policy
                </label>
                <select
                  value={cancellationPolicy}
                  onChange={(e) => setCancellationPolicy(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-xl"
                >
                  <option value="flexible">Flexible</option>
                  <option value="moderate">Moderate</option>
                  <option value="strict">Strict</option>
                </select>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-gray-700">Amenities</p>
              <div className="flex flex-wrap gap-2">
                {AMENITY_CHOICES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleAmenity(item)}
                    className={`px-3 py-1.5 text-xs font-medium capitalize rounded-full border ${
                      amenities.includes(item)
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-gray-50 text-gray-700 border-gray-300"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-bold text-gray-800">
                Mandatory Standard Property Photos (Minimum 3 Required)
              </p>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {photoSlots.map((slot, idx) => (
                  <div key={idx}>
                    <label className="block mb-1 text-xs font-semibold text-gray-700">
                      {slot.label}
                    </label>
                    {!slot.frontend ? (
                      <label className="flex flex-col items-center justify-center w-full h-40 border-2 border-gray-300 border-dashed cursor-pointer rounded-xl bg-gray-50 hover:border-blue-500">
                        <MdUpload className="w-8 h-8 text-gray-400" />
                        <span className="mt-1 text-xs text-gray-500">Upload JPG/PNG/WEBP</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => handlePhotoSelect(e, slot.setBackend, slot.setFrontend)}
                        />
                      </label>
                    ) : (
                      <div className="relative h-40">
                        <img
                          src={slot.frontend}
                          alt={`Preview ${idx + 1}`}
                          className="object-cover w-full h-full rounded-xl"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            slot.setFrontend(null);
                            slot.setBackend(null);
                          }}
                          className="absolute p-1.5 text-white bg-red-500 rounded-full top-2 right-2"
                          aria-label={`Remove photo ${idx + 1}`}
                        >
                          <FaTrash className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-blue-700">
                Optional 360° room panoramas can be attached in Step 3 right before publishing.
              </p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                className="flex-1 py-3 font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700"
              >
                Next: Select Category
              </button>
              <button
                type="button"
                onClick={() => navigate("/")}
                className="px-6 py-3 font-semibold text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Listingpage1;
