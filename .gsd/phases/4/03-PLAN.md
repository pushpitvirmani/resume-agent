---
phase: 4
plan: 3
wave: 1
depends_on: []
files_modified:
  - client/src/utils/journeyState.ts
  - client/src/components/JourneyStepper.tsx
  - client/src/components/OverviewDashboard.tsx
  - client/src/components/JobsFeedPanel.tsx
  - client/src/components/MasterResumeEditor.tsx
autonomous: true
gap_closure: false

must_haves:
  truths:
    - "Pure journey state helpers deterministically enforce Step 3 -> Step 4 preselectedJobId rules, ResumeStudio fetch/reset decisions, baseline-to-profile conversions, and masterResumeId-scoped appliedMap filtering"
    - "JourneyStepper component renders Steps 1-4 (LinkedIn Jobs, Master Resume, Tailor & Review, Resume Studio) in strict Curator Studio light aesthetic (#FFFFFF, #FAF8FF, #E2E8F0, #0F172A, #4F46E5, #10B981) with zero dark bg-slate-900 backgrounds"
    - "OverviewDashboard exposes a prominent 'Start Guided 4-Step Journey' entry CTA navigating to Step 1 (jobs) and passes job.id when clicking 'Tailor Resume' on recent postings"
    - "Step 1 (JobsFeedPanel) syncs selected active job to parent journey state across row clicks, initial auto-select, scrape completion, and manual job creation, and provides a 'Next: Select Profile' CTA"
    - "Step 2 (MasterResumeEditor) preserves and syncs activeProfileId across profile selection/creation without resetting non-default profiles, and provides a 'Next: Tailor & Review' CTA"
  artifacts:
    - "client/src/utils/journeyState.ts"
    - "client/src/components/JourneyStepper.tsx"
    - "client/src/components/OverviewDashboard.tsx"
    - "client/src/components/JobsFeedPanel.tsx"
    - "client/src/components/MasterResumeEditor.tsx"
  key_links:
    - "OverviewDashboard 'Start Guided 4-Step Journey' button calls onNavigate('jobs')"
    - "JobsFeedPanel calls onSelectJob(job) and onNextStep() to advance Step 1 -> Step 2"
    - "MasterResumeEditor calls onProfileChange(id) and onNextStep() to advance Step 2 -> Step 3"
---

# Plan 4.3: Guided 4-Step Stepper UI, Pure State Helpers & Steps 1–2 Wiring

## Objective
Create the pure journey state & profile/resume invariant helpers (`client/src/utils/journeyState.ts`), build the Curator Studio light `JourneyStepper` navigation bar (`client/src/components/JourneyStepper.tsx`), add the guided journey entry CTA to `OverviewDashboard.tsx`, and wire Step 1 (`JobsFeedPanel.tsx`) and Step 2 (`MasterResumeEditor.tsx`) with parent-synced selection state and forward CTAs.

## Context
Load these files for context:
- `.gsd/SPEC.md`
- `.gsd/ROADMAP.md`
- `.gsd/STATE.md`
- `client/src/types.ts`
- `client/src/index.css`
- `client/src/components/Sidebar.tsx`
- `client/src/components/OverviewDashboard.tsx`
- `client/src/components/JobsFeedPanel.tsx`
- `client/src/components/MasterResumeEditor.tsx`

## Tasks

