import {
  continueAiChatSession,
  deleteAiSessionById,
  generateAiRecommendations,
  getAiSessionById,
  listUserAiSessions,
} from "../services/ai.service.js";

export const recommendStays = async (req, res, next) => {
  try {
    const result = await generateAiRecommendations({
      userId: req.userId,
      ...req.validated.body,
    });
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

export const chatWithAssistant = async (req, res, next) => {
  try {
    const result = await continueAiChatSession({
      userId: req.userId,
      ...req.validated.body,
    });
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

export const getAiSessions = async (req, res, next) => {
  try {
    const sessions = await listUserAiSessions(req.userId, req.validated.query.limit);
    return res.status(200).json({ sessions });
  } catch (error) {
    return next(error);
  }
};

export const getAiSessionDetail = async (req, res, next) => {
  try {
    const session = await getAiSessionById(req.userId, req.validated.params.sessionId);
    return res.status(200).json(session);
  } catch (error) {
    return next(error);
  }
};

export const removeAiSession = async (req, res, next) => {
  try {
    const result = await deleteAiSessionById(req.userId, req.validated.params.sessionId);
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};
