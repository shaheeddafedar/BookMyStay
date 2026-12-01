import { z } from "zod";

export const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name cannot exceed 80 characters"),
  email: z.string().trim().toLowerCase().email("Valid email address is required"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(128, "Password cannot exceed 128 characters"),
  role: z.enum(["guest", "host"]).optional().default("guest"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email address is required"),
  password: z.string().min(1, "Password is required"),
});
