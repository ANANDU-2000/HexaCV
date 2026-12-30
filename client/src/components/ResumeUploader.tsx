import { useRef, useState } from 'react';
import { ParsedResume } from '@shared/types';
import { useResumeUpload, validateResumeFile } from '@/_core/hooks/useResumeUpload';
import { prefillTargetRoleFromParsed } from '@/lib/targetDraft';
import { cn } from '@/lib/utils';
import { Button } from '@/shared/ui/button';

interface ResumeUploaderProps {
  onParsed: (data: ParsedResume) => void;
}

export default function ResumeUploader({ onParsed }: ResumeUploaderProps) {
  const [file, setFile] = useState<File | null>(null);
  const [success, setSuccess] = useState(false);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { parseFile, parsing, error, setError } = useResumeUpload();

  const choose = (picked?: File) => {
    if (!picked) return;
    setSuccess(false);
    const problem = validateResumeFile(picked);
    setError(problem);
    if (!problem) setFile(picked);
  };

  const upload = async () => {
    if (!file) return;
    const parsed = await parseFile(file);
    if (!parsed) return;
    prefillTargetRoleFromParsed(parsed);
    setSuccess(true);
    setTimeout(() => onParsed(parsed), 1000);
  };

  return (
    <div>
      <div
        onDrop={event => {
          event.preventDefault();
          setDragging(false);
          choose(event.dataTransfer.files[0]);
        }}
        onDragOver={event => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        className={cn(
          'flex min-h-72 flex-col items-center justify-center rounded-xl px-5 py-10 text-center transition-colors',
          dragging ? 'bg-accent-soft' : 'bg-muted'
        )}
      >
        <input
          ref={input}
          type="file"
          hidden
          accept=".pdf,.doc,.docx,.txt"
          onChange={event => {
            choose(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        {file ? (
          <>
            <p className="max-w-full break-words text-lg font-semibold">{file.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">{Math.max(1, Math.round(file.size / 1024))} KB</p>
            <div className="mt-6 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <Button size="lg" onClick={upload} loading={parsing} disabled={success}>
                {parsing ? 'Reading your CV' : 'Upload and Parse'}
              </Button>
              <Button size="lg" variant="outline" disabled={parsing || success} onClick={() => input.current?.click()}>
                Choose another file
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-lg font-semibold">
              <span className="hidden md:inline">Drop your CV here</span>
              <span className="md:hidden">Choose your CV</span>
            </p>
            <p className="mt-1 text-sm text-muted-foreground">PDF, Word or text, up to 10 MB</p>
            <Button size="lg" className="mt-6 w-full sm:w-auto" onClick={() => input.current?.click()}>
              Browse files
            </Button>
          </>
        )}
      </div>

      <div aria-live="polite">
        {error && <p role="alert" className="mt-4 rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive">{error}</p>}
        {success && <p className="mt-4 rounded-lg bg-success-soft px-4 py-3 text-sm">Your CV was read. Opening it to edit.</p>}
      </div>
    </div>
  );
}
