---
phase: 4
plan: 4
wave: 2
depends_on:
  - 03-PLAN.md
files_modified:
  - client/src/components/TailorStudio.tsx
  - client/src/components/ResumeStudio.tsx
autonomous: true
gap_closure: false

must_haves:
  truths:
    - "TailorStudio accepts activeProfileId, onProfileChange, onJobChange, and onNextStep props, loads api.getResume(effectiveProfileId) on init and prop change, and keeps selectedBaselineResumeId synchronized with activeProfileId"
    - "TailorStudio scopes appliedMap restoration by matching masterResumeId so custom profiles preserve their own Master Resume content instead of adopting another profile's applied edits"
    - "Clicking 'Save as new resume' in TailorStudio updates onProfileChange(createdProf.id) so App journey state transitions to the newly created profile"
    - "TailorStudio renders a 'Next: Resume Studio' CTA and adheres strictly to Curator Studio light aesthetic (zero dark bg-*-950 surfaces or dark text on indigo/purple buttons)"
    - "Switching profiles inside ResumeStudio (via header dropdown or ProfileModal) ALWAYS displays that specific profile's Master Resume (selectedSource = 'master', currentTailored = null) without being overridden by preselectedJobId"
    - "When ResumeStudio consumes a one-time preselectedJobId via onConsumePreselectedJob, clearing preselectedJobId to null does NOT trigger a redundant fetch that wipes Tailored: <Job> back to Master Resume"
  artifacts:
    - "client/src/components/TailorStudio.tsx"
    - "client/src/components/ResumeStudio.tsx"
  key_links:
    - "TailorStudio imports toBaselineResumeId, toProfileId, resolveScopedAppliedMap from ../utils/journeyState"
    - "ResumeStudio imports resolveResumeStudioFetchPlan from ../utils/journeyState"
---

# Plan 4.4: Step 3 & Step 4 State Continuity in TailorStudio and ResumeStudio

## Objective
Synchronize job and profile state end-to-end inside `TailorStudio.tsx` (Step 3) and harden the critical profile/resume state invariant inside `ResumeStudio.tsx` (Step 4) so selected jobs, custom profiles, newly saved resumes, and one-time tailored job previews never collide or reset unexpectedly.

## Context
Load these files for context:
- `.gsd/STATE.md`
- `client/src/utils/journeyState.ts`
- `client/src/components/TailorStudio.tsx`
- `client/src/components/ResumeStudio.tsx`
- `client/src/components/ProfileModal.tsx`
- `client/src/services/api.ts`

## Tasks

