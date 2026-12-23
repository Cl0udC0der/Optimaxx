import { StrictMode } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { ErrorBoundary, Notice } from "./Fallback.tsx";
import { load } from "./state.ts";
import { claimTab } from "./storage.ts";

const root = createRoot(document.getElementById("root")!);
const show = (page: ReactNode) => root.render(<StrictMode>{page}</StrictMode>);

function showElsewhere() {
  show(
    <Notice title="Open in another tab" action="Use it here" onAction={() => void start(true)}>
      Optimaxx runs in one tab at a time, so your changes can't overwrite each other.
    </Notice>,
  );
}

async function start(steal: boolean) {
  try {
    if (!(await claimTab(steal, showElsewhere))) return showElsewhere();
    const saved = await load();
    show(
      <ErrorBoundary>
        <App saved={saved} />
      </ErrorBoundary>,
    );
    // Asks the browser not to clear this data when disk space runs low.
    void navigator.storage?.persist?.();
  } catch (error) {
    console.error("Couldn't load saved data", error);
    show(
      <Notice title="Couldn't open your saved data" action="Try again" onAction={() => location.reload()}>
        Nothing has been changed or deleted. Check that this browser allows the site to store data.
      </Notice>,
    );
  }
}

void start(false);
