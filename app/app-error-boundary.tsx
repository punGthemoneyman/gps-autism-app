"use client";
import React from "react";

type State = { failed: boolean };
export class AppErrorBoundary extends React.Component<React.PropsWithChildren, State> {
  state: State = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() {
    try { void fetch("/api/maintenance/events", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: "app-render-error" }) }); } catch { /* the UI fallback remains available offline */ }
  }
  render() {
    if (this.state.failed) return <main role="alert" className="grid min-h-screen place-items-center bg-[#f4f8fb] p-6 text-[#172033]"><section className="max-w-lg rounded-2xl border bg-white p-6"><h1 className="text-2xl font-bold text-[#17446b]">This screen hit a problem</h1><p className="mt-3">GPS Autism reported a generic app error without saving page content. Reload the page to try again. If the problem continues, contact support.</p><button className="mt-5 rounded-xl bg-[#17446b] px-5 py-3 font-bold text-white" onClick={() => window.location.reload()}>Reload GPS Autism</button></section></main>;
    return this.props.children;
  }
}