<task type="auto">
  <name>Synchronize Active Profile & Job State in TailorStudio (Step 3) + Add "Next: Resume Studio" CTA</name>
  <files>
    client/src/components/TailorStudio.tsx
  </files>
  <action>
    Update `client/src/components/TailorStudio.tsx` to make Step 3 fully aware of the active profile and target job selected in Steps 1–2, sync changes back to `App.tsx`, and guide the user into Step 4:
    1. Import `useRef` from `'react'` and import `{ toBaselineResumeId, toProfileId, resolveScopedAppliedMap }` from `'../utils/journeyState'`.
    2. Expand `TailorStudioProps`:
       ```ts
       interface TailorStudioProps {
         initialJobId?: string | null;
         activeProfileId?: string;
         onProfileChange?: (profileId: string) => void;
         onJobChange?: (jobId: string) => void;
         onNextStep?: () => void;
       }
       ```
       Destructure `{ initialJobId, activeProfileId, onProfileChange, onJobChange, onNextStep }`.
    3. Compute `const effectiveProfileId = activeProfileId || 'default';`.
       Initialize `selectedBaselineResumeId` via `useState<string>(() => toBaselineResumeId(activeProfileId))`.
       Add `const loadedProfileRef = useRef<string | null>(null);` and `const initSeqRef = useRef<number>(0);`.
    4. Replace the two existing `[initialJobId]` `useEffect`s (lines 206–238) with race-safe initialization and prop sync:
       - **Effect 1 (Init & `effectiveProfileId` sync)**:
         When `loadedProfileRef.current !== effectiveProfileId`:
         - Increment `const seq = ++initSeqRef.current;`
         - If `loadedProfileRef.current === null`, `setLoading(true);`
         - Call `Promise.all([api.getJobs(), api.getResume(effectiveProfileId), api.getProfiles().catch(() => [])])` — CRITICAL: always pass `effectiveProfileId` to `api.getResume(effectiveProfileId)`, NEVER call `api.getResume()` with no arguments.
         - If `seq !== initSeqRef.current`, return immediately.
         - Set `loadedProfileRef.current = effectiveProfileId;`, `setSelectedBaselineResumeId(toBaselineResumeId(effectiveProfileId))`, `setJobs(jobsList)`, `setMasterResume(master)`, `setProfiles(profilesList)`.
         - Determine `const targetId = initialJobId || selectedJobId || (jobsList.length > 0 ? jobsList[0].id : '');`.
         - Set `setSelectedJobId(targetId)`. If `targetId && !initialJobId`, call `onJobChange?.(targetId)` so `App.tsx` tracks the auto-selected job.
         - If `targetId`, `await loadTailoredForJob(targetId, master)`.
         - In `finally`, if `seq === initSeqRef.current`, `setLoading(false)`.
       - **Effect 2 (`initialJobId` prop change after init)**:
         When `loadedProfileRef.current !== null && initialJobId && initialJobId !== selectedJobId`:
         call `handleSelectJob(initialJobId, false)`.
    5. Update `loadTailoredForJob(jobId: string, currentMaster?: ResumeProfile | null)`:
       - Use `resolveScopedAppliedMap(res.tailoredResume.masterResumeId, activeMaster?.id, (res.tailoredResume.content as any)?.appliedMap)` when loading an existing tailored record so a different custom profile's Master Resume is NEVER overwritten by another profile's `appliedMap`!
    6. Update `handleSelectJob(jobId: string, notifyParent: boolean = true)`:
       - Call `if (notifyParent) onJobChange?.(jobId);` so changing the Target Job dropdown in Step 3 updates `App.tsx` and `JourneyStepper`.
    7. Update `handleSelectBaselineResume(profId: string)`:
       - Resolve `const targetProfId = toProfileId(profId);`
       - Set `loadedProfileRef.current = targetProfId;` (prevents Effect 1 from running a duplicate reload) and `setSelectedBaselineResumeId(profId);`.
       - Call `onProfileChange?.(targetProfId);` so changing the Baseline Resume dropdown inside Step 3 stays 100% synced with `App.tsx` and Step 2/4!
       - Fetch `api.getResume(targetProfId)` and rebuild `editableContent` cleanly.
    8. Update `handleGenerateTailoring`, `handleSaveInPlaceEdits`, and `handleUpdateAllToMasterResume`:
       - Ensure `targetMasterId` in `handleGenerateTailoring` uses `masterResume?.id || toProfileId(selectedBaselineResumeId)`.
       - Ensure `handleSaveInPlaceEdits` and `handleUpdateAllToMasterResume` resolve the target profile ID via `toProfileId(selectedBaselineResumeId)` cleanly.
    9. Update `handleSaveAsNewResume` (around lines 643–660):
       - After `api.updateResume(customProfileResume, createdProf.id)` succeeds:
         - Set `loadedProfileRef.current = createdProf.id;`
         - `setSelectedBaselineResumeId(createdProf.id);`
         - `setMasterResume(savedNewProfResume.profile);`
         - Call `onProfileChange?.(createdProf.id);` so `App.tsx` and `JourneyStepper` immediately adopt the newly created profile!
    10. Add **"Next: Resume Studio"** primary CTA button (`curator-btn-primary px-4 py-2 text-xs font-semibold gap-1.5`) calling `onNextStep?.()` in the Step 3 top action bar / tailored CTA banner (visible whenever `onNextStep` is passed, even before or after generating tailoring, so user can advance cleanly at any time).
    11. Clean up Curator Studio light palette & contrast remnants in `TailorStudio.tsx`:
        - Replace dark toast `bg-emerald-950/90 text-emerald-200` (line 749) with `bg-[#ecfdf5] border-[#a7f3d0] text-[#065f46]`.
        - Replace dark badge classes (`bg-emerald-950/60`, `bg-indigo-950/60`, `bg-purple-950/20`, `bg-emerald-950/30`, `bg-amber-500/20 text-amber-300`, `bg-purple-500/20 text-purple-300`, `bg-indigo-500/20 text-indigo-300`) with Curator light badges (`bg-[#ecfdf5] text-[#065f46] border-[#a7f3d0]`, `bg-[#eef2ff] text-[#4338ca] border-[#c7d2fe]`, `bg-[#f5f3ff] text-[#6d28d9] border-[#ddd6fe]`, `bg-[#fef3c7] text-[#92400e] border-[#fde68a]`).
        - Fix low-contrast buttons that currently combine dark fills (`bg-indigo-600`, `bg-purple-600`) with `text-[#0f172a]` (lines 1077, 1087, 1099, 1110, 1444, 1535, 1601, 1675, 1803) to use `text-white` (and `bg-[#4f46e5]` / `bg-[#8b5cf6]`).
    - AVOID: Never call `api.getResume()` without `effectiveProfileId`, and never trigger `Effect 1` redundantly when `handleSaveAsNewResume` updates `onProfileChange(createdProf.id)`.
  </action>
  <verify>
    npm --prefix client run build
  </verify>
  <done>
    `TailorStudio.tsx` loads `api.getResume(effectiveProfileId)`, syncs `selectedBaselineResumeId` <-> `activeProfileId` and `selectedJobId` <-> `onJobChange`, scopes `appliedMap` by `masterResumeId`, updates `onProfileChange(createdProf.id)` on "Save as new resume", renders "Next: Resume Studio" CTA in Curator light palette, and `npm --prefix client run build` exits with code 0.
  </done>
