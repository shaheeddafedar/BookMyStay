import { z } from "zod";
import { objectIdSchema } from "./common.validator.js";

const parseStringArray = (val) => {
  if (val === undefined || val === null || val === "") return undefined;
  if (Array.isArray(val)) return val.map((item) => String(item).trim());
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return parsed.map((item) => String(item).trim());
    } catch {
      return [val.trim()];
    }
  }
  return undefined;
};

export const addTourScenesBodySchema = z.object({
  roomName: z.string().trim().max(80).optional(),
  roomNames: z.preprocess(parseStringArray, z.array(z.string().trim().min(1).max(80)).optional()),
  description: z.string().trim().max(300).optional(),
  descriptions: z.preprocess(parseStringArray, z.array(z.string().trim().max(300)).optional()),
});

export const updateTourSceneBodySchema = z.object({
  roomName: z.string().trim().min(1).max(80).optional(),
  description: z.string().trim().max(300).optional(),
  order: z.coerce.number().int().min(0).max(50).optional(),
});

export const reorderTourScenesBodySchema = z.object({
  sceneIds: z.array(objectIdSchema).min(1),
});

export const tourSceneParamSchema = z.object({
  id: objectIdSchema,
  tourId: objectIdSchema,
});
