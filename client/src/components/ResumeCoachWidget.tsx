import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Sparkles,
  X,
  Send,
  Loader2,
  Brain,
  Check,
  Plus,
  RefreshCw,
  Trash2,
  HelpCircle,
  Briefcase,
  SearchCheck,
  Wand2,
  ChevronRight,
  FileText,
  RotateCcw,
  Save,
} from 'lucide-react';
import { api } from '../services/api';
import {
  CoachChatMessageItem,
  CoachClarifyingQuestion,
  CoachMemoryItem,
  CoachWorkExSuggestion,
  JobItem,
} from '../types';

export interface CoachCurrentResumePayload {
  name?: string;
  email?: string;
  phone?: string;
  location?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  templateId?: string;
  summary?: string;
  experience: Array<{
    company: string;
    role: string;
    location?: string;
    startDate?: string;
    endDate?: string;
    bullets: string[];
  }>;
  skills?: any[];
  education?: any[];
  projects?: any[];
  certifications?: any[];
}

interface ResumeCoachWidgetProps {
  profileId: string;
  jobId?: string | null;
  sectionLabel?: string;
  currentResume: CoachCurrentResumePayload | null;
  targetJob?: JobItem | null;
  onReplaceWorkExBullet: (roleIndex: number, bulletIndex: number, newText: string) => void;
  onAddExtraWorkExBullet: (roleIndex: number, newText: string) => void;
}

const COACH_AVATAR_SRC = '/coach-avatar.jpg';

const PLACEHOLDER_REGEX = /\[(?:Score\/10|\d+(?:\.\d+)?\/10|X%?|\$[A-Z0-9]+|[A-Z][A-Za-z0-9%$\/+-]{0,14})\]/;
const INLINE_TOKEN_REGEX =
  /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[(?:Score\/10|\d+(?:\.\d+)?\/10|X%?|\$[A-Z0-9]+|[A-Z][A-Za-z0-9%$\/+-]{0,14})\])/g;

function renderInlineCoachText(text: string): React.ReactNode {
  const parts = text.split(INLINE_TOKEN_REGEX);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#0f172a]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-[#475569]">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      const inner = part.slice(1, -1);
      if (PLACEHOLDER_REGEX.test(`[${inner}]`) || inner.includes('/10') || inner.includes('%') || inner.includes('$')) {
        return (
          <span
            key={idx}
            className="px-1 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-200 font-mono text-[10px] font-semibold"
          >
            {inner}
          </span>
        );
      }
      return (
        <code
          key={idx}
          className="px-1 py-0.2 rounded bg-[#f1f5f9] text-[#4f46e5] border border-[#e2e8f0] font-mono text-[10px]"
        >
          {inner}
        </code>
      );
    }
    if (part.startsWith('[') && part.endsWith(']') && PLACEHOLDER_REGEX.test(part)) {
      return (
        <span
          key={idx}
          className="px-1 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-200 font-mono text-[10px] font-semibold"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderCoachMarkdown(text: string): React.ReactNode {
  const lines = text.split(/\r?\n/);
  const elements: React.ReactNode[] = [];
  let listItems: Array<{ ordered: boolean; marker: string; text: string }> = [];
  let keyCounter = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    const items = listItems;
    listItems = [];
    elements.push(
      <ul key={`list_${keyCounter++}`} className="space-y-1 my-1">
        {items.map((item, idx) => (
          <li key={idx} className="flex items-start gap-1.5 text-xs text-[#0f172a] leading-relaxed">
            <span className="font-mono text-[10px] font-bold text-[#4f46e5] mt-0.5 shrink-0">
              {item.ordered ? item.marker : '•'}
            </span>
            <span className="flex-1 min-w-0">{renderInlineCoachText(item.text)}</span>
          </li>
        ))}
      </ul>
    );
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushList();
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      flushList();
      elements.push(<hr key={`hr_${keyCounter++}`} className="border-t border-[#e2e8f0] my-2" />);
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushList();
      const level = headingMatch[1].length;
      elements.push(
        <div
          key={`h_${keyCounter++}`}
          className={`font-display font-bold text-[#0f172a] mt-2 mb-1 ${
            level === 1 ? 'text-[13px]' : level === 2 ? 'text-xs' : 'text-[11px] uppercase tracking-wider text-[#4f46e5]'
          }`}
        >
          {renderInlineCoachText(headingMatch[2])}
        </div>
      );
      continue;
    }

    const orderedMatch = trimmed.match(/^(\d+\.)\s+(.+)$/);
    if (orderedMatch) {
      listItems.push({ ordered: true, marker: orderedMatch[1], text: orderedMatch[2] });
      continue;
    }

    const bulletMatch = trimmed.match(/^(?:[-*•])\s+(.+)$/);
    if (bulletMatch) {
      listItems.push({ ordered: false, marker: '•', text: bulletMatch[1] });
      continue;
    }

    flushList();
    elements.push(
      <p key={`p_${keyCounter++}`} className="text-xs text-[#0f172a] leading-relaxed my-1">
        {renderInlineCoachText(trimmed)}
      </p>
    );
  }

  flushList();
  return <div className="space-y-0.5">{elements}</div>;
}

