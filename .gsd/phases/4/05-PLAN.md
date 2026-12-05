---
phase: 4
plan: 5
wave: 3
depends_on:
  - 03-PLAN.md
  - 04-PLAN.md
files_modified:
  - client/src/App.tsx
  - client/tests/journeyState.test.ts
autonomous: true
gap_closure: false

must_haves:
  truths:
    - "App.tsx mounts JourneyStepper across all 4 journey tabs (jobs, resume, tailor, templates) with live selected job and active profile metadata"
    - "Advancing from Step 3 (tailor) to Step 4 (templates) strictly keeps preselectedJobId = null whenever activeProfileId !== 'default', and sets one-time preselectedJobId = selectedJobId only when activeProfileId === 'default'"
    - "App.tsx refreshes profile metadata whenever activeProfileId changes so profiles created in Step 2 or Step 3 appear immediately in JourneyStepper"
    - "Automated unit test suite (client/tests/journeyState.test.ts) empirically proves all Step 3 -> Step 4, ResumeStudio profile-switch, and appliedMap scoping invariants"
    - "Full client production build and server API integration test suite pass cleanly after final wiring, with zero bg-slate-900 dark card surfaces introduced"
  artifacts:
    - "client/src/App.tsx"
    - "client/tests/journeyState.test.ts"
  key_links:
    - "App.tsx connects OverviewDashboard, JobsFeedPanel, MasterResumeEditor, TailorStudio, ResumeStudio, and JourneyStepper through unified journey state"
    - "client/tests/journeyState.test.ts imports and tests client/src/utils/journeyState.ts"
---

# Plan 4.5: App-Level 4-Step Journey Orchestration & Invariant Verification

## Objective
Wire the unified 4-step journey state (`selectedJobId`, `selectedJob`, `activeProfileId`, `preselectedJobId`), `JourneyStepper`, and all step callbacks in `client/src/App.tsx`, then create and run deterministic invariant tests (`client/tests/journeyState.test.ts`) alongside full client build and server test verification.

## Context
Load these files for context:
- `.gsd/ROADMAP.md`
- `.gsd/STATE.md`
- `client/src/App.tsx`
- `client/src/utils/journeyState.ts`
- `client/src/components/JourneyStepper.tsx`
- `client/src/components/OverviewDashboard.tsx`
- `client/src/components/JobsFeedPanel.tsx`
- `client/src/components/MasterResumeEditor.tsx`
- `client/src/components/TailorStudio.tsx`
- `client/src/components/ResumeStudio.tsx`

## Tasks

