export interface ExperienceItem {
  id: string;
  company: string;
  role: string;
  location: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  bullets: string[];
}

export interface ProjectItem {
  id: string;
  title: string;
  role: string;
  tools: string[];
  link?: string;
  bullets: string[];
}

export interface SkillCategory {
  category: string;
  skills: string[];
}

export interface EducationItem {
  id: string;
  institution: string;
  degree: string;
  fieldOfStudy: string;
  graduationYear: string;
  honors?: string;
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  year?: string;
}

export interface ActivityItem {
  id: string;
  title: string;
  description: string;
}

export interface ResumeStyling {
  templateId: TemplateId;
  options: TemplateStyleOptions;
}

export interface ResumeProfile {
  id?: string;
  name: string;
  email: string;
  phone?: string;
  location?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  summary: string;
  experience: ExperienceItem[];
  projects: ProjectItem[];
  skills: SkillCategory[];
  education: EducationItem[];
  certifications?: CertificationItem[];
  activities?: ActivityItem[];
  styling?: ResumeStyling;
}

export interface ResumeGuideline {
  id: string;
  rule: string;
  category: string;
  active: boolean;
  createdAt: string;
}

export interface AppSettings {
  id: string;
  activeAiProvider: 'gemini' | 'claude' | 'openai';
  dailyScheduleCron: string;
  maxScrapeJobs: number;
  scrapeDateFrom?: string | null;
  dateFilterPreset: 'past_24h' | 'past_week' | 'past_month' | 'custom';
  keywords: string;
  location: string;
  headless: boolean;
}

export interface JobItem {
  id: string;
  title: string;
  company: string;
  location: string;
  url: string;
  description: string;
  status: 'discovered' | 'tailoring' | 'applied' | 'archived';
  matchScore?: number | null;
  keywords?: string | null;
  postedDate?: string | null;
  createdAt: string;
}

export interface AIStatusResponse {
  activeProvider: 'gemini' | 'claude' | 'openai';
  providers: {
    gemini: { configured: boolean; model: string; connected: boolean; message: string; latencyMs?: number };
    claude: { configured: boolean; model: string; connected: boolean; message: string; latencyMs?: number };
    openai: { configured: boolean; model: string; connected: boolean; message: string; latencyMs?: number };
  };
}

export interface ScraperStatus {
  isRunning: boolean;
  progress: string;
  currentCount: number;
  maxJobs: number;
  lastRunAt: string | null;
  lastResult: { scraped: number; inserted: number; updated: number } | null;
  error: string | null;
}

export type TailorSuggestionAction = 'rewrite' | 'keep' | 'remove';

export type TailorSuggestionTag =
  | 'ATS Keyword'
  | 'Quantify Impact'
  | 'Action Verb'
  | 'Conciseness'
  | 'Relevance';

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
  bullets: (TailoredBulletDiff | string)[];
}

export interface TailoredProjectItem {
  id: string;
  title: string;
  role: string;
  tools: string[];
  link?: string;
  bullets: (TailoredBulletDiff | string)[];
}

export interface TailoredContent {
  summary: string;
  experience: TailoredExperienceItem[];
  projects?: TailoredProjectItem[];
  skills: Array<{ category: string; skills: string[] }>;
  atsAnalysis?: {
    score: number;
    matchedKeywords: string[];
    missingKeywords: string[];
    summaryFeedback?: string;
  };
  lineReview?: TailorLineReviewOutput;
  summarySuggestion?: TailorLineSuggestion;
  skillSuggestions?: Array<TailorLineSuggestion & { category: string }>;
  removedLineIds?: string[];
  appliedSections?: string[];
  appliedMap?: Record<string, string>;
  styling?: ResumeStyling;
}

export interface SuggestedGuideline {
  rule: string;
  category: 'metrics' | 'style' | 'summary' | 'formatting' | 'general' | string;
  reasoning: string;
}

export interface TailoredResumeItem {
  id: string;
  jobId: string;
  masterResumeId: string;
  atsScore?: number;
  content: TailoredContent;
  feedbackHistory?: Array<{
    feedback: string;
    timestamp: string;
    section?: string;
    bulletIndex?: number;
    suggestedGuideline?: SuggestedGuideline | null;
  }>;
  createdAt: string;
  updatedAt: string;
}

