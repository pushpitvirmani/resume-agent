import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { ExperienceItem } from '../types';
import { RichBulletEditor } from './RichBulletEditor';

interface ExperienceEditorProps {
  experience: ExperienceItem[];
  onChange: (items: ExperienceItem[]) => void;
}

export const ExperienceEditor: React.FC<ExperienceEditorProps> = ({ experience, onChange }) => {
  const addExperience = () => {
    const newItem: ExperienceItem = {
      id: Math.random().toString(36).substring(2, 9),
      company: 'New Company',
      role: 'Product Manager',
      location: 'Remote',
      startDate: 'Jan 2024',
      endDate: 'Present',
      isCurrent: true,
      bullets: ['Led product roadmap and strategic initiative resulting in quantifiable growth']
    };
    onChange([newItem, ...experience]);
  };

  const removeExperience = (index: number) => {
    const updated = [...experience];
    updated.splice(index, 1);
    onChange(updated);
  };

  const updateItem = (index: number, patch: Partial<ExperienceItem>) => {
    const updated = [...experience];
    updated[index] = { ...updated[index], ...patch };
    onChange(updated);
  };

  const addBullet = (expIndex: number) => {
    const updated = [...experience];
    updated[expIndex].bullets.push('Initiated high impact feature that improved conversion by 15%');
    onChange(updated);
  };

  const updateBullet = (expIndex: number, bulletIndex: number, text: string) => {
    const updated = [...experience];
    updated[expIndex].bullets[bulletIndex] = text;
    onChange(updated);
  };

  const removeBullet = (expIndex: number, bulletIndex: number) => {
    const updated = [...experience];
    updated[expIndex].bullets.splice(bulletIndex, 1);
    onChange(updated);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-bold text-[#0f172a]">Work Experience</h3>
        <button
          type="button"
          onClick={addExperience}
          className="curator-btn-secondary px-3 py-1.5 text-xs text-[#4f46e5] border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50 gap-1.5"
        >
          <Plus className="w-3.5 h-3.5 text-[#4f46e5]" />
          <span>Add Experience</span>
        </button>
      </div>

      <div className="space-y-4">
        {experience.map((exp, idx) => (
          <div
            key={exp.id || idx}
            className="p-4 rounded-xl bg-[#faf8ff] border border-[#e2e8f0] space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#0f172a]">Company Name</label>
                  <input
                    type="text"
                    value={exp.company}
                    onChange={(e) => updateItem(idx, { company: e.target.value })}
                    className="w-full mt-1 curator-input px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0f172a]">Role Title</label>
                  <input
                    type="text"
                    value={exp.role}
                    onChange={(e) => updateItem(idx, { role: e.target.value })}
                    className="w-full mt-1 curator-input px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => removeExperience(idx)}
                className="ml-3 p-1.5 rounded-lg text-[#94a3b8] hover:text-[#ef4444] hover:bg-rose-50 transition-colors"
                title="Remove experience card"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-[#0f172a]">Location</label>
                <input
                  type="text"
                  value={exp.location}
                  onChange={(e) => updateItem(idx, { location: e.target.value })}
                  className="w-full mt-1 curator-input px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#0f172a]">Start Date</label>
                <input
                  type="text"
                  value={exp.startDate}
                  onChange={(e) => updateItem(idx, { startDate: e.target.value })}
                  className="w-full mt-1 curator-input px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#0f172a]">End Date</label>
                <input
                  type="text"
                  value={exp.endDate}
                  onChange={(e) => updateItem(idx, { endDate: e.target.value })}
                  className="w-full mt-1 curator-input px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            {/* Bullets Sub-editor */}
            <div className="pt-2 border-t border-[#e2e8f0] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-semibold text-[#64748b]">
                  Accomplishment Bullets ({exp.bullets.length})
                </span>
                <button
                  type="button"
                  onClick={() => addBullet(idx)}
                  className="text-xs font-medium text-[#4f46e5] hover:text-[#4338ca] flex items-center space-x-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Bullet</span>
                </button>
              </div>

              <div className="space-y-3">
                {exp.bullets.map((bullet, bIdx) => (
                  <div key={bIdx} className="flex items-start space-x-2">
                    <div className="flex-1">
                      <RichBulletEditor
                        value={bullet}
                        onChange={(text) => updateBullet(idx, bIdx, text)}
                        placeholder="Highlight key metrics with bold: **40% growth** across core platform..."
                        rows={2}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeBullet(idx, bIdx)}
                      className="p-1.5 mt-2 text-[#94a3b8] hover:text-[#ef4444] transition-colors"
                      title="Remove bullet"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
