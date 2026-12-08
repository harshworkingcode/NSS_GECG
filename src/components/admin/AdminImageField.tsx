import React, { useRef, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';
import { type PublicMediaSection, uploadPublicMediaFile } from '../../firebase/services';

interface AdminImageFieldProps {
  label?: string;
  value: string;
  onChange: (nextUrl: string) => void;
  section: PublicMediaSection;
  placeholder?: string;
  accept?: string;
  buttonLabel?: string;
  onFeedback?: (msg: string, isError?: boolean) => void;
  className?: string;
  compact?: boolean;
}

export const AdminImageField: React.FC<AdminImageFieldProps> = ({
  label,
  value,
  onChange,
  section,
  placeholder = 'https://... or /assets/...',
  accept,
  buttonLabel = 'Upload',
  onFeedback,
  className = '',
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const allowsPdf = section === 'notices' || section === 'activities';
  const resolvedAccept =
    accept || (allowsPdf ? 'image/jpeg,image/png,image/webp,application/pdf' : 'image/jpeg,image/png,image/webp');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    try {
      const downloadUrl = await uploadPublicMediaFile(file, section);
      onChange(downloadUrl);
      onFeedback?.(`Uploaded "${file.name}" successfully.`);
    } catch (err) {
      onFeedback?.(err instanceof Error ? err.message : 'Unable to upload file.', true);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className={className}>
      {label && (
        <label className="block text-xs font-semibold text-[#14213D] mb-1">{label}</label>
      )}
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`flex-1 min-w-0 border border-slate-300 rounded-md bg-white ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'
          }`}
        />
        <input
          ref={inputRef}
          type="file"
          accept={resolvedAccept}
          onChange={(e) => void handleFileChange(e)}
          className="sr-only"
          tabIndex={-1}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className={`inline-flex items-center gap-1.5 border border-[#14213D] text-[#14213D] bg-white hover:bg-[#F3F5F7] rounded-md font-semibold shrink-0 disabled:opacity-50 ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs'
          }`}
        >
          {uploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{uploading ? 'Uploading...' : buttonLabel}</span>
        </button>
      </div>
    </div>
  );
};
