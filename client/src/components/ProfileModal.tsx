import React, { useState } from 'react';
import { User, Plus, Trash2, Check, X, Sparkles, AlertCircle } from 'lucide-react';
import { ProfileItem } from '../types';
import { api } from '../services/api';

interface ProfileModalProps {
  profiles: ProfileItem[];
  activeProfileId: string;
  onSelectProfile: (id: string) => void;
  onProfilesChanged: () => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  profiles,
  activeProfileId,
  onSelectProfile,
  onProfilesChanged,
  onClose,
}) => {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    try {
      setSaving(true);
      setError(null);
      const created = await api.createProfile(newName.trim(), newDescription.trim());
      onProfilesChanged();
      onSelectProfile(created.id);
      setShowCreateForm(false);
      setNewName('');
      setNewDescription('');
    } catch (err: any) {
      setError(err.message || 'Failed to create profile');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete profile "${name}"? This will remove its independent master resume and guidelines.`)) {
      return;
    }
    try {
      await api.deleteProfile(id);
      if (activeProfileId === id) {
        onSelectProfile('default');
      }
      onProfilesChanged();
    } catch (err: any) {
      alert(err.message || 'Failed to delete profile');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg bg-white border border-[#e2e8f0] rounded-xl shadow-curator-float overflow-hidden p-6 space-y-5 text-[#0f172a]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#e2e8f0]">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-[#4f46e5] border border-indigo-200 flex items-center justify-center">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#0f172a]">Manage Master Profiles</h3>
              <p className="text-xs text-[#64748b]">
                Create independent master resumes and guidelines for different job domains
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#94a3b8] hover:text-[#0f172a] hover:bg-[#f1f5f9] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Profile List */}
        <div className="space-y-2 max-h-60 overflow-y-auto">
          {profiles.map((p) => {
            const isActive = p.id === activeProfileId;
            return (
              <div
                key={p.id}
                onClick={() => {
                  onSelectProfile(p.id);
                  onClose();
                }}
                className={`p-3.5 rounded-lg border flex items-center justify-between cursor-pointer transition-all ${
                  isActive
                    ? 'bg-indigo-50/80 border-indigo-300 text-[#0f172a] shadow-sm'
                    : 'bg-[#faf8ff] border-[#e2e8f0] hover:bg-white hover:border-[#cbd5e1] text-[#0f172a]'
                }`}
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
                      isActive ? 'bg-[#4f46e5] text-white' : 'bg-white border border-[#e2e8f0] text-[#64748b]'
                    }`}
                  >
                    {isActive ? <Check className="w-3.5 h-3.5" /> : p.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center space-x-1.5">
                      <h4 className="font-display text-xs font-bold text-[#0f172a] truncate">{p.name}</h4>
                      {p.isDefault && (
                        <span className="px-1.5 py-0.2 rounded-full bg-indigo-50 border border-indigo-200 text-[#4f46e5] text-[9px] font-mono font-semibold">
                          Default
                        </span>
                      )}
                    </div>
                    {p.description && (
                      <p className="text-[11px] text-[#64748b] truncate mt-0.5">{p.description}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  {!p.isDefault && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(p.id, p.name);
                      }}
                      className="p-1.5 rounded-lg text-[#94a3b8] hover:text-[#ef4444] hover:bg-rose-50 transition-colors"
                      title="Delete profile"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Create Profile Toggle / Form */}
        {!showCreateForm ? (
          <button
            type="button"
            onClick={() => setShowCreateForm(true)}
            className="w-full flex items-center justify-center space-x-1.5 p-3 rounded-lg border border-dashed border-[#cbd5e1] hover:border-[#4f46e5] hover:bg-indigo-50/40 text-[#4f46e5] text-xs font-semibold transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Independent Profile</span>
          </button>
        ) : (
          <form onSubmit={handleCreate} className="p-4 rounded-lg bg-[#faf8ff] border border-[#e2e8f0] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0f172a] flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#4f46e5]" />
                <span>New Profile Setup</span>
              </span>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="text-xs text-[#64748b] hover:text-[#0f172a]"
              >
                Cancel
              </button>
            </div>

            {error && (
              <div className="p-2 rounded bg-rose-50 border border-rose-200 text-rose-800 text-xs font-mono flex items-center space-x-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 text-[#ef4444]" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#0f172a] mb-1">
                Profile Name
              </label>
              <input
                type="text"
                placeholder="e.g. Growth PM, Technical AI Architect, B2B SaaS Lead"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
                className="w-full curator-input px-3 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0f172a] mb-1">
                Domain / Purpose (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Optimized for consumer apps, PLG, and retention"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                className="w-full curator-input px-3 py-1.5 text-xs"
              />
            </div>

            <div className="p-2.5 rounded-lg bg-indigo-50/70 border border-indigo-200 text-xs text-[#4338ca] leading-relaxed">
              💡 <strong>Default Starter:</strong> This new profile will automatically start with Pushpit Virmani's resume as its baseline template. All subsequent modifications, file uploads, and learned guidelines will be 100% isolated to this profile.
            </div>

            <div className="flex items-center justify-end space-x-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="curator-btn-ghost px-3 py-1.5 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !newName.trim()}
                className="curator-btn-primary px-4 py-1.5 text-xs font-semibold disabled:opacity-50"
              >
                {saving ? 'Creating...' : 'Create Profile'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
