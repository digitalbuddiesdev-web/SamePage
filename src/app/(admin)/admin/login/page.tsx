import { Suspense } from "react";
import { AdminLoginScreen } from "@/admin/admin-login-screen";

export default function Page() {
  return (
    <Suspense fallback={<main className="admin-login-shell"><div className="admin-login-card"><p className="admin-muted">Loading...</p></div></main>}>
      <AdminLoginScreen />
    </Suspense>
  );
}
