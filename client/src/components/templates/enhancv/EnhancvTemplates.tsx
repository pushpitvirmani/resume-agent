import React from 'react';
import {
  EnhancvSectionKey,
  EnhancvTemplateId,
  RenderableResume,
  TemplateMetadata,
  TemplateStyleOptions,
} from '../../../types';
import { renderFormattedBullet } from '../HarshitTemplate';
import {
  ENHANCV_FONT_PAIRINGS,
  formatEnhancvDate,
  getResolvedEnhancvOptions,
} from './enhancvConfig';

export const ENHANCV_TEMPLATES_CATALOG: TemplateMetadata[] = [
  {
    id: 'enhancv_double',
    name: 'Double Column',
    company: 'Enhancv',
    tagline: 'Balanced two-column executive layout with primary experience column and crisp sidebar.',
    accent: '#1E90FF',
    bestFor: 'Product leaders, mid-to-senior PMs, balanced narrative + skills visibility',
    source: 'enhancv',
    enhancvSlug: 'double',
  },
  {
    id: 'enhancv_ivyleague',
    name: 'Enhancv Ivy League',
    company: 'Enhancv',
    tagline: 'Traditional single-column serif layout modeled after Harvard/Wharton recruiting.',
    accent: '#1e293b',
    bestFor: 'Strategy, FinTech, corporate development, management consulting',
    source: 'enhancv',
    enhancvSlug: 'ivyleague',
  },
  {
    id: 'enhancv_elegant',
    name: 'Elegant',
    company: 'Enhancv',
    tagline: 'Refined editorial headers paired with subtle thin dividers and spacious rhythm.',
    accent: '#0f766e',
    bestFor: 'Design-minded PMs, UX leads, brand & consumer tech roles',
    source: 'enhancv',
    enhancvSlug: 'elegant',
  },
  {
    id: 'enhancv_crest',
    name: 'Crest',
    company: 'Enhancv',
    tagline: 'Distinguished academic monogram shield and EB Garamond classic typography.',
    accent: '#1e3a8a',
    bestFor: 'Executive leadership, advisory roles, institutional finance',
    source: 'enhancv',
    enhancvSlug: 'crest',
  },
  {
    id: 'enhancv_imprint',
    name: 'Imprint',
    company: 'Enhancv',
    tagline: 'Editorial Cormorant serif headline with dual-tone accent bar and commanding hierarchy.',
    accent: '#9a3412',
    bestFor: 'VPs, Directors, General Managers, senior leadership applications',
    source: 'enhancv',
    enhancvSlug: 'imprint',
  },
  {
    id: 'enhancv_newcondensed',
    name: 'Modern',
    company: 'Enhancv',
    tagline: 'Crisp high-density modern two-column layout engineered for fast recruiter scanning.',
    accent: '#4f46e5',
    bestFor: 'Fast-growing AI startups, SaaS PMs, full-stack technical leaders',
    source: 'enhancv',
    enhancvSlug: 'newcondensed',
  },
  {
    id: 'enhancv_polished',
    name: 'Polished',
    company: 'Enhancv',
    tagline: 'Tinted full-bleed header banner paired with clean two-column structure.',
    accent: '#0369a1',
    bestFor: 'Enterprise SaaS PMs, customer-facing roles, consulting leads',
    source: 'enhancv',
    enhancvSlug: 'polished',
  },
  {
    id: 'enhancv_stockholm',
    name: 'Contemporary',
    company: 'Enhancv',
    tagline: 'Scandinavian two-column minimalism with geometric pills and subtle accent rules.',
    accent: '#0d9488',
    bestFor: 'European/international tech, developer platforms, AI tooling teams',
    source: 'enhancv',
    enhancvSlug: 'stockholm',
  },
  {
    id: 'enhancv_double_colored',
    name: 'Creative',
    company: 'Enhancv',
    tagline: 'Full-height rich primary colored sidebar contrasting against a crisp white canvas.',
    accent: '#1d4ed8',
    bestFor: 'Creative PMs, 0->1 builders, portfolio showcase applications',
    source: 'enhancv',
    enhancvSlug: 'double_colored',
  },
  {
    id: 'enhancv_timeline',
    name: 'Timeline',
    company: 'Enhancv',
    tagline: 'Chronological vertical milestone spine highlighting career progression cleanly.',
    accent: '#6366f1',
    bestFor: 'Progressive promotions, startup-to-FAANG career trajectory stories',
    source: 'enhancv',
    enhancvSlug: 'timeline',
  },
  {
    id: 'enhancv_flipped_modern',
    name: 'Stylish',
    company: 'Enhancv',
    tagline: 'Flipped left sidebar layout putting skills & credentials upfront beside experience.',
    accent: '#7c3aed',
    bestFor: 'Technical specialists, AI systems PMs, hybrid roles',
    source: 'enhancv',
    enhancvSlug: 'flipped_modern',
  },
  {
    id: 'enhancv_single',
    name: 'Single Column',
    company: 'Enhancv',
    tagline: 'Pure linear single-column Enhancv format optimized for strict enterprise ATS parsers.',
    accent: '#0f172a',
    bestFor: 'Workday/Greenhouse/Taleo pipelines and maximum ATS parse accuracy',
    source: 'enhancv',
    enhancvSlug: 'single',
  },
  {
    id: 'enhancv_condensed',
    name: 'Compact',
    company: 'Enhancv',
    tagline: 'Tight vertical rhythm and condensed spacing to pack multi-year experience on 1 page.',
    accent: '#ea580c',
    bestFor: 'Senior candidates fitting rich impact metrics onto a single page',
    source: 'enhancv',
    enhancvSlug: 'condensed',
  },
  {
    id: 'enhancv_multicolumn',
    name: 'Multicolumn',
    company: 'Enhancv',
    tagline: 'Modular multi-column grid pairing linear experience with structured 3-up cards.',
    accent: '#047857',
    bestFor: 'Cross-functional PMs, platform architects, broad domain coverage',
    source: 'enhancv',
    enhancvSlug: 'multicolumn',
  },
  {
    id: 'enhancv_classic',
    name: 'Classic',
    company: 'Enhancv',
    tagline: 'Timeless serif headings with centered header and subtle hairline dividers.',
    accent: '#1c1917',
    bestFor: 'Traditional enterprises, banking, operations & corporate strategy',
    source: 'enhancv',
    enhancvSlug: 'classic',
  },
  {
    id: 'enhancv_high_performer',
    name: 'High Performer',
    company: 'Enhancv',
    tagline: 'Spotlight header & achievement-first hierarchy built to showcase top metrics.',
    accent: '#b91c1c',
    bestFor: 'Growth PMs, revenue-owning leads, high-KPI IC roles',
    source: 'enhancv',
    enhancvSlug: 'high_performer',
  },
  {
    id: 'enhancv_minimal',
    name: 'Minimal',
    company: 'Enhancv',
    tagline: 'Ultra-clean typographic layout stripping ornamental borders for pure signal.',
    accent: '#334155',
    bestFor: 'Stripe/Linear-style startups, Staff+ PMs, clean Swiss aesthetic',
    source: 'enhancv',
    enhancvSlug: 'minimal',
  },
];

