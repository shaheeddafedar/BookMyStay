import axios from "axios";

export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3000/api/v1";

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

export const getApiErrorMessage = (error, fallback = "Something went wrong") => {
  const data = error?.response?.data;
  if (Array.isArray(data?.details) && data.details.length > 0) {
    const first = data.details[0];
    if (typeof first === "string") return first;
    if (first?.message) return first.message;
  }
  return data?.message || error?.message || fallback;
};

export default axiosClient;
