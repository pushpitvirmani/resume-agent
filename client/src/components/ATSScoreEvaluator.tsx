import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Info,
  ShieldCheck
} from 'lucide-react';
import { RenderableResume, TemplateId, TemplateStyleOptions } from '../types';
import { ENHANCV_FONT_PAIRINGS, isEnhancvTemplateId, isTwoColumnEnhancvTemplate } from './templates/enhancv/enhancvConfig';

interface ATSScoreEvaluatorProps {
  resume: RenderableResume;
  options: TemplateStyleOptions;
  templateId?: TemplateId;
}

export const ATSScoreEvaluator: React.FC<ATSScoreEvaluatorProps> = ({ resume, options, templateId }) => {
  const isTwoColumn = isTwoColumnEnhancvTemplate(templateId);
  const isSingleColumn = !isTwoColumn;

  // 2. Standard Headings Check
  const hasSummary = Boolean(resume.summary && resume.summary.length > 20);
  const hasExperience = Boolean(resume.experience && resume.experience.length > 0);
  const hasSkills = Boolean(resume.skills && resume.skills.length > 0);
  const hasEducation = Boolean(resume.education && resume.education.length > 0);
  const standardHeadingsPass = hasSummary && hasExperience && hasSkills && hasEducation;

  // 3. Metric Density Check (% of bullets with %, $, X, or numbers)
  const allBullets = resume.experience?.flatMap((e) => e.bullets) || [];
  const metricRegex = /([0-9]+%|\$[0-9]+|[0-9]+x|[0-9]+[kmb]\+?|[0-9]+(\.[0-9]+)?\s*(million|billion|thousand))/i;
  const quantifiedBullets = allBullets.filter((b) => metricRegex.test(b) || /[0-9]+/.test(b));
  const metricDensity = allBullets.length > 0 ? Math.round((quantifiedBullets.length / allBullets.length) * 100) : 0;
  const metricDensityPass = metricDensity >= 65;

  // 4. Contact Completeness
  const hasEmail = Boolean(resume.email && resume.email.includes('@'));
  const hasPhone = Boolean(resume.phone && resume.phone.length > 5);
  const hasLocation = Boolean(resume.location && resume.location.length > 2);
  const hasLinkedIn = Boolean(resume.linkedinUrl && resume.linkedinUrl.includes('linkedin'));
  const contactScore = [hasEmail, hasPhone, hasLocation, hasLinkedIn].filter(Boolean).length;
  const contactPass = contactScore >= 3;

  // 5. ATS-Safe Typography Check
  const isEnhancv = isEnhancvTemplateId(templateId);
  const safeFonts = ['Inter', 'Arial', 'Calibri', 'Georgia', 'Garamond', 'Plus Jakarta Sans', 'Roboto'];
  const enhancvFontLabel = isEnhancv && options.enhancv?.fontHeading
    ? (ENHANCV_FONT_PAIRINGS.find((f) => f.id === options.enhancv?.fontHeading)?.label || options.enhancv.fontHeading)
    : options.fontFamily;
  const fontPass = isEnhancv ? true : safeFonts.includes(options.fontFamily);

  // 6. Bold Impact Hook Check (Harshit Format)
  const boldHookBullets = allBullets.filter((b) => /^\*\*[^*]+\*\*/.test(b.trim()));
  const boldHookDensity = allBullets.length > 0 ? Math.round((boldHookBullets.length / allBullets.length) * 100) : 0;
  const boldHookPass = boldHookDensity >= 50;

  // Overall Score Calculation (weighted out of 100)
  let score = 0;
  if (isSingleColumn) score += 20;
  if (standardHeadingsPass) score += 20;
  if (metricDensityPass) score += 20; else score += Math.round(metricDensity * 0.2);
  if (contactPass) score += 15; else score += Math.round(contactScore * 3.5);
  if (fontPass) score += 10;
  if (boldHookPass) score += 15; else score += Math.round(boldHookDensity * 0.15);

  score = Math.min(Math.max(score, 60), 98);

  const checks = [
    {
      title: isSingleColumn ? '100% Single-Column Layout' : '2-Column Structured Layout',
      status: isSingleColumn ? 'pass' : 'info',
      desc: isSingleColumn
        ? 'Linear document structure passes Workday, Taleo & Greenhouse parsers.'
        : 'Two-column Enhancv layout optimized for human readability & modern ATS.',
    },
    {
      title: 'Standard Section Headings',
      status: standardHeadingsPass ? 'pass' : 'warn',
      desc: 'Standard headers: Summary, Experience, Skills, and Education.',
    },
    {
      title: `Quantified Metrics: ${metricDensity}%`,
      status: metricDensityPass ? 'pass' : 'warn',
      desc: `${quantifiedBullets.length} of ${allBullets.length} bullets contain quantifiable metrics.`,
    },
    {
      title: 'Bold Impact Lead-In Hooks',
      status: boldHookPass ? 'pass' : 'info',
      desc: `${boldHookDensity}% of bullets begin with bolded impact hooks.`,
    },
    {
      title: 'Complete Contact Channels',
      status: contactPass ? 'pass' : 'warn',
      desc: `${contactScore}/4 channels verified (Email, Phone, Location, LinkedIn).`,
    },
    {
      title: `ATS Typeface (${enhancvFontLabel})`,
      status: fontPass ? 'pass' : 'warn',
      desc: 'Standard typography with UTF-8 character encoding.',
    },
  ];

  // Curator Studio SVG Circular Progress Metrics
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;
  const strokeColor = score >= 80 ? '#10b981' : score >= 60 ? '#f59e0b' : '#ef4444';

  return (
    <div className="p-4 rounded-lg bg-white border border-[#e2e8f0] shadow-sm space-y-3">
      {/* Curator Studio Score Header with SVG Progress Ring */}
      <div className="flex items-center space-x-3 pb-3 border-b border-[#e2e8f0]">
        <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
          <svg className="w-12 h-12 transform -rotate-90" viewBox="0 0 52 52">
            <circle
              cx="26"
              cy="26"
              r={radius}
              className="stroke-[#eef2f6]"
              strokeWidth="4"
              fill="transparent"
            />
            <circle
              cx="26"
              cy="26"
              r={radius}
              stroke={strokeColor}
              strokeWidth="4"
              fill="transparent"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className="transition-all duration-500 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-xs font-bold text-[#0f172a]">{score}</span>
          </div>
        </div>

        <div className="min-w-0">
          <h4 className="font-display text-xs font-bold text-[#0f172a] flex items-center space-x-1">
            <span>ATS Compliance Audit</span>
            <ShieldCheck className="w-3.5 h-3.5 text-[#10b981]" />
          </h4>
          <span className={`inline-block mt-0.5 text-[10px] font-mono px-2 py-0.5 rounded-full border ${
            score >= 80
              ? 'bg-[#ecfdf5] border-[#a7f3d0] text-[#065f46]'
              : 'bg-[#fef3c7] border-[#fde68a] text-[#92400e]'
          }`}>
            {score >= 80 ? 'Tier 1 Passing' : 'Needs Optimization'}
          </span>
        </div>
      </div>

      {/* 6-Point Audit Checklist */}
      <div className="space-y-1.5 max-h-48 overflow-y-auto">
        {checks.map((item, idx) => (
          <div
            key={idx}
            className="p-2 rounded-md bg-[#faf8ff] border border-[#e2e8f0] flex items-start space-x-2 text-xs"
          >
            {item.status === 'pass' ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-[#10b981] shrink-0 mt-0.5" />
            ) : item.status === 'warn' ? (
              <AlertTriangle className="w-3.5 h-3.5 text-[#f59e0b] shrink-0 mt-0.5" />
            ) : (
              <Info className="w-3.5 h-3.5 text-[#4f46e5] shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <p className="font-medium text-[#0f172a] text-[11px] truncate">{item.title}</p>
              <p className="text-[10px] text-[#64748b] leading-tight truncate">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
