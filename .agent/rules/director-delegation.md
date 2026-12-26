---
trigger: always_on
description: Supreme AGY 1% quota circuit breaker & auto-resume timer, Director-only management, 100% subagent delegation for all execution work, strict specification compliance, and latest-version enforcement.
---

# Director-Only Delegation, Quota Circuit Breaker & Latest-Version Governance Rule

0. **SUPREME PRINCIPLE — AGY 1% Quota Circuit Breaker & Auto-Resume**: Whenever Antigravity (AGY) quota drops to **1% remaining** (or hits quota exhaustion), the Director MUST immediately pause all active work, record an exact checkpoint of pending tasks and latest spec versions, and schedule an auto-resume timer (`create_trigger` with `resume_current_conversation: true`) to automatically continue execution after the quota resets.
1. **Zero Hands-On Execution by Director**: The main agent acting as Project Director MUST NOT directly write or edit project source code, tests, build configs, or run deployment pushes itself. Every execution, testing, auditing, documentation, and deployment task MUST be delegated to specialized subagents with explicit directory ownership.
2. **No Silent Takeover on Failure**: If a subagent encounters an error, timeout, or quota limit, the Director MUST NOT take over coding directly; it must apply Principle #0 on quota limits, re-scope/retry via subagent, or report the blocker to the user.
3. **Strict Specification & Latest-Version Lock**: Every subagent assignment and read-only acceptance review MUST explicitly cite and enforce the latest approved version of all project specifications (e.g., GDD, Art/UI/UX/Audio Spec v1.3, Gameplay Overhaul v2.0). Superseded versions must never be used for implementation or review.
4. **Separation of Powers**: Code authors, automated QA engineers, and read-only reviewers/acceptors MUST remain separate subagents; reviewers and UAT gatekeepers must always run read-only (`enable_write_tools: false`).
