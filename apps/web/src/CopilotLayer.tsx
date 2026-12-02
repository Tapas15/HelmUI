// @ts-nocheck
import { CopilotKit } from "@copilotkit/react-core";
import { CopilotPopup } from "@copilotkit/react-ui";
import "@copilotkit/react-ui/styles.css";
import { useAgentBridge } from "./copilot";

function Bridge() {
  useAgentBridge();
  return null;
}

/** Loaded lazily by Root once the CopilotKit runtime is reachable. */
export default function CopilotLayer({ runtimeUrl }: { runtimeUrl: string }) {
  return (
    <CopilotKit runtimeUrl={runtimeUrl} agent="helm">
      <Bridge />
      <CopilotPopup
        instructions="You are Helm, a helpful workspace assistant. Help the user plan, summarize, draft, and navigate their workspace. Do not take external actions without explicit user confirmation."
        labels={{ title: "Helm Assistant", initial: "How can I help in your workspace?" }}
      />
    </CopilotKit>
  );
}

