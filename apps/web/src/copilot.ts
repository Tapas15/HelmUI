// @ts-nocheck
import { useCopilotReadable, useCopilotAction } from "@copilotkit/react-core";
import { useStore } from "./store";

export function useAgentBridge() {
  const store = useStore();
  const thread = store.threads.find((t) => t.id === store.threadId) || store.threads[0];
  const activeBrowsers = (store.workspace.browsers || []).filter((b: any) => b.status !== "closed").slice(0, 5);

  useCopilotReadable({
    description: "Current Helm workspace summary and active chat context. This is live app state.",
    value: {
      section: store.section,
      threadId: store.threadId,
      computeMode: store.computeMode,
      profile: store.workspace.profile,
      unreadMail: store.workspace.mail.filter((m) => m.unread).length,
      pendingActions: store.workspace.actions.filter((a) => a.status === "awaiting_review").length,
      todayEvents: store.workspace.events.slice(0, 5).map((e) => ({ title: e.title, start: e.start, end: e.end })),
      activeTask: store.agent.tasks.find((t) => ["running", "waiting_input", "waiting_approval"].includes(t.status))?.title,
      goals: store.agent.goals.map((g) => ({ title: g.title, status: g.status })),
      activeBrowserSessions: activeBrowsers.map((b: any) => ({ id: b.id, mode: b.mode, status: b.status, controlState: b.controlState, title: b.title, url: b.url })),
      recentMessages: (thread?.messages || []).slice(-6).map((m: any) => ({ role: m.role, text: String(m.text || "").slice(0, 300), cardTypes: (m.cards || []).map((c: any) => c.type) })),
    },
  });

  useCopilotAction({
    name: "navigate_workspace",
    description: "Navigate the Helm workspace to a section.",
    parameters: [
      { name: "section", type: "string", description: "One of: chat, activity, ideas, goals, apps, mail, calendar, browser, files", required: true },
    ],
    handler: async ({ section }) => {
      const allowed = ["chat", "activity", "ideas", "goals", "apps", "mail", "calendar", "browser", "files"];
      if (allowed.includes(section)) store.navigate(section as any);
      return { ok: allowed.includes(section), section };
    },
  });

  useCopilotAction({
    name: "ask_helm",
    description: "Send a prompt into the main Helm chat. Use this to run browser/desktop/generative UI actions through the same persisted chat+SSE backend path.",
    parameters: [{ name: "prompt", type: "string", description: "Prompt to send", required: true }],
    handler: async ({ prompt }) => {
      store.ask(prompt);
      return { ok: true, queuedIn: "main-chat" };
    },
  });

  useCopilotAction({
    name: "open_browser_session",
    description: "Open a browser/desktop session through the same Helm backend path. Respects selected compute mode unless mode is explicitly provided.",
    parameters: [
      { name: "url", type: "string", description: "URL to open", required: true },
      { name: "mode", type: "string", description: "browser or desktop", required: false },
    ],
    handler: async ({ url, mode }) => {
      const m = mode === "desktop" || mode === "browser" ? mode : store.computeMode;
      const prompt = mode ? `Open ${url} in ${m} mode` : `Open ${url}`;
      if (m !== store.computeMode) store.setComputeMode(m);
      store.ask(prompt);
      return { ok: true, mode: m, queuedIn: "main-chat" };
    },
  });

  useCopilotAction({
    name: "render_generative_ui",
    description: "Ask Helm to render an interactive generative UI card (chart/table/form/buttons/progress/choice) in the main chat using backend tools.",
    parameters: [
      { name: "prompt", type: "string", description: "What UI to render", required: true },
    ],
    handler: async ({ prompt }) => {
      store.ask(`Render this as interactive UI in chat: ${prompt}`);
      return { ok: true, queuedIn: "main-chat" };
    },
  });

  useCopilotAction({
    name: "create_workspace_goal",
    description: "Create a goal in the workspace. Only create when user explicitly asks.",
    parameters: [
      { name: "title", type: "string", required: true },
      { name: "description", type: "string", required: false },
      { name: "category", type: "string", required: false },
    ],
    handler: async ({ title, description, category }) => {
      store.createGoal({ title, description: description || "", category: category || "Personal", milestones: [] });
      return { ok: true, title };
    },
  });
}

