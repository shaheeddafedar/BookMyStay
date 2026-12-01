import mongoose from "mongoose";
import { z } from "zod";

export const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => mongoose.isValidObjectId(val), {
    message: "Invalid MongoDB ObjectId",
  });

export const idParamSchema = z.object({
  id: objectIdSchema,
});
