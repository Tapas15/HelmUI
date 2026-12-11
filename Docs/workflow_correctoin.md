# Helm Workflow Architecture Correction

You don't need to rebuild Helm. You need to correct **how workflows are defined, executed and recorded**.

Based on the repository inspection, these are the changes I would make.

## 1. Seven corrections needed

### 1. Separate Task, Workflow and Action (Critical)
Currently, these concepts are mixed.

Make them separate:
- **Task:** What the user wants done.
- **Workflow:** Reusable instructions for accomplishing it.
- **Action:** An individual operation, such as sending an email.
- **Workflow Run:** One actual execution of a workflow.

### 2. Separate React Flow from execution (Critical)
React Flow should define and display workflows. It should not be responsible for running them.

Create a separate execution runtime that reads the workflow definition and executes each step.

### 3. Implement real step execution (Critical)
Your inspected task-creation route creates predefined steps, but does not demonstrate actual execution of those steps.

Each step needs:
- Input
- Action/tool
- Output
- Status
- Error handling
- Execution timestamp

### 4. Fix approval and resume (Critical)
When Helm requests approval, execution must pause.

After approval:
- Resume from the pending step.
- Do not restart the workflow.
- Do not repeat completed actions.
- Record the approval decision.

### 5. Add persistent execution state (Important)
Store workflow progress in the database.

Suggested states:
`queued -> running -> waiting_approval -> running -> completed`

Also support `failed`, `cancelled` and `waiting_input`.

### 6. Separate memory from execution state (Important)
Memory should store user preferences, useful facts and relevant past context.

Execution state should store active workflow steps, tool results, approvals and recovery information.

Never load every historical workflow into the agent's context.

### 7. Add reusable workflow templates (Important)
A successful workflow should be saved as a reusable template or skill.

Future executions should use the saved steps and invoke the LLM only where reasoning is actually necessary.

## 2. The architecture I recommend

Keep one Helm agent. Separate its responsibilities like this:

- **Helm Agent** - Voice · Chat · Intent · Memory
- **Workflow Router** - Select an existing workflow or create a new execution plan
- **Workflow Definition** - React Flow editor · Steps · Conditions · Connections
- **Execution Runtime** - Run · Pause · Resume · Retry · Recover
- **Tool Executor** - Email, browser, files, desktop
- **Approval Service** - Human decisions and permissions
- **Execution Database & History** - Persistent state · Events · Evidence · Results

## 3. What technology should you use?

| Technology | Responsibility |
| --- | --- |
| React Flow | Workflow visual editor |
| Your existing agent | Understand and plan requests |
| Your existing tools | Execute individual operations |
| Temporal | Durable execution, retry, pause, resume and recovery |
| LangGraph | Optional stateful LLM reasoning |
| CopilotKit | Chat and interactive frontend experience |
| Database | Workflow definitions, runs, steps and events |

My recommendation: **React Flow + your existing agent/tools + Temporal + your existing database.**

Don't introduce another agent framework just to solve workflow execution.

## 4. The most important correction: how a workflow step works

Every step should have a defined contract.

For example:

**Step: Send follow-up email**

| Field | Example |
| --- | --- |
| Step ID | `send_email_04` |
| Type | Tool action |
| Tool | `send_email` |
| Input | Recipient, subject, body |
| Approval | Required |
| Success output | Provider message ID |
| Failure | Retry or report failure |
| Idempotency | Unique execution/action key |

**Execution behaviour**
1. Prepare the email.
2. Save the pending approval.
3. Pause execution.
4. User approves.
5. Execute the send action once.
6. Save the result and continue.

This contract is much more important than how attractive your workflow graph looks.

## 5. What I would tell Kilo Code to do first

Don't ask it to rewrite Helm. Give it this instruction:

```text
# Helm Workflow Architecture Correction

Audit the existing HelmUI codebase before making changes.

## Objective

Separate workflow definitions, user tasks, individual actions and workflow executions without replacing the existing Helm agent or rebuilding the application.

## Requirements

1. Identify existing implementations of AgentTask, ActionProposal, TaskStep, RunEvent, React Flow, tool execution, approval handling and database persistence.
2. Define separate entities:
   - WorkflowDefinition
   - WorkflowVersion
   - WorkflowRun
   - WorkflowStepRun
   - WorkflowEvent
   - ApprovalRequest
3. Keep React Flow as the workflow editor and visualisation layer. It must not be the execution runtime.
4. Implement a deterministic execution runtime that:
   - Reads a versioned workflow definition.
   - Executes steps in the defined order.
   - Supports conditional branches.
   - Stores step inputs and outputs.
   - Supports pause, resume, retry, cancellation and recovery.
   - Prevents duplicate execution of completed external actions.
5. Integrate the existing ActionProposal approval mechanism with workflow execution. An approval must pause the run and resume from the pending step after approval.
6. Persist workflow and execution state in the database. Do not rely on frontend state for execution correctness.
7. Keep user memory separate from workflow execution state.
8. Reuse the existing agent, tools, UI, database and components wherever possible.
9. Assess Temporal integration for durable long-running workflows. Do not add LangGraph or another agent framework without demonstrating a concrete requirement.
10. Add automated tests for:
- Successful workflow execution.
- Approval pause and resume.
- Failure and retry.
- Application restart and recovery.
- Duplicate-action prevention.
- Workflow version changes during active execution.

## Deliverables

First provide:
- Existing architecture map.
- Files that should remain unchanged.
- Files requiring modification.
- New files required.
- Database migration plan.
- Execution lifecycle diagram.
- Implementation plan in small, independently testable steps.

Do not modify code until this audit and implementation plan are reviewed.
```

**My advice:** implement corrections 1-5 first. Then test one real workflow end-to-end, including application restart during approval. Once that works reliably, expand the workflow catalogue. That will give Helm a proper foundation rather than just a visual workflow builder.
