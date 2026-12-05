import {
  Paragraph,
  TextRun,
  AlignmentType,
  BorderStyle,
  TabStopType,
  Document,
  Packer,
  convertInchesToTwip,
} from 'docx';
import { ExportResumeData } from './docxExport.js';

type EnhancvSectionKey =
  | 'summary'
  | 'experience'
  | 'projects'
  | 'skills'
  | 'education'
  | 'certifications';

const FONT_MAP: Record<string, { headingCss: string; bodyCss: string; docxFont: string }> = {
  rubik: { headingCss: "'Rubik', sans-serif", bodyCss: "'Inter', sans-serif", docxFont: 'Calibri' },
  arimo: { headingCss: "'Arimo', sans-serif", bodyCss: "'Inter', sans-serif", docxFont: 'Arial' },
  lato: { headingCss: "'Lato', sans-serif", bodyCss: "'Lato', sans-serif", docxFont: 'Calibri' },
  raleway: { headingCss: "'Raleway', sans-serif", bodyCss: "'Lato', sans-serif", docxFont: 'Calibri' },
  bitter: { headingCss: "'Bitter', serif", bodyCss: "'Inter', sans-serif", docxFont: 'Georgia' },
  exolocked: { headingCss: "'Exo 2', sans-serif", bodyCss: "'Inter', sans-serif", docxFont: 'Calibri' },
  chivolocked: { headingCss: "'Chivo', sans-serif", bodyCss: "'Inter', sans-serif", docxFont: 'Arial' },
  tinos: { headingCss: "'Tinos', serif", bodyCss: "'Arimo', sans-serif", docxFont: 'Georgia' },
  montserratlocked: { headingCss: "'Montserrat', sans-serif", bodyCss: "'Lato', sans-serif", docxFont: 'Calibri' },
  oswaldlocked: { headingCss: "'Oswald', sans-serif", bodyCss: "'Arimo', sans-serif", docxFont: 'Arial' },
  volkhov: { headingCss: "'Volkhov', serif", bodyCss: "'Lato', sans-serif", docxFont: 'Georgia' },
  gelasio: { headingCss: "'Gelasio', serif", bodyCss: "'Inter', sans-serif", docxFont: 'Georgia' },
  ebgaramond: { headingCss: "'EB Garamond', Garamond, serif", bodyCss: "'EB Garamond', Garamond, serif", docxFont: 'Garamond' },
  cormorantgaramond: { headingCss: "'Cormorant Garamond', Georgia, serif", bodyCss: "'Inter', sans-serif", docxFont: 'Garamond' },
};

const TEMPLATE_DEFAULT_COLORS: Record<string, { primary: string; secondary: string }> = {
  enhancv_double: { primary: '#0f172a', secondary: '#1E90FF' },
  enhancv_ivyleague: { primary: '#1e293b', secondary: '#0f172a' },
  enhancv_elegant: { primary: '#0f172a', secondary: '#0f766e' },
  enhancv_crest: { primary: '#1e3a8a', secondary: '#1e40af' },
  enhancv_imprint: { primary: '#451a03', secondary: '#9a3412' },
  enhancv_newcondensed: { primary: '#0f172a', secondary: '#4f46e5' },
  enhancv_polished: { primary: '#0c4a6e', secondary: '#0369a1' },
  enhancv_stockholm: { primary: '#134e4a', secondary: '#0d9488' },
  enhancv_double_colored: { primary: '#1e3a8a', secondary: '#3b82f6' },
  enhancv_timeline: { primary: '#1e1b4b', secondary: '#6366f1' },
  enhancv_flipped_modern: { primary: '#2e1065', secondary: '#7c3aed' },
  enhancv_single: { primary: '#0f172a', secondary: '#334155' },
  enhancv_condensed: { primary: '#0f172a', secondary: '#ea580c' },
  enhancv_multicolumn: { primary: '#064e3b', secondary: '#047857' },
  enhancv_classic: { primary: '#1c1917', secondary: '#44403c' },
  enhancv_high_performer: { primary: '#7f1d1d', secondary: '#b91c1c' },
  enhancv_minimal: { primary: '#0f172a', secondary: '#475569' },
};