interface EnhancvTemplateRendererProps {
  templateId: EnhancvTemplateId;
  resume: RenderableResume;
  options: TemplateStyleOptions;
}

const FONT_STEP_SCALES = [
  { bodyPx: 9.5, namePx: 19, sectionPx: 10.5, rolePx: 10.2, metaPx: 8.8 },
  { bodyPx: 10.3, namePx: 22, sectionPx: 11.5, rolePx: 11, metaPx: 9.4 },
  { bodyPx: 11.1, namePx: 25, sectionPx: 12.5, rolePx: 11.8, metaPx: 10 },
  { bodyPx: 11.9, namePx: 27, sectionPx: 13.2, rolePx: 12.4, metaPx: 10.5 },
  { bodyPx: 12.6, namePx: 29, sectionPx: 14, rolePx: 13, metaPx: 11 },
];

const LINE_HEIGHT_STEPS = [1.32, 1.45, 1.6];
const MARGIN_GAP_PX = [8, 12, 16, 20, 26];
const PAGE_PADDING_PX = [20, 28, 36, 44, 52];
const HEADER_EXTRA_PX = [0, 6, 12, 18, 26];
const COLUMN_WIDTH_RATIOS: Array<[number, number]> = [
  [62, 38],
  [68, 32],
  [55, 45],
  [72, 28],
];

