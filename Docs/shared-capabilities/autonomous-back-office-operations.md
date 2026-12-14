# Shared Capability — Autonomous Back-Office Operations

**Shared capability — not a separate domain workspace/branch.**  
Part of Helm's universal engine; available to all relevant domain workspaces.

## Purpose
Allow Helm to execute routine business operations across existing connected applications using a user's instruction, configured policies, reusable workflows and approval controls.

This should be a shared capability in the Development branch, available to all relevant domain workspaces.

## Workspace categories
- Operations Command Centre
- Incoming Work & Requests
- Email & Communication Processing
- Document & Data Processing
- Task & Workflow Execution
- Approvals & Exceptions
- Scheduled Operations
- Execution History & Reports

## Workflows

### 1. Daily Operations Execution
1. Receive a voice or text instruction.
2. Identify the requested business operations.
3. Retrieve relevant tasks, messages and records.
4. Identify the applicable domain workflows.
5. Check permissions and required approvals.
6. Execute authorised workflow steps.
7. Pause for unresolved approvals or missing information.
8. Generate an execution summary.

### 2. Incoming Request Processing
1. Monitor authorised incoming channels.
2. Identify new requests and business events.
3. Extract relevant information.
4. Classify the request.
5. Identify the responsible workspace.
6. Create or trigger the appropriate workflow.
7. Request clarification or approval when needed.
8. Record the outcome.

### 3. Cross-Application Data Coordination
1. Retrieve data from connected applications.
2. Identify matching customer, vendor, project or transaction records.
3. Compare information across applications.
4. Detect missing or inconsistent data.
5. Prepare proposed updates.
6. Request approval where required.
7. Update authorised applications.
8. Preserve execution evidence.

### 4. Exception & Failure Management
1. Detect failed or incomplete workflow steps.
2. Identify the cause of failure.
3. Retrieve the last successful execution state.
4. Check whether a safe retry is possible.
5. Retry or use an authorised alternative.
6. Escalate unresolved exceptions.
7. Preserve the failure and recovery history.
8. Generate an exception report.

### 5. Scheduled Business Operations
1. Retrieve configured schedules.
2. Identify due workflows.
3. Collect the required context.
4. Check permissions and execution policies.
5. Execute authorised tasks.
6. Pause for approvals when required.
7. Record outcomes.
8. Generate scheduled summaries.

### 6. Reusable Workflow & Skill Execution
1. Identify a previously completed workflow.
2. Retrieve its approved reusable skill or playbook.
3. Validate inputs, permissions and application availability.
4. Execute deterministic steps.
5. Ask the model only when interpretation or decisions are necessary.
6. Pause at approval checkpoints.
7. Record execution results.
8. Update the reusable playbook only through controlled verification.

### 7. Business-Wide Reporting
1. Retrieve authorised data from connected workspaces.
2. Consolidate outstanding tasks and exceptions.
3. Collect financial, operational and customer metrics.
4. Validate data sources and reporting periods.
5. Generate a consolidated report.
6. Identify areas requiring attention.
7. Request approval before external distribution.
8. Save the report and execution evidence.
