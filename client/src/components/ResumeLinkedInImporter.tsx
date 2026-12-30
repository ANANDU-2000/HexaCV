import { useRef, useState } from 'react';
import { ParsedResume } from '@shared/types';
import { useResumeUpload, validateResumeFile } from '@/_core/hooks/useResumeUpload';
import { Button } from '@/shared/ui/button';
import { Label } from '@/shared/ui/label';
import { Textarea } from '@/shared/ui/textarea';

interface ResumeLinkedInImporterProps {
  onImported: (data: ParsedResume) => void;
}

export default function ResumeLinkedInImporter({ onImported }: ResumeLinkedInImporterProps) {
  const [pastedText, setPastedText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const { parseFile, parseText, parsing, error, setError } = useResumeUpload();

  const chooseFile = (picked?: File) => {
    if (!picked) return;
    const problem = validateResumeFile(picked);
    setError(problem);
    setFile(problem ? null : picked);
  };

  // The exported PDF wins when there is one: it keeps LinkedIn's own headings.
  const submit = async () => {
    const text = pastedText.trim();
    if (!file && !text) return setError('Paste your profile text, or choose the PDF.');
    const parsed = file ? await parseFile(file) : await parseText(text, 'linkedin-profile.txt');
    if (parsed) onImported(parsed);
  };

  return (
    <form
      className="space-y-6"
      onSubmit={event => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-y border-border py-4">
        <div className="min-w-0 flex-1 basis-56">
          <p className="font-medium">LinkedIn PDF</p>
          <p className="break-words text-sm text-muted-foreground">{file ? file.name : 'No file chosen'}</p>
        </div>
        <input
          ref={input}
          type="file"
          hidden
          accept=".pdf,.txt"
          onChange={event => {
            chooseFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        {file && <Button type="button" variant="ghost" onClick={() => setFile(null)}>Remove</Button>}
        <Button type="button" variant="outline" onClick={() => input.current?.click()}>
          {file ? 'Change file' : 'Choose file'}
        </Button>
      </div>

      {!file && (
        <div className="space-y-2">
          <Label htmlFor="linkedin-text">Or paste your profile text</Label>
          <Textarea
            id="linkedin-text"
            placeholder="About, experience, education and skills"
            rows={10}
            value={pastedText}
            onChange={event => setPastedText(event.target.value)}
          />
        </div>
      )}

      {error && <p role="alert" className="rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive">{error}</p>}
      <Button type="submit" size="lg" className="w-full sm:w-auto" loading={parsing}>
        {parsing ? 'Reading your profile' : 'Import profile'}
      </Button>
    </form>
  );
}
