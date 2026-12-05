import React, { useState, useRef } from 'react';
import { UploadCloud, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { api } from '../services/api';
import { ResumeProfile } from '../types';

interface ResumeUploadDropzoneProps {
  profileId?: string;
  onUploadComplete: (profile: ResumeProfile) => void;
}

export const ResumeUploadDropzone: React.FC<ResumeUploadDropzoneProps> = ({ profileId, onUploadComplete }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    if (!file) return;
    const name = file.name.toLowerCase();
    if (!name.endsWith('.pdf') && !name.endsWith('.docx') && !name.endsWith('.txt')) {
      setStatusMessage({ type: 'error', text: 'Please upload a PDF (.pdf) or Word document (.docx)' });
      return;
    }

    try {
      setIsUploading(true);
      setStatusMessage(null);
      const res = await api.uploadResume(file, profileId);
      setStatusMessage({
        type: 'success',
        text: `Successfully parsed and imported "${file.name}"! Form fields updated.`
      });
      onUploadComplete(res.profile);
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err.message || 'Failed to parse resume document.'
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="w-full">
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all ${
          isDragging
            ? 'border-[#4f46e5] bg-indigo-50/50 shadow-md'
            : 'border-[#cbd5e1] hover:border-[#4f46e5] bg-white hover:bg-[#faf8ff] shadow-sm'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.txt"
          className="hidden"
          onChange={(e) => e.target.files && handleFile(e.target.files[0])}
        />

        <div className="flex flex-col items-center justify-center space-y-2">
          {isUploading ? (
            <Loader2 className="w-8 h-8 text-[#4f46e5] animate-spin" />
          ) : (
            <div className="w-10 h-10 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center text-[#4f46e5]">
              <UploadCloud className="w-5 h-5" />
            </div>
          )}

          <div>
            <p className="font-display text-sm font-bold text-[#0f172a]">
              {isUploading ? 'Parsing document with ATS extraction...' : 'Import Resume (PDF or DOCX)'}
            </p>
            <p className="text-xs text-[#64748b] mt-0.5">
              Drag & drop your existing resume to automatically parse and populate all fields
            </p>
          </div>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`mt-2.5 p-3 rounded-lg text-xs font-mono flex items-center space-x-2 ${
            statusMessage.type === 'success'
              ? 'bg-[#ecfdf5] border border-[#a7f3d0] text-[#065f46]'
              : 'bg-[#fef2f2] border border-[#fecaca] text-[#991b1b]'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-[#10b981] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#ef4444] shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}
    </div>
  );
};
