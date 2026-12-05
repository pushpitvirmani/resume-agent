import { Router } from 'express';
import { createRequire } from 'module';
import prisma from '../db.js';
import { generateResumeDocx, ExportResumeData } from '../services/docxExport.js';
import { generateResumePdf } from '../services/pdfExport.js';

const require = createRequire(import.meta.url);
const archiver = require('archiver');

const router = Router();

// Helper to sanitize filename
function sanitizeFilename(str: string): string {
  return str.replace(/[^a-zA-Z0-9_-]/g, '_');
}

// Convert DB MasterResume or TailoredResume into ExportResumeData
async function resolveExportData(
  body: { resumeData?: any; jobId?: string; profileId?: string; styling?: any }
): Promise<{ data: ExportResumeData; filenameBase: string; styling: any }> {
  let resolvedStyling = body.styling || body.resumeData?.styling || null;

  if (body.resumeData) {
    const r = body.resumeData;
    const name = r.name || 'Pushpit Virmani';
    return {
      data: {
        name,
        email: r.email || '',
        phone: r.phone || '',
        location: r.location || '',
        linkedinUrl: r.linkedinUrl || '',
        portfolioUrl: r.portfolioUrl || '',
        summary: r.summary || '',
        experience: r.experience || [],
        skills: r.skills || [],
        education: r.education || [],
        projects: r.projects || [],
        certifications: r.certifications || []
      },
      filenameBase: `${sanitizeFilename(name)}_Resume`,
      styling: resolvedStyling
    };
  }

  if (body.jobId) {
    const isGeneralJob = body.jobId === 'general';
    const job = isGeneralJob
      ? null
      : await prisma.job.findUnique({
          where: { id: body.jobId }
        });

    if (!isGeneralJob && !job) {
      throw new Error(`Job with ID ${body.jobId} not found`);
    }

    const jobCompanyLabel = job?.company || 'General';

    const tailoredResume = await prisma.tailoredResume.findFirst({
      where: { jobId: body.jobId }
    });

    const master = await prisma.masterResume.findFirst({
      where: { profileId: body.profileId || 'default' }
    });

    const candidateName = master?.name || 'Pushpit Virmani';

    if (tailoredResume) {
      const content = JSON.parse(tailoredResume.content);
      const removedSet = new Set<string>(
        Array.isArray(content.removedLineIds) ? content.removedLineIds : []
      );
      if (!resolvedStyling && content.styling) {
        resolvedStyling = content.styling;
      }
      if (!resolvedStyling && master?.styling) {
        try { resolvedStyling = JSON.parse(master.styling); } catch {}
      }

      const masterExps: any[] = master?.experience ? JSON.parse(master.experience) : [];
      const experience = (content.experience || []).map((exp: any, expIdx: number) => ({
        company: exp.company,
        role: exp.role,
        location: exp.location || '',
        startDate: exp.startDate || masterExps[expIdx]?.startDate || '',
        endDate: exp.endDate || masterExps[expIdx]?.endDate || '',
        bullets: (exp.bullets || [])
          .map((b: any, bIdx: number) => ({
            lineId: typeof b === 'object' && b?.id ? b.id : `exp_${expIdx}_b_${bIdx}`,
            text: typeof b === 'string' ? b : b.tailored || b.original,
          }))
          .filter((item: { lineId: string; text: string }) => !removedSet.has(item.lineId) && item.text)
          .map((item: { text: string }) => item.text),
      }));

      const projectsSource: any[] = Array.isArray(content.projects)
        ? content.projects
        : master?.projects
        ? JSON.parse(master.projects)
        : [];
      const projects = projectsSource.map((proj: any, projIdx: number) => ({
        id: proj.id || `proj_${projIdx}`,
        title: proj.title,
        role: proj.role || '',
        tools: Array.isArray(proj.tools) ? proj.tools : [],
        link: proj.link || '',
        bullets: (proj.bullets || [])
          .map((b: any, bIdx: number) => ({
            lineId: typeof b === 'object' && b?.id ? b.id : `proj_${projIdx}_b_${bIdx}`,
            text: typeof b === 'string' ? b : b.tailored || b.original,
          }))
          .filter((item: { lineId: string; text: string }) => !removedSet.has(item.lineId) && item.text)
          .map((item: { text: string }) => item.text),
      }));

      const skillsSource: any[] = content.skills || (master?.skills ? JSON.parse(master.skills) : []);
      const skills = skillsSource.filter(
        (_cat: any, sIdx: number) => !removedSet.has(`skill_${sIdx}`)
      );

      return {
        data: {
          name: candidateName,
          email: master?.email || '',
          phone: master?.phone || '',
          location: master?.location || '',
          linkedinUrl: master?.linkedinUrl || '',
          portfolioUrl: master?.portfolioUrl || '',
          summary: removedSet.has('summary') ? '' : (content.summary || master?.summary || ''),
          experience,
          skills,
          education: master?.education ? JSON.parse(master.education) : [],
          projects,
          certifications: master?.certifications ? JSON.parse(master.certifications) : []
        },
        filenameBase: `${sanitizeFilename(candidateName)}_${sanitizeFilename(jobCompanyLabel)}_Resume`,
        styling: resolvedStyling
      };
    } else if (master) {
      if (!resolvedStyling && master.styling) {
        try { resolvedStyling = JSON.parse(master.styling); } catch {}
      }

      return {
        data: {
          name: candidateName,
          email: master.email,
          phone: master.phone || '',
          location: master.location || '',
          linkedinUrl: master.linkedinUrl || '',
          portfolioUrl: master.portfolioUrl || '',
          summary: master.summary,
          experience: master.experience ? JSON.parse(master.experience) : [],
          skills: master.skills ? JSON.parse(master.skills) : [],
          education: master.education ? JSON.parse(master.education) : [],
          projects: master.projects ? JSON.parse(master.projects) : [],
          certifications: master.certifications ? JSON.parse(master.certifications) : []
        },
        filenameBase: `${sanitizeFilename(candidateName)}_${sanitizeFilename(jobCompanyLabel)}_Resume`,
        styling: resolvedStyling
      };
    }
  }

  // Fallback to default master resume or specified profileId
  const profileIdToUse = body.profileId || 'default';
  let defaultMaster = await prisma.masterResume.findFirst({
    where: { profileId: profileIdToUse }
  });

  if (!defaultMaster && profileIdToUse !== 'default') {
    defaultMaster = await prisma.masterResume.findFirst({
      where: { profileId: 'default' }
    });
  }

  if (!defaultMaster) {
    throw new Error('No master resume data available');
  }

  if (!resolvedStyling && defaultMaster.styling) {
    try { resolvedStyling = JSON.parse(defaultMaster.styling); } catch {}
  }

  const profileObj = profileIdToUse !== 'default'
    ? await prisma.profile.findUnique({ where: { id: profileIdToUse } })
    : null;
  const profileSuffix = profileObj?.name ? `_${sanitizeFilename(profileObj.name)}` : '';

  return {
    data: {
      name: defaultMaster.name,
      email: defaultMaster.email,
      phone: defaultMaster.phone || '',
      location: defaultMaster.location || '',
      linkedinUrl: defaultMaster.linkedinUrl || '',
      portfolioUrl: defaultMaster.portfolioUrl || '',
      summary: defaultMaster.summary,
      experience: defaultMaster.experience ? JSON.parse(defaultMaster.experience) : [],
      skills: defaultMaster.skills ? JSON.parse(defaultMaster.skills) : [],
      education: defaultMaster.education ? JSON.parse(defaultMaster.education) : [],
      projects: defaultMaster.projects ? JSON.parse(defaultMaster.projects) : [],
      certifications: defaultMaster.certifications ? JSON.parse(defaultMaster.certifications) : []
    },
    filenameBase: `${sanitizeFilename(defaultMaster.name)}${profileSuffix}_Resume`,
    styling: resolvedStyling
  };
}

