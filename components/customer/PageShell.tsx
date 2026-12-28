import { ViewTransition } from "react";

const MOVES = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "page" };

// Every customer page sits in this, so moving between them slides or fades instead of
// cutting. Links say which way they go with `transitionTypes`. Browsers without view
// transitions simply change page.
export function PageShell({ className = "", children, ...rest }: React.ComponentProps<"main">) {
  return (
    <ViewTransition enter={MOVES} exit={MOVES} default="none">
      <main id="main-content" className={`min-h-screen text-ink ${className}`} {...rest}>{children}</main>
    </ViewTransition>
  );
}
