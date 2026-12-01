import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { FaCalendarCheck, FaCube, FaRobot, FaShieldAlt } from "react-icons/fa";
import Navbar from "../components/Navbar";
import Card from "../components/Card";
import SearchFilterBar from "../components/property/SearchFilterBar";
import { EmptyState, ErrorState, SkeletonCard } from "../components/common/UiPrimitives";
import { ListingDataContext } from "../context/contexts";

function Home() {
  const navigate = useNavigate();
  const {
    newlistingdata,
    pagination,
    filters,
    loadingListings,
    listingsError,
    updateFilters,
    clearFilters,
    getListing,
  } = useContext(ListingDataContext);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-blue-50/40 to-slate-100">
      <Navbar />

      <section className="bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-900 text-white border-b border-blue-800/60">
        <div className="max-w-7xl px-4 py-10 mx-auto md:px-6 lg:py-12">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 text-xs font-semibold text-blue-100 bg-white/10 border border-white/20 rounded-full">
                <FaCube className="w-3.5 h-3.5 text-cyan-300" />
                <span>Verified Stays · 360° Virtual Tours · Nightly & Monthly Rentals</span>
              </div>
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
                Discover Stays You Can Preview Inside & Out
              </h1>
              <p className="text-sm sm:text-base text-blue-100/90 leading-relaxed">
                Explore authentic photos, optional room-by-room 360° virtual tours, short showcase videos, transparent nightly or 30-day prorated monthly quotes, and AI-guided property matching.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate("/ai-assistant")}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-slate-900 bg-white rounded-xl shadow-lg hover:bg-blue-50 transition-colors"
                >
                  <FaRobot className="text-blue-600" />
                  <span>Ask AI Stay Assistant</span>
                </button>
                <div className="inline-flex p-1 bg-white/10 border border-white/20 rounded-xl">
                  {[
                    { value: "", label: "All Stays" },
                    { value: "nightly", label: "Nightly" },
                    { value: "monthly", label: "Monthly" },
                  ].map((mode) => (
                    <button
                      key={mode.label}
                      type="button"
                      onClick={() => updateFilters({ pricingModel: mode.value })}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                        (filters?.pricingModel || "") === mode.value
                          ? "bg-blue-500 text-white shadow"
                          : "text-blue-100 hover:bg-white/10"
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-1 lg:w-72">
              <div className="flex items-center gap-3 p-3.5 bg-white/10 border border-white/15 rounded-2xl">
                <FaCalendarCheck className="w-5 h-5 text-emerald-300 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-white">Live Availability</p>
                  <p className="text-[11px] text-blue-100/80">15-min checkout holds & date locks</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3.5 bg-white/10 border border-white/15 rounded-2xl">
                <FaShieldAlt className="w-5 h-5 text-amber-300 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-white">Demo Checkout</p>
                  <p className="text-[11px] text-blue-100/80">Simulated payment flow & receipts</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3.5 bg-white/10 border border-white/15 rounded-2xl col-span-2 sm:col-span-1">
                <FaCube className="w-5 h-5 text-cyan-300 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-white">Verified Media</p>
                  <p className="text-[11px] text-blue-100/80">Guest photo & ≤30s video reviews</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="px-4 py-8 mx-auto max-w-7xl md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">Available Stays & Rentals</h2>
            <p className="text-sm text-gray-500">
              {loadingListings
                ? "Searching verified properties..."
                : `${pagination.total || newlistingdata.length} verified properties ready to explore`}
            </p>
          </div>
        </div>

        <SearchFilterBar />

        {listingsError ? (
          <ErrorState message={listingsError} onRetry={() => getListing()} />
        ) : loadingListings ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 justify-items-center">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : newlistingdata.length > 0 ? (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 justify-items-center">
              {newlistingdata.map((list) => (
                <Card key={list._id} listing={list} />
              ))}
            </div>

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 mt-10">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => updateFilters({ page: pagination.page - 1 })}
                  className="px-4 py-2 text-sm font-semibold text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-sm font-medium text-gray-600">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => updateFilters({ page: pagination.page + 1 })}
                  className="px-4 py-2 text-sm font-semibold text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </>
        ) : (
          <EmptyState
            title="No properties match your criteria"
            description="Try clearing your filters or searching a different destination or date range."
            actionLabel="Reset Filters"
            onAction={clearFilters}
          />
        )}
      </main>
    </div>
  );
}

export default Home;
