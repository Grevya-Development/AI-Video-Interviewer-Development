import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import "@livekit/components-styles";
import { Navbar } from "@/components/Navbar";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Grevya · AI Interviewer — Intelligent Video Hiring Platform",
  description:
    "Grevya AI Interviewer: AI-assisted video interviews with real-time transcription, intelligent follow-up questions, and structured evaluations.",
  icons: {
    icon: [
      { url: "/grevya-icon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/grevya-icon.svg",
    apple: "/grevya-icon.svg",
  },
};

import { getCurrentUser } from "@/lib/auth";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  return (
    <html lang="en" suppressHydrationWarning className={`h-full scroll-smooth ${inter.variable}`}>
      <head>
        <link rel="icon" type="image/svg+xml" href="/grevya-icon.svg" />
        <link rel="alternate icon" href="/grevya-icon.svg" />
        <link rel="apple-touch-icon" href="/grevya-icon.svg" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme');if(t==='dark'){document.documentElement.classList.add('dark')}else{document.documentElement.classList.remove('dark')}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="font-sans antialiased min-h-screen flex flex-col bg-[#FAF9F6] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 selection:bg-[#02A4EF]/25 selection:text-slate-900">
        <Navbar
          user={
            user
              ? {
                  email: user.email,
                  name: user.name,
                  avatarUrl: user.avatarUrl,
                  role: user.role,
                }
              : null
          }
        />
        <div className="flex-1 flex flex-col min-h-0 w-full">{children}</div>
      </body>
    </html>
  );
}
