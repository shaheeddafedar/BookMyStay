import express from "express";
import isAuth from "../middleware/isauth.js";
import { aiLimiter } from "../middleware/rateLimiter.js";
import { validate } from "../middleware/validate.js";
import {
  chatBodySchema,
  listSessionsQuerySchema,
  recommendBodySchema,
  sessionIdParamSchema,
} from "../validators/ai.validator.js";
import {
  chatWithAssistant,
  getAiSessionDetail,
  getAiSessions,
  recommendStays,
  removeAiSession,
} from "../controllers/ai.controller.js";

const aiRouter = express.Router();

aiRouter.use(isAuth);

aiRouter.get("/sessions", validate({ query: listSessionsQuerySchema }), getAiSessions);
aiRouter.get("/sessions/:sessionId", validate({ params: sessionIdParamSchema }), getAiSessionDetail);
aiRouter.delete("/sessions/:sessionId", validate({ params: sessionIdParamSchema }), removeAiSession);

aiRouter.post("/recommend", aiLimiter, validate({ body: recommendBodySchema }), recommendStays);
aiRouter.post("/chat", aiLimiter, validate({ body: chatBodySchema }), chatWithAssistant);

export default aiRouter;
