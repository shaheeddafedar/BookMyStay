import { GoogleGenAI, Type } from "@google/genai";
import { FREE_GEMINI_MODELS, getEnv } from "../config/env.js";
import logger from "../config/logger.js";
import AiSession from "../model/aiSession.model.js";
import Listing from "../model/listing.model.js";
import { AppError } from "../utils/appError.js";
import { calculateBookingQuote, normalizeUtcDate } from "../utils/pricing.js";
import { listPublicListings } from "./listing.service.js";
import { geminiResponseSchema } from "../validators/ai.validator.js";

const MAX_SESSION_MESSAGES = 50;
const GEMINI_TIMEOUT_MS = 12000;
const KNOWN_AMENITIES = ["wifi", "kitchen", "ac", "parking", "pool", "workspace", "laundry"];

const CATEGORY_PATTERNS = [
  { key: "farmHouse", regex: /\bfarm\s*house\b|\bfarmhouse\b/i },
  { key: "poolHouse", regex: /\bpool\s*house\b|\bpoolhouse\b/i },
  { key: "villa", regex: /\bvilla\b|\bvillas\b/i },
  { key: "apartment", regex: /\bapartment\b|\bapartments\b|\bflat\b|\bflats\b/i },
  { key: "cabin", regex: /\bcabin\b|\bcabins\b/i },
  { key: "pg", regex: /\bpg\b|\bpaying\s+guest\b/i },
  { key: "rooms", regex: /\bprivate\s+room\b|\brooms\b|\broom\b/i },
  { key: "shop", regex: /\bshop\b|\bshops\b/i },
];

const parseBudgetFromPrompt = (text) => {
  const match = text.match(
    /(?:under|below|max(?:imum)?|budget|upto|up to|within|less than|<)\s*(?:rs\.?|inr|₹|\$)?\s*([\d,]+)\s*(k)?/i,
  );
  if (match) {
    const raw = Number(match[1].replace(/,/g, ""));
    if (Number.isFinite(raw) && raw > 0) {
      return match[2] ? raw * 1000 : raw;
    }
  }
  const rupeeMatch = text.match(/(?:₹|inr|rs\.?)\s*([\d,]+)\s*(k)?/i);
  if (rupeeMatch) {
    const raw = Number(rupeeMatch[1].replace(/,/g, ""));
    if (Number.isFinite(raw) && raw > 0) {
      return rupeeMatch[2] ? raw * 1000 : raw;
    }
  }
  return undefined;
};

const extractPromptRequirements = async (message = "", explicit = {}, previous = {}) => {
  const merged = { ...previous };
  const text = String(message || "").trim();

  if (text) {
    const guestMatch = text.match(/\b(\d{1,2})\s*(?:guests?|people|persons?|adults?|travelers?)\b/i);
    if (guestMatch) merged.guests = Math.min(30, Math.max(1, Number(guestMatch[1])));

    const bedroomMatch = text.match(/\b(\d{1,2})\s*(?:bed(?:room)?s?|bhk)\b/i);
    if (bedroomMatch) merged.bedrooms = Math.min(20, Math.max(0, Number(bedroomMatch[1])));

    if (/\b(?:monthly|per month|months?|long[- ]?term)\b/i.test(text)) {
      merged.pricingModel = "monthly";
    } else if (/\b(?:nightly|per night|nights?|weekend|short[- ]?term)\b/i.test(text)) {
      merged.pricingModel = "nightly";
    }

    const parsedBudget = parseBudgetFromPrompt(text);
    if (parsedBudget) merged.maxBudget = parsedBudget;

    const dateMatches = text.match(/\b\d{4}-\d{2}-\d{2}\b/g);
    if (dateMatches && dateMatches.length >= 2) {
      try {
        const d1 = normalizeUtcDate(dateMatches[0]);
        const d2 = normalizeUtcDate(dateMatches[1]);
        if (d2 > d1) {
          merged.checkIn = dateMatches[0];
          merged.checkOut = dateMatches[1];
        }
      } catch {
        merged.checkIn = previous.checkIn;
      }
    }

    for (const entry of CATEGORY_PATTERNS) {
      if (entry.regex.test(text)) {
        merged.category = entry.key;
        break;
      }
    }

    const matchedAmenities = KNOWN_AMENITIES.filter((a) =>
      new RegExp(`\\b${a}\\b`, "i").test(text),
    );
    if (matchedAmenities.length > 0) {
      merged.amenities = matchedAmenities;
    }

    const activeCities = await Listing.distinct("city", { isActive: { $ne: false } });
    const lowerText = text.toLowerCase();
    const matchedCity = activeCities.find(
      (c) => typeof c === "string" && c.trim().length > 1 && lowerText.includes(c.trim().toLowerCase()),
    );
    if (matchedCity) {
      merged.city = matchedCity.trim();
    } else {
      const inCityMatch = text.match(/\bin\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/);
      if (inCityMatch && !/january|february|march|april|may|june|july|august|september|october|november|december/i.test(inCityMatch[1])) {
        merged.city = inCityMatch[1].trim();
      }
    }
  }

  for (const [key, val] of Object.entries(explicit || {})) {
    if (val !== undefined && val !== "" && !(Array.isArray(val) && val.length === 0)) {
      merged[key] = val;
    }
  }

  if (merged.pricingModel === "any") {
    delete merged.pricingModel;
  }
  if (merged.category === "all") {
    delete merged.category;
  }

  return merged;
};

