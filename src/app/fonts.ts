import { Big_Shoulders, Hanken_Grotesk, Martian_Mono } from "next/font/google";

/** Headings, tool names and the big letters. The optical size axis keeps small labels open and large ones tight. */
const shoulders = Big_Shoulders({ subsets: ["latin"], axes: ["opsz"], variable: "--font-shoulders", adjustFontFallback: false, fallback: ["Arial Narrow", "sans-serif"] });
/** Everything you read. */
const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });
/** Code. The width axis lets phones show more of each line. */
const martian = Martian_Mono({ subsets: ["latin"], axes: ["wdth"], variable: "--font-martian" });

export const fontVariables = `${shoulders.variable} ${hanken.variable} ${martian.variable}`;
