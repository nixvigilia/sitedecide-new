import { z } from "zod";

export const emailSchema = z.email("Enter a valid email address.").trim().toLowerCase();

export const passwordSchema = z.string().min(8, "Password must be at least 8 characters.");

export const PASSWORD_RULES = [
  { id: "length", label: "At least 8 characters", test: (value: string) => value.length >= 8 },
  { id: "lower", label: "One lowercase letter", test: (value: string) => /[a-z]/.test(value) },
  { id: "upper", label: "One uppercase letter", test: (value: string) => /[A-Z]/.test(value) },
  { id: "number", label: "One number", test: (value: string) => /\d/.test(value) },
  {
    id: "symbol",
    label: "One symbol",
    test: (value: string) => /[^A-Za-z0-9]/.test(value),
  },
] as const;

export const strongPasswordSchema = z.string().superRefine((value, ctx) => {
  for (const rule of PASSWORD_RULES) {
    if (!rule.test(value)) {
      ctx.addIssue({ code: "custom", message: `Password needs: ${rule.label.toLowerCase()}.` });
    }
  }
});

export const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

const passwordPair = {
  password: strongPasswordSchema,
  confirmPassword: z.string(),
};

function passwordsMatch(value: { password: string; confirmPassword: string }) {
  return value.password === value.confirmPassword;
}

export const signupSchema = z
  .object({
    email: emailSchema,
    ...passwordPair,
  })
  .refine(passwordsMatch, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const newPasswordSchema = z.object(passwordPair).refine(passwordsMatch, {
  message: "Passwords do not match.",
  path: ["confirmPassword"],
});

export function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message ?? "Check the form and try again.";
}
