import React, { useEffect, useState, useRef } from 'react';
import {
  Search,
  Plus,
  ExternalLink,
  Sparkles,
  MapPin,
  Building,
  CheckSquare,
  Square,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Download,
  Layers,
  ArrowRight
} from 'lucide-react';
import { api } from '../services/api';
import { JobItem, ScraperStatus } from '../types';

interface JobsFeedPanelProps {
  selectedJobId?: string | null;
  onSelectJob?: (job: JobItem) => void;
  onNextStep?: () => void;
  onTailorJobs?: (jobIds: string[]) => void;
  onOpenInResumeBuilder?: (jobId: string) => void;
  onNavigateToTailor?: (jobId: string) => void;
}

export const JobsFeedPanel: React.FC<JobsFeedPanelProps> = ({
  selectedJobId,
  onSelectJob,
  onNextStep,
  onTailorJobs,
  onOpenInResumeBuilder,
  onNavigateToTailor
}) => {
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [scrapeKeyword, setScrapeKeyword] = useState('Product Manager');
  const [scrapeLocation, setScrapeLocation] = useState('Remote');
  const [selectedJobIds, setSelectedJobIds] = useState<string[]>([]);
  const [batchExporting, setBatchExporting] = useState<boolean>(false);
  const [activeJob, setActiveJob] = useState<JobItem | null>(null);

  const selectActiveJob = (job: JobItem | null) => {
    setActiveJob(job);
    if (job) {
      onSelectJob?.(job);
    }
  };

  const handleBatchExportDocx = async () => {
    if (selectedJobIds.length === 0) return;
    try {
      setBatchExporting(true);
      await api.exportBatch(selectedJobIds, 'docx');
    } catch (err: any) {
      alert(`Batch export failed: ${err.message || 'Error creating ZIP'}`);
    } finally {
      setBatchExporting(false);
    }
  };
  const [showAddModal, setShowAddModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [scraperStatus, setScraperStatus] = useState<ScraperStatus | null>(null);
  const pollTimerRef = useRef<any>(null);

  // New job modal state
  const [newJob, setNewJob] = useState({
    title: '',
    company: '',
    location: 'Remote',
    url: '',
    description: ''
  });

  const formatPostedAge = (postedDate?: string | null) => {
    if (!postedDate) return null;
    const ts = new Date(postedDate).getTime();
    if (isNaN(ts)) return null;
    const diffHours = Math.max(0, Math.round((Date.now() - ts) / 3_600_000));
    if (diffHours < 1) return 'Just now';
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return diffDays === 1 ? '1d ago' : `${diffDays}d ago`;
  };

  const loadJobs = async () => {
    try {
      setLoading(true);
      const [data, statusData, settingsData] = await Promise.all([
        api.getJobs(),
        api.getScraperStatus().catch(() => null),
        api.getSettings().catch(() => null),
      ]);
      setJobs(data);
      if (statusData?.status) {
        setScraperStatus(statusData.status);
      }
      if (settingsData) {
        if (settingsData.keywords) setScrapeKeyword(settingsData.keywords);
        if (settingsData.location) setScrapeLocation(settingsData.location);
      }
      if (data.length > 0) {
        const matched = selectedJobId ? data.find((j) => j.id === selectedJobId) : undefined;
        if (matched) {
          setActiveJob(matched);
        } else if (!activeJob) {
          selectActiveJob(data[0]);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (selectedJobId && activeJob?.id !== selectedJobId) {
      const matched = jobs.find((j) => j.id === selectedJobId);
      if (matched) {
        setActiveJob(matched);
      }
    }
  }, [selectedJobId, jobs]);

  // Poll scraper if running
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
              const refreshed = await api.getJobs();
              setJobs(refreshed);
              if (
                refreshed.length > 0 &&
                ((res.status.lastResult?.inserted || 0) > 0 ||
                  !activeJob ||
                  !refreshed.some((j) => j.id === activeJob.id))
              ) {
                selectActiveJob(refreshed[0]);
              }
            }
          }
        } catch (err) {
          console.error('Error polling status:', err);
        }
      }, 1000);
    }
  }, [scraperStatus?.isRunning, activeJob]);

  const handleTriggerScraper = async () => {
    const targetKeywords = (scrapeKeyword || searchKeyword || 'Product Manager').trim();
    const targetLocation = (scrapeLocation || 'Remote').trim();
    try {
      // Persist target keyword/location and past_24h preset cleanly in background
      api.updateSettings({
        keywords: targetKeywords,
        location: targetLocation,
        dateFilterPreset: 'past_24h',
      }).catch(() => {});

      const res = await api.triggerScraper({
        keywords: targetKeywords,
        location: targetLocation,
        datePreset: 'past_24h',
      });
      if (res?.status) {
        setScraperStatus(res.status);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to trigger scraper');
    }
  };

  const isScraping = scraperStatus?.isRunning || false;

  const handleToggleSelect = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedJobIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedJobIds.length === filteredJobs.length) {
      setSelectedJobIds([]);
    } else {
      setSelectedJobIds(filteredJobs.map((j) => j.id));
    }
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await api.createJob(newJob);
      setJobs([created, ...jobs]);
      selectActiveJob(created);
      setShowAddModal(false);
      setNewJob({ title: '', company: '', location: 'Remote', url: '', description: '' });
    } catch (err: any) {
      alert(err.message || 'Failed to create job');
    }
  };

  const filteredJobs = jobs.filter((job) => {
    const q = searchKeyword.toLowerCase();
    return (
      job.title.toLowerCase().includes(q) ||
      job.company.toLowerCase().includes(q) ||
      job.location.toLowerCase().includes(q) ||
      job.description.toLowerCase().includes(q)
    );
  });

  return (
    <div className="h-full flex flex-col space-y-4">
      {/* Search Bar & Live 24h Scrape Controls (Curator Card) */}
      <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-[#e2e8f0] shadow-curator-card shrink-0">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Filter saved feed by title, company, or skill..."
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            className="w-full curator-input pl-9 pr-4 py-1.5 text-xs text-[#0f172a] placeholder:text-[#94a3b8]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 bg-[#faf8ff] px-2.5 py-1 rounded-lg border border-[#e2e8f0]">
            <span className="text-[10px] font-mono font-bold uppercase text-[#64748b] tracking-wider">Keyword:</span>
            <input
              type="text"
              value={scrapeKeyword}
              onChange={(e) => setScrapeKeyword(e.target.value)}
              placeholder="e.g. Product Manager"
              className="bg-transparent text-xs font-semibold text-[#0f172a] focus:outline-none w-36 sm:w-44"
              title="Exact job role keyword to fetch from LinkedIn (last 24 hours)"
            />
            <span className="text-[#cbd5e1]">|</span>
            <MapPin className="w-3 h-3 text-[#64748b]" />
            <input
              type="text"
              value={scrapeLocation}
              onChange={(e) => setScrapeLocation(e.target.value)}
              placeholder="Location"
              className="bg-transparent text-xs font-medium text-[#475569] focus:outline-none w-24 sm:w-28"
              title="Target location for LinkedIn scrape"
            />
          </div>

          <button
            onClick={handleTriggerScraper}
            disabled={isScraping}
            className="curator-btn-primary px-3.5 py-1.5 text-xs font-semibold gap-1.5 disabled:opacity-50"
            title="Fetch all new matching LinkedIn jobs posted in the last 24 hours"
          >
            {isScraping ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{isScraping ? 'Scraping Last 24h...' : 'Scrape LinkedIn (Last 24h)'}</span>
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="curator-btn-secondary px-3.5 py-1.5 text-xs gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-[#4f46e5]" />
            <span>Add Job Manually</span>
          </button>
        </div>
      </div>

      {/* Scraper Progress Banner */}
      {scraperStatus && (scraperStatus.isRunning || scraperStatus.error || scraperStatus.lastResult) && (
        <div className={`p-3 rounded-lg border flex items-center justify-between text-xs transition-all ${
          scraperStatus.isRunning
            ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
            : scraperStatus.error
            ? 'bg-rose-50 border-rose-200 text-rose-900'
            : 'bg-emerald-50 border-emerald-200 text-emerald-900'
        }`}>
          <div className="flex items-center space-x-2">
            {scraperStatus.isRunning ? (
              <Loader2 className="w-4 h-4 text-[#4f46e5] animate-spin shrink-0" />
            ) : scraperStatus.error ? (
              <AlertCircle className="w-4 h-4 text-[#ef4444] shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#10b981] shrink-0" />
            )}
            <div>
              <p className="font-semibold">{scraperStatus.progress}</p>
            </div>
          </div>
          {scraperStatus.isRunning && (
            <div className="font-mono text-[11px] bg-indigo-100 text-[#4f46e5] px-2 py-0.5 rounded border border-indigo-200">
              {scraperStatus.currentCount} / {scraperStatus.maxJobs}
            </div>
          )}
        </div>
      )}

      {/* Main Split View: Job List & Job Details Drawer */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0">
        {/* Left Column: Job Table (Curator Card) */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-[#e2e8f0] shadow-curator-card flex flex-col overflow-hidden">
          <div className="p-3 border-b border-[#e2e8f0] flex items-center justify-between bg-[#faf8ff] text-xs text-[#64748b]">
            <button
              onClick={handleSelectAll}
              className="flex items-center space-x-1.5 hover:text-[#0f172a] font-medium transition-colors"
            >
              {selectedJobIds.length > 0 && selectedJobIds.length === filteredJobs.length ? (
                <CheckSquare className="w-4 h-4 text-[#4f46e5]" />
              ) : (
                <Square className="w-4 h-4 text-[#94a3b8]" />
              )}
              <span>Select All ({filteredJobs.length})</span>
            </button>
            <span className="font-mono text-[11px]">{selectedJobIds.length} selected</span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#f1f5f9]">
            {loading ? (
              <div className="p-8 text-center text-xs text-[#64748b]">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#4f46e5] mb-2" />
                Loading jobs...
              </div>
            ) : filteredJobs.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#94a3b8]">
                No jobs match your search keywords.
              </div>
            ) : (
              filteredJobs.map((job) => {
                const isSelected = selectedJobIds.includes(job.id);
                const isActive = activeJob?.id === job.id;
                return (
                  <div
                    key={job.id}
                    onClick={() => selectActiveJob(job)}
                    className={`p-3.5 cursor-pointer transition-all flex items-start space-x-3 ${
                      isActive
                        ? 'bg-indigo-50/50 border-l-2 border-[#4f46e5]'
                        : 'hover:bg-[#faf8ff]'
                    }`}
                  >
                    <button
                      onClick={(e) => handleToggleSelect(job.id, e)}
                      className="mt-0.5 text-[#94a3b8] hover:text-[#4f46e5]"
                    >
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-[#4f46e5]" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-display text-xs font-bold text-[#0f172a] truncate">{job.title}</h4>
                      <p className="text-[11px] text-[#64748b] truncate mt-0.5">
                        {job.company} • {job.location}
                      </p>
                      <div className="flex items-center justify-between mt-1.5">
                        <div className="flex items-center space-x-2">
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#f1f5f9] text-[#64748b] font-mono border border-[#e2e8f0]">
                            {job.status}
                          </span>
                          {formatPostedAge(job.postedDate) && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-50/70 text-[#4f46e5] font-mono border border-indigo-100">
                              {formatPostedAge(job.postedDate)}
                            </span>
                          )}
                          {job.matchScore && (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#ecfdf5] border border-[#a7f3d0] text-[#065f46] font-semibold">
                              {job.matchScore}% Match
                            </span>
                          )}
                        </div>
                        {onNavigateToTailor && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onNavigateToTailor(job.id);
                            }}
                            className="text-[10px] px-2 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100 text-[#4f46e5] border border-indigo-200 flex items-center space-x-1 font-semibold transition-colors"
                            title="Open in Tailor & Review Studio"
                          >
                            <Sparkles className="w-2.5 h-2.5" />
                            <span>Tailor</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Full JD Drawer (Curator Card) */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-[#e2e8f0] shadow-curator-card flex flex-col overflow-hidden">
          {activeJob ? (
            <div className="flex flex-col h-full">
              <div className="p-4 border-b border-[#e2e8f0] bg-[#faf8ff] flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0f172a]">{activeJob.title}</h3>
                  <div className="flex items-center space-x-3 text-xs text-[#64748b] mt-1">
                    <span className="flex items-center space-x-1">
                      <Building className="w-3.5 h-3.5 text-[#94a3b8]" />
                      <span className="font-medium text-[#0f172a]">{activeJob.company}</span>
                    </span>
                    <span className="flex items-center space-x-1">
                      <MapPin className="w-3.5 h-3.5 text-[#94a3b8]" />
                      <span>{activeJob.location}</span>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {onNextStep && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectJob?.(activeJob);
                        onNextStep();
                      }}
                      className="curator-btn-primary px-3.5 py-1.5 text-xs font-semibold gap-1.5"
                      title="Proceed to Step 2: Select or customize your Master Resume profile"
                    >
                      <span>Next: Select Profile</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {onNavigateToTailor && (
                    <button
                      onClick={() => onNavigateToTailor(activeJob.id)}
                      className={
                        onNextStep
                          ? 'curator-btn-secondary px-3 py-1.5 text-xs gap-1.5'
                          : 'curator-btn-primary px-3 py-1.5 text-xs font-semibold gap-1.5'
                      }
                      title="Navigate to Tailor & Review with this job selected by default"
                    >
                      <Sparkles className={`w-3.5 h-3.5 ${onNextStep ? 'text-[#4f46e5]' : ''}`} />
                      <span>Tailor & Review</span>
                    </button>
                  )}

                  <button
                    onClick={() => onOpenInResumeBuilder?.(activeJob.id)}
                    className="curator-btn-secondary px-3 py-1.5 text-xs gap-1.5"
                    title="Open Resume Builder pre-selected with this job's tailored resume"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#4f46e5]" />
                    <span>Studio Preview</span>
                  </button>

                  <a
                    href={activeJob.url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded-lg border border-[#e2e8f0] hover:bg-[#f1f5f9] text-[#64748b] hover:text-[#0f172a] transition-colors"
                    title="View Posting"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>

              {/* JD Content */}
              <div className="p-6 flex-1 overflow-y-auto space-y-4 text-xs text-[#475569] leading-relaxed whitespace-pre-line font-sans">
                {activeJob.description}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-center text-xs text-[#94a3b8]">
              Select a job on the left to read the full job description.
            </div>
          )}
        </div>
      </div>

      {/* Floating Batch Action Bar (Level 3 Glassmorphic Toolbar) */}
      {selectedJobIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 curator-toolbar px-5 py-3 flex items-center gap-4 text-xs animate-in slide-in-from-bottom-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#4f46e5] animate-pulse" />
            <span className="font-semibold text-[#0f172a]">
              {selectedJobIds.length} {selectedJobIds.length === 1 ? 'Job' : 'Jobs'} Selected
            </span>
          </div>

          <div className="h-4 w-px bg-[#e2e8f0]" />

          {onTailorJobs && (
            <button
              onClick={() => onTailorJobs(selectedJobIds)}
              className="curator-btn-primary px-3 py-1.5 gap-1.5 font-semibold"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Tailor with AI</span>
            </button>
          )}

          <button
            onClick={handleBatchExportDocx}
            disabled={batchExporting}
            className="curator-btn-secondary px-3 py-1.5 gap-1.5 font-mono disabled:opacity-50"
          >
            {batchExporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4f46e5]" />
            ) : (
              <Download className="w-3.5 h-3.5 text-[#4f46e5]" />
            )}
            <span>{batchExporting ? 'Packaging ZIP...' : 'Export Batch (.zip)'}</span>
          </button>

          <button
            onClick={() => setSelectedJobIds([])}
            className="text-[#64748b] hover:text-[#0f172a] px-2 py-1 font-medium transition-colors"
          >
            Clear
          </button>
        </div>
      )}

      {/* Manual Add Job Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#e2e8f0] rounded-xl w-full max-w-lg p-6 space-y-4 shadow-curator-float text-[#0f172a]">
            <div className="flex items-center justify-between pb-2 border-b border-[#e2e8f0]">
              <h3 className="font-display text-base font-bold text-[#0f172a]">Add Job Posting Manually</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-[#94a3b8] hover:text-[#0f172a] p-1 rounded-md hover:bg-[#f1f5f9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateJob} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-[#0f172a]">Job Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Senior AI Product Manager"
                  value={newJob.title}
                  onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
                  className="w-full mt-1 curator-input px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#0f172a]">Company</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. OpenAI"
                    value={newJob.company}
                    onChange={(e) => setNewJob({ ...newJob, company: e.target.value })}
                    className="w-full mt-1 curator-input px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0f172a]">Location</label>
                  <input
                    type="text"
                    value={newJob.location}
                    onChange={(e) => setNewJob({ ...newJob, location: e.target.value })}
                    className="w-full mt-1 curator-input px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#0f172a]">Posting URL</label>
                <input
                  type="url"
                  required
                  placeholder="https://www.linkedin.com/jobs/view/..."
                  value={newJob.url}
                  onChange={(e) => setNewJob({ ...newJob, url: e.target.value })}
                  className="w-full mt-1 curator-input px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#0f172a]">Job Description (JD)</label>
                <textarea
                  required
                  rows={6}
                  placeholder="Paste complete job description requirements here..."
                  value={newJob.description}
                  onChange={(e) => setNewJob({ ...newJob, description: e.target.value })}
                  className="w-full mt-1 curator-input p-3 text-xs"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-[#e2e8f0]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="curator-btn-ghost px-3.5 py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="curator-btn-primary px-4 py-2 text-xs font-semibold"
                >
                  Save Job
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
