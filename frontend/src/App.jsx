import { lazy, Suspense, useContext } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import Home from "./pages/Home";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import NotFound from "./pages/NotFound";
import ProtectedRoute from "./components/common/ProtectedRoute";
import { userDataContext } from "./context/contexts";

const Listingpage1 = lazy(() => import("./pages/Listingpage1"));
const Listingpage2 = lazy(() => import("./pages/Listingpage2"));
const Listingpage3 = lazy(() => import("./pages/Listingpage3"));
const PropertyDetails = lazy(() => import("./pages/PropertyDetails"));
const MyBooking = lazy(() => import("./pages/MyBooking"));
const Booked = lazy(() => import("./pages/Booked"));
const BookingDetails = lazy(() => import("./pages/BookingDetails"));
const SimulatedPayment = lazy(() => import("./pages/SimulatedPayment"));
const HostDashboard = lazy(() => import("./pages/HostDashboard"));
const Profile = lazy(() => import("./pages/Profile"));
const AiAssistant = lazy(() => import("./pages/AiAssistant"));

const PageFallback = () => (
  <div className="flex items-center justify-center min-h-screen text-sm font-medium text-gray-500 bg-slate-50">
    Loading page...
  </div>
);

function App() {
  const { UserData } = useContext(userDataContext);

  return (
    <>
      <Toaster position="top-right" />
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/properties/:id" element={<PropertyDetails />} />
          <Route path="/signup" element={!UserData ? <Signup /> : <Navigate to="/" replace />} />
          <Route path="/login" element={!UserData ? <Login /> : <Navigate to="/" replace />} />
          <Route
            path="/listingpage1"
            element={
              <ProtectedRoute>
                <Listingpage1 />
              </ProtectedRoute>
            }
          />
          <Route
            path="/listingpage2"
            element={
              <ProtectedRoute>
                <Listingpage2 />
              </ProtectedRoute>
            }
          />
          <Route
            path="/listingpage3"
            element={
              <ProtectedRoute>
                <Listingpage3 />
              </ProtectedRoute>
            }
          />
          <Route
            path="/host/dashboard"
            element={
              <ProtectedRoute>
                <HostDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/Mylisting"
            element={
              <ProtectedRoute>
                <HostDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-bookings"
            element={
              <ProtectedRoute>
                <MyBooking />
              </ProtectedRoute>
            }
          />
          <Route
            path="/MyBooking"
            element={
              <ProtectedRoute>
                <MyBooking />
              </ProtectedRoute>
            }
          />
          <Route
            path="/checkout/:bookingId"
            element={
              <ProtectedRoute>
                <SimulatedPayment />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bookings/:id"
            element={
              <ProtectedRoute>
                <BookingDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/BookingDetails/:id"
            element={
              <ProtectedRoute>
                <BookingDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/Booked"
            element={
              <ProtectedRoute>
                <Booked />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ai-assistant"
            element={
              <ProtectedRoute>
                <AiAssistant />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  );
}

export default App;
