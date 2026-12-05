import React, { useState } from 'react';
import {
  Sparkles,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  Columns,
  Type,
  Palette,
  Sliders,
  UserCheck,
  LayoutList,
} from 'lucide-react';
import {
  EnhancvFontHeading,
  EnhancvSectionKey,
  EnhancvStyleOptions,
  TemplateId,
} from '../types';
import {
  ENHANCV_FONT_PAIRINGS,
  isTwoColumnEnhancvTemplate,
} from './templates/enhancv/enhancvConfig';

interface EnhancvControlsPanelProps {
  templateId: TemplateId;
  enhancv: EnhancvStyleOptions;
  onChange: (next: EnhancvStyleOptions) => void;
}

type GroupKey = 'header' | 'design' | 'sectionOpts' | 'order';

export const EnhancvControlsPanel: React.FC<EnhancvControlsPanelProps> = ({
  templateId,
  enhancv,
  onChange,
}) => {
  const [openGroups, setOpenGroups] = useState<Record<GroupKey, boolean>>({
    header: true,
    design: true,
    sectionOpts: false,
    order: false,
  });

  const isTwoCol = isTwoColumnEnhancvTemplate(templateId);

  const toggleGroup = (key: GroupKey) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const update = (patch: Partial<EnhancvStyleOptions>) => {
    onChange({ ...enhancv, ...patch });
  };

  const toggleHiddenSection = (secKey: EnhancvSectionKey) => {
    const isHidden = enhancv.hiddenSections.includes(secKey);
    const nextHidden = isHidden
      ? enhancv.hiddenSections.filter((s) => s !== secKey)
      : [...enhancv.hiddenSections, secKey];
    update({ hiddenSections: nextHidden });
  };

  const moveSectionOrder = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= enhancv.sectionOrder.length) return;
    const nextOrder = [...enhancv.sectionOrder];
    const [removed] = nextOrder.splice(index, 1);
    nextOrder.splice(target, 0, removed);
    update({ sectionOrder: nextOrder });
  };

  const toggleColumnPlacement = (secKey: EnhancvSectionKey) => {
    const inSidebar = enhancv.sidebarSections.includes(secKey);
    const nextSidebar = inSidebar
      ? enhancv.sidebarSections.filter((s) => s !== secKey)
      : [...enhancv.sidebarSections, secKey];
    update({ sidebarSections: nextSidebar });
  };

  const availableFonts = ENHANCV_FONT_PAIRINGS.filter(
    (f) => !f.exclusiveTo || f.exclusiveTo === templateId
  );

  return (
    <section className="rounded-xl border border-indigo-200 bg-gradient-to-b from-indigo-50/50 to-white p-3 space-y-3 shadow-sm">
      {/* Separate Section Header */}
      <div className="flex items-center justify-between pb-2 border-b border-[#e2e8f0]">
        <div className="flex items-center gap-1.5">
          <div className="p-1 rounded-md bg-indigo-100 text-[#4f46e5]">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div>
            <h3 className="font-display text-xs font-bold text-[#0f172a]">
              Enhancv Editor Options
            </h3>
            <p className="text-[10px] text-[#64748b] font-mono">
              Active only for Enhancv templates
            </p>
          </div>
        </div>
        <span className="px-1.5 py-0.5 rounded bg-purple-50 border border-purple-200 text-[#8b5cf6] text-[9px] font-mono font-bold uppercase">
          Enhancv
        </span>
      </div>

      {/* Group 1: Header & Identity Fields */}
      <div className="rounded-lg border border-[#e2e8f0] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => toggleGroup('header')}
          className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-[#0f172a] bg-[#faf8ff] hover:bg-indigo-50/40 transition-colors"
        >
          <span className="flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-[#4f46e5]" />
            <span>Header &amp; Identity</span>
          </span>
          {openGroups.header ? (
            <ChevronUp className="w-3.5 h-3.5 text-[#64748b]" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[#64748b]" />
          )}
        </button>

        {openGroups.header && (
          <div className="p-3 space-y-2.5 text-xs">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-[#0f172a]">
                  Professional Headline
                </label>
                <label className="flex items-center gap-1 text-[10px] text-[#64748b] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enhancv.showTitle}
                    onChange={(e) => update({ showTitle: e.target.checked })}
                    className="rounded border-[#cbd5e1] text-[#4f46e5]"
                  />
                  Show
                </label>
              </div>
              <input
                type="text"
                value={enhancv.headerTitle}
                onChange={(e) => update({ headerTitle: e.target.value })}
                placeholder="e.g. Senior Technical Product Manager"
                className="w-full curator-input px-2.5 py-1.5 text-[11px]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#0f172a] mb-1">
                Extra Header Tag (Optional)
              </label>
              <input
                type="text"
                value={enhancv.extraField}
                onChange={(e) => update({ extraField: e.target.value })}
                placeholder="e.g. Open to Relocation • Immediate Joiner"
                className="w-full curator-input px-2.5 py-1.5 text-[11px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px] text-[#475569]">
              {[
                { key: 'uppercaseName', label: 'Uppercase Name' },
                { key: 'showEmail', label: 'Show Email' },
                { key: 'showPhone', label: 'Show Phone' },
                { key: 'showLocation', label: 'Show Location' },
                { key: 'showLink', label: 'Show Links' },
              ].map((item) => (
                <label key={item.key} className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean((enhancv as any)[item.key])}
                    onChange={(e) => update({ [item.key]: e.target.checked } as any)}
                    className="rounded border-[#cbd5e1] text-[#4f46e5]"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>

            <div className="pt-1">
              <label className="block text-[11px] font-semibold text-[#0f172a] mb-1">
                Monogram / Avatar Frame
              </label>
              <div className="grid grid-cols-3 gap-1">
                {(['none', 'round', 'rect'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => update({ photoStyle: mode })}
                    className={`py-1 rounded border text-[11px] font-medium capitalize transition-all ${
                      enhancv.photoStyle === mode
                        ? 'bg-indigo-50 border-indigo-300 text-[#4f46e5] font-semibold'
                        : 'bg-[#faf8ff] border-[#e2e8f0] text-[#64748b] hover:bg-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Group 2: Enhancv Design, Dual Colors & Fonts */}
      <div className="rounded-lg border border-[#e2e8f0] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => toggleGroup('design')}
          className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-[#0f172a] bg-[#faf8ff] hover:bg-indigo-50/40 transition-colors"
        >
          <span className="flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-[#4f46e5]" />
            <span>Design, Colors &amp; Fonts</span>
          </span>
          {openGroups.design ? (
            <ChevronUp className="w-3.5 h-3.5 text-[#64748b]" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[#64748b]" />
          )}
        </button>

        {openGroups.design && (
          <div className="p-3 space-y-3 text-xs">
            {/* Dual Color Pickers */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-mono font-semibold text-[#64748b] uppercase mb-1">
                  Primary Color
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {['#0f172a', '#1e3a8a', '#134e4a', '#451a03'].map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => update({ primaryColor: col })}
                      style={{ backgroundColor: col }}
                      className={`w-5 h-5 rounded-full border-2 ${
                        enhancv.primaryColor === col
                          ? 'border-[#4f46e5] scale-110 ring-2 ring-indigo-200'
                          : 'border-white shadow-sm'
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    value={enhancv.primaryColor}
                    onChange={(e) => update({ primaryColor: e.target.value })}
                    className="w-5 h-5 rounded border border-[#cbd5e1] cursor-pointer bg-white"
                    title="Custom Primary Color"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono font-semibold text-[#64748b] uppercase mb-1">
                  Accent Color
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {['#1E90FF', '#4f46e5', '#0d9488', '#ea580c'].map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => update({ secondaryColor: col })}
                      style={{ backgroundColor: col }}
                      className={`w-5 h-5 rounded-full border-2 ${
                        enhancv.secondaryColor === col
                          ? 'border-[#0f172a] scale-110 ring-2 ring-indigo-200'
                          : 'border-white shadow-sm'
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    value={enhancv.secondaryColor}
                    onChange={(e) => update({ secondaryColor: e.target.value })}
                    className="w-5 h-5 rounded border border-[#cbd5e1] cursor-pointer bg-white"
                    title="Custom Accent Color"
                  />
                </div>
              </div>
            </div>

            {/* Enhancv Font Pairing */}
            <div>
              <label className="flex items-center gap-1 text-[11px] font-semibold text-[#0f172a] mb-1">
                <Type className="w-3 h-3 text-[#4f46e5]" />
                <span>Enhancv Font Pairing</span>
              </label>
              <select
                value={enhancv.fontHeading}
                onChange={(e) => update({ fontHeading: e.target.value as EnhancvFontHeading })}
                className="w-full bg-white border border-[#e2e8f0] rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-[#0f172a] focus:outline-none focus:border-[#4f46e5]"
              >
                {availableFonts.map((f) => (
                  <option key={f.id} value={f.id} className="bg-white text-[#0f172a]">
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Sliders */}
            <div className="space-y-2">
              <div>
                <div className="flex justify-between text-[10px] text-[#64748b]">
                  <span>Font Size Step</span>
                  <span className="font-mono text-[#0f172a] font-semibold">{enhancv.fontSizeStep} / 4</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={4}
                  step={1}
                  value={enhancv.fontSizeStep}
                  onChange={(e) => update({ fontSizeStep: Number(e.target.value) })}
                  className="w-full accent-[#4f46e5] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[10px] text-[#64748b]">
                  <span>Line Height</span>
                  <span className="font-mono text-[#0f172a] font-semibold">
                    {['Tight', 'Normal', 'Relaxed'][enhancv.lineHeightOption] || 'Normal'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1 mt-1">
                  {[
                    { val: 0, label: 'Tight' },
                    { val: 1, label: 'Normal' },
                    { val: 2, label: 'Relaxed' },
                  ].map((lh) => (
                    <button
                      key={lh.val}
                      type="button"
                      onClick={() => update({ lineHeightOption: lh.val })}
                      className={`py-1 rounded border text-[10px] font-medium ${
                        enhancv.lineHeightOption === lh.val
                          ? 'bg-indigo-50 border-indigo-300 text-[#4f46e5] font-semibold'
                          : 'bg-[#faf8ff] border-[#e2e8f0] text-[#64748b]'
                      }`}
                    >
                      {lh.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex justify-between text-[10px] text-[#64748b]">
                    <span>Section Gap</span>
                    <span className="font-mono text-[#0f172a]">{enhancv.marginOption}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={4}
                    step={1}
                    value={enhancv.marginOption}
                    onChange={(e) => update({ marginOption: Number(e.target.value) })}
                    className="w-full accent-[#4f46e5] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-[#64748b]">
                    <span>Page Margin</span>
                    <span className="font-mono text-[#0f172a]">{enhancv.pageMarginOption}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={4}
                    step={1}
                    value={enhancv.pageMarginOption}
                    onChange={(e) => update({ pageMarginOption: Number(e.target.value) })}
                    className="w-full accent-[#4f46e5] cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[10px] text-[#64748b]">
                  <span>Header Extra Spacing</span>
                  <span className="font-mono text-[#0f172a]">{enhancv.headerExtraSpacing}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={4}
                  step={1}
                  value={enhancv.headerExtraSpacing}
                  onChange={(e) => update({ headerExtraSpacing: Number(e.target.value) })}
                  className="w-full accent-[#4f46e5] cursor-pointer"
                />
              </div>

              {isTwoCol && (
                <div>
                  <div className="flex justify-between text-[10px] text-[#64748b]">
                    <span className="flex items-center gap-1">
                      <Columns className="w-3 h-3 text-[#4f46e5]" />
                      Column Ratio
                    </span>
                    <span className="font-mono text-[#0f172a] font-semibold">
                      {['62 / 38', '68 / 32', '55 / 45', '72 / 28'][enhancv.columnLayoutOption] || '62 / 38'}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 mt-1">
                    {['62/38', '68/32', '55/45', '72/28'].map((label, idx) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => update({ columnLayoutOption: idx })}
                        className={`py-1 rounded border text-[10px] font-mono ${
                          enhancv.columnLayoutOption === idx
                            ? 'bg-indigo-50 border-indigo-300 text-[#4f46e5] font-semibold'
                            : 'bg-[#faf8ff] border-[#e2e8f0] text-[#64748b]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] font-medium text-[#0f172a]">Date Display Format</span>
                <button
                  type="button"
                  onClick={() => update({ isMonthName: !enhancv.isMonthName })}
                  className="px-2 py-1 rounded bg-[#faf8ff] border border-[#e2e8f0] text-[10px] font-mono text-[#4f46e5] hover:bg-indigo-50"
                >
                  {enhancv.isMonthName ? 'Jan 2024 (Month)' : '01/2024 (Numeric)'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Group 3: Section Styles & Entry Visibility */}
      <div className="rounded-lg border border-[#e2e8f0] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => toggleGroup('sectionOpts')}
          className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-[#0f172a] bg-[#faf8ff] hover:bg-indigo-50/40 transition-colors"
        >
          <span className="flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-[#4f46e5]" />
            <span>Section Styles &amp; Visibility</span>
          </span>
          {openGroups.sectionOpts ? (
            <ChevronUp className="w-3.5 h-3.5 text-[#64748b]" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[#64748b]" />
          )}
        </button>

        {openGroups.sectionOpts && (
          <div className="p-3 space-y-2.5 text-[11px] text-[#475569]">
            <div>
              <label className="block font-semibold text-[#0f172a] mb-1">Skills Layout Mode</label>
              <div className="grid grid-cols-3 gap-1">
                {(['tags', 'compact', 'bullets'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => update({ skillsLayoutMode: mode })}
                    className={`py-1 rounded border text-[10px] font-medium capitalize ${
                      enhancv.skillsLayoutMode === mode
                        ? 'bg-indigo-50 border-indigo-300 text-[#4f46e5] font-semibold'
                        : 'bg-[#faf8ff] border-[#e2e8f0] text-[#64748b]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              {[
                { key: 'summaryShowTitle', label: 'Show Summary Section Title' },
                { key: 'skillsSurroundingBorder', label: 'Skills Tag Accent Border' },
                { key: 'skillsShowBulletMarker', label: 'Show Skills Bullet Markers' },
                { key: 'experienceShowDateRange', label: 'Experience: Show Dates' },
                { key: 'experienceShowLocation', label: 'Experience: Show Location' },
                { key: 'educationShowDateRange', label: 'Education: Show Dates' },
                { key: 'educationShowGpa', label: 'Education: Show Honors / GPA' },
              ].map((opt) => (
                <label key={opt.key} className="flex items-center justify-between cursor-pointer">
                  <span>{opt.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean((enhancv as any)[opt.key])}
                    onChange={(e) => update({ [opt.key]: e.target.checked } as any)}
                    className="rounded border-[#cbd5e1] text-[#4f46e5]"
                  />
                </label>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Group 4: Section Headings, Order & Column Split */}
      <div className="rounded-lg border border-[#e2e8f0] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => toggleGroup('order')}
          className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-[#0f172a] bg-[#faf8ff] hover:bg-indigo-50/40 transition-colors"
        >
          <span className="flex items-center gap-1.5">
            <LayoutList className="w-3.5 h-3.5 text-[#4f46e5]" />
            <span>Section Order &amp; Columns</span>
          </span>
          {openGroups.order ? (
            <ChevronUp className="w-3.5 h-3.5 text-[#64748b]" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[#64748b]" />
          )}
        </button>

        {openGroups.order && (
          <div className="p-2.5 space-y-1.5">
            {enhancv.sectionOrder.map((secKey, idx) => {
              const isHidden = enhancv.hiddenSections.includes(secKey);
              const inSidebar = enhancv.sidebarSections.includes(secKey);

              return (
                <div
                  key={secKey}
                  className={`flex items-center gap-1.5 p-1.5 rounded-lg border text-[11px] ${
                    isHidden
                      ? 'bg-[#f8fafc] border-[#e2e8f0] opacity-60'
                      : 'bg-[#faf8ff] border-[#e2e8f0]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleHiddenSection(secKey)}
                    className="p-1 rounded hover:bg-white text-[#64748b] hover:text-[#4f46e5]"
                    title={isHidden ? 'Show section' : 'Hide section'}
                  >
                    {isHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3 text-[#4f46e5]" />}
                  </button>

                  <input
                    type="text"
                    value={enhancv.sectionTitles[secKey] || secKey}
                    onChange={(e) =>
                      update({
                        sectionTitles: {
                          ...enhancv.sectionTitles,
                          [secKey]: e.target.value,
                        },
                      })
                    }
                    className="flex-1 min-w-0 bg-white border border-[#e2e8f0] rounded px-1.5 py-0.5 text-[11px] font-medium text-[#0f172a] focus:outline-none focus:border-[#4f46e5]"
                  />

                  {isTwoCol && (
                    <button
                      type="button"
                      onClick={() => toggleColumnPlacement(secKey)}
                      className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold border ${
                        inSidebar
                          ? 'bg-purple-50 border-purple-200 text-[#8b5cf6]'
                          : 'bg-indigo-50 border-indigo-200 text-[#4f46e5]'
                      }`}
                      title="Toggle between Main column and Sidebar column"
                    >
                      {inSidebar ? 'Side' : 'Main'}
                    </button>
                  )}

                  <div className="flex items-center">
                    <button
                      type="button"
                      onClick={() => moveSectionOrder(idx, -1)}
                      disabled={idx === 0}
                      className="p-0.5 text-[#64748b] hover:text-[#0f172a] disabled:opacity-30"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSectionOrder(idx, 1)}
                      disabled={idx === enhancv.sectionOrder.length - 1}
                      className="p-0.5 text-[#64748b] hover:text-[#0f172a] disabled:opacity-30"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
