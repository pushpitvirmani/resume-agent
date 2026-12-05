import React, { useEffect, useRef, useState } from 'react';
import { Sidebar, NavTab } from './components/Sidebar';
import { Header } from './components/Header';
import { JourneyStepper } from './components/JourneyStepper';
import { OverviewDashboard } from './components/OverviewDashboard';
import { JobsFeedPanel } from './components/JobsFeedPanel';
import { MasterResumeEditor } from './components/MasterResumeEditor';
import { SettingsPanel } from './components/SettingsPanel';
import { TailorStudio } from './components/TailorStudio';
import { ResumeStudio } from './components/ResumeStudio';
import { api } from './services/api';
import { JobItem, ProfileItem } from './types';
import { resolveStep4PreselectedJob, JourneyStepTab } from './utils/journeyState';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [activeProfileId, setActiveProfileId] = useState<string>('default');
  const [profiles, setProfiles] = useState<ProfileItem[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [selectedJob, setSelectedJob] = useState<JobItem | null>(null);
  const [preselectedJobId, setPreselectedJobId] = useState<string | null>(null);
  const latestSelectedJobIdRef = useRef<string | null>(null);

  useEffect(() => {
    api
      .getProfiles()
      .then(setProfiles)
      .catch(() => {});
  }, [activeProfileId]);

  const handleSelectJobId = async (jobId: string) => {
    latestSelectedJobIdRef.current = jobId;
    setSelectedJobId(jobId);
    if (selectedJob?.id !== jobId) {
      try {
        const list = await api.getJobs();
        const found = list.find((j) => j.id === jobId) || null;
        if (latestSelectedJobIdRef.current === jobId) {
          setSelectedJob(found);
        }
      } catch {
        // Keep selectedJobId updated even if metadata lookup fails
      }
    }
  };

  const navigateToStep = (targetTab: NavTab) => {
    if (targetTab === 'templates') {
      const nextPreselected = resolveStep4PreselectedJob({
        activeProfileId,
        journeyJobId: selectedJobId,
        isAdvancingFromTailor: activeTab === 'tailor',
      });
      setPreselectedJobId(nextPreselected);
    } else {
      setPreselectedJobId(null);
    }
    setActiveTab(targetTab);
  };

  const activeProfileName =
    profiles.find((p) => p.id === activeProfileId)?.name || 'Pushpit Virmani (Default)';

  const getHeaderInfo = () => {
    switch (activeTab) {
      case 'overview':
        return { title: 'Overview Dashboard', subtitle: 'Targeted PM jobs, active schedule & quick metrics' };
      case 'jobs':
        return { title: 'LinkedIn Job Feed', subtitle: 'Search, filter, and queue PM postings for resume tailoring' };
      case 'resume':
        return {
          title: 'Master Resume Profile',
          subtitle:
            activeProfileId === 'default'
              ? `${activeProfileName} • Senior Product Manager Master Profile`
              : `${activeProfileName} • Custom Master Resume Profile`,
        };
      case 'tailor':
        return { title: 'Tailor & Review Studio', subtitle: 'Side-by-side diff, keyword alignment, and iterative AI feedback' };
      case 'templates':
        return { title: 'Curator Resume Studio', subtitle: 'Tactile paper workstation • High-scoring ATS templates targeted at FAANG & AI startups' };
      case 'settings':
        return { title: 'Settings Center', subtitle: 'Scraper limits, date cutoff filters, AI provider, and learned guidelines' };
      default:
        return { title: 'Dashboard', subtitle: '' };
    }
  };

  const { title, subtitle } = getHeaderInfo();

  return (
    <div className="flex h-screen bg-[#faf8ff] text-[#0f172a] overflow-hidden font-sans antialiased">
      {/* Curator Studio Asymmetrical Left Navigation Rail */}
      <Sidebar activeTab={activeTab} onTabChange={navigateToStep} />

      {/* Main Fluid Canvas */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-[#faf8ff]">
        {activeTab !== 'templates' && <Header title={title} subtitle={subtitle} />}

        {(['jobs', 'resume', 'tailor', 'templates'] as NavTab[]).includes(activeTab) && (
          <JourneyStepper
            activeTab={activeTab}
            onStepSelect={(step: JourneyStepTab) => navigateToStep(step)}
            selectedJob={selectedJob}
            activeProfileId={activeProfileId}
            activeProfileName={activeProfileName}
          />
        )}

        <main className={`flex-1 overflow-y-auto ${activeTab === 'templates' ? 'p-0 overflow-hidden' : 'p-6 curator-desk'}`}>
          {activeTab === 'overview' && (
            <OverviewDashboard
              onNavigate={(tab, jobId, profileId) => {
                if (profileId) setActiveProfileId(profileId);
                if (jobId) {
                  handleSelectJobId(jobId);
                  if (tab === 'templates') {
                    setPreselectedJobId(jobId);
                    setActiveTab('templates');
                    return;
                  }
                } else if (tab === 'jobs' || tab === 'templates') {
                  setPreselectedJobId(null);
                }
                navigateToStep(tab);
              }}
            />
          )}

          {activeTab === 'jobs' && (
            <JobsFeedPanel
              selectedJobId={selectedJobId}
              onSelectJob={(job) => {
                latestSelectedJobIdRef.current = job.id;
                setSelectedJobId(job.id);
                setSelectedJob(job);
              }}
              onNextStep={() => navigateToStep('resume')}
              onTailorJobs={() => navigateToStep('tailor')}
              onNavigateToTailor={(jobId) => {
                handleSelectJobId(jobId);
                setPreselectedJobId(null);
                setActiveTab('tailor');
              }}
              onOpenInResumeBuilder={(jobId) => {
                handleSelectJobId(jobId);
                setPreselectedJobId(jobId);
                setActiveTab('templates');
              }}
            />
          )}

          {activeTab === 'resume' && (
            <MasterResumeEditor
              activeProfileId={activeProfileId}
              onProfileChange={setActiveProfileId}
              onNextStep={() => navigateToStep('tailor')}
              onBackStep={() => navigateToStep('jobs')}
              selectedJobLabel={selectedJob ? `${selectedJob.company} — ${selectedJob.title}` : null}
              selectedJob={selectedJob}
            />
          )}

          {activeTab === 'tailor' && (
            <TailorStudio
              initialJobId={selectedJobId}
              activeProfileId={activeProfileId}
              onProfileChange={setActiveProfileId}
              onJobChange={handleSelectJobId}
              onNextStep={() => navigateToStep('templates')}
            />
          )}

          {activeTab === 'templates' && (
            <ResumeStudio
              preselectedJobId={preselectedJobId}
              onConsumePreselectedJob={() => setPreselectedJobId(null)}
              activeProfileId={activeProfileId}
              onProfileChange={setActiveProfileId}
              onBackStep={() => navigateToStep('tailor')}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsPanel />
          )}
        </main>
      </div>
    </div>
  );
};

export default App;
