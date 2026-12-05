import assert from 'node:assert/strict';

const BASE = 'http://localhost:5000';
const TEMP_PROFILE_ID = `test_coach_${Date.now()}`;

console.log('--- Starting Phase 6 Work-Ex Coach Widget Integration Tests ---');

const sampleResume = {
  name: 'Rohan Mehta',
  email: 'rohan.mehta@example.com',
  phone: '+91-9876543210',
  location: 'Bangalore, India',
  linkedinUrl: 'https://linkedin.com/in/rohanmehta',
  templateId: 'harshit',
  summary: 'Senior Product Manager focused on B2B SaaS workflows.',
  experience: [
    {
      company: 'Paytm',
      role: 'Senior Product Manager',
      location: 'Bangalore',
      startDate: 'Jan 2022',
      endDate: 'Present',
      bullets: [
        'Managed merchant checkout experience and improved reliability.',
        'Worked with engineering teams on risk rules and payment routing.',
      ],
    },
    {
      company: 'Freshworks',
      role: 'Product Manager',
      location: 'Chennai',
      startDate: 'Jun 2019',
      endDate: 'Dec 2021',
      bullets: [
        'Launched self-serve onboarding flows for SMB CRM customers.',
      ],
    },
  ],
  skills: [{ category: 'Product', skills: ['SQL', 'A/B Testing', 'Payment Flows'] }],
  education: [
    {
      institution: 'IIM Bangalore',
      degree: 'MBA',
      fieldOfStudy: 'Strategy & Product',
      graduationYear: '2019',
    },
  ],
  projects: [],
  certifications: [],
};

let originalPromptSnapshot: string | null = null;

