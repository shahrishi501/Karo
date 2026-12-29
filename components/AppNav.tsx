"use client";
import { GenieVoice, useOpenVoice } from "./GenieVoice";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { House, MessagesSquare, BookUser, Layers } from "lucide-react";
export function useSpacesView() {
  const [active, set] = useState(false);
  const path = usePathname();
  useEffect(() => {
    function sync() {
      set(location.hash === "#spaces");
    }
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [path]);
  return path === "/today" && active;
}
export function AppNav() {
  const openVoice = useOpenVoice();
  const path = usePathname(),
    spaces = useSpacesView();
  if (!["/today", "/chat", "/memory", "/profile"].includes(path)) return null;
  return (
    <>
      <nav className="appTabs" aria-label="Main">
        {(
          [
            ["/today", "Today", House],
            ["/today#spaces", "Spaces", Layers],
            ["/chat", "Genie", MessagesSquare],
            ["/memory", "Memory", BookUser],
          ] as const
        ).map(([href, label, Icon]) => {
          const content = (
            <>
              <Icon size={22} />
              {label}
            </>
          );
          const current =
            (spaces ? "/today#spaces" : path) === href ? "page" : undefined;
          return (
            <a
              key={href}
              aria-current={current}
              href={
                path === "/today" && href.startsWith("/today")
                  ? href.includes("#")
                    ? "#spaces"
                    : "#today"
                  : href
              }
            >
              {content}
            </a>
          );
        })}
      </nav>
      {path !== "/chat" && <GenieVoice onPress={() => openVoice()} />}
    </>
  );
}
