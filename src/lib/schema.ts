import { z } from "zod";

export const LoginInput = z.object({
  email: z.string().min(1, "Email is required").email("Invalid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const BuilderPromptInput = z.object({
  prompt: z.string().min(1, "Prompt is required").max(500, "Prompt too long"),
});

export const DeckInput = z.object({
  title: z.string().min(1).max(120),
});

export const SlideInput = z.object({
  deck_id: z.string().uuid(),
  title: z.string().min(1).max(120),
  content: z.string().min(1).max(5000),
});
