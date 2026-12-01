import { useContext } from "react";
import { Navigate } from "react-router-dom";
import { bookingDataContext } from "../context/contexts";

export default function Booked() {
  const { bookingData } = useContext(bookingDataContext);
  if (bookingData?._id) {
    return <Navigate to={`/bookings/${bookingData._id}`} replace />;
  }
  return <Navigate to="/my-bookings" replace />;
}