const computeVerifiedCandidateSnapshot = (listing, requirements) => {
  const effectiveModel =
    requirements.pricingModel === "monthly" && ["monthly", "both"].includes(listing.pricingModel)
      ? "monthly"
      : requirements.pricingModel === "nightly" && ["nightly", "both"].includes(listing.pricingModel)
        ? "nightly"
        : listing.pricingModel === "monthly"
          ? "monthly"
          : "nightly";

  let quote = null;
  let dateQuoteApplied = false;

  if (requirements.checkIn && requirements.checkOut) {
    try {
      quote = calculateBookingQuote({
        listing,
        checkIn: requirements.checkIn,
        checkOut: requirements.checkOut,
        pricingModel: effectiveModel,
      });
      dateQuoteApplied = true;
    } catch {
      quote = null;
    }
  }

  if (!quote) {
    const start = new Date(Date.UTC(2026, 5, 1));
    const days = effectiveModel === "monthly" ? Math.max(1, listing.minStayMonths || 1) * 30 : 3;
    const end = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
    try {
      quote = calculateBookingQuote({
        listing,
        checkIn: start,
        checkOut: end,
        pricingModel: effectiveModel,
      });
    } catch {
      quote = null;
    }
  }

  const unitRate =
    effectiveModel === "monthly"
      ? Number(listing.rentPerMonth || listing.rent || 0)
      : Number(listing.rentPerNight || listing.rent || 0);

  return {
    listingId: String(listing._id),
    title: listing.title,
    city: listing.city,
    landMark: listing.landMark,
    category: listing.category,
    pricingModel: listing.pricingModel,
    effectivePricingModel: effectiveModel,
    unitRate,
    rentPerNight: listing.rentPerNight ?? listing.rent,
    rentPerMonth: listing.rentPerMonth ?? null,
    image1: listing.image1,
    ratingsAverage: Number(listing.ratingsAverage || 0),
    ratingsCount: Number(listing.ratingsCount || 0),
    maxGuests: listing.maxGuests,
    bedrooms: listing.bedrooms,
    bathrooms: listing.bathrooms,
    amenities: listing.amenities || [],
    bookingMode: listing.bookingMode || "instant",
    hasVirtualTour: (listing.virtualTours?.length || 0) > 0,
    hasVideo: Boolean(listing.propertyVideo?.url),
    availableForDates: Boolean(requirements.checkIn && requirements.checkOut),
    dateQuoteApplied,
    quote,
  };
};

const fetchVerifiedCandidates = async (requirements) => {
  const query = {
    city: requirements.city,
    category: requirements.category,
    pricingModel: requirements.pricingModel,
    guests: requirements.guests,
    bedrooms: requirements.bedrooms,
    amenities: requirements.amenities,
    checkIn: requirements.checkIn,
    checkOut: requirements.checkOut,
    sort: "rating_desc",
    limit: 12,
  };

  if (requirements.maxBudget && !(requirements.checkIn && requirements.checkOut)) {
    query.maxPrice = requirements.maxBudget;
  }

  const { items } = await listPublicListings(query);
  let snapshots = items.map((item) => computeVerifiedCandidateSnapshot(item, requirements));

  if (requirements.checkIn && requirements.checkOut) {
    snapshots = snapshots.filter((s) => s.dateQuoteApplied && s.quote);
  }

  if (requirements.maxBudget && requirements.checkIn && requirements.checkOut) {
    const withinTotal = snapshots.filter(
      (s) => s.quote && s.quote.totalAmount <= requirements.maxBudget,
    );
    if (withinTotal.length > 0) {
      snapshots = withinTotal;
    } else {
      snapshots = snapshots.filter((s) => s.unitRate <= requirements.maxBudget);
    }
  }

  if (snapshots.length === 0 && (requirements.maxBudget || requirements.amenities?.length)) {
    const relaxed = await listPublicListings({
      city: requirements.city,
      category: requirements.category,
      pricingModel: requirements.pricingModel,
      guests: requirements.guests,
      checkIn: requirements.checkIn,
      checkOut: requirements.checkOut,
      sort: "rating_desc",
      limit: 6,
    });
    snapshots = relaxed.items
      .map((item) => ({
        ...computeVerifiedCandidateSnapshot(item, requirements),
        relaxedMatch: true,
      }))
      .filter((s) => !(requirements.checkIn && requirements.checkOut) || s.dateQuoteApplied);
  }

  snapshots.sort((a, b) => {
    const ratingDiff = (b.ratingsAverage || 0) - (a.ratingsAverage || 0);
    if (Math.abs(ratingDiff) > 0.25) return ratingDiff;
    const mediaDiff =
      Number(b.hasVirtualTour) + Number(b.hasVideo) - (Number(a.hasVirtualTour) + Number(a.hasVideo));
    if (mediaDiff !== 0) return mediaDiff;
    return (a.unitRate || 0) - (b.unitRate || 0);
  });

  return snapshots.slice(0, 5);
};