<task type="auto">
  <name>Create Pure Journey State Helpers, JourneyStepper Component & Overview Entry CTA</name>
  <files>
    client/src/utils/journeyState.ts
    client/src/components/JourneyStepper.tsx
    client/src/components/OverviewDashboard.tsx
  </files>
  <action>
    1. Create `client/src/utils/journeyState.ts` with pure, framework-agnostic TypeScript state helpers (use zero React/DOM imports so Node `tsx` unit tests can execute directly):
       - `export type JourneyStepTab = 'jobs' | 'resume' | 'tailor' | 'templates';`
       - `export function toBaselineResumeId(profileId?: string | null): string` -> returns `!profileId || profileId === 'default' ? 'master' : profileId`.
       - `export function toProfileId(baselineResumeId?: string | null): string` -> returns `!baselineResumeId || baselineResumeId === 'master' ? 'default' : baselineResumeId`.
       - `export function resolveStep4PreselectedJob(params: { activeProfileId: string; journeyJobId: string | null; isAdvancingFromTailor?: boolean }): string | null`:
         - CRITICAL STATE INVARIANT: If `params.activeProfileId !== 'default'`, ALWAYS return `null` so `ResumeStudio` displays `<Active Profile> — Master Resume`.
         - Only if `params.activeProfileId === 'default' && (params.isAdvancingFromTailor ?? true) && params.journeyJobId`, return `params.journeyJobId` for one-time `Tailored: <Job>` preview. Otherwise return `null`.
       - `export function resolveResumeStudioFetchPlan(params: { activeProfileId: string; preselectedJobId: string | null | undefined; lastLoadedProfileId: string | null; isExplicitProfileSwitch: boolean }): { shouldFetch: boolean; preserveTailoredJobId: string | null }`:
         - If `params.isExplicitProfileSwitch` is true: return `{ shouldFetch: true, preserveTailoredJobId: null }` so switching profiles inside `ResumeStudio` ALWAYS displays that profile's Master Resume and is NEVER overridden by `preselectedJobId`.
         - If `params.lastLoadedProfileId !== params.activeProfileId`: return `{ shouldFetch: true, preserveTailoredJobId: params.preselectedJobId || null }`.
         - If `params.preselectedJobId`: return `{ shouldFetch: true, preserveTailoredJobId: params.preselectedJobId }`.
         - Otherwise (`lastLoadedProfileId === activeProfileId && !preselectedJobId`): return `{ shouldFetch: false, preserveTailoredJobId: null }` so clearing `preselectedJobId` via `onConsumePreselectedJob` does NOT immediately re-fetch and wipe out the previewed tailored job.
       - `export function resolveScopedAppliedMap(tailoredMasterResumeId: string | undefined | null, activeMasterResumeId: string | undefined | null, savedAppliedMap?: Record<string, string> | null): Record<string, string>`:
         - Return `savedAppliedMap || {}` only when both IDs exist and `tailoredMasterResumeId === activeMasterResumeId`; otherwise return `{}` so switching profiles never leaks another profile's `appliedMap` edits.

    2. Create `client/src/components/JourneyStepper.tsx`:
       - Props:
         - `activeTab: NavTab` (imported as `import type { NavTab } from './Sidebar'`)
         - `onStepSelect: (tab: JourneyStepTab) => void`
         - `selectedJob?: { id: string; title: string; company: string } | null`
         - `activeProfileId?: string`
         - `activeProfileName?: string`
       - Render `<nav aria-label="Guided 4-Step Journey" className="bg-white border-b border-[#e2e8f0] px-6 py-2.5 shrink-0 z-10 print:hidden">`.
       - Render the 4 sequential steps horizontally (responsive grid/flex with `ChevronRight` connectors):
         - Step 1 (`jobs`): `LinkedIn Jobs` — badge subtitle `selectedJob ? `${selectedJob.company} • ${selectedJob.title}` : 'Select target job'`
         - Step 2 (`resume`): `Master Resume` — badge subtitle `activeProfileName || 'Pushpit Virmani (Default)'`
         - Step 3 (`tailor`): `Tailor & Review` — badge subtitle `selectedJob ? 'AI Diff & ATS Tuning' : 'Ready to tailor'`
         - Step 4 (`templates`): `Resume Studio` — badge subtitle `activeProfileId && activeProfileId !== 'default' ? `${activeProfileName || 'Custom'} — Master` : 'Templates & Export'`
       - Highlight the current step with `#eef2ff` fill, `#4f46e5` ring/text, `#0f172a` title; show emerald `#10b981` check icon on completed steps (`stepIndex < currentIndex` or when Step 1 has `selectedJob` / Step 2 has active profile).
       - AVOID: Do NOT use dark backgrounds (`bg-slate-900`, `bg-slate-800`); strictly use Curator Studio light tokens (`#FFFFFF`, `#FAF8FF`, `#E2E8F0`, `#0F172A`, `#4F46E5`, `#10B981`).

    3. Update `client/src/components/OverviewDashboard.tsx`:
       - Expand `OverviewDashboardProps` to `onNavigate: (tab: any, jobId?: string, profileId?: string) => void`.
       - In the top Editorial Banner (lines 170–186), add a primary CTA button **"Start Guided 4-Step Journey"** (`curator-btn-primary px-4 py-2 text-xs font-semibold gap-1.5`) calling `onNavigate('jobs')` (alongside existing "Scrape Now" and "Edit Resume" buttons, using `curator-btn-secondary` if needed for visual hierarchy so the guided journey CTA stands out cleanly).
       - In `Saved Resumes & Download Center`: update Master Baseline `Studio` button (line 347) to `onNavigate('templates', undefined, 'default')`, Master Baseline `Edit` button (line 356) to `onNavigate('resume', undefined, 'default')`, and Custom Profile `Studio` button (line 420) to `onNavigate('templates', undefined, prof.id)`.
       - In `Recent Discovered Postings` (line 480): change `onClick={() => onNavigate('tailor')}` to `onClick={() => onNavigate('tailor', job.id)}` so clicking "Tailor Resume" preserves that job in journey state.
  </action>
  <verify>
    npm --prefix client run build
  </verify>
  <done>
    `journeyState.ts` and `JourneyStepper.tsx` created, `OverviewDashboard.tsx` exposes "Start Guided 4-Step Journey" CTA and passes `job.id`/`profileId`, and `npm --prefix client run build` exits with code 0.
  </done>
