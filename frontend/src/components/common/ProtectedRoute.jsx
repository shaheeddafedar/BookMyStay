import { useContext } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { userDataContext } from "../../context/contexts";

export default function ProtectedRoute({ children }) {
  const { UserData, authLoading } = useContext(userDataContext);
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-600 rounded-full border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-gray-600">Loading your session...</p>
        </div>
      </div>
    );
  }

  if (!UserData) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
