// @ts-nocheck
import { useCopilotReadable, useCopilotAction } from "@copilotkit/react-core";
import { useStore } from "./store";

export function useAgentBridge() {
  const store = useStore();

  useCopilotReadable({
    description: "Current Helm workspace summary. This is the user's active workspace state.",
    value: {
      section: store.section,
      profile: store.workspace.profile,
      unreadMail: store.workspace.mail.filter((m) => m.unread).length,
      pendingActions: store.workspace.actions.filter((a) => a.status === "awaiting_review").length,
      todayEvents: store.workspace.events.slice(0, 5).map((e) => ({ title: e.title, start: e.start, end: e.end })),
      activeTask: store.agent.tasks.find((t) => ["running", "waiting_input", "waiting_approval"].includes(t.status))?.title,
      goals: store.agent.goals.map((g) => ({ title: g.title, status: g.status })),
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
    description: "Send a prompt into Helm chat as the user.",
    parameters: [{ name: "prompt", type: "string", description: "Prompt to send", required: true }],
    handler: async ({ prompt }) => {
      store.ask(prompt);
      return { ok: true };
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

