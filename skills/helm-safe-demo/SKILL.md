---
name: helm-safe-demo
description: Safe demo skill for Helm Safety Sentinel. Gives concise planning guidance using existing Helm tools.
version: 1.0.0
tags: [demo, safe]
---

# Helm Safe Demo Skill

Use this skill only as guidance.

- Prefer existing Helm tools and owner-scoped data.
- Never request secrets, tokens, or credentials.
- Never bypass Step 3 approvals for side effects.
- For side effects (email send/calendar mutations), propose an approval-gated action and wait for review.
- Keep responses concise and evidence-based.
