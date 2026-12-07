import "server-only";
import { z } from "zod";

/**
 * Server-side environment, validated once at first use. Variable names match
 * target-jobs (`src/env.js`) where the two overlap so keys can be moved over.
 */
const schema = z.object({
  DATABASE_URL: z.string().min(1),
  /** Public base URL of this site, used for payment return and webhook URLs. */
  APP_URL: z.string().url().default("http://localhost:3000"),

  ADMIN_PASSWORD: z.string().min(8, "ADMIN_PASSWORD must be at least 8 characters"),
  ADMIN_SESSION_SECRET: z.string().min(32, "ADMIN_SESSION_SECRET must be at least 32 characters"),

  CHAPA_SECRET_KEY: z.string().optional(),
  CHAPA_WEBHOOK_SECRET: z.string().optional(),

  TELEBIRR_DEV_MODE: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  Fabric_App_ID: z.string().optional(),
  App_Secret: z.string().optional(),
  Merchant_AppId: z.string().optional(),
  Short_Code: z.string().optional(),
  TELEBIRR_PRIVATE_KEY_PEM: z.string().optional(),
  TELEBIRR_WEBHOOK_PUBLIC_KEY: z.string().optional(),
});

type Env = z.infer<typeof schema>;

let cached: Env | null = null;

function load(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment variables (see .env.example):\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}

/** Lazily validated so `next build` doesn't need runtime secrets. */
export const env = new Proxy({} as Env, {
  get: (_, key: string) => load()[key as keyof Env],
});

export type PaymentProviderKey = "chapa" | "telebirr";

/** Providers whose credentials are configured. Unconfigured ones are hidden. */
export function enabledProviders(): PaymentProviderKey[] {
  const out: PaymentProviderKey[] = [];
  if (env.CHAPA_SECRET_KEY) out.push("chapa");
  if (
    env.Fabric_App_ID &&
    env.App_Secret &&
    env.Merchant_AppId &&
    env.Short_Code &&
    env.TELEBIRR_PRIVATE_KEY_PEM
  ) {
    out.push("telebirr");
  }
  return out;
}
