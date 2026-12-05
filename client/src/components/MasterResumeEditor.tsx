import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Save,
  RotateCcw,
  Check,
  AlertCircle,
  Loader2,
  X,
  User,
  ChevronRight,
  Layers,
  ArrowRight,
  ArrowLeft,
  Briefcase,
  Plus,
  Trash2
} from 'lucide-react';
import { api } from '../services/api';
import { ResumeProfile, ProfileItem, JobItem } from '../types';
import { ResumeUploadDropzone } from './ResumeUploadDropzone';
import { ExperienceEditor } from './ExperienceEditor';
import { ProfileModal } from './ProfileModal';
import { ResumeCoachWidget, CoachCurrentResumePayload } from './ResumeCoachWidget';

interface MasterResumeEditorProps {
  activeProfileId?: string;
  onProfileChange?: (id: string) => void;
  onNextStep?: () => void;
  onBackStep?: () => void;
  selectedJobLabel?: string | null;
  selectedJob?: JobItem | null;
}

export const MasterResumeEditor: React.FC<MasterResumeEditorProps> = ({
  activeProfileId: controlledProfileId,
  onProfileChange,
  onNextStep,
  onBackStep,
  selectedJobLabel,
  selectedJob,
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

  // Resume data state
  const [profile, setProfile] = useState<ResumeProfile | null>(null);
  const latestProfileRef = useRef<ResumeProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    latestProfileRef.current = profile;
  }, [profile]);

  // Load profiles on mount
  const loadProfiles = async () => {
    try {
      const list = await api.getProfiles();
      setProfiles(list);
      const defaultProf = list.find((p) => p.isDefault) || list[0];
      if (defaultProf && !list.some((p) => p.id === activeProfileId)) {
        setActiveProfileId(defaultProf.id);
      }
    } catch (err) {
      console.error('Failed to load profiles:', err);
    }
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  const loadResume = async (profId: string) => {
    try {
      setLoading(true);
      const data = await api.getResume(profId);
      setProfile(data);
    } catch (e: any) {
      setToast({ type: 'error', message: e.message || 'Failed to load master resume' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeProfileId) {
      loadResume(activeProfileId);
    }
  }, [activeProfileId]);

  const handleSave = async () => {
    if (!profile) return;
    try {
      setSaving(true);
      const res = await api.updateResume(profile, activeProfileId);
      setProfile(res.profile);
      setToast({
        type: 'success',
        message: `Master resume saved for "${activeProfile?.name || 'Active Profile'}"!`,
      });
      setTimeout(() => setToast(null), 4000);
    } catch (e: any) {
      setToast({ type: 'error', message: e.message || 'Failed to save master resume' });
    } finally {
      setSaving(false);
    }
  };

  const handleResetSeed = async () => {
    if (
      !window.confirm(
        `Reset master resume for "${activeProfile?.name || 'this profile'}" to default Pushpit Virmani seed?`
      )
    ) {
      return;
    }
    try {
      setSaving(true);
      const res = await api.resetResumeSeed(activeProfileId);
      setProfile(res.profile);
      setToast({ type: 'success', message: 'Master resume reset to default profile' });
      setTimeout(() => setToast(null), 4000);
    } catch (e: any) {
      setToast({ type: 'error', message: e.message });
    } finally {
      setSaving(false);
    }
  };

  const handleAddSkillTag = (catIndex: number, newSkill: string) => {
    if (!profile || !newSkill.trim()) return;
    const updatedSkills = [...profile.skills];
    updatedSkills[catIndex].skills.push(newSkill.trim());
    setProfile({ ...profile, skills: updatedSkills });
  };

  const handleRemoveSkillTag = (catIndex: number, skillIndex: number) => {
    if (!profile) return;
    const updatedSkills = [...profile.skills];
    updatedSkills[catIndex].skills.splice(skillIndex, 1);
    setProfile({ ...profile, skills: updatedSkills });
  };

  const activeProfile = profiles.find((p) => p.id === activeProfileId);

  const currentCoachResume = useMemo<CoachCurrentResumePayload | null>(() => {
    if (!profile) return null;
    return {
      name: profile.name,
      email: profile.email,
      phone: profile.phone,
      location: profile.location,
      linkedinUrl: profile.linkedinUrl,
      portfolioUrl: profile.portfolioUrl,
      templateId: profile.styling?.templateId,
      summary: profile.summary,
      experience: (profile.experience || []).map((exp) => ({
        company: exp.company,
        role: exp.role,
        location: exp.location,
        startDate: exp.startDate,
        endDate: exp.endDate,
        bullets: exp.bullets || [],
      })),
      skills: profile.skills || [],
      education: profile.education || [],
      projects: profile.projects || [],
      certifications: profile.certifications || [],
    };
  }, [profile]);

  const persistCoachUpdatedProfile = async (nextProfile: ResumeProfile, toastMsg: string) => {
    latestProfileRef.current = nextProfile;
    setProfile(nextProfile);
    try {
      const res = await api.updateResume(nextProfile, activeProfileId);
      latestProfileRef.current = res.profile;
      setProfile(res.profile);
      setToast({ type: 'success', message: toastMsg });
      setTimeout(() => setToast(null), 4000);
    } catch (e: any) {
      setToast({
        type: 'error',
        message: e?.message || 'Updated editor preview, but failed to auto-save Master Resume.',
      });
    }
  };

  const handleCoachReplaceWorkExBullet = (roleIndex: number, bulletIndex: number, newText: string) => {
    const current = latestProfileRef.current;
    if (!current || !current.experience?.[roleIndex]) return;
    const roleEntry = current.experience[roleIndex];
    const updatedBullets = [...(roleEntry.bullets || [])];
    if (bulletIndex >= 0 && bulletIndex < updatedBullets.length) {
      updatedBullets[bulletIndex] = newText;
    } else {
      updatedBullets.push(newText);
    }
    const nextProfile: ResumeProfile = {
      ...current,
      experience: current.experience.map((exp, idx) =>
        idx === roleIndex ? { ...exp, bullets: updatedBullets } : exp
      ),
    };
    void persistCoachUpdatedProfile(
      nextProfile,
      `Applied Work-Ex bullet update at ${roleEntry.company} and saved Master Resume!`
    );
  };

  const handleCoachAddExtraWorkExBullet = (roleIndex: number, newText: string) => {
    const current = latestProfileRef.current;
    if (!current || !current.experience?.[roleIndex]) return;
    const roleEntry = current.experience[roleIndex];
    const nextProfile: ResumeProfile = {
      ...current,
      experience: current.experience.map((exp, idx) =>
        idx === roleIndex ? { ...exp, bullets: [...(exp.bullets || []), newText] } : exp
      ),
    };
    void persistCoachUpdatedProfile(
      nextProfile,
      `Added extra Work-Ex bullet to ${roleEntry.company} and saved Master Resume!`
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 text-[#4f46e5] animate-spin" />
      </div>
    );
  }

  if (!profile) return null;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-24">
      {/* Multi-Profile Selector Banner (Curator Card) */}
      <div className="bg-white border border-[#e2e8f0] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-curator-card text-[#0f172a]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 rounded-lg bg-indigo-50 text-[#4f46e5] border border-indigo-200 shrink-0">
            <User className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono uppercase font-bold tracking-wider text-[#64748b]">
                Active Profile Master Resume
              </span>
              {activeProfile?.isDefault && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-[#4f46e5] border border-indigo-200 text-[10px] font-mono font-semibold">
                  Default (Pushpit Virmani)
                </span>
              )}
              {selectedJobLabel && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-[#4f46e5] border border-indigo-200 text-[10px] font-mono font-semibold max-w-xs truncate">
                  <Briefcase className="w-3 h-3 shrink-0" />
                  <span className="truncate">Target Job: {selectedJobLabel}</span>
                </span>
              )}
            </div>
            <h2 className="font-display text-base font-bold text-[#0f172a] truncate">
              {activeProfile ? activeProfile.name : 'Pushpit Virmani'}
            </h2>
            <p className="text-xs text-[#64748b]">
              All modifications & rules are strictly isolated to this profile.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onBackStep && (
            <button
              type="button"
              onClick={onBackStep}
              className="curator-btn-ghost px-3 py-2 text-xs font-medium gap-1.5"
              title="Back to Step 1: LinkedIn Jobs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            className="curator-btn-secondary px-3.5 py-2 text-xs font-semibold gap-2 shadow-sm group"
          >
            <Layers className="w-4 h-4 text-[#4f46e5]" />
            <span>Switch or Create Profile</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#94a3b8] group-hover:translate-x-0.5 transition-transform" />
          </button>
          {onNextStep && (
            <button
              type="button"
              onClick={onNextStep}
              className="curator-btn-primary px-4 py-2 text-xs font-semibold gap-1.5"
            >
              <span>Next: Tailor & Review</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Upload Dropzone Header */}
      <ResumeUploadDropzone
        profileId={activeProfileId}
        onUploadComplete={(newProfile) => {
          setProfile(newProfile);
          setToast({
            type: 'success',
            message: `Imported "${newProfile.name}" — parsed ${newProfile.experience?.length || 0} roles, ${newProfile.skills?.length || 0} skill categories & ${newProfile.education?.length || 0} education entries!`,
          });
          setTimeout(() => setToast(null), 5000);
        }}
      />

      {/* Sticky Floating Save Action Bar (Level 3 Glassmorphism) */}
      <div className="sticky top-2 z-20 curator-toolbar p-3.5 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-2.5 h-2.5 rounded-full bg-[#10b981] animate-pulse" />
          <span className="text-xs text-[#475569] font-medium">
            Editing Profile: <strong className="text-[#0f172a]">{profile.name}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetSeed}
            className="curator-btn-secondary px-3 py-1.5 text-xs text-[#64748b] gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Default</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="curator-btn-primary px-4 py-1.5 text-xs font-semibold gap-1.5 disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : 'Save Master Resume'}</span>
          </button>
          {onNextStep && (
            <button
              type="button"
              onClick={onNextStep}
              className="curator-btn-primary px-3.5 py-1.5 text-xs font-semibold gap-1.5"
            >
              <span>Next: Tailor & Review</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div
          className={`p-3.5 rounded-lg text-xs font-mono flex items-center space-x-2 shadow-sm ${
            toast.type === 'success'
              ? 'bg-[#ecfdf5] border border-[#a7f3d0] text-[#065f46]'
              : 'bg-[#fef2f2] border border-[#fecaca] text-[#991b1b]'
          }`}
        >
          {toast.type === 'success' ? (
            <Check className="w-4 h-4 text-[#10b981]" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#ef4444]" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Personal Info Card (Curator Card) */}
      <div className="p-6 rounded-xl bg-white border border-[#e2e8f0] shadow-curator-card space-y-4 text-[#0f172a]">
        <h3 className="font-display text-sm font-bold text-[#0f172a]">Personal & Contact Details</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div>
            <label className="text-xs font-semibold text-[#0f172a]">Full Name</label>
            <input
              type="text"
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              className="w-full mt-1 curator-input px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#0f172a]">Email Address</label>
            <input
              type="email"
              value={profile.email}
              onChange={(e) => setProfile({ ...profile, email: e.target.value })}
              className="w-full mt-1 curator-input px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#0f172a]">Phone</label>
            <input
              type="text"
              value={profile.phone || ''}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              className="w-full mt-1 curator-input px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#0f172a]">Location</label>
            <input
              type="text"
              value={profile.location || ''}
              onChange={(e) => setProfile({ ...profile, location: e.target.value })}
              className="w-full mt-1 curator-input px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#0f172a]">LinkedIn URL</label>
            <input
              type="text"
              value={profile.linkedinUrl || ''}
              onChange={(e) => setProfile({ ...profile, linkedinUrl: e.target.value })}
              className="w-full mt-1 curator-input px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#0f172a]">Portfolio / Website</label>
            <input
              type="text"
              value={profile.portfolioUrl || ''}
              onChange={(e) => setProfile({ ...profile, portfolioUrl: e.target.value })}
              className="w-full mt-1 curator-input px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-[#0f172a]">Professional Summary</label>
          <textarea
            rows={3}
            value={profile.summary}
            onChange={(e) => setProfile({ ...profile, summary: e.target.value })}
            className="w-full mt-1 curator-input p-3 text-xs leading-relaxed"
          />
        </div>
      </div>

      {/* Experience Section */}
      <div className="p-6 rounded-xl bg-white border border-[#e2e8f0] shadow-curator-card text-[#0f172a]">
        <ExperienceEditor
          experience={profile.experience}
          onChange={(newExp) => setProfile({ ...profile, experience: newExp })}
        />
      </div>

      {/* Skills Section */}
      <div className="p-6 rounded-xl bg-white border border-[#e2e8f0] shadow-curator-card space-y-4 text-[#0f172a]">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-[#0f172a]">Categorized Skills</h3>
          <button
            type="button"
            onClick={() =>
              setProfile({
                ...profile,
                skills: [...(profile.skills || []), { category: 'New Category', skills: [] }],
              })
            }
            className="curator-btn-secondary px-3 py-1.5 text-xs text-[#4f46e5] border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50 gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-[#4f46e5]" />
            <span>Add Category</span>
          </button>
        </div>
        <div className="space-y-4">
          {(profile.skills || []).map((cat, catIdx) => (
            <div key={catIdx} className="p-4 bg-[#faf8ff] border border-[#e2e8f0] rounded-lg space-y-2">
              <div className="flex items-center justify-between">
                <input
                  type="text"
                  value={cat.category}
                  onChange={(e) => {
                    const updated = [...profile.skills];
                    updated[catIdx] = { ...updated[catIdx], category: e.target.value };
                    setProfile({ ...profile, skills: updated });
                  }}
                  className="bg-transparent font-bold text-xs text-[#0f172a] border-b border-transparent hover:border-[#cbd5e1] focus:border-[#4f46e5] focus:outline-none px-1 py-0.5"
                />
                <button
                  type="button"
                  onClick={() => {
                    const updated = profile.skills.filter((_, idx) => idx !== catIdx);
                    setProfile({ ...profile, skills: updated });
                  }}
                  className="p-1 rounded text-[#94a3b8] hover:text-[#ef4444] hover:bg-rose-50 transition-colors"
                  title="Remove skill category"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {cat.skills.map((skill, sIdx) => (
                  <span
                    key={sIdx}
                    className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-white border border-[#e2e8f0] text-xs text-[#0f172a] shadow-sm group"
                  >
                    <span>{skill}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSkillTag(catIdx, sIdx)}
                      className="text-[#94a3b8] group-hover:text-[#ef4444] transition-colors ml-1"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  placeholder="+ Add skill (Enter)"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSkillTag(catIdx, e.currentTarget.value);
                      e.currentTarget.value = '';
                    }
                  }}
                  className="px-2.5 py-1 rounded-md bg-white border border-[#e2e8f0] text-xs text-[#0f172a] placeholder-[#94a3b8] focus:outline-none focus:border-[#4f46e5] w-36 shadow-sm"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Projects Section */}
      <div className="p-6 rounded-xl bg-white border border-[#e2e8f0] shadow-curator-card space-y-4 text-[#0f172a]">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-[#0f172a]">Projects ({profile.projects?.length || 0})</h3>
          <button
            type="button"
            onClick={() =>
              setProfile({
                ...profile,
                projects: [
                  ...(profile.projects || []),
                  {
                    id: Math.random().toString(36).substring(2, 9),
                    title: 'New Project',
                    role: '',
                    tools: [],
                    link: '',
                    bullets: ['Delivered measurable project outcome...'],
                  },
                ],
              })
            }
            className="curator-btn-secondary px-3 py-1.5 text-xs text-[#4f46e5] border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50 gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-[#4f46e5]" />
            <span>Add Project</span>
          </button>
        </div>
        {(profile.projects || []).length === 0 ? (
          <p className="text-xs text-[#94a3b8]">No projects listed on this resume profile.</p>
        ) : (
          <div className="space-y-3">
            {(profile.projects || []).map((proj, pIdx) => (
              <div key={proj.id || pIdx} className="p-4 bg-[#faf8ff] border border-[#e2e8f0] rounded-lg space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-[#0f172a]">Project Title</label>
                      <input
                        type="text"
                        value={proj.title}
                        onChange={(e) => {
                          const updated = [...(profile.projects || [])];
                          updated[pIdx] = { ...updated[pIdx], title: e.target.value };
                          setProfile({ ...profile, projects: updated });
                        }}
                        className="w-full mt-1 curator-input px-3 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#0f172a]">Role / Tools</label>
                      <input
                        type="text"
                        value={proj.role || (proj.tools || []).join(', ')}
                        onChange={(e) => {
                          const updated = [...(profile.projects || [])];
                          updated[pIdx] = { ...updated[pIdx], role: e.target.value };
                          setProfile({ ...profile, projects: updated });
                        }}
                        className="w-full mt-1 curator-input px-3 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const updated = (profile.projects || []).filter((_, idx) => idx !== pIdx);
                      setProfile({ ...profile, projects: updated });
                    }}
                    className="p-1.5 rounded-lg text-[#94a3b8] hover:text-[#ef4444] hover:bg-rose-50 transition-colors"
                    title="Remove project"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={(proj.bullets || []).join('\n')}
                  onChange={(e) => {
                    const updated = [...(profile.projects || [])];
                    updated[pIdx] = {
                      ...updated[pIdx],
                      bullets: e.target.value.split('\n'),
                    };
                    setProfile({ ...profile, projects: updated });
                  }}
                  placeholder="One bullet point per line..."
                  className="w-full curator-input p-2.5 text-xs leading-relaxed"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Education Section */}
      <div className="p-6 rounded-xl bg-white border border-[#e2e8f0] shadow-curator-card space-y-4 text-[#0f172a]">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-[#0f172a]">Education</h3>
          <button
            type="button"
            onClick={() =>
              setProfile({
                ...profile,
                education: [
                  ...(profile.education || []),
                  {
                    id: Math.random().toString(36).substring(2, 9),
                    institution: '',
                    degree: '',
                    fieldOfStudy: '',
                    graduationYear: '',
                  },
                ],
              })
            }
            className="curator-btn-secondary px-3 py-1.5 text-xs text-[#4f46e5] border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50 gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-[#4f46e5]" />
            <span>Add Education</span>
          </button>
        </div>
        <div className="space-y-3">
          {(profile.education || []).map((edu, eIdx) => (
            <div key={edu.id || eIdx} className="p-4 bg-[#faf8ff] border border-[#e2e8f0] rounded-lg flex items-start gap-3">
              <div className="flex-1 grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#0f172a]">Institution</label>
                  <input
                    type="text"
                    value={edu.institution}
                    onChange={(e) => {
                      const updated = [...profile.education];
                      updated[eIdx] = { ...updated[eIdx], institution: e.target.value };
                      setProfile({ ...profile, education: updated });
                    }}
                    className="w-full mt-1 curator-input px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0f172a]">Degree</label>
                  <input
                    type="text"
                    value={edu.degree}
                    onChange={(e) => {
                      const updated = [...profile.education];
                      updated[eIdx] = { ...updated[eIdx], degree: e.target.value };
                      setProfile({ ...profile, education: updated });
                    }}
                    className="w-full mt-1 curator-input px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0f172a]">Field of Study</label>
                  <input
                    type="text"
                    value={edu.fieldOfStudy}
                    onChange={(e) => {
                      const updated = [...profile.education];
                      updated[eIdx] = { ...updated[eIdx], fieldOfStudy: e.target.value };
                      setProfile({ ...profile, education: updated });
                    }}
                    className="w-full mt-1 curator-input px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0f172a]">Year / Honors</label>
                  <input
                    type="text"
                    value={edu.graduationYear}
                    onChange={(e) => {
                      const updated = [...profile.education];
                      updated[eIdx] = { ...updated[eIdx], graduationYear: e.target.value };
                      setProfile({ ...profile, education: updated });
                    }}
                    className="w-full mt-1 curator-input px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const updated = profile.education.filter((_, idx) => idx !== eIdx);
                  setProfile({ ...profile, education: updated });
                }}
                className="mt-5 p-1.5 rounded-lg text-[#94a3b8] hover:text-[#ef4444] hover:bg-rose-50 transition-colors"
                title="Remove education entry"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Certifications Section */}
      <div className="p-6 rounded-xl bg-white border border-[#e2e8f0] shadow-curator-card space-y-4 text-[#0f172a]">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-[#0f172a]">Certifications ({profile.certifications?.length || 0})</h3>
          <button
            type="button"
            onClick={() =>
              setProfile({
                ...profile,
                certifications: [
                  ...(profile.certifications || []),
                  { id: Math.random().toString(36).substring(2, 9), name: '', issuer: '', year: '' },
                ],
              })
            }
            className="curator-btn-secondary px-3 py-1.5 text-xs text-[#4f46e5] border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50 gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-[#4f46e5]" />
            <span>Add Certification</span>
          </button>
        </div>
        {(profile.certifications || []).length === 0 ? (
          <p className="text-xs text-[#94a3b8]">No certifications listed on this resume profile.</p>
        ) : (
          <div className="space-y-3">
            {(profile.certifications || []).map((cert, cIdx) => (
              <div key={cert.id || cIdx} className="p-4 bg-[#faf8ff] border border-[#e2e8f0] rounded-lg flex items-start gap-3">
                <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-[#0f172a]">Certification Name</label>
                    <input
                      type="text"
                      value={cert.name}
                      onChange={(e) => {
                        const updated = [...(profile.certifications || [])];
                        updated[cIdx] = { ...updated[cIdx], name: e.target.value };
                        setProfile({ ...profile, certifications: updated });
                      }}
                      className="w-full mt-1 curator-input px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#0f172a]">Issuer</label>
                    <input
                      type="text"
                      value={cert.issuer}
                      onChange={(e) => {
                        const updated = [...(profile.certifications || [])];
                        updated[cIdx] = { ...updated[cIdx], issuer: e.target.value };
                        setProfile({ ...profile, certifications: updated });
                      }}
                      className="w-full mt-1 curator-input px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#0f172a]">Year</label>
                    <input
                      type="text"
                      value={cert.year || ''}
                      onChange={(e) => {
                        const updated = [...(profile.certifications || [])];
                        updated[cIdx] = { ...updated[cIdx], year: e.target.value };
                        setProfile({ ...profile, certifications: updated });
                      }}
                      className="w-full mt-1 curator-input px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const updated = (profile.certifications || []).filter((_, idx) => idx !== cIdx);
                    setProfile({ ...profile, certifications: updated });
                  }}
                  className="mt-5 p-1.5 rounded-lg text-[#94a3b8] hover:text-[#ef4444] hover:bg-rose-50 transition-colors"
                  title="Remove certification"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Profile Management Modal */}
      {showProfileModal && (
        <ProfileModal
          profiles={profiles}
          activeProfileId={activeProfileId}
          onSelectProfile={(id) => setActiveProfileId(id)}
          onProfilesChanged={loadProfiles}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      {/* Floating Animated AI Resume Coach Widget */}
      <ResumeCoachWidget
        profileId={activeProfileId}
        jobId={selectedJob?.id || null}
        sectionLabel="Master Resume"
        currentResume={currentCoachResume}
        targetJob={selectedJob || null}
        onReplaceWorkExBullet={handleCoachReplaceWorkExBullet}
        onAddExtraWorkExBullet={handleCoachAddExtraWorkExBullet}
      />
    </div>
  );
};