<task type="auto">
  <name>Wire Unified 4-Step Journey State & JourneyStepper in App.tsx</name>
  <files>
    client/src/App.tsx
  </files>
  <action>
    Update `client/src/App.tsx` to orchestrate the complete Guided 4-Step Journey while enforcing the mandatory profile/resume state invariant:
    1. Import `useEffect` from `'react'`, `api` from `'./services/api'`, `{ JobItem, ProfileItem }` from `'./types'`, `{ JourneyStepper }` from `'./components/JourneyStepper'`, and `{ resolveStep4PreselectedJob, JourneyStepTab }` from `'./utils/journeyState'`.
    2. Maintain centralized journey state:
       - `const [activeTab, setActiveTab] = useState<NavTab>('overview');`
       - `const [activeProfileId, setActiveProfileId] = useState<string>('default');`
       - `const [profiles, setProfiles] = useState<ProfileItem[]>([]);`
       - `const [selectedJobId, setSelectedJobId] = useState<string | null>(null);`
       - `const [selectedJob, setSelectedJob] = useState<JobItem | null>(null);`
       - `const [preselectedJobId, setPreselectedJobId] = useState<string | null>(null);`
       (Replace the older separate `tailorJobId` with unified `selectedJobId` so Step 1 and Step 3 share one job context cleanly.)
    3. Hydrate `profiles` whenever `activeProfileId` changes (`useEffect(() => { api.getProfiles().then(setProfiles).catch(() => {}); }, [activeProfileId]);`) so newly created profiles in Step 2 or Step 3 immediately appear in `JourneyStepper`.
    4. Implement `handleSelectJobId = async (jobId: string)` that sets `selectedJobId(jobId)` and resolves `selectedJob` from `api.getJobs()` if `selectedJob?.id !== jobId`.
    5. Implement `navigateToStep(targetTab: NavTab)`:
       - When `targetTab === 'templates'`:
         - Call `const nextPreselected = resolveStep4PreselectedJob({ activeProfileId, journeyJobId: selectedJobId, isAdvancingFromTailor: activeTab === 'tailor' });`
         - Call `setPreselectedJobId(nextPreselected);`
         - Guarantee: if `activeProfileId !== 'default'`, `preselectedJobId` is ALWAYS `null`; only when advancing from Step 3 (`tailor`) on `'default'` profile with a selected job is `preselectedJobId` set once to `selectedJobId`.
       - When `targetTab !== 'templates'`:
         - Call `setPreselectedJobId(null);`
       - Call `setActiveTab(targetTab);`
    6. Compute `const activeProfileName = profiles.find((p) => p.id === activeProfileId)?.name || 'Pushpit Virmani (Default)';`.
       Update `getHeaderInfo()` for `resume` subtitle so it dynamically reflects `activeProfileName` instead of hardcoding Pushpit when another profile is active.
    7. Pass `onTabChange={navigateToStep}` to `<Sidebar />`.
       Directly inside the main fluid canvas container (below `{activeTab !== 'templates' && <Header ... />}` and directly above `<main ...>`), mount `<JourneyStepper>` whenever `(['jobs', 'resume', 'tailor', 'templates'] as NavTab[]).includes(activeTab)`:
       ```tsx
       {(['jobs', 'resume', 'tailor', 'templates'] as NavTab[]).includes(activeTab) && (
         <JourneyStepper
           activeTab={activeTab}
           onStepSelect={(step: JourneyStepTab) => navigateToStep(step)}
           selectedJob={selectedJob}
           activeProfileId={activeProfileId}
           activeProfileName={activeProfileName}
         />
       )}
       ```
    8. Wire props for all workspace panels:
       - `OverviewDashboard`:
         `onNavigate={(tab, jobId, profileId) => { if (profileId) setActiveProfileId(profileId); if (jobId) { handleSelectJobId(jobId); if (tab === 'templates') { setPreselectedJobId(jobId); setActiveTab('templates'); return; } } else if (tab === 'jobs' || tab === 'templates') { setPreselectedJobId(null); } navigateToStep(tab); }}`
       - `JobsFeedPanel`:
         - `selectedJobId={selectedJobId}`
         - `onSelectJob={(job) => { setSelectedJobId(job.id); setSelectedJob(job); }}`
         - `onNextStep={() => navigateToStep('resume')}`
         - `onTailorJobs={() => navigateToStep('tailor')}`
         - `onNavigateToTailor={(jobId) => { handleSelectJobId(jobId); setPreselectedJobId(null); setActiveTab('tailor'); }}`
         - `onOpenInResumeBuilder={(jobId) => { handleSelectJobId(jobId); setPreselectedJobId(jobId); setActiveTab('templates'); }}`
       - `MasterResumeEditor`:
         - `activeProfileId={activeProfileId}`
         - `onProfileChange={setActiveProfileId}`
         - `onNextStep={() => navigateToStep('tailor')}`
         - `onBackStep={() => navigateToStep('jobs')}`
         - `selectedJobLabel={selectedJob ? `${selectedJob.company} — ${selectedJob.title}` : null}`
       - `TailorStudio`:
         - `initialJobId={selectedJobId}`
         - `activeProfileId={activeProfileId}`
         - `onProfileChange={setActiveProfileId}`
         - `onJobChange={handleSelectJobId}`
         - `onNextStep={() => navigateToStep('templates')}`
       - `ResumeStudio`:
         - `preselectedJobId={preselectedJobId}`
         - `onConsumePreselectedJob={() => setPreselectedJobId(null)}`
         - `activeProfileId={activeProfileId}`
         - `onProfileChange={setActiveProfileId}`
         - `onBackStep={() => navigateToStep('tailor')}`
    - AVOID: Never leave `preselectedJobId` non-null when advancing from Step 3 with `activeProfileId !== 'default'`.
  </action>
  <verify>
    npm --prefix client run build
  </verify>
  <done>
    `App.tsx` wires `JourneyStepper` and all 4 steps + `OverviewDashboard` cleanly, enforces the Step 3 -> Step 4 `preselectedJobId` invariant, and `npm --prefix client run build` passes with zero TypeScript errors.
  </done>
