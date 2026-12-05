import { prisma } from '../db.js';
import { generateText } from './ai.js';
import { ResumeProfile } from '../types/resume.js';
import { TAILOR_WITH_AI_SYSTEM_PROMPT } from '../prompts/tailorSystemPrompt.js';

export type TailorSuggestionAction = 'rewrite' | 'keep' | 'remove';

export type TailorSuggestionTag =
  | 'ATS Keyword'
  | 'Quantify Impact'
  | 'Action Verb'
  | 'Conciseness'
  | 'Relevance';

const VALID_SUGGESTION_TAGS: ReadonlySet<TailorSuggestionTag> = new Set([
  'ATS Keyword',
  'Quantify Impact',
  'Action Verb',
  'Conciseness',
  'Relevance',
]);

export interface TailorInputResumeLine {
  id: string;
  section: string;
  text: string;
}

export interface TailorLineSuggestion {
  id: string;
  action: TailorSuggestionAction;
  original_text: string;
  suggested_text: string | null;
  reason: string;
  tags: TailorSuggestionTag[];
  needs_user_input: boolean;
}

export interface TailorLineReviewOutput {
  overall_match_score: number;
  missing_critical_keywords: string[];
  suggestions: TailorLineSuggestion[];
}

export interface TailoredBulletDiff {
  id?: string;
  original: string;
  tailored: string;
  changes?: string;
  alternatives?: string[];
  action?: TailorSuggestionAction;
  suggested_text?: string | null;
  reason?: string;
  tags?: TailorSuggestionTag[];
  needs_user_input?: boolean;
}

export interface TailoredExperienceItem {
  id: string;
  company: string;
  role: string;
  location: string;
  startDate?: string;
  endDate?: string;
  isCurrent?: boolean;
  bullets: TailoredBulletDiff[];
}

export interface TailoredProjectItem {
  id: string;
  title: string;
  role: string;
  tools: string[];
  link?: string;
  bullets: TailoredBulletDiff[];
}

export interface TailoredContent {
  summary: string;
  experience: TailoredExperienceItem[];
  projects?: TailoredProjectItem[];
  skills: Array<{ category: string; skills: string[] }>;
  atsAnalysis: {
    score: number;
    matchedKeywords: string[];
    missingKeywords: string[];
    summaryFeedback: string;
  };
  lineReview?: TailorLineReviewOutput;
  summarySuggestion?: TailorLineSuggestion;
  skillSuggestions?: Array<TailorLineSuggestion & { category: string }>;
  removedLineIds?: string[];
}

export interface SuggestedGuideline {
  rule: string;
  category: 'metrics' | 'style' | 'summary' | 'formatting' | 'general';
  reasoning: string;
}

function parseJSONSafely(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (match) {
      return JSON.parse(match[1]);
    }
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1) {
      return JSON.parse(text.substring(firstBrace, lastBrace + 1));
    }
    throw new Error(`Failed to parse AI response as JSON: ${text.substring(0, 150)}...`);
  }
}

