import { useCallback, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import axiosClient, { getApiErrorMessage } from "../api/axiosClient";
import { ListingDataContext, userDataContext } from "./contexts";
import { uploadPanoramaScenesToListing } from "../utils/tourUpload";

const INITIAL_FILTERS = {
  search: "",
  city: "",
  category: "trending",
  pricingModel: "",
  minPrice: "",
  maxPrice: "",
  guests: "",
  bedrooms: "",
  amenities: [],
  checkIn: "",
  checkOut: "",
  sort: "newest",
  page: 1,
  limit: 12,
};

const buildQueryParams = (active) => {
  const params = {};
  if (active.search) params.search = active.search;
  if (active.city) params.city = active.city;
  if (active.category && active.category !== "trending" && active.category !== "all") {
    params.category = active.category;
  }
  if (active.pricingModel) params.pricingModel = active.pricingModel;
  if (active.minPrice) params.minPrice = active.minPrice;
  if (active.maxPrice) params.maxPrice = active.maxPrice;
  if (active.guests) params.guests = active.guests;
  if (active.bedrooms) params.bedrooms = active.bedrooms;
  if (active.amenities?.length) params.amenities = active.amenities.join(",");
  if (active.checkIn && active.checkOut) {
    params.checkIn = active.checkIn;
    params.checkOut = active.checkOut;
  }
  if (active.sort) params.sort = active.sort;
  params.page = active.page || 1;
  params.limit = active.limit || 12;
  return params;
};

export default function ListingContext({ children }) {
  const navigate = useNavigate();
  const { getCurrentUser } = useContext(userDataContext);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pricingModel, setPricingModel] = useState("nightly");
  const [rent, setRent] = useState("");
  const [rentPerNight, setRentPerNight] = useState("");
  const [rentPerMonth, setRentPerMonth] = useState("");
  const [minStayNights, setMinStayNights] = useState(1);
  const [minStayMonths, setMinStayMonths] = useState(1);
  const [weeklyDiscountPercent, setWeeklyDiscountPercent] = useState(0);
  const [monthlyDiscountPercent, setMonthlyDiscountPercent] = useState(0);
  const [securityDeposit, setSecurityDeposit] = useState(0);
  const [city, setCity] = useState("");
  const [landMark, setLandMark] = useState("");
  const [category, setCategory] = useState("");
  const [maxGuests, setMaxGuests] = useState(2);
  const [bedrooms, setBedrooms] = useState(1);
  const [bathrooms, setBathrooms] = useState(1);
  const [amenities, setAmenities] = useState([]);
  const [bookingMode, setBookingMode] = useState("instant");
  const [cancellationPolicy, setCancellationPolicy] = useState("flexible");

  const [frontendimage1, setfrontendImage1] = useState(null);
  const [frontendimage2, setfrontendImage2] = useState(null);
  const [frontendimage3, setfrontendImage3] = useState(null);

  const [backendimage1, setbackendImage1] = useState(null);
  const [backendimage2, setbackendImage2] = useState(null);
  const [backendimage3, setbackendImage3] = useState(null);

  const [draftTourScenes, setDraftTourScenes] = useState([]);
  const [createdListingId, setCreatedListingId] = useState(null);
  const [tourUploadProgress, setTourUploadProgress] = useState(0);
  const [tourUploadError, setTourUploadError] = useState("");

  const [adding, setadding] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [listingdata, setlistingdata] = useState([]);
  const [newlistingdata, setnewlistingdata] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [loadingListings, setLoadingListings] = useState(true);
  const [listingsError, setListingsError] = useState("");
  const [cardDetails, setCardDetails] = useState(null);

  const resetListingForm = () => {
    setTitle("");
    setDescription("");
    setPricingModel("nightly");
    setRent("");
    setRentPerNight("");
    setRentPerMonth("");
    setMinStayNights(1);
    setMinStayMonths(1);
    setWeeklyDiscountPercent(0);
    setMonthlyDiscountPercent(0);
    setSecurityDeposit(0);
    setCity("");
    setLandMark("");
    setCategory("");
    setMaxGuests(2);
    setBedrooms(1);
    setBathrooms(1);
    setAmenities([]);
    setBookingMode("instant");
    setCancellationPolicy("flexible");
    setfrontendImage1(null);
    setfrontendImage2(null);
    setfrontendImage3(null);
    setbackendImage1(null);
    setbackendImage2(null);
    setbackendImage3(null);
    draftTourScenes.forEach((scene) => {
      if (scene?.previewUrl && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(scene.previewUrl);
      }
    });
    setDraftTourScenes([]);
    setCreatedListingId(null);
    setTourUploadProgress(0);
    setTourUploadError("");
  };

  const getListing = useCallback(
    async (overrideFilters = null) => {
      const active = overrideFilters || filters;
      setLoadingListings(true);
      setListingsError("");
      try {
        const result = await axiosClient.get("/listings", { params: buildQueryParams(active) });
        setlistingdata(result.data.items || []);
        setnewlistingdata(result.data.items || []);
        setPagination(result.data.pagination || { page: 1, limit: 12, total: 0, totalPages: 1 });
      } catch (error) {
        setListingsError(getApiErrorMessage(error, "Failed to load properties"));
      } finally {
        setLoadingListings(false);
      }
    },
    [filters],
  );

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => {
        if (!active) return null;
        setLoadingListings(true);
        setListingsError("");
        return axiosClient.get("/listings", { params: buildQueryParams(filters) });
      })
      .then((result) => {
        if (!active || !result) return;
        setlistingdata(result.data.items || []);
        setnewlistingdata(result.data.items || []);
        setPagination(result.data.pagination || { page: 1, limit: 12, total: 0, totalPages: 1 });
      })
      .catch((error) => {
        if (active) setListingsError(getApiErrorMessage(error, "Failed to load properties"));
      })
      .finally(() => {
        if (active) setLoadingListings(false);
      });

    return () => {
      active = false;
    };
  }, [filters]);

  const updateFilters = (patch) => {
    setFilters((prev) => ({
      ...prev,
      ...patch,
      page: patch.page !== undefined ? patch.page : 1,
    }));
  };

  const clearFilters = () => {
    setFilters(INITIAL_FILTERS);
  };

  const handleaddListing = async () => {
    let targetListingId = createdListingId;

    if (!targetListingId) {
      if (!backendimage1 || !backendimage2 || !backendimage3) {
        toast.error("Please upload all 3 mandatory property photos");
        return;
      }

      try {
        setadding(true);
        setTourUploadError("");
        const formData = new FormData();
        formData.append("title", title);
        formData.append("description", description);
        formData.append("pricingModel", pricingModel);
        if (pricingModel === "nightly" || pricingModel === "both") {
          formData.append("rentPerNight", rentPerNight || rent);
        }
        if (pricingModel === "monthly" || pricingModel === "both") {
          formData.append("rentPerMonth", rentPerMonth || rent);
        }
        formData.append("minStayNights", String(minStayNights));
        formData.append("minStayMonths", String(minStayMonths));
        formData.append("weeklyDiscountPercent", String(weeklyDiscountPercent || 0));
        formData.append("monthlyDiscountPercent", String(monthlyDiscountPercent || 0));
        formData.append("securityDeposit", String(securityDeposit || 0));
        formData.append("city", city);
        formData.append("landMark", landMark);
        formData.append("category", category);
        formData.append("maxGuests", String(maxGuests));
        formData.append("bedrooms", String(bedrooms));
        formData.append("bathrooms", String(bathrooms));
        formData.append("amenities", JSON.stringify(amenities));
        formData.append("bookingMode", bookingMode);
        formData.append("cancellationPolicy", cancellationPolicy);

        formData.append("image1", backendimage1);
        formData.append("image2", backendimage2);
        formData.append("image3", backendimage3);

        const res = await axiosClient.post("/listings", formData);
        targetListingId = res.data._id;
        setCreatedListingId(targetListingId);
        await Promise.all([getCurrentUser(), getListing(filters)]);
      } catch (error) {
        toast.error(getApiErrorMessage(error, "Failed to publish property"));
        setadding(false);
        return;
      }
    } else {
      setadding(true);
      setTourUploadError("");
    }

    if (draftTourScenes.length > 0) {
      try {
        setTourUploadProgress(0);
        await uploadPanoramaScenesToListing({
          listingId: targetListingId,
          files: draftTourScenes.map((s) => s.file),
          roomNames: draftTourScenes.map((s) => s.roomName),
          descriptions: draftTourScenes.map((s) => s.description),
          onProgress: setTourUploadProgress,
        });
        await Promise.all([getCurrentUser(), getListing(filters)]);
        toast.success("Property & 360° virtual tour published successfully");
        resetListingForm();
        navigate(`/properties/${targetListingId}`);
      } catch (error) {
        const message = getApiErrorMessage(
          error,
          "360° panorama upload failed, though your property listing is already saved",
        );
        setTourUploadError(message);
        toast.error(message);
      } finally {
        setadding(false);
        setTourUploadProgress(0);
      }
      return;
    }

    toast.success("Property listed successfully");
    resetListingForm();
    navigate(`/properties/${targetListingId}`);
    setadding(false);
  };

  const skipTourUploadAndViewProperty = () => {
    if (!createdListingId) return;
    const id = createdListingId;
    resetListingForm();
    navigate(`/properties/${id}`);
  };

  const handleViewCard = (id) => {
    navigate(`/properties/${id}`);
  };

  const value = {
    title,
    setTitle,
    description,
    setDescription,
    pricingModel,
    setPricingModel,
    rent,
    setRent,
    rentPerNight,
    setRentPerNight,
    rentPerMonth,
    setRentPerMonth,
    minStayNights,
    setMinStayNights,
    minStayMonths,
    setMinStayMonths,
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
    category,
    setCategory,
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
    draftTourScenes,
    setDraftTourScenes,
    createdListingId,
    tourUploadProgress,
    tourUploadError,
    skipTourUploadAndViewProperty,
    handleaddListing,
    adding,
    setadding,
    listingdata,
    setlistingdata,
    newlistingdata,
    setnewlistingdata,
    pagination,
    filters,
    updateFilters,
    clearFilters,
    loadingListings,
    listingsError,
    handleViewCard,
    cardDetails,
    setCardDetails,
    updating,
    setUpdating,
    deleting,
    setDeleting,
    getListing,
    resetListingForm,
  };

  return (
    <ListingDataContext.Provider value={value}>{children}</ListingDataContext.Provider>
  );
}
