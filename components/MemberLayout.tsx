import { redirect } from "next/navigation";
import { ownerId } from "@/services/memory";

export default async function MemberLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await ownerId())) redirect("/#features");
  return children;
}
