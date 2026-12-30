import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Sparkles, CheckCircle2, AlertCircle, RefreshCw, ChevronDown, ChevronRight, FileText, Gauge, Lightbulb, ArrowUp } from "lucide-react";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";

const T = {
  surface: 'var(--card)',
  elevated: 'var(--muted)',
  primary: 'var(--accent-warm)',
  primaryText: 'var(--primary)',
  accent: 'var(--warning)',
  text: 'var(--foreground)',
  muted: 'var(--muted-foreground)',
  outlineVariant: 'var(--border)',
  success: 'var(--success)',
};

interface ATSScannerProps {
  resumes: any[];
  activeResumeId: string | null;
  onSelectResume: (id: string) => void;
}

export default function ATSScanner({ resumes, activeResumeId, onSelectResume }: ATSScannerProps) {
  const [selectedResumeId, setSelectedResumeId] = useState<string>(activeResumeId || "");
  const [jobDescription, setJobDescription] = useState("");
  const [jdOpen, setJdOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<{ matchedKeywords: string[]; missingKeywords: string[] } | null>(null);

  const calculateScoreMutation = trpc.ai.calculateScore.useMutation();
  const suggestionsMutation = trpc.ai.generateSuggestions.useMutation();

  const handleScan = async () => {
    if (!selectedResumeId) { toast.error("Please select a resume"); return; }
    if (!jobDescription.trim()) { toast.error("Please enter a job description"); return; }

    setIsScanning(true);
    setScanResult(null);
    try {
      const selectedResume = resumes.find((r) => r.id === selectedResumeId);
      if (!selectedResume) throw new Error("Resume not found");

      const rawContent = JSON.stringify(selectedResume);
      const alignment = await calculateScoreMutation.mutateAsync({
        resumeContent: rawContent, jobDescription,
      });
      setScanResult({
        matchedKeywords: alignment.matchedKeywords || [],
        missingKeywords: alignment.missingKeywords || [],
      });
    } catch (err: any) {
      // A failed check shows nothing: there is no result to guess at.
      const code = err?.data?.code;
      const msg = err?.message || "";
      if (code === "UNAUTHORIZED" || /sign in/i.test(msg)) toast.error("Please sign in to use the ATS check.");
      else if (code === "PAYMENT_REQUIRED" || /credit/i.test(msg)) toast.error(msg || "You're out of credits.");
      else toast.error("The check didn't run. Please try again.");
    } finally {
      setIsScanning(false);
    }
  };

  const found = scanResult?.matchedKeywords.length ?? 0;
  const total = found + (scanResult?.missingKeywords.length ?? 0);

  return (
    <div className="flex flex-col sm:flex-row gap-6">
      <h1 className="sr-only">ATS resume check</h1>
      {/* Left: JD input + score */}
      <div className="w-full sm:w-[35%] shrink-0 space-y-4">
        <div className="rounded-xl border overflow-hidden" style={{ borderColor: T.outlineVariant, backgroundColor: T.surface }}>
          <button
            onClick={() => setJdOpen(!jdOpen)}
            className="flex items-center justify-between w-full px-4 py-3 sm:hidden"
            style={{ backgroundColor: T.surface }}
          >
            <span className="text-sm font-bold" style={{ color: T.text }}>Job Description</span>
            {jdOpen ? <ChevronDown className="h-4 w-4" style={{ color: T.muted }} /> : <ChevronRight className="h-4 w-4" style={{ color: T.muted }} />}
          </button>
          <div className={`${jdOpen ? 'block' : 'hidden'} sm:block p-4 space-y-4`}>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold" style={{ color: T.muted }}>Select Resume</p>
              <Select value={selectedResumeId} onValueChange={(val) => { setSelectedResumeId(val); onSelectResume(val); }}>
                <SelectTrigger aria-label="Resume" style={{ backgroundColor: T.elevated, borderColor: T.outlineVariant, color: T.text }}>
                  <SelectValue placeholder="Choose resume..." />
                </SelectTrigger>
                <SelectContent>
                  {resumes.map((r) => (
                    <SelectItem key={r.id} value={r.id}>{r.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold" style={{ color: T.muted }}>Paste Job Description</p>
              <textarea
                aria-label="Job description"
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste job description..."
                rows={8}
                className="w-full rounded-lg border px-3 py-2.5 text-sm leading-relaxed outline-none resize-none"
                style={{ borderColor: T.outlineVariant, backgroundColor: T.elevated, color: T.text }}
              />
            </div>
            <button
              onClick={handleScan}
              disabled={isScanning}
              className="flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-60"
              style={{ backgroundColor: T.primary }}
            >
              {isScanning ? <><RefreshCw className="h-4 w-4 animate-spin" /> Scanning...</> : <><Sparkles className="h-4 w-4" /> Scan</>}
            </button>
          </div>
        </div>

        {scanResult && (
          <div className="rounded-xl border p-6 text-center" style={{ borderColor: T.outlineVariant, backgroundColor: T.surface }}>
            <p className="text-3xl font-extrabold" style={{ color: T.text }}>{found} of {total}</p>
            <p className="mt-1 text-xs" style={{ color: T.muted }}>
              keywords from this job description found in your CV. An AI reading, not an employer's score.
            </p>
          </div>
        )}
      </div>

      {/* Right: results */}
      <div className="flex-1 min-w-0">
        {scanResult ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ResultCard
              icon={CheckCircle2} iconColor={T.success}
              title={`Matched Keywords (${scanResult.matchedKeywords.length})`}
            >
              <div className="flex flex-wrap gap-1.5">
                {scanResult.matchedKeywords.map((kw, i) => (
                  <span key={i} className="rounded-full px-2.5 py-1 text-xs font-medium" style={{ backgroundColor: `color-mix(in srgb, ${T.success} 13%, transparent)`, color: T.success }}>{kw}</span>
                ))}
              </div>
            </ResultCard>
            <ResultCard
              icon={AlertCircle} iconColor={T.accent}
              title={`Missing Keywords (${scanResult.missingKeywords.length})`}
            >
              <div className="flex flex-wrap gap-1.5">
                {scanResult.missingKeywords.map((kw, i) => (
                  <span key={i} className="rounded-full px-2.5 py-1 text-xs font-medium" style={{ backgroundColor: `color-mix(in srgb, ${T.accent} 13%, transparent)`, color: T.accent }}>{kw}</span>
                ))}
              </div>
            </ResultCard>
            <ResultCard
              icon={Lightbulb} iconColor="var(--warning)"
              title="What to do"
            >
              <p className="text-xs leading-relaxed" style={{ color: T.muted }}>
                {scanResult.missingKeywords.length
                  ? "Add a missing keyword only if it is true for you, ideally in the project or job where you used it."
                  : "No keywords from this description were reported missing."}
              </p>
            </ResultCard>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 gap-3 rounded-xl border border-dashed" style={{ borderColor: T.outlineVariant }}>
            <FileText className="h-10 w-10" style={{ color: T.muted }} />
            <p className="text-sm font-bold" style={{ color: T.text }}>No scan results yet</p>
            <p className="text-xs" style={{ color: T.muted }}>Paste a job description and click Scan.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function ResultCard({ icon: Icon, iconColor, title, children }: { icon: typeof CheckCircle2; iconColor: string; title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="rounded-xl border overflow-hidden" style={{ borderColor: T.outlineVariant, backgroundColor: T.surface }}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center justify-between w-full px-4 py-3"
        style={{ backgroundColor: T.surface }}
      >
        <span className="flex items-center gap-2 text-sm font-bold" style={{ color: T.text }}>
          <Icon className="h-4 w-4" style={{ color: iconColor }} />
          {title}
        </span>
        {open ? <ChevronDown className="h-4 w-4" style={{ color: T.muted }} /> : <ChevronRight className="h-4 w-4" style={{ color: T.muted }} />}
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}
