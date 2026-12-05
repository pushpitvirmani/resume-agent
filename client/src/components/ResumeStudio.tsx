import React, { useEffect, useState, useRef, useLayoutEffect } from 'react';
import {
  Layers,
  Palette,
  Type,
  Maximize2,
  ZoomIn,
  ZoomOut,
  FileCheck2,
  ArrowLeft,
  ArrowRight,
  Download,
  Briefcase,
  User,
  Sliders,
  Sparkles,
  Loader2,
  Printer,
  AlertTriangle,
  CheckCircle2,
  Scissors,
  Edit3,
  Minimize2,
  Info,
  ChevronRight,
  RefreshCw,
  FolderOpen,
  Save
} from 'lucide-react';
import { api } from '../services/api';
import {
  ResumeProfile,
  JobItem,
  TailoredResumeItem,
  TailoredContent,
  RenderableResume,
  TemplateId,
  TemplateMetadata,
  TemplateStyleOptions,
  ResumeStyling,
  ProfileItem
} from '../types';
import { ResumeDocument, TEMPLATES_CATALOG } from './templates';
import {
  getResolvedEnhancvOptions,
  isEnhancvTemplateId,
} from './templates/enhancv/enhancvConfig';
import { EnhancvControlsPanel } from './EnhancvControlsPanel';
import { ATSScoreEvaluator } from './ATSScoreEvaluator';
import { ProfileModal } from './ProfileModal';
import { RichBulletEditor } from './RichBulletEditor';
import { resolveResumeStudioFetchPlan } from '../utils/journeyState';

// Standard 1-page Letter height at 96 DPI: 11in * 96px = 1056px
const PAGE_MAX_HEIGHT_PX = 1056;

interface ResumeStudioProps {
  preselectedJobId?: string | null;
  onConsumePreselectedJob?: () => void;
  activeProfileId?: string;
  onProfileChange?: (id: string) => void;
  onBackStep?: () => void;
}

