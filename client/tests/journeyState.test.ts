import assert from 'node:assert/strict';
import {
  resolveStep4PreselectedJob,
  resolveResumeStudioFetchPlan,
  toBaselineResumeId,
  toProfileId,
  resolveScopedAppliedMap,
} from '../src/utils/journeyState.ts';

console.log('--- Starting Journey State Invariant Tests ---');

// 1. Step 3 -> Step 4 preselected job resolution invariants
assert.equal(
  resolveStep4PreselectedJob({
    activeProfileId: 'default',
    journeyJobId: 'job-1',
    isAdvancingFromTailor: true,
  }),
  'job-1',
  'Default profile advancing from Tailor & Review should preserve journeyJobId once'
);

assert.equal(
  resolveStep4PreselectedJob({
    activeProfileId: 'prof-custom',
    journeyJobId: 'job-1',
    isAdvancingFromTailor: true,
  }),
  null,
  'Custom profile advancing from Tailor & Review MUST return null so Master Resume renders'
);

assert.equal(
  resolveStep4PreselectedJob({
    activeProfileId: 'default',
    journeyJobId: 'job-1',
    isAdvancingFromTailor: false,
  }),
  null,
  'Default profile jumping directly to Step 4 without advancing from Tailor MUST return null'
);

assert.equal(
  resolveStep4PreselectedJob({
    activeProfileId: 'default',
    journeyJobId: null,
    isAdvancingFromTailor: true,
  }),
  null,
  'Default profile with no selected job returns null'
);

assert.equal(
  resolveStep4PreselectedJob({
    activeProfileId: 'prof-custom',
    journeyJobId: 'job-1',
    isAdvancingFromTailor: false,
  }),
  null,
  'Custom profile directly navigating to Step 4 returns null'
);
console.log('✓ resolveStep4PreselectedJob invariants passed');

// 2. ResumeStudio fetch plan invariants (initial load, re-render after consume, explicit profile switch)
assert.deepEqual(
  resolveResumeStudioFetchPlan({
    activeProfileId: 'default',
    preselectedJobId: 'job-1',
    lastLoadedProfileId: null,
    isExplicitProfileSwitch: false,
  }),
  { shouldFetch: true, preserveTailoredJobId: 'job-1' },
  'Initial load on default profile with preselectedJobId should fetch and preserve tailored preview'
);

assert.deepEqual(
  resolveResumeStudioFetchPlan({
    activeProfileId: 'default',
    preselectedJobId: null,
    lastLoadedProfileId: 'default',
    isExplicitProfileSwitch: false,
  }),
  { shouldFetch: false, preserveTailoredJobId: null },
  'Re-render after onConsumePreselectedJob clears preselectedJobId MUST NOT re-fetch or wipe tailored preview'
);

assert.deepEqual(
  resolveResumeStudioFetchPlan({
    activeProfileId: 'prof-custom',
    preselectedJobId: 'job-1',
    lastLoadedProfileId: 'default',
    isExplicitProfileSwitch: true,
  }),
  { shouldFetch: true, preserveTailoredJobId: null },
  'Explicit profile switch MUST drop any stale preselectedJobId and display profile Master Resume'
);

assert.deepEqual(
  resolveResumeStudioFetchPlan({
    activeProfileId: 'default',
    preselectedJobId: 'job-1',
    lastLoadedProfileId: 'prof-custom',
    isExplicitProfileSwitch: true,
  }),
  { shouldFetch: true, preserveTailoredJobId: null },
  'Explicit profile switch back to default MUST display default Master Resume'
);

assert.deepEqual(
  resolveResumeStudioFetchPlan({
    activeProfileId: 'prof-custom',
    preselectedJobId: null,
    lastLoadedProfileId: 'default',
    isExplicitProfileSwitch: false,
  }),
  { shouldFetch: true, preserveTailoredJobId: null },
  'Profile change with null preselectedJobId fetches new profile Master Resume'
);

assert.deepEqual(
  resolveResumeStudioFetchPlan({
    activeProfileId: 'default',
    preselectedJobId: 'job-2',
    lastLoadedProfileId: 'default',
    isExplicitProfileSwitch: false,
  }),
  { shouldFetch: true, preserveTailoredJobId: 'job-2' },
  'New preselectedJobId on already-loaded default profile triggers tailored fetch'
);
console.log('✓ resolveResumeStudioFetchPlan invariants passed');

// 3. Scoped appliedMap isolation invariants
const sampleMap = { summary: 'Tailored summary', 'exp-1:0': 'Tailored bullet' };

assert.deepEqual(
  resolveScopedAppliedMap('master', 'master', sampleMap),
  sampleMap,
  'Matching masterResumeId restores saved appliedMap'
);

assert.deepEqual(
  resolveScopedAppliedMap('prof-custom', 'prof-custom', sampleMap),
  sampleMap,
  'Matching custom profile masterResumeId restores saved appliedMap'
);

assert.deepEqual(
  resolveScopedAppliedMap('master', 'prof-custom', sampleMap),
  {},
  'Mismatched masterResumeId MUST isolate profile and return empty appliedMap'
);

assert.deepEqual(
  resolveScopedAppliedMap(undefined, 'master', sampleMap),
  {},
  'Undefined tailoredMasterResumeId returns empty appliedMap'
);

assert.deepEqual(
  resolveScopedAppliedMap('master', 'master', null),
  {},
  'Null savedAppliedMap safely returns empty object'
);
console.log('✓ resolveScopedAppliedMap isolation invariants passed');

// 4. Symmetric profile ID <-> baseline resume ID conversion invariants
assert.equal(toBaselineResumeId('default'), 'master');
assert.equal(toBaselineResumeId(null), 'master');
assert.equal(toBaselineResumeId(undefined), 'master');
assert.equal(toBaselineResumeId('prof-123'), 'prof-123');

assert.equal(toProfileId('master'), 'default');
assert.equal(toProfileId(null), 'default');
assert.equal(toProfileId(undefined), 'default');
assert.equal(toProfileId('prof-123'), 'prof-123');

assert.equal(toProfileId(toBaselineResumeId('default')), 'default');
assert.equal(toProfileId(toBaselineResumeId('prof-123')), 'prof-123');
assert.equal(toBaselineResumeId(toProfileId('master')), 'master');
assert.equal(toBaselineResumeId(toProfileId('prof-123')), 'prof-123');
console.log('✓ toBaselineResumeId / toProfileId symmetry invariants passed');

console.log('--- All Journey State Invariant Tests Passed! ---');
