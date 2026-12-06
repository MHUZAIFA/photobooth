import type { Metadata } from "next";
import { ProHome } from "@/components/ProHome";

export const metadata: Metadata = { title: "Home", robots: { index: false, follow: false } };

export default function MePage() {
  return <ProHome />;
}