const buildCandidateReason = (cand, requirements) => {
  const parts = [`${cand.city} (${cand.category})`];
  if (cand.dateQuoteApplied && cand.quote) {
    parts.push(`verified total ₹${cand.quote.totalAmount} for selected dates`);
  } else {
    const unitLabel = cand.effectivePricingModel === "monthly" ? "/month" : "/night";
    parts.push(`₹${cand.unitRate}${unitLabel}`);
  }
  if (cand.ratingsCount > 0) {
    parts.push(`${cand.ratingsAverage.toFixed(1)}★ (${cand.ratingsCount} reviews)`);
  }
  if (cand.hasVirtualTour) {
    parts.push("includes 360° virtual tour");
  }
  if (requirements.guests) {
    parts.push(`fits up to ${cand.maxGuests} guests`);
  }
  return parts.join(" · ");
};

const buildFallbackAssistantResult = ({ message, requirements, candidates, reasonCode }) => {
  const isBookingActionAttempt = /\b(book now|confirm booking|pay now|complete payment|charge)\b/i.test(
    message,
  );

  if (candidates.length === 0) {
    return {
      aiMode: "fallback",
      fallbackReason: reasonCode,
      reply:
        "I searched BookMyStay's verified database, and no properties match all of your current filters or dates. Try widening your budget, choosing different dates, or removing a filter.",
      recommendations: [],
    };
  }

  const top = candidates.slice(0, 3);
  const summaryLines = top.map((c, idx) => `${idx + 1}. ${c.title} — ${buildCandidateReason(c, requirements)}`);
  const prefix = isBookingActionAttempt
    ? "I cannot confirm bookings or process payments directly in chat. Open a property page below to hold dates and complete simulated checkout. Verified matches:\n"
    : top[0].relaxedMatch
      ? "No exact match met every strict constraint, so here are the closest verified properties available in BookMyStay:\n"
      : "Here are the top verified properties from BookMyStay matching your criteria:\n";

  return {
    aiMode: "fallback",
    fallbackReason: reasonCode,
    reply: `${prefix}${summaryLines.join("\n")}`,
    recommendations: top.map((c) => ({
      ...c,
      reason: buildCandidateReason(c, requirements),
    })),
  };
};

const groundGeminiOutput = (parsed, candidates, message, requirements) => {
  const candidateMap = new Map(candidates.map((c) => [c.listingId, c]));
  const groundedRecs = [];
  const seen = new Set();

  for (const item of parsed.recommendations || []) {
    const verified = candidateMap.get(item.listingId);
    if (!verified || seen.has(item.listingId)) continue;
    seen.add(item.listingId);
    groundedRecs.push({
      ...verified,
      reason: item.reason,
    });
  }

  if (groundedRecs.length === 0 && candidates.length > 0) {
    for (const cand of candidates.slice(0, 3)) {
      groundedRecs.push({
        ...cand,
        reason: buildCandidateReason(cand, requirements),
      });
    }
  }

  let safeReply = parsed.reply;
  if (
    /\b(booking confirmed|payment succeeded|reservation confirmed|i have booked)\b/i.test(safeReply) &&
    !/cannot\s+confirm/i.test(safeReply)
  ) {
    safeReply =
      "Note: Bookings and simulated payments must be completed directly on the property page and checkout screen. Here are your verified property options:\n" +
      groundedRecs.map((c, idx) => `${idx + 1}. ${c.title} — ${c.reason}`).join("\n");
  }

  return {
    aiMode: "gemini",
    fallbackReason: null,
    reply: safeReply,
    recommendations: groundedRecs,
  };
};

