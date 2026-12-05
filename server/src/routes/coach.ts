import { Router } from 'express';
import { z } from 'zod';
import {
  clearCoachMessages,
  deleteCoachMemory,
  getCoachState,
  getStoredCoachPrompt,
  interactWithCoach,
  resetStoredCoachPrompt,
  updateStoredCoachPrompt,
} from '../services/coachService.js';

const router = Router();

const InteractSchema = z.object({
  profileId: z.string().default('default'),
  jobId: z.string().optional().nullable(),
  mode: z.enum(['analyze', 'suggest', 'answer', 'chat']),
  userMessage: z.string().optional(),
  answers: z
    .array(
      z.object({
        question: z.string().min(1),
        answer: z.string().min(1),
        roleContext: z.string().optional(),
      })
    )
    .optional(),
  currentResume: z.object({
    name: z.string().nullable().optional(),
    email: z.string().nullable().optional(),
    phone: z.string().nullable().optional(),
    location: z.string().nullable().optional(),
    linkedinUrl: z.string().nullable().optional(),
    portfolioUrl: z.string().nullable().optional(),
    templateId: z.string().nullable().optional(),
    summary: z.string().nullable().optional(),
    experience: z
      .array(
        z.object({
          company: z.string(),
          role: z.string(),
          location: z.string().nullable().optional(),
          startDate: z.string().nullable().optional(),
          endDate: z.string().nullable().optional(),
          bullets: z.array(z.string()),
        })
      )
      .default([]),
    skills: z.array(z.any()).optional(),
    education: z.array(z.any()).optional(),
    projects: z.array(z.any()).optional(),
    certifications: z.array(z.any()).optional(),
  }),
  targetJob: z
    .object({
      title: z.string(),
      company: z.string(),
      description: z.string().optional(),
    })
    .optional()
    .nullable(),
});

// GET /api/coach/state?profileId=...
router.get('/state', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const profileId = (req.query.profileId as string) || 'default';
    const data = await getCoachState(profileId);
    res.json({ ok: true, ...data });
  } catch (err: any) {
    console.error('[API Coach] GET /state error:', err);
    res.status(500).json({ ok: false, error: err.message || 'Failed to load coach state' });
  }
});

// POST /api/coach/interact
router.post('/interact', async (req, res) => {
  try {
    const parse = InteractSchema.safeParse(req.body);
    if (!parse.success) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid coach request payload',
        details: parse.error.errors,
      });
    }

    const cleanResume = {
      name: parse.data.currentResume.name ?? undefined,
      email: parse.data.currentResume.email ?? undefined,
      phone: parse.data.currentResume.phone ?? undefined,
      location: parse.data.currentResume.location ?? undefined,
      linkedinUrl: parse.data.currentResume.linkedinUrl ?? undefined,
      portfolioUrl: parse.data.currentResume.portfolioUrl ?? undefined,
      templateId: parse.data.currentResume.templateId ?? undefined,
      summary: parse.data.currentResume.summary ?? undefined,
      experience: parse.data.currentResume.experience.map((exp) => ({
        company: exp.company,
        role: exp.role,
        location: exp.location ?? undefined,
        startDate: exp.startDate ?? undefined,
        endDate: exp.endDate ?? undefined,
        bullets: exp.bullets,
      })),
      skills: parse.data.currentResume.skills,
      education: parse.data.currentResume.education,
      projects: parse.data.currentResume.projects,
      certifications: parse.data.currentResume.certifications,
    };

    const result = await interactWithCoach({
      profileId: parse.data.profileId || 'default',
      jobId: parse.data.jobId || undefined,
      mode: parse.data.mode,
      userMessage: parse.data.userMessage,
      answers: parse.data.answers,
      currentResume: cleanResume,
      targetJob: parse.data.targetJob || null,
    });

    res.json({ ok: true, ...result });
  } catch (err: any) {
    console.error('[API Coach] POST /interact error:', err);
    res.status(500).json({ ok: false, error: err.message || 'Failed to run resume analyst coach' });
  }
});

// DELETE /api/coach/memory/:id
router.delete('/memory/:id', async (req, res) => {
  try {
    await deleteCoachMemory(req.params.id);
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err.message || 'Failed to delete memory entry' });
  }
});

// DELETE /api/coach/messages?profileId=...
router.delete('/messages', async (req, res) => {
  try {
    const profileId = (req.query.profileId as string) || 'default';
    await clearCoachMessages(profileId);
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err.message || 'Failed to clear chat history' });
  }
});

// GET /api/coach/prompt
router.get('/prompt', async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const data = await getStoredCoachPrompt();
    res.json({ ok: true, ...data });
  } catch (err: any) {
    console.error('[API Coach] GET /prompt error:', err);
    res.status(500).json({ ok: false, error: err.message || 'Failed to load stored prompt' });
  }
});

const PromptUpdateSchema = z.object({
  systemPrompt: z.string().min(20).optional(),
  resetToDefault: z.boolean().optional(),
});

// PUT /api/coach/prompt
router.put('/prompt', async (req, res) => {
  try {
    const parse = PromptUpdateSchema.safeParse(req.body);
    if (!parse.success) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid prompt update payload (minimum 20 characters required)',
        details: parse.error.errors,
      });
    }

    if (parse.data.resetToDefault) {
      const resetData = await resetStoredCoachPrompt();
      return res.json({ ok: true, ...resetData });
    }

    if (!parse.data.systemPrompt || !parse.data.systemPrompt.trim()) {
      return res.status(400).json({
        ok: false,
        error: 'systemPrompt is required unless resetToDefault is true',
      });
    }

    const updated = await updateStoredCoachPrompt(parse.data.systemPrompt);
    res.json({ ok: true, ...updated });
  } catch (err: any) {
    console.error('[API Coach] PUT /prompt error:', err);
    res.status(500).json({ ok: false, error: err.message || 'Failed to update stored prompt' });
  }
});

export default router;
