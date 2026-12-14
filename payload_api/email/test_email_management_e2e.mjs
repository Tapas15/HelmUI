import crypto from "node:crypto";

const base = process.env.BASE_URL || "http://127.0.0.1:8790";
const out = { ok: true, steps: [] };
function step(name, ok, extra = {}) { out.steps.push({ name, ok, ...extra }); if (!ok) out.ok = false; console.log(`${ok ? "PASS" : "FAIL"}  ${name}`); }

async function api(path, opts = {}, cookie = "") {
  const headers = { ...(opts.headers || {}) };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(base + path, { ...opts, headers });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text, headers: res.headers, setCookie: res.headers.get("set-cookie") || "" };
}
function cookieFrom(setCookie) { const m = String(setCookie || "").match(/helm_session=[^;]+/); return m ? m[0] : ""; }

(async () => {
  const dev = await api("/v1/auth/dev-session", { method: "POST" });
  const cookie = cookieFrom(dev.setCookie);
  step("dev session", dev.status === 200 && !!cookie, { status: dev.status, userId: dev.json?.user?.id });

  const sync = await api("/v1/mail/sync", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }, cookie);
  const syncCode = sync.json?.error?.code;
  step("mail sync explicit (ok or explicit config state)", sync.status === 200 || [409, 502, 503].includes(sync.status), { status: sync.status, code: syncCode, count: sync.json?.count });

  const list = await api("/v1/mail", {}, cookie);
  const mails = Array.isArray(list.json?.mail) ? list.json.mail : [];
  step("mail list", list.status === 200 && Array.isArray(list.json?.mail), { status: list.status, count: mails.length });

  const search = await api("/v1/agent/tools/search_email/execute", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ input: { q: "the", limit: 5 } }) }, cookie);
  const searchOut = search.json?.result?.output ?? search.json?.output;
  const searchHits = Array.isArray(searchOut?.mail) ? searchOut.mail : Array.isArray(searchOut?.results) ? searchOut.results : Array.isArray(searchOut?.messages) ? searchOut.messages : [];
  step("search_email tool", search.status === 200 && searchHits.length > 0, { status: search.status, count: searchHits.length });

  if (mails.length > 0) {
    const id = mails[0].id;
    const read = await api(`/v1/mail/${encodeURIComponent(id)}`, {}, cookie);
    step("read mail", read.status === 200 && read.json?.mail?.id === id, { status: read.status, id });
    const triage = await api(`/v1/mail/${encodeURIComponent(id)}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ unread: !read.json?.mail?.unread, label: "inbox" }) }, cookie);
    step("triage mail patch", triage.status === 200 && typeof triage.json?.mail?.unread === "boolean", { status: triage.status, unread: triage.json?.mail?.unread });
    const task = await api("/v1/agent/tools/create_task/execute", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ input: { title: `Follow up: ${mails[0].subject || id}`, prompt: "Follow up", mailId: id } }) }, cookie);
    const taskOut = task.json?.result?.output ?? task.json?.output;
    const runStatus = task.json?.result?.status ?? task.json?.status;
    const taskId = taskOut?.task?.id;
    step("create task from email", task.status === 200 && !!taskId && (runStatus === "completed" || runStatus === "running"), { status: task.status, taskId, runStatus, mailId: taskOut?.task?.mailId });
  } else {
    step("read mail (skipped - no mail)", true, { skipped: true });
    step("triage mail patch (skipped - no mail)", true, { skipped: true });
    step("create task from email (skipped - no mail)", true, { skipped: true });
  }

  const draftCreate = await api("/v1/mail/drafts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ to: ["draft@example.com"], subject: "E2E draft", body: "hello" }) }, cookie);
  const draftId = draftCreate.json?.draft?.id;
  step("create draft", (draftCreate.status === 200 || draftCreate.status === 201) && !!draftId, { status: draftCreate.status, draftId });

  const draftGet = await api(`/v1/mail/drafts/${encodeURIComponent(draftId || "")}`, {}, cookie);
  step("reopen/get draft", draftGet.status === 200 && draftGet.json?.draft?.id === draftId, { status: draftGet.status });

  const draftPatch = await api(`/v1/mail/drafts/${encodeURIComponent(draftId || "")}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ subject: "E2E draft updated", body: "updated body" }) }, cookie);
  step("update same draft", draftPatch.status === 200 && draftPatch.json?.draft?.id === draftId && draftPatch.json?.draft?.subject === "E2E draft updated", { status: draftPatch.status, id: draftPatch.json?.draft?.id, subject: draftPatch.json?.draft?.subject });

  const draftsList = await api("/v1/mail/drafts/list", {}, cookie);
  const drafts = Array.isArray(draftsList.json?.drafts) ? draftsList.json.drafts : [];
  const same = drafts.filter(d => d.id === draftId);
  step("draft list contains updated same draft once", draftsList.status === 200 && same.length === 1 && same[0].subject === "E2E draft updated", { status: draftsList.status, count: drafts.length, matches: same.length });

  // No real send: direct send must be blocked.
  const direct = await api("/v1/mail/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({}) }, cookie);
  step("direct send blocked (approval required)", direct.status === 409 && direct.json?.error?.code === "approval_required", { status: direct.status, code: direct.json?.error?.code });

  // Propose send via action (approval-gated). Do NOT approve.
  const action = await api("/v1/actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "email.send", title: "Send draft (E2E no-send)", data: { draftId, to: ["draft@example.com"], subject: "E2E draft updated", body: "updated body" } }) }, cookie);
  const actionId = action.json?.action?.id;
  const actionStatus = action.json?.action?.status;
  step("send action created awaiting_review", action.status === 201 && actionStatus === "awaiting_review" && !!actionId, { status: action.status, actionId, actionStatus });

  const actionGet = await api(`/v1/actions/${encodeURIComponent(actionId || "")}`, {}, cookie);
  step("action remains awaiting_review (no execution)", actionGet.status === 200 && actionGet.json?.action?.status === "awaiting_review" && !actionGet.json?.action?.execution, { status: actionGet.status, actionStatus: actionGet.json?.action?.status, hasExecution: !!actionGet.json?.action?.execution });

  const audits = await api(`/v1/actions/${encodeURIComponent(actionId || "")}/audit`, {}, cookie);
  const events = (audits.json?.audits || []).map(a => a.eventType);
  const noSend = !events.includes("execution.succeeded") && !events.includes("delivery.sent") && !events.includes("side_effect.executed");
  step("no send/delivery side-effect audit events", audits.status === 200 && noSend, { status: audits.status, events });

  console.log(JSON.stringify(out, null, 2));
  if (!out.ok) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