// POST /api/export/docx - Export Single Resume as .docx
router.post('/docx', async (req, res) => {
  try {
    const { data, filenameBase, styling } = await resolveExportData(req.body);
    const buffer = await generateResumeDocx(data, styling);

    const filename = `${filenameBase}.docx`;
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);
    res.send(buffer);
  } catch (error: any) {
    console.error('Error generating DOCX export:', error);
    res.status(500).json({ error: error.message || 'Failed to generate DOCX export' });
  }
});

// POST /api/export/pdf - Export Single Resume as ATS-optimized 1-page .pdf
router.post('/pdf', async (req, res) => {
  try {
    const { data, filenameBase, styling } = await resolveExportData(req.body);
    const buffer = await generateResumePdf(data, styling);

    const filename = `${filenameBase}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);
    res.send(buffer);
  } catch (error: any) {
    console.error('Error generating PDF export:', error);
    res.status(500).json({ error: error.message || 'Failed to generate PDF export' });
  }
});

// POST /api/export/batch - Export Multiple Resumes into a single .zip
router.post('/batch', async (req, res) => {
  try {
    const { jobIds, format = 'docx' } = req.body;

    if (!Array.isArray(jobIds) || jobIds.length === 0) {
      return res.status(400).json({ error: 'jobIds array is required and must not be empty' });
    }

    const archive = archiver('zip', { zlib: { level: 9 } });

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Tailored_Resumes_Batch_${Date.now()}.zip"`
    );

    archive.pipe(res);

    archive.on('error', (err: any) => {
      console.error('Archiver error:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: err.message });
      }
    });

    for (let i = 0; i < jobIds.length; i++) {
      const jId = jobIds[i];
      try {
        const { data, filenameBase, styling } = await resolveExportData({ jobId: jId });
        if (format === 'pdf') {
          const pdfBuffer = await generateResumePdf(data, styling);
          const entryName = `${String(i + 1).padStart(2, '0')}_${filenameBase}.pdf`;
          archive.append(pdfBuffer, { name: entryName });
        } else {
          const docxBuffer = await generateResumeDocx(data, styling);
          const entryName = `${String(i + 1).padStart(2, '0')}_${filenameBase}.docx`;
          archive.append(docxBuffer, { name: entryName });
        }
      } catch (err) {
        console.warn(`Skipping job ${jId} in batch export due to error:`, err);
      }
    }

    await archive.finalize();
  } catch (error: any) {
    console.error('Error in batch export:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message || 'Failed to generate batch export' });
    }
  }
});

export default router;
