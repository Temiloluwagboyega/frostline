import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Responder console",
  description: "Live priority queue, map and warnings for responders coordinating winter emergencies.",
};

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  return children;
}
