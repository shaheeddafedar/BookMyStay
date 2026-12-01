import { useContext, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  MdWhatshot,
  MdPool,
  MdApartment,
  MdLogout,
  MdListAlt,
  MdBookOnline,
  MdDashboard,
  MdPerson,
} from "react-icons/md";
import { CiMenuBurger } from "react-icons/ci";
import { CgProfile } from "react-icons/cg";
import {
  FaHotel,
  FaHome,
  FaBuilding,
  FaStore,
  FaSearch,
  FaSignInAlt,
  FaUserPlus,
  FaRobot,
} from "react-icons/fa";
import { GiWoodCabin } from "react-icons/gi";
import axiosClient, { getApiErrorMessage } from "../api/axiosClient";
import { ListingDataContext, userDataContext } from "../context/contexts";

const CATEGORIES = [
  { key: "trending", label: "Trending", Icon: MdWhatshot, color: "text-orange-500" },
  { key: "villa", label: "Villa", Icon: FaHotel, color: "text-blue-600" },
  { key: "farmHouse", label: "Farm House", Icon: FaHome, color: "text-green-600" },
  { key: "poolHouse", label: "Pool House", Icon: MdPool, color: "text-cyan-600" },
  { key: "rooms", label: "Rooms", Icon: FaBuilding, color: "text-purple-600" },
  { key: "apartment", label: "Apartment", Icon: MdApartment, color: "text-indigo-600" },
  { key: "pg", label: "PG", Icon: FaBuilding, color: "text-pink-600" },
  { key: "cabin", label: "Cabins", Icon: GiWoodCabin, color: "text-amber-600" },
  { key: "shop", label: "Shops", Icon: FaStore, color: "text-red-600" },
];

