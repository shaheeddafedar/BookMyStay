import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar showCategories={false} />
      <main className="flex flex-col items-center justify-center px-4 py-24 text-center">
        <h1 className="text-5xl font-black text-blue-600">404</h1>
        <p className="mt-3 text-lg font-semibold text-gray-800">Page not found</p>
        <p className="mt-1 text-sm text-gray-500">The page you requested does not exist.</p>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="px-6 py-2.5 mt-6 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700"
        >
          Back to Home
        </button>
      </main>
    </div>
  );
}
