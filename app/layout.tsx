import type { Metadata } from "next";
import { Quicksand } from "next/font/google";
import "./globals.css";

const quicksand = Quicksand({
  subsets: ["latin"],
  variable: "--font-quicksand",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Tomodachi AI",
  description: "A cozy island where your digital life turns into useful work.",
};

const criticalCss = `
:root {
  color-scheme: only light;
  background: #faf6ee;
}

html,
body {
  min-height: 100%;
  margin: 0;
  background: #faf6ee;
  color: #2d2a26;
  font-family: var(--font-quicksand), Nunito, ui-rounded, system-ui, sans-serif;
}

[data-app-shell],
[data-app-shell] * {
  box-sizing: border-box;
}

[data-app-shell] {
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  padding: 40px 48px;
  background:
    linear-gradient(135deg, rgb(245 200 160 / 0.18), transparent 42%),
    linear-gradient(215deg, rgb(186 212 229 / 0.24), transparent 46%),
    #faf6ee;
  color: #2d2a26;
}

[data-app-shell] > div:last-of-type {
  position: relative;
  width: 100%;
  max-width: 72rem;
  min-height: calc(100vh - 5rem);
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
}

[data-welcome-screen] {
  width: 100%;
  max-width: 64rem;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 380px;
  align-items: center;
  gap: 48px;
}

[data-welcome-screen] h1 {
  max-width: 48rem;
  margin: 0;
  font-size: clamp(3.25rem, 6.4vw, 5.4rem);
  line-height: 0.95;
}

[data-welcome-screen] p {
  margin: 0;
}

[data-welcome-actions] {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 40px;
}

[data-welcome-preview] {
  min-height: 330px;
  border: 1px solid rgb(184 200 168 / 0.65);
  border-radius: 8px;
  background: rgb(251 253 247 / 0.78);
  box-shadow: 0 18px 55px rgb(97 75 45 / 0.12);
}

button {
  font: inherit;
}
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={quicksand.variable}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: criticalCss }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