export const ResumeStudio: React.FC<ResumeStudioProps> = ({
  preselectedJobId,
  onConsumePreselectedJob,
  activeProfileId: controlledProfileId,
  onProfileChange,
  onBackStep,
}) => {
  // Profiles state
  const [profiles, setProfiles] = useState<ProfileItem[]>([]);
  const [internalProfileId, setInternalProfileId] = useState<string>('default');
  const activeProfileId = controlledProfileId ?? internalProfileId;
  const setActiveProfileId = (id: string) => {
    setInternalProfileId(id);
    onProfileChange?.(id);
  };
  const [showProfileModal, setShowProfileModal] = useState<boolean>(false);
  const fetchSeqRef = useRef<number>(0);
  const lastLoadedProfileRef = useRef<string | null>(null);
  const explicitProfileSwitchRef = useRef<boolean>(false);

  // Resume data state
  const [masterResume, setMasterResume] = useState<ResumeProfile | null>(null);
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [selectedSource, setSelectedSource] = useState<'master' | string>('master');
  const [currentTailored, setCurrentTailored] = useState<TailoredResumeItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Template customizer state
  const [templateId, setTemplateId] = useState<TemplateId>('harshit');
  const [options, setOptions] = useState<TemplateStyleOptions>({
    fontFamily: 'Inter',
    fontSize: 'standard',
    spacing: 'standard',
    accentColor: '#0f172a',
  });

  // On-demand Enhancv templates state (loaded strictly on click of "Load more templates" or hydrating saved Enhancv resume)
  const [enhancvTemplates, setEnhancvTemplates] = useState<TemplateMetadata[]>([]);
  const [enhancvLoaded, setEnhancvLoaded] = useState<boolean>(false);
  const [loadingEnhancv, setLoadingEnhancv] = useState<boolean>(false);

  const handleLoadMoreTemplates = async () => {
    if (enhancvLoaded || loadingEnhancv) return;
    try {
      setLoadingEnhancv(true);
      const mod = await import('./templates/enhancv/EnhancvTemplates');
      setEnhancvTemplates(mod.ENHANCV_TEMPLATES_CATALOG);
      setEnhancvLoaded(true);
    } catch (err) {
      console.error('Failed to load Enhancv templates:', err);
    } finally {
      setLoadingEnhancv(false);
    }
  };

  useEffect(() => {
    if (isEnhancvTemplateId(templateId) && !enhancvLoaded) {
      handleLoadMoreTemplates();
    }
  }, [templateId, enhancvLoaded]);

  const handleExportDocx = async () => {
    if (!renderable) return;
    try {
      setExportingDocx(true);
      const styling = { templateId, options };
      if (selectedSource !== 'master') {
        await api.exportDocx({ jobId: selectedSource, profileId: activeProfileId, styling });
      } else {
        await api.exportDocx({ resumeData: renderable, profileId: activeProfileId, styling });
      }
    } catch (err: any) {
      alert(`Export failed: ${err.message || 'Error generating DOCX'}`);
    } finally {
      setExportingDocx(false);
    }
  };

  const handleExportPdf = async () => {
    if (!renderable) return;
    try {
      setExportingPdf(true);
      const styling = { templateId, options };
      if (selectedSource !== 'master') {
        await api.exportPdf({ jobId: selectedSource, profileId: activeProfileId, styling });
      } else {
        await api.exportPdf({ resumeData: renderable, profileId: activeProfileId, styling });
      }
    } catch (err: any) {
      alert(`PDF Export failed: ${err.message || 'Error generating PDF'}`);
    } finally {
      setExportingPdf(false);
    }
  };

  const [zoomLevel, setZoomLevel] = useState<number>(95);
  const [autoFitOnePage, setAutoFitOnePage] = useState<boolean>(true);

  // 1-Page height measurement & overflow diagnostics
  const resumeContainerRef = useRef<HTMLDivElement>(null);
  const [measuredHeight, setMeasuredHeight] = useState<number>(0);
  const [isOverflowing, setIsOverflowing] = useState<boolean>(false);
  const [overflowPx, setOverflowPx] = useState<number>(0);

  // Word Bolding / Inline Content Editor Modal
  const [showBulletEditor, setShowBulletEditor] = useState<boolean>(false);
  const [editingExperienceIndex, setEditingExperienceIndex] = useState<number>(0);

  // In-Memory Visual Changes & Save State (Changes persist ONLY on clicking Save)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const [savingStudio, setSavingStudio] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Load profiles on mount
  const loadProfiles = async () => {
    try {
      const list = await api.getProfiles();
      setProfiles(list);
      if (!list.some((p) => p.id === activeProfileId)) {
        const defaultProf = list.find((p) => p.isDefault) || list[0];
        if (defaultProf) {
          setActiveProfileId(defaultProf.id);
        }
      }
    } catch (err) {
      console.error('Failed to load profiles:', err);
    }
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  // Fetch master resume and jobs for the active profile (race-safe)
  const fetchResumeData = async (targetProfileId: string, preserveTailoredJobId?: string | null) => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    try {
      const [res, jobsList] = await Promise.all([
        api.getResume(targetProfileId),
        api.getJobs(),
      ]);
      if (seq !== fetchSeqRef.current) return;

      setMasterResume(res);
      setJobs(jobsList);

      if (preserveTailoredJobId) {
        const tRes = await api.getTailoredResumeByJob(preserveTailoredJobId).catch(() => null);
        if (seq !== fetchSeqRef.current) return;
        onConsumePreselectedJob?.();
        if (tRes?.ok && tRes.tailoredResume) {
          setSelectedSource(preserveTailoredJobId);
          setCurrentTailored(tRes.tailoredResume);
          const tailoredStyling = tRes.tailoredResume.content?.styling;
          if (tailoredStyling?.templateId) {
            setTemplateId(tailoredStyling.templateId);
          } else if (res?.styling?.templateId) {
            setTemplateId(res.styling.templateId);
          } else {
            setTemplateId('harshit');
          }
          if (tailoredStyling?.options) {
            setOptions(tailoredStyling.options);
          } else if (res?.styling?.options) {
            setOptions(res.styling.options);
          } else {
            setOptions({
              fontFamily: 'Inter',
              fontSize: 'standard',
              spacing: 'standard',
              accentColor: '#0f172a',
            });
          }
          setHasUnsavedChanges(false);
          return;
        }
      }

      // Strictly display the selected profile's Master Resume
      setSelectedSource('master');
      setCurrentTailored(null);
      if (res?.styling) {
        if (res.styling.templateId) setTemplateId(res.styling.templateId);
        if (res.styling.options) setOptions(res.styling.options);
      } else {
        setTemplateId('harshit');
        setOptions({
          fontFamily: 'Inter',
          fontSize: 'standard',
          spacing: 'standard',
          accentColor: '#0f172a',
        });
      }
      setHasUnsavedChanges(false);
    } catch (err) {
      console.error('Failed to load resume or jobs:', err);
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!activeProfileId) return;
    const plan = resolveResumeStudioFetchPlan({
      activeProfileId,
      preselectedJobId,
      lastLoadedProfileId: lastLoadedProfileRef.current,
      isExplicitProfileSwitch: explicitProfileSwitchRef.current,
    });
    explicitProfileSwitchRef.current = false;
    if (!plan.shouldFetch) return;
    lastLoadedProfileRef.current = activeProfileId;
    fetchResumeData(activeProfileId, plan.preserveTailoredJobId);
  }, [activeProfileId, preselectedJobId]);

  // Explicit profile switch ALWAYS displays that profile's Master Resume
  const handleSwitchProfile = (newProfileId: string) => {
    explicitProfileSwitchRef.current = true;
    onConsumePreselectedJob?.();
    setSelectedSource('master');
    setCurrentTailored(null);
    setHasUnsavedChanges(false);
    setActiveProfileId(newProfileId);
    if (newProfileId === activeProfileId) {
      explicitProfileSwitchRef.current = false;
      if (masterResume?.styling) {
        if (masterResume.styling.templateId) setTemplateId(masterResume.styling.templateId);
        if (masterResume.styling.options) setOptions(masterResume.styling.options);
      } else {
        setTemplateId('harshit');
        setOptions({
          fontFamily: 'Inter',
          fontSize: 'standard',
          spacing: 'standard',
          accentColor: '#0f172a',
        });
      }
    }
  };

  // Handle source switch (master vs tailored job resume)
  const handleSourceChange = async (val: string) => {
    setSelectedSource(val);
    if (val === 'master') {
      setCurrentTailored(null);
      if (masterResume?.styling) {
        if (masterResume.styling.templateId) setTemplateId(masterResume.styling.templateId);
        if (masterResume.styling.options) setOptions(masterResume.styling.options);
      } else {
        setTemplateId('harshit');
        setOptions({
          fontFamily: 'Inter',
          fontSize: 'standard',
          spacing: 'standard',
          accentColor: '#0f172a',
        });
      }
      setHasUnsavedChanges(false);
    } else {
      try {
        const res = await api.getTailoredResumeByJob(val);
        if (res.ok && res.tailoredResume) {
          setCurrentTailored(res.tailoredResume);
          const tailoredStyling = res.tailoredResume.content?.styling;
          if (tailoredStyling?.templateId) {
            setTemplateId(tailoredStyling.templateId);
          } else if (masterResume?.styling?.templateId) {
            setTemplateId(masterResume.styling.templateId);
          } else {
            setTemplateId('harshit');
          }
          if (tailoredStyling?.options) {
            setOptions(tailoredStyling.options);
          } else if (masterResume?.styling?.options) {
            setOptions(masterResume.styling.options);
          } else {
            setOptions({
              fontFamily: 'Inter',
              fontSize: 'standard',
              spacing: 'standard',
              accentColor: '#0f172a',
            });
          }
          setHasUnsavedChanges(false);
        } else {
          setCurrentTailored(null);
        }
      } catch (err) {
        console.error('Failed to load tailored resume:', err);
      }
    }
  };

  // Convert current state into a unified RenderableResume
  const getRenderableResume = (): RenderableResume | null => {
    if (selectedSource === 'master' || !currentTailored) {
      if (!masterResume) return null;
      return {
        name: masterResume.name || 'Pushpit Virmani',
        email: masterResume.email,
        phone: masterResume.phone,
        location: masterResume.location,
        linkedinUrl: masterResume.linkedinUrl,
        portfolioUrl: masterResume.portfolioUrl,
        summary: masterResume.summary,
        experience: (masterResume.experience || []).map((exp) => ({
          id: exp.id,
          company: exp.company,
          role: exp.role,
          location: exp.location,
          startDate: exp.startDate,
          endDate: exp.endDate,
          bullets: exp.bullets || [],
        })),
        education: (masterResume.education || []).map((edu) => ({
          id: edu.id,
          institution: edu.institution,
          degree: edu.degree,
          fieldOfStudy: edu.fieldOfStudy,
          graduationYear: edu.graduationYear,
          honors: edu.honors,
        })),
        skills: masterResume.skills || [],
        projects: (masterResume.projects || []).map((p) => ({
          id: p.id,
          title: p.title,
          role: p.role,
          tools: p.tools || [],
          link: p.link,
          bullets: p.bullets || [],
        })),
        certifications: masterResume.certifications || [],
      };
    } else {
      const c = currentTailored.content;
      const removedSet = new Set<string>(Array.isArray(c.removedLineIds) ? c.removedLineIds : []);
      const masterExps = masterResume?.experience || [];
      const projectsSource = Array.isArray(c.projects) ? c.projects : (masterResume?.projects || []);
      return {
        name: masterResume?.name || 'Pushpit Virmani',
        email: masterResume?.email || '',
        phone: masterResume?.phone || '',
        location: masterResume?.location || '',
        linkedinUrl: masterResume?.linkedinUrl || '',
        portfolioUrl: masterResume?.portfolioUrl || '',
        summary: removedSet.has('summary') ? '' : (c.summary || masterResume?.summary || ''),
        experience: (c.experience || []).map((exp, idx) => ({
          id: exp.id || String(idx),
          company: exp.company,
          role: exp.role,
          location: exp.location || '',
          startDate: exp.startDate || masterExps[idx]?.startDate || '',
          endDate: exp.endDate || masterExps[idx]?.endDate || '',
          bullets: (exp.bullets || [])
            .map((b, bIdx) => ({
              lineId: typeof b === 'object' && b?.id ? b.id : `exp_${idx}_b_${bIdx}`,
              text: typeof b === 'string' ? b : b.tailored || b.original,
            }))
            .filter((item) => !removedSet.has(item.lineId) && Boolean(item.text))
            .map((item) => item.text),
        })),
        education: (masterResume?.education || []).map((edu) => ({
          id: edu.id,
          institution: edu.institution,
          degree: edu.degree,
          fieldOfStudy: edu.fieldOfStudy,
          graduationYear: edu.graduationYear,
          honors: edu.honors,
        })),
        skills: (c.skills || masterResume?.skills || []).filter(
          (_cat, sIdx) => !removedSet.has(`skill_${sIdx}`)
        ),
        projects: projectsSource.map((p, projIdx) => ({
          id: p.id || String(projIdx),
          title: p.title,
          role: p.role,
          tools: p.tools || [],
          link: p.link,
          bullets: (p.bullets || [])
            .map((b: any, bIdx: number) => ({
              lineId: typeof b === 'object' && b?.id ? b.id : `proj_${projIdx}_b_${bIdx}`,
              text: typeof b === 'string' ? b : b.tailored || b.original,
            }))
            .filter((item: { lineId: string; text: string }) => !removedSet.has(item.lineId) && Boolean(item.text))
            .map((item: { text: string }) => item.text),
        })),
        certifications: masterResume?.certifications || [],
      };
    }
  };

  const renderable = getRenderableResume();

  // Measure container height whenever content, template, or options change
  useLayoutEffect(() => {
    if (resumeContainerRef.current) {
      const scrollH = resumeContainerRef.current.scrollHeight;
      setMeasuredHeight(scrollH);
      const diff = scrollH - PAGE_MAX_HEIGHT_PX;
      if (diff > 8) {
        setIsOverflowing(true);
        setOverflowPx(diff);
      } else {
        setIsOverflowing(false);
        setOverflowPx(0);
      }
    }
  }, [renderable, templateId, options, zoomLevel]);

  // Auto-fit 1-page action: adjust font size and spacing to immediately snap into 1 page
  const handleAutoFitCompact = () => {
    setOptions((prev) => ({
      ...prev,
      fontSize: 'compact',
      spacing: 'compact',
      ...(isEnhancvTemplateId(templateId)
        ? {
            enhancv: {
              ...getResolvedEnhancvOptions(prev, templateId),
              fontSizeStep: 0,
              lineHeightOption: 0,
              marginOption: 0,
              pageMarginOption: 1,
              headerExtraSpacing: 0,
            },
          }
        : {}),
    }));
    setHasUnsavedChanges(true);
  };

  // Ultra-compact action if still overflowing
  const handleUltraCompact = () => {
    setOptions((prev) => ({
      ...prev,
      fontSize: 'compact',
      spacing: 'compact',
    }));
    setTemplateId('compact');
    setHasUnsavedChanges(true);
  };

  // Save bullet changes made in modal back to master resume or current tailored (In-memory visual update only)
  const handleSaveBulletChange = async (expIndex: number, bulletIndex: number, newText: string) => {
    if (!masterResume) return;

    if (selectedSource === 'master') {
      const updatedExp = [...masterResume.experience];
      const updatedBullets = [...updatedExp[expIndex].bullets];
      updatedBullets[bulletIndex] = newText;
      updatedExp[expIndex] = { ...updatedExp[expIndex], bullets: updatedBullets };

      const updatedProfile: ResumeProfile = {
        ...masterResume,
        experience: updatedExp,
      };

      setMasterResume(updatedProfile);
      setHasUnsavedChanges(true);
      setToastMessage('Changes updated in visual resume preview! Click "Save Changes" to persist.');
      setTimeout(() => setToastMessage(null), 4000);
    } else if (currentTailored) {
      const updatedExp = [...currentTailored.content.experience];
      if (updatedExp[expIndex]) {
        const updatedBullets = [...updatedExp[expIndex].bullets];
        const existing = updatedBullets[bulletIndex];
        if (typeof existing === 'string') {
          (updatedBullets as any)[bulletIndex] = newText;
        } else {
          updatedBullets[bulletIndex] = {
            ...existing,
            tailored: newText,
          };
        }
        updatedExp[expIndex] = { ...updatedExp[expIndex], bullets: updatedBullets };

        const updatedContent = {
          ...currentTailored.content,
          experience: updatedExp,
        };

        setCurrentTailored({
          ...currentTailored,
          content: updatedContent,
        });
        setHasUnsavedChanges(true);
        setToastMessage('Changes updated in visual resume preview! Click "Save Changes" to persist.');
        setTimeout(() => setToastMessage(null), 4000);
      }
    }
  };

  // Persist Studio Changes to Database (Only on explicit user Save click)
  const handlePersistStudioChanges = async () => {
    if (!masterResume) return;
    try {
      setSavingStudio(true);
      const currentStyling: ResumeStyling = {
        templateId,
        options,
      };

      if (selectedSource === 'master') {
        const updatedProfile: ResumeProfile = {
          ...masterResume,
          styling: currentStyling,
        };
        const res = await api.updateResume(updatedProfile, activeProfileId);
        setMasterResume(res.profile || updatedProfile);
      } else if (currentTailored) {
        const updatedContent: TailoredContent = {
          ...currentTailored.content,
          styling: currentStyling,
        };
        const res = await api.updateTailoredResume(currentTailored.id, updatedContent);
        if (res?.tailoredResume) {
          setCurrentTailored(res.tailoredResume);
        } else {
          setCurrentTailored({
            ...currentTailored,
            content: updatedContent,
          });
        }
      }
      setHasUnsavedChanges(false);
      setToastMessage('Resume Studio changes and styling saved successfully to database!');
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      alert(`Failed to save changes: ${err.message || 'Error updating resume'}`);
    } finally {
      setSavingStudio(false);
    }
  };

  // Active profile item
  const activeProfile = profiles.find((p) => p.id === activeProfileId);

  // Active template metadata across core + loaded Enhancv catalogs
  const isEnhancvSelected = isEnhancvTemplateId(templateId);
  const allLoadedTemplates = enhancvLoaded ? [...TEMPLATES_CATALOG, ...enhancvTemplates] : TEMPLATES_CATALOG;
  const activeTemplateMeta =
    allLoadedTemplates.find((t) => t.id === templateId) || TEMPLATES_CATALOG[0];

  return (
    <div className="flex flex-col h-full bg-[#faf8ff] text-[#0f172a] overflow-hidden relative">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 bg-[#ecfdf5] border border-[#a7f3d0] text-[#065f46] px-4 py-2.5 rounded-lg shadow-curator-float flex items-center gap-2 text-xs font-mono font-medium animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-[#10b981]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Studio Control Bar */}
      <header className="px-5 py-3 bg-white border-b border-[#e2e8f0] flex flex-wrap items-center justify-between gap-4 z-20">
        <div className="flex items-center gap-3">
          {onBackStep && (
            <button
              type="button"
              onClick={onBackStep}
              className="curator-btn-ghost px-2.5 py-1.5 text-xs gap-1"
              title="Back to Step 3: Tailor & Review"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Tailor</span>
            </button>
          )}
          <div className="p-2 bg-gradient-to-br from-[#4f46e5] to-[#8b5cf6] rounded-lg shadow-md shadow-indigo-500/20">
            <Layers className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-base font-bold text-[#0f172a] tracking-tight">Curator Studio Workstation</h1>
              <span className="px-2 py-0.5 text-xs font-mono font-semibold rounded-full bg-indigo-50 text-[#4f46e5] border border-indigo-200">
                10 Pro Templates
              </span>
            </div>
            <p className="text-xs text-[#64748b]">
              Tactile paper canvas • Strict 1-page formatting • ATS-compliant linear structure
            </p>
          </div>
        </div>

        {/* Profile Selector Dropdown + Manage Modal & Source Picker */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Active Profile Selector + Manage Button */}
          <div className="flex items-center bg-[#faf8ff] rounded-lg border border-[#e2e8f0] shadow-sm overflow-hidden">
            <div className="flex items-center gap-1.5 pl-2.5 pr-1 py-1.5">
              <User className="w-3.5 h-3.5 text-[#4f46e5] shrink-0" />
              <span className="text-xs text-[#64748b] font-medium">Profile:</span>
              <select
                value={activeProfileId}
                onChange={(e) => handleSwitchProfile(e.target.value)}
                className="bg-transparent text-xs font-semibold text-[#0f172a] focus:outline-none cursor-pointer max-w-[180px] truncate pr-1"
                title="Switch profile to display that profile's specific Master Resume"
              >
                {profiles.length === 0 ? (
                  <option value="default" className="bg-white text-[#0f172a]">
                    Pushpit Virmani (Default)
                  </option>
                ) : (
                  profiles.map((p) => (
                    <option key={p.id} value={p.id} className="bg-white text-[#0f172a]">
                      {p.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="px-2.5 py-1.5 border-l border-[#e2e8f0] hover:bg-white text-[11px] font-semibold text-[#4f46e5] flex items-center gap-1 transition-colors"
              title="Create or delete profiles"
            >
              <span>Manage</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>

          {/* Resume Version Selector */}
          <div className="flex items-center gap-2 bg-[#faf8ff] px-2.5 py-1.5 rounded-lg border border-[#e2e8f0]">
            <Briefcase className="w-3.5 h-3.5 text-[#64748b]" />
            <select
              value={selectedSource}
              onChange={(e) => handleSourceChange(e.target.value)}
              className="bg-transparent text-xs text-[#0f172a] font-medium focus:outline-none cursor-pointer pr-1 max-w-[240px] truncate"
            >
              <option value="master" className="bg-white text-[#0f172a]">
                {activeProfile ? `${activeProfile.name} — Master Resume` : 'Master Resume (Default)'}
              </option>
              {jobs
                .filter((j) => j.status === 'tailoring' || j.status === 'applied' || j.id === selectedSource)
                .map((j) => (
                  <option key={j.id} value={j.id} className="bg-white text-[#0f172a]">
                    Tailored: {j.company} - {j.title}
                  </option>
                ))}
            </select>
          </div>

          {/* Format & Bold Content Button */}
          <button
            onClick={() => setShowBulletEditor(true)}
            className="curator-btn-secondary px-3 py-1.5 text-xs text-[#4f46e5] border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50 gap-1.5"
            title="Select specific words or metrics to bold (Ctrl+B) and add impact hooks"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#4f46e5]" />
            <span>Format & Bold Words</span>
          </button>

          {/* SAVE CHANGES CTA */}
          <button
            onClick={handlePersistStudioChanges}
            disabled={savingStudio}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-all cursor-pointer ${
              hasUnsavedChanges
                ? 'bg-[#10b981] hover:bg-[#059669] text-white shadow-emerald-600/30 ring-2 ring-emerald-400/50 animate-pulse'
                : 'curator-btn-primary'
            }`}
            title="Persist changes to database"
          >
            {savingStudio ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{savingStudio ? 'Saving...' : hasUnsavedChanges ? 'Save Changes *' : 'Save Changes'}</span>
          </button>

          {/* Download PDF (.pdf) Button */}
          <button
            onClick={handleExportPdf}
            disabled={exportingPdf}
            className="curator-btn-primary px-3.5 py-1.5 text-xs font-mono disabled:opacity-50 gap-1.5"
            title="Download pure ATS 1-page PDF document (.pdf)"
          >
            {exportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>{exportingPdf ? 'Generating...' : 'PDF (.pdf)'}</span>
          </button>

          {/* Download Word (.docx) Button */}
          <button
            onClick={handleExportDocx}
            disabled={exportingDocx}
            className="curator-btn-secondary px-3.5 py-1.5 text-xs font-mono disabled:opacity-50 gap-1.5"
            title="Download ATS-compliant Word document (.docx)"
          >
            {exportingDocx ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4f46e5]" />
            ) : (
              <Download className="w-3.5 h-3.5 text-[#4f46e5]" />
            )}
            <span>{exportingDocx ? 'Generating...' : 'Word (.docx)'}</span>
          </button>

          {/* Print / Browser Print Dialog Button */}
          <button
            onClick={() => window.print()}
            className="curator-btn-secondary px-3 py-1.5 text-xs gap-1.5 text-[#64748b]"
            title="Open browser print dialog (isolated resume sheet only)"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
        </div>
      </header>

      {/* Template Carousel Ribbon (Core 10 + On-Demand Enhancv 17) */}
      <div className="bg-[#faf8ff] border-b border-[#e2e8f0] px-5 py-2.5 overflow-x-auto scrollbar-thin">
        <div className="flex items-center gap-2.5 min-w-max">
          <span className="text-[11px] font-mono font-bold text-[#64748b] uppercase tracking-wider mr-1">
            Top Company Templates:
          </span>
          {TEMPLATES_CATALOG.map((tpl) => {
            const isSelected = templateId === tpl.id;
            return (
              <button
                key={tpl.id}
                onClick={() => {
                  setTemplateId(tpl.id);
                  setHasUnsavedChanges(true);
                }}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                  isSelected
                    ? 'bg-white border-[#4f46e5] text-[#0f172a] shadow-sm ring-1 ring-indigo-500/20 font-semibold'
                    : 'bg-white/80 border-[#e2e8f0] text-[#64748b] hover:bg-white hover:text-[#0f172a]'
                }`}
              >
                <div
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: tpl.accent }}
                />
                <span className="font-semibold">{tpl.name}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${
                    isSelected ? 'bg-indigo-50 text-[#4f46e5] border border-indigo-200' : 'bg-[#f1f5f9] text-[#64748b]'
                  }`}
                >
                  {tpl.company}
                </span>
              </button>
            );
          })}

          {!enhancvLoaded ? (
            <button
              type="button"
              onClick={handleLoadMoreTemplates}
              disabled={loadingEnhancv}
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-indigo-50 text-[#4f46e5] border border-dashed border-[#4f46e5] shadow-sm transition-all cursor-pointer disabled:opacity-60"
              title="Load 17 Enhancv resume templates with dedicated Enhancv editor controls"
            >
              {loadingEnhancv ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{loadingEnhancv ? 'Loading Enhancv...' : 'Load more templates'}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded font-mono bg-indigo-50 border border-indigo-200 text-[#4f46e5]">
                +17 Enhancv
              </span>
            </button>
          ) : (
            <>
              <div className="h-5 w-px bg-[#cbd5e1] mx-1" />
              <span className="text-[10px] font-mono font-bold text-[#8b5cf6] uppercase tracking-wider">
                Enhancv ({enhancvTemplates.length}):
              </span>
              {enhancvTemplates.map((tpl) => {
                const isSelected = templateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    onClick={() => {
                      setTemplateId(tpl.id);
                      setOptions((prev) => ({
                        ...prev,
                        enhancv: getResolvedEnhancvOptions(prev, tpl.id),
                      }));
                      setHasUnsavedChanges(true);
                    }}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                      isSelected
                        ? 'bg-white border-[#8b5cf6] text-[#0f172a] shadow-sm ring-1 ring-purple-500/20 font-semibold'
                        : 'bg-white/80 border-[#e2e8f0] text-[#64748b] hover:bg-white hover:text-[#0f172a]'
                    }`}
                  >
                    <div
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: tpl.accent }}
                    />
                    <span className="font-semibold">{tpl.name}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${
                        isSelected
                          ? 'bg-purple-50 text-[#8b5cf6] border border-purple-200'
                          : 'bg-[#f1f5f9] text-[#64748b]'
                      }`}
                    >
                      Enhancv
                    </span>
                  </button>
                );
              })}
            </>
          )}
        </div>
      </div>

      {/* 1-Page Overflow Diagnostic Alert */}
      {isOverflowing && (
        <div className="bg-[#fef3c7] border-b border-[#fde68a] px-5 py-2 text-xs text-[#92400e] flex items-center justify-between gap-4 font-mono">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#d97706] flex-shrink-0" />
            <span>
              <strong>1-Page Overflow Detected:</strong> Content exceeds standard 1-page Letter height by{' '}
              <span className="font-bold text-[#b45309]">+{overflowPx}px</span> (~
              {Math.ceil(overflowPx / 20)} lines).
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleAutoFitCompact}
              className="px-2.5 py-1 bg-[#d97706] hover:bg-[#b45309] text-white rounded font-medium text-[11px] transition-colors flex items-center gap-1 shadow-sm font-sans"
            >
              <Scissors className="w-3 h-3" />
              Auto-Compact Spacing
            </button>
            <button
              onClick={handleUltraCompact}
              className="px-2.5 py-1 bg-white hover:bg-[#fffbeb] text-[#92400e] rounded font-medium text-[11px] transition-colors border border-[#fde68a] font-sans"
            >
              Switch to Max Density (YC)
            </button>
          </div>
        </div>
      )}

      {/* Main Studio Work Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Toolbar / Contextual Inspector */}
        <aside className="w-72 bg-white border-r border-[#e2e8f0] p-4 overflow-y-auto flex flex-col gap-5 flex-shrink-0 text-[#0f172a]">
          {/* Active Template Card */}
          <div className="p-3.5 rounded-lg bg-[#faf8ff] border border-[#e2e8f0]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-[#4f46e5]">
                Active Template
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white text-[#64748b] font-mono border border-[#e2e8f0]">
                {activeTemplateMeta.company}
              </span>
            </div>
            <h3 className="font-display text-sm font-bold text-[#0f172a] mb-1">{activeTemplateMeta.name}</h3>
            <p className="text-xs text-[#64748b] leading-relaxed mb-2">
              {activeTemplateMeta.tagline}
            </p>
            <div className="text-[11px] text-[#475569] bg-white p-2 rounded-md border border-[#e2e8f0]">
              <span className="text-[#4f46e5] font-semibold">Best for: </span>
              {activeTemplateMeta.bestFor}
            </div>
          </div>

          {/* 1-Page Auto-Sizing Engine Status */}
          <div className="p-3.5 rounded-lg bg-[#faf8ff] border border-[#e2e8f0]">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-[#0f172a] flex items-center gap-1.5">
                <Minimize2 className="w-3.5 h-3.5 text-[#4f46e5]" />
                1-Page Auto-Sizing
              </label>
              <input
                type="checkbox"
                checked={autoFitOnePage}
                onChange={(e) => setAutoFitOnePage(e.target.checked)}
                className="rounded border-[#cbd5e1] text-[#4f46e5] focus:ring-indigo-500 cursor-pointer"
              />
            </div>
            <div className="space-y-1.5 text-[11px]">
              <div className="flex justify-between text-[#64748b]">
                <span>Standard 1-Page Height:</span>
                <span className="font-mono text-[#0f172a] font-medium">{PAGE_MAX_HEIGHT_PX}px</span>
              </div>
              <div className="flex justify-between text-[#64748b]">
                <span>Current Height:</span>
                <span
                  className={`font-mono font-bold ${
                    isOverflowing ? 'text-[#d97706]' : 'text-[#10b981]'
                  }`}
                >
                  {measuredHeight}px
                </span>
              </div>
              <div className="flex justify-between text-[#64748b]">
                <span>Fit Status:</span>
                {isOverflowing ? (
                  <span className="text-[#d97706] font-semibold flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    Overflow (+{overflowPx}px)
                  </span>
                ) : (
                  <span className="text-[#10b981] font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Fits 1-Page Cleanly
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Conditional Editor Controls: Separate Enhancv Section vs Standard Controls */}
          {isEnhancvSelected ? (
            <EnhancvControlsPanel
              templateId={templateId}
              enhancv={getResolvedEnhancvOptions(options, templateId)}
              onChange={(nextEnhancv) => {
                setOptions((prev) => ({
                  ...prev,
                  accentColor: nextEnhancv.secondaryColor || prev.accentColor,
                  enhancv: nextEnhancv,
                }));
                setHasUnsavedChanges(true);
              }}
            />
          ) : (
            <>
              {/* Font Family Options */}
              <div>
                <label className="block text-xs font-semibold text-[#0f172a] mb-2 flex items-center gap-1.5">
                  <Type className="w-3.5 h-3.5 text-[#4f46e5]" />
                  Font Typography
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { label: 'Inter (Clean)', value: 'Inter' },
                    { label: 'Plus Jakarta', value: 'Plus Jakarta Sans' },
                    { label: 'Roboto (Modern)', value: 'Roboto' },
                    { label: 'Garamond (Ivy)', value: 'Garamond' },
                    { label: 'Georgia (Serif)', value: 'Georgia' },
                    { label: 'JetBrains (Tech)', value: 'JetBrains Mono' },
                  ].map((f) => (
                    <button
                      key={f.value}
                      onClick={() => {
                        setOptions({ ...options, fontFamily: f.value });
                        setHasUnsavedChanges(true);
                      }}
                      className={`px-2.5 py-1.5 text-xs rounded-lg border text-left transition-all ${
                        options.fontFamily === f.value
                          ? 'bg-indigo-50 border-indigo-300 text-[#4f46e5] font-semibold shadow-sm'
                          : 'bg-[#faf8ff] border-[#e2e8f0] text-[#64748b] hover:bg-white hover:text-[#0f172a]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sizing & Density Preset */}
              <div>
                <label className="block text-xs font-semibold text-[#0f172a] mb-2 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-[#4f46e5]" />
                  Font Size & Density
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'compact', label: 'Compact (9.5pt)' },
                    { id: 'standard', label: 'Standard (10.5pt)' },
                    { id: 'relaxed', label: 'Roomy (11.5pt)' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      onClick={() => {
                        setOptions({ ...options, fontSize: s.id as any });
                        setHasUnsavedChanges(true);
                      }}
                      className={`px-2 py-1.5 text-[11px] rounded-lg border text-center transition-all ${
                        options.fontSize === s.id
                          ? 'bg-indigo-50 border-indigo-300 text-[#4f46e5] font-semibold shadow-sm'
                          : 'bg-[#faf8ff] border-[#e2e8f0] text-[#64748b] hover:bg-white hover:text-[#0f172a]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-[#94a3b8] mt-1 font-mono">
                  *Preserves safe ATS readability threshold (9pt / 12px).
                </p>
              </div>

              {/* Vertical Spacing Preset */}
              <div>
                <label className="block text-xs font-semibold text-[#0f172a] mb-2 flex items-center gap-1.5">
                  <Maximize2 className="w-3.5 h-3.5 text-[#4f46e5]" />
                  Vertical Line Spacing
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'compact', label: 'Compact (1.35)' },
                    { id: 'standard', label: 'Standard (1.5)' },
                    { id: 'roomy', label: 'Roomy (1.65)' },
                  ].map((sp) => (
                    <button
                      key={sp.id}
                      onClick={() => {
                        setOptions({ ...options, spacing: sp.id as any });
                        setHasUnsavedChanges(true);
                      }}
                      className={`px-2 py-1.5 text-[11px] rounded-lg border text-center transition-all ${
                        options.spacing === sp.id
                          ? 'bg-indigo-50 border-indigo-300 text-[#4f46e5] font-semibold shadow-sm'
                          : 'bg-[#faf8ff] border-[#e2e8f0] text-[#64748b] hover:bg-white hover:text-[#0f172a]'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Accent Color Palette */}
              <div>
                <label className="block text-xs font-semibold text-[#0f172a] mb-2 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-[#4f46e5]" />
                  Theme Accent Color
                </label>
                <div className="flex items-center gap-2 flex-wrap">
                  {[
                    { name: 'Charcoal Slate', color: '#0f172a' },
                    { name: 'Curator Electric Indigo', color: '#4f46e5' },
                    { name: 'Apple Deep Blue', color: '#1e3a8a' },
                    { name: 'McKinsey Ocean', color: '#0369a1' },
                    { name: 'Curator Emerald', color: '#10b981' },
                    { name: 'Synthetic Violet', color: '#8b5cf6' },
                    { name: 'YC Crimson Orange', color: '#ea580c' },
                    { name: 'Klarna Teal', color: '#0d9488' },
                  ].map((c) => (
                    <button
                      key={c.color}
                      onClick={() => {
                        setOptions({ ...options, accentColor: c.color });
                        setHasUnsavedChanges(true);
                      }}
                      style={{ backgroundColor: c.color }}
                      title={c.name}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        options.accentColor === c.color
                          ? 'scale-125 border-[#0f172a] shadow-md ring-2 ring-indigo-200'
                          : 'border-white hover:scale-110 shadow-sm'
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    value={options.accentColor}
                    onChange={(e) => {
                      setOptions({ ...options, accentColor: e.target.value });
                      setHasUnsavedChanges(true);
                    }}
                    className="w-6 h-6 rounded-full border border-[#cbd5e1] cursor-pointer bg-transparent"
                    title="Custom Color"
                  />
                </div>
              </div>
            </>
          )}

          {/* Quick ATS Match Metric */}
          {renderable && (
            <div className="mt-auto pt-3 border-t border-[#e2e8f0]">
              <ATSScoreEvaluator
                resume={renderable}
                options={options}
                templateId={templateId}
              />
            </div>
          )}
        </aside>

        {/* Center Canvas Desk: Live Paper Sheet Workspace */}
        <main className="flex-1 curator-desk p-6 overflow-y-auto flex flex-col items-center justify-start relative">
          {/* Zoom & View Controls (Floating Glassmorphic Toolbar) */}
          <div className="sticky top-0 z-10 mb-4 curator-toolbar px-4 py-1.5 flex items-center gap-3">
            <button
              onClick={() => setZoomLevel((z) => Math.max(z - 10, 50))}
              className="text-[#64748b] hover:text-[#0f172a] transition-colors"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono font-medium text-[#0f172a] w-12 text-center">
              {zoomLevel}%
            </span>
            <button
              onClick={() => setZoomLevel((z) => Math.min(z + 10, 150))}
              className="text-[#64748b] hover:text-[#0f172a] transition-colors"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <div className="h-3 w-px bg-[#e2e8f0]" />
            <button
              onClick={() => setZoomLevel(95)}
              className="text-[11px] font-medium text-[#4f46e5] hover:text-[#4338ca] transition-colors"
            >
              Reset (Fit)
            </button>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center h-96 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#4f46e5]" />
              <p className="text-xs text-[#64748b]">Loading profile resume and templates...</p>
            </div>
          ) : !renderable ? (
            <div className="flex flex-col items-center justify-center h-96 gap-3 text-center max-w-sm">
              <Info className="w-8 h-8 text-[#f59e0b]" />
              <p className="font-display text-sm font-semibold text-[#0f172a]">No Master Resume Found</p>
              <p className="text-xs text-[#64748b]">
                Profile "{activeProfile?.name}" does not have master resume data loaded yet.
              </p>
            </div>
          ) : (
            <div
              className="relative transition-transform duration-150 origin-top flex flex-col items-center pb-24"
              style={{ transform: `scale(${zoomLevel / 100})` }}
            >
              {/* Curator Studio Tactile Paper Sheet (8.5in x 11in, hairline border, soft diffusion) */}
              <div
                id="printable-resume"
                ref={resumeContainerRef}
                className="printable-resume-sheet w-[816px] min-h-[1056px] bg-white text-[#0f172a] shadow-curator-card border border-[#e2e8f0] rounded-sm print:shadow-none print:m-0 print:w-full relative transition-all"
                style={{
                  fontFamily: options.fontFamily,
                }}
              >
                {/* 1-Page Cut-off Limit Marker Line (Visual Guide) */}
                <div
                  className="absolute left-0 right-0 pointer-events-none z-30 print:hidden"
                  style={{ top: `${PAGE_MAX_HEIGHT_PX}px` }}
                >
                  <div className="border-b-2 border-dashed border-red-500/80 w-full relative">
                    <span className="absolute right-3 -top-2.5 bg-red-600 text-white text-[9px] font-mono font-bold px-2 py-0.5 rounded shadow">
                      1-PAGE CUTOFF BOUNDARY (${PAGE_MAX_HEIGHT_PX}px)
                    </span>
                  </div>
                </div>

                {/* Render the Active Top-Company Template */}
                <ResumeDocument
                  templateId={templateId}
                  resume={renderable!}
                  options={options}
                />
              </div>

              {/* Overflow Notice Tag Below Document */}
              {isOverflowing && (
                <div className="mt-4 p-3.5 bg-[#fef3c7] border border-[#fde68a] rounded-lg text-xs text-[#92400e] flex items-center gap-3 max-w-[816px] w-full print:hidden shadow-sm">
                  <AlertTriangle className="w-4 h-4 text-[#d97706] flex-shrink-0" />
                  <div className="flex-1">
                    <p className="font-semibold">Content currently spills past 1-page:</p>
                    <p className="text-[#b45309] text-[11px]">
                      Tip: Use "Format & Bold Words" to trim unnecessary filler, click "Auto-Compact
                      Spacing", or select the "Compact 1-Page Maximum (YC)" template.
                    </p>
                  </div>
                  <button
                    onClick={handleAutoFitCompact}
                    className="px-3 py-1.5 bg-[#d97706] hover:bg-[#b45309] text-white rounded-lg text-xs font-semibold whitespace-nowrap shadow-sm"
                  >
                    Auto-Fit 1 Page
                  </button>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Profile Management Modal */}
      {showProfileModal && (
        <ProfileModal
          profiles={profiles}
          activeProfileId={activeProfileId}
          onSelectProfile={handleSwitchProfile}
          onProfilesChanged={loadProfiles}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      {/* Bullet Word-Bolding & Content Editor Modal */}
      {showBulletEditor && renderable && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#e2e8f0] rounded-xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-curator-float overflow-hidden text-[#0f172a]">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-[#e2e8f0] flex items-center justify-between bg-[#faf8ff]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-50 text-[#4f46e5] rounded-lg border border-indigo-200">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-[#0f172a]">Bullet Point & Word Formatter</h2>
                  <p className="text-xs text-[#64748b]">
                    Select words and press <kbd className="px-1.5 py-0.5 bg-white border border-[#e2e8f0] rounded text-[#0f172a] font-mono shadow-sm">Ctrl+B</kbd> or click <strong>Bold</strong> to highlight key metrics & metrics hooks.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowBulletEditor(false)}
                className="text-[#64748b] hover:text-[#0f172a] p-1 rounded-lg hover:bg-[#f1f5f9] transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Experience Selector Tabs */}
            <div className="px-6 py-2.5 bg-white border-b border-[#e2e8f0] flex items-center gap-2 overflow-x-auto">
              <span className="text-xs text-[#64748b] font-mono font-semibold uppercase tracking-wider mr-2">
                Roles:
              </span>
              {renderable.experience.map((exp, idx) => (
                <button
                  key={idx}
                  onClick={() => setEditingExperienceIndex(idx)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    editingExperienceIndex === idx
                      ? 'bg-indigo-50 border border-indigo-200 text-[#4f46e5] font-semibold'
                      : 'bg-[#faf8ff] border border-[#e2e8f0] text-[#64748b] hover:bg-white hover:text-[#0f172a]'
                  }`}
                >
                  {exp.company || ('Role ' + (idx + 1))}
                </button>
              ))}
            </div>

            {/* Bullet Editors List */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1 bg-[#faf8ff]">
              {renderable.experience[editingExperienceIndex] ? (
                renderable.experience[editingExperienceIndex].bullets.map((bullet, bIdx) => (
                  <div key={bIdx} className="space-y-1">
                    <RichBulletEditor
                      label={`Bullet ${bIdx + 1} (${renderable.experience[editingExperienceIndex].company})`}
                      value={bullet}
                      rows={2}
                      onChange={(newVal) =>
                        handleSaveBulletChange(editingExperienceIndex, bIdx, newVal)
                      }
                      placeholder="Start with bold hook: **Hooked Key Metric:** followed by context and impact..."
                    />
                  </div>
                ))
              ) : (
                <p className="text-xs text-[#64748b]">No experience roles available to edit.</p>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 border-t border-[#e2e8f0] bg-white flex items-center justify-between">
              <div className="text-xs text-[#64748b] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#4f46e5]" />
                Changes update the live resume template instantly.
              </div>
              <button
                onClick={() => setShowBulletEditor(false)}
                className="curator-btn-primary px-4 py-2 text-xs font-semibold"
              >
                Done Formatting
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
