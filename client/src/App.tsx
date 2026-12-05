import React, { useState } from 'react';
import { Sidebar, NavTab } from './components/Sidebar';
import { Header } from './components/Header';
import { OverviewDashboard } from './components/OverviewDashboard';
import { JobsFeedPanel } from './components/JobsFeedPanel';
import { MasterResumeEditor } from './components/MasterResumeEditor';
import { SettingsPanel } from './components/SettingsPanel';
import { TailorStudio } from './components/TailorStudio';
import { ResumeStudio } from './components/ResumeStudio';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [activeProfileId, setActiveProfileId] = useState<string>('default');
  const [preselectedJobId, setPreselectedJobId] = useState<string | null>(null);
  const [tailorJobId, setTailorJobId] = useState<string | null>(null);

  const getHeaderInfo = () => {
    switch (activeTab) {
      case 'overview':
        return { title: 'Overview Dashboard', subtitle: 'Targeted PM jobs, active schedule & quick metrics' };
      case 'jobs':
        return { title: 'LinkedIn Job Feed', subtitle: 'Search, filter, and queue PM postings for resume tailoring' };
      case 'resume':
        return { title: 'Master Resume Profile', subtitle: 'Pushpit Virmani • Senior Product Manager Master Profile' };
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
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Main Fluid Canvas */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-[#faf8ff]">
        {activeTab !== 'templates' && <Header title={title} subtitle={subtitle} />}

        <main className={`flex-1 overflow-y-auto ${activeTab === 'templates' ? 'p-0 overflow-hidden' : 'p-6 curator-desk'}`}>
          {activeTab === 'overview' && (
            <OverviewDashboard
              onNavigate={(tab, jobId) => {
                if (jobId) {
                  if (tab === 'templates') {
                    setPreselectedJobId(jobId);
                  } else {
                    setTailorJobId(jobId);
                  }
                }
                setActiveTab(tab);
              }}
            />
          )}

          {activeTab === 'jobs' && (
            <JobsFeedPanel
              onTailorJobs={() => setActiveTab('tailor')}
              onNavigateToTailor={(jobId) => {
                setTailorJobId(jobId);
                setActiveTab('tailor');
              }}
              onOpenInResumeBuilder={(jobId) => {
                setPreselectedJobId(jobId);
                setActiveTab('templates');
              }}
            />
          )}

          {activeTab === 'resume' && (
            <MasterResumeEditor
              activeProfileId={activeProfileId}
              onProfileChange={setActiveProfileId}
            />
          )}

          {activeTab === 'tailor' && (
            <TailorStudio initialJobId={tailorJobId} />
          )}

          {activeTab === 'templates' && (
            <ResumeStudio
              preselectedJobId={preselectedJobId}
              onConsumePreselectedJob={() => setPreselectedJobId(null)}
              activeProfileId={activeProfileId}
              onProfileChange={setActiveProfileId}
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