const Navbar = ({ showCategories = true }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { filters = {}, updateFilters } = useContext(ListingDataContext) || {};
  const { UserData, setUserData } = useContext(userDataContext) || {};

  const [showpopup, setshowpopup] = useState(false);
  const [searchInput, setSearchInput] = useState(filters.search || "");

  const handleLogout = async () => {
    try {
      await axiosClient.post("/auth/logout");
      setUserData(null);
      setshowpopup(false);
      toast.success("Logged out");
      navigate("/");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Logout failed"));
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    updateFilters({ search: searchInput.trim() });
    if (location.pathname !== "/") {
      navigate("/");
    }
  };

  const handleCategory = (selectedCategory) => {
    updateFilters({ category: selectedCategory });
    if (location.pathname !== "/") {
      navigate("/");
    }
  };

  const handleListYourHome = () => {
    setshowpopup(false);
    if (UserData) {
      navigate("/listingpage1");
    } else {
      navigate("/login");
    }
  };

  return (
    <header className="sticky top-0 left-0 right-0 z-50 shadow-md">
      <div className="relative flex flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-7 bg-gradient-to-r from-blue-900 via-blue-800 to-blue-700">
        <button
          type="button"
          className="z-10 flex items-center gap-3 text-left cursor-pointer group"
          onClick={() => navigate("/")}
        >
          <img
            src="/logo.png"
            alt="BookMyStay"
            className="w-10 h-10 transition-transform duration-300 rounded-full shadow-lg md:w-12 md:h-12 group-hover:scale-105"
          />
          <span className="text-xl font-black text-white md:text-2xl">BookMyStay</span>
        </button>

        <form
          onSubmit={handleSearchSubmit}
          className="z-10 items-center flex-1 hidden max-w-xl mx-4 md:flex"
        >
          <div className="relative w-full">
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by city, landmark, or property..."
              aria-label="Search destinations"
              className="w-full py-2.5 pl-5 pr-12 text-sm text-gray-800 bg-white rounded-full shadow focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
            <button
              type="submit"
              aria-label="Submit search"
              className="absolute p-1.5 text-gray-500 -translate-y-1/2 rounded-full right-2 top-1/2 hover:text-blue-600"
            >
              <FaSearch size={16} />
            </button>
          </div>
        </form>

        <div className="relative z-10 flex items-center gap-2 md:gap-3">
          <button
            type="button"
            onClick={() => navigate("/ai-assistant")}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-white bg-white/15 border border-white/25 transition-all rounded-full hover:bg-white/25"
          >
            <FaRobot className="w-3.5 h-3.5" />
            <span>AI Assistant</span>
          </button>

          <button
            type="button"
            onClick={handleListYourHome}
            className="hidden px-4 py-2 text-sm font-semibold text-white transition-all rounded-full md:inline-block hover:bg-white/15"
          >
            List your Home
          </button>

          <button
            type="button"
            aria-label="Open account menu"
            aria-expanded={showpopup}
            onClick={() => setshowpopup((prev) => !prev)}
            className="flex items-center gap-2 px-3 py-1.5 bg-white border border-gray-200 rounded-full shadow hover:shadow-md transition-all"
          >
            <CiMenuBurger className="w-4 h-4 text-gray-700" />
            <div className="w-px h-4 bg-gray-300" />
            {UserData ? (
              <span className="flex items-center justify-center w-8 h-8 text-sm font-bold text-white bg-blue-700 rounded-full">
                {UserData?.name?.slice(0, 1).toUpperCase()}
              </span>
            ) : (
              <CgProfile className="w-6 h-6 text-gray-600" />
            )}
          </button>

          {showpopup && (
            <>
              <div
                className="fixed inset-0 z-40 bg-black/20"
                onClick={() => setshowpopup(false)}
              />
              <div className="absolute right-0 z-50 w-64 mt-2 overflow-hidden bg-white shadow-2xl top-full rounded-2xl border border-gray-100">
                <div className="px-4 py-3 bg-gradient-to-br from-blue-50 to-indigo-50 border-b border-gray-100">
                  <p className="font-bold text-gray-800 truncate">
                    {UserData ? UserData.name : "Guest"}
                  </p>
                  <p className="text-xs text-gray-500 truncate">
                    {UserData ? UserData.email : "Sign in to book or host"}
                  </p>
                </div>

                <ul className="py-1.5 text-sm">
                  {!UserData ? (
                    <>
                      <li>
                        <button
                          type="button"
                          onClick={() => {
                            setshowpopup(false);
                            navigate("/login");
                          }}
                          className="flex items-center w-full gap-3 px-4 py-2.5 text-left text-gray-700 hover:bg-blue-50"
                        >
                          <FaSignInAlt className="text-blue-600" />
                          <span>Login</span>
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => {
                            setshowpopup(false);
                            navigate("/signup");
                          }}
                          className="flex items-center w-full gap-3 px-4 py-2.5 text-left text-gray-700 hover:bg-blue-50"
                        >
                          <FaUserPlus className="text-indigo-600" />
                          <span>Sign Up</span>
                        </button>
                      </li>
                    </>
                  ) : (
                    <>
                      <li>
                        <button
                          type="button"
                          onClick={() => {
                            setshowpopup(false);
                            navigate("/ai-assistant");
                          }}
                          className="flex items-center w-full gap-3 px-4 py-2.5 text-left text-gray-700 hover:bg-blue-50"
                        >
                          <FaRobot className="text-blue-600" />
                          <span>AI Booking Assistant</span>
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => {
                            setshowpopup(false);
                            navigate("/profile");
                          }}
                          className="flex items-center w-full gap-3 px-4 py-2.5 text-left text-gray-700 hover:bg-blue-50"
                        >
                          <MdPerson className="text-blue-600" />
                          <span>Profile & Wishlist</span>
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => {
                            setshowpopup(false);
                            navigate("/my-bookings");
                          }}
                          className="flex items-center w-full gap-3 px-4 py-2.5 text-left text-gray-700 hover:bg-blue-50"
                        >
                          <MdBookOnline className="text-orange-600" />
                          <span>My Bookings</span>
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => {
                            setshowpopup(false);
                            navigate("/host/dashboard");
                          }}
                          className="flex items-center w-full gap-3 px-4 py-2.5 text-left text-gray-700 hover:bg-blue-50"
                        >
                          <MdDashboard className="text-purple-600" />
                          <span>Host Dashboard</span>
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={handleListYourHome}
                          className="flex items-center w-full gap-3 px-4 py-2.5 text-left text-gray-700 hover:bg-blue-50"
                        >
                          <MdListAlt className="text-green-600" />
                          <span>List Your Property</span>
                        </button>
                      </li>
                      <li className="my-1 border-t border-gray-100" />
                      <li>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex items-center w-full gap-3 px-4 py-2.5 text-left text-red-600 hover:bg-red-50"
                        >
                          <MdLogout />
                          <span>Logout</span>
                        </button>
                      </li>
                    </>
                  )}
                </ul>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="px-4 py-2 bg-blue-800 border-t border-blue-700 md:hidden">
        <form onSubmit={handleSearchSubmit} className="relative flex items-center gap-2">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search city or landmark..."
            className="w-full py-2 pl-4 pr-10 text-sm text-gray-800 bg-white rounded-full focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Search"
            className="absolute text-gray-500 -translate-y-1/2 right-3 top-1/2"
          >
            <FaSearch size={15} />
          </button>
        </form>
      </div>

      {showCategories && (
        <div className="bg-white border-b border-gray-200">
          <div className="flex items-center gap-5 px-4 py-2.5 overflow-x-auto md:justify-center">
            {CATEGORIES.map(({ key, label, Icon, color }) => {
              const active = filters.category === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleCategory(key)}
                  className={`flex flex-col items-center min-w-fit pb-1 border-b-2 transition-all ${
                    active
                      ? "border-blue-600 scale-105"
                      : "border-transparent hover:border-gray-300"
                  }`}
                >
                  <Icon className={`w-5 h-5 ${active ? color : "text-gray-600"}`} />
                  <span
                    className={`mt-1 text-xs font-medium ${
                      active ? "text-blue-700 font-semibold" : "text-gray-600"
                    }`}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