try {
  // 0. Stored System Prompt Verification (SQLite CoachPromptConfig)
  const promptRes = await fetch(`${BASE}/api/coach/prompt`);
  assert.equal(promptRes.status, 200, 'GET /api/coach/prompt must return HTTP 200');
  const promptData = await promptRes.json();
  assert.equal(promptData.ok, true);
  originalPromptSnapshot = promptData.systemPrompt;
  for (const requiredMarker of [
    '# Role & Persona',
    'Senior Recruiter, Career Strategist, and Applicant Tracking System (ATS) Specialist',
    '# Strict Guardrails',
    '# Default Output Structure (Initial Review)',
    '# Onboarding Behavior',
  ]) {
    assert.ok(
      promptData.systemPrompt.includes(requiredMarker),
      `Stored prompt missing required marker: ${requiredMarker}`
    );
  }
  console.log('✓ GET /api/coach/prompt returned verbatim stored Senior Recruiter & ATS prompt');

  // Verify PUT /api/coach/prompt persistence & resetToDefault recovery
  const customMarker = `${promptData.systemPrompt}\n\n# Test Calibration Note\nPrioritize B2B fintech checkout metrics.`;
  const putRes = await fetch(`${BASE}/api/coach/prompt`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ systemPrompt: customMarker }),
  });
  assert.equal(putRes.status, 200, 'PUT /api/coach/prompt update must return HTTP 200');
  const putData = await putRes.json();
  assert.ok(putData.systemPrompt.includes('# Test Calibration Note'));

  const resetRes = await fetch(`${BASE}/api/coach/prompt`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resetToDefault: true }),
  });
  assert.equal(resetRes.status, 200, 'PUT /api/coach/prompt resetToDefault must return HTTP 200');
  const resetData = await resetRes.json();
  assert.ok(!resetData.systemPrompt.includes('# Test Calibration Note'));
  assert.ok(resetData.systemPrompt.includes('# Role & Persona'));
  console.log('✓ PUT /api/coach/prompt update + resetToDefault verified in SQLite');

  // 1. Mode: 'analyze' -> read & analyze resume, ask clarifying questions
  const analyzeRes = await fetch(`${BASE}/api/coach/interact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      profileId: TEMP_PROFILE_ID,
      mode: 'analyze',
      currentResume: sampleResume,
      targetJob: {
        title: 'Staff Product Manager - Checkout Infrastructure',
        company: 'Stripe',
        description: 'Lead low-latency payment routing, retry orchestration, and merchant conversion at scale.',
      },
    }),
  });
  assert.equal(analyzeRes.status, 200, 'Analyze mode must return HTTP 200');
  const analyzeData = await analyzeRes.json();
  assert.equal(analyzeData.ok, true);
  assert.equal(analyzeData.modelLabel, 'Claude Opus 5.5 (Medium)');
  assert.ok(analyzeData.assistantMessage.content.length > 20, 'Analyze reply must be substantive');
  console.log(`✓ Analyze step passed (engine=${analyzeData.engineUsed}, questions=${analyzeData.assistantMessage.clarifyingQuestions.length})`);

  // 2. Mode: 'answer' -> save Q&A response to SQLite persistent memory & verify persistence
  const uniqueFact = 'Reduced p95 checkout latency by 42% across 12M monthly UPI transactions';
  const answerRes = await fetch(`${BASE}/api/coach/interact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      profileId: TEMP_PROFILE_ID,
      mode: 'answer',
      answers: [
        {
          question: 'What latency or conversion improvement did your checkout project achieve at Paytm?',
          answer: uniqueFact,
          roleContext: 'Paytm — Senior Product Manager',
        },
      ],
      currentResume: sampleResume,
    }),
  });
  assert.equal(answerRes.status, 200, 'Answer mode must return HTTP 200');
  const answerData = await answerRes.json();
  assert.ok(answerData.memoryCount >= 1, 'Expected at least 1 saved memory record');
  assert.ok(
    answerData.memories.some((m: any) => m.answer.includes('42%')),
    'Saved memory must include submitted answer'
  );

  // Confirm memory persists across fresh GET /api/coach/state call
  const stateRes = await fetch(`${BASE}/api/coach/state?profileId=${encodeURIComponent(TEMP_PROFILE_ID)}`);
  assert.equal(stateRes.status, 200);
  const stateData = await stateRes.json();
  assert.equal(stateData.memoryCount, 1, 'Memory count must persist in SQLite across requests');
  assert.ok(stateData.messages.length >= 4, 'User and assistant messages must persist in chat log');
  console.log('✓ Persistent Q&A memory verified across requests');

  // 3. Mode: 'suggest' -> generate improved existing + extra bullets strictly scoped to Work Experience
  const suggestRes = await fetch(`${BASE}/api/coach/interact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      profileId: TEMP_PROFILE_ID,
      mode: 'suggest',
      currentResume: sampleResume,
    }),
  });
  assert.equal(suggestRes.status, 200, 'Suggest mode must return HTTP 200');
  const suggestData = await suggestRes.json();
  const suggestions = suggestData.assistantMessage.suggestions || [];
  assert.ok(suggestions.length > 0, 'Suggest mode must return Work Experience bullet suggestions');

  for (const s of suggestions) {
    assert.ok(
      s.roleIndex >= 0 && s.roleIndex < sampleResume.experience.length,
      `Suggestion roleIndex ${s.roleIndex} must stay strictly within experience array bounds`
    );
    assert.ok(
      s.type === 'improved_existing' || s.type === 'extra_new',
      `Unexpected suggestion type: ${s.type}`
    );
    assert.ok(
      s.company === sampleResume.experience[s.roleIndex].company,
      'Suggestion company must match exact Work Experience role'
    );
  }
  console.log(`✓ Suggest step passed (${suggestions.length} Work-Ex-only suggestions verified)`);
  console.log('✓ ALL PHASE 6 WORK-EX COACH WIDGET TESTS PASSED!');
} finally {
  // Restore original prompt if it differed from default, and clean up test messages and memory rows
  if (originalPromptSnapshot) {
    await fetch(`${BASE}/api/coach/prompt`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemPrompt: originalPromptSnapshot }),
    });
  }
  const stateCleanup = await (
    await fetch(`${BASE}/api/coach/state?profileId=${encodeURIComponent(TEMP_PROFILE_ID)}`)
  ).json();
  for (const mem of stateCleanup.memories || []) {
    await fetch(`${BASE}/api/coach/memory/${encodeURIComponent(mem.id)}`, { method: 'DELETE' });
  }
  await fetch(`${BASE}/api/coach/messages?profileId=${encodeURIComponent(TEMP_PROFILE_ID)}`, {
    method: 'DELETE',
  });
}
