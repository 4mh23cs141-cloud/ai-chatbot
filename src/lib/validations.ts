import { z } from "zod";

export const AVAILABLE_MODELS = [
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash-Lite",
    description: "Fast & lightweight for everyday chat",
  },
  {
    id: "gemini-flash-latest",
    label: "Gemini Flash Latest",
    description: "Balanced speed and reasoning",
  },
] as const;

export const ALLOWED_MODEL_IDS = AVAILABLE_MODELS.map((m) => m.id);

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(60, "Name must be at most 60 characters"),
  email: z.string().trim().email("Please enter a valid email address"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(100, "Password must be at most 100 characters"),
});

export const chatRequestSchema = z.object({
  conversationId: z.string().cuid().optional(),
  message: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(16000, "Message is too long"),
  model: z.string().optional(),
  regenerate: z.boolean().optional(),
});

export const renameConversationSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title cannot be empty")
    .max(100, "Title must be at most 100 characters"),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(60, "Name must be at most 60 characters"),
  image: z
    .string()
    .trim()
    .url("Avatar must be a valid URL")
    .or(z.literal(""))
    .optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(6, "New password must be at least 6 characters")
    .max(100, "New password must be at most 100 characters"),
});

export const updateSettingsSchema = z.object({
  theme: z.enum(["light", "dark"]),
  model: z.enum(["gemini-3.5-flash-lite", "gemini-flash-latest"]),
  customInstructions: z
    .string()
    .max(2000, "Custom instructions must be at most 2000 characters")
    .optional()
    .nullable(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