const callFreeGeminiModel = async ({ message, requirements, candidates, history = [] }) => {
  const env = getEnv();
  if (!env.GEMINI_API_KEY) {
    return buildFallbackAssistantResult({
      message,
      requirements,
      candidates,
      reasonCode: "GEMINI_API_KEY_NOT_CONFIGURED",
    });
  }

  if (!FREE_GEMINI_MODELS.includes(env.GEMINI_MODEL)) {
    throw new AppError("Unsupported Gemini model configuration", 500, "INVALID_AI_MODEL");
  }

  if (candidates.length === 0) {
    return buildFallbackAssistantResult({
      message,
      requirements,
      candidates,
      reasonCode: "NO_MATCHING_LISTINGS",
    });
  }

  const compactCandidates = candidates.map((c) => ({
    listingId: c.listingId,
    title: c.title,
    city: c.city,
    landMark: c.landMark,
    category: c.category,
    pricingModel: c.pricingModel,
    effectivePricingModel: c.effectivePricingModel,
    unitRateInr: c.unitRate,
    verifiedQuote: c.quote
      ? {
          pricingModel: c.quote.pricingModel,
          nights: c.quote.nights,
          months: c.quote.months,
          extraNights: c.quote.extraNights,
          proratedAmount: c.quote.proratedAmount,
          discountAmount: c.quote.discountAmount,
          serviceFee: c.quote.serviceFee,
          tax: c.quote.tax,
          securityDeposit: c.quote.securityDeposit,
          totalAmount: c.quote.totalAmount,
          dateQuoteApplied: c.dateQuoteApplied,
        }
      : null,
    maxGuests: c.maxGuests,
    bedrooms: c.bedrooms,
    bathrooms: c.bathrooms,
    amenities: c.amenities,
    ratingsAverage: c.ratingsAverage,
    ratingsCount: c.ratingsCount,
    hasVirtualTour: c.hasVirtualTour,
    hasVideo: c.hasVideo,
    bookingMode: c.bookingMode,
  }));

  const recentHistory = history.slice(-8).map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const promptPayload = JSON.stringify({
    userMessage: message,
    extractedRequirements: requirements,
    verifiedDatabaseProperties: compactCandidates,
  });

  const systemInstruction = [
    "You are the BookMyStay AI Booking Assistant.",
    "You MUST ONLY recommend properties from verifiedDatabaseProperties using their exact listingId.",
    "NEVER invent properties, prices, availability dates, or discounts not present in verifiedDatabaseProperties.",
    "NEVER claim a booking or payment is confirmed. Direct users to click a property card to hold dates and complete simulated checkout.",
    "Compare nightly and monthly stays accurately using verifiedQuote when provided.",
    "Return strict JSON matching the schema with a helpful concise reply and top recommendations ordered by fit.",
  ].join(" ");

  try {
    const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    const responsePromise = ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: [
        ...recentHistory,
        {
          role: "user",
          parts: [{ text: promptPayload }],
        },
      ],
      config: {
        systemInstruction,
        temperature: 0.25,
        maxOutputTokens: 700,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  listingId: { type: Type.STRING },
                  reason: { type: Type.STRING },
                },
                required: ["listingId", "reason"],
              },
            },
          },
          required: ["reply", "recommendations"],
        },
      },
    });

    let timerId;
    const timeoutPromise = new Promise((_, reject) => {
      timerId = setTimeout(() => reject(new Error("Gemini request timed out")), GEMINI_TIMEOUT_MS);
    });

    const response = await Promise.race([responsePromise, timeoutPromise]).finally(() =>
      clearTimeout(timerId),
    );

    const rawText = typeof response?.text === "function" ? response.text() : response?.text;
    const parsedJson = JSON.parse(String(rawText || "{}"));
    const validated = geminiResponseSchema.parse(parsedJson);
    return groundGeminiOutput(validated, candidates, message, requirements);
  } catch (error) {
    logger.warn(
      { errName: error?.name, status: error?.status, message: error?.message },
      "Gemini assistant unavailable, falling back to deterministic recommendations",
    );
    return buildFallbackAssistantResult({
      message,
      requirements,
      candidates,
      reasonCode: "GEMINI_UNAVAILABLE_FALLBACK",
    });
  }
};

