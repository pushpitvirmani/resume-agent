import assert from 'node:assert/strict';
import prisma from '../src/db.js';

const BASE = 'http://localhost:5000';
const VALID_ACTIONS = new Set(['rewrite', 'keep', 'remove']);
const VALID_TAGS = new Set([
  'ATS Keyword',
  'Quantify Impact',
  'Action Verb',
  'Conciseness',
  'Relevance',
]);

console.log('--- Starting Line-by-Line Tailor with AI Integration Tests ---');

let tempProfileId: string | null = null;
let tempMasterResumeId: string | null = null;
let tempJobId: string | null = null;

function validateLineReviewShape(lineReview: any, expectedIds: string[]) {
  assert.ok(lineReview && typeof lineReview === 'object', 'lineReview must be present');
  assert.ok(
    Number.isInteger(lineReview.overall_match_score) &&
      lineReview.overall_match_score >= 0 &&
      lineReview.overall_match_score <= 100,
    `overall_match_score must be an integer 0..100, got ${lineReview.overall_match_score}`
  );
  assert.ok(
    Array.isArray(lineReview.missing_critical_keywords),
    'missing_critical_keywords must be an array'
  );
  assert.ok(Array.isArray(lineReview.suggestions), 'suggestions must be an array');

  const returnedIds = lineReview.suggestions.map((s: any) => s.id);
  for (const id of expectedIds) {
    assert.ok(returnedIds.includes(id), `Expected suggestion for line id "${id}"`);
  }

  for (const s of lineReview.suggestions) {
    assert.ok(VALID_ACTIONS.has(s.action), `Invalid action "${s.action}" for ${s.id}`);
    assert.equal(typeof s.original_text, 'string', `original_text must be string for ${s.id}`);
    if (s.action === 'keep' || s.action === 'remove') {
      assert.equal(
        s.suggested_text,
        null,
        `suggested_text must be null when action="${s.action}" (${s.id})`
      );
    } else {
      assert.ok(
        typeof s.suggested_text === 'string' && s.suggested_text.trim().length > 0,
        `suggested_text must be non-empty string when action="rewrite" (${s.id})`
      );
    }
    assert.ok(
      typeof s.reason === 'string' && s.reason.trim().length > 0,
      `reason must be non-empty for ${s.id}`
    );
    assert.ok(Array.isArray(s.tags), `tags must be array for ${s.id}`);
    for (const tag of s.tags) {
      assert.ok(VALID_TAGS.has(tag), `Unexpected tag "${tag}" in ${s.id}`);
    }
    assert.equal(
      typeof s.needs_user_input,
      'boolean',
      `needs_user_input must be boolean for ${s.id}`
    );
    if (typeof s.suggested_text === 'string' && /\[[^\]]+\]/.test(s.suggested_text)) {
      assert.equal(
        s.needs_user_input,
        true,
        `needs_user_input must be true when suggested_text contains placeholder brackets (${s.id})`
      );
    }
  }
}

