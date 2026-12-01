import { useContext, useState } from "react";
import { FaFilter, FaTimes } from "react-icons/fa";
import { ListingDataContext } from "../../context/contexts";

const AMENITY_OPTIONS = ["wifi", "kitchen", "ac", "parking", "pool", "workspace", "laundry"];

export default function SearchFilterBar() {
  const { filters, updateFilters, clearFilters } = useContext(ListingDataContext);
  const [showFilters, setShowFilters] = useState(false);

  const toggleAmenity = (amenity) => {
    const current = filters.amenities || [];
    const next = current.includes(amenity)
      ? current.filter((a) => a !== amenity)
      : [...current, amenity];
    updateFilters({ amenities: next });
  };

  return (
    <div className="p-4 mb-6 bg-white border border-gray-200 shadow-sm rounded-2xl">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <input
          type="text"
          placeholder="City (e.g. Goa, Mumbai)"
          value={filters.city}
          onChange={(e) => updateFilters({ city: e.target.value })}
          className="px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
        />

        <select
          value={filters.pricingModel}
          onChange={(e) => updateFilters({ pricingModel: e.target.value })}
          aria-label="Stay pricing model"
          className="px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
        >
          <option value="">Any Stay Type</option>
          <option value="nightly">Short-Term (Nightly)</option>
          <option value="monthly">Long-Term (Monthly)</option>
        </select>

        <input
          type="date"
          aria-label="Check-in filter"
          value={filters.checkIn}
          onChange={(e) => updateFilters({ checkIn: e.target.value })}
          className="px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
        />

        <input
          type="date"
          aria-label="Check-out filter"
          min={filters.checkIn || undefined}
          value={filters.checkOut}
          onChange={(e) => updateFilters({ checkOut: e.target.value })}
          className="px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
        />

        <select
          value={filters.sort}
          onChange={(e) => updateFilters({ sort: e.target.value })}
          aria-label="Sort properties"
          className="px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
        >
          <option value="newest">Newest First</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="rating_desc">Top Rated</option>
        </select>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowFilters((p) => !p)}
            className="flex items-center justify-center flex-1 gap-2 px-3 py-2 text-sm font-semibold text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
          >
            <FaFilter className="w-3.5 h-3.5" />
            <span>More</span>
          </button>
          <button
            type="button"
            onClick={clearFilters}
            aria-label="Clear filters"
            className="px-3 py-2 text-sm font-semibold text-red-600 rounded-xl bg-red-50 hover:bg-red-100"
          >
            <FaTimes />
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="pt-4 mt-4 border-t border-gray-100 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input
              type="number"
              min={1}
              placeholder="Min Guests"
              value={filters.guests}
              onChange={(e) => updateFilters({ guests: e.target.value })}
              className="px-3 py-2 text-sm border border-gray-200 rounded-xl"
            />
            <input
              type="number"
              min={0}
              placeholder="Min Bedrooms"
              value={filters.bedrooms}
              onChange={(e) => updateFilters({ bedrooms: e.target.value })}
              className="px-3 py-2 text-sm border border-gray-200 rounded-xl"
            />
            <input
              type="number"
              min={0}
              placeholder="Min Price (₹)"
              value={filters.minPrice}
              onChange={(e) => updateFilters({ minPrice: e.target.value })}
              className="px-3 py-2 text-sm border border-gray-200 rounded-xl"
            />
            <input
              type="number"
              min={0}
              placeholder="Max Price (₹)"
              value={filters.maxPrice}
              onChange={(e) => updateFilters({ maxPrice: e.target.value })}
              className="px-3 py-2 text-sm border border-gray-200 rounded-xl"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-gray-600 uppercase">Amenities:</span>
            {AMENITY_OPTIONS.map((item) => {
              const selected = (filters.amenities || []).includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleAmenity(item)}
                  className={`px-3 py-1 text-xs font-medium capitalize rounded-full border transition-colors ${
                    selected
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