function getInitials(name: string): string {
  const parts = (name || 'PV').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const EnhancvTemplateRenderer: React.FC<EnhancvTemplateRendererProps> = ({
  templateId,
  resume,
  options,
}) => {
  const enh = getResolvedEnhancvOptions(options, templateId);
  const fontPair =
    ENHANCV_FONT_PAIRINGS.find((f) => f.id === enh.fontHeading) || ENHANCV_FONT_PAIRINGS[0];

  const isCondensed = templateId === 'enhancv_condensed' || templateId === 'enhancv_newcondensed';
  const defaultSizeIdx = isCondensed ? Math.max(0, enh.fontSizeStep - 1) : enh.fontSizeStep;
  const sizeScale = FONT_STEP_SCALES[Math.min(4, Math.max(0, defaultSizeIdx))];
  const lineHeight = LINE_HEIGHT_STEPS[Math.min(2, Math.max(0, enh.lineHeightOption))];
  const sectionGap = MARGIN_GAP_PX[Math.min(4, Math.max(0, enh.marginOption))];
  const pagePad = PAGE_PADDING_PX[Math.min(4, Math.max(0, enh.pageMarginOption))];
  const headerGap = HEADER_EXTRA_PX[Math.min(4, Math.max(0, enh.headerExtraSpacing))];
  const [mainPct, sidePct] = COLUMN_WIDTH_RATIOS[Math.min(3, Math.max(0, enh.columnLayoutOption))];

  const primary = enh.primaryColor || '#0f172a';
  const secondary = enh.secondaryColor || '#1E90FF';

  const isTwoColumn = [
    'enhancv_double',
    'enhancv_elegant',
    'enhancv_newcondensed',
    'enhancv_polished',
    'enhancv_stockholm',
    'enhancv_double_colored',
    'enhancv_flipped_modern',
    'enhancv_condensed',
    'enhancv_high_performer',
  ].includes(templateId);

  const isCenteredHeader = ['enhancv_ivyleague', 'enhancv_crest', 'enhancv_classic'].includes(templateId);
  const isFlipped = templateId === 'enhancv_flipped_modern';
  const isColoredSidebar = templateId === 'enhancv_double_colored';
  const isPolishedBanner = templateId === 'enhancv_polished';
  const isTimeline = templateId === 'enhancv_timeline';
  const isMulticolumn = templateId === 'enhancv_multicolumn';

  const visibleOrder = enh.sectionOrder.filter((k) => !enh.hiddenSections.includes(k));
  const sidebarSet = new Set(enh.sidebarSections);
  const mainSections = isTwoColumn
    ? visibleOrder.filter((k) => !sidebarSet.has(k))
    : visibleOrder;
  const sidebarOrderedSections = isTwoColumn
    ? visibleOrder.filter((k) => sidebarSet.has(k))
    : [];

  const displayName = enh.uppercaseName ? (resume.name || '').toUpperCase() : resume.name || '';
  const contactItems: string[] = [];
  if (enh.showEmail && resume.email) contactItems.push(resume.email);
  if (enh.showPhone && resume.phone) contactItems.push(resume.phone);
  if (enh.showLocation && resume.location) contactItems.push(resume.location);
  if (enh.showLink && resume.linkedinUrl) {
    contactItems.push(resume.linkedinUrl.replace(/^https?:\/\/(www\.)?/, ''));
  }
  if (enh.showLink && resume.portfolioUrl) {
    contactItems.push(resume.portfolioUrl.replace(/^https?:\/\/(www\.)?/, ''));
  }
  if (enh.extraField?.trim()) {
    contactItems.push(enh.extraField.trim());
  }

  const renderSectionHeading = (title: string, onDarkBg = false) => {
    const color = onDarkBg ? '#ffffff' : primary;
    const borderCol = onDarkBg ? 'rgba(255,255,255,0.35)' : secondary;

    if (templateId === 'enhancv_minimal') {
      return (
        <h2
          style={{
            fontFamily: fontPair.headingCss,
            fontSize: `${sizeScale.sectionPx}px`,
            color,
            letterSpacing: '0.12em',
          }}
          className="font-bold uppercase mb-1.5"
        >
          {title}
        </h2>
      );
    }

    if (templateId === 'enhancv_imprint') {
      return (
        <h2
          style={{
            fontFamily: fontPair.headingCss,
            fontSize: `${sizeScale.sectionPx + 1.5}px`,
            color,
            borderBottom: `2px solid ${borderCol}`,
          }}
          className="font-bold tracking-wide pb-0.5 mb-2"
        >
          {title}
        </h2>
      );
    }

    if (templateId === 'enhancv_elegant' || templateId === 'enhancv_crest' || templateId === 'enhancv_classic') {
      return (
        <h2
          style={{
            fontFamily: fontPair.headingCss,
            fontSize: `${sizeScale.sectionPx}px`,
            color,
            borderBottom: `1px solid ${onDarkBg ? 'rgba(255,255,255,0.3)' : '#cbd5e1'}`,
            letterSpacing: '0.09em',
          }}
          className="font-bold uppercase pb-1 mb-2 flex items-center justify-between"
        >
          <span>{title}</span>
          <span
            style={{ backgroundColor: borderCol }}
            className="w-6 h-0.5 inline-block rounded-full"
          />
        </h2>
      );
    }

    return (
      <h2
        style={{
          fontFamily: fontPair.headingCss,
          fontSize: `${sizeScale.sectionPx}px`,
          color,
          borderBottom: `2px solid ${borderCol}`,
          letterSpacing: '0.08em',
        }}
        className="font-bold uppercase pb-0.5 mb-2"
      >
        {title}
      </h2>
    );
  };

  const renderSectionContent = (key: EnhancvSectionKey, onDarkBg = false) => {
    const title = enh.sectionTitles[key] || key.toUpperCase();
    const textMain = onDarkBg ? 'rgba(255,255,255,0.92)' : '#1e293b';
    const textMuted = onDarkBg ? 'rgba(255,255,255,0.75)' : '#64748b';
    const accentText = onDarkBg ? '#ffffff' : secondary;
    const headingText = onDarkBg ? '#ffffff' : primary;

    switch (key) {
      case 'summary': {
        if (!resume.summary?.trim()) return null;
        return (
          <section key="summary">
            {enh.summaryShowTitle && renderSectionHeading(title, onDarkBg)}
            <p
              style={{
                fontSize: `${sizeScale.bodyPx}px`,
                lineHeight,
                color: textMain,
              }}
            >
              {resume.summary}
            </p>
          </section>
        );
      }

      case 'experience': {
        if (!resume.experience || resume.experience.length === 0) return null;
        return (
          <section key="experience">
            {renderSectionHeading(title, onDarkBg)}
            <div
              className="space-y-2.5"
              style={
                isTimeline
                  ? {
                      borderLeft: `2px solid ${secondary}`,
                      paddingLeft: '14px',
                      marginLeft: '4px',
                    }
                  : undefined
              }
            >
              {resume.experience.map((exp, idx) => {
                const startFmt = formatEnhancvDate(exp.startDate, enh.isMonthName);
                const endFmt = formatEnhancvDate(exp.endDate, enh.isMonthName);
                const dateRangeText = [startFmt, endFmt].filter(Boolean).join(' – ');

                return (
                  <div key={exp.id || idx} className="relative">
                    {isTimeline && (
                      <span
                        style={{
                          backgroundColor: secondary,
                          border: '2px solid #ffffff',
                        }}
                        className="w-2.5 h-2.5 rounded-full absolute -left-[20px] top-1 shadow-sm"
                      />
                    )}
                    <div className="flex items-baseline justify-between gap-2 flex-wrap">
                      <h3
                        style={{
                          fontFamily: fontPair.headingCss,
                          fontSize: `${sizeScale.rolePx}px`,
                          color: headingText,
                        }}
                        className="font-bold leading-snug"
                      >
                        {exp.role}
                      </h3>
                      {enh.experienceShowDateRange && dateRangeText && (
                        <span
                          style={{ fontSize: `${sizeScale.metaPx}px`, color: textMuted }}
                          className="font-medium shrink-0"
                        >
                          {dateRangeText}
                        </span>
                      )}
                    </div>
                    <div className="flex items-baseline justify-between gap-2 mb-1">
                      <span
                        style={{
                          fontSize: `${sizeScale.metaPx + 0.5}px`,
                          color: accentText,
                        }}
                        className="font-semibold"
                      >
                        {exp.company}
                      </span>
                      {enh.experienceShowLocation && exp.location && (
                        <span
                          style={{ fontSize: `${sizeScale.metaPx}px`, color: textMuted }}
                          className="shrink-0"
                        >
                          {exp.location}
                        </span>
                      )}
                    </div>
                    <ul className="space-y-1 pl-3.5 list-disc">
                      {(exp.bullets || []).map((b, bIdx) => (
                        <li
                          key={bIdx}
                          style={{
                            fontSize: `${sizeScale.bodyPx}px`,
                            lineHeight,
                            color: textMain,
                          }}
                        >
                          {renderFormattedBullet(b)}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        );
      }

      case 'projects': {
        if (!resume.projects || resume.projects.length === 0) return null;
        return (
          <section key="projects">
            {renderSectionHeading(title, onDarkBg)}
            <div className="space-y-2">
              {resume.projects.map((proj, pIdx) => (
                <div key={proj.id || pIdx}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      style={{
                        fontFamily: fontPair.headingCss,
                        fontSize: `${sizeScale.rolePx - 0.3}px`,
                        color: headingText,
                      }}
                      className="font-bold"
                    >
                      {proj.title}
                    </span>
                    {proj.role && (
                      <span
                        style={{ fontSize: `${sizeScale.metaPx}px`, color: accentText }}
                        className="font-medium"
                      >
                        {proj.role}
                      </span>
                    )}
                  </div>
                  <ul className="space-y-0.5 pl-3.5 list-disc mt-0.5">
                    {(proj.bullets || []).map((b, bIdx) => (
                      <li
                        key={bIdx}
                        style={{
                          fontSize: `${sizeScale.bodyPx}px`,
                          lineHeight,
                          color: textMain,
                        }}
                      >
                        {renderFormattedBullet(b)}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        );
      }

      case 'skills': {
        if (!resume.skills || resume.skills.length === 0) return null;
        return (
          <section key="skills">
            {renderSectionHeading(title, onDarkBg)}
            {enh.skillsLayoutMode === 'tags' ? (
              <div className="space-y-2">
                {resume.skills.map((cat, cIdx) => (
                  <div key={cIdx}>
                    <div
                      style={{ fontSize: `${sizeScale.metaPx}px`, color: accentText }}
                      className="font-bold uppercase tracking-wide mb-1"
                    >
                      {cat.category}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(cat.skills || []).map((skill, sIdx) => (
                        <span
                          key={sIdx}
                          style={{
                            fontSize: `${sizeScale.metaPx}px`,
                            color: onDarkBg ? '#ffffff' : '#0f172a',
                            backgroundColor: onDarkBg ? 'rgba(255,255,255,0.14)' : '#f8fafc',
                            border: enh.skillsSurroundingBorder
                              ? `1px solid ${onDarkBg ? 'rgba(255,255,255,0.45)' : secondary}`
                              : `1px solid ${onDarkBg ? 'rgba(255,255,255,0.2)' : '#e2e8f0'}`,
                          }}
                          className="px-1.5 py-0.5 rounded text-[9.5px] font-medium"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : enh.skillsLayoutMode === 'bullets' ? (
              <ul
                className={`space-y-1 ${enh.skillsShowBulletMarker ? 'list-disc pl-3.5' : 'list-none pl-0'}`}
              >
                {resume.skills.map((cat, cIdx) => (
                  <li
                    key={cIdx}
                    style={{ fontSize: `${sizeScale.bodyPx}px`, lineHeight, color: textMain }}
                  >
                    <strong style={{ color: headingText }}>{cat.category}:</strong>{' '}
                    {(cat.skills || []).join(', ')}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="space-y-1">
                {resume.skills.map((cat, cIdx) => (
                  <div
                    key={cIdx}
                    style={{ fontSize: `${sizeScale.bodyPx}px`, lineHeight, color: textMain }}
                  >
                    <strong style={{ color: headingText }}>{cat.category}:</strong>{' '}
                    {(cat.skills || []).join(' • ')}
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      }

      case 'education': {
        if (!resume.education || resume.education.length === 0) return null;
        return (
          <section key="education">
            {renderSectionHeading(title, onDarkBg)}
            <div className="space-y-2">
              {resume.education.map((edu, eIdx) => (
                <div key={edu.id || eIdx}>
                  <div className="flex items-baseline justify-between gap-2">
                    <div
                      style={{
                        fontFamily: fontPair.headingCss,
                        fontSize: `${sizeScale.rolePx - 0.4}px`,
                        color: headingText,
                      }}
                      className="font-bold"
                    >
                      {edu.degree}
                      {edu.fieldOfStudy ? ` in ${edu.fieldOfStudy}` : ''}
                    </div>
                    {enh.educationShowDateRange && edu.graduationYear && (
                      <span
                        style={{ fontSize: `${sizeScale.metaPx}px`, color: textMuted }}
                        className="shrink-0"
                      >
                        {edu.graduationYear}
                      </span>
                    )}
                  </div>
                  <div
                    style={{ fontSize: `${sizeScale.bodyPx}px`, color: accentText }}
                    className="font-medium"
                  >
                    {edu.institution}
                  </div>
                  {enh.educationShowGpa && edu.honors && (
                    <div style={{ fontSize: `${sizeScale.metaPx}px`, color: textMuted }}>
                      {edu.honors}
                    </div>
                  )}
                  {enh.educationShowLocation && resume.location && templateId === 'enhancv_ivyleague' && (
                    <div style={{ fontSize: `${sizeScale.metaPx}px`, color: textMuted }}>
                      {resume.location}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      }

      case 'certifications': {
        if (!resume.certifications || resume.certifications.length === 0) return null;
        return (
          <section key="certifications">
            {renderSectionHeading(title, onDarkBg)}
            <div className="space-y-1.5">
              {resume.certifications.map((cert, cIdx) => (
                <div key={cert.id || cIdx} style={{ fontSize: `${sizeScale.bodyPx}px`, lineHeight, color: textMain }}>
                  <div className="font-semibold" style={{ color: headingText }}>
                    {cert.name}
                  </div>
                  <div style={{ fontSize: `${sizeScale.metaPx}px`, color: textMuted }}>
                    {[cert.issuer, cert.year].filter(Boolean).join(' • ')}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      }

      default:
        return null;
    }
  };

  // Top Header Block
  const renderHeader = () => {
    const headline = enh.headerTitle?.trim() || resume.experience?.[0]?.role || '';
    const monogram =
      enh.photoStyle !== 'none' ? (
        <div
          style={{
            backgroundColor: secondary,
            color: '#ffffff',
            fontFamily: fontPair.headingCss,
          }}
          className={`w-12 h-12 flex items-center justify-center font-bold text-base shrink-0 shadow-sm ${
            enh.photoStyle === 'round' ? 'rounded-full' : 'rounded-lg'
          }`}
        >
          {getInitials(resume.name)}
        </div>
      ) : null;

    if (isPolishedBanner) {
      return (
        <header
          style={{
            backgroundColor: primary,
            color: '#ffffff',
            padding: `${Math.max(18, pagePad * 0.75)}px ${pagePad}px`,
            marginBottom: `${sectionGap + headerGap}px`,
          }}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h1
                style={{ fontFamily: fontPair.headingCss, fontSize: `${sizeScale.namePx}px` }}
                className="font-bold tracking-tight leading-tight text-white"
              >
                {displayName}
              </h1>
              {enh.showTitle && headline && (
                <p
                  style={{ fontSize: `${sizeScale.rolePx + 0.5}px`, color: '#cbd5e1' }}
                  className="font-medium mt-0.5"
                >
                  {headline}
                </p>
              )}
              {contactItems.length > 0 && (
                <div
                  style={{ fontSize: `${sizeScale.metaPx}px`, color: '#e2e8f0' }}
                  className="flex flex-wrap gap-x-2.5 gap-y-1 mt-2"
                >
                  {contactItems.map((item, idx) => (
                    <span key={idx}>
                      {idx > 0 ? '• ' : ''}
                      {item}
                    </span>
                  ))}
                </div>
              )}
            </div>
            {monogram}
          </div>
        </header>
      );
    }

    return (
      <header
        style={{
          marginBottom: `${sectionGap + headerGap}px`,
          paddingBottom: '10px',
          borderBottom:
            templateId === 'enhancv_minimal'
              ? '1px solid #e2e8f0'
              : templateId === 'enhancv_imprint'
              ? `3px solid ${primary}`
              : `2px solid ${secondary}`,
        }}
        className={isCenteredHeader ? 'text-center' : 'text-left'}
      >
        <div
          className={`flex items-center gap-4 ${
            isCenteredHeader ? 'flex-col justify-center' : 'justify-between'
          }`}
        >
          {templateId === 'enhancv_crest' && enh.photoStyle === 'none' && (
            <div
              style={{
                border: `1.5px solid ${primary}`,
                color: primary,
                fontFamily: fontPair.headingCss,
              }}
              className="px-2.5 py-0.5 text-[10px] font-bold tracking-widest uppercase rounded-sm"
            >
              {getInitials(resume.name)}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <h1
              style={{
                fontFamily: fontPair.headingCss,
                fontSize: `${sizeScale.namePx}px`,
                color: primary,
              }}
              className="font-bold tracking-tight leading-tight"
            >
              {displayName}
            </h1>
            {enh.showTitle && headline && (
              <p
                style={{
                  fontFamily: fontPair.headingCss,
                  fontSize: `${sizeScale.rolePx + 0.8}px`,
                  color: secondary,
                }}
                className="font-semibold mt-0.5"
              >
                {headline}
              </p>
            )}
            {contactItems.length > 0 && (
              <div
                style={{ fontSize: `${sizeScale.metaPx}px`, color: '#475569' }}
                className={`flex flex-wrap gap-x-2.5 gap-y-0.5 mt-1.5 ${
                  isCenteredHeader ? 'justify-center' : 'justify-start'
                }`}
              >
                {contactItems.map((item, idx) => (
                  <span key={idx}>
                    {idx > 0 ? '• ' : ''}
                    {item}
                  </span>
                ))}
              </div>
            )}
          </div>

          {monogram}
        </div>
      </header>
    );
  };

  return (
    <div
      id="resume-document-root"
      style={{
        fontFamily: fontPair.bodyCss,
        padding: isPolishedBanner || isColoredSidebar ? 0 : `${pagePad}px`,
        color: '#0f172a',
      }}
      className="bg-white w-full max-w-[816px] min-h-[1056px] mx-auto overflow-hidden"
    >
      {/* Top highlight strip for High Performer */}
      {templateId === 'enhancv_high_performer' && (
        <div style={{ backgroundColor: secondary, height: '6px', width: '100%' }} />
      )}

      {isColoredSidebar ? (
        <div className="flex min-h-[1056px]">
          {/* Colored Left Sidebar */}
          <aside
            style={{
              width: `${sidePct}%`,
              backgroundColor: primary,
              color: '#ffffff',
              padding: `${pagePad}px ${Math.max(16, Math.round(pagePad * 0.72))}px`,
            }}
            className="shrink-0 flex flex-col"
          >
            {enh.photoStyle !== 'none' && (
              <div
                style={{ backgroundColor: secondary, fontFamily: fontPair.headingCss }}
                className={`w-14 h-14 flex items-center justify-center text-white font-bold text-lg mb-3 ${
                  enh.photoStyle === 'round' ? 'rounded-full' : 'rounded-lg'
                }`}
              >
                {getInitials(resume.name)}
              </div>
            )}
            <h1
              style={{ fontFamily: fontPair.headingCss, fontSize: `${Math.max(17, sizeScale.namePx - 2)}px` }}
              className="font-bold text-white leading-tight"
            >
              {displayName}
            </h1>
            {enh.showTitle && (enh.headerTitle || resume.experience?.[0]?.role) && (
              <p style={{ fontSize: `${sizeScale.bodyPx + 0.5}px`, color: '#bfdbfe' }} className="font-medium mt-1">
                {enh.headerTitle || resume.experience?.[0]?.role}
              </p>
            )}
            {contactItems.length > 0 && (
              <div
                style={{ fontSize: `${sizeScale.metaPx}px`, color: 'rgba(255,255,255,0.85)' }}
                className="space-y-1 mt-3 pb-3 border-b border-white/20"
              >
                {contactItems.map((c, idx) => (
                  <div key={idx} className="truncate">
                    {c}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-col" style={{ gap: `${sectionGap}px` }}>
              {sidebarOrderedSections.map((key) => renderSectionContent(key, true))}
            </div>
          </aside>

          {/* Main Light Column */}
          <div
            style={{
              width: `${mainPct}%`,
              padding: `${pagePad}px`,
              gap: `${sectionGap}px`,
            }}
            className="flex flex-col"
          >
            {mainSections.map((key) => renderSectionContent(key, false))}
          </div>
        </div>
      ) : (
        <div
          style={
            isPolishedBanner
              ? undefined
              : templateId === 'enhancv_high_performer'
              ? { padding: `${pagePad}px` }
              : undefined
          }
        >
          {renderHeader()}

          <div style={isPolishedBanner ? { padding: `0 ${pagePad}px ${pagePad}px` } : undefined}>
            {isTwoColumn ? (
              <div
                className={`flex items-start gap-6 ${isFlipped ? 'flex-row-reverse' : 'flex-row'}`}
              >
                <div style={{ width: `${mainPct}%`, gap: `${sectionGap}px` }} className="flex flex-col min-w-0">
                  {mainSections.map((key) => renderSectionContent(key, false))}
                </div>
                <div style={{ width: `${sidePct}%`, gap: `${sectionGap}px` }} className="flex flex-col min-w-0">
                  {sidebarOrderedSections.map((key) => renderSectionContent(key, false))}
                </div>
              </div>
            ) : isMulticolumn ? (
              <div className="flex flex-col" style={{ gap: `${sectionGap}px` }}>
                {visibleOrder
                  .filter((k) => k === 'summary' || k === 'experience')
                  .map((k) => renderSectionContent(k, false))}
                <div
                  className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200"
                >
                  {visibleOrder
                    .filter((k) => k !== 'summary' && k !== 'experience')
                    .map((k) => (
                      <div key={k} className="min-w-0">
                        {renderSectionContent(k, false)}
                      </div>
                    ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col" style={{ gap: `${sectionGap}px` }}>
                {visibleOrder.map((key) => renderSectionContent(key, false))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
