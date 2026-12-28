import { useState, useRef } from 'react';
import { Button } from '@/shared/ui/button';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Loader2, Upload, CheckCircle, AlertCircle, ChevronRight, FileText } from 'lucide-react';
import { ParsedResume } from '@shared/types';
import {
  validateResumeFile,
  useResumeUpload,
} from '@/_core/hooks/useResumeUpload';
import { prefillTargetRoleFromParsed } from '@/lib/targetDraft';

interface ResumeUploaderProps {
  onParsed: (data: ParsedResume) => void;
  onStartFromScratch?: () => void;
}

export default function ResumeUploader({ onParsed, onStartFromScratch }: ResumeUploaderProps) {
  const [file, setFile] = useState<File | null>(null);
  const [success, setSuccess] = useState(false);
  const [isDragActive, setIsDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { parseFile, parsing: uploading, error, setError } = useResumeUpload();

  const handleFileSelect = (selectedFile: File) => {
    setError(null);
    setSuccess(false);

    const validationError = validateResumeFile(selectedFile);
    if (validationError) {
      setError(validationError);
      return;
    }

    setFile(selectedFile);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      handleFileSelect(droppedFile);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    const parsed = await parseFile(file);
    if (!parsed) return;

    prefillTargetRoleFromParsed(parsed);
    setSuccess(true);
    setTimeout(() => {
      onParsed(parsed);
    }, 1000);
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      {/* Drag-and-Drop Zone */}
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-6 sm:p-10 flex flex-col items-center justify-center text-center gap-4 cursor-pointer group relative overflow-hidden transition-all duration-300 ${
          isDragActive ? 'border-primary bg-primary/10' : 'border-primary/30 bg-primary/5 hover:border-primary/60'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          hidden
          accept=".pdf,.doc,.docx,.txt"
          onChange={(e) => {
            if (e.target.files?.[0]) {
              handleFileSelect(e.target.files[0]);
            }
          }}
        />

        <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
          <Upload className="w-6 h-6 text-primary" />
        </div>
        
        <div>
          <p className="text-base font-bold text-foreground">Drag and drop your file here</p>
          <p className="text-xs text-muted-foreground mt-1">Supports PDF, DOCX, or TXT</p>
        </div>

        <Button 
          type="button" 
          className="mt-2 bg-primary hover:bg-primary/90 text-white font-semibold py-2 px-6 rounded-lg transition-colors shadow-sm"
        >
          Browse files
        </Button>
      </div>

      {/* File Info */}
      {file && (
        <div className="border border-border rounded-xl p-4 bg-muted shadow-sm flex items-center justify-between animate-fade-slide-up">
          <div>
            <p className="font-bold text-foreground text-sm">{file.name}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{(file.size / 1024).toFixed(2)} KB</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-red-500 hover:text-red-650 hover:bg-red-500/10 rounded-lg font-semibold"
            onClick={(e) => {
              e.stopPropagation();
              setFile(null);
              setSuccess(false);
            }}
          >
            Remove File
          </Button>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive" className="rounded-xl shadow-sm">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="font-medium text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {/* Success Alert */}
      {success && (
        <Alert className="bg-green-500/10 border-green-500/20 rounded-xl shadow-sm text-green-800 dark:text-green-200">
          <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
          <AlertDescription className="font-semibold text-xs leading-relaxed">
            Resume uploaded and parsed successfully! Your information is ready to edit.
          </AlertDescription>
        </Alert>
      )}

      {/* Upload Button */}
      {file && !success && (
        <Button
          onClick={handleUpload}
          disabled={uploading}
          className="w-full bg-primary hover:bg-primary/95 text-white font-bold gap-2 py-5 rounded-lg shadow-md transition-all text-sm border-none"
        >
          {uploading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Processing Resume...
            </>
          ) : (
            <>
              <Upload className="w-4 h-4" />
              Upload and Parse
            </>
          )}
        </Button>
      )}

      {/* OR Divider */}
      {onStartFromScratch && !file && (
        <>
          <div className="relative flex items-center py-2">
            <div className="flex-grow border-t border-border"></div>
            <span className="flex-shrink-0 mx-4 text-xs font-bold text-muted-foreground tracking-widest">OR</span>
            <div className="flex-grow border-t border-border"></div>
          </div>

          {/* Secondary Option Card */}
          <button 
            type="button"
            onClick={onStartFromScratch}
            className="w-full rounded-lg p-4 flex items-center gap-4 text-left border border-border bg-card transition-colors hover:border-primary/40 group"
          >
            <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center">
              <FileText className="w-6 h-6 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-bold text-foreground">Start from Scratch</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Use our step-by-step builder to create a new CV.</p>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-primary transition-colors" />
          </button>
        </>
      )}
    </div>
  );
}
