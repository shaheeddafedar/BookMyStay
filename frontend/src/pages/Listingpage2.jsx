import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { MdPool, MdApartment } from "react-icons/md";
import { GiWoodCabin } from "react-icons/gi";
import {
  FaHotel,
  FaHome,
  FaArrowLeft,
  FaArrowRight,
  FaBuilding,
  FaStore,
} from "react-icons/fa";
import Navbar from "../components/Navbar";
import { ListingDataContext } from "../context/contexts";

const CATEGORY_CARDS = [
  { key: "villa", label: "Villa", desc: "Luxury living spaces", Icon: FaHotel },
  { key: "farmHouse", label: "Farm House", desc: "Countryside retreats", Icon: FaHome },
  { key: "poolHouse", label: "Pool House", desc: "Private pool access", Icon: MdPool },
  { key: "apartment", label: "Apartment", desc: "Modern urban stays", Icon: MdApartment },
  { key: "pg", label: "PG", desc: "Shared accommodations", Icon: FaBuilding },
  { key: "cabin", label: "Cabin", desc: "Cozy nature getaways", Icon: GiWoodCabin },
  { key: "shop", label: "Shop", desc: "Commercial spaces", Icon: FaStore },
  { key: "rooms", label: "Rooms", desc: "Private home rooms", Icon: FaBuilding },
];

const ListingPage2 = () => {
  const navigate = useNavigate();
  const { category, setCategory } = useContext(ListingDataContext);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      <Navbar showCategories={false} />
      <div className="max-w-4xl px-4 py-8 mx-auto">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-gray-800">Select Property Category</h1>
          <p className="mt-1 text-sm text-gray-600">
            Step 2 of 3: Details & Photos ✓ → Category → Review & Publish
          </p>
        </div>

        <div className="p-6 bg-white shadow-xl rounded-3xl md:p-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CATEGORY_CARDS.map(({ key, label, desc, Icon }) => {
              const selected = category === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategory(key)}
                  className={`p-5 text-center border-2 rounded-2xl transition-all ${
                    selected
                      ? "border-blue-600 bg-blue-50 shadow-md scale-[1.02]"
                      : "border-gray-200 hover:border-blue-400"
                  }`}
                >
                  <Icon className={`w-10 h-10 mx-auto mb-2 ${selected ? "text-blue-600" : "text-gray-500"}`} />
                  <h3 className="text-base font-bold text-gray-800">{label}</h3>
                  <p className="mt-1 text-xs text-gray-500">{desc}</p>
                </button>
              );
            })}
          </div>

          <div className="flex gap-4 mt-8">
            <button
              type="button"
              onClick={() => navigate("/listingpage1")}
              className="flex items-center gap-2 px-6 py-3 font-semibold text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
            >
              <FaArrowLeft /> Back
            </button>
            <button
              type="button"
              disabled={!category}
              onClick={() => navigate("/listingpage3")}
              className="flex items-center justify-center flex-1 gap-2 py-3 font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700 disabled:bg-gray-300"
            >
              Next: Review & Publish <FaArrowRight />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ListingPage2;