</task>

<task type="auto">
  <name>Harden Profile & Resume State Invariant in ResumeStudio (Step 4)</name>
  <files>
    client/src/components/ResumeStudio.tsx
  </files>
  <action>
    Update `client/src/components/ResumeStudio.tsx` to fix the `preselectedJobId` consumption re-fetch bug and guarantee that switching profiles inside `ResumeStudio` ALWAYS shows that profile's Master Resume:
    1. Import `resolveResumeStudioFetchPlan` from `'../utils/journeyState'`.
    2. Expand `ResumeStudioProps` with optional `onBackStep?: () => void;` (and `ArrowLeft` icon if adding an optional compact back-to-tailor link, optional when `onBackStep` is passed).
    3. Add two refs alongside `fetchSeqRef`:
       - `const lastLoadedProfileRef = useRef<string | null>(null);`
       - `const explicitProfileSwitchRef = useRef<boolean>(false);`
    4. Replace the `useEffect` at lines 217–221 with `resolveResumeStudioFetchPlan`:
       ```tsx
       useEffect(() => {
         if (!activeProfileId) return;
         const plan = resolveResumeStudioFetchPlan({
           activeProfileId,
           preselectedJobId,
           lastLoadedProfileId: lastLoadedProfileRef.current,
           isExplicitProfileSwitch: explicitProfileSwitchRef.current,
         });
         explicitProfileSwitchRef.current = false;
         if (!plan.shouldFetch) return;
         lastLoadedProfileRef.current = activeProfileId;
         fetchResumeData(activeProfileId, plan.preserveTailoredJobId);
       }, [activeProfileId, preselectedJobId]);
       ```
    5. Fix `fetchResumeData(targetProfileId: string, preserveTailoredJobId?: string | null)`:
       - Inside `if (preserveTailoredJobId)`:
         - Fetch `tRes = await api.getTailoredResumeByJob(preserveTailoredJobId).catch(() => null);`
         - Always call `onConsumePreselectedJob?.();` right after evaluating `tRes` (EVEN if `tRes?.ok && tRes.tailoredResume` is false/null!) so stale `preselectedJobId` never remains active.
         - If `tRes?.ok && tRes.tailoredResume`, set `selectedSource(preserveTailoredJobId)` and `currentTailored(tRes.tailoredResume)` and return; otherwise fall through to displaying `master`.
       - Notice why this fixes the flash/overwrite bug: when `onConsumePreselectedJob?.()` clears `preselectedJobId` from `'job-X'` to `null` on the next render, `lastLoadedProfileRef.current` is already equal to `activeProfileId` and `explicitProfileSwitchRef.current` is `false`, so `resolveResumeStudioFetchPlan` returns `{ shouldFetch: false, preserveTailoredJobId: null }` — keeping `Tailored: <Job X>` cleanly displayed!
    6. Create a single explicit profile-switch handler `handleSwitchProfile(newProfileId: string)`:
       ```tsx
       const handleSwitchProfile = (newProfileId: string) => {
         explicitProfileSwitchRef.current = true;
         onConsumePreselectedJob?.();
         setSelectedSource('master');
         setCurrentTailored(null);
         setHasUnsavedChanges(false);
         setActiveProfileId(newProfileId);
         if (newProfileId === activeProfileId && masterResume?.styling) {
           if (masterResume.styling.templateId) setTemplateId(masterResume.styling.templateId);
           if (masterResume.styling.options) setOptions(masterResume.styling.options);
           explicitProfileSwitchRef.current = false;
         }
       };
       ```
       Wire BOTH the header profile `<select>` `onChange={(e) => handleSwitchProfile(e.target.value)}` (line 534) AND `<ProfileModal onSelectProfile={handleSwitchProfile} ... />` (line 1053) to `handleSwitchProfile`!
    7. Update the Resume Version `<select>` filter (line 577) to `.filter((j) => j.status === 'tailoring' || j.status === 'applied' || j.id === selectedSource)` so any active `selectedSource` job option is always visible in the selector.
    8. AVOID: Never allow `preselectedJobId` to override an explicit profile switch via header dropdown or `ProfileModal`, and never introduce dark surfaces.
  </action>
  <verify>
    npm --prefix client run build
  </verify>
  <done>
    `ResumeStudio.tsx` passes `npm --prefix client run build` cleanly, enforces `selectedSource = 'master'` + `currentTailored = null` on every profile switch (dropdown & `ProfileModal`), consumes stale `preselectedJobId` even on 404, and preserves one-time `Tailored: <Job>` preview after `onConsumePreselectedJob` clears `preselectedJobId`.
  </done>
</task>

## Must-Haves
- [ ] `TailorStudio` accepts and syncs `activeProfileId`, `onProfileChange`, `onJobChange`, and `onNextStep`
- [ ] `TailorStudio` loads `api.getResume(activeProfileId)` on init & prop changes, scopes `appliedMap` by `masterResumeId`, and calls `onProfileChange(createdProf.id)` on "Save as new resume"
- [ ] `TailorStudio` uses strictly Curator Studio light surfaces and readable contrast
- [ ] `ResumeStudio` ALWAYS displays the selected profile's Master Resume when switching profiles via dropdown or `ProfileModal`
- [ ] `ResumeStudio` preserves one-time `preselectedJobId` tailored preview across `onConsumePreselectedJob` clearing
- [ ] `npm --prefix client run build` succeeds with 0 errors

## Success Criteria
- [ ] Both tasks verified passing
- [ ] Must-haves confirmed
- [ ] No TypeScript regressions
