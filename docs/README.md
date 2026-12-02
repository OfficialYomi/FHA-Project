# Project Documentation System

This directory houses the structured engineering documentation for the **FHA Project Delivery & Executive Monitoring Platform**.

## 📁 Directory Structure

- **/docs/implementation-plans/**: Design and technical implementation plans written BEFORE work starts on any feature or refactor.
- **/docs/walkthroughs/**: Verification and walkthrough guides for completed features, explaining what was built, how it works, and verification steps.
- **/docs/activity-log/**: Daily work logs (\YYYY-MM-DD.md\) recording tasks worked on, achievements, blockers, and next steps in real-time.
- **/docs/decisions/**: Architecture Decision Records (ADRs) capturing significant technical and architectural choices.

## 📜 Working Rules & Workflow Conventions
1. **Plan First**: Before starting any non-trivial task, create \/docs/implementation-plans/<task-name>.md\ detailing the goal, technical approach, files to touch, and risks.
2. **Walkthrough Upon Completion**: When concluding a task, create \/docs/walkthroughs/<task-name>.md\ with validation steps and results.
3. **Continuous Activity Logging**: Append progress to \/docs/activity-log/<YYYY-MM-DD>.md\ during every session.
4. **No Unlogged Changes**: Every modification must be traceable from an Implementation Plan ➔ Activity Log ➔ Walkthrough.
