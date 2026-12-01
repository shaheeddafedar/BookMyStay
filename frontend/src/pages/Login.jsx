import { useContext, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { z } from "zod";
import { MdOutlineAlternateEmail } from "react-icons/md";
import { FaLock } from "react-icons/fa6";
import { IoMdEye, IoMdEyeOff } from "react-icons/io";
import Navbar from "../components/Navbar";
import axiosClient, { getApiErrorMessage } from "../api/axiosClient";
import { authDataContext, userDataContext } from "../context/contexts";

const loginSchema = z.object({
  email: z.string().trim().email("Valid email address is required"),
  password: z.string().min(1, "Password is required"),
});

function Login() {
  const { loading, setloading } = useContext(authDataContext);
  const { setUserData } = useContext(userDataContext);
  const navigate = useNavigate();
  const location = useLocation();

  const [show, setshow] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || "Invalid credentials");
      return;
    }

    setloading(true);
    try {
      const result = await axiosClient.post("/auth/login", parsed.data);
      setUserData(result.data);
      toast.success("Welcome back");
      const redirectTo = location.state?.from?.pathname || "/";
      navigate(redirectTo, { replace: true });
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Login failed"));
    } finally {
      setloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <Navbar showCategories={false} />
      <div className="flex items-center justify-center px-4 py-12">
        <div className="flex w-full max-w-4xl overflow-hidden bg-white shadow-2xl rounded-2xl">
          <div className="relative hidden md:block md:w-1/2">
            <div className="absolute inset-0 bg-[url('/bg1.jpg')] bg-cover bg-center" />
            <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center bg-black/45">
              <h1 className="text-3xl font-bold text-white">Welcome Back to BookMyStay</h1>
              <p className="mt-2 text-sm text-white/90">Sign in to manage bookings and stays</p>
            </div>
          </div>

          <div className="w-full p-6 sm:p-10 md:w-1/2">
            <h2 className="mb-6 text-2xl font-bold text-center text-gray-800">
              Login to Your Account
            </h2>
            <form className="space-y-4" onSubmit={handleLogin}>
              <div>
                <label className="block mb-1 text-sm font-semibold text-gray-700">Email</label>
                <div className="relative">
                  <MdOutlineAlternateEmail className="absolute text-gray-400 -translate-y-1/2 left-3 top-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="w-full py-2.5 pl-10 pr-4 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                </div>
              </div>

              <div>
                <label className="block mb-1 text-sm font-semibold text-gray-700">Password</label>
                <div className="relative">
                  <FaLock className="absolute text-gray-400 -translate-y-1/2 left-3 top-1/2" />
                  <input
                    type={show ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full py-2.5 pl-10 pr-10 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                  <button
                    type="button"
                    aria-label={show ? "Hide password" : "Show password"}
                    onClick={() => setshow((prev) => !prev)}
                    className="absolute text-gray-500 -translate-y-1/2 right-3 top-1/2"
                  >
                    {show ? <IoMdEye /> : <IoMdEyeOff />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 font-bold text-white transition-all bg-blue-600 rounded-xl hover:bg-blue-700 disabled:bg-blue-400"
              >
                {loading ? "Signing in..." : "Login"}
              </button>

              <p className="pt-2 text-sm text-center text-gray-600">
                Don&apos;t have an account?{" "}
                <Link to="/signup" className="font-semibold text-blue-600 hover:underline">
                  Create Account
                </Link>
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
