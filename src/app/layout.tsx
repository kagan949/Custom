import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/shared/theme-provider";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = {
  title: {
    default: "ASCEND — Personal growth system",
    template: "%s · ASCEND",
  },
  description:
    "ASCEND is a personal planning system: yearly, monthly, weekly and daily goals with focus sessions, reading, learning and real analytics. All data stays in your browser.",
  applicationName: "ASCEND",
  keywords: ["goals", "planning", "productivity", "focus timer", "analytics", "journal"],
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f5f2" },
    { media: "(prefers-color-scheme: dark)", color: "#101012" },
  ],
};

const themeScript = `
(function(){
  try {
    var stored = localStorage.getItem('ascend-theme');
    var mql = window.matchMedia('(prefers-color-scheme: dark)');
    var theme = stored || 'system';
    var dark = theme === 'dark' || (theme === 'system' && mql.matches);
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <ThemeProvider>
          <AppShell>{children}</AppShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
