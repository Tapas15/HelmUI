// @ts-nocheck
/**
 * Helm's AI layer.
 *
 * Picks the best available "brain" at startup:
 *   1. claude  â€“ when running as a published Claude artifact (window.claude "sample" capability)
 *   2. openai  â€“ when the Helm API (/api/chat) is running with OPENAI_API_KEY
 *   3. scripted â€“ offline demo replies (no model)
 *
 * Both real providers support tool calling, so the model can read mail, draft
 * replies, propose events, create goals, etc. Anything that would leave the
 * workspace (email, calendar) becomes an approval the user must confirm.
 */

export type AiMode = 'detecting' | 'claude' | 'openai' | 'scripted';
export type ChatTurn = { role: 'user' | 'assistant'; content: string };
export type AgentTool = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (input: any) => unknown | Promise<unknown>;
};
export type ChatRequest = {
  instructions: string;
  history: ChatTurn[]; // ends with the user's new message
  tools: AgentTool[];
  onText?: (text: string) => void;
  signal?: AbortSignal;
};
export type AiProvider = { mode: Exclude<AiMode, 'detecting' | 'scripted'>; label: string; chat: (req: ChatRequest) => Promise<string> };

const API_BASE = ((import.meta.env.VITE_API_URL as string | undefined) || '').replace(/\/$/, '');

/** Normalise history so it starts with a user turn and alternates roles. */
function tidy(history: ChatTurn[]): ChatTurn[] {
  const out: ChatTurn[] = [];
  for (const t of history) {
    if (!t.content.trim()) continue;
    if (!out.length && t.role !== 'user') continue;
    const last = out[out.length - 1];
    if (last && last.role === t.role) last.content += `\n\n${t.content}`;
    else out.push({ ...t });
  }
  return out;
}

/* ---------------- Claude (artifact runtime) ---------------- */
async function claudeProvider(): Promise<AiProvider | null> {
  const w = window as any;
  // window.claude is injected by the artifact host; give it a moment to appear.
  for (let i = 0; i < 10 && typeof w.claude?.use !== 'function'; i++) await new Promise(r => setTimeout(r, 100));
  if (typeof w.claude?.use !== 'function') return null;
  const sample = await Promise.race([w.claude.use('sample'), new Promise(r => setTimeout(() => r(null), 11000))]) as any;
  if (!sample) return null;
  return {
    mode: 'claude',
    label: 'Claude',
    async chat({ instructions, history, tools, onText, signal }) {
      const turns = tidy(history);
      const last = turns.pop();
      if (!last) return '';
      const input = [...turns, { role: 'user', content: `${instructions}\n\n<user_message>\n${last.content}\n</user_message>` }];
      const res = await sample(input, {
        cache: false,
        modelTier: 'default',
        signal,
        tools: tools.map(t => ({ name: t.name, description: t.description, inputSchema: t.inputSchema, execute: t.execute })),
        onText: ({ text }: { text: string }) => { if (text && text !== 'Thinking...') onText?.(text); },
      });
      return res?.text || '';
    },
  };
}

/* ---------------- OpenAI (via Helm API) ---------------- */
async function openaiProvider(): Promise<AiProvider | null> {
  try {
    const r = await fetch(`${API_BASE}/api/chat`, { method: 'GET' });
    if (!r.ok) return null;
    const info = await r.json();
    if (!info?.configured) return null;
    return {
      mode: 'openai',
      label: info.model || 'OpenAI',
      async chat({ instructions, history, tools, onText, signal }) {
        const messages: any[] = [{ role: 'system', content: instructions }, ...tidy(history)];
        const toolDefs = tools.map(t => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.inputSchema } }));
        for (let round = 0; round < 5; round++) {
          const res = await fetch(`${API_BASE}/api/chat`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
            body: JSON.stringify({ messages, tools: toolDefs }),
          });
          if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || `Chat failed (${res.status})`);
          const { message } = await res.json();
          messages.push(message);
          if (!message.tool_calls?.length) { const text = message.content || ''; onText?.(text); return text; }
          for (const call of message.tool_calls) {
            const tool = tools.find(t => t.name === call.function.name);
            let result: unknown;
            try { result = tool ? await tool.execute(JSON.parse(call.function.arguments || '{}')) : { error: 'Unknown tool' }; }
            catch (e) { result = { error: e instanceof Error ? e.message : String(e) }; }
            messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result ?? { ok: true }) });
          }
        }
        return 'I ran out of steps while working on that. Could you try a narrower request?';
      },
    };
  } catch {
    return null;
  }
}

export async function detectProvider(): Promise<AiProvider | null> {
  return (await claudeProvider()) || (await openaiProvider());
}

