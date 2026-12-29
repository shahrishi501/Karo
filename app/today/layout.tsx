import { Suspense, type ReactNode } from "react";
import MemberLayout from "@/components/MemberLayout";
import { AgendaLoading } from "./components/AgendaLoading";

export default function TodayLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AgendaLoading />}>
      <MemberLayout>{children}</MemberLayout>
    </Suspense>
  );
}
