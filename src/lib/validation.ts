import { z } from "zod";
export const roleSchema = z.enum(["farmer", "owner"]);
export const emailSchema = z.email("Enter a valid email address.").trim();
const password = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(128, "Use at most 128 characters.");
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
});
export const resetSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "Your passwords must match.",
  });
export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name.").max(100),
    email: emailSchema,
    password,
    confirm: z.string(),
    role: roleSchema,
    terms: z.literal("on", { error: "Please acknowledge the terms." }),
  })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "Your passwords must match.",
  });