const MONTH_MAP: Record<string, string> = {
  jan: '01', january: '01', feb: '02', february: '02', mar: '03', march: '03',
  apr: '04', april: '04', may: '05', jun: '06', june: '06', jul: '07', july: '07',
  aug: '08', august: '08', sep: '09', sept: '09', september: '09', oct: '10', october: '10',
  nov: '11', november: '11', dec: '12', december: '12',
};
const NUM_TO_MONTH: Record<string, string> = {
  '01': 'Jan', '02': 'Feb', '03': 'Mar', '04': 'Apr', '05': 'May', '06': 'Jun',
  '07': 'Jul', '08': 'Aug', '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Dec',
};

function fmtDate(d: string | undefined, isMonthName: boolean): string {
  if (!d) return '';
  const trimmed = d.trim();
  if (!trimmed || /present|current|now/i.test(trimmed)) return trimmed;
  if (!isMonthName) {
    const m = trimmed.match(/^([A-Za-z]+)\.?\s+(\d{4})$/);
    if (m && MONTH_MAP[m[1].toLowerCase()]) return `${MONTH_MAP[m[1].toLowerCase()]}/${m[2]}`;
  } else {
    const m = trimmed.match(/^(\d{2})\/(\d{4})$/);
    if (m && NUM_TO_MONTH[m[1]]) return `${NUM_TO_MONTH[m[1]]} ${m[2]}`;
  }
  return trimmed;
}