export function buildResumeLines(parsedMaster: ResumeProfile): TailorInputResumeLine[] {
  const lines: TailorInputResumeLine[] = [];

  if (parsedMaster.summary && parsedMaster.summary.trim()) {
    lines.push({
      id: 'summary',
      section: 'Summary',
      text: parsedMaster.summary.trim(),
    });
  }

  (parsedMaster.experience || []).forEach((exp, expIdx) => {
    const isCurrent = Boolean(exp.isCurrent || /present|current/i.test(exp.endDate || ''));
    const dates = [exp.startDate, exp.endDate].filter(Boolean).join(' - ');
    const roleStatus = isCurrent ? 'Current Role' : 'Past Role';
    const sectionLabel = `Experience — ${exp.role} at ${exp.company} (${roleStatus}${dates ? `: ${dates}` : ''})`;

    (exp.bullets || []).forEach((b, bIdx) => {
      const text = String(b || '').trim();
      if (!text) return;
      lines.push({
        id: `exp_${expIdx}_b_${bIdx}`,
        section: sectionLabel,
        text,
      });
    });
  });

  (parsedMaster.projects || []).forEach((proj, projIdx) => {
    const toolsSuffix =
      Array.isArray(proj.tools) && proj.tools.length > 0 ? ` [${proj.tools.join(', ')}]` : '';
    const roleSuffix = proj.role ? ` (${proj.role})` : '';
    const sectionLabel = `Projects — ${proj.title}${roleSuffix}${toolsSuffix}`;

    (proj.bullets || []).forEach((b, bIdx) => {
      const text = String(b || '').trim();
      if (!text) return;
      lines.push({
        id: `proj_${projIdx}_b_${bIdx}`,
        section: sectionLabel,
        text,
      });
    });
  });

  (parsedMaster.skills || []).forEach((cat, sIdx) => {
    const text = Array.isArray(cat.skills) ? cat.skills.filter(Boolean).join(', ') : '';
    if (!text.trim()) return;
    lines.push({
      id: `skill_${sIdx}`,
      section: `Skills — ${cat.category || 'Skills'}`,
      text: text.trim(),
    });
  });

  return lines;
}

export function normalizeTailorLineReview(
  rawParsed: any,
  inputLines: TailorInputResumeLine[]
): TailorLineReviewOutput {
  const rawScore = Number(rawParsed?.overall_match_score);
  const overall_match_score = Number.isFinite(rawScore)
    ? Math.max(0, Math.min(100, Math.round(rawScore)))
    : 75;

  const missing_critical_keywords: string[] = Array.isArray(rawParsed?.missing_critical_keywords)
    ? rawParsed.missing_critical_keywords
        .map((k: any) => String(k || '').trim())
        .filter(Boolean)
        .slice(0, 5)
    : [];

  const rawSuggestions = Array.isArray(rawParsed?.suggestions) ? rawParsed.suggestions : [];
  const rawMap = new Map<string, any>();
  for (const item of rawSuggestions) {
    if (item && typeof item.id === 'string' && !rawMap.has(item.id)) {
      rawMap.set(item.id, item);
    }
  }

  const suggestions: TailorLineSuggestion[] = inputLines.map((line) => {
    const raw = rawMap.get(line.id);
    const rawAction = String(raw?.action || 'keep').toLowerCase().trim();
    let action: TailorSuggestionAction =
      rawAction === 'rewrite' || rawAction === 'remove' ? rawAction : 'keep';

    let suggested_text: string | null =
      action === 'rewrite' && typeof raw?.suggested_text === 'string' && raw.suggested_text.trim()
        ? raw.suggested_text.trim()
        : null;

    if (action === 'rewrite' && (!suggested_text || suggested_text === line.text)) {
      action = 'keep';
      suggested_text = null;
    }

    if (action !== 'rewrite') {
      suggested_text = null;
    }

    const tags: TailorSuggestionTag[] = Array.isArray(raw?.tags)
      ? raw.tags.filter((t: any): t is TailorSuggestionTag => VALID_SUGGESTION_TAGS.has(t))
      : [];

    const reason =
      typeof raw?.reason === 'string' && raw.reason.trim()
        ? raw.reason.trim()
        : action === 'keep'
        ? 'Already concise, well-framed, and aligned with target expectations.'
        : action === 'remove'
        ? 'Low-signal line that dilutes focus on high-priority role requirements.'
        : 'Improves action-context-impact framing and natural ATS alignment.';

    const needs_user_input =
      action === 'rewrite' && suggested_text !== null
        ? Boolean(raw?.needs_user_input || /\[[^\]]+\]/.test(suggested_text))
        : false;

    return {
      id: line.id,
      action,
      original_text: line.text,
      suggested_text,
      reason,
      tags,
      needs_user_input,
    };
  });

  return {
    overall_match_score,
    missing_critical_keywords,
    suggestions,
  };
}

