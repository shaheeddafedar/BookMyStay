import mongoose from "mongoose";

const aiMessageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    recommendations: {
      type: mongoose.Schema.Types.Mixed,
      default: [],
    },
    aiMode: {
      type: String,
      enum: ["gemini", "fallback"],
      default: "gemini",
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
);

const aiSessionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    requirements: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    candidateListingIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Listing",
      },
    ],
    messages: {
      type: [aiMessageSchema],
      default: [],
    },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  },
  { timestamps: true },
);

aiSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const AiSession = mongoose.model("AiSession", aiSessionSchema);

export default AiSession;
