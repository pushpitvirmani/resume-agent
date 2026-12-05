import React, { useState } from 'react';
import { ShieldCheck, Sparkles, X, AlertTriangle, Check } from 'lucide-react';
import { SuggestedGuideline } from '../types';

interface GuidelineConfirmationModalProps {
  guideline: SuggestedGuideline;
  onConfirm: (rule: string, category: string) => Promise<void>;
  onDismiss: () => void;
}

export const GuidelineConfirmationModal: React.FC<GuidelineConfirmationModalProps> = ({
  guideline,
  onConfirm,
  onDismiss,
}) => {
  const [ruleText, setRuleText] = useState(guideline.rule);
  const [category, setCategory] = useState(guideline.category || 'general');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!ruleText.trim()) return;
    try {
      setSaving(true);
      await onConfirm(ruleText.trim(), category);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg bg-white border border-[#e2e8f0] rounded-xl shadow-curator-float overflow-hidden p-6 space-y-5 text-[#0f172a]">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-[#4f46e5] shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-[#fef3c7] border border-[#fde68a] text-[#92400e] text-[10px] font-mono font-semibold mb-1">
                <AlertTriangle className="w-2.5 h-2.5" />
                <span>Explicit User Confirmation Required</span>
              </div>
              <h3 className="font-display text-base font-bold text-[#0f172a] tracking-tight">
                Add to Global Resume Guidelines?
              </h3>
            </div>
          </div>
          <button
            onClick={onDismiss}
            className="p-1.5 rounded-lg text-[#94a3b8] hover:text-[#0f172a] hover:bg-[#f1f5f9] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* AI Reasoning (Synthetic Violet accent) */}
        <div className="p-3.5 rounded-lg bg-[#f5f3ff] border border-purple-200 text-xs text-[#0f172a] space-y-1">
          <div className="flex items-center space-x-1.5 text-[#8b5cf6] font-semibold text-xs">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Why this rule was derived:</span>
          </div>
          <p className="text-[#475569] leading-relaxed italic">
            "{guideline.reasoning}"
          </p>
        </div>

        {/* Editable Rule Input */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#0f172a] mb-1">
              Proposed General Guideline Rule
            </label>
            <textarea
              rows={3}
              value={ruleText}
              onChange={(e) => setRuleText(e.target.value)}
              className="w-full curator-input p-3 text-xs leading-relaxed"
              placeholder="e.g. Always lead bullets with quantified revenue or ARR numbers..."
            />
            <p className="text-[11px] text-[#64748b] mt-1">
              You can fine-tune the rule text above before saving. Once confirmed, this guideline will be applied to <strong>all future AI resume tailorings</strong>.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0f172a] mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full curator-input px-3 py-2 text-xs"
            >
              <option value="metrics">Metrics & Quantifiable Impact</option>
              <option value="style">Writing Style & Hooks</option>
              <option value="summary">Executive Summary</option>
              <option value="formatting">Formatting & Structure</option>
              <option value="general">General Principles</option>
            </select>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end space-x-2.5 pt-2 border-t border-[#e2e8f0]">
          <button
            type="button"
            onClick={onDismiss}
            className="curator-btn-ghost px-4 py-2 text-xs font-medium"
          >
            Dismiss for Now
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !ruleText.trim()}
            className="curator-btn-primary px-4 py-2 text-xs font-semibold gap-1.5 disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Add to Global Rules'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