try {
  // 1. Create temporary isolated profile
  const profRes = await fetch(`${BASE}/api/profiles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: `LineByLineTest_${Date.now()}`,
      description: 'Automated test profile for line-by-line tailoring',
    }),
  });
  assert.equal(profRes.status, 201, 'Profile creation must return HTTP 201');
  const profData = await profRes.json();
  tempProfileId = profData.profile.id;

  // 2. Populate master resume with Summary, 2 Experience roles (1 current, 1 past), 1 Project, and 2 Skill categories
  const resumePayload = {
    profileId: tempProfileId,
    name: 'Aarav Kulkarni',
    email: 'aarav.kulkarni@example.com',
    phone: '+91-9811122233',
    location: 'Bangalore, India',
    linkedinUrl: 'https://linkedin.com/in/aaravkulkarni',
    summary:
      'Hardworking and passionate backend engineer who enjoys synergy across teams to build APIs and web services.',
    experience: [
      {
        company: 'FinStream',
        role: 'Senior Backend Engineer',
        location: 'Bangalore',
        startDate: 'Mar 2023',
        endDate: 'Present',
        isCurrent: true,
        bullets: [
          'Worked on payments API integration and helped teams deploy microservices reliably.',
          'Architected distributed retry queue handling 18M daily webhook events with 99.98% delivery SLA using Kafka.',
        ],
      },
      {
        company: 'RetailGrid',
        role: 'Software Engineer',
        location: 'Pune',
        startDate: 'Jul 2020',
        endDate: 'Feb 2023',
        isCurrent: false,
        bullets: [
          'Built inventory sync jobs in TypeScript and improved database query speed for storefront APIs.',
        ],
      },
    ],
    projects: [
      {
        title: 'AI Copilot Pipeline',
        role: 'Creator & Maintainer',
        tools: ['TypeScript', 'Node.js', 'SQLite'],
        bullets: [
          'Built an automated document indexing worker that processes PDF uploads and serves semantic search queries.',
        ],
      },
    ],
    skills: [
      { category: 'Backend & Distributed Systems', skills: ['Microsoft Word', 'Node.js', 'Kafka', 'TypeScript', 'PostgreSQL'] },
      { category: 'Cloud & Observability', skills: ['Docker', 'OpenTelemetry', 'Prometheus', 'Kubernetes'] },
    ],
    education: [
      {
        institution: 'NIT Surathkal',
        degree: 'B.Tech',
        fieldOfStudy: 'Computer Science',
        graduationYear: '2020',
      },
    ],
    certifications: [],
  };

  const putRes = await fetch(`${BASE}/api/resume`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(resumePayload),
  });
  assert.equal(putRes.status, 200, 'Master resume update must return HTTP 200');
  const putData = await putRes.json();
  tempMasterResumeId = putData.profile.id;
  console.log('✓ Temporary profile & multi-section Master Resume prepared');

  // 3. Create temporary target job
  const jobRes = await fetch(`${BASE}/api/jobs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Staff Backend Engineer - Payments Infrastructure',
      company: 'RazorpayX',
      location: 'Bangalore (Hybrid)',
      url: `https://www.linkedin.com/jobs/view/line-by-line-test-${Date.now()}`,
      description:
        'Design low-latency TypeScript and Node.js payment orchestration APIs backed by Kafka event streaming, distributed tracing (OpenTelemetry), Redis idempotency keys, and SLA latency optimization.',
    }),
  });
  assert.equal(jobRes.status, 201, 'Job creation must return HTTP 201');
  const jobData = await jobRes.json();
  tempJobId = jobData.job.id;

  const expectedLineIds = [
    'summary',
    'exp_0_b_0',
    'exp_0_b_1',
    'exp_1_b_0',
    'proj_0_b_0',
    'skill_0',
    'skill_1',
  ];

  // 4. Test POST /api/tailor with Target Job ID
  const tailorRes = await fetch(`${BASE}/api/tailor`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jobId: tempJobId,
      masterResumeId: tempProfileId,
      model: 'gemini-3.5-flash-lite',
    }),
  });
  assert.equal(tailorRes.status, 201, 'POST /api/tailor (target job) must return HTTP 201');
  const tailorData = await tailorRes.json();
  assert.equal(tailorData.ok, true);
  validateLineReviewShape(tailorData.lineReview, expectedLineIds);
  assert.ok(
    Array.isArray(tailorData.tailoredResume.content.projects) &&
      tailorData.tailoredResume.content.projects.length === 1,
    'tailoredResume.content.projects must be hydrated'
  );
  assert.ok(
    Array.isArray(tailorData.tailoredResume.content.skillSuggestions) &&
      tailorData.tailoredResume.content.skillSuggestions.length === 2,
    'tailoredResume.content.skillSuggestions must be hydrated'
  );
  const tRewrites = tailorData.lineReview.suggestions.filter((s: any) => s.action === 'rewrite');
  const tKeeps = tailorData.lineReview.suggestions.filter((s: any) => s.action === 'keep');
  const tRemoves = tailorData.lineReview.suggestions.filter((s: any) => s.action === 'remove');
  const tNeedsInput = tailorData.lineReview.suggestions.filter((s: any) => s.needs_user_input);
  assert.ok(tRewrites.length >= 2, `Expected at least 2 rewrites on weak resume bullets, got ${tRewrites.length}`);
  console.log(
    `✓ Target-JD line-by-line tailor passed (score=${tailorData.lineReview.overall_match_score}, rewrites=${tRewrites.length}, keeps=${tKeeps.length}, removes=${tRemoves.length}, needsInput=${tNeedsInput.length}, missing=[${tailorData.lineReview.missing_critical_keywords.join(', ')}])`
  );
  console.log(`  Sample rewrite (${tRewrites[0].id}): ${tRewrites[0].suggested_text}`);

  // 5. Test POST /api/tailor with Omitted / 'general' JD mode
  const generalRes = await fetch(`${BASE}/api/tailor`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jobId: 'general',
      masterResumeId: tempProfileId,
      model: 'gemini-3.5-flash-lite',
    }),
  });
  assert.equal(generalRes.status, 201, 'POST /api/tailor (general mode) must return HTTP 201');
  const generalData = await generalRes.json();
  assert.equal(generalData.ok, true);
  validateLineReviewShape(generalData.lineReview, expectedLineIds);
  const gRewrites = generalData.lineReview.suggestions.filter((s: any) => s.action === 'rewrite');
  const gKeeps = generalData.lineReview.suggestions.filter((s: any) => s.action === 'keep');
  assert.ok(gRewrites.length >= 1, `Expected at least 1 rewrite in general mode, got ${gRewrites.length}`);
  console.log(
    `✓ General-mode line-by-line tailor passed (score=${generalData.lineReview.overall_match_score}, rewrites=${gRewrites.length}, keeps=${gKeeps.length})`
  );

  console.log('✓ ALL LINE-BY-LINE TAILOR WITH AI TESTS PASSED!');
} finally {
  if (tempMasterResumeId) {
    await prisma.tailoredResume.deleteMany({ where: { masterResumeId: tempMasterResumeId } });
  }
  if (tempJobId) {
    await prisma.tailoredResume.deleteMany({ where: { jobId: tempJobId } });
    await fetch(`${BASE}/api/jobs/${encodeURIComponent(tempJobId)}`, { method: 'DELETE' }).catch(
      () => {}
    );
  }
  if (tempProfileId) {
    await fetch(`${BASE}/api/profiles/${encodeURIComponent(tempProfileId)}`, {
      method: 'DELETE',
    }).catch(() => {});
  }
  await prisma.$disconnect();
}