export const ResumeCoachWidget: React.FC<ResumeCoachWidgetProps> = ({
  profileId,
  jobId,
  sectionLabel = 'Tailor & Review',
  currentResume,
  targetJob,
  onReplaceWorkExBullet,
  onAddExtraWorkExBullet,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activePane, setActivePane] = useState<'chat' | 'memory' | 'prompt'>('chat');
  const [loadingState, setLoadingState] = useState(false);
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<CoachChatMessageItem[]>([]);
  const [memories, setMemories] = useState<CoachMemoryItem[]>([]);
  const [modelLabel, setModelLabel] = useState('Claude Opus 5.5 (Medium)');
  const [inputText, setInputText] = useState('');

  // Stored system prompt state
  const [storedPrompt, setStoredPrompt] = useState('');
  const [promptDraft, setPromptDraft] = useState('');
  const [loadingPrompt, setLoadingPrompt] = useState(false);
  const [savingPrompt, setSavingPrompt] = useState(false);
  const [promptUpdatedAt, setPromptUpdatedAt] = useState<string | null>(null);
  const [promptSavedNotice, setPromptSavedNotice] = useState<string | null>(null);

  // Question draft answers keyed by question id
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [savedQuestionIds, setSavedQuestionIds] = useState<Record<string, boolean>>({});
  const [appliedSuggestionIds, setAppliedSuggestionIds] = useState<Record<string, boolean>>({});

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  useEffect(() => {
    let cancelled = false;
    async function loadState() {
      try {
        setLoadingState(true);
        const res = await api.getCoachState(profileId);
        if (cancelled) return;
        setMessages(res.messages || []);
        setMemories(res.memories || []);
        if (res.modelLabel) setModelLabel(res.modelLabel);
      } catch (err) {
        console.error('Failed to load coach state:', err);
      } finally {
        if (!cancelled) setLoadingState(false);
      }
    }
    loadState();
    return () => {
      cancelled = true;
    };
  }, [profileId]);

  useEffect(() => {
    let cancelled = false;
    async function loadPrompt() {
      try {
        setLoadingPrompt(true);
        const res = await api.getCoachPrompt();
        if (cancelled) return;
        setStoredPrompt(res.systemPrompt);
        setPromptDraft(res.systemPrompt);
        setPromptUpdatedAt(res.updatedAt || null);
      } catch (err) {
        console.error('Failed to load stored coach prompt:', err);
      } finally {
        if (!cancelled) setLoadingPrompt(false);
      }
    }
    loadPrompt();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (isOpen && activePane === 'chat') {
      scrollToBottom();
    }
  }, [isOpen, messages.length, sending, activePane]);

  const runInteraction = async (opts: {
    mode: 'analyze' | 'suggest' | 'answer' | 'chat';
    userMessage?: string;
    answers?: Array<{ question: string; answer: string; roleContext?: string }>;
  }) => {
    if (!currentResume || sending) return;

    const optimisticText =
      opts.mode === 'analyze'
        ? 'Read and analyze my current resume, and ask clarifying questions where needed.'
        : opts.mode === 'suggest'
        ? 'Suggest improved and extra Work Experience bullet points for my current roles.'
        : opts.mode === 'answer'
        ? (opts.answers || []).map((a) => `Q: ${a.question}\nA: ${a.answer}`).join('\n\n')
        : opts.userMessage || '';

    const tempUserMsg: CoachChatMessageItem = {
      id: `temp_${Date.now()}`,
      profileId,
      jobId: jobId || null,
      sender: 'user',
      mode: opts.mode,
      content: optimisticText,
      clarifyingQuestions: [],
      suggestions: [],
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempUserMsg]);
    setSending(true);
    setActivePane('chat');

    try {
      const res = await api.interactWithCoach({
        profileId,
        jobId: jobId || undefined,
        mode: opts.mode,
        userMessage: opts.userMessage,
        answers: opts.answers,
        currentResume,
        targetJob: targetJob
          ? {
              title: targetJob.title,
              company: targetJob.company,
              description: targetJob.description,
            }
          : null,
      });

      setMessages((prev) => [...prev, res.assistantMessage]);
      setMemories(res.memories || []);
      if (res.modelLabel) setModelLabel(res.modelLabel);
    } catch (err: any) {
      const errMsg: CoachChatMessageItem = {
        id: `err_${Date.now()}`,
        profileId,
        jobId: jobId || null,
        sender: 'assistant',
        mode: 'error',
        content: `Unable to reach the Work-Ex Resume Analyst right now: ${err.message || 'Unknown error'}`,
        clarifyingQuestions: [],
        suggestions: [],
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setSending(false);
      scrollToBottom();
    }
  };

  const handleSubmitSingleAnswer = async (q: CoachClarifyingQuestion) => {
    const val = (answerDrafts[q.id] || '').trim();
    if (!val || sending) return;
    setSavedQuestionIds((prev) => ({ ...prev, [q.id]: true }));
    await runInteraction({
      mode: 'answer',
      answers: [
        {
          question: q.question,
          answer: val,
          roleContext: `${q.company} — ${q.role}`.trim(),
        },
      ],
    });
    setAnswerDrafts((prev) => {
      const next = { ...prev };
      delete next[q.id];
      return next;
    });
  };

  const handleSubmitAllAnswers = async (questions: CoachClarifyingQuestion[]) => {
    const filled = questions
      .map((q) => ({ q, ans: (answerDrafts[q.id] || '').trim() }))
      .filter((x) => x.ans.length > 0);
    if (filled.length === 0 || sending) return;

    const markMap: Record<string, boolean> = {};
    for (const item of filled) markMap[item.q.id] = true;
    setSavedQuestionIds((prev) => ({ ...prev, ...markMap }));

    await runInteraction({
      mode: 'answer',
      answers: filled.map(({ q, ans }) => ({
        question: q.question,
        answer: ans,
        roleContext: `${q.company} — ${q.role}`.trim(),
      })),
    });

    setAnswerDrafts((prev) => {
      const next = { ...prev };
      for (const item of filled) delete next[item.q.id];
      return next;
    });
  };

  const handleApplySuggestion = (s: CoachWorkExSuggestion) => {
    if (s.type === 'improved_existing' && typeof s.bulletIndex === 'number') {
      onReplaceWorkExBullet(s.roleIndex, s.bulletIndex, s.suggestedBullet);
    } else {
      onAddExtraWorkExBullet(s.roleIndex, s.suggestedBullet);
    }
    setAppliedSuggestionIds((prev) => ({ ...prev, [s.id]: true }));
  };

  const handleDeleteMemory = async (id: string) => {
    try {
      await api.deleteCoachMemory(id);
      setMemories((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      console.error('Failed to delete memory:', err);
    }
  };

  const handleClearChat = async () => {
    try {
      await api.clearCoachMessages(profileId);
      setMessages([]);
    } catch (err) {
      console.error('Failed to clear chat:', err);
    }
  };

  const handleSavePrompt = async () => {
    if (!promptDraft.trim() || savingPrompt) return;
    try {
      setSavingPrompt(true);
      const res = await api.updateCoachPrompt(promptDraft);
      setStoredPrompt(res.systemPrompt);
      setPromptDraft(res.systemPrompt);
      setPromptUpdatedAt(res.updatedAt);
      setPromptSavedNotice('Saved to SQLite');
      setTimeout(() => setPromptSavedNotice(null), 3000);
    } catch (err) {
      console.error('Failed to save coach prompt:', err);
    } finally {
      setSavingPrompt(false);
    }
  };

  const handleResetPrompt = async () => {
    if (savingPrompt) return;
    try {
      setSavingPrompt(true);
      const res = await api.resetCoachPrompt();
      setStoredPrompt(res.systemPrompt);
      setPromptDraft(res.systemPrompt);
      setPromptUpdatedAt(res.updatedAt);
      setPromptSavedNotice('Reset to Default');
      setTimeout(() => setPromptSavedNotice(null), 3000);
    } catch (err) {
      console.error('Failed to reset coach prompt:', err);
    } finally {
      setSavingPrompt(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || sending) return;
    setInputText('');
    await runInteraction({ mode: 'chat', userMessage: trimmed });
  };

  return (
    <>
      {/* Floating Animated Launcher Button */}
      {!isOpen && (
        <div className="fixed bottom-6 right-6 z-40 group">
          <span className="coach-halo-ring absolute inset-0 rounded-full bg-indigo-500/30 pointer-events-none" />
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="coach-fab-float relative flex items-center justify-center w-14 h-14 rounded-full bg-white shadow-curator-float hover:shadow-xl hover:scale-[1.06] active:scale-95 transition-all cursor-pointer border-2 border-[#4f46e5]/30 overflow-hidden"
            title="Open AI Resume Coach"
            aria-label="Open AI Resume Coach"
          >
            <img
              src={COACH_AVATAR_SRC}
              alt="AI Resume Coach"
              className="w-full h-full object-cover scale-[1.35]"
              draggable={false}
            />
          </button>
        </div>
      )}

      {/* Expandable Floating Chat Drawer */}
      {isOpen && (
        <div className="coach-drawer-enter fixed bottom-5 right-5 z-50 w-[430px] max-w-[calc(100vw-2rem)] h-[610px] max-h-[calc(100vh-5rem)] bg-white border border-[#e2e8f0] rounded-2xl shadow-curator-float flex flex-col overflow-hidden text-[#0f172a]">
          {/* Widget Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-indigo-50/90 via-white to-purple-50/90 border-b border-[#e2e8f0] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-full bg-white border border-indigo-200 overflow-hidden flex items-center justify-center shadow-sm shrink-0">
                <img
                  src={COACH_AVATAR_SRC}
                  alt="AI Resume Coach"
                  className="w-full h-full object-cover scale-[1.35]"
                  draggable={false}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-display text-xs font-bold text-[#0f172a] truncate">
                    Work-Ex Resume Analyst
                  </h3>
                  <span className="px-1.5 py-0.5 rounded-full bg-purple-50 border border-purple-200 text-[#6d28d9] text-[9px] font-mono font-semibold shrink-0">
                    {modelLabel}
                  </span>
                </div>
                <p className="text-[10px] text-[#64748b] truncate">
                  {sectionLabel} • {currentResume?.experience?.length || 0} Work-Ex roles •{' '}
                  {targetJob ? `${targetJob.company}` : 'Pending JD'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setActivePane(activePane === 'prompt' ? 'chat' : 'prompt')}
                className={`px-2 py-1 rounded-lg text-[10px] font-mono font-semibold border flex items-center gap-1 transition-all ${
                  activePane === 'prompt'
                    ? 'bg-[#4f46e5] text-white border-[#4f46e5]'
                    : 'bg-white text-[#475569] border-[#e2e8f0] hover:border-indigo-300 hover:text-[#4f46e5]'
                }`}
                title="Inspect or update the stored Senior Recruiter & ATS Specialist prompt"
              >
                <FileText className="w-3 h-3" />
                <span>Prompt</span>
              </button>

              <button
                type="button"
                onClick={() => setActivePane(activePane === 'memory' ? 'chat' : 'memory')}
                className={`px-2 py-1 rounded-lg text-[10px] font-mono font-semibold border flex items-center gap-1 transition-all ${
                  activePane === 'memory'
                    ? 'bg-[#4f46e5] text-white border-[#4f46e5]'
                    : 'bg-white text-[#4f46e5] border-[#e2e8f0] hover:border-indigo-300'
                }`}
                title="View saved Q&A context persisted across sessions"
              >
                <Brain className="w-3 h-3" />
                <span>{memories.length}</span>
              </button>

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearChat}
                  className="p-1.5 rounded-lg text-[#64748b] hover:text-[#0f172a] hover:bg-[#f1f5f9] transition-colors"
                  title="Clear conversation view (keeps learned memory)"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-[#64748b] hover:text-[#0f172a] hover:bg-[#f1f5f9] transition-colors"
                title="Minimize widget"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Persistent Quick Actions Strip (First Option: Read & Analyze Resume) */}
          <div className="px-3.5 py-2 bg-white border-b border-[#e2e8f0] flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => runInteraction({ mode: 'analyze' })}
              disabled={sending || !currentResume}
              className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-all disabled:opacity-50 cursor-pointer"
            >
              <SearchCheck className="w-3.5 h-3.5 shrink-0" />
              <span>1. Read &amp; Analyze Resume</span>
            </button>

            <button
              type="button"
              onClick={() => runInteraction({ mode: 'suggest' })}
              disabled={sending || !currentResume}
              className="flex-1 py-1.5 px-2.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-[#6d28d9] border border-purple-200 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5 shrink-0" />
              <span>2. Suggest Work-Ex Points</span>
            </button>
          </div>

          {/* Main Scrollable Area: Stored Prompt Viewer, Saved Memory Vault, OR Chat Stream */}
          {activePane === 'prompt' ? (
            <div className="flex-1 overflow-y-auto p-4 bg-[#faf8ff] space-y-3 coach-card-enter flex flex-col">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="font-display text-xs font-bold text-[#0f172a] flex items-center gap-1.5">
                    <span>Stored System Prompt</span>
                    {promptSavedNotice && (
                      <span className="coach-pop-check px-1.5 py-0.5 rounded-full bg-[#ecfdf5] text-[#065f46] border border-[#a7f3d0] text-[9px] font-mono font-semibold">
                        {promptSavedNotice}
                      </span>
                    )}
                  </h4>
                  <p className="text-[10px] text-[#64748b]">
                    Persisted in SQLite and active across Master Resume &amp; Tailor Studio.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePane('chat')}
                  className="text-[11px] font-semibold text-[#4f46e5] hover:underline shrink-0"
                >
                  Back to Chat
                </button>
              </div>

              {loadingPrompt ? (
                <div className="flex-1 flex items-center justify-center text-xs text-[#64748b] gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#4f46e5]" />
                  <span>Loading stored prompt...</span>
                </div>
              ) : (
                <>
                  <textarea
                    value={promptDraft}
                    onChange={(e) => setPromptDraft(e.target.value)}
                    className="flex-1 min-h-[260px] w-full bg-white border border-[#e2e8f0] rounded-xl p-3 text-[11px] font-mono text-[#0f172a] leading-relaxed focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-indigo-100 resize-none"
                    placeholder="Enter Coach Widget System Prompt..."
                  />
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[10px] font-mono text-[#64748b] truncate">
                      {promptUpdatedAt
                        ? `Updated: ${new Date(promptUpdatedAt).toLocaleString()}`
                        : 'Synced with SQLite'}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={handleResetPrompt}
                        disabled={savingPrompt}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-[#e2e8f0] hover:border-indigo-300 text-[#475569] text-[11px] font-semibold flex items-center gap-1 transition-all disabled:opacity-50 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset Default</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSavePrompt}
                        disabled={savingPrompt || promptDraft.trim() === storedPrompt.trim() || promptDraft.trim().length < 20}
                        className="px-3 py-1.5 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-[11px] font-semibold flex items-center gap-1 shadow-sm transition-all disabled:opacity-40 cursor-pointer"
                      >
                        {savingPrompt ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Save className="w-3 h-3" />
                        )}
                        <span>Save Stored Prompt</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : activePane === 'memory' ? (
            <div className="flex-1 overflow-y-auto p-4 bg-[#faf8ff] space-y-3 coach-card-enter">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-display text-xs font-bold text-[#0f172a]">
                    Saved Resume Context Memory ({memories.length})
                  </h4>
                  <p className="text-[10px] text-[#64748b]">
                    Every answer you provide is persisted here and automatically informs future suggestions.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePane('chat')}
                  className="text-[11px] font-semibold text-[#4f46e5] hover:underline"
                >
                  Back to Chat
                </button>
              </div>

              {memories.length === 0 ? (
                <div className="p-6 text-center bg-white border border-[#e2e8f0] rounded-xl text-xs text-[#64748b]">
                  No answers saved yet. Click <strong>"Read &amp; Analyze Resume"</strong> and answer a clarifying question to build persistent memory.
                </div>
              ) : (
                memories.map((mem) => (
                  <div
                    key={mem.id}
                    className="p-3 rounded-xl bg-white border border-[#e2e8f0] shadow-sm space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-50 text-[#4f46e5] border border-indigo-200 font-semibold truncate">
                        {mem.roleContext || 'Work Experience'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteMemory(mem.id)}
                        className="text-[#94a3b8] hover:text-[#ef4444] p-1 rounded hover:bg-rose-50 transition-colors"
                        title="Remove saved memory"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <p className="text-[11px] font-semibold text-[#475569]">
                      Q: {mem.question}
                    </p>
                    <p className="text-xs text-[#0f172a] bg-[#faf8ff] p-2 rounded-lg border border-[#e2e8f0]/80">
                      {mem.answer}
                    </p>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-3.5 bg-[#faf8ff] space-y-3.5">
              {loadingState ? (
                <div className="h-48 flex items-center justify-center text-xs text-[#64748b] gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#4f46e5]" />
                  <span>Loading Work-Ex Coach &amp; saved memory...</span>
                </div>
              ) : messages.length === 0 ? (
                <div className="coach-card-enter p-4 rounded-xl bg-white border border-[#e2e8f0] shadow-curator-card space-y-3">
                  <div className="flex items-start gap-2.5">
                    <div className="w-12 h-12 rounded-full bg-white border border-indigo-200 overflow-hidden shrink-0 shadow-sm">
                      <img
                        src={COACH_AVATAR_SRC}
                        alt="AI Resume Coach"
                        className="w-full h-full object-cover scale-[1.35]"
                        draggable={false}
                      />
                    </div>
                    <div>
                      <h4 className="font-display text-xs font-bold text-[#0f172a]">
                        Start with Your Live Work Experience
                      </h4>
                      <p className="text-[11px] text-[#475569] mt-0.5 leading-relaxed">
                        Powered by <strong>{modelLabel}</strong> &amp; your stored Senior Recruiter &amp; ATS Specialist prompt. I read your active resume ({currentResume?.experience?.length || 0} roles), audit ATS structure &amp; keywords, ask targeted questions where metrics are missing, and suggest refined + extra bullets for <strong>Work Experience</strong>.
                      </p>
                      <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-[#4f46e5] border border-indigo-200 text-[9px] font-mono font-semibold">
                          Stored Prompt Active
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-50 text-[#475569] border border-[#e2e8f0] text-[9px] font-mono">
                          {sectionLabel}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => runInteraction({ mode: 'analyze' })}
                    disabled={!currentResume}
                    className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#4f46e5] to-[#6366f1] hover:from-[#4338ca] hover:to-[#4f46e5] text-white text-xs font-semibold flex items-center justify-between shadow-sm transition-all cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <SearchCheck className="w-4 h-4" />
                      <span>1. Read &amp; Analyze My Resume</span>
                    </span>
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  {memories.length > 0 && (
                    <div className="p-2.5 rounded-lg bg-[#ecfdf5] border border-[#a7f3d0] text-[11px] text-[#065f46] flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Brain className="w-3.5 h-3.5 text-[#10b981]" />
                        {memories.length} learned Q&amp;A fact{memories.length === 1 ? '' : 's'} active
                      </span>
                      <button
                        type="button"
                        onClick={() => setActivePane('memory')}
                        className="font-mono text-[10px] underline font-semibold"
                      >
                        Inspect
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                messages.map((msg) => {
                  const isUser = msg.sender === 'user';
                  const hasMultipleDrafts =
                    msg.clarifyingQuestions &&
                    msg.clarifyingQuestions.filter((q) => (answerDrafts[q.id] || '').trim().length > 0).length > 1;

                  return (
                    <div
                      key={msg.id}
                      className={`coach-card-enter flex flex-col ${
                        isUser ? 'items-end' : 'items-start'
                      } space-y-2`}
                    >
                      <div
                        className={`max-w-[92%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-sm ${
                          isUser
                            ? 'bg-[#4f46e5] text-white rounded-br-sm whitespace-pre-line'
                            : 'bg-white border border-[#e2e8f0] text-[#0f172a] rounded-bl-sm'
                        }`}
                      >
                        {isUser ? msg.content : renderCoachMarkdown(msg.content)}
                      </div>

                      {/* Clarifying Question Cards (Saved Permanently for Next Time) */}
                      {!isUser && msg.clarifyingQuestions && msg.clarifyingQuestions.length > 0 && (
                        <div className="w-full space-y-2">
                          <div className="flex items-center justify-between px-1">
                            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#6d28d9] flex items-center gap-1">
                              <HelpCircle className="w-3 h-3" />
                              Clarifying Questions (Saved to Memory)
                            </span>
                            {hasMultipleDrafts && (
                              <button
                                type="button"
                                onClick={() => handleSubmitAllAnswers(msg.clarifyingQuestions)}
                                className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#4f46e5] text-white hover:bg-[#4338ca] transition-colors"
                              >
                                Save All &amp; Suggest
                              </button>
                            )}
                          </div>

                          {msg.clarifyingQuestions.map((q) => {
                            const isSaved = savedQuestionIds[q.id];
                            const draft = answerDrafts[q.id] || '';
                            return (
                              <div
                                key={q.id}
                                className="p-3 rounded-xl bg-white border border-purple-200 shadow-sm space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-50 text-[#4f46e5] border border-indigo-100 font-semibold truncate">
                                    {q.company} • {q.role}
                                  </span>
                                  {isSaved && (
                                    <span className="coach-pop-check text-[10px] font-mono font-semibold text-[#065f46] bg-[#ecfdf5] border border-[#a7f3d0] px-1.5 py-0.5 rounded-full flex items-center gap-1">
                                      <Check className="w-2.5 h-2.5" />
                                      Saved
                                    </span>
                                  )}
                                </div>

                                <p className="text-xs font-semibold text-[#0f172a]">{q.question}</p>
                                <p className="text-[10px] text-[#64748b]">{q.whyAsked}</p>

                                <div className="flex items-center gap-1.5 pt-0.5">
                                  <input
                                    type="text"
                                    value={draft}
                                    onChange={(e) =>
                                      setAnswerDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleSubmitSingleAnswer(q);
                                      }
                                    }}
                                    placeholder="Type real metric/scope (remembered for next time)..."
                                    className="flex-1 curator-input px-2.5 py-1.5 text-[11px]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSubmitSingleAnswer(q)}
                                    disabled={!draft.trim() || sending}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#8b5cf6] hover:bg-[#7c3aed] text-white text-[11px] font-semibold disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                                  >
                                    Save
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Work-Experience-Only Bullet Suggestion Cards */}
                      {!isUser && msg.suggestions && msg.suggestions.length > 0 && (
                        <div className="w-full space-y-2">
                          <div className="px-1 text-[10px] font-mono font-bold uppercase tracking-wider text-[#0f172a] flex items-center gap-1">
                            <Briefcase className="w-3 h-3 text-[#4f46e5]" />
                            Work Experience Bullet Suggestions ({msg.suggestions.length})
                          </div>

                          {msg.suggestions.map((s) => {
                            const isApplied = appliedSuggestionIds[s.id];
                            const isUpgrade =
                              s.type === 'improved_existing' && typeof s.bulletIndex === 'number';
                            return (
                              <div
                                key={s.id}
                                className="p-3 rounded-xl bg-white border border-[#e2e8f0] hover:border-indigo-300 transition-all shadow-sm space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <span
                                    className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border ${
                                      isUpgrade
                                        ? 'bg-indigo-50 text-[#4f46e5] border-indigo-200'
                                        : 'bg-[#ecfdf5] text-[#065f46] border-[#a7f3d0]'
                                    }`}
                                  >
                                    {isUpgrade
                                      ? `Upgrade Bullet #${(s.bulletIndex ?? 0) + 1}`
                                      : '+ Extra Work-Ex Point'}
                                  </span>

                                  <span className="text-[10px] text-[#64748b] font-medium truncate max-w-[180px]">
                                    {s.company} • {s.role}
                                  </span>
                                </div>

                                {isUpgrade && s.originalBullet && (
                                  <div className="text-[10px] text-[#64748b] bg-[#f8fafc] border border-[#e2e8f0] rounded-lg px-2.5 py-1.5 line-through opacity-80">
                                    {s.originalBullet}
                                  </div>
                                )}

                                <div className="text-[11px] text-[#0f172a] leading-relaxed bg-[#faf8ff] border border-indigo-100 rounded-lg p-2.5">
                                  {renderInlineCoachText(s.suggestedBullet)}
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-0.5">
                                  <span className="text-[10px] text-[#64748b] leading-tight flex-1">
                                    {s.rationale}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleApplySuggestion(s)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 shrink-0 transition-all cursor-pointer ${
                                      isApplied
                                        ? 'coach-pop-check bg-[#ecfdf5] text-[#065f46] border border-[#a7f3d0]'
                                        : isUpgrade
                                        ? 'bg-[#4f46e5] hover:bg-[#4338ca] text-white shadow-sm'
                                        : 'bg-[#10b981] hover:bg-[#059669] text-white shadow-sm'
                                    }`}
                                  >
                                    {isApplied ? (
                                      <>
                                        <Check className="w-3 h-3" />
                                        <span>{isUpgrade ? 'Applied' : 'Added'}</span>
                                      </>
                                    ) : isUpgrade ? (
                                      <>
                                        <Sparkles className="w-3 h-3" />
                                        <span>Replace Point</span>
                                      </>
                                    ) : (
                                      <>
                                        <Plus className="w-3 h-3" />
                                        <span>Add Extra Point</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              {/* Animated Thinking Indicator */}
              {sending && (
                <div className="coach-card-enter flex items-center gap-2 bg-white border border-[#e2e8f0] rounded-2xl rounded-bl-sm px-3.5 py-2.5 w-fit shadow-sm">
                  <span className="text-[11px] font-mono text-[#6d28d9] font-medium">
                    Opus 5.5 analyzing
                  </span>
                  <div className="flex items-center gap-1 pt-0.5">
                    <span className="coach-dot-1 w-1.5 h-1.5 rounded-full bg-[#8b5cf6]" />
                    <span className="coach-dot-2 w-1.5 h-1.5 rounded-full bg-[#6366f1]" />
                    <span className="coach-dot-3 w-1.5 h-1.5 rounded-full bg-[#4f46e5]" />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}

          {/* Bottom Composer Input */}
          <form
            onSubmit={handleSendChat}
            className="p-3 bg-white border-t border-[#e2e8f0] flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={sending || !currentResume}
              placeholder="Reply to questions or ask for extra bullets on a role..."
              className="flex-1 curator-input px-3 py-2 text-xs disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || sending || !currentResume}
              className="p-2 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white shadow-sm transition-all disabled:opacity-40 cursor-pointer"
              title="Send message to Work-Ex Resume Coach"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </form>
        </div>
      )}
    </>
  );
};
