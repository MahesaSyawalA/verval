import type { Metadata } from "next";
import { LogoutCard } from "@/modules/auth";

export const metadata: Metadata = {
  title: "Keluar",
};

export default function LogoutPage() {
  return <LogoutCard />;
}
