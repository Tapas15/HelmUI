import { lazy, Suspense, useEffect, useState } from "react";
import AppShell from "./App";

// CopilotKit is large, so it is loaded only once we know the runtime is usable.
const CopilotLayer = lazy(() => import("./CopilotLayer"));

const runtimeUrl = (import.meta.env.VITE_COPILOT_RUNTIME_URL as string | undefined) || "/api/copilotkit";

/**
 * The runtime is "available" only when it answers without a server error.
 * 404 = no runtime, 503 = runtime up but OPENAI_API_KEY missing, 5xx = proxy/API down.
 * Previously anything except 404 enabled CopilotKit, which showed a blocking
 * error banner whenever the API key was missing.
 */
async function runtimeAvailable(): Promise<boolean> {
  try {
    const r = await fetch(runtimeUrl, { method: "GET" });
    return r.status !== 404 && r.status < 500;
  } catch {
    return false;
  }
}

export default function Root() {
  const [copilotEnabled, setCopilotEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    runtimeAvailable().then((ok) => { if (active) setCopilotEnabled(ok); });
    return () => { active = false; };
  }, []);

  return (
    <>
      <AppShell />
      {copilotEnabled && (
        <Suspense fallback={null}>
          <CopilotLayer runtimeUrl={runtimeUrl} />
        </Suspense>
      )}
    </>
  );
}
