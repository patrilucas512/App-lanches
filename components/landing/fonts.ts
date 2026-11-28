import { DM_Sans, JetBrains_Mono, Outfit } from "next/font/google";

// Mesmas letras da página inicial (app/page.tsx), para o cadastro e o login parecerem o mesmo site.
const sans = DM_Sans({ variable: "--f-sans", subsets: ["latin"], weight: ["400", "500", "700"] });
const display = Outfit({ variable: "--f-display", subsets: ["latin"], weight: ["500", "700", "800"] });
const mono = JetBrains_Mono({ variable: "--f-mono", subsets: ["latin"], weight: ["500", "600"] });

export const landingFontVars = `${sans.variable} ${display.variable} ${mono.variable}`;