export const generateAiRecommendations = async ({ userId, message = "", requirements = {} }) => {
  const mergedRequirements = await extractPromptRequirements(message, requirements, {});
  const candidates = await fetchVerifiedCandidates(mergedRequirements);
  const effectivePrompt = message.trim() || "Find matching verified properties for my stay criteria.";
  const assistantResult = await callFreeGeminiModel({
    message: effectivePrompt,
    requirements: mergedRequirements,
    candidates,
    history: [],
  });

  const session = await AiSession.create({
    user: userId,
    requirements: mergedRequirements,
    candidateListingIds: candidates.map((c) => c.listingId),
    messages: [
      { role: "user", content: effectivePrompt },
      {
        role: "assistant",
        content: assistantResult.reply,
        recommendations: assistantResult.recommendations,
        aiMode: assistantResult.aiMode,
      },
    ],
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  return {
    sessionId: String(session._id),
    requirements: mergedRequirements,
    aiMode: assistantResult.aiMode,
    fallbackReason: assistantResult.fallbackReason,
    reply: assistantResult.reply,
    recommendations: assistantResult.recommendations,
    messages: session.messages,
  };
};

export const continueAiChatSession = async ({ userId, sessionId, message, requirements = {} }) => {
  let session = null;
  if (sessionId) {
    session = await AiSession.findById(sessionId);
    if (!session) {
      throw new AppError("AI conversation session not found", 404, "AI_SESSION_NOT_FOUND");
    }
    if (!session.user || String(session.user) !== String(userId)) {
      throw new AppError("You do not have permission to access this AI session", 403, "FORBIDDEN");
    }
  }

  const prevRequirements = session?.requirements || {};
  const mergedRequirements = await extractPromptRequirements(message, requirements, prevRequirements);
  const candidates = await fetchVerifiedCandidates(mergedRequirements);

  const assistantResult = await callFreeGeminiModel({
    message,
    requirements: mergedRequirements,
    candidates,
    history: session?.messages || [],
  });

  if (!session) {
    session = await AiSession.create({
      user: userId,
      requirements: mergedRequirements,
      candidateListingIds: candidates.map((c) => c.listingId),
      messages: [
        { role: "user", content: message },
        {
          role: "assistant",
          content: assistantResult.reply,
          recommendations: assistantResult.recommendations,
          aiMode: assistantResult.aiMode,
        },
      ],
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
  } else {
    session.requirements = mergedRequirements;
    session.candidateListingIds = candidates.map((c) => c.listingId);
    session.messages.push(
      { role: "user", content: message },
      {
        role: "assistant",
        content: assistantResult.reply,
        recommendations: assistantResult.recommendations,
        aiMode: assistantResult.aiMode,
      },
    );
    if (session.messages.length > MAX_SESSION_MESSAGES) {
      session.messages = session.messages.slice(-MAX_SESSION_MESSAGES);
    }
    session.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await session.save();
  }

  return {
    sessionId: String(session._id),
    requirements: mergedRequirements,
    aiMode: assistantResult.aiMode,
    fallbackReason: assistantResult.fallbackReason,
    reply: assistantResult.reply,
    recommendations: assistantResult.recommendations,
    messages: session.messages,
  };
};

export const listUserAiSessions = async (userId, limit = 15) => {
  const sessions = await AiSession.find({ user: userId })
    .select("requirements messages updatedAt createdAt")
    .sort({ updatedAt: -1 })
    .limit(limit);

  return sessions.map((s) => {
    const firstUserMsg = s.messages.find((m) => m.role === "user");
    return {
      sessionId: String(s._id),
      title: firstUserMsg?.content?.slice(0, 80) || s.requirements?.city || "Stay search",
      requirements: s.requirements,
      messageCount: s.messages.length,
      updatedAt: s.updatedAt,
    };
  });
};

export const getAiSessionById = async (userId, sessionId) => {
  const session = await AiSession.findById(sessionId);
  if (!session) {
    throw new AppError("AI conversation session not found", 404, "AI_SESSION_NOT_FOUND");
  }
  if (!session.user || String(session.user) !== String(userId)) {
    throw new AppError("You do not have permission to access this AI session", 403, "FORBIDDEN");
  }
  return {
    sessionId: String(session._id),
    requirements: session.requirements,
    messages: session.messages,
    updatedAt: session.updatedAt,
  };
};

export const deleteAiSessionById = async (userId, sessionId) => {
  const session = await AiSession.findById(sessionId);
  if (!session) {
    throw new AppError("AI conversation session not found", 404, "AI_SESSION_NOT_FOUND");
  }
  if (!session.user || String(session.user) !== String(userId)) {
    throw new AppError("You do not have permission to delete this AI session", 403, "FORBIDDEN");
  }
  await AiSession.deleteOne({ _id: sessionId });
  return { deleted: true, sessionId: String(sessionId) };
};
