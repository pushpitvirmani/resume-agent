import {
  EnhancvFontHeading,
  EnhancvSectionKey,
  EnhancvStyleOptions,
  EnhancvTemplateId,
  TemplateStyleOptions,
} from '../../../types';

export const ENHANCV_TEMPLATE_IDS: readonly EnhancvTemplateId[] = [
  'enhancv_double',
  'enhancv_ivyleague',
  'enhancv_elegant',
  'enhancv_crest',
  'enhancv_imprint',
  'enhancv_newcondensed',
  'enhancv_polished',
  'enhancv_stockholm',
  'enhancv_double_colored',
  'enhancv_timeline',
  'enhancv_flipped_modern',
  'enhancv_single',
  'enhancv_condensed',
  'enhancv_multicolumn',
  'enhancv_classic',
  'enhancv_high_performer',
  'enhancv_minimal',
] as const;

export const TWO_COLUMN_ENHANCV_TEMPLATES: readonly EnhancvTemplateId[] = [
  'enhancv_double',
  'enhancv_elegant',
  'enhancv_newcondensed',
  'enhancv_polished',
  'enhancv_stockholm',
  'enhancv_double_colored',
  'enhancv_flipped_modern',
  'enhancv_condensed',
  'enhancv_multicolumn',
  'enhancv_high_performer',
] as const;

export function isEnhancvTemplateId(id?: string | null): id is EnhancvTemplateId {
  return Boolean(id && id.startsWith('enhancv_'));
}

export function isTwoColumnEnhancvTemplate(id?: string | null): boolean {
  return Boolean(id && (TWO_COLUMN_ENHANCV_TEMPLATES as readonly string[]).includes(id));
}

export interface EnhancvFontPairing {
  id: EnhancvFontHeading;
  label: string;
  headingCss: string;
  bodyCss: string;
  exclusiveTo?: EnhancvTemplateId;
}

export const ENHANCV_FONT_PAIRINGS: EnhancvFontPairing[] = [
  { id: 'rubik', label: 'Rubik + Inter (Default)', headingCss: '"Rubik", sans-serif', bodyCss: '"Inter", sans-serif' },
  { id: 'arimo', label: 'Arimo + Inter', headingCss: '"Arimo", sans-serif', bodyCss: '"Inter", sans-serif' },
  { id: 'lato', label: 'Lato', headingCss: '"Lato", sans-serif', bodyCss: '"Lato", sans-serif' },
  { id: 'raleway', label: 'Raleway + Lato', headingCss: '"Raleway", sans-serif', bodyCss: '"Lato", sans-serif' },
  { id: 'bitter', label: 'Bitter + Inter', headingCss: '"Bitter", serif', bodyCss: '"Inter", sans-serif' },
  { id: 'exolocked', label: 'Exo 2 + Inter', headingCss: '"Exo 2", sans-serif', bodyCss: '"Inter", sans-serif' },
  { id: 'chivolocked', label: 'Chivo + Inter', headingCss: '"Chivo", sans-serif', bodyCss: '"Inter", sans-serif' },
  { id: 'tinos', label: 'Tinos + Arimo', headingCss: '"Tinos", serif', bodyCss: '"Arimo", sans-serif' },
  { id: 'montserratlocked', label: 'Montserrat + Lato', headingCss: '"Montserrat", sans-serif', bodyCss: '"Lato", sans-serif' },
  { id: 'oswaldlocked', label: 'Oswald + Arimo', headingCss: '"Oswald", sans-serif', bodyCss: '"Arimo", sans-serif' },
  { id: 'volkhov', label: 'Volkhov + Lato', headingCss: '"Volkhov", serif', bodyCss: '"Lato", sans-serif' },
  { id: 'gelasio', label: 'Gelasio + Inter', headingCss: '"Gelasio", serif', bodyCss: '"Inter", sans-serif' },
  {
    id: 'ebgaramond',
    label: 'EB Garamond (Crest)',
    headingCss: '"EB Garamond", Garamond, serif',
    bodyCss: '"EB Garamond", Garamond, serif',
    exclusiveTo: 'enhancv_crest',
  },
  {
    id: 'cormorantgaramond',
    label: 'Cormorant Garamond (Imprint)',
    headingCss: '"Cormorant Garamond", Georgia, serif',
    bodyCss: '"Inter", sans-serif',
    exclusiveTo: 'enhancv_imprint',
  },
];

export const ALL_ENHANCV_SECTIONS: EnhancvSectionKey[] = [
  'summary',
  'experience',
  'projects',
  'skills',
  'education',
  'certifications',
];

export const DEFAULT_ENHANCV_OPTIONS: EnhancvStyleOptions = {
  headerTitle: '',
  extraField: '',
  showTitle: true,
  uppercaseName: true,
  showEmail: true,
  showPhone: true,
  showLocation: true,
  showLink: true,
  photoStyle: 'none',
  primaryColor: '#0f172a',
  secondaryColor: '#1E90FF',
  fontHeading: 'rubik',
  fontSizeStep: 1,
  lineHeightOption: 1,
  marginOption: 1,
  pageMarginOption: 1,
  columnLayoutOption: 0,
  headerExtraSpacing: 1,
  isMonthName: true,
  summaryShowTitle: true,
  skillsLayoutMode: 'tags',
  skillsShowBulletMarker: true,
  skillsSurroundingBorder: false,
  experienceShowLocation: true,
  experienceShowDateRange: true,
  educationShowGpa: true,
  educationShowLocation: true,
  educationShowDateRange: true,
  hiddenSections: [],
  sectionTitles: {
    summary: 'Summary',
    experience: 'Experience',
    projects: 'Projects',
    skills: 'Skills',
    education: 'Education',
    certifications: 'Certifications',
  },
  sectionOrder: ['summary', 'experience', 'projects', 'skills', 'education', 'certifications'],
  sidebarSections: ['skills', 'education', 'certifications', 'projects'],
};