export type EnhancvTemplateId =
  | 'enhancv_double'
  | 'enhancv_ivyleague'
  | 'enhancv_elegant'
  | 'enhancv_crest'
  | 'enhancv_imprint'
  | 'enhancv_newcondensed'
  | 'enhancv_polished'
  | 'enhancv_stockholm'
  | 'enhancv_double_colored'
  | 'enhancv_timeline'
  | 'enhancv_flipped_modern'
  | 'enhancv_single'
  | 'enhancv_condensed'
  | 'enhancv_multicolumn'
  | 'enhancv_classic'
  | 'enhancv_high_performer'
  | 'enhancv_minimal';

export type TemplateId =
  | 'harshit'
  | 'minimalist'
  | 'executive'
  | 'ivyleague'
  | 'consulting'
  | 'aispecialist'
  | 'growth'
  | 'enterprise'
  | 'compact'
  | 'nordic'
  | EnhancvTemplateId;

export type EnhancvFontHeading =
  | 'rubik'
  | 'arimo'
  | 'lato'
  | 'raleway'
  | 'bitter'
  | 'exolocked'
  | 'chivolocked'
  | 'tinos'
  | 'montserratlocked'
  | 'oswaldlocked'
  | 'volkhov'
  | 'gelasio'
  | 'ebgaramond'
  | 'cormorantgaramond';

export type EnhancvSectionKey =
  | 'summary'
  | 'experience'
  | 'projects'
  | 'skills'
  | 'education'
  | 'certifications';

export interface EnhancvStyleOptions {
  // Header fields & toggles (Enhancv HEADER DSL)
  headerTitle: string;
  extraField: string;
  showTitle: boolean;
  uppercaseName: boolean;
  showEmail: boolean;
  showPhone: boolean;
  showLocation: boolean;
  showLink: boolean;
  photoStyle: 'none' | 'round' | 'rect';
  // Style tokens (Enhancv STYLE DSL)
  primaryColor: string;
  secondaryColor: string;
  fontHeading: EnhancvFontHeading;
  fontSizeStep: number; // 0-4
  lineHeightOption: number; // 0-2
  marginOption: number; // 0-4
  pageMarginOption: number; // 0-4
  columnLayoutOption: number; // 0-3
  headerExtraSpacing: number; // 0-4
  isMonthName: boolean;
  // Section & item options (Enhancv section-options & vis-options)
  summaryShowTitle: boolean;
  skillsLayoutMode: 'tags' | 'compact' | 'bullets';
  skillsShowBulletMarker: boolean;
  skillsSurroundingBorder: boolean;
  experienceShowLocation: boolean;
  experienceShowDateRange: boolean;
  educationShowGpa: boolean;
  educationShowLocation: boolean;
  educationShowDateRange: boolean;
  // Section order, titles, visibility & column split
  hiddenSections: EnhancvSectionKey[];
  sectionTitles: Record<EnhancvSectionKey, string>;
  sectionOrder: EnhancvSectionKey[];
  sidebarSections: EnhancvSectionKey[];
}

export interface ProfileItem {
  id: string;
  name: string;
  description?: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TemplateMetadata {
  id: TemplateId;
  name: string;
  company: string;
  tagline: string;
  accent: string;
  bestFor: string;
  source?: 'core' | 'enhancv';
  enhancvSlug?: string;
}

export interface TemplateStyleOptions {
  fontFamily: string;
  fontSize: 'compact' | 'standard' | 'relaxed';
  spacing: 'compact' | 'standard' | 'roomy';
  accentColor: string;
  enhancv?: EnhancvStyleOptions;
}

export interface RenderableResume {
  name: string;
  email: string;
  phone?: string | null;
  location?: string | null;
  linkedinUrl?: string | null;
  portfolioUrl?: string | null;
  summary: string;
  experience: Array<{
    id?: string;
    company: string;
    role: string;
    location: string;
    startDate?: string;
    endDate?: string;
    bullets: string[];
  }>;
  projects?: Array<{
    id?: string;
    title: string;
    role: string;
    tools: string[];
    link?: string;
    bullets: string[];
  }>;
  skills: Array<{
    category: string;
    skills: string[];
  }>;
  education: Array<{
    id?: string;
    institution: string;
    degree: string;
    fieldOfStudy: string;
    graduationYear: string;
    honors?: string;
  }>;
  certifications?: Array<{
    id?: string;
    name: string;
    issuer: string;
    year?: string;
  }>;
}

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

export interface CoachMemoryItem {
  id: string;
  profileId: string;
  question: string;
  answer: string;
  roleContext: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CoachChatMessageItem {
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
