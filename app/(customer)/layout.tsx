import { Backdrop } from "@/components/customer/Backdrop";

// `store` marks the customer site, so the older staff-only element rules in globals.css
// leave its links and buttons alone. `isolate` keeps the background behind the pages.
export default function CustomerLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="store isolate"><Backdrop />{children}</div>;
}
