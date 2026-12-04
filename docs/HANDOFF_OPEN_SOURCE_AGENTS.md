# Open-source agent integration — phase 1

Base: feature/codex-backend-v06 (b2763eb453b549d9cb0c62405e524b452295a168). Do not merge into main V0.1 directly.

## Implemented
- AI Town-inspired relevance/recency/importance memory recall, using local deterministic scoring instead of external vector search.
- Per-agent memory index, preserving existing IMemorySystem, serialized format, ID sequence, 100-record limit and insertion order.
- Regression tests for 40 logical agents, 4,800 memory writes, persistence round trip and recall ranking.

References: [AI Town memory](https://github.com/a16z-infra/ai-town/blob/main/convex/agent/memory.ts) (MIT); original local adaptation, no upstream code or assets copied. No API or dependency added.

## Remaining
- 40 active avatars/employee roster, desk capacity, navigation and legacy save migration are NOT implemented by this phase.
- Evaluate [Yuka](https://github.com/Mugen87/yuka) (MIT) steering/perception against existing waypoint and collision system; preserve current 3D.
- Evaluate [The Delegation](https://github.com/arturitu/the-delegation) POI reservation and task UI architecture. Source MIT per README; models/assets CC BY-NC 4.0. Do not copy assets or add required Gemini API.
- Reconcile separate V0.6 frontend branch before release.
- Run npm ci, npm run typecheck, npm run test:backend, npm run build, npm run test:e2e. Tests added but not executed by this commit. Benchmark actual 40-avatar frame time and simulation ticks on target hardware.
