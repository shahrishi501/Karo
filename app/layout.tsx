import { AppNav } from "@/components/AppNav";
import "@fontsource-variable/manrope";
import "./style.css";
import "./welcome.css";
import "./landing.css";
import "./memory.css";
import "./mobile.css";
import "./plans.css";
export const metadata = {
  title: "Karo · Daily assistant",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/star.svg", apple: "/192.png" },
};
export const viewport = { themeColor: "#ffffff", viewportFit: "cover" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <AppNav />
      </body>
    </html>
  );
}
import "./spaces.css";
