import type { Metadata, Viewport } from "next";
import { Shell } from "@/website/components/shell";
import { StoreProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: "Same Page - anonymous conversations, any time",
  description:
    "Anonymous, conversation-first connection, open 24/7. Drop into instant chat now, or join the nightly 9:00 PM IST blind-date room: seven minutes, one stranger, a mutual reveal.",
};

export const viewport: Viewport = {
  themeColor: "#070910",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function WebsiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-background">
      <StoreProvider>
        <Shell>{children}</Shell>
      </StoreProvider>
    </div>
  );
}
