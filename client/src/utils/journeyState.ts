export type JourneyStepTab = 'jobs' | 'resume' | 'tailor' | 'templates';

/**
 * Converts a UI profile ID ('default' or custom UUID) into the backend
 * TailoredResume.masterResumeId identifier ('master' or custom UUID).
 */
export function toBaselineResumeId(profileId?: string | null): string {
  return !profileId || profileId === 'default' ? 'master' : profileId;
}

/**
 * Converts a backend TailoredResume.masterResumeId ('master' or custom UUID)
 * back into the UI activeProfileId ('default' or custom UUID).
 */
export function toProfileId(baselineResumeId?: string | null): string {
  return !baselineResumeId || baselineResumeId === 'master' ? 'default' : baselineResumeId;
}

/**
 * Resolves whether Step 4 (ResumeStudio) should receive a preselected tailored job ID
 * when advancing from Step 3 (Tailor & Review).
 *
 * Critical invariant:
 * - Non-default profiles ALWAYS resolve to `null` so ResumeStudio displays
 *   `<Active Profile> — Master Resume`.
 * - Default profile receives `journeyJobId` only when advancing from Tailor & Review.
 */
export function resolveStep4PreselectedJob(params: {
  activeProfileId: string;
  journeyJobId: string | null;
  isAdvancingFromTailor?: boolean;
}): string | null {
  if (params.activeProfileId !== 'default') {
    return null;
  }
  if ((params.isAdvancingFromTailor ?? true) && params.journeyJobId) {
    return params.journeyJobId;
  }
  return null;
}

/**
 * Determines whether ResumeStudio should fetch data and whether a tailored job preview
 * should be preserved across renders/consumptions.
 */
export function resolveResumeStudioFetchPlan(params: {
  activeProfileId: string;
  preselectedJobId: string | null | undefined;
  lastLoadedProfileId: string | null;
  isExplicitProfileSwitch: boolean;
}): { shouldFetch: boolean; preserveTailoredJobId: string | null } {
  if (params.isExplicitProfileSwitch) {
    return {
      shouldFetch: true,
      preserveTailoredJobId: null,
    };
  }

  if (params.lastLoadedProfileId !== params.activeProfileId) {
    return {
      shouldFetch: true,
      preserveTailoredJobId: params.preselectedJobId || null,
    };
  }

  if (params.preselectedJobId) {
    return {
      shouldFetch: true,
      preserveTailoredJobId: params.preselectedJobId,
    };
  }

  return {
    shouldFetch: false,
    preserveTailoredJobId: null,
  };
}

/**
 * Returns `savedAppliedMap` only when `tailoredMasterResumeId` matches the active
 * baseline `activeMasterResumeId`, preventing edits from leaking across profiles.
 */
export function resolveScopedAppliedMap(
  tailoredMasterResumeId: string | undefined | null,
  activeMasterResumeId: string | undefined | null,
  savedAppliedMap?: Record<string, string> | null
): Record<string, string> {
  if (
    tailoredMasterResumeId &&
    activeMasterResumeId &&
    tailoredMasterResumeId === activeMasterResumeId
  ) {
    return savedAppliedMap || {};
  }
  return {};
}
