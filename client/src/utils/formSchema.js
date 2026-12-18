import { z } from "zod";
const code = /^[a-z0-9_-]{2,32}$/i;
const limits = {
  name: [2, 60],
  "profile-name": [2, 60],
  fullName: [2, 60],
  addressLine1: [5, 200],
  addressLine2: [0, 200],
  city: [2, 100],
  state: [2, 100],
  title: [1, 80],
  description: [0, 400],
  newPassword: [8, 72],
};
export const formSchema = z
  .object({
    fields: z.array(
      z.object({
        key: z.string(),
        value: z.string(),
        issue: z.string().optional(),
        group: z.string().optional(),
      }),
    ),
  })
  .superRefine(({ fields }, ctx) => {
    const values = Object.fromEntries(fields.map((f) => [f.key, f.value]));
    const seen = new Set();
    fields.forEach(({ key, value, issue, group }, i) => {
      const problem = (message) =>
        ctx.addIssue({ code: "custom", message, path: ["fields", i, "value"] });
      if (issue) return problem(issue);
      if (!value) return;
      const trimmed = value.trim();
      const limitsForKey =
        key === "password" && values.confirmPassword !== undefined
          ? [8, 72]
          : limits[key];
      if (limitsForKey) {
        const [lo, hi] = limitsForKey;
        const n = /password/i.test(key) ? value.length : trimmed.length;
        if (n < lo || n > hi)
          return problem("Enter " + lo + " to " + hi + " characters.");
      }
      if (
        ["email", "security-new-email"].includes(key) &&
        !z.email().safeParse(trimmed).success
      )
        return problem("Enter a valid email address.");
      if (
        key === "confirmPassword" &&
        value !== (values.newPassword ?? values.password)
      )
        return problem("Passwords do not match.");
      if (key === "newPassword" && value === values.currentPassword)
        return problem("Choose a different password.");
      if (key === "phone" && !/^[6-9]\d{9}$/.test(value))
        return problem("Enter a valid 10-digit Indian mobile number.");
      if (key === "postalCode" && !/^[1-9]\d{5}$/.test(value))
        return problem("Enter a six-digit PIN code.");
      if (key === "coupon" || (key === "code" && values.kind)) {
        if (!code.test(trimmed))
          return problem("Use 2–32 letters, numbers, underscores or hyphens.");
      } else if (
        ["code", "verification-code", "security-email-code"].includes(key) &&
        !/^\d{6}$/.test(value)
      )
        return problem("Enter the six-digit code.");
      if (
        values.kind &&
        ["limit", "value", "maximum"].includes(key) &&
        +value <= 0
      )
        return problem("Enter an amount greater than zero.");
      if (key === "value" && values.kind === "percent" && +value > 100)
        return problem("Discount cannot exceed 100%.");
      if (key === "expiresAt" && Date.parse(value) <= Date.now())
        return problem("Choose a future expiry date.");
      if (key === "to" && values.from > value)
        return problem("End date cannot precede start date.");
      if (
        key === "listing-max-price" &&
        Number(values["listing-min-price"]) > Number(value)
      )
        return problem("Maximum price must be at least the minimum.");
      if (group) {
        const token = group + ":" + trimmed.toLowerCase();
        if (seen.has(token)) return problem("Use a unique value.");
        seen.add(token);
      }
    });
  });
