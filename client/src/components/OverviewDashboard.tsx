import React, { useEffect, useState, useRef } from 'react';
import {
  Briefcase,
  FileCheck2,
  TrendingUp,
  Clock,
  Play,
  ArrowRight,
  Sparkles,
  ExternalLink,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Download,
  Layers,
  FileText,
  UserCheck
} from 'lucide-react';
import { api } from '../services/api';
import { JobItem, ResumeProfile, AppSettings, ScraperStatus, ProfileItem } from '../types';

interface OverviewDashboardProps {
  onNavigate: (tab: any, jobId?: string, profileId?: string) => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({ onNavigate }) => {
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [resume, setResume] = useState<ResumeProfile | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [profiles, setProfiles] = useState<ProfileItem[]>([]);
  const [tailoredResumes, setTailoredResumes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [scraperStatus, setScraperStatus] = useState<ScraperStatus | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);
  const pollTimerRef = useRef<any>(null);

  const loadData = async () => {
    try {
      const [jobsData, resumeData, settingsData, statusData, profilesData, tailoredData] = await Promise.all([
        api.getJobs().catch(() => []),
        api.getResume().catch(() => null),
        api.getSettings().catch(() => null),
        api.getScraperStatus().catch(() => null),
        api.getProfiles().catch(() => []),
        api.getAllTailoredResumes().catch(() => []),
      ]);
      setJobs(jobsData);
      setResume(resumeData);
      setSettings(settingsData);
      setProfiles(profilesData);
      setTailoredResumes(tailoredData);
      if (statusData?.status) {
        setScraperStatus(statusData.status);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadDocx = async (opts: { type: 'master' | 'profile' | 'tailored'; id?: string; name: string }) => {
    try {
      setDownloadingId(opts.id || opts.type);
      if (opts.type === 'master') {
        await api.exportDocx({ profileId: 'default' }, `${opts.name.replace(/\s+/g, '_')}_Resume.docx`);
      } else if (opts.type === 'profile') {
        await api.exportDocx({ profileId: opts.id }, `${opts.name.replace(/\s+/g, '_')}_Resume.docx`);
      } else if (opts.type === 'tailored') {
        await api.exportDocx({ jobId: opts.id }, `${opts.name.replace(/\s+/g, '_')}_Tailored_Resume.docx`);
      }
    } catch (err: any) {
      alert(`Download failed: ${err.message || 'Error creating file'}`);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadPdf = async (opts: { type: 'master' | 'profile' | 'tailored'; id?: string; name: string }) => {
    try {
      setDownloadingPdfId(opts.id || opts.type);
      if (opts.type === 'master') {
        await api.exportPdf({ profileId: 'default' }, `${opts.name.replace(/\s+/g, '_')}_Resume.pdf`);
      } else if (opts.type === 'profile') {
        await api.exportPdf({ profileId: opts.id }, `${opts.name.replace(/\s+/g, '_')}_Resume.pdf`);
      } else if (opts.type === 'tailored') {
        await api.exportPdf({ jobId: opts.id }, `${opts.name.replace(/\s+/g, '_')}_Tailored_Resume.pdf`);
      }
    } catch (err: any) {
      alert(`PDF download failed: ${err.message || 'Error generating PDF'}`);
    } finally {
      setDownloadingPdfId(null);
    }
  };

  useEffect(() => {
    loadData();
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, []);

  // Poll scraper status if running
  useEffect(() => {
    if (scraperStatus?.isRunning && !pollTimerRef.current) {
      pollTimerRef.current = setInterval(async () => {
        try {
          const res = await api.getScraperStatus();
          if (res?.status) {
            setScraperStatus(res.status);
            if (!res.status.isRunning) {
              if (pollTimerRef.current) {
                clearInterval(pollTimerRef.current);
                pollTimerRef.current = null;
              }
              // Refresh job list once scraping completes
              const refreshed = await api.getJobs();
              setJobs(refreshed);
            }
          }
        } catch (err) {
          console.error('Error polling scraper status:', err);
        }
      }, 1000);
    }
  }, [scraperStatus?.isRunning]);

  const handleScrapeNow = async () => {
    try {
      const res = await api.triggerScraper({
        keywords: settings?.keywords || undefined,
        location: settings?.location || undefined,
        datePreset: 'past_24h',
      });
      if (res?.status) {
        setScraperStatus(res.status);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to trigger scrape');
    }
  };

  const isScraping = scraperStatus?.isRunning || false;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 text-[#4f46e5] animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Curator Studio Editorial Banner */}
      <div className="p-6 rounded-xl bg-white border border-[#e2e8f0] shadow-curator-card flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[#4f46e5] text-xs font-mono font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Curator Studio Workstation</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-[#0f172a] tracking-tight">
            Welcome back, {resume?.name || 'Pushpit'}
          </h2>
          <p className="text-sm text-[#475569] mt-1 max-w-xl">
            Targeting high-impact PM roles across FAANG & top AI startups. Automated daily scraper is configured for up to{' '}
            <strong className="text-[#0f172a]">{settings?.maxScrapeJobs || 25} postings</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => onNavigate('jobs')}
            className="curator-btn-primary px-4 py-2 text-xs font-semibold gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Start Guided 4-Step Journey</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleScrapeNow}
            disabled={isScraping}
            className="curator-btn-secondary px-3.5 py-2 text-xs font-semibold gap-1.5 disabled:opacity-50"
          >
            {isScraping ? <Loader2 className="w-4 h-4 animate-spin text-[#4f46e5]" /> : <Play className="w-3.5 h-3.5 text-[#4f46e5] fill-[#4f46e5]" />}
            <span>{isScraping ? 'Scraping Jobs...' : 'Scrape Now'}</span>
          </button>
          <button
            onClick={() => onNavigate('resume')}
            className="curator-btn-secondary px-3.5 py-2 text-xs gap-1.5"
          >
            <span>Edit Resume</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#64748b]" />
          </button>
        </div>
      </div>

      {/* Live Scraper Status Banner */}
      {scraperStatus && (scraperStatus.isRunning || scraperStatus.error || scraperStatus.lastResult) && (
        <div className={`p-4 rounded-lg border flex items-center justify-between text-xs transition-all ${
          scraperStatus.isRunning
            ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
            : scraperStatus.error
            ? 'bg-rose-50 border-rose-200 text-rose-900'
            : 'bg-emerald-50 border-emerald-200 text-emerald-900'
        }`}>
          <div className="flex items-center space-x-2.5">
            {scraperStatus.isRunning ? (
              <Loader2 className="w-4 h-4 text-[#4f46e5] animate-spin shrink-0" />
            ) : scraperStatus.error ? (
              <AlertCircle className="w-4 h-4 text-[#ef4444] shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#10b981] shrink-0" />
            )}
            <div>
              <p className="font-semibold">{scraperStatus.progress}</p>
              {scraperStatus.lastResult && !scraperStatus.isRunning && (
                <p className="text-[11px] opacity-80 mt-0.5">
                  Extracted {scraperStatus.lastResult.scraped} positions • {scraperStatus.lastResult.inserted} new jobs added to your feed
                </p>
              )}
            </div>
          </div>
          {scraperStatus.isRunning && (
            <div className="shrink-0 font-mono text-[11px] bg-indigo-100 text-[#4f46e5] px-2.5 py-1 rounded-md border border-indigo-200">
              {scraperStatus.currentCount} / {scraperStatus.maxJobs}
            </div>
          )}
        </div>
      )}

      {/* 4 Metric Cards (Curator Level 1 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-lg bg-white border border-[#e2e8f0] shadow-curator-card space-y-1">
          <div className="flex items-center justify-between text-[#64748b]">
            <span className="text-xs font-medium">Discovered Jobs</span>
            <div className="p-1.5 rounded-md bg-indigo-50 text-[#4f46e5]">
              <Briefcase className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-bold text-[#0f172a]">{jobs.length}</p>
          <p className="text-xs font-mono font-medium text-[#10b981]">Auto-filter: PM Domain</p>
        </div>

        <div className="p-5 rounded-lg bg-white border border-[#e2e8f0] shadow-curator-card space-y-1">
          <div className="flex items-center justify-between text-[#64748b]">
            <span className="text-xs font-medium">Resumes Tailored</span>
            <div className="p-1.5 rounded-md bg-emerald-50 text-[#10b981]">
              <FileCheck2 className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-bold text-[#0f172a]">{tailoredResumes.length}</p>
          <p className="text-xs font-mono font-medium text-[#10b981]">
            {tailoredResumes.length > 0 ? `${tailoredResumes.length} Ready for Download` : 'Ready in Tailor Studio'}
          </p>
        </div>

        <div className="p-5 rounded-lg bg-white border border-[#e2e8f0] shadow-curator-card space-y-1">
          <div className="flex items-center justify-between text-[#64748b]">
            <span className="text-xs font-medium">Target ATS Score</span>
            <div className="p-1.5 rounded-md bg-purple-50 text-[#8b5cf6]">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-bold text-[#0f172a]">92%</p>
          <p className="text-xs font-mono font-medium text-[#8b5cf6]">FAANG / AI Benchmark</p>
        </div>

        <div className="p-5 rounded-lg bg-white border border-[#e2e8f0] shadow-curator-card space-y-1">
          <div className="flex items-center justify-between text-[#64748b]">
            <span className="text-xs font-medium">Scraper Schedule</span>
            <div className="p-1.5 rounded-md bg-amber-50 text-[#f59e0b]">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-lg font-bold text-[#0f172a] truncate mt-1">Daily @ 9:00 AM</p>
          <p className="text-xs font-mono text-[#64748b]">Limit: {settings?.maxScrapeJobs || 25} jobs</p>
        </div>
      </div>

      {/* Saved Resumes & Download Center */}
      <div className="p-6 rounded-xl bg-white border border-[#e2e8f0] shadow-curator-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#e2e8f0] pb-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded bg-indigo-50 text-[#4f46e5]">
                <Download className="w-4 h-4" />
              </div>
              <h3 className="font-display text-base font-bold text-[#0f172a]">Saved Resumes & Download Center</h3>
            </div>
            <p className="text-xs text-[#64748b] mt-0.5">
              1-click Word (.docx) and PDF downloads for your Master Resume and saved custom resumes.
            </p>
          </div>
          <button
            onClick={() => onNavigate('templates')}
            className="text-xs text-[#4f46e5] hover:text-[#4338ca] font-semibold flex items-center gap-1 self-start sm:self-auto"
          >
            <span>Open Resume Studio</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-2.5">
          {/* 1. Master Baseline Resume */}
          <div className="p-4 rounded-lg bg-[#faf8ff] border border-[#e2e8f0] flex flex-col md:flex-row md:items-center justify-between gap-3 hover:border-indigo-200 hover:bg-white transition-all shadow-sm">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-indigo-50 text-[#4f46e5] border border-indigo-200 shrink-0 mt-0.5">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-display text-sm font-bold text-[#0f172a]">
                    {resume?.name || 'Pushpit Virmani'} — Master Resume
                  </h4>
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-[#4f46e5] border border-indigo-200">
                    Master Baseline
                  </span>
                </div>
                <p className="text-xs text-[#64748b] mt-0.5">
                  Default source resume with all baseline experiences, skills, and metrics
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end md:self-auto">
              <button
                onClick={() => handleDownloadPdf({ type: 'master', name: resume?.name || 'Pushpit_Virmani' })}
                disabled={downloadingPdfId === 'master'}
                className="curator-btn-primary px-3 py-1.5 text-xs font-mono disabled:opacity-50 gap-1.5"
                title="Download ATS-compliant 1-page PDF (.pdf)"
              >
                {downloadingPdfId === 'master' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>PDF (.pdf)</span>
              </button>

              <button
                onClick={() => handleDownloadDocx({ type: 'master', name: resume?.name || 'Pushpit_Virmani' })}
                disabled={downloadingId === 'master'}
                className="curator-btn-secondary px-3 py-1.5 text-xs font-mono disabled:opacity-50 gap-1.5"
                title="Download ATS-compliant Word document (.docx)"
              >
                {downloadingId === 'master' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4f46e5]" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-[#4f46e5]" />
                )}
                <span>Word (.docx)</span>
              </button>

              <button
                onClick={() => onNavigate('templates', undefined, 'default')}
                className="curator-btn-secondary px-3 py-1.5 text-xs gap-1.5 text-[#475569]"
                title="Open in Resume Studio to customize templates"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Studio</span>
              </button>

              <button
                onClick={() => onNavigate('resume', undefined, 'default')}
                className="curator-btn-ghost px-2.5 py-1.5 text-xs"
                title="Edit Master Profile"
              >
                Edit
              </button>
            </div>
          </div>

          {/* 2. Custom Profiles (Saved as New Resumes) */}
          {profiles.filter((p) => !p.isDefault).map((prof) => (
            <div
              key={prof.id}
              className="p-4 rounded-lg bg-[#faf8ff] border border-purple-100 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:border-purple-300 hover:bg-white transition-all shadow-sm"
            >
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-purple-50 text-[#8b5cf6] border border-purple-200 shrink-0 mt-0.5">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-display text-sm font-bold text-[#0f172a]">
                      {prof.name}
                    </h4>
                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-[#8b5cf6] border border-purple-200">
                      Saved Resume
                    </span>
                  </div>
                  <p className="text-xs text-[#64748b] mt-0.5 font-medium">
                    {prof.description || 'Custom tailored resume'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end md:self-auto">
                <button
                  onClick={() => handleDownloadPdf({ type: 'profile', id: prof.id, name: prof.name })}
                  disabled={downloadingPdfId === prof.id}
                  className="curator-btn-ai px-3 py-1.5 text-xs font-mono disabled:opacity-50 gap-1.5"
                  title="Download profile as 1-page PDF (.pdf)"
                >
                  {downloadingPdfId === prof.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>PDF (.pdf)</span>
                </button>

                <button
                  onClick={() => handleDownloadDocx({ type: 'profile', id: prof.id, name: prof.name })}
                  disabled={downloadingId === prof.id}
                  className="curator-btn-secondary px-3 py-1.5 text-xs font-mono disabled:opacity-50 gap-1.5"
                  title="Download profile as Word document (.docx)"
                >
                  {downloadingId === prof.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8b5cf6]" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-[#8b5cf6]" />
                  )}
                  <span>Word (.docx)</span>
                </button>

                <button
                  onClick={() => onNavigate('templates', undefined, prof.id)}
                  className="curator-btn-secondary px-3 py-1.5 text-xs gap-1.5 text-[#475569]"
                  title="Open in Resume Studio"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Studio</span>
                </button>
              </div>
            </div>
          ))}

          {/* Empty State when no custom saved resumes exist */}
          {profiles.filter((p) => !p.isDefault).length === 0 && (
            <div className="p-4 rounded-lg bg-[#faf8ff] border border-dashed border-[#cbd5e1] text-center text-xs text-[#64748b]">
              Your Master Resume is ready for download above. Saved custom resumes will appear here with 1-click download options!
            </div>
          )}
        </div>
      </div>

      {/* Discovered Jobs List Preview */}
      <div className="p-6 rounded-xl bg-white border border-[#e2e8f0] shadow-curator-card space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-[#0f172a]">Recent Discovered Postings</h3>
          <button
            onClick={() => onNavigate('jobs')}
            className="text-xs text-[#4f46e5] hover:text-[#4338ca] font-semibold flex items-center space-x-1"
          >
            <span>View All in Feed</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {jobs.length === 0 ? (
          <div className="text-center py-8 text-[#64748b] text-xs border border-dashed border-[#e2e8f0] rounded-lg">
            No jobs fetched yet. Click "Scrape Now" or visit the <strong>LinkedIn Jobs</strong> tab to run your first targeted scrape!
          </div>
        ) : (
          <div className="space-y-2">
            {jobs.slice(0, 5).map((job) => (
              <div
                key={job.id}
                className="p-3.5 rounded-lg bg-[#faf8ff] border border-[#e2e8f0] flex items-center justify-between hover:border-indigo-200 hover:bg-white transition-all shadow-sm"
              >
                <div>
                  <h4 className="font-display text-sm font-bold text-[#0f172a]">{job.title}</h4>
                  <p className="text-xs text-[#64748b] mt-0.5">
                    {job.company} • {job.location}
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded-lg text-[#64748b] hover:text-[#0f172a] hover:bg-[#f1f5f9] transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button
                    onClick={() => onNavigate('tailor', job.id)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-[#4f46e5] border border-indigo-200 text-xs font-semibold transition-colors"
                  >
                    Tailor Resume
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
