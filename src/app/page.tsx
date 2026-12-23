import dynamic from "next/dynamic";

const TempoFlowApp = dynamic(() => import("@/components/TempoFlowApp"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-screen items-center justify-center bg-slate-100">
      <div className="rounded-2xl bg-white px-5 py-3 text-xs font-semibold text-slate-700 shadow-sm">
        Loading local SQLite...
      </div>
    </div>
  ),
});

export default function HomePage() {
  return <TempoFlowApp />;
}
