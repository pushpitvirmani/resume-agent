import { generateText } from './ai.js';
import { MasterResumeProfile } from '../types/resume.js';

function makeId(prefix: string, idx: number): string {
  return `${prefix}_${Date.now()}_${idx}`;
}

function stripCodeFences(raw: string): string {
  let cleaned = raw.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  }
  return cleaned.trim();
}

/**
 * Deterministic section-aware resume parser used as a reliable fallback
 * if the AI extraction call fails or is unavailable.
 */
export function parseResumeDeterministically(rawText: string): MasterResumeProfile {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\u00a0/g, ' ');
  const rawLines = normalized.split('\n').map((l) => l.trim());
  const nonEmptyLines = rawLines.filter(Boolean);

  // 1. Contact extraction from header block (first ~12 lines)
  const headerBlock = nonEmptyLines.slice(0, 12).join('\n');
  const emailMatch = normalized.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0] : 'candidate@example.com';

  const phoneMatch = normalized.match(
    /(?:\+\d{1,3}[\s.-]?)?\(?\d{3,5}\)?[\s.-]?\d{3,5}[\s.-]?\d{3,5}/
  );
  const phone = phoneMatch ? phoneMatch[0].trim() : '';

  const linkedinMatch = normalized.match(/(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+\/?/i);
  const linkedinUrl = linkedinMatch
    ? linkedinMatch[0].startsWith('http')
      ? linkedinMatch[0]
      : `https://${linkedinMatch[0]}`
    : '';

  const portfolioMatch = headerBlock.match(
    /(?:https?:\/\/)?(?:github\.com\/[a-zA-Z0-9_-]+|[a-zA-Z0-9-]+\.(?:dev|io|me|ai|app|com)\/[a-zA-Z0-9_/-]*)/i
  );
  const portfolioUrl =
    portfolioMatch && !portfolioMatch[0].toLowerCase().includes('linkedin.com') && !portfolioMatch[0].includes('@')
      ? portfolioMatch[0].startsWith('http')
        ? portfolioMatch[0]
        : `https://${portfolioMatch[0]}`
      : '';

  // Candidate name: first clean line that isn't an email/phone/url/section header
  let name = 'Imported Candidate';
  for (const line of nonEmptyLines.slice(0, 5)) {
    const cleanedLine = line.replace(/[|•·].*$/, '').trim();
    if (
      cleanedLine.length >= 2 &&
      cleanedLine.length <= 60 &&
      !cleanedLine.includes('@') &&
      !/https?:\/\//i.test(cleanedLine) &&
      !/^(curriculum vitae|resume|summary|experience|education|skills)$/i.test(cleanedLine)
    ) {
      name = cleanedLine;
      break;
    }
  }

  // Try to detect location from header lines (e.g. "Bangalore, India" | "San Francisco, CA")
  let location = '';
  const locMatch = headerBlock.match(
    /\b([A-Z][a-zA-Z.\s]{2,25},\s*(?:[A-Z]{2}|India|USA|United States|UK|United Kingdom|Canada|Singapore|Germany|France|Remote|[A-Z][a-zA-Z\s]{2,20}))\b/
  );
  if (locMatch) {
    location = locMatch[1].trim();
  }

  // 2. Split document into standard resume sections
  type SectionKey = 'header' | 'summary' | 'experience' | 'projects' | 'skills' | 'education' | 'certifications';
  const sections: Record<SectionKey, string[]> = {
    header: [],
    summary: [],
    experience: [],
    projects: [],
    skills: [],
    education: [],
    certifications: [],
  };

  const sectionHeaderPatterns: Array<{ key: SectionKey; regex: RegExp }> = [
    {
      key: 'summary',
      regex: /^(?:professional\s+summary|executive\s+summary|summary|profile|about\s+me|career\s+objective|objective)[:\s]*$/i,
    },
    {
      key: 'experience',
      regex: /^(?:work\s+experience|professional\s+experience|experience|employment\s+history|career\s+history|work\s+history|relevant\s+experience)[:\s]*$/i,
    },
    {
      key: 'projects',
      regex: /^(?:key\s+projects|academic\s+projects|personal\s+projects|projects|selected\s+projects)[:\s]*$/i,
    },
    {
      key: 'skills',
      regex: /^(?:technical\s+skills|core\s+competencies|skills\s*&\s*competencies|key\s+skills|skills|areas\s+of\s+expertise|competencies|tools\s*&\s*technologies)[:\s]*$/i,
    },
    {
      key: 'education',
      regex: /^(?:education|academic\s+background|qualifications|academics|educational\s+qualifications)[:\s]*$/i,
    },
    {
      key: 'certifications',
      regex: /^(?:certifications|licenses\s*&\s*certifications|certificates|awards\s*&\s*certifications|professional\s+certifications)[:\s]*$/i,
    },
  ];

  let currentSection: SectionKey = 'header';
  for (const line of nonEmptyLines) {
    const cleanHeading = line.replace(/^[#*\-–—•\s]+|[#*:\-–—\s]+$/g, '').trim();
    let matchedSection: SectionKey | null = null;
    if (cleanHeading.length <= 45) {
      for (const pat of sectionHeaderPatterns) {
        if (pat.regex.test(cleanHeading)) {
          matchedSection = pat.key;
          break;
        }
      }
    }
    if (matchedSection) {
      currentSection = matchedSection;
      continue;
    }
    sections[currentSection].push(line);
  }

  // 3. Summary
  let summary = sections.summary.join(' ').replace(/\s+/g, ' ').trim();
  if (!summary) {
    // Look for paragraph lines in header after contact lines
    const headerParagraphs = sections.header.filter(
      (l) => l.length > 70 && !l.includes('@') && !/linkedin\.com/i.test(l)
    );
    summary = headerParagraphs.join(' ').slice(0, 600).trim();
  }

  // 4. Experience
  const dateRangeRegex =
    /\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s*'?\d{2,4}|\d{1,2}\/\d{4}|(?:19|20)\d{2})\s*(?:[-–—]|to)\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s*'?\d{2,4}|\d{1,2}\/\d{4}|(?:19|20)\d{2}|Present|Current|Now|Till\s+Date)\b/i;

  const bulletPrefixRegex = /^[•●▪◦*\-–—►➢]\s*/;

  const experience: MasterResumeProfile['experience'] = [];
  let currentExp: MasterResumeProfile['experience'][number] | null = null;

  for (let i = 0; i < sections.experience.length; i++) {
    const line = sections.experience[i];
    const isBullet = bulletPrefixRegex.test(line);
    const dateMatch = line.match(dateRangeRegex);

    if (!isBullet && dateMatch) {
      if (currentExp && (currentExp.company || currentExp.role || currentExp.bullets.length > 0)) {
        experience.push(currentExp);
      }

      const startDate = dateMatch[1].trim();
      const endDate = dateMatch[2].trim();
      const withoutDate = line.replace(dateMatch[0], '').replace(/[|•·(),]+\s*$/, '').trim();

      let role = withoutDate;
      let company = '';

      if (withoutDate.includes('|')) {
        const parts = withoutDate.split('|').map((s) => s.trim()).filter(Boolean);
        role = parts[0] || 'Role';
        company = parts[1] || '';
      } else if (/\s+at\s+/i.test(withoutDate)) {
        const parts = withoutDate.split(/\s+at\s+/i);
        role = parts[0].trim();
        company = parts.slice(1).join(' at ').trim();
      } else if (withoutDate.includes(' - ') || withoutDate.includes(' – ') || withoutDate.includes(' — ')) {
        const parts = withoutDate.split(/\s+[-–—]\s+/).map((s) => s.trim()).filter(Boolean);
        company = parts[0] || '';
        role = parts[1] || parts[0] || '';
      } else if (!withoutDate && i > 0 && !bulletPrefixRegex.test(sections.experience[i - 1])) {
        company = sections.experience[i - 1];
        role = 'Professional';
      }

      currentExp = {
        id: makeId('exp', experience.length + 1),
        company: company || role || 'Organization',
        role: role || company || 'Specialist',
        location: location || '',
        startDate,
        endDate,
        isCurrent: /present|current|now|till/i.test(endDate),
        bullets: [],
      };
    } else if (isBullet) {
      const cleanedBullet = line.replace(bulletPrefixRegex, '').trim();
      if (!currentExp) {
        currentExp = {
          id: makeId('exp', experience.length + 1),
          company: 'Experience',
          role: 'Role',
          location: location || '',
          startDate: '',
          endDate: '',
          isCurrent: false,
          bullets: [],
        };
      }
      if (cleanedBullet) currentExp.bullets.push(cleanedBullet);
    } else if (currentExp) {
      // If currentExp has no bullets yet and line is short, it may be a role/company subtitle line
      if (currentExp.bullets.length === 0 && line.length <= 75) {
        if (currentExp.company === currentExp.role) {
          currentExp.role = line;
        }
      } else if (currentExp.bullets.length > 0 && line.length > 20) {
        // Continuation of previous wrapped bullet line in PDF
        currentExp.bullets[currentExp.bullets.length - 1] += ` ${line}`;
      } else if (line.length > 35) {
        currentExp.bullets.push(line);
      }
    }
  }
  if (currentExp && (currentExp.company || currentExp.role || currentExp.bullets.length > 0)) {
    experience.push(currentExp);
  }

  // 5. Skills
  const skills: MasterResumeProfile['skills'] = [];
  for (const line of sections.skills) {
    const cleaned = line.replace(bulletPrefixRegex, '').trim();
    if (!cleaned) continue;
    const colonIdx = cleaned.indexOf(':');
    if (colonIdx > 0 && colonIdx < 40) {
      const cat = cleaned.slice(0, colonIdx).trim();
      const items = cleaned
        .slice(colonIdx + 1)
        .split(/[,|•·;]/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (items.length > 0) {
        skills.push({ category: cat, skills: items });
      }
    } else {
      const items = cleaned
        .split(/[,|•·;]/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && s.length <= 50);
      if (items.length > 0) {
        if (skills.length === 0) {
          skills.push({ category: 'Core Competencies', skills: items });
        } else {
          skills[skills.length - 1].skills.push(...items);
        }
      }
    }
  }

  // 6. Education
  const education: MasterResumeProfile['education'] = [];
  const degreeRegex =
    /\b(B\.?\s*Tech|M\.?\s*Tech|B\.?\s*E\.?|M\.?\s*E\.?|B\.?\s*S\.?|M\.?\s*S\.?|B\.?\s*Sc|M\.?\s*Sc|B\.?\s*Com|M\.?\s*Com|B\.?\s*A\.?|M\.?\s*A\.?|MBA|PGDM|Ph\.?\s*D|Bachelor|Master|Diploma|CFA|CA|CPA)\b/i;

  for (const line of sections.education) {
    const cleaned = line.replace(bulletPrefixRegex, '').trim();
    if (!cleaned) continue;
    const yearMatch = cleaned.match(/\b(19|20)\d{2}(?:\s*[-–—]\s*(?:(19|20)?\d{2}|Present))?\b/i);
    const degMatch = cleaned.match(degreeRegex);

    if (degMatch || /university|institute|college|school|academy|iit|iim|nit|bits/i.test(cleaned)) {
      education.push({
        id: makeId('edu', education.length + 1),
        institution: cleaned.replace(yearMatch?.[0] || '', '').replace(/[|,-]+\s*$/, '').trim(),
        degree: degMatch ? degMatch[0] : 'Degree',
        fieldOfStudy: '',
        graduationYear: yearMatch ? yearMatch[0] : '',
      });
    } else if (education.length > 0) {
      const prev = education[education.length - 1];
      if (!prev.graduationYear && yearMatch) prev.graduationYear = yearMatch[0];
      if (!prev.fieldOfStudy && cleaned.length <= 80) prev.fieldOfStudy = cleaned;
    }
  }

  // 7. Projects
  const projects: NonNullable<MasterResumeProfile['projects']> = [];
  let currentProj: NonNullable<MasterResumeProfile['projects']>[number] | null = null;
  for (const line of sections.projects) {
    if (bulletPrefixRegex.test(line)) {
      const b = line.replace(bulletPrefixRegex, '').trim();
      if (!currentProj) {
        currentProj = { id: makeId('proj', 1), title: 'Project', role: '', tools: [], bullets: [] };
      }
      if (b) currentProj.bullets.push(b);
    } else {
      if (currentProj) projects.push(currentProj);
      currentProj = {
        id: makeId('proj', projects.length + 1),
        title: line.slice(0, 90),
        role: '',
        tools: [],
        bullets: [],
      };
    }
  }
  if (currentProj) projects.push(currentProj);

  // 8. Certifications
  const certifications: NonNullable<MasterResumeProfile['certifications']> = sections.certifications
    .map((line, idx) => {
      const cleaned = line.replace(bulletPrefixRegex, '').trim();
      if (!cleaned) return null;
      const yearMatch = cleaned.match(/\b(19|20)\d{2}\b/);
      const parts = cleaned.split(/\s*[-–—|]\s*/);
      return {
        id: makeId('cert', idx + 1),
        name: parts[0] || cleaned,
        issuer: parts[1] || '',
        year: yearMatch ? yearMatch[0] : '',
      };
    })
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  return {
    name,
    email,
    phone,
    location,
    linkedinUrl,
    portfolioUrl,
    summary,
    experience,
    projects,
    skills,
    education,
    certifications,
  };
}

/**
 * Primary Resume Document Parser:
 * Uses Gemini structured JSON extraction to faithfully parse every section of an uploaded PDF/DOCX/TXT resume,
 * with automatic deterministic fallback if AI credentials/network are unavailable.
 */
export async function parseUploadedResumeText(extractedText: string): Promise<MasterResumeProfile> {
  const deterministic = parseResumeDeterministically(extractedText);

  try {
    const systemInstruction = `You are a precision ATS Resume Parser. Extract 100% factual structured resume fields from the raw resume text provided by the user.
CRITICAL RULES:
1. Extract ONLY information belonging to this resume. NEVER invent companies, roles, metrics, or degrees.
2. Preserve all work experience bullet points and quantified achievements accurately.
3. Group skills cleanly into 2 to 6 logical categories (e.g. "Core Competencies", "Technical Skills", "Tools & Platforms", "Financial Modeling", etc.).
4. If the resume has an explicit summary/profile/objective, extract it verbatim. If it has no summary heading, write a concise 2-sentence factual summary strictly summarizing the candidate's actual roles, years of experience, and domain from the text.
5. Return STRICTLY valid JSON matching this schema:
{
  "name": "Full Name",
  "email": "email@domain.com",
  "phone": "phone string or empty",
  "location": "City, Country or empty",
  "linkedinUrl": "https://linkedin.com/in/... or empty",
  "portfolioUrl": "https://... or empty",
  "summary": "2-4 sentence professional summary",
  "experience": [
    {
      "id": "exp_1",
      "company": "Company Name",
      "role": "Job Title",
      "location": "Location or empty",
      "startDate": "Start Date (e.g. Jun 2022)",
      "endDate": "End Date (e.g. Present)",
      "isCurrent": true,
      "bullets": ["Full accomplishment bullet 1", "Full accomplishment bullet 2"]
    }
  ],
  "projects": [
    {
      "id": "proj_1",
      "title": "Project Name",
      "role": "Role or empty",
      "tools": ["Tool1", "Tool2"],
      "link": "",
      "bullets": ["Project achievement bullet"]
    }
  ],
  "skills": [
    {
      "category": "Category Name",
      "skills": ["Skill 1", "Skill 2"]
    }
  ],
  "education": [
    {
      "id": "edu_1",
      "institution": "University / School Name",
      "degree": "Degree (e.g. MBA, B.Tech, M.Sc)",
      "fieldOfStudy": "Major / Stream",
      "graduationYear": "Year or range",
      "honors": ""
    }
  ],
  "certifications": [
    {
      "id": "cert_1",
      "name": "Certification Name",
      "issuer": "Issuing Organization",
      "year": "Year or empty"
    }
  ]
}`;

    const prompt = `RAW UPLOADED RESUME TEXT:\n"""\n${extractedText.slice(0, 24000)}\n"""\n\nExtract all resume sections into the exact JSON schema.`;

    const rawJson = await generateText(prompt, systemInstruction, 'gemini', {
      jsonMode: true,
      model: 'gemini-3.5-flash-lite',
    });

    const parsed = JSON.parse(stripCodeFences(rawJson));

    const validEmail =
      typeof parsed.email === 'string' && parsed.email.includes('@')
        ? parsed.email.trim()
        : deterministic.email;

    return {
      name: (typeof parsed.name === 'string' && parsed.name.trim()) || deterministic.name,
      email: validEmail,
      phone: typeof parsed.phone === 'string' ? parsed.phone.trim() : deterministic.phone,
      location: typeof parsed.location === 'string' ? parsed.location.trim() : deterministic.location,
      linkedinUrl: typeof parsed.linkedinUrl === 'string' ? parsed.linkedinUrl.trim() : deterministic.linkedinUrl,
      portfolioUrl: typeof parsed.portfolioUrl === 'string' ? parsed.portfolioUrl.trim() : deterministic.portfolioUrl,
      summary: (typeof parsed.summary === 'string' && parsed.summary.trim()) || deterministic.summary,
      experience: Array.isArray(parsed.experience)
        ? parsed.experience.map((exp: any, idx: number) => ({
            id: exp?.id || makeId('exp', idx + 1),
            company: String(exp?.company || 'Organization'),
            role: String(exp?.role || 'Role'),
            location: String(exp?.location || ''),
            startDate: String(exp?.startDate || ''),
            endDate: String(exp?.endDate || ''),
            isCurrent: Boolean(exp?.isCurrent ?? /present|current/i.test(String(exp?.endDate || ''))),
            bullets: Array.isArray(exp?.bullets)
              ? exp.bullets.map((b: any) => String(b || '').trim()).filter(Boolean)
              : [],
          }))
        : deterministic.experience,
      projects: Array.isArray(parsed.projects)
        ? parsed.projects.map((p: any, idx: number) => ({
            id: p?.id || makeId('proj', idx + 1),
            title: String(p?.title || 'Project'),
            role: String(p?.role || ''),
            tools: Array.isArray(p?.tools) ? p.tools.map((t: any) => String(t)).filter(Boolean) : [],
            link: String(p?.link || ''),
            bullets: Array.isArray(p?.bullets)
              ? p.bullets.map((b: any) => String(b || '').trim()).filter(Boolean)
              : [],
          }))
        : deterministic.projects,
      skills: Array.isArray(parsed.skills)
        ? parsed.skills
            .map((s: any) => ({
              category: String(s?.category || 'Skills'),
              skills: Array.isArray(s?.skills)
                ? s.skills.map((k: any) => String(k || '').trim()).filter(Boolean)
                : [],
            }))
            .filter((s: any) => s.skills.length > 0)
        : deterministic.skills,
      education: Array.isArray(parsed.education)
        ? parsed.education.map((e: any, idx: number) => ({
            id: e?.id || makeId('edu', idx + 1),
            institution: String(e?.institution || ''),
            degree: String(e?.degree || ''),
            fieldOfStudy: String(e?.fieldOfStudy || ''),
            graduationYear: String(e?.graduationYear || ''),
            honors: e?.honors ? String(e.honors) : '',
          }))
        : deterministic.education,
      certifications: Array.isArray(parsed.certifications)
        ? parsed.certifications.map((c: any, idx: number) => ({
            id: c?.id || makeId('cert', idx + 1),
            name: String(c?.name || ''),
            issuer: String(c?.issuer || ''),
            year: c?.year ? String(c.year) : '',
          }))
        : deterministic.certifications,
    };
  } catch (err: any) {
    console.warn(`[ResumeParser] AI structured parse failed (${err.message}); using deterministic section parser.`);
    return deterministic;
  }
}