</task>

<task type="auto">
  <name>Enhance JobsFeedPanel (Step 1) with Journey Job Sync & "Next: Select Profile" CTA</name>
  <files>
    client/src/components/JobsFeedPanel.tsx
  </files>
  <action>
    Update `client/src/components/JobsFeedPanel.tsx` so Step 1 participates seamlessly in the 4-step journey while preserving all existing scraper, filter, manual-add, and batch actions:
    1. Expand `JobsFeedPanelProps`:
       - Add `selectedJobId?: string | null;`
       - Add `onSelectJob?: (job: JobItem) => void;`
       - Add `onNextStep?: () => void;`
       Keep all new props optional so existing callers compile cleanly.
    2. Import `ArrowRight` from `'lucide-react'`.
    3. Add helper `const selectActiveJob = (job: JobItem | null) => { setActiveJob(job); if (job) onSelectJob?.(job); };`.
    4. In `loadJobs()` (lines 92–94):
       - When `data.length > 0`:
         - If `selectedJobId` matches an item in `data`, set `activeJob` to that matched job (`setActiveJob(matched)`).
         - Else if `!activeJob`, call `selectActiveJob(data[0])` so Step 1 immediately syncs an initial job to `App.tsx`.
    5. Add a `useEffect` watching `[selectedJobId, jobs]`: if `selectedJobId` is non-empty and `activeJob?.id !== selectedJobId`, find the job in `jobs` and call `setActiveJob(matched)` (without firing an infinite `onSelectJob` loop).
    6. Update all interactive job selection points to use `selectActiveJob(...)`:
       - Job list row click (`onClick={() => selectActiveJob(job)}`)
       - Scraper polling completion (`selectActiveJob(refreshed[0])`)
       - Manual job modal creation (`selectActiveJob(created)`)
    7. In the right JD drawer header action group (around lines 410–440):
       - When `onNextStep` is provided, render a prominent Curator Studio primary CTA button **"Next: Select Profile"** (`curator-btn-primary px-3.5 py-1.5 text-xs font-semibold gap-1.5`) that calls `onSelectJob?.(activeJob)` and `onNextStep()`.
       - Keep secondary quick actions ("Tailor & Review", "Studio Preview", external link) styled cleanly with Curator light tokens (`curator-btn-secondary`).
    8. AVOID: Do NOT remove `activeJob` local state fallback when `selectedJobId` is omitted, and do NOT introduce any dark backgrounds (`bg-slate-900`).
  </action>
  <verify>
    npm --prefix client run build
  </verify>
  <done>
    `JobsFeedPanel.tsx` syncs `selectedJobId` / `onSelectJob` across mount, clicks, scraping, and manual creation, renders "Next: Select Profile" CTA, and `npm --prefix client run build` passes cleanly.
  </done>
