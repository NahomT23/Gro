/**
 * Creates the settings row and a starter product (inactive, price 0).
 * Safe to run more than once. Usage: pnpm db:seed
 */
import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { products, settings } from "../server/db/schema";

config({ path: ".env.local" });
config();

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const pool = new Pool({ connectionString: url });
  const db = drizzle(pool);

  await db.insert(settings).values({ id: 1 }).onConflictDoNothing();

  const existing = await db.select({ id: products.id }).from(products).limit(1);
  if (existing.length === 0) {
    await db.insert(products).values({
      name: "Gro Bulla",
      description: "Nutrient-fortified bulla for kids.",
      imagePath: "/images/packageImage.png",
      priceEtb: "0",
      active: false,
    });
    console.log("Seeded starter product (inactive). Set its price in /admin/products, then activate it.");
  } else {
    console.log("Products already exist; left them unchanged.");
  }

  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
