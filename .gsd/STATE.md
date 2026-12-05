---
updated: 2026-11-14T21:30:30+05:30
---

# Project State

## Current Position

**Milestone:** v1.2 — Phase 6 Floating AI Resume Analyst Chat Widget — COMPLETE  
**Phase:** 6 (Floating AI Resume Analyst & Work-Experience Coach Chat Widget)  
**Status:** complete  
**Plan:** Implemented `coachService.ts`, `/api/coach/*`, animated `<ResumeCoachWidget />`, and live `TailorStudio.tsx` Work-Experience sync; verified builds and end-to-end tests.  

## Last Action

Completed Phase 6 (`Floating AI Resume Analyst & Work-Experience Coach Chat Widget`) in `TailorStudio.tsx` (`ResumeCoachWidget.tsx`, `coachService.ts`, `routes/coach.ts`) with persistent SQLite Q&A memory, Claude Opus 5.5 (Medium) engine (with Gemini hybrid fallback when Anthropic credentials return 401/unconfigured), strict Work-Experience-only bullet replacement/additions, and CSS micro-animations. Previously implemented features (still active):
1. **Side-by-Side Tailor & Review Studio:**
   - Left Panel: Clean, interactive Resume Preview with direct in-place editing for summary and accomplishment bullets.
   - Right Panel: AI Recommended Changes aligned side-by-side with bold impact hooks (`**Hook:**`) and diff insights.
   - Interactive Section Navigation Ribbon (`Full Resume`, `Summary`, `Role 1`, `Role 2`, `Skills`): selecting a section focuses both views immediately.
   - 1-Click "Apply" button per recommendation to immediately adopt AI wording into the resume.
2. **Gemini Model Switcher in Header:**
   - Integrated model switcher:
     - `gemini-3.1-flash-lite` (Ultra Fast ~1s)
     - `gemini-2.5-pro` (Deep PM Reasoning)
     - `gemini-2.5-flash` (Fast & Balanced)
     - `gemini-3.1-pro-preview` (Next-Gen Strategic)
     - `gemini-3-flash-preview` (Next-Gen Fast)
   - Passed dynamically to backend tailoring and conversational refinement endpoints.
3. **Dynamic Real-Time ATS Score Recalculation:**
   - Built `atsCalculator.ts` which evaluates keyword match against the target JD, metric quantification percentage (% of bullets with numbers/$/%), action power verbs, and ATS structure.
   - Re-evaluates post each change (keystroke, edit, or recommendation applied) with live counter badge.
4. **LinkedIn Jobs -> Resume Builder Pre-Selection:**
   - Added "Update in Resume Builder" button on Job Drawer in `JobsFeedPanel.tsx`.
   - Clicking it automatically opens the Resume Builder (`ResumeStudio.tsx`) with that target job's tailored resume pre-selected across all 10 templates.

## Blockers

None.
