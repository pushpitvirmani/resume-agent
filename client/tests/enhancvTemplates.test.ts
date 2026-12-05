import assert from 'node:assert/strict';
import { TEMPLATES_CATALOG } from '../src/components/templates/index.tsx';
import { ENHANCV_TEMPLATES_CATALOG } from '../src/components/templates/enhancv/EnhancvTemplates.tsx';
import {
  DEFAULT_ENHANCV_OPTIONS,
  ENHANCV_FONT_PAIRINGS,
  ENHANCV_TEMPLATE_IDS,
  formatEnhancvDate,
  getResolvedEnhancvOptions,
  isEnhancvTemplateId,
} from '../src/components/templates/enhancv/enhancvConfig.ts';

console.log('--- Starting Enhancv Templates & Options Integration Tests ---');

// 1. Core vs Enhancv Catalog Counts
assert.equal(TEMPLATES_CATALOG.length, 10, 'Initial TEMPLATES_CATALOG must stay strictly at 10 core templates before Load More');
assert.equal(ENHANCV_TEMPLATES_CATALOG.length, 17, 'ENHANCV_TEMPLATES_CATALOG must expose all 17 Enhancv templates');

const expectedEnhancvSlugs = [
  'double',
  'ivyleague',
  'elegant',
  'crest',
  'imprint',
  'newcondensed',
  'polished',
  'stockholm',
  'double_colored',
  'timeline',
  'flipped_modern',
  'single',
  'condensed',
  'multicolumn',
  'classic',
  'high_performer',
  'minimal',
];

for (const slug of expectedEnhancvSlugs) {
  assert.ok(
    ENHANCV_TEMPLATES_CATALOG.some((t) => t.enhancvSlug === slug && t.id === `enhancv_${slug}`),
    `Missing Enhancv template slug: ${slug}`
  );
}

// 2. Strict Conditional Guard (Enhancv Edit Options MUST ONLY appear for enhancv_* templates)
for (const coreTpl of TEMPLATES_CATALOG) {
  assert.equal(isEnhancvTemplateId(coreTpl.id), false, `Core template ${coreTpl.id} must NOT trigger Enhancv editor controls`);
}
for (const enhTplId of ENHANCV_TEMPLATE_IDS) {
  assert.equal(isEnhancvTemplateId(enhTplId), true, `Enhancv template ${enhTplId} MUST trigger Enhancv editor controls`);
}

// 3. Font pairings & date formatting checks
assert.equal(ENHANCV_FONT_PAIRINGS.length, 14, 'All 14 Enhancv font pairings must be registered');
assert.equal(formatEnhancvDate('Jan 2024', false), '01/2024');
assert.equal(formatEnhancvDate('01/2024', true), 'Jan 2024');
assert.equal(formatEnhancvDate('Present', false), 'Present');

// 4. Resolved Enhancv Defaults check
const resolvedCrest = getResolvedEnhancvOptions(
  { fontFamily: 'Inter', fontSize: 'standard', spacing: 'standard', accentColor: '#0f172a' },
  'enhancv_crest'
);
assert.equal(resolvedCrest.fontHeading, 'ebgaramond', 'Crest template should default to EB Garamond pairing');

// 5. Live API Round-trip: Save Enhancv styling to temp profile & verify PDF + DOCX export!
const createRes = await fetch('http://localhost:5000/api/profiles', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'Enhancv Verification Temp', description: 'Temp E2E test' }),
});
assert.equal(createRes.ok, true, 'Failed to create temporary test profile');
const { profile: tempProfile } = await createRes.json();

try {
  const getRes = await fetch(`http://localhost:5000/api/resume?profileId=${encodeURIComponent(tempProfile.id)}`);
  assert.equal(getRes.ok, true);
  const { profile: baseResume } = await getRes.json();

  const customEnhancvOptions = {
    ...DEFAULT_ENHANCV_OPTIONS,
    headerTitle: 'Principal AI Product Manager',
    extraField: 'US / EU Work Authorized',
    primaryColor: '#1e3a8a',
    secondaryColor: '#0d9488',
    fontHeading: 'montserratlocked' as const,
    fontSizeStep: 2,
    lineHeightOption: 1,
    skillsLayoutMode: 'bullets' as const,
    hiddenSections: ['certifications' as const],
  };

  const { id: _id, ...resumeBody } = baseResume;
  const putRes = await fetch('http://localhost:5000/api/resume', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...resumeBody,
      profileId: tempProfile.id,
      styling: {
        templateId: 'enhancv_double_colored',
        options: {
          fontFamily: 'Inter',
          fontSize: 'standard',
          spacing: 'standard',
          accentColor: '#0d9488',
          enhancv: customEnhancvOptions,
        },
      },
    }),
  });
  assert.equal(putRes.ok, true, 'PUT /api/resume should persist Enhancv styling cleanly');
  const { profile: updated } = await putRes.json();
  assert.equal(updated.styling.templateId, 'enhancv_double_colored');
  assert.equal(updated.styling.options.enhancv.headerTitle, 'Principal AI Product Manager');
  assert.equal(updated.styling.options.enhancv.skillsLayoutMode, 'bullets');
  assert.deepEqual(updated.styling.options.enhancv.hiddenSections, ['certifications']);

  // PDF Export check
  const pdfRes = await fetch('http://localhost:5000/api/export/pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      profileId: tempProfile.id,
      styling: updated.styling,
    }),
  });
  assert.equal(pdfRes.ok, true, 'Enhancv PDF export should return 200 OK');
  const pdfBuf = await pdfRes.arrayBuffer();
  assert.ok(pdfBuf.byteLength > 2000, `Expected non-empty PDF output, got ${pdfBuf.byteLength} bytes`);

  // DOCX Export check
  const docxRes = await fetch('http://localhost:5000/api/export/docx', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      profileId: tempProfile.id,
      styling: updated.styling,
    }),
  });
  assert.equal(docxRes.ok, true, 'Enhancv DOCX export should return 200 OK');
  const docxBuf = await docxRes.arrayBuffer();
  assert.ok(docxBuf.byteLength > 2000, `Expected non-empty DOCX output, got ${docxBuf.byteLength} bytes`);

  console.log(`✓ Enhancv PDF (${pdfBuf.byteLength} bytes) & DOCX (${docxBuf.byteLength} bytes) exports verified!`);
} finally {
  await fetch(`http://localhost:5000/api/profiles/${encodeURIComponent(tempProfile.id)}`, {
    method: 'DELETE',
  });
}

console.log('✓ ALL 17 ENHANCV TEMPLATE & EDITOR INVARIANT TESTS PASSED!');
