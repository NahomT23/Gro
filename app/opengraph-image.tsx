import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

// Social preview card (Telegram, WhatsApp, Facebook, LinkedIn, X...).
// Used by every page unless a page defines its own.

export const alt = "Gro Bulla: nutrient-fortified bulla for happy kids, from Southern Ethiopia";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const pack = await readFile(path.join(process.cwd(), "public/images/packageImage.png"));
  // Detect the real format: the file is named .png but is actually a JPEG.
  const mime = pack[0] === 0xff && pack[1] === 0xd8 ? "image/jpeg" : "image/png";
  const packSrc = `data:${mime};base64,${pack.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          background: "linear-gradient(135deg, #fbf7ef 0%, #fbf7ef 55%, #f6d77a 100%)",
          padding: "60px 70px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", flex: 1, paddingRight: 40 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 36 }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 16,
                background: "#107823",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
                <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
              </svg>
            </div>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 700, color: "#2b2418" }}>
              Gro <span style={{ color: "#107823", marginLeft: 10 }}>Bulla</span>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 72, lineHeight: 1.05, letterSpacing: -1.5, color: "#2b2418" }}>
            <span>Fueling happy</span>
            <span>growth with Bulla</span>
          </div>
          <div style={{ display: "flex", fontSize: 28, color: "#5c5444", marginTop: 28, lineHeight: 1.35 }}>
            Nutrient-fortified, easy to digest, from Southern Ethiopia.
          </div>
          <div style={{ display: "flex", fontSize: 24, color: "#107823", marginTop: 36, fontWeight: 700 }}>
            grofoodsplc.com
          </div>
        </div>
        <div
          style={{
            width: 440,
            height: 440,
            borderRadius: 48,
            background: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 30px 60px rgba(0,0,0,0.15)",
            overflow: "hidden",
          }}
        >
          <img src={packSrc} width={440} height={440} alt="" style={{ objectFit: "cover", borderRadius: 48 }} />
        </div>
      </div>
    ),
    size,
  );
}