function extractMatchedKeywords(
  resumeLines: TailorInputResumeLine[],
  jobDescription: string | null
): string[] {
  if (!jobDescription) return [];
  const fullResumeText = resumeLines.map((l) => l.text).join(' ').toLowerCase();
  const jdTokens = Array.from(
    new Set(
      (jobDescription.match(/[A-Za-z][A-Za-z0-9.+#/-]{2,}/g) || []).filter(
        (t) =>
          ![
            'the',
            'and',
            'with',
            'for',
            'you',
            'will',
            'our',
            'are',
            'that',
            'this',
            'from',
            'have',
            'your',
            'work',
            'team',
            'role',
            'years',
            'experience',
          ].includes(t.toLowerCase())
      )
    )
  );

  const matched: string[] = [];
  for (const token of jdTokens) {
    if (fullResumeText.includes(token.toLowerCase())) {
      matched.push(token);
      if (matched.length >= 12) break;
    }
  }
  return matched;
}

/**
 * Generate line-by-line AI tailoring suggestions against a target JD (or general clarity/ATS).
 */
export async function generateTailoredResume(options: {
  jobId?: string | null;
  masterResumeId?: string;
  model?: string;
  jobDescription?: string;
}): Promise<any> {
  const { jobId, masterResumeId, model, jobDescription } = options;

  const isGeneralMode = !jobId || jobId === 'general';
  const effectiveJobId = isGeneralMode ? 'general' : jobId;

  const job = isGeneralMode ? null : await prisma.job.findUnique({ where: { id: jobId } });
  if (!isGeneralMode && !job) {
    throw new Error(`Job not found with ID: ${jobId}`);
  }

  let masterResume = masterResumeId
    ? (await prisma.masterResume.findUnique({ where: { id: masterResumeId } })) ||
      (await prisma.masterResume.findFirst({ where: { profileId: masterResumeId } }))
    : await prisma.masterResume.findFirst({ where: { profileId: 'default' } });

  if (!masterResume) {
    masterResume = await prisma.masterResume.findFirst({ orderBy: { createdAt: 'asc' } });
  }

  if (!masterResume) {
    throw new Error('No master resume found. Please initialize master resume profile.');
  }

  const activeGuidelines = await prisma.resumeGuideline.findMany({
    where: {
      active: true,
      profileId: { in: [masterResume.profileId, 'default'] },
    },
  });

  const parsedMaster: ResumeProfile = {
    id: masterResume.id,
    name: masterResume.name,
    email: masterResume.email,
    phone: masterResume.phone || '',
    location: masterResume.location || '',
    linkedinUrl: masterResume.linkedinUrl || '',
    portfolioUrl: masterResume.portfolioUrl || '',
    summary: masterResume.summary,
    experience: JSON.parse(masterResume.experience || '[]'),
    projects: JSON.parse(masterResume.projects || '[]'),
    skills: JSON.parse(masterResume.skills || '[]'),
    education: JSON.parse(masterResume.education || '[]'),
    certifications: JSON.parse(masterResume.certifications || '[]'),
  };

  const resumeLines = buildResumeLines(parsedMaster);
  const resolvedJobDescription = job
    ? `Title: ${job.title}\nCompany: ${job.company}\nLocation: ${job.location}\n\n${job.description}`
    : jobDescription?.trim() || null;

  const guidelinesAppendix =
    activeGuidelines.length > 0
      ? `\n\n### CANDIDATE SAVED PREFERENCES (Respect where compatible with the Core Rules & Output Format above)\n${activeGuidelines
          .map((g, i) => `${i + 1}. [${g.category.toUpperCase()}] ${g.rule}`)
          .join('\n')}`
      : '';

  const systemInstruction = `${TAILOR_WITH_AI_SYSTEM_PROMPT}${guidelinesAppendix}`;

  const userPrompt = `${JSON.stringify(
    {
      resume_lines: resumeLines,
      job_description: resolvedJobDescription,
    },
    null,
    2
  )}

Return ONLY a valid JSON object matching the exact OUTPUT FORMAT schema for every id in resume_lines.`;

  const aiResponseText = await generateText(userPrompt, systemInstruction, undefined, {
    jsonMode: true,
    model,
  });
  const rawParsed = parseJSONSafely(aiResponseText);
  const lineReview = normalizeTailorLineReview(rawParsed, resumeLines);

  const suggestionById = new Map<string, TailorLineSuggestion>(
    lineReview.suggestions.map((s) => [s.id, s])
  );

  const defaultKeep = (id: string, text: string): TailorLineSuggestion => ({
    id,
    action: 'keep',
    original_text: text,
    suggested_text: null,
    reason: 'Already aligned with target expectations.',
    tags: [],
    needs_user_input: false,
  });

  const summarySuggestion =
    suggestionById.get('summary') || defaultKeep('summary', parsedMaster.summary || '');

  const experience: TailoredExperienceItem[] = (parsedMaster.experience || []).map(
    (exp, expIdx) => ({
      id: exp.id,
      company: exp.company,
      role: exp.role,
      location: exp.location || '',
      startDate: exp.startDate || '',
      endDate: exp.endDate || '',
      isCurrent: Boolean(exp.isCurrent || /present|current/i.test(exp.endDate || '')),
      bullets: (exp.bullets || []).map((origBullet, bIdx) => {
        const lineId = `exp_${expIdx}_b_${bIdx}`;
        const origText = String(origBullet || '').trim();
        const sug = suggestionById.get(lineId) || defaultKeep(lineId, origText);
        return {
          id: lineId,
          original: origText,
          tailored:
            sug.action === 'rewrite' && sug.suggested_text ? sug.suggested_text : origText,
          changes: sug.reason,
          action: sug.action,
          suggested_text: sug.suggested_text,
          reason: sug.reason,
          tags: sug.tags,
          needs_user_input: sug.needs_user_input,
        };
      }),
    })
  );

  const projects: TailoredProjectItem[] = (parsedMaster.projects || []).map(
    (proj, projIdx) => ({
      id: proj.id,
      title: proj.title,
      role: proj.role || '',
      tools: Array.isArray(proj.tools) ? proj.tools : [],
      link: proj.link || '',
      bullets: (proj.bullets || []).map((origBullet, bIdx) => {
        const lineId = `proj_${projIdx}_b_${bIdx}`;
        const origText = String(origBullet || '').trim();
        const sug = suggestionById.get(lineId) || defaultKeep(lineId, origText);
        return {
          id: lineId,
          original: origText,
          tailored:
            sug.action === 'rewrite' && sug.suggested_text ? sug.suggested_text : origText,
          changes: sug.reason,
          action: sug.action,
          suggested_text: sug.suggested_text,
          reason: sug.reason,
          tags: sug.tags,
          needs_user_input: sug.needs_user_input,
        };
      }),
    })
  );

  const skillSuggestions: Array<TailorLineSuggestion & { category: string }> = [];
  const skills = (parsedMaster.skills || []).map((cat, sIdx) => {
    const lineId = `skill_${sIdx}`;
    const origText = Array.isArray(cat.skills) ? cat.skills.join(', ') : '';
    const sug = suggestionById.get(lineId) || defaultKeep(lineId, origText);
    skillSuggestions.push({ ...sug, category: cat.category });

    if (sug.action === 'rewrite' && sug.suggested_text) {
      const parsedSkills = sug.suggested_text
        .split(/[,•|;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (parsedSkills.length > 0) {
        return { category: cat.category, skills: parsedSkills };
      }
    }
    return {
      category: cat.category,
      skills: Array.isArray(cat.skills) ? cat.skills : [],
    };
  });

  const rewriteCount = lineReview.suggestions.filter((s) => s.action === 'rewrite').length;
  const keepCount = lineReview.suggestions.filter((s) => s.action === 'keep').length;
  const removeCount = lineReview.suggestions.filter((s) => s.action === 'remove').length;

  const tailoredContent: TailoredContent = {
    summary:
      summarySuggestion.action === 'rewrite' && summarySuggestion.suggested_text
        ? summarySuggestion.suggested_text
        : parsedMaster.summary,
    experience,
    projects,
    skills,
    atsAnalysis: {
      score: lineReview.overall_match_score,
      matchedKeywords: extractMatchedKeywords(resumeLines, resolvedJobDescription),
      missingKeywords: lineReview.missing_critical_keywords,
      summaryFeedback: `${rewriteCount} targeted rewrite${rewriteCount === 1 ? '' : 's'}, ${keepCount} kept as-is, ${removeCount} removal candidate${removeCount === 1 ? '' : 's'}. ${summarySuggestion.reason}`.trim(),
    },
    lineReview,
    summarySuggestion,
    skillSuggestions,
    removedLineIds: [],
  };

  const atsScore = lineReview.overall_match_score;

  const existing = await prisma.tailoredResume.findFirst({
    where: { jobId: effectiveJobId, masterResumeId: masterResume.id },
  });

  let savedRecord;
  if (existing) {
    savedRecord = await prisma.tailoredResume.update({
      where: { id: existing.id },
      data: {
        content: JSON.stringify(tailoredContent),
        atsScore,
        updatedAt: new Date(),
      },
    });
  } else {
    savedRecord = await prisma.tailoredResume.create({
      data: {
        jobId: effectiveJobId,
        masterResumeId: masterResume.id,
        content: JSON.stringify(tailoredContent),
        atsScore,
        feedbackHistory: JSON.stringify([]),
      },
    });
  }

  if (job) {
    await prisma.job.update({
      where: { id: job.id },
      data: {
        matchScore: atsScore,
        status: 'tailoring',
      },
    });
  }

  return {
    id: savedRecord.id,
    jobId: savedRecord.jobId,
    masterResumeId: savedRecord.masterResumeId,
    atsScore,
    content: tailoredContent,
    lineReview,
    createdAt: savedRecord.createdAt,
    updatedAt: savedRecord.updatedAt,
  };
}

/**
 * Interactively refine a tailored resume with feedback and suggest candidate guidelines
 */
export async function refineTailoredResume(options: {
  tailoredResumeId: string;
  feedback: string;
  section?: string;
  bulletIndex?: number;
  model?: string;
}): Promise<{
  tailoredResume: any;
  suggestedGuideline?: SuggestedGuideline | null;
}> {
  const { tailoredResumeId, feedback, section, bulletIndex, model } = options;

  const tailoredRecord = await prisma.tailoredResume.findUnique({
    where: { id: tailoredResumeId },
  });
  if (!tailoredRecord) throw new Error(`Tailored resume not found with ID: ${tailoredResumeId}`);

  const job =
    tailoredRecord.jobId && tailoredRecord.jobId !== 'general'
      ? await prisma.job.findUnique({ where: { id: tailoredRecord.jobId } })
      : null;
  const currentContent: TailoredContent = JSON.parse(tailoredRecord.content);

  const systemInstruction = `You are an expert technical recruiter, resume writer, and ATS (Applicant Tracking System) optimization specialist.
The user wants to refine an already-tailored resume based on specific feedback.

STRICT RULES FOR REFINEMENT:
1. Apply user feedback faithfully while preserving ZERO FABRICATION: never invent companies, tools, skills, or numbers; use bracketed placeholders like [X%] or [N] if quantification is missing.
2. Follow the Action-Context-Impact formula: lead with strong varied past-tense verbs (present tense only for current roles), keep bullets 12–25 words, avoid first-person pronouns ("I", "my", "we") and hollow buzzwords ("hardworking", "synergy", "results-driven", "passionate").
3. Evaluate if the user's feedback represents a generalizable rule/preference that should apply to future resumes (e.g. "Always quantify ARR impact", "Never use the word 'synergy'").
   - If YES, output a 'suggestedGuideline' object with: rule, category ('metrics' | 'style' | 'summary' | 'formatting' | 'general'), and reasoning.
   - If NO (e.g. purely job-specific tweak or typo correction), set 'suggestedGuideline' to null.

Output strictly JSON adhering to this schema:
{
  "updatedContent": {
    "summary": "...",
    "experience": [...],
    "projects": [...],
    "skills": [...],
    "atsAnalysis": {...}
  },
  "suggestedGuideline": {
    "rule": "Clear actionable rule statement",
    "category": "style",
    "reasoning": "Why this rule was derived from user feedback"
  } | null
}`;

  const prompt = `TARGET JOB:
${job ? `${job.title} at ${job.company}` : 'General Clarity, Impact & ATS Optimization'}

CURRENT TAILORED RESUME CONTENT:
${JSON.stringify(currentContent, null, 2)}

USER FEEDBACK:
"${feedback}"
${section ? `Target Section: ${section}` : ''}
${bulletIndex !== undefined ? `Target Bullet Index: ${bulletIndex}` : ''}

Update the resume and evaluate if a general rule should be suggested. Output strictly JSON.`;

  const responseText = await generateText(prompt, systemInstruction, undefined, {
    jsonMode: true,
    model,
  });
  const parsedResponse = parseJSONSafely(responseText);

  const updatedContent = parsedResponse.updatedContent
    ? { ...currentContent, ...parsedResponse.updatedContent }
    : currentContent;
  const suggestedGuideline: SuggestedGuideline | null = parsedResponse.suggestedGuideline || null;

  const history = JSON.parse(tailoredRecord.feedbackHistory || '[]');
  history.push({
    feedback,
    timestamp: new Date().toISOString(),
    section,
    bulletIndex,
    suggestedGuideline,
  });

  const updatedRecord = await prisma.tailoredResume.update({
    where: { id: tailoredResumeId },
    data: {
      content: JSON.stringify(updatedContent),
      atsScore: updatedContent.atsAnalysis?.score || tailoredRecord.atsScore,
      feedbackHistory: JSON.stringify(history),
      updatedAt: new Date(),
    },
  });

  return {
    tailoredResume: {
      id: updatedRecord.id,
      jobId: updatedRecord.jobId,
      masterResumeId: updatedRecord.masterResumeId,
      atsScore: updatedRecord.atsScore,
      content: updatedContent,
      feedbackHistory: history,
      updatedAt: updatedRecord.updatedAt,
    },
    suggestedGuideline,
  };
}

/**
 * Fetch tailored resume by ID
 */
export async function getTailoredResumeById(id: string): Promise<any> {
  const record = await prisma.tailoredResume.findUnique({ where: { id } });
  if (!record) return null;
  return {
    ...record,
    content: JSON.parse(record.content),
    feedbackHistory: JSON.parse(record.feedbackHistory || '[]'),
  };
}

/**
 * Fetch tailored resume by Job ID
 */
export async function getTailoredResumeByJobId(jobId: string): Promise<any> {
  const record = await prisma.tailoredResume.findFirst({
    where: { jobId },
    orderBy: { updatedAt: 'desc' },
  });
  if (!record) return null;
  return {
    ...record,
    content: JSON.parse(record.content),
    feedbackHistory: JSON.parse(record.feedbackHistory || '[]'),
  };
}

/**
 * Save direct in-place edits to tailored resume
 */
export async function updateTailoredResumeContent(
  id: string,
  content: TailoredContent,
  atsScore?: number
): Promise<any> {
  const score = atsScore !== undefined ? atsScore : content.atsAnalysis?.score;
  const record = await prisma.tailoredResume.update({
    where: { id },
    data: {
      content: JSON.stringify(content),
      atsScore: score,
      updatedAt: new Date(),
    },
  });
  return {
    ...record,
    content,
    feedbackHistory: JSON.parse(record.feedbackHistory || '[]'),
  };
}
