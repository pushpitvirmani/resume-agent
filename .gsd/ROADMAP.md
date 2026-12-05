# ROADMAP.md

> **Current Phase**: Phase 6 — Complete  
> **Milestone**: v1.2 — AI Resume Analyst Chat Widget — COMPLETE

## Must-Haves (from SPEC)
- [x] Headless scheduled LinkedIn scraper for Product Management roles
- [x] Job management dashboard with schedule triggers and posting selection
- [x] Master resume profile schema and storage
- [x] Gemini API-driven JD analysis, keyword extraction, and bullet customization
- [x] Side-by-side diff viewer with interactive feedback widget for iterative tweaks
- [x] FAANG/AI startup ATS-optimized resume template library (10 top-company templates)
- [x] ATS score evaluation breakdown
- [x] Dual-format export engine (.pdf and .docx)
- [x] Multi-profile isolation with Pushpit Virmani default baseline
- [x] Word-level bolding and 1-page auto-fit diagnostics
- [x] Guided 4-step application stepper journey (1. LinkedIn Jobs -> 2. Master Resume Profile -> 3. Tailor & Review -> 4. Resume Studio) with unbroken profile & resume state continuity
- [x] Animated floating Claude Opus 5.5 (Medium) chat widget in Tailor & Review Studio with resume analysis, persistent Q&A memory, and work-experience-only bullet suggestions

## Phases

### Phase 1: Core Foundation & Master Resume Management
**Status**: ✅ Complete  
**Objective**: Set up application scaffold (backend API + frontend dashboard), local data persistence for master resume and jobs, and Gemini API client integration.  
**Requirements**: REQ-03  

### Phase 2: LinkedIn Job Scraper Engine & Dashboard Feed
**Status**: ✅ Complete  
**Objective**: Build the headless LinkedIn job scraper with scheduling capability, error/rate-limit handling, and the dashboard job list view with status tracking.  
**Requirements**: REQ-01, REQ-02  

### Phase 3: Gemini AI Resume Tailoring, Diff Viewer & Interactive Feedback
**Status**: ✅ Complete  
**Objective**: Implement JD extraction, Gemini-powered bullet/summary tailoring, visual side-by-side diff UI, and an interactive feedback widget for on-the-fly revisions.  
**Requirements**: REQ-04, REQ-05, REQ-06  

### Phase 4: ATS Template Studio & Resume Builder
**Status**: ✅ Complete  
**Objective**: Build the standalone resume builder studio with a curated library of 10 FAANG/AI startup ATS templates, word-level formatting, 1-page auto-fit, multi-profile isolation, ATS keyword/score analyzer, and an end-to-end 4-step guided stepper journey (`LinkedIn Jobs -> Select/Create Profile in Master Resume -> Tailor & Review -> Resume Studio`) preserving profile and resume state across all steps.  
**Requirements**: REQ-07, REQ-08  

### Phase 5: Export Engine (PDF & DOCX) & Batch Workflow Integration
**Status**: ✅ Complete  
**Objective**: Implement production-grade PDF and DOCX document generators matching ATS standards, and integrate the full end-to-end flow from job selection to downloaded files.  
**Requirements**: REQ-09, REQ-10  

---

### Phase 6: Floating AI Resume Analyst & Work-Experience Coach Chat Widget
**Status**: ✅ Complete  
**Objective**: Add an animated floating chat widget icon and expandable drawer in Tailor & Review Studio powered by Claude Opus 5.5 (Medium) that: (1) offers a first-step action to read and analyze the current resume and ask targeted clarifying questions where needed; (2) persists all user Q&A responses in SQLite so the assistant continuously improves across sessions; (3) suggests refined resume bullets from existing points plus relevant extra points strictly scoped to Work Experience roles (`experience` only) with full awareness of the active resume and saved context; and (4) incorporates smooth UI micro-animations across the floating trigger, chat drawer, typing states, and suggestion cards.  
**Depends on**: Phase 5  

**Tasks**:
- [x] Build `coachService.ts` + SQLite `CoachMemory` / `CoachChatMessage` tables + Claude Opus 5.5 (Medium) engine with Gemini hybrid fallback
- [x] Expose `/api/coach/*` REST endpoints and client API helpers
- [x] Build animated Curator Studio `<ResumeCoachWidget />` with "1. Read & Analyze Resume", persistent Memory Vault, and Work-Experience-only Replace / + Extra Point cards
- [x] Mount inside `TailorStudio.tsx` synced with live editable Work Experience & ATS calculator

**Verification**:
- `npm --prefix server run build` & `npm --prefix client run build` passed (`0` errors)
- `server/tests/coach.test.ts` & `npm --prefix server test` passed (`exit 0`)
