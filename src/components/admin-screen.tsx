"use client";

import { useEffect, useState } from "react";
import { StatusPill } from "@/components/status-pill";
import { getPartnerById, partners } from "@/lib/sample";
import { useStore } from "@/lib/store";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";

export function AdminScreen() {
  const { state, resetNight } = useStore();
  const [overview, setOverview] = useState<Record<string, number> | null>(null);
  const [remoteReports, setRemoteReports] = useState<Array<{ id: string; created_at: string; phase: string; reason: string; note: string }> | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "active" | "blocked">("all");
  const activePartner = getPartnerById(state.night.partnerId);

  async function resolveReport(id: string) {
    const supabase = createSupabaseClient();
    if (!supabase) return;
    const { error } = await supabase.rpc("resolve_report", { p_report_id: id });
    if (error) { setAdminError("Could not resolve report (admin access required)."); return; }
    setRemoteReports((current) => (current ?? []).filter((r) => r.id !== id));
    setOverview((current) => current ? { ...current, open_reports: Math.max(0, (current.open_reports ?? 1) - 1) } : current);
  }

  useEffect(() => {
    const supabase = createSupabaseClient();
    if (!supabase) return;
    void supabase.rpc("admin_overview").then(({ data, error }) => {
      if (error) setAdminError("Live moderation data is unavailable for this account.");
      else if (data && typeof data === "object") setOverview(data as Record<string, number>);
    });
    void supabase.from("reports").select("id,created_at,phase,reason,note").order("created_at", { ascending: false }).limit(100).then(({ data }) => {
      if (data) setRemoteReports(data as Array<{ id: string; created_at: string; phase: string; reason: string; note: string }>);
    });
  }, []);

  const filteredMatches = state.matches.filter((m) => {
    if (filter === "active") return !m.blocked;
    if (filter === "blocked") return m.blocked;
    return true;
  });

  const phaseLabel =
    state.night.phase === "idle"
      ? "UPCOMING"
      : state.night.phase === "waiting"
        ? "IN QUEUE"
        : state.night.phase === "room"
          ? "IN ROOM"
          : state.night.phase === "reveal"
            ? "REVEAL PENDING"
            : state.night.phase === "matched"
              ? "MUTUAL MATCH"
              : "SESSION ENDED";

  return (
    <>
      <div className="section-head">
        <div>
          <h1>Moderation &amp; Operations</h1>
          <p className="lede">
            Utilitarian workspace for monitoring nightly event state, active pairings, and user safety reports.
          </p>
        </div>
        <StatusPill label={phaseLabel} tone={state.night.phase === "room" ? "live" : "primary"} />
      </div>

      <section className="admin-stats" aria-label="Operational metrics">
        <div className="admin-stat">
          <p className="admin-stat-label">Active Matches</p>
            <p className="admin-stat-value">{overview?.matches ?? state.matches.filter((m) => !m.blocked).length}</p>
        </div>
        <div className="admin-stat">
          <p className="admin-stat-label">Blocked Threads</p>
            <p className="admin-stat-value">{overview?.blocked ?? state.matches.filter((m) => m.blocked).length}</p>
        </div>
        <div className="admin-stat">
          <p className="admin-stat-label">Safety Reports</p>
            <p className="admin-stat-value">{overview?.open_reports ?? state.reports.length}</p>
        </div>
        <div className="admin-stat">
          <p className="admin-stat-label">Completed Nights</p>
            <p className="admin-stat-value">{overview?.rooms_today ?? state.history.length}</p>
        </div>
      </section>

      {adminError ? <p className="quiet">{adminError}</p> : null}

      <section className="wavelength-section" aria-labelledby="admin-room-heading">
        <div className="section-head">
          <h2 id="admin-room-heading">Current Event &amp; Room State</h2>
          {state.night.phase !== "idle" ? (
            <button type="button" className="btn-ghost" onClick={resetNight}>
              Force reset room
            </button>
          ) : null}
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Participant</th>
                <th>Assigned Partner</th>
                <th>Theme</th>
                <th>Messages</th>
                <th>Phase</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{state.profile ? `${state.profile.name} (${state.profile.city})` : "No profile"}</td>
                <td>{state.night.phase === "idle" ? "—" : `${activePartner.name} (${activePartner.city})`}</td>
                <td>{state.night.themeTitle}</td>
                <td>{state.night.messages.length}</td>
                <td>{phaseLabel}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="wavelength-section" aria-labelledby="admin-reports-heading">
        <div className="section-head">
          <h2 id="admin-reports-heading">Reports &amp; Complaints</h2>
            <span className="meta">{remoteReports?.length ?? state.reports.length} total</span>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Time</th>
                <th>Phase</th>
                <th>Reason</th>
                <th>Audit Note</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {(remoteReports ?? state.reports).length === 0 ? (
                <tr>
                  <td colSpan={6}>No reports recorded in this session.</td>
                </tr>
              ) : (
                (remoteReports ?? state.reports).map((report) => (
                  <tr key={String((report as { id: string }).id)}>
                    <td>{String((report as { id: string }).id).slice(0, 8)}</td>
                    <td>{new Date("created_at" in report ? (report as { created_at: string }).created_at : (report as { at: number }).at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</td>
                    <td>{String((report as { phase: string }).phase)}</td>
                    <td>{String((report as { reason: string }).reason)}</td>
                    <td>{(report as { note?: string }).note || "-"}</td>
                    <td>{"created_at" in report ? <button type="button" className="btn-ghost" onClick={() => void resolveReport(String((report as { id: string }).id))}>Resolve</button> : "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="wavelength-section" aria-labelledby="admin-matches-heading">
        <div className="section-head">
          <h2 id="admin-matches-heading">Match &amp; Persona Directory</h2>
        </div>
        <div className="admin-filter" role="group" aria-label="Filter matches">
          {(["all", "active", "blocked"] as const).map((key) => (
            <button
              key={key}
              type="button"
              className="chip"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
            >
              {key === "all" ? "All matches" : key === "active" ? "Active" : "Blocked"}
            </button>
          ))}
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Match</th>
                <th>City</th>
                <th>Shared Signals</th>
                <th>Messages</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredMatches.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    {partners.length} stand-in personas available in pool; no user matches match this filter yet.
                  </td>
                </tr>
              ) : (
                filteredMatches.map((thread) => {
                  const p = getPartnerById(thread.partnerId);
                  return (
                    <tr key={thread.partnerId}>
                      <td>{p.name}</td>
                      <td>{p.city}</td>
                      <td>{thread.sharedSignals.join(", ") || "—"}</td>
                      <td>{thread.messages.length}</td>
                      <td>{thread.blocked ? "Blocked" : "Active"}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
