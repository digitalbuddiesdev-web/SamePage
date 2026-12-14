import type { Metadata, Viewport } from "next";
import { StoreProvider } from "@/lib/store";
import "@/admin/admin.css";

export const metadata: Metadata = {
  title: "Same Page Admin",
  description: "Admin panel for Same Page.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#060a12",
  colorScheme: "dark",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <div className="admin-root">{children}</div>
    </StoreProvider>
  );
}
