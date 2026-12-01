import { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaHeart,
  FaRegHeart,
  FaStar,
  FaMapMarkerAlt,
  FaChevronLeft,
  FaChevronRight,
  FaUsers,
  FaBed,
  FaCube,
  FaVideo,
} from "react-icons/fa";
import { userDataContext } from "../context/contexts";

export default function Card({ listing }) {
  const navigate = useNavigate();
  const { favoriteIds, toggleFavorite } = useContext(userDataContext) || {};
  const [currentImage, setCurrentImage] = useState(0);

  if (!listing) return null;

  const images = [listing.image1, listing.image2, listing.image3].filter(Boolean);
  const isLiked =
    favoriteIds instanceof Set ? favoriteIds.has(String(listing._id)) : false;
  const has360 = Array.isArray(listing.virtualTours) && listing.virtualTours.length > 0;
  const hasVideo = Boolean(listing.propertyVideo?.url);

  const nextImage = (e) => {
    e.stopPropagation();
    setCurrentImage((prev) => (prev + 1) % images.length);
  };

  const prevImage = (e) => {
    e.stopPropagation();
    setCurrentImage((prev) => (prev - 1 + images.length) % images.length);
  };

  const renderPrice = () => {
    if (listing.pricingModel === "monthly") {
      return (
        <div>
          <span className="text-lg font-bold text-gray-900">
            ₹{Number(listing.rentPerMonth || listing.rent || 0).toLocaleString()}
          </span>
          <span className="text-xs font-medium text-gray-500"> /month</span>
        </div>
      );
    }
    if (listing.pricingModel === "both") {
      return (
        <div>
          <span className="text-lg font-bold text-gray-900">
            ₹{Number(listing.rentPerNight || 0).toLocaleString()}
          </span>
          <span className="text-xs font-medium text-gray-500"> /night</span>
          <span className="block text-[11px] text-blue-600 font-medium">
            or ₹{Number(listing.rentPerMonth || 0).toLocaleString()} /month
          </span>
        </div>
      );
    }
    return (
      <div>
        <span className="text-lg font-bold text-gray-900">
          ₹{Number(listing.rentPerNight || listing.rent || 0).toLocaleString()}
        </span>
        <span className="text-xs font-medium text-gray-500"> /night</span>
      </div>
    );
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          navigate(`/properties/${listing._id}`);
        }
      }}
      className="group w-full max-w-[360px] bg-white rounded-2xl shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden cursor-pointer border border-gray-100 flex flex-col"
      onClick={() => navigate(`/properties/${listing._id}`)}
    >
      <div className="relative h-56 overflow-hidden bg-gray-100">
        <img
          src={images[currentImage]}
          alt={listing.title}
          loading="lazy"
          className="object-cover w-full h-full transition-transform duration-500 group-hover:scale-105"
        />

        <div className="absolute flex flex-wrap items-center gap-1.5 top-3 left-3 pr-12">
          <span className="px-2.5 py-1 text-[11px] font-semibold text-white uppercase rounded-full bg-black/65 backdrop-blur-sm">
            {listing.category}
          </span>
          {has360 && (
            <span className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold text-cyan-100 rounded-full bg-blue-900/80 backdrop-blur-sm">
              <FaCube className="w-2.5 h-2.5" /> 360°
            </span>
          )}
          {hasVideo && (
            <span className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold text-indigo-100 rounded-full bg-indigo-900/80 backdrop-blur-sm">
              <FaVideo className="w-2.5 h-2.5" /> Video
            </span>
          )}
        </div>

        {images.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={prevImage}
              className="absolute p-1.5 transition-opacity -translate-y-1/2 rounded-full opacity-0 left-2 top-1/2 bg-white/90 hover:bg-white shadow group-hover:opacity-100"
            >
              <FaChevronLeft className="w-3 h-3 text-gray-700" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={nextImage}
              className="absolute p-1.5 transition-opacity -translate-y-1/2 rounded-full opacity-0 right-2 top-1/2 bg-white/90 hover:bg-white shadow group-hover:opacity-100"
            >
              <FaChevronRight className="w-3 h-3 text-gray-700" />
            </button>
            <div className="absolute px-2.5 py-0.5 text-[11px] font-medium text-white -translate-x-1/2 rounded-full bottom-2 left-1/2 bg-black/60">
              {currentImage + 1} / {images.length}
            </div>
          </>
        )}

        <button
          type="button"
          aria-label={isLiked ? "Remove from wishlist" : "Save to wishlist"}
          onClick={(e) => {
            e.stopPropagation();
            toggleFavorite(listing._id);
          }}
          className="absolute p-2 transition-transform rounded-full shadow top-3 right-3 bg-white/90 hover:scale-110"
        >
          {isLiked ? (
            <FaHeart className="w-4 h-4 text-red-500" />
          ) : (
            <FaRegHeart className="w-4 h-4 text-gray-700" />
          )}
        </button>
      </div>

      <div className="flex flex-col justify-between flex-1 p-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-gray-500">
            <FaMapMarkerAlt className="flex-shrink-0 w-3 h-3 text-red-400" />
            <span className="font-medium truncate">
              {listing.landMark}, {listing.city}
            </span>
          </div>
          <h3 className="mt-1 text-base font-bold text-gray-800 line-clamp-1">
            {listing.title}
          </h3>
          <div className="flex items-center gap-3 mt-2 text-xs text-gray-500">
            <span className="flex items-center gap-1">
              <FaUsers /> {listing.maxGuests || 2} guests
            </span>
            <span className="flex items-center gap-1">
              <FaBed /> {listing.bedrooms ?? 1} bd
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 mt-3 border-t border-gray-100">
          {renderPrice()}

          <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200/60">
            <FaStar className="w-3 h-3 text-amber-500" />
            <span className="text-xs font-bold text-gray-800">
              {listing.ratingsCount > 0 ? Number(listing.ratingsAverage).toFixed(1) : "New"}
            </span>
            {listing.ratingsCount > 0 && (
              <span className="text-[11px] text-gray-500">({listing.ratingsCount})</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
