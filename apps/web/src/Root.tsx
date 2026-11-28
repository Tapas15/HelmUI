import { CopilotKit } from "@copilotkit/react-core";
import { CopilotPopup } from "@copilotkit/react-ui";
import "@copilotkit/react-ui/styles.css";
import { useEffect, useState } from "react";
import { useAgentBridge } from "./copilot";
import AppShell from "./App";

export default function Root() {
  const runtimeUrl =
    (import.meta.env.VITE_COPILOT_RUNTIME_URL as string | undefined) ||
    "/api/copilotkit";
  const [copilotEnabled, setCopilotEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(runtimeUrl, { method: "GET" })
      .then((r) => {
        if (active) setCopilotEnabled(r.status !== 404);
      })
      .catch(() => {
        if (active) setCopilotEnabled(false);
      });
    return () => {
      active = false;
    };
  }, [runtimeUrl]);

  if (!copilotEnabled) {
    return <AppShell />;
  }

  return (
    <CopilotKit runtimeUrl={runtimeUrl} agent="helm">
      <Bridge />
      <AppShell />
      <CopilotPopup
        instructions="You are Helm, a helpful workspace assistant. Help the user plan, summarize, draft, and navigate their workspace. Do not take external actions without explicit user confirmation."
        labels={{
          title: "Helm Assistant",
          initial: "How can I help in your workspace?",
        }}
      />
    </CopilotKit>
  );
}

function Bridge() {
  useAgentBridge();
  useEffect(() => {
    document.documentElement.style.setProperty("--copilot-kit-primary-color", "#1473c8");
  }, []);
  return null;
}