const TEMPLATE_ACCENT_DEFAULTS: Partial<Record<EnhancvTemplateId, { primary: string; secondary: string; font?: EnhancvFontHeading }>> = {
  enhancv_double: { primary: '#0f172a', secondary: '#1E90FF', font: 'rubik' },
  enhancv_ivyleague: { primary: '#1e293b', secondary: '#0f172a', font: 'tinos' },
  enhancv_elegant: { primary: '#0f172a', secondary: '#0f766e', font: 'raleway' },
  enhancv_crest: { primary: '#1e3a8a', secondary: '#1e40af', font: 'ebgaramond' },
  enhancv_imprint: { primary: '#451a03', secondary: '#9a3412', font: 'cormorantgaramond' },
  enhancv_newcondensed: { primary: '#0f172a', secondary: '#4f46e5', font: 'montserratlocked' },
  enhancv_polished: { primary: '#0c4a6e', secondary: '#0369a1', font: 'lato' },
  enhancv_stockholm: { primary: '#134e4a', secondary: '#0d9488', font: 'chivolocked' },
  enhancv_double_colored: { primary: '#1e3a8a', secondary: '#3b82f6', font: 'rubik' },
  enhancv_timeline: { primary: '#1e1b4b', secondary: '#6366f1', font: 'exolocked' },
  enhancv_flipped_modern: { primary: '#2e1065', secondary: '#7c3aed', font: 'montserratlocked' },
  enhancv_single: { primary: '#0f172a', secondary: '#334155', font: 'arimo' },
  enhancv_condensed: { primary: '#0f172a', secondary: '#ea580c', font: 'oswaldlocked' },
  enhancv_multicolumn: { primary: '#064e3b', secondary: '#047857', font: 'lato' },
  enhancv_classic: { primary: '#1c1917', secondary: '#44403c', font: 'gelasio' },
  enhancv_high_performer: { primary: '#7f1d1d', secondary: '#b91c1c', font: 'rubik' },
  enhancv_minimal: { primary: '#0f172a', secondary: '#475569', font: 'arimo' },
};

export function getResolvedEnhancvOptions(
  options: TemplateStyleOptions,
  templateId?: string
): EnhancvStyleOptions {
  const tplDefaults =
    templateId && isEnhancvTemplateId(templateId)
      ? TEMPLATE_ACCENT_DEFAULTS[templateId]
      : undefined;

  const existing = options.enhancv;
  const fontHeadingRaw = existing?.fontHeading || tplDefaults?.font || DEFAULT_ENHANCV_OPTIONS.fontHeading;
  const validFont = ENHANCV_FONT_PAIRINGS.some((f) => f.id === fontHeadingRaw)
    ? fontHeadingRaw
    : DEFAULT_ENHANCV_OPTIONS.fontHeading;

  return {
    ...DEFAULT_ENHANCV_OPTIONS,
    primaryColor: existing?.primaryColor || tplDefaults?.primary || options.accentColor || DEFAULT_ENHANCV_OPTIONS.primaryColor,
    secondaryColor: existing?.secondaryColor || tplDefaults?.secondary || DEFAULT_ENHANCV_OPTIONS.secondaryColor,
    ...existing,
    fontHeading: validFont,
    sectionTitles: {
      ...DEFAULT_ENHANCV_OPTIONS.sectionTitles,
      ...(existing?.sectionTitles || {}),
    },
    sectionOrder:
      existing?.sectionOrder && existing.sectionOrder.length > 0
        ? existing.sectionOrder
        : DEFAULT_ENHANCV_OPTIONS.sectionOrder,
    sidebarSections:
      existing?.sidebarSections && existing.sidebarSections.length > 0
        ? existing.sidebarSections
        : DEFAULT_ENHANCV_OPTIONS.sidebarSections,
    hiddenSections: Array.isArray(existing?.hiddenSections)
      ? existing.hiddenSections
      : DEFAULT_ENHANCV_OPTIONS.hiddenSections,
  };
}

const MONTH_MAP: Record<string, string> = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

const NUM_TO_MONTH: Record<string, string> = {
  '01': 'Jan', '02': 'Feb', '03': 'Mar', '04': 'Apr',
  '05': 'May', '06': 'Jun', '07': 'Jul', '08': 'Aug',
  '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Dec',
};

export function formatEnhancvDate(dateStr: string | undefined, isMonthName: boolean): string {
  if (!dateStr) return '';
  const trimmed = dateStr.trim();
  if (!trimmed || /present|current|now/i.test(trimmed)) return trimmed;

  if (!isMonthName) {
    // Convert "Jan 2023" or "January 2023" -> "01/2023"
    const m = trimmed.match(/^([A-Za-z]+)\.?\s+(\d{4})$/);
    if (m) {
      const mm = MONTH_MAP[m[1].toLowerCase()];
      if (mm) return `${mm}/${m[2]}`;
    }
    return trimmed;
  } else {
    // Convert "01/2023" -> "Jan 2023"
    const m = trimmed.match(/^(\d{2})\/(\d{4})$/);
    if (m && NUM_TO_MONTH[m[1]]) {
      return `${NUM_TO_MONTH[m[1]]} ${m[2]}`;
    }
    return trimmed;
  }
}
