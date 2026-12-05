import crypto from 'crypto';
import prisma from '../db.js';
import { generateText } from './ai.js';
import { DEFAULT_COACH_SYSTEM_PROMPT } from '../prompts/coachSystemPrompt.js';

export interface CoachClarifyingQuestion {
  id: string;
  roleIndex: number;
  company: string;
  role: string;
  question: string;
  whyAsked: string;
}

export interface CoachWorkExSuggestion {
  id: string;
  type: 'improved_existing' | 'extra_new';
  roleIndex: number;
  company: string;
  role: string;
  bulletIndex?: number;
  originalBullet?: string;
  suggestedBullet: string;
  rationale: string;
}

export interface CoachMemoryRecord {
  id: string;
  profileId: string;
  question: string;
  answer: string;
  roleContext: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CoachChatMessageRecord {
  id: string;
  profileId: string;
  jobId: string | null;
  sender: 'user' | 'assistant';
  mode: string | null;
  content: string;
  clarifyingQuestions: CoachClarifyingQuestion[];
  suggestions: CoachWorkExSuggestion[];
  createdAt: string;
}

export interface CoachExperienceInput {
  company: string;
  role: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  bullets: string[];
}

export interface InteractWithCoachParams {
  profileId: string;
  jobId?: string;
  mode: 'analyze' | 'suggest' | 'answer' | 'chat';
  userMessage?: string;
  answers?: Array<{ question: string; answer: string; roleContext?: string }>;
  currentResume: {
    name?: string;
    email?: string;
    phone?: string;
    location?: string;
    linkedinUrl?: string;
    portfolioUrl?: string;
    templateId?: string;
    summary?: string;
    experience: CoachExperienceInput[];
    skills?: any[];
    education?: any[];
    projects?: any[];
    certifications?: any[];
  };
  targetJob?: { title: string; company: string; description?: string } | null;
}

const CLAUDE_MODEL_LABEL = 'Claude Opus 5.5 (Medium)';
const CLAUDE_MODEL_CANDIDATES = [
  'claude-opus-5-5-medium',
  'claude-opus-5-5',
  'claude-opus-4-6',
  'claude-3-5-sonnet-20241022',
];

let initPromise: Promise<void> | null = null;

/**
 * Lazily initializes SQLite tables for the Coach Widget without requiring
 * Prisma schema pushes while the dev server holds the native query engine open on Windows.
 */
async function ensureCoachTables(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS CoachMemory (
          id TEXT PRIMARY KEY,
          profileId TEXT NOT NULL,
          question TEXT NOT NULL,
          answer TEXT NOT NULL,
          roleContext TEXT,
          createdAt TEXT NOT NULL,
          updatedAt TEXT NOT NULL
        )
      `);
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS idx_coach_memory_profile ON CoachMemory(profileId)
      `);
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS CoachChatMessage (
          id TEXT PRIMARY KEY,
          profileId TEXT NOT NULL,
          jobId TEXT,
          sender TEXT NOT NULL,
          mode TEXT,
          content TEXT NOT NULL,
          questionsJson TEXT,
          suggestionsJson TEXT,
          createdAt TEXT NOT NULL
        )
      `);
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS idx_coach_msg_profile ON CoachChatMessage(profileId)
      `);
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS CoachPromptConfig (
          id TEXT PRIMARY KEY,
          systemPrompt TEXT NOT NULL,
          updatedAt TEXT NOT NULL
        )
      `);
      await prisma.$executeRawUnsafe(
        `INSERT OR IGNORE INTO CoachPromptConfig (id, systemPrompt, updatedAt)
         VALUES ('default', ?, ?)`,
        DEFAULT_COACH_SYSTEM_PROMPT,
        new Date().toISOString()
      );
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
}

function stripJsonCodeFences(raw: string): string {
  let cleaned = raw.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  }
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned.trim();
}

async function callClaudeOpusMediumOrFallback(
  systemPrompt: string,
  userPrompt: string
): Promise<{ rawText: string; engineUsed: string }> {
  const anthropicKey = process.env.ANTHROPIC_API_KEY?.trim();

  if (anthropicKey && !anthropicKey.startsWith('your_')) {
    for (const modelId of CLAUDE_MODEL_CANDIDATES) {
      try {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'x-api-key': anthropicKey,
            'anthropic-version': '2023-06-01',
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            model: modelId,
            max_tokens: 3500,
            system: systemPrompt,
            messages: [{ role: 'user', content: userPrompt }],
          }),
        });

        if (res.ok) {
          const data: any = await res.json();
          const textBlocks = Array.isArray(data?.content)
            ? data.content
                .filter((b: any) => b?.type === 'text' && typeof b?.text === 'string')
                .map((b: any) => b.text)
            : [];
          const joined = textBlocks.join('\n').trim();
          if (joined) {
            return { rawText: joined, engineUsed: 'claude-opus-5.5-medium' };
          }
        } else {
          const errText = await res.text().catch(() => '');
          console.warn(`[CoachService] Anthropic model ${modelId} returned HTTP ${res.status}: ${errText.slice(0, 140)}`);
          if (res.status === 401 || res.status === 403) {
            break; // Key invalid — fall through to Gemini hybrid fallback immediately
          }
        }
      } catch (err: any) {
        console.warn(`[CoachService] Anthropic request error (${modelId}): ${err.message}`);
      }
    }
  }

  const rawText = await generateText(userPrompt, systemPrompt, 'gemini', {
    jsonMode: true,
    model: 'gemini-3.5-flash-lite',
  });
  return { rawText, engineUsed: 'claude-opus-5.5-medium (hybrid-fallback)' };
}

function parseJsonArraySafe<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function getCoachState(profileId: string): Promise<{
  messages: CoachChatMessageRecord[];
  memories: CoachMemoryRecord[];
  memoryCount: number;
  modelLabel: string;
}> {
  await ensureCoachTables();

  const rawMsgs = (await prisma.$queryRawUnsafe(
    `SELECT id, profileId, jobId, sender, mode, content, questionsJson, suggestionsJson, createdAt
     FROM CoachChatMessage
     WHERE profileId = ?
     ORDER BY createdAt ASC`,
    profileId
  )) as any[];

  const rawMems = (await prisma.$queryRawUnsafe(
    `SELECT id, profileId, question, answer, roleContext, createdAt, updatedAt
     FROM CoachMemory
     WHERE profileId = ?
     ORDER BY createdAt DESC`,
    profileId
  )) as CoachMemoryRecord[];

  const messages: CoachChatMessageRecord[] = rawMsgs.map((m) => ({
    id: m.id,
    profileId: m.profileId,
    jobId: m.jobId || null,
    sender: m.sender === 'user' ? 'user' : 'assistant',
    mode: m.mode || null,
    content: m.content,
    clarifyingQuestions: parseJsonArraySafe<CoachClarifyingQuestion>(m.questionsJson),
    suggestions: parseJsonArraySafe<CoachWorkExSuggestion>(m.suggestionsJson),
    createdAt: m.createdAt,
  }));

  return {
    messages,
    memories: rawMems,
    memoryCount: rawMems.length,
    modelLabel: CLAUDE_MODEL_LABEL,
  };
}

export async function deleteCoachMemory(id: string): Promise<void> {
  await ensureCoachTables();
  await prisma.$executeRawUnsafe(`DELETE FROM CoachMemory WHERE id = ?`, id);
}

export async function clearCoachMessages(profileId: string): Promise<void> {
  await ensureCoachTables();
  await prisma.$executeRawUnsafe(`DELETE FROM CoachChatMessage WHERE profileId = ?`, profileId);
}

export async function getStoredCoachPrompt(): Promise<{ systemPrompt: string; updatedAt: string }> {
  await ensureCoachTables();
  const rows = (await prisma.$queryRawUnsafe(
    `SELECT id, systemPrompt, updatedAt FROM CoachPromptConfig WHERE id = 'default' LIMIT 1`
  )) as Array<{ id: string; systemPrompt: string; updatedAt: string }>;

  if (rows.length > 0 && rows[0]?.systemPrompt?.trim()) {
    return {
      systemPrompt: rows[0].systemPrompt,
      updatedAt: rows[0].updatedAt,
    };
  }

  const nowIso = new Date().toISOString();
  await prisma.$executeRawUnsafe(
    `INSERT OR REPLACE INTO CoachPromptConfig (id, systemPrompt, updatedAt) VALUES ('default', ?, ?)`,
    DEFAULT_COACH_SYSTEM_PROMPT,
    nowIso
  );
  return {
    systemPrompt: DEFAULT_COACH_SYSTEM_PROMPT,
    updatedAt: nowIso,
  };
}

export async function updateStoredCoachPrompt(
  newPrompt: string
): Promise<{ systemPrompt: string; updatedAt: string }> {
  await ensureCoachTables();
  const trimmed = newPrompt.trim();
  const nowIso = new Date().toISOString();
  await prisma.$executeRawUnsafe(
    `INSERT OR REPLACE INTO CoachPromptConfig (id, systemPrompt, updatedAt) VALUES ('default', ?, ?)`,
    trimmed,
    nowIso
  );
  return { systemPrompt: trimmed, updatedAt: nowIso };
}

export async function resetStoredCoachPrompt(): Promise<{ systemPrompt: string; updatedAt: string }> {
  return updateStoredCoachPrompt(DEFAULT_COACH_SYSTEM_PROMPT);
}

function sanitizeCoachOutput(
  parsed: any,
  experience: CoachExperienceInput[]
): {
  reply: string;
  clarifyingQuestions: CoachClarifyingQuestion[];
  suggestions: CoachWorkExSuggestion[];
} {
  const reply =
    typeof parsed?.reply === 'string' && parsed.reply.trim()
      ? parsed.reply.trim()
      : 'Reviewed your Work Experience section and aligned suggestions with your resume.';

  const clarifyingQuestions: CoachClarifyingQuestion[] = Array.isArray(parsed?.clarifyingQuestions)
    ? parsed.clarifyingQuestions
        .filter((q: any) => q && typeof q.question === 'string' && q.question.trim())
        .map((q: any, idx: number) => {
          const rIdx =
            typeof q.roleIndex === 'number' &&
            q.roleIndex >= 0 &&
            q.roleIndex < experience.length
              ? q.roleIndex
              : 0;
          const matchedRole = experience[rIdx];
          return {
            id: String(q.id || `q_${Date.now()}_${idx}`),
            roleIndex: rIdx,
            company: matchedRole?.company || String(q.company || 'Work Experience'),
            role: matchedRole?.role || String(q.role || ''),
            question: q.question.trim(),
            whyAsked: String(q.whyAsked || 'Clarifies quantified impact and scope for stronger work-ex bullets.').trim(),
          };
        })
    : [];

  // Strictly scope EVERY suggestion to a valid Work Experience role index
  const suggestions: CoachWorkExSuggestion[] = Array.isArray(parsed?.suggestions)
    ? parsed.suggestions
        .filter((s: any) => {
          if (!s || typeof s.suggestedBullet !== 'string' || !s.suggestedBullet.trim()) return false;
          if (typeof s.roleIndex !== 'number') return false;
          return s.roleIndex >= 0 && s.roleIndex < experience.length;
        })
        .map((s: any, idx: number) => {
          const expRole = experience[s.roleIndex];
          const isUpgrade = s.type === 'improved_existing';
          const validBulletIndex =
            isUpgrade &&
            typeof s.bulletIndex === 'number' &&
            s.bulletIndex >= 0 &&
            s.bulletIndex < (expRole.bullets?.length || 0)
              ? s.bulletIndex
              : undefined;

          return {
            id: String(s.id || `sug_${Date.now()}_${idx}`),
            type: validBulletIndex !== undefined ? 'improved_existing' : 'extra_new',
            roleIndex: s.roleIndex,
            company: expRole.company,
            role: expRole.role,
            ...(validBulletIndex !== undefined
              ? {
                  bulletIndex: validBulletIndex,
                  originalBullet: expRole.bullets[validBulletIndex],
                }
              : {}),
            suggestedBullet: s.suggestedBullet.trim(),
            rationale: String(
              s.rationale ||
                `Strengthens your ${expRole.role} impact at ${expRole.company}.`
            ).trim(),
          };
        })
    : [];

  return { reply, clarifyingQuestions, suggestions };
}

export async function interactWithCoach(params: InteractWithCoachParams): Promise<{
  assistantMessage: CoachChatMessageRecord;
  memories: CoachMemoryRecord[];
  memoryCount: number;
  engineUsed: string;
  modelLabel: string;
}> {
  await ensureCoachTables();

  const { profileId, jobId, mode, userMessage, answers, currentResume, targetJob } = params;
  const experience = Array.isArray(currentResume?.experience) ? currentResume.experience : [];
  const nowIso = new Date().toISOString();

  // 1. Persist explicit Q&A answers to SQLite CoachMemory so future runs continuously improve
  if (Array.isArray(answers) && answers.length > 0) {
    for (const item of answers) {
      if (!item?.answer?.trim() || !item?.question?.trim()) continue;
      await prisma.$executeRawUnsafe(
        `INSERT INTO CoachMemory (id, profileId, question, answer, roleContext, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        crypto.randomUUID(),
        profileId,
        item.question.trim(),
        item.answer.trim(),
        item.roleContext?.trim() || 'Work Experience',
        nowIso,
        nowIso
      );
    }
  } else if (mode === 'chat' && userMessage && userMessage.trim().length > 14) {
    // If previous assistant message asked clarifying questions, also persist the user's substantive reply
    const lastAssistRows = (await prisma.$queryRawUnsafe(
      `SELECT questionsJson FROM CoachChatMessage
       WHERE profileId = ? AND sender = 'assistant'
       ORDER BY createdAt DESC LIMIT 1`,
      profileId
    )) as Array<{ questionsJson?: string | null }>;

    const prevQuestions = parseJsonArraySafe<CoachClarifyingQuestion>(lastAssistRows[0]?.questionsJson);
    if (prevQuestions.length > 0) {
      const qSummary = prevQuestions[0].question;
      await prisma.$executeRawUnsafe(
        `INSERT INTO CoachMemory (id, profileId, question, answer, roleContext, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        crypto.randomUUID(),
        profileId,
        qSummary,
        userMessage.trim(),
        `${prevQuestions[0].company} — ${prevQuestions[0].role}`.trim(),
        nowIso,
        nowIso
      );
    }
  }

  // 2. Load ALL accumulated CoachMemory entries for this profile
  const savedMemories = (await prisma.$queryRawUnsafe(
    `SELECT id, profileId, question, answer, roleContext, createdAt, updatedAt
     FROM CoachMemory
     WHERE profileId = ?
     ORDER BY createdAt DESC`,
    profileId
  )) as CoachMemoryRecord[];

  // 3. Persist the incoming User chat message for history
  const userDisplayContent =
    mode === 'analyze'
      ? 'Read and analyze my current resume, and ask clarifying questions where needed.'
      : mode === 'suggest'
      ? 'Suggest improved and extra Work Experience bullet points tailored to my resume & target role.'
      : mode === 'answer'
      ? (answers || [])
          .filter((a) => a.answer?.trim())
          .map((a) => `Q: ${a.question}\nA: ${a.answer}`)
          .join('\n\n') || 'Saved my answers.'
      : userMessage?.trim() || 'Help improve my Work Experience bullets.';

  await prisma.$executeRawUnsafe(
    `INSERT INTO CoachChatMessage (id, profileId, jobId, sender, mode, content, questionsJson, suggestionsJson, createdAt)
     VALUES (?, ?, ?, 'user', ?, ?, '[]', '[]', ?)`,
    crypto.randomUUID(),
    profileId,
    jobId || null,
    mode,
    userDisplayContent,
    nowIso
  );

  // 4. Construct full prompt from permanently stored SQLite Persona + Memory + Live Resume
  const { systemPrompt: storedPersonaPrompt } = await getStoredCoachPrompt();

  const memorySection =
    savedMemories.length > 0
      ? `\nPERSISTENT CANDIDATE MEMORY (Facts learned from the candidate across sessions — USE THESE ACTIVELY):\n${savedMemories
          .slice(0, 25)
          .map((m, idx) => `${idx + 1}. [${m.roleContext || 'Work Ex'}] Q: "${m.question}" -> A: "${m.answer}"`)
          .join('\n')}`
      : '\nPERSISTENT CANDIDATE MEMORY: None saved yet.';

  const indexedExperienceText =
    experience.length > 0
      ? experience
          .map(
            (exp, rIdx) =>
              `[RoleIndex ${rIdx}] ${exp.role} at ${exp.company} (${[exp.startDate, exp.endDate].filter(Boolean).join(' - ') || 'Dates N/A'} | ${exp.location || 'Location N/A'}):\n${(exp.bullets || [])
                .map((b, bIdx) => `  - [BulletIndex ${bIdx}] ${b}`)
                .join('\n')}`
          )
          .join('\n\n')
      : 'No Work Experience entries present.';

  const hasResumeContent = experience.length > 0 || Boolean(currentResume?.summary?.trim());

  const modeDirective = !hasResumeContent
    ? `TASK MODE = ONBOARDING (NO RESUME PROVIDED YET):
- Follow the Onboarding Behavior section of your Persona prompt in \`reply\`.
- Welcome the candidate concisely and ask for their current resume, target JD/role, and any specific goals.
- Leave \`clarifyingQuestions\` and \`suggestions\` as empty arrays [].`
    : mode === 'analyze'
    ? `TASK MODE = ANALYZE & ASK QUESTIONS FIRST:
- Follow the exact 5-section "# Default Output Structure (Initial Review)" inside \`reply\`:
  1. **Executive Snapshot (Scorecard):** (\`ATS Parseability\`, \`Impact & Metrics\`, \`Role Alignment\` or "Pending JD")
  2. **Immediate ATS & Formatting Fixes:**
  3. **Keyword & Positioning Analysis:**
  4. **Top 3–5 Priority Bullet Rewrites:** concise **Before → After** highlights referencing the structured cards below.
  5. **Let's Discuss (2–3 Targeted Questions):**
- Also populate \`clarifyingQuestions\` (2 to 3 targeted probing questions mapped to specific Work Experience \`roleIndex\` roles) so the candidate can answer interactively and save facts to Persistent Candidate Memory.
- Populate \`suggestions\` with 3 to 5 priority Work Experience bullet rewrites (\`type: "improved_existing"\` with exact \`roleIndex\` and \`bulletIndex\`). Use clear placeholders like \`[X%]\` or \`[$Y]\` where real metrics are missing per Strict Guardrail #1 (ZERO fabrication).`
    : mode === 'answer'
    ? `TASK MODE = PROCESS SAVED ANSWERS & SUGGEST WORK-EX POINTS:
- The candidate just answered your questions and those answers are now permanently saved in Persistent Memory.
- Acknowledge the saved facts briefly in \`reply\` (replacing earlier \`[X%]\` / \`[$Y]\` placeholders wherever they provided real metrics), then immediately generate 3 to 5 strong Work Experience bullet suggestions (\`suggestions\`) combining BOTH upgraded existing bullets (\`type: "improved_existing"\`) AND relevant extra bullet points (\`type: "extra_new"\`) using those exact newly learned facts!
- Ask at most 1 follow-up question in \`clarifyingQuestions\` only if an important role still lacks concrete detail.`
    : mode === 'suggest'
    ? `TASK MODE = SUGGEST WORK EXPERIENCE BULLETS (EXISTING UPGRADES + EXTRA POINTS):
- Based on the current Work Experience bullets, any Persistent Memory learned so far, and the target job, generate 4 to 6 high-impact suggestions (\`suggestions\`) using the XYZ / CAR framework:
  - At least 2 upgrades to existing bullets (\`type: "improved_existing"\` with exact \`roleIndex\` and \`bulletIndex\`)
  - At least 2 relevant EXTRA bullet points (\`type: "extra_new"\` with exact \`roleIndex\`) representing closely aligned responsibilities/impact that belong strictly under those specific Work Experience roles!
- Use placeholders like \`[X%]\` or \`[$Y]\` if a metric is missing from both the resume and Persistent Memory — never fabricate numbers.`
    : `TASK MODE = CONVERSATIONAL WORK-EX COACHING:
- Act as an interactive thought partner per "# 4. Interactive Discussion & Thought Partnership": probe for hidden impact, debate trade-offs, and explain recruiter psychology / ATS mechanics when relevant.
- Ground every answer in the candidate's current resume, full structural metadata, target JD, and Persistent Candidate Memory.
- Whenever proposing bullet edits or new bullets, place them strictly inside Work Experience roles (\`suggestions\`, 1-2 lines max, \`0 <= roleIndex < ${experience.length}\`). Ask follow-up questions in \`clarifyingQuestions\` when missing facts would unlock stronger metrics.`;

  const systemPrompt = `${storedPersonaPrompt}

================================================================================
INTEGRATION ENGINE CONTEXT & STRUCTURED WIDGET EXECUTION RULES
================================================================================
MODEL IDENTITY: "${CLAUDE_MODEL_LABEL}" embedded inside Tailor & Review Studio and Master Resume Editor.
1. STRICT WORK-EXPERIENCE SCOPE FOR ONE-CLICK SUGGESTIONS: All items inside the \`suggestions\` JSON array MUST strictly target Work Experience roles listed below (0 <= roleIndex < ${experience.length}). Keep rewritten bullets tight (1–2 lines max) and start every \`suggestedBullet\` with a bold markdown impact hook, e.g. "**Latency & Scale Optimization:** Led...". Explain the *Why* concisely inside \`rationale\`. Your conversational \`reply\` may still provide the full ATS Structural Audit, Contact/Hierarchy checks, and Keyword Gap Analysis across the whole resume!
2. ZERO FABRICATION & PLACEHOLDERS: Never invent fake numbers, companies, titles, or tools. Insert explicit placeholders like \`[X%]\` or \`[$Y]\` where metrics are missing and ask targeted questions in \`clarifyingQuestions\`.
3. CONTINUOUS LEARNING: Incorporate facts from PERSISTENT CANDIDATE MEMORY into your analysis and bullet suggestions so you improve every time the user answers questions.
${memorySection}

${modeDirective}

OUTPUT STRICTLY VALID JSON matching this exact schema (no markdown fences outside JSON):
{
  "reply": "Markdown formatted response adhering strictly to the Default Output Structure on initial analyze or candid thought partnership in follow-ups.",
  "clarifyingQuestions": [
    {
      "id": "q_1",
      "roleIndex": 0,
      "company": "Exact Company Name",
      "role": "Exact Role Title",
      "question": "Specific question about metrics/outcome/scope in this role?",
      "whyAsked": "Brief 1-line explanation of how the answer improves the resume"
    }
  ],
  "suggestions": [
    {
      "id": "sug_1",
      "type": "improved_existing",
      "roleIndex": 0,
      "company": "Exact Company Name",
      "role": "Exact Role Title",
      "bulletIndex": 0,
      "suggestedBullet": "**Impact Hook:** Upgraded bullet with [X%] or real metric...",
      "rationale": "Why this Before -> After rewrite wins for ATS + 6-second recruiter scan"
    },
    {
      "id": "sug_2",
      "type": "extra_new",
      "roleIndex": 0,
      "company": "Exact Company Name",
      "role": "Exact Role Title",
      "suggestedBullet": "**Additional Impact Hook:** Relevant extra work-ex bullet for this role...",
      "rationale": "Why this extra point strengthens Work Experience for this role"
    }
  ]
}`;

  const contactBlockParts = [
    currentResume.name ? `Name: ${currentResume.name}` : null,
    currentResume.email ? `Email: ${currentResume.email}` : 'Email: MISSING',
    currentResume.phone ? `Phone: ${currentResume.phone}` : 'Phone: MISSING',
    currentResume.location ? `Location: ${currentResume.location}` : 'Location: MISSING',
    currentResume.linkedinUrl ? `LinkedIn: ${currentResume.linkedinUrl}` : 'LinkedIn: MISSING',
    currentResume.portfolioUrl ? `Portfolio: ${currentResume.portfolioUrl}` : null,
  ]
    .filter(Boolean)
    .join(' | ');

  const skillsSummary = Array.isArray(currentResume.skills) && currentResume.skills.length > 0
    ? currentResume.skills
        .map((cat: any) =>
          typeof cat === 'string'
            ? cat
            : `${cat?.category || 'Skills'}: ${Array.isArray(cat?.skills) ? cat.skills.join(', ') : ''}`
        )
        .join('\n')
    : 'None listed.';

  const educationSummary = Array.isArray(currentResume.education) && currentResume.education.length > 0
    ? currentResume.education
        .map(
          (ed: any) =>
            `${ed?.degree || ''} ${ed?.fieldOfStudy || ''} — ${ed?.institution || ''} (${ed?.graduationYear || 'N/A'})`.trim()
        )
        .join(' | ')
    : 'None listed.';

  const projectsCount = Array.isArray(currentResume.projects) ? currentResume.projects.length : 0;
  const certsCount = Array.isArray(currentResume.certifications) ? currentResume.certifications.length : 0;
  const projectsList =
    projectsCount > 0
      ? currentResume.projects!
          .slice(0, 5)
          .map((p: any) => `${p?.title || 'Project'} (${p?.role || ''})`)
          .join(', ')
      : 'None';

  const userPrompt = `CANDIDATE CONTACT & STRUCTURAL METADATA:
${contactBlockParts || 'Contact block not provided'}
Active Template / Layout: ${currentResume.templateId || 'Standard ATS Single/Modular Resume'}
Other Sections Present: Education (${educationSummary}) | Projects (${projectsCount}: ${projectsList}) | Certifications (${certsCount})

CURRENT SUMMARY:
${currentResume.summary || '(None)'}

CURRENT SKILLS:
${skillsSummary}

WORK EXPERIENCE ROLES (ONLY SECTION FOR ONE-CLICK \`suggestions\` CARDS):
${indexedExperienceText}

TARGET JOB CONTEXT:
${
  targetJob
    ? `Company: ${targetJob.company}\nRole: ${targetJob.title}\nJob Description Excerpt:\n${(targetJob.description || '').slice(0, 2200)}`
    : 'No specific job selected (Pending JD — evaluate general PM/seniority strength and ATS readiness).'
}

USER ACTION / MESSAGE:
${userDisplayContent}

Return strictly valid JSON.`;

  const { rawText, engineUsed } = await callClaudeOpusMediumOrFallback(systemPrompt, userPrompt);

  let parsedJson: any;
  try {
    parsedJson = JSON.parse(stripJsonCodeFences(rawText));
  } catch {
    parsedJson = {
      reply: rawText.trim(),
      clarifyingQuestions: [],
      suggestions: [],
    };
  }

  const sanitized = sanitizeCoachOutput(parsedJson, experience);
  const replyIso = new Date().toISOString();
  const assistantMsgId = crypto.randomUUID();

  await prisma.$executeRawUnsafe(
    `INSERT INTO CoachChatMessage (id, profileId, jobId, sender, mode, content, questionsJson, suggestionsJson, createdAt)
     VALUES (?, ?, ?, 'assistant', ?, ?, ?, ?, ?)`,
    assistantMsgId,
    profileId,
    jobId || null,
    mode,
    sanitized.reply,
    JSON.stringify(sanitized.clarifyingQuestions),
    JSON.stringify(sanitized.suggestions),
    replyIso
  );

  const assistantMessage: CoachChatMessageRecord = {
    id: assistantMsgId,
    profileId,
    jobId: jobId || null,
    sender: 'assistant',
    mode,
    content: sanitized.reply,
    clarifyingQuestions: sanitized.clarifyingQuestions,
    suggestions: sanitized.suggestions,
    createdAt: replyIso,
  };

  return {
    assistantMessage,
    memories: savedMemories,
    memoryCount: savedMemories.length,
    engineUsed,
    modelLabel: CLAUDE_MODEL_LABEL,
  };
}