</task>

<task type="auto">
  <name>Add Journey State Invariant Tests & Run Full Build, API & Aesthetic Verification</name>
  <files>
    client/tests/journeyState.test.ts
  </files>
  <action>
    1. Create `client/tests/journeyState.test.ts` using `import assert from 'node:assert/strict'` importing `{ resolveStep4PreselectedJob, resolveResumeStudioFetchPlan, toBaselineResumeId, toProfileId, resolveScopedAppliedMap }` from `'../src/utils/journeyState.ts'`.
    2. Include deterministic assertions covering every mandatory invariant:
       - `resolveStep4PreselectedJob({ activeProfileId: 'default', journeyJobId: 'job-1', isAdvancingFromTailor: true }) === 'job-1'`
       - `resolveStep4PreselectedJob({ activeProfileId: 'prof-custom', journeyJobId: 'job-1', isAdvancingFromTailor: true }) === null`
       - `resolveStep4PreselectedJob({ activeProfileId: 'default', journeyJobId: 'job-1', isAdvancingFromTailor: false }) === null`
       - `resolveResumeStudioFetchPlan` initial load on `'default'` with `preselectedJobId: 'job-1'` returns `{ shouldFetch: true, preserveTailoredJobId: 'job-1' }`
       - `resolveResumeStudioFetchPlan` re-render after `onConsumePreselectedJob` clears `preselectedJobId` to `null` (`lastLoadedProfileId === 'default'`) returns `{ shouldFetch: false, preserveTailoredJobId: null }`
       - `resolveResumeStudioFetchPlan` explicit profile switch (`isExplicitProfileSwitch: true`) even with stale `preselectedJobId: 'job-1'` returns `{ shouldFetch: true, preserveTailoredJobId: null }`
       - `resolveScopedAppliedMap` restores map when `masterResumeId` matches, and returns `{}` when `masterResumeId` differs
       - `toBaselineResumeId` / `toProfileId` handle `'default' <-> 'master'` and custom IDs symmetrically.
    3. Execute the full verification suite:
       - `node server/node_modules/tsx/dist/cli.mjs client/tests/journeyState.test.ts`
       - `npm --prefix client run build`
       - `npm --prefix server test`
       - Check that no dark `bg-slate-900` surface classes (outside modal scrim `bg-slate-900/40`) exist in `JourneyStepper.tsx`, `OverviewDashboard.tsx`, `JobsFeedPanel.tsx`, `MasterResumeEditor.tsx`, `TailorStudio.tsx`, `ResumeStudio.tsx`, `App.tsx`.
  </action>
  <verify>
    node server/node_modules/tsx/dist/cli.mjs client/tests/journeyState.test.ts && npm --prefix client run build && npm --prefix server test
  </verify>
  <done>
    All journey state invariant unit assertions pass, `npm --prefix client run build` exits 0, `npm --prefix server test` exits 0, and zero dark card/panel surfaces exist across the 4-step journey components.
  </done>
</task>

## Must-Haves
- [ ] `App.tsx` mounts `JourneyStepper` across all 4 journey tabs with live job & profile state
- [ ] Advancing Step 3 -> Step 4 preserves `<Active Profile> — Master Resume` for custom profiles and one-time `Tailored: <Job>` only when `activeProfileId === 'default'`
- [ ] `client/tests/journeyState.test.ts` passes all state invariant assertions
- [ ] `npm --prefix client run build` and `npm --prefix server test` pass cleanly

## Success Criteria
- [ ] All tasks verified passing
- [ ] Must-haves confirmed
- [ ] Complete 4-step guided journey validated end-to-end
