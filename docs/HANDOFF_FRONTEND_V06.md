# HANDOFF_FRONTEND_V06.md

## Sprint 09A: Intelligent Office V0.6 — Frontend Upgrade

**Branch:** `feature/claude-frontend-v06`  
**Base:** V0.5 Autonomous Workflow + V0.4 Corporate Engine + Modular HQ  
**Date:** 2026-11-30  
**Status:** In Progress

---

## Sprint 09A Task Tracker

| Task | Description | Status | Notes |
|------|-------------|--------|-------|
| 1 | **CEO Dashboard Upgrade** — Real-time KPIs, finance, HR, project progress from backend | 🔄 In Progress | Adding CEO tab to CompanyManagementPanel |
| 2 | **Agent Inspector Upgrade** — Status, goals, tasks, decision reasoning, AI plans | ⏳ Pending | |
| 3 | **Department Task Board** — Kanban board per department with task assignments | ⏳ Pending | |
| 4 | **Meeting Room UI** — Live project wall, CEO notifications, QA workflow | ⏳ Pending | |
| 5 | **3D Employee Status Effects** — Visual indicators for stress, energy, productivity | ⏳ Pending | |
| 6 | **Camera & Navigation** — Smooth follow, room focus, keyboard controls | ⏳ Pending | |
| 7 | **Rendering Optimization** — InstancedMesh, reduce re-renders, <250 draw calls | ⏳ Pending | |
| 8 | **Vietnamese Localization** — Complete vi-VN for all UI content | ⏳ Pending | |
| 9 | **Responsive Testing** — Mobile/desktop breakpoints, touch support | ⏳ Pending | |
| 10 | **Typecheck, Build, E2E Tests** — Full CI pipeline verification | ⏳ Pending | |

---

## Technical Requirements

- **Stack:** React 18 + TypeScript 5 + Vite 6
- **3D:** Three.js + @react-three/fiber + @react-three/drei
- **State:** Zustand (src/store/useGameStore.ts)
- **Persistence:** IndexedDB (auto-save every 30s)
- **Testing:** Playwright E2E
- **Performance:** InstancedMesh for draw call optimization (< 250 DC target)
- **Data:** Real backend data only (CompanyService, workflow, corporate, business engines)
- **Constraints:** No fake data, no paid APIs, all backend-integrated

---

## Implementation Log

### Task 1: CEO Dashboard Upgrade (In Progress)

**Goal:** Create a new "CEO Dashboard" tab in CompanyManagementPanel that aggregates real-time KPIs from:
- Finance engine (balance, revenue, expenses, profit)
- HR/Corporate (employee count, active, on-leave, performance)
- Projects (progress %, blocked, overdue)
- Tasks (by status: queued, in_progress, blocked, completed)
- Workflow (CEO notifications count)

**Files to modify:**
- `src/ui/CompanyManagementPanel.tsx` — Add CEO tab with KPI cards, charts, summary tables

---

## Architecture Notes

### Data Flow
```
CompanyService (backend) 
  → Zustand store (useGameStore.ts) 
    → React components (CompanyManagementPanel, AgentInspector, etc.)
```

### Key Services
- `CompanyService` — Central facade for all backend engines
- `company.workflow` — Project workflow engine
- `company.corporate` — Corporate governance (shareholders, board, hiring)
- `company.business` — Business engine (customers, contracts, finance)
- `company.finance` — Financial ledger & reports
- `company.projects` — Project management
- `company.tasks` — Task management
- `company.staff` — HR/Employee management

---

## Next Steps

1. Complete CEO Dashboard tab implementation
2. Upgrade Agent Inspector with decision reasoning & AI plans
3. Design Department Task Board (Kanban)
4. Improve Meeting Room UI
5. Upgrade 3D status effects
6. Improve camera/navigation
7. Optimize rendering
8. Complete Vietnamese localization
9. Test responsive design
10. Run full CI pipeline

---

## Git Commit Strategy

- Each task committed separately with descriptive messages
- Final push to `feature/claude-frontend-v06` only after CEO approval
- All changes documented in this file

---

*This document will be updated as tasks are completed.*