function escapeHtml(str: string | null | undefined): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatMarkdown(text: string): string {
  return escapeHtml(text).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

function resolveEnhancvState(templateId: string, options: any) {
  const enh = options?.enhancv || {};
  const defColors = TEMPLATE_DEFAULT_COLORS[templateId] || { primary: '#0f172a', secondary: '#1E90FF' };

  return {
    headerTitle: enh.headerTitle ?? '',
    extraField: enh.extraField ?? '',
    showTitle: enh.showTitle ?? true,
    uppercaseName: enh.uppercaseName ?? true,
    showEmail: enh.showEmail ?? true,
    showPhone: enh.showPhone ?? true,
    showLocation: enh.showLocation ?? true,
    showLink: enh.showLink ?? true,
    photoStyle: enh.photoStyle || 'none',
    primaryColor: enh.primaryColor || defColors.primary,
    secondaryColor: enh.secondaryColor || options?.accentColor || defColors.secondary,
    fontHeading: enh.fontHeading || 'rubik',
    fontSizeStep: Number.isFinite(enh.fontSizeStep) ? enh.fontSizeStep : 1,
    lineHeightOption: Number.isFinite(enh.lineHeightOption) ? enh.lineHeightOption : 1,
    marginOption: Number.isFinite(enh.marginOption) ? enh.marginOption : 1,
    pageMarginOption: Number.isFinite(enh.pageMarginOption) ? enh.pageMarginOption : 1,
    columnLayoutOption: Number.isFinite(enh.columnLayoutOption) ? enh.columnLayoutOption : 0,
    headerExtraSpacing: Number.isFinite(enh.headerExtraSpacing) ? enh.headerExtraSpacing : 1,
    isMonthName: enh.isMonthName ?? true,
    summaryShowTitle: enh.summaryShowTitle ?? true,
    skillsLayoutMode: enh.skillsLayoutMode || 'tags',
    skillsShowBulletMarker: enh.skillsShowBulletMarker ?? true,
    skillsSurroundingBorder: enh.skillsSurroundingBorder ?? false,
    experienceShowLocation: enh.experienceShowLocation ?? true,
    experienceShowDateRange: enh.experienceShowDateRange ?? true,
    educationShowGpa: enh.educationShowGpa ?? true,
    educationShowLocation: enh.educationShowLocation ?? true,
    educationShowDateRange: enh.educationShowDateRange ?? true,
    hiddenSections: (Array.isArray(enh.hiddenSections) ? enh.hiddenSections : []) as EnhancvSectionKey[],
    sectionTitles: {
      summary: 'Summary',
      experience: 'Experience',
      projects: 'Projects',
      skills: 'Skills',
      education: 'Education',
      certifications: 'Certifications',
      ...(enh.sectionTitles || {}),
    } as Record<EnhancvSectionKey, string>,
    sectionOrder: (Array.isArray(enh.sectionOrder) && enh.sectionOrder.length > 0
      ? enh.sectionOrder
      : ['summary', 'experience', 'projects', 'skills', 'education', 'certifications']) as EnhancvSectionKey[],
    sidebarSections: (Array.isArray(enh.sidebarSections) && enh.sidebarSections.length > 0
      ? enh.sidebarSections
      : ['skills', 'education', 'certifications', 'projects']) as EnhancvSectionKey[],
  };
}

export function renderEnhancvPdfHtml(
  data: ExportResumeData,
  templateId: string,
  options: any
): string {
  const enh = resolveEnhancvState(templateId, options);
  const fontCfg = FONT_MAP[enh.fontHeading] || FONT_MAP.rubik;

  const isCondensed = templateId === 'enhancv_condensed' || templateId === 'enhancv_newcondensed';
  const sizeIdx = Math.min(4, Math.max(0, isCondensed ? Math.max(0, enh.fontSizeStep - 1) : enh.fontSizeStep));
  const sizeScales = [
    { body: '8.4pt', name: '16.5pt', section: '9.2pt', role: '9pt', meta: '7.8pt' },
    { body: '9.2pt', name: '19pt', section: '10pt', role: '9.8pt', meta: '8.4pt' },
    { body: '9.9pt', name: '21.5pt', section: '10.8pt', role: '10.4pt', meta: '8.9pt' },
    { body: '10.6pt', name: '23pt', section: '11.5pt', role: '11pt', meta: '9.3pt' },
    { body: '11.2pt', name: '24.5pt', section: '12pt', role: '11.5pt', meta: '9.8pt' },
  ][sizeIdx];

  const lead = [1.28, 1.4, 1.54][Math.min(2, Math.max(0, enh.lineHeightOption))];
  const secGap = [7, 10, 14, 18, 22][Math.min(4, Math.max(0, enh.marginOption))];
  const pagePadMm = [6, 8.5, 11, 13.5, 16][Math.min(4, Math.max(0, enh.pageMarginOption))];
  const hdrExtra = [0, 5, 10, 15, 20][Math.min(4, Math.max(0, enh.headerExtraSpacing))];
  const [mainPct, sidePct] = [
    [62, 38],
    [68, 32],
    [55, 45],
    [72, 28],
  ][Math.min(3, Math.max(0, enh.columnLayoutOption))];

  const isTwoCol = [
    'enhancv_double', 'enhancv_elegant', 'enhancv_newcondensed', 'enhancv_polished',
    'enhancv_stockholm', 'enhancv_double_colored', 'enhancv_flipped_modern',
    'enhancv_condensed', 'enhancv_high_performer',
  ].includes(templateId);

  const isCentered = ['enhancv_ivyleague', 'enhancv_crest', 'enhancv_classic'].includes(templateId);
  const isFlipped = templateId === 'enhancv_flipped_modern';
  const isColoredSidebar = templateId === 'enhancv_double_colored';
  const isPolished = templateId === 'enhancv_polished';
  const isTimeline = templateId === 'enhancv_timeline';
  const isMulti = templateId === 'enhancv_multicolumn';

  const visibleOrder = enh.sectionOrder.filter((k) => !enh.hiddenSections.includes(k));
  const sideSet = new Set(enh.sidebarSections);
  const mainOrder = isTwoCol ? visibleOrder.filter((k) => !sideSet.has(k)) : visibleOrder;
  const sideOrder = isTwoCol ? visibleOrder.filter((k) => sideSet.has(k)) : [];

  const displayName = enh.uppercaseName ? (data.name || '').toUpperCase() : data.name || '';
  const headline = enh.headerTitle?.trim() || data.experience?.[0]?.role || '';
  const contacts: string[] = [];
  if (enh.showEmail && data.email) contacts.push(escapeHtml(data.email));
  if (enh.showPhone && data.phone) contacts.push(escapeHtml(data.phone));
  if (enh.showLocation && data.location) contacts.push(escapeHtml(data.location));
  if (enh.showLink && data.linkedinUrl) contacts.push(escapeHtml(data.linkedinUrl.replace(/^https?:\/\/(www\.)?/, '')));
  if (enh.showLink && data.portfolioUrl) contacts.push(escapeHtml(data.portfolioUrl.replace(/^https?:\/\/(www\.)?/, '')));
  if (enh.extraField?.trim()) contacts.push(escapeHtml(enh.extraField.trim()));

  const initials = (data.name || 'PV')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const renderHeading = (title: string, onDark: boolean) => {
    const color = onDark ? '#ffffff' : enh.primaryColor;
    const borderCol = onDark ? 'rgba(255,255,255,0.35)' : enh.secondaryColor;
    const borderStyle = templateId === 'enhancv_minimal' ? 'border-bottom: none;' : `border-bottom: 1.8px solid ${borderCol}; padding-bottom: 2px;`;
    return `<h2 style="font-family:${fontCfg.headingCss}; font-size:${sizeScales.section}; color:${color}; letter-spacing:0.08em; text-transform:uppercase; font-weight:700; margin:0 0 6px 0; ${borderStyle}">${escapeHtml(title)}</h2>`;
  };

  const renderSection = (key: EnhancvSectionKey, onDark: boolean): string => {
    const title = enh.sectionTitles[key] || key.toUpperCase();
    const textCol = onDark ? 'rgba(255,255,255,0.92)' : '#1e293b';
    const mutedCol = onDark ? 'rgba(255,255,255,0.75)' : '#64748b';
    const accentCol = onDark ? '#ffffff' : enh.secondaryColor;
    const headCol = onDark ? '#ffffff' : enh.primaryColor;

    if (key === 'summary' && data.summary?.trim()) {
      return `<section style="margin-bottom:${secGap}px;">
        ${enh.summaryShowTitle ? renderHeading(title, onDark) : ''}
        <p style="margin:0; font-size:${sizeScales.body}; line-height:${lead}; color:${textCol};">${escapeHtml(data.summary)}</p>
      </section>`;
    }

    if (key === 'experience' && data.experience?.length) {
      const itemsHtml = data.experience
        .map((exp) => {
          const dates = [fmtDate(exp.startDate, enh.isMonthName), fmtDate(exp.endDate, enh.isMonthName)].filter(Boolean).join(' – ');
          const bullets = (exp.bullets || []).map((b) => `<li style="margin-bottom:2px;">${formatMarkdown(b)}</li>`).join('');
          return `<div style="margin-bottom:8px; position:relative;">
            <div style="display:flex; justify-content:space-between; align-items:baseline; gap:8px;">
              <strong style="font-family:${fontCfg.headingCss}; font-size:${sizeScales.role}; color:${headCol};">${escapeHtml(exp.role)}</strong>
              ${enh.experienceShowDateRange && dates ? `<span style="font-size:${sizeScales.meta}; color:${mutedCol}; white-space:nowrap;">${escapeHtml(dates)}</span>` : ''}
            </div>
            <div style="display:flex; justify-content:space-between; align-items:baseline; gap:8px; margin-bottom:2px;">
              <span style="font-size:${sizeScales.meta}; color:${accentCol}; font-weight:600;">${escapeHtml(exp.company)}</span>
              ${enh.experienceShowLocation && exp.location ? `<span style="font-size:${sizeScales.meta}; color:${mutedCol};">${escapeHtml(exp.location)}</span>` : ''}
            </div>
            <ul style="margin:0; padding-left:14px; font-size:${sizeScales.body}; line-height:${lead}; color:${textCol};">${bullets}</ul>
          </div>`;
        })
        .join('');

      const timelineWrap = isTimeline ? `border-left: 2px solid ${enh.secondaryColor}; padding-left: 12px; margin-left: 4px;` : '';
      return `<section style="margin-bottom:${secGap}px;">
        ${renderHeading(title, onDark)}
        <div style="${timelineWrap}">${itemsHtml}</div>
      </section>`;
    }

    if (key === 'skills' && data.skills?.length) {
      let body = '';
      if (enh.skillsLayoutMode === 'tags') {
        body = data.skills
          .map((cat) => {
            const tags = (cat.skills || [])
              .map((s) => `<span style="display:inline-block; padding:1px 6px; margin:1px 3px 2px 0; border-radius:4px; font-size:${sizeScales.meta}; background:${onDark ? 'rgba(255,255,255,0.14)' : '#f8fafc'}; color:${onDark ? '#fff' : '#0f172a'}; border:1px solid ${enh.skillsSurroundingBorder ? (onDark ? 'rgba(255,255,255,0.45)' : enh.secondaryColor) : (onDark ? 'rgba(255,255,255,0.2)' : '#e2e8f0')};">${escapeHtml(s)}</span>`)
              .join('');
            return `<div style="margin-bottom:5px;"><div style="font-size:${sizeScales.meta}; font-weight:700; text-transform:uppercase; color:${accentCol}; margin-bottom:2px;">${escapeHtml(cat.category)}</div><div>${tags}</div></div>`;
          })
          .join('');
      } else if (enh.skillsLayoutMode === 'bullets') {
        body = `<ul style="margin:0; padding-left:${enh.skillsShowBulletMarker ? '14px' : '0'}; list-style:${enh.skillsShowBulletMarker ? 'disc' : 'none'}; font-size:${sizeScales.body}; line-height:${lead}; color:${textCol};">
          ${data.skills.map((cat) => `<li style="margin-bottom:2px;"><strong style="color:${headCol};">${escapeHtml(cat.category)}:</strong> ${escapeHtml((cat.skills || []).join(', '))}</li>`).join('')}
        </ul>`;
      } else {
        body = data.skills
          .map((cat) => `<div style="font-size:${sizeScales.body}; line-height:${lead}; color:${textCol}; margin-bottom:2px;"><strong style="color:${headCol};">${escapeHtml(cat.category)}:</strong> ${escapeHtml((cat.skills || []).join(' • '))}</div>`)
          .join('');
      }
      return `<section style="margin-bottom:${secGap}px;">${renderHeading(title, onDark)}${body}</section>`;
    }

    if (key === 'education' && data.education?.length) {
      const items = data.education
        .map((edu) => `<div style="margin-bottom:6px;">
          <div style="display:flex; justify-content:space-between; gap:6px;">
            <strong style="font-family:${fontCfg.headingCss}; font-size:${sizeScales.role}; color:${headCol};">${escapeHtml([edu.degree, edu.fieldOfStudy].filter(Boolean).join(' in '))}</strong>
            ${enh.educationShowDateRange && edu.graduationYear ? `<span style="font-size:${sizeScales.meta}; color:${mutedCol};">${escapeHtml(edu.graduationYear)}</span>` : ''}
          </div>
          <div style="font-size:${sizeScales.body}; color:${accentCol}; font-weight:500;">${escapeHtml(edu.institution)}</div>
          ${enh.educationShowGpa && edu.honors ? `<div style="font-size:${sizeScales.meta}; color:${mutedCol};">${escapeHtml(edu.honors)}</div>` : ''}
        </div>`)
        .join('');
      return `<section style="margin-bottom:${secGap}px;">${renderHeading(title, onDark)}${items}</section>`;
    }

    if (key === 'projects' && data.projects?.length) {
      const items = data.projects
        .map((p) => `<div style="margin-bottom:6px;">
          <strong style="font-family:${fontCfg.headingCss}; font-size:${sizeScales.role}; color:${headCol};">${escapeHtml(p.title)}</strong>
          ${p.role ? `<span style="font-size:${sizeScales.meta}; color:${accentCol};"> — ${escapeHtml(p.role)}</span>` : ''}
          <ul style="margin:2px 0 0 0; padding-left:14px; font-size:${sizeScales.body}; line-height:${lead}; color:${textCol};">
            ${(p.bullets || []).map((b) => `<li>${formatMarkdown(b)}</li>`).join('')}
          </ul>
        </div>`)
        .join('');
      return `<section style="margin-bottom:${secGap}px;">${renderHeading(title, onDark)}${items}</section>`;
    }

    if (key === 'certifications' && data.certifications?.length) {
      const items = data.certifications
        .map((c) => `<div style="font-size:${sizeScales.body}; color:${textCol}; margin-bottom:3px;"><strong style="color:${headCol};">${escapeHtml(c.name)}</strong> <span style="font-size:${sizeScales.meta}; color:${mutedCol};">${escapeHtml([c.issuer, c.year].filter(Boolean).join(' • '))}</span></div>`)
        .join('');
      return `<section style="margin-bottom:${secGap}px;">${renderHeading(title, onDark)}${items}</section>`;
    }

    return '';
  };

  const monogramHtml =
    enh.photoStyle !== 'none'
      ? `<div style="width:42px; height:42px; border-radius:${enh.photoStyle === 'round' ? '999px' : '8px'}; background:${enh.secondaryColor}; color:#fff; display:flex; align-items:center; justify-content:center; font-family:${fontCfg.headingCss}; font-weight:700; font-size:14px; flex-shrink:0;">${escapeHtml(initials)}</div>`
      : '';

  let bodyMarkup = '';
  if (isColoredSidebar) {
    bodyMarkup = `<div style="display:flex; min-height:100vh;">
      <aside style="width:${sidePct}%; background:${enh.primaryColor}; color:#fff; padding:${pagePadMm}mm 6mm; box-sizing:border-box;">
        ${monogramHtml ? `<div style="margin-bottom:8px;">${monogramHtml}</div>` : ''}
        <h1 style="font-family:${fontCfg.headingCss}; font-size:${sizeScales.name}; margin:0; color:#fff; line-height:1.15;">${escapeHtml(displayName)}</h1>
        ${enh.showTitle && headline ? `<div style="font-size:${sizeScales.role}; color:#bfdbfe; font-weight:600; margin-top:3px;">${escapeHtml(headline)}</div>` : ''}
        ${contacts.length ? `<div style="font-size:${sizeScales.meta}; color:rgba(255,255,255,0.85); margin:8px 0 12px; padding-bottom:8px; border-bottom:1px solid rgba(255,255,255,0.2);">${contacts.map((c) => `<div>${c}</div>`).join('')}</div>` : ''}
        ${sideOrder.map((k) => renderSection(k, true)).join('')}
      </aside>
      <main style="width:${mainPct}%; padding:${pagePadMm}mm; box-sizing:border-box;">
        ${mainOrder.map((k) => renderSection(k, false)).join('')}
      </main>
    </div>`;
  } else {
    const headerBg = isPolished ? `background:${enh.primaryColor}; color:#fff; padding:${pagePadMm}mm;` : `border-bottom:${templateId === 'enhancv_minimal' ? '1px solid #e2e8f0' : `2px solid ${enh.secondaryColor}`}; padding-bottom:8px;`;
    const headerHtml = `<header style="${headerBg} margin-bottom:${secGap + hdrExtra}px; text-align:${isCentered ? 'center' : 'left'};">
      <div style="display:flex; align-items:center; justify-content:${isCentered ? 'center' : 'space-between'}; flex-direction:${isCentered ? 'column' : 'row'}; gap:10px;">
        <div style="flex:1;">
          <h1 style="font-family:${fontCfg.headingCss}; font-size:${sizeScales.name}; margin:0; color:${isPolished ? '#fff' : enh.primaryColor}; line-height:1.15;">${escapeHtml(displayName)}</h1>
          ${enh.showTitle && headline ? `<div style="font-family:${fontCfg.headingCss}; font-size:${sizeScales.role}; color:${isPolished ? '#cbd5e1' : enh.secondaryColor}; font-weight:600; margin-top:2px;">${escapeHtml(headline)}</div>` : ''}
          ${contacts.length ? `<div style="font-size:${sizeScales.meta}; color:${isPolished ? '#e2e8f0' : '#475569'}; margin-top:4px;">${contacts.join(' &bull; ')}</div>` : ''}
        </div>
        ${monogramHtml}
      </div>
    </header>`;

    const contentArea = isTwoCol
      ? `<div style="display:flex; flex-direction:${isFlipped ? 'row-reverse' : 'row'}; gap:18px; align-items:flex-start;">
          <div style="width:${mainPct}%;">${mainOrder.map((k) => renderSection(k, false)).join('')}</div>
          <div style="width:${sidePct}%;">${sideOrder.map((k) => renderSection(k, false)).join('')}</div>
        </div>`
      : isMulti
      ? `${visibleOrder.filter((k) => k === 'summary' || k === 'experience').map((k) => renderSection(k, false)).join('')}
         <div style="display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:12px; padding-top:6px; border-top:1px solid #e2e8f0;">
           ${visibleOrder.filter((k) => k !== 'summary' && k !== 'experience').map((k) => `<div>${renderSection(k, false)}</div>`).join('')}
         </div>`
      : visibleOrder.map((k) => renderSection(k, false)).join('');

    bodyMarkup = `<div style="padding:${isPolished ? '0' : `${pagePadMm}mm`};">
      ${templateId === 'enhancv_high_performer' ? `<div style="height:5px; background:${enh.secondaryColor}; margin-bottom:8px;"></div>` : ''}
      ${headerHtml}
      <div style="${isPolished ? `padding:0 ${pagePadMm}mm ${pagePadMm}mm;` : ''}">
        ${contentArea}
      </div>
    </div>`;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(data.name)} - Enhancv Resume</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Arimo:wght@400;600;700&family=Bitter:wght@400;600;700&family=Chivo:wght@400;600;700&family=Cormorant+Garamond:wght@500;600;700&family=EB+Garamond:wght@400;600;700&family=Exo+2:wght@500;600;700&family=Gelasio:wght@400;600;700&family=Inter:wght@400;500;600;700&family=Lato:wght@400;700&family=Montserrat:wght@500;600;700&family=Oswald:wght@500;600;700&family=Raleway:wght@500;600;700&family=Rubik:wght@400;500;600;700&family=Tinos:wght@400;700&family=Volkhov:wght@400;700&display=swap" rel="stylesheet">
  <style>
    @page { size: letter portrait; margin: 0; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 0; font-family: ${fontCfg.bodyCss}; background: #ffffff; color: #0f172a; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  </style>
</head>
<body>${bodyMarkup}</body>
</html>`;
}

export async function generateEnhancvDocx(
  data: ExportResumeData,
  templateId: string,
  options: any,
  parseFormattedRuns: (text: string, size: number, font: string) => TextRun[]
): Promise<Buffer> {
  const enh = resolveEnhancvState(templateId, options);
  const docxFont = (FONT_MAP[enh.fontHeading] || FONT_MAP.rubik).docxFont;
  const primaryHex = enh.primaryColor.replace('#', '').toUpperCase() || '0F172A';
  const secondaryHex = enh.secondaryColor.replace('#', '').toUpperCase() || '1E90FF';

  const bodySize = [18, 20, 21, 22, 24][Math.min(4, Math.max(0, enh.fontSizeStep))];
  const roleSize = bodySize + 2;
  const headerSize = bodySize + 2;
  const nameSize = bodySize + 10;
  const lineSpacing = [240, 275, 315][Math.min(2, Math.max(0, enh.lineHeightOption))];
  const secBefore = [110, 160, 210, 250, 300][Math.min(4, Math.max(0, enh.marginOption))];
  const marginInches = [0.38, 0.5, 0.62, 0.75, 0.88][Math.min(4, Math.max(0, enh.pageMarginOption))];

  const isCentered = ['enhancv_ivyleague', 'enhancv_crest', 'enhancv_classic'].includes(templateId);
  const align = isCentered ? AlignmentType.CENTER : AlignmentType.LEFT;

  const paragraphs: Paragraph[] = [];
  const displayName = enh.uppercaseName ? (data.name || '').toUpperCase() : data.name || 'Candidate';

  paragraphs.push(
    new Paragraph({
      alignment: align,
      spacing: { before: 0, after: 40 },
      children: [new TextRun({ text: displayName, bold: true, size: nameSize, font: docxFont, color: primaryHex })],
    })
  );

  const headline = enh.headerTitle?.trim() || data.experience?.[0]?.role || '';
  if (enh.showTitle && headline) {
    paragraphs.push(
      new Paragraph({
        alignment: align,
        spacing: { before: 0, after: 40 },
        children: [new TextRun({ text: headline, bold: true, size: roleSize, font: docxFont, color: secondaryHex })],
      })
    );
  }

  const contacts: string[] = [];
  if (enh.showEmail && data.email) contacts.push(data.email);
  if (enh.showPhone && data.phone) contacts.push(data.phone);
  if (enh.showLocation && data.location) contacts.push(data.location);
  if (enh.showLink && data.linkedinUrl) contacts.push(data.linkedinUrl.replace(/^https?:\/\/(www\.)?/, ''));
  if (enh.extraField?.trim()) contacts.push(enh.extraField.trim());

  if (contacts.length > 0) {
    paragraphs.push(
      new Paragraph({
        alignment: align,
        spacing: { before: 0, after: 120 + enh.headerExtraSpacing * 30 },
        children: [new TextRun({ text: contacts.join('  •  '), size: bodySize - 2, font: docxFont, color: '475569' })],
      })
    );
  }

  const pushHeader = (title: string) => {
    paragraphs.push(
      new Paragraph({
        spacing: { before: secBefore, after: 70 },
        border: templateId === 'enhancv_minimal'
          ? undefined
          : { bottom: { color: secondaryHex, space: 3, style: BorderStyle.SINGLE, size: 6 } },
        children: [
          new TextRun({ text: title.toUpperCase(), bold: true, size: headerSize, font: docxFont, color: primaryHex }),
        ],
      })
    );
  };

  for (const key of enh.sectionOrder) {
    if (enh.hiddenSections.includes(key)) continue;
    const title = enh.sectionTitles[key] || key.toUpperCase();

    if (key === 'summary' && data.summary?.trim()) {
      if (enh.summaryShowTitle) pushHeader(title);
      paragraphs.push(
        new Paragraph({
          spacing: { before: 40, after: 80, line: lineSpacing },
          children: parseFormattedRuns(data.summary, bodySize, docxFont),
        })
      );
    } else if (key === 'experience' && data.experience?.length) {
      pushHeader(title);
      for (const exp of data.experience) {
        const dateText = enh.experienceShowDateRange
          ? [fmtDate(exp.startDate, enh.isMonthName), fmtDate(exp.endDate, enh.isMonthName)].filter(Boolean).join(' – ')
          : '';
        paragraphs.push(
          new Paragraph({
            spacing: { before: 80, after: 20 },
            tabStops: [{ type: TabStopType.RIGHT, position: 10500 }],
            children: [
              new TextRun({ text: exp.role || '', bold: true, size: roleSize, font: docxFont, color: primaryHex }),
              new TextRun({ children: ['\t', dateText], size: bodySize - 1, font: docxFont, color: '64748B' }),
            ],
          })
        );
        paragraphs.push(
          new Paragraph({
            spacing: { before: 0, after: 40 },
            tabStops: [{ type: TabStopType.RIGHT, position: 10500 }],
            children: [
              new TextRun({ text: exp.company || '', bold: true, size: bodySize, font: docxFont, color: secondaryHex }),
              new TextRun({ children: ['\t', enh.experienceShowLocation ? exp.location || '' : ''], size: bodySize - 1, font: docxFont, color: '64748B' }),
            ],
          })
        );
        for (const bullet of exp.bullets || []) {
          paragraphs.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { before: 15, after: 25, line: lineSpacing },
              children: parseFormattedRuns(bullet, bodySize, docxFont),
            })
          );
        }
      }
    } else if (key === 'skills' && data.skills?.length) {
      pushHeader(title);
      for (const cat of data.skills) {
        paragraphs.push(
          new Paragraph({
            bullet: enh.skillsLayoutMode === 'bullets' && enh.skillsShowBulletMarker ? { level: 0 } : undefined,
            spacing: { before: 25, after: 25, line: lineSpacing },
            children: [
              new TextRun({ text: `${cat.category}: `, bold: true, size: bodySize, font: docxFont, color: primaryHex }),
              new TextRun({ text: (cat.skills || []).join(' • '), size: bodySize, font: docxFont, color: '334155' }),
            ],
          })
        );
      }
    } else if (key === 'education' && data.education?.length) {
      pushHeader(title);
      for (const edu of data.education) {
        const deg = [edu.degree, edu.fieldOfStudy].filter(Boolean).join(' in ');
        paragraphs.push(
          new Paragraph({
            spacing: { before: 60, after: 20 },
            tabStops: [{ type: TabStopType.RIGHT, position: 10500 }],
            children: [
              new TextRun({ text: deg, bold: true, size: roleSize, font: docxFont, color: primaryHex }),
              new TextRun({ children: ['\t', enh.educationShowDateRange ? edu.graduationYear || '' : ''], size: bodySize - 1, font: docxFont, color: '64748B' }),
            ],
          })
        );
        paragraphs.push(
          new Paragraph({
            spacing: { before: 0, after: 40 },
            children: [
              new TextRun({
                text: `${edu.institution}${enh.educationShowGpa && edu.honors ? ` • ${edu.honors}` : ''}`,
                size: bodySize,
                font: docxFont,
                color: secondaryHex,
              }),
            ],
          })
        );
      }
    } else if (key === 'projects' && data.projects?.length) {
      pushHeader(title);
      for (const proj of data.projects) {
        paragraphs.push(
          new Paragraph({
            spacing: { before: 60, after: 20 },
            children: [new TextRun({ text: proj.title, bold: true, size: roleSize, font: docxFont, color: primaryHex })],
          })
        );
        for (const bullet of proj.bullets || []) {
          paragraphs.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { before: 15, after: 20, line: lineSpacing },
              children: parseFormattedRuns(bullet, bodySize, docxFont),
            })
          );
        }
      }
    } else if (key === 'certifications' && data.certifications?.length) {
      pushHeader(title);
      for (const cert of data.certifications) {
        paragraphs.push(
          new Paragraph({
            spacing: { before: 20, after: 25 },
            children: [
              new TextRun({ text: cert.name, bold: true, size: bodySize, font: docxFont, color: primaryHex }),
              new TextRun({
                text: [cert.issuer, cert.year].filter(Boolean).length ? ` — ${[cert.issuer, cert.year].filter(Boolean).join(', ')}` : '',
                size: bodySize - 1,
                font: docxFont,
                color: '475569',
              }),
            ],
          })
        );
      }
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: convertInchesToTwip(marginInches),
              right: convertInchesToTwip(marginInches),
              bottom: convertInchesToTwip(marginInches),
              left: convertInchesToTwip(marginInches),
            },
          },
        },
        children: paragraphs,
      },
    ],
  });

  return await Packer.toBuffer(doc);
}
