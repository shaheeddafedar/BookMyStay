import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  FaArrowRight,
  FaCalendarAlt,
  FaCube,
  FaPaperPlane,
  FaPlus,
  FaRobot,
  FaSlidersH,
  FaStar,
  FaTrash,
  FaVideo,
} from "react-icons/fa";
import Navbar from "../components/Navbar";
import axiosClient, { getApiErrorMessage } from "../api/axiosClient";

const SUGGESTED_PROMPTS = [
  "Nightly villas in Goa under ₹8000 for 4 guests",
  "Monthly apartments with wifi and workspace under ₹50000",
  "Family stays with pool and kitchen for 6 guests",
];

export default function AiAssistant() {
  const navigate = useNavigate();
  const bottomRef = useRef(null);

  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [activeRequirements, setActiveRequirements] = useState({});
  const [aiMode, setAiMode] = useState("gemini");
  const [fallbackReason, setFallbackReason] = useState(null);

  const [promptInput, setPromptInput] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [city, setCity] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState("");
  const [maxBudget, setMaxBudget] = useState("");
  const [pricingModel, setPricingModel] = useState("any");

  const [sending, setSending] = useState(false);
  const [loadingSessions, setLoadingSessions] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const res = await axiosClient.get("/ai/sessions");
      setSessions(res.data.sessions || []);
    } catch {
      setSessions([]);
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadSessions();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadSessions]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const startNewChat = () => {
    setActiveSessionId(null);
    setMessages([]);
    setActiveRequirements({});
    setFallbackReason(null);
    setAiMode("gemini");
  };

  const openSession = async (sessionId) => {
    try {
      const res = await axiosClient.get(`/ai/sessions/${sessionId}`);
      setActiveSessionId(res.data.sessionId);
      setMessages(res.data.messages || []);
      setActiveRequirements(res.data.requirements || {});
      const lastAssistant = [...(res.data.messages || [])]
        .reverse()
        .find((m) => m.role === "assistant");
      if (lastAssistant?.aiMode) {
        setAiMode(lastAssistant.aiMode);
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not load conversation"));
    }
  };

  const handleDeleteSession = async (sessionId, e) => {
    e.stopPropagation();
    try {
      await axiosClient.delete(`/ai/sessions/${sessionId}`);
      setSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
      if (activeSessionId === sessionId) {
        startNewChat();
      }
      toast.success("Conversation removed");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to remove conversation"));
    }
  };

  const buildStructuredRequirements = () => {
    const reqs = {};
    if (city.trim()) reqs.city = city.trim();
    if (checkIn) reqs.checkIn = checkIn;
    if (checkOut) reqs.checkOut = checkOut;
    if (guests && Number(guests) >= 1) reqs.guests = Number(guests);
    if (maxBudget && Number(maxBudget) > 0) reqs.maxBudget = Number(maxBudget);
    if (pricingModel && pricingModel !== "any") reqs.pricingModel = pricingModel;
    return reqs;
  };

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? promptInput).trim();
    if (!text || sending) return;

    if (checkIn && checkOut && new Date(checkOut) <= new Date(checkIn)) {
      toast.error("Check-out date must be after check-in date");
      return;
    }

    const optimisticMsg = {
      role: "user",
      content: text,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);
    if (!textOverride) setPromptInput("");
    setSending(true);

    try {
      const res = await axiosClient.post("/ai/chat", {
        sessionId: activeSessionId || undefined,
        message: text,
        requirements: buildStructuredRequirements(),
      });
      setActiveSessionId(res.data.sessionId);
      setMessages(res.data.messages || []);
      setActiveRequirements(res.data.requirements || {});
      setAiMode(res.data.aiMode || "gemini");
      setFallbackReason(res.data.fallbackReason || null);
      loadSessions();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Assistant request failed"));
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar showCategories={false} />

      <main className="flex-1 w-full max-w-7xl px-4 py-6 mx-auto grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-3 bg-white border border-gray-200 rounded-2xl p-4 shadow-sm flex flex-col max-h-[80vh]">
          <button
            type="button"
            onClick={startNewChat}
            className="flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors"
          >
            <FaPlus className="w-3.5 h-3.5" />
            <span>New Stay Search</span>
          </button>

          <h2 className="mt-5 mb-2 text-xs font-bold tracking-wider text-gray-500 uppercase">
            Recent Conversations
          </h2>

          <div className="flex-1 overflow-y-auto space-y-1.5">
            {loadingSessions && sessions.length === 0 && (
              <p className="text-xs text-gray-400 px-2 py-3">Loading conversations...</p>
            )}
            {!loadingSessions && sessions.length === 0 && (
              <p className="text-xs text-gray-500 px-2 py-3">
                No saved AI searches yet. Ask a question to get started.
              </p>
            )}
            {sessions.map((s) => (
              <div
                key={s.sessionId}
                onClick={() => openSession(s.sessionId)}
                className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl cursor-pointer text-xs transition-colors ${
                  activeSessionId === s.sessionId
                    ? "bg-blue-50 text-blue-800 border border-blue-200 font-semibold"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate">{s.title}</p>
                  <p className="text-[11px] text-gray-400">
                    {s.messageCount} messages
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Delete conversation"
                  onClick={(e) => handleDeleteSession(s.sessionId, e)}
                  className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg opacity-80 group-hover:opacity-100"
                >
                  <FaTrash className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </aside>

        <section className="lg:col-span-9 bg-white border border-gray-200 rounded-2xl shadow-sm flex flex-col min-h-[75vh] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-gray-200 bg-gradient-to-r from-blue-50 via-white to-indigo-50">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 text-white bg-blue-600 rounded-xl shadow-sm">
                <FaRobot className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-black text-gray-900">AI Booking Assistant</h1>
                <p className="text-xs text-gray-600">
                  Real-time DB availability & verified nightly/monthly pricing comparisons
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`px-3 py-1 text-xs font-semibold rounded-full ${
                  aiMode === "gemini"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {aiMode === "gemini" ? "Gemini Free Tier" : "Verified DB Fallback"}
              </span>
              <button
                type="button"
                onClick={() => setShowFilters((p) => !p)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50"
              >
                <FaSlidersH />
                <span>{showFilters ? "Hide Filters" : "Stay Filters"}</span>
              </button>
            </div>
          </div>

          {aiMode === "fallback" && fallbackReason && (
            <div className="px-5 py-2 text-xs text-amber-900 bg-amber-50 border-b border-amber-200">
              AI quota/API key unavailable ({fallbackReason}). Showing deterministic matches verified directly from BookMyStay inventory and pricing rules.
            </div>
          )}

          {showFilters && (
            <div className="grid grid-cols-2 gap-3 p-4 bg-slate-50 border-b border-gray-200 sm:grid-cols-6">
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className="px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl"
              />
              <input
                type="date"
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                aria-label="Check-in date"
                className="px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl"
              />
              <input
                type="date"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                aria-label="Check-out date"
                className="px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl"
              />
              <input
                type="number"
                min={1}
                value={guests}
                onChange={(e) => setGuests(e.target.value)}
                placeholder="Guests"
                className="px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl"
              />
              <input
                type="number"
                min={1}
                value={maxBudget}
                onChange={(e) => setMaxBudget(e.target.value)}
                placeholder="Max Budget ₹"
                className="px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl"
              />
              <select
                value={pricingModel}
                onChange={(e) => setPricingModel(e.target.value)}
                className="px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl"
              >
                <option value="any">Any Duration</option>
                <option value="nightly">Nightly Stays</option>
                <option value="monthly">Monthly Rentals</option>
              </select>
            </div>
          )}

          {Object.keys(activeRequirements).length > 0 && (
            <div className="flex flex-wrap items-center gap-2 px-5 py-2 text-xs bg-blue-50/60 border-b border-blue-100">
              <span className="font-semibold text-blue-800">Active Context:</span>
              {activeRequirements.city && (
                <span className="px-2.5 py-0.5 bg-white border border-blue-200 rounded-full text-blue-700">
                  City: {activeRequirements.city}
                </span>
              )}
              {activeRequirements.pricingModel && (
                <span className="px-2.5 py-0.5 bg-white border border-blue-200 rounded-full text-blue-700 capitalize">
                  {activeRequirements.pricingModel}
                </span>
              )}
              {activeRequirements.guests && (
                <span className="px-2.5 py-0.5 bg-white border border-blue-200 rounded-full text-blue-700">
                  {activeRequirements.guests}+ guests
                </span>
              )}
              {activeRequirements.maxBudget && (
                <span className="px-2.5 py-0.5 bg-white border border-blue-200 rounded-full text-blue-700">
                  Budget ≤ ₹{activeRequirements.maxBudget}
                </span>
              )}
              {activeRequirements.checkIn && activeRequirements.checkOut && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-white border border-blue-200 rounded-full text-blue-700">
                  <FaCalendarAlt className="w-3 h-3" />
                  {activeRequirements.checkIn} to {activeRequirements.checkOut}
                </span>
              )}
            </div>
          )}

          <div className="flex-1 p-5 overflow-y-auto space-y-5">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center py-12 text-center space-y-4">
                <div className="flex items-center justify-center w-14 h-14 text-blue-600 bg-blue-100 rounded-2xl">
                  <FaRobot className="w-7 h-7" />
                </div>
                <div className="max-w-lg space-y-1">
                  <h2 className="text-lg font-bold text-gray-800">
                    Find & compare verified BookMyStay properties
                  </h2>
                  <p className="text-sm text-gray-500">
                    Tell me your destination, travel dates, group size, budget, or nightly vs. monthly preference.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 max-w-2xl">
                  {SUGGESTED_PROMPTS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => sendMessage(suggestion)}
                      className="px-4 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-full hover:bg-blue-100 transition-colors"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg, idx) => (
              <div
                key={`${msg.role}-${idx}`}
                className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-3xl px-4 py-3 text-sm whitespace-pre-line rounded-2xl ${
                    msg.role === "user"
                      ? "bg-blue-600 text-white rounded-br-sm"
                      : "bg-slate-100 text-gray-800 rounded-bl-sm border border-gray-200"
                  }`}
                >
                  {msg.content}
                </div>

                {msg.role === "assistant" && Array.isArray(msg.recommendations) && msg.recommendations.length > 0 && (
                  <div className="grid grid-cols-1 gap-3 mt-3 w-full max-w-4xl md:grid-cols-2 lg:grid-cols-3">
                    {msg.recommendations.map((rec) => (
                      <div
                        key={rec.listingId}
                        className="flex flex-col overflow-hidden bg-white border border-gray-200 rounded-2xl shadow-sm hover:shadow-md transition-shadow"
                      >
                        {rec.image1 && (
                          <img
                            src={rec.image1}
                            alt={rec.title}
                            loading="lazy"
                            className="object-cover w-full h-36 bg-gray-100"
                          />
                        )}
                        <div className="flex flex-col flex-1 p-3.5 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-bold text-gray-900 line-clamp-1">
                              {rec.title}
                            </h3>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 shrink-0">
                              <FaStar className="w-3 h-3" />
                              {rec.ratingsAverage > 0 ? rec.ratingsAverage.toFixed(1) : "New"}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500">
                            {rec.city} · <span className="capitalize">{rec.category}</span>
                          </p>
                          <p className="text-xs text-gray-700 line-clamp-2">{rec.reason}</p>

                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {rec.hasVirtualTour && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-blue-700 bg-blue-50 rounded-full">
                                <FaCube className="w-2.5 h-2.5" /> 360° Tour
                              </span>
                            )}
                            {rec.hasVideo && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-indigo-700 bg-indigo-50 rounded-full">
                                <FaVideo className="w-2.5 h-2.5" /> Video
                              </span>
                            )}
                          </div>

                          <div className="pt-2 mt-auto border-t border-gray-100 flex items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-black text-blue-700">
                                ₹{rec.unitRate?.toLocaleString("en-IN")}
                                <span className="text-xs font-normal text-gray-500">
                                  /{rec.effectivePricingModel === "monthly" ? "mo" : "night"}
                                </span>
                              </p>
                              {rec.dateQuoteApplied && rec.quote && (
                                <p className="text-[11px] font-semibold text-emerald-700">
                                  Stay Total: ₹{rec.quote.totalAmount?.toLocaleString("en-IN")}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => navigate(`/properties/${rec.listingId}`)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700"
                            >
                              <span>View</span>
                              <FaArrowRight className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 px-4 py-3 text-xs font-medium text-gray-600 bg-slate-100 border border-gray-200 rounded-2xl w-fit">
                <span>Searching verified properties & calculating quotes...</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-3 p-4 border-t border-gray-200 bg-white"
          >
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Ask e.g. 'Monthly apartment in Pune under ₹35000 with workspace'..."
              aria-label="Ask AI Booking Assistant"
              className="flex-1 px-4 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={sending || !promptInput.trim()}
              aria-label="Send message"
              className="flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700 disabled:bg-blue-300 transition-colors"
            >
              <FaPaperPlane className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
