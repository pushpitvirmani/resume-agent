import React, { useRef } from 'react';
import { Bold, Sparkles } from 'lucide-react';
import { renderFormattedBullet } from './templates/HarshitTemplate';

interface RichBulletEditorProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  rows?: number;
  label?: string;
}

export const RichBulletEditor: React.FC<RichBulletEditorProps> = ({
  value,
  onChange,
  placeholder = 'Enter achievement bullet...',
  rows = 2,
  label,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleBoldSelection = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    if (start === end) {
      const before = value.substring(0, start);
      const after = value.substring(end);
      const newValue = `${before}**bold text**${after}`;
      onChange(newValue);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + 2, start + 11);
      }, 10);
      return;
    }

    const selectedText = value.substring(start, end);
    if (selectedText.startsWith('**') && selectedText.endsWith('**')) {
      const unwrapped = selectedText.slice(2, -2);
      const newValue = value.substring(0, start) + unwrapped + value.substring(end);
      onChange(newValue);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start, start + unwrapped.length);
      }, 10);
    } else {
      const wrapped = `**${selectedText}**`;
      const newValue = value.substring(0, start) + wrapped + value.substring(end);
      onChange(newValue);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start, start + wrapped.length);
      }, 10);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      handleBoldSelection();
    }
  };

  const handleInsertHook = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const hook = '**Impact Hook:** ';
    onChange(hook + value.replace(/^\*\*[^*]+\*\*:\s*/, ''));
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(2, 13);
    }, 10);
  };

  return (
    <div className="space-y-1.5 w-full">
      {/* Mini Formatting Toolbar */}
      <div className="flex items-center justify-between text-[11px] text-[#64748b]">
        {label && <span className="font-semibold text-[#0f172a]">{label}</span>}
        <div className="flex items-center space-x-1.5 ml-auto">
          <button
            type="button"
            onClick={handleBoldSelection}
            title="Bold Selection (Ctrl+B)"
            className="curator-btn-secondary px-2 py-0.5 text-xs font-bold gap-1 shadow-sm"
          >
            <Bold className="w-3 h-3 text-[#0f172a]" />
            <span>Bold</span>
          </button>
          <button
            type="button"
            onClick={handleInsertHook}
            title="Insert Bold Impact Lead-in Hook"
            className="curator-btn-ai px-2 py-0.5 text-xs gap-1 shadow-sm"
          >
            <Sparkles className="w-3 h-3" />
            <span>+ Hook</span>
          </button>
        </div>
      </div>

      {/* Textarea */}
      <textarea
        ref={textareaRef}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="w-full curator-input p-2.5 text-xs text-[#0f172a] leading-relaxed font-sans placeholder:text-[#94a3b8]"
      />

      {/* Live Formatted Mini Preview */}
      {value.includes('**') && (
        <div className="p-2.5 rounded-lg bg-white border border-[#e2e8f0] shadow-sm text-xs text-[#0f172a] leading-relaxed">
          <span className="text-[10px] font-mono font-bold text-[#4f46e5] uppercase tracking-wider block mb-0.5">
            Render Preview:
          </span>
          <div className="line-clamp-2">{renderFormattedBullet(value)}</div>
        </div>
      )}
    </div>
  );
};
