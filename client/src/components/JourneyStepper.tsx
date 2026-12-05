import React from 'react';
import { Check, ChevronRight } from 'lucide-react';
import type { NavTab } from './Sidebar';
import type { JourneyStepTab } from '../utils/journeyState';

interface JourneyStepperProps {
  activeTab: NavTab;
  onStepSelect: (tab: JourneyStepTab) => void;
  selectedJob?: { id: string; title: string; company: string } | null;
  activeProfileId?: string;
  activeProfileName?: string;
}

interface StepDefinition {
  id: JourneyStepTab;
  number: number;
  title: string;
  subtitle: string;
  isCompletedByState: boolean;
}

export const JourneyStepper: React.FC<JourneyStepperProps> = ({
  activeTab,
  onStepSelect,
  selectedJob,
  activeProfileId,
  activeProfileName,
}) => {
  const steps: StepDefinition[] = [
    {
      id: 'jobs',
      number: 1,
      title: 'LinkedIn Jobs',
      subtitle: selectedJob ? `${selectedJob.company} • ${selectedJob.title}` : 'Select target job',
      isCompletedByState: Boolean(selectedJob),
    },
    {
      id: 'resume',
      number: 2,
      title: 'Master Resume',
      subtitle: activeProfileName || 'Pushpit Virmani (Default)',
      isCompletedByState: Boolean(activeProfileId),
    },
    {
      id: 'tailor',
      number: 3,
      title: 'Tailor & Review',
      subtitle: selectedJob ? 'AI Diff & ATS Tuning' : 'Ready to tailor',
      isCompletedByState: false,
    },
    {
      id: 'templates',
      number: 4,
      title: 'Resume Studio',
      subtitle:
        activeProfileId && activeProfileId !== 'default'
          ? `${activeProfileName || 'Custom'} — Master`
          : 'Templates & Export',
      isCompletedByState: false,
    },
  ];

  const currentIndex = steps.findIndex((step) => step.id === activeTab);

  return (
    <nav
      aria-label="Guided 4-Step Journey"
      className="bg-white border-b border-[#e2e8f0] px-6 py-2.5 shrink-0 z-10 print:hidden"
    >
      <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-1.5">
        {steps.map((step, index) => {
          const isCurrent = activeTab === step.id;
          const isCompleted =
            !isCurrent &&
            ((currentIndex >= 0 && index < currentIndex) || step.isCompletedByState);

          return (
            <React.Fragment key={step.id}>
              <button
                type="button"
                onClick={() => onStepSelect(step.id)}
                aria-current={isCurrent ? 'step' : undefined}
                className={`flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition-all ${
                  isCurrent
                    ? 'bg-[#eef2ff] border-[#4f46e5] ring-1 ring-[#4f46e5]/20 shadow-sm'
                    : isCompleted
                    ? 'bg-white border-[#e2e8f0] hover:border-[#c7d2fe] hover:bg-[#faf8ff]'
                    : 'bg-[#faf8ff] border-[#e2e8f0] hover:border-[#cbd5e1] hover:bg-white'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-bold shrink-0 transition-colors ${
                    isCurrent
                      ? 'bg-[#4f46e5] text-white'
                      : isCompleted
                      ? 'bg-emerald-50 text-[#10b981] border border-emerald-200'
                      : 'bg-white text-[#64748b] border border-[#e2e8f0]'
                  }`}
                >
                  {isCompleted ? <Check className="w-3.5 h-3.5 text-[#10b981]" /> : step.number}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-xs font-display truncate ${
                        isCurrent
                          ? 'text-[#0f172a] font-bold'
                          : isCompleted
                          ? 'text-[#0f172a] font-semibold'
                          : 'text-[#475569] font-semibold'
                      }`}
                    >
                      {step.title}
                    </span>
                    {isCurrent && (
                      <span className="text-[10px] font-mono font-semibold px-1.5 py-0.2 rounded bg-white text-[#4f46e5] border border-indigo-200 shrink-0">
                        Step {step.number}
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-[11px] truncate mt-0.5 ${
                      isCurrent
                        ? 'text-[#4f46e5] font-medium'
                        : isCompleted
                        ? 'text-[#64748b]'
                        : 'text-[#94a3b8]'
                    }`}
                    title={step.subtitle}
                  >
                    {step.subtitle}
                  </p>
                </div>
              </button>

              {index < steps.length - 1 && (
                <ChevronRight
                  className="w-4 h-4 text-[#cbd5e1] shrink-0 hidden md:block"
                  aria-hidden="true"
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </nav>
  );
};
