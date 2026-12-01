import { useContext, useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import axiosClient, { getApiErrorMessage } from "../api/axiosClient";
import { bookingDataContext, userDataContext } from "./contexts";

export default function Bookingcontext({ children }) {
  const navigate = useNavigate();
  const { getCurrentUser } = useContext(userDataContext);

  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guestsCount, setGuestsCount] = useState(1);
  const [pricingModel, setPricingModel] = useState("nightly");
  const [total, setTotal] = useState(0);
  const [night, setNight] = useState(0);
  const [bookingData, setBookingData] = useState(null);
  const [booking, setBooking] = useState(false);

  const createBookingHold = async ({
    listingId,
    checkIn: inDate,
    checkOut: outDate,
    guestsCount: guests,
    pricingModel: model,
  }) => {
    setBooking(true);
    try {
      const result = await axiosClient.post("/bookings", {
        listingId,
        checkIn: inDate,
        checkOut: outDate,
        guestsCount: Number(guests || 1),
        pricingModel: model,
      });
      setBookingData(result.data.booking);
      toast.success("Dates held for 15 minutes. Complete simulated payment to confirm.");
      navigate(`/checkout/${result.data.booking._id}`);
      return result.data.booking;
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not create reservation hold"));
      return null;
    } finally {
      setBooking(false);
    }
  };

  const cancelBookings = async (bookingId, reason = "Cancelled by user") => {
    try {
      const res = await axiosClient.patch(`/bookings/${bookingId}/cancel`, { reason });
      await getCurrentUser();
      toast.success("Booking cancelled");
      return res.data.booking;
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to cancel booking"));
      return null;
    }
  };

  const releaseHold = async (bookingId) => {
    try {
      const res = await axiosClient.patch(`/bookings/${bookingId}/release`);
      toast.success("Reservation hold released");
      return res.data.booking;
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to release hold"));
      return null;
    }
  };

  const value = {
    checkIn,
    setCheckIn,
    checkOut,
    setCheckOut,
    guestsCount,
    setGuestsCount,
    pricingModel,
    setPricingModel,
    total,
    setTotal,
    night,
    setNight,
    bookingData,
    setBookingData,
    booking,
    setBooking,
    createBookingHold,
    cancelBookings,
    releaseHold,
  };

  return (
    <bookingDataContext.Provider value={value}>{children}</bookingDataContext.Provider>
  );
}
