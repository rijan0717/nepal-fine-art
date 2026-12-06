import { z } from "zod";
import { ROLES } from "../db/models/people";

/**
 * Validation for creating a user account from the admin panel.
 *
 * Kept pure so unit tests can exercise email normalisation, password rules,
 * and the "make admin" toggle without a live database or Next.js runtime.
 */
export const createUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "User name is required")
    .max(120, "Name is too long"),
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Enter a valid email address")
    .toLowerCase(),
  password: z
    .string()
    .min(10, "Use at least 10 characters")
    .max(200, "That password is too long"),
  role: z.enum(ROLES).default("CUSTOMER"),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

export function parseCreateUserFormData(formData: FormData) {
  const makeAdmin = formData.get("makeAdmin") === "on";
  const rawRole = formData.get("role");
  const requestedRole = makeAdmin
    ? "ADMIN"
    : typeof rawRole === "string" && rawRole.length > 0
      ? rawRole
      : "CUSTOMER";

  return createUserSchema.safeParse({
    name: formData.get("name") ?? "",
    email: formData.get("email") ?? "",
    password: formData.get("password") ?? "",
    role: requestedRole,
  });
}
