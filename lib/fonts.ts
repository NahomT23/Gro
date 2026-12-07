import { Noto_Sans_Ethiopic, Outfit } from "next/font/google";

export const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

/** Outfit has no Ethiopic glyphs; Amharic text falls back to this font. */
export const notoEthiopic = Noto_Sans_Ethiopic({
  variable: "--font-ethiopic",
  subsets: ["ethiopic"],
  weight: ["400", "500", "600", "700", "800"],
});

export const fontVariables = `${outfit.variable} ${notoEthiopic.variable}`;
