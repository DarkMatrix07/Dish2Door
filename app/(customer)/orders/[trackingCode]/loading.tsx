import { PageShell } from "@/components/customer/PageShell";

export default function Loading() {
  return (
    <PageShell role="status" aria-label="Loading">
      <div style={{ viewTransitionName: "site-header" }} className="h-14 border-b border-line bg-page" />
      <div className="mx-auto max-w-2xl px-4 pt-5"><span className="skeleton block h-7 w-32 rounded-lg" /><span className="skeleton mt-4 block h-24 rounded-xl" /><span className="skeleton mt-4 block h-32 rounded-xl" /></div>
    </PageShell>
  );
}
