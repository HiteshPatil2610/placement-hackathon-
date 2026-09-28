'use client';

import { useRef, useState } from 'react';
import { FileText, Paperclip, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import SafeLink from '@/components/shared/safe-link';
import { isFileRef } from '@/lib/files/file-ref';

type DocumentKind =
  | 'tenth-marksheet'
  | 'twelfth-marksheet'
  | 'diploma-marksheet'
  | 'grade-card'
  | 'experience-certificate';

export interface FileAttachFieldProps {
  /** Current stored URL, or null when nothing is attached. */
  value: string | null;
  onChange: (url: string | null) => void;
  /** Which document slot this is - the server derives the storage path. */
  kind: DocumentKind;
  /** Shown when nothing is attached yet. */
  placeholder?: string;
  /** Compact variant used inside the semester grade cards. */
  size?: 'md' | 'sm';
}

/**
 * One attachment row: the current file (linking to it) plus an Attach /
 * Replace button. Uploads go to the documents API, which stores the file
 * privately (SEC-003) and hands back its reference (/api/files/<id>); the
 * parent form saves that reference, and the file opens only for people
 * allowed to see it.
 */
export default function FileAttachField({
  value,
  onChange,
  kind,
  placeholder = 'No file attached',
  size = 'md',
}: FileAttachFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);

  const [uploadedName, setUploadedName] = useState<string | null>(null);
  // A private reference names no file, so show the name from this session's
  // upload, or a neutral label.
  const fileName = !value
    ? ''
    : isFileRef(value)
      ? uploadedName ?? 'View attached file'
      : decodeURIComponent(value.split('/').pop() ?? '');

  async function handleFile(file: File) {
    setIsUploading(true);
    try {
      const body = new FormData();
      body.append('file', file);
      body.append('kind', kind);

      const response = await fetch('/api/students/documents', {
        method: 'POST',
        body,
      });
      const result = await response.json();

      if (result.success) {
        setUploadedName(typeof result.name === 'string' ? result.name : file.name);
        onChange(result.url);
        toast({ title: 'File attached', description: file.name });
      } else {
        toast({
          title: 'Upload failed',
          description: result.error ?? 'Could not upload the file.',
          variant: 'destructive',
        });
      }
    } catch {
      toast({
        title: 'Upload failed',
        description: 'Check your connection and try again.',
        variant: 'destructive',
      });
    } finally {
      setIsUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className={`attach-row ${size === 'sm' ? 'attach-row-sm' : ''}`.trim()}>
      <FileText size={13} className="ar-icon" aria-hidden />

      {value ? (
        // SEC-001: a stored non-http(s) value is shown as a name, never linked.
        <SafeLink
          href={value}
          className="ar-filename"
          title={fileName}
          style={{ color: undefined }}
          fallback={<span className="ar-label">{fileName}</span>}
        >
          {fileName}
        </SafeLink>
      ) : (
        <span className="ar-label">{placeholder}</span>
      )}

      <div className="ar-actions">
        {value && (
          <button
            type="button"
            className="ar-remove"
            onClick={() => onChange(null)}
            aria-label="Remove attachment"
            title="Remove attachment"
          >
            <X size={12} aria-hidden />
          </button>
        )}

        <button
          type="button"
          className="ar-btn"
          disabled={isUploading}
          onClick={() => inputRef.current?.click()}
        >
          <Paperclip size={11} aria-hidden />
          {isUploading ? 'Uploading…' : value ? 'Replace file' : 'Attach'}
        </button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.webp"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />
    </div>
  );
}