</task>

<task type="auto">
  <name>Enhance MasterResumeEditor (Step 2) with Profile Continuity & "Next: Tailor & Review" CTA</name>
  <files>
    client/src/components/MasterResumeEditor.tsx
  </files>
  <action>
    Update `client/src/components/MasterResumeEditor.tsx` so Step 2 cleanly selects/creates profiles, maintains `activeProfileId` continuity, and guides the user into Step 3:
    1. Import `ArrowRight` and `Briefcase` from `'lucide-react'`.
    2. Expand `MasterResumeEditorProps`:
       - Keep `activeProfileId?: string;` and `onProfileChange?: (id: string) => void;`
       - Add `onNextStep?: () => void;`
       - Add `onBackStep?: () => void;`
       - Add `selectedJobLabel?: string | null;`
    3. Fix `loadProfiles()` (lines 45–56):
       - Guard fallback so it ONLY sets default profile when `activeProfileId` is missing from `list`:
         `if (defaultProf && !list.some((p) => p.id === activeProfileId)) { setActiveProfileId(defaultProf.id); }`
       - Why: prevents returning to Step 2 with an already-active profile from issuing redundant state updates.
    4. Ensure `ProfileModal` `onSelectProfile={(id) => setActiveProfileId(id)}` continues to sync `activeProfileId` to `App.tsx` via `onProfileChange?.(id)` for both selecting an existing profile and creating a new profile.
    5. Enhance the top Multi-Profile Selector Banner (lines 148–182):
       - If `selectedJobLabel` is present, show a compact light indigo target-job badge (`bg-indigo-50 text-[#4f46e5] border border-indigo-200`) showing `Target Job: ${selectedJobLabel}` so the user sees which job they are choosing a profile for.
       - Add a right-side action cluster containing the existing **"Switch or Create Profile"** (`curator-btn-secondary`) button AND when `onNextStep` is provided, a prominent **"Next: Tailor & Review"** CTA (`curator-btn-primary px-4 py-2 text-xs font-semibold gap-1.5`) calling `onNextStep()`.
    6. Also add **"Next: Tailor & Review"** button cleanly alongside "Save Master Resume" in the sticky toolbar (lines 199–217) when `onNextStep` is provided, so after editing/saving a profile the user can advance immediately without scrolling back up.
    7. AVOID: Do NOT alter the isolated per-profile `api.getResume(activeProfileId)` or `api.updateResume(profile, activeProfileId)` calls, and do NOT use any dark surfaces.
  </action>
  <verify>
    npm --prefix client run build
  </verify>
  <done>
    `MasterResumeEditor.tsx` preserves active profile across Step 2 reloads/switches, renders target job context badge and "Next: Tailor & Review" CTA, and `npm --prefix client run build` passes with zero errors.
  </done>
</task>

## Must-Haves
- [ ] `journeyState.ts` implements all 5 pure state invariant functions cleanly
- [ ] `JourneyStepper.tsx` renders Steps 1–4 strictly in Curator Studio light aesthetic
- [ ] `OverviewDashboard.tsx` includes "Start Guided 4-Step Journey" CTA and passes job/profile IDs on navigation
- [ ] `JobsFeedPanel.tsx` syncs active job to parent journey state and provides "Next: Select Profile" CTA
- [ ] `MasterResumeEditor.tsx` syncs active profile ID and provides "Next: Tailor & Review" CTA
- [ ] `npm --prefix client run build` passes with 0 TypeScript or Vite errors

## Success Criteria
- [ ] All 3 tasks verified passing
- [ ] Must-haves confirmed
- [ ] Zero regressions in existing client build
