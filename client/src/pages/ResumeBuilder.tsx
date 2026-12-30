import { useEffect, useMemo, useState } from 'react';
import type { MouseEvent } from 'react';
import { useLocation } from 'wouter';
import { ChevronRight, Trash2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';

import { useAuth } from '@/_core/hooks/useAuth';
import { useResumeStorage } from '@/_core/hooks/useResumeStorage';
import ResumeAIGenerator from '@/components/ResumeAIGenerator';
import DashboardLayout from '@/components/DashboardLayout';
import ResumeEditor from '@/components/ResumeEditor';
import ResumeLinkedInImporter from '@/components/ResumeLinkedInImporter';
import ResumeScratchBuilder from '@/components/ResumeScratchBuilder';
import ResumeUploader from '@/components/ResumeUploader';
import { selectClass, ToggleChip } from '@/components/jobs/parts';
import { PageHead, WithAside } from '@/shared/layout/AppPage';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Textarea } from '@/shared/ui/textarea';
import {
  buildResumeFromParsed,
  countryCodeToMarket,
  marketToCountryCode,
  type ResumeTargetProfile,
} from '@/lib/resumeSections';
import { clearTargetDraft, loadTargetDraft, saveTargetDraft } from '@/lib/targetDraft';
import { ALL_COUNTRIES } from '@shared/countriesData';
import { cn } from '@/lib/utils';
import { ParsedResume, Resume } from '@shared/types';

type BuilderMode = 'home' | 'upload' | 'scratch' | 'ai' | 'linkedin';

type TargetProfile = ResumeTargetProfile;

const BUILDER_MODES: Array<{ mode: Exclude<BuilderMode, 'home'>; tab: string; title: string; description: string }> = [
  { mode: 'upload', tab: 'Upload', title: 'Upload a CV', description: 'We read the file and put it in an editor, ready to change.' },
  { mode: 'scratch', tab: 'Write', title: 'Write a CV', description: 'One section at a time. Skip any that you do not need.' },
  { mode: 'ai', tab: 'With AI', title: 'Write with AI', description: 'Describe your background and get a first draft to edit.' },
  { mode: 'linkedin', tab: 'LinkedIn', title: 'From LinkedIn', description: 'Bring in your profile from its PDF or its text.' },
];

const getModeFromLocation = (location: string): BuilderMode => {
  const [path, queryFromLocation] = location.split('?');
  const routeMode = path.split('/').filter(Boolean)[1];
  if (routeMode === 'upload' || routeMode === 'scratch' || routeMode === 'ai' || routeMode === 'linkedin') {
    return routeMode;
  }

  // wouter's useLocation is pathname-only; also read window search for ?mode=
  const queryString =
    queryFromLocation ||
    (typeof window !== 'undefined' ? window.location.search.replace(/^\?/, '') : '');
  const queryMode = new URLSearchParams(queryString || '').get('mode');
  if (queryMode === 'upload' || queryMode === 'scratch' || queryMode === 'ai' || queryMode === 'linkedin') {
    return queryMode;
  }

  return 'home';
};

/** Soft heuristic: pasted text that looks like a resume (email + date ranges), not a JD. */
function looksLikeResumeNotJd(text: string): boolean {
  const t = text.trim();
  if (t.length < 120) return false;
  const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(t);
  const dateHits = (t.match(/\b(19|20)\d{2}\b|\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}\b/gi) || []).length;
  return hasEmail && dateHits >= 2;
}

export default function ResumeBuilder() {
  const { isAuthenticated } = useAuth();
  const storage = useResumeStorage();
  const [location, setLocation] = useLocation();

  const mode = getModeFromLocation(location);
  const [activeResume, setActiveResume] = useState<Resume | null>(null);
  const [resumesList, setResumesList] = useState<Resume[]>([]);
  const [targetProfile, setTargetProfile] = useState<TargetProfile | null>(null);
  const [showTargetPanel, setShowTargetPanel] = useState(false);
  const [pendingMode, setPendingMode] = useState<BuilderMode | null>(null);

  const initialDraft = typeof window !== 'undefined' ? loadTargetDraft() : null;
  const [setupTargetRole, setSetupTargetRole] = useState(initialDraft?.role || '');
  const [setupExperience, setSetupExperience] = useState(initialDraft?.experience || '');
  const [setupMarket, setSetupMarket] = useState(initialDraft?.market || 'Global');
  const [setupTargetCountryCode, setSetupTargetCountryCode] = useState(
    initialDraft?.targetCountryCode || '',
  );
  const [setupJobDescription, setSetupJobDescription] = useState(initialDraft?.jobDescription || '');

  const currentModeConfig = useMemo(
    () => BUILDER_MODES.find((item) => item.mode === mode),
    [mode],
  );

  const fetchResumes = async () => {
    try {
      const list = await storage.listResumes();
      setResumesList(list);
      return list;
    } catch (error) {
      console.error('Failed to load resumes list:', error);
      toast.error("Your saved CVs didn't load. Refresh to try again.", { id: 'resume-list' });
      return [] as Resume[];
    }
  };

  useEffect(() => {
    fetchResumes();
  }, [activeResume]);

  // Deep-link: /builder?id=X opens that resume in the live editor (DashboardHome edit redirects here).
  // Also: ?role= & ?country= prefill TargetPanel fields (SEO example pages).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const resumeId = params.get('id');
    const roleParam = params.get('role');
    const countryParam = params.get('country');
    if (roleParam && roleParam.trim()) {
      setSetupTargetRole(roleParam.trim());
    }
    if (countryParam && countryParam.trim()) {
      const code = countryParam.trim().toUpperCase();
      setSetupTargetCountryCode(code);
      setSetupMarket(countryCodeToMarket(code));
    }
    if (roleParam || countryParam) {
      setShowTargetPanel(true);
    }

    if (!resumeId) return;

    let cancelled = false;
    (async () => {
      const list = await fetchResumes();
      if (cancelled) return;
      const matched = list.find((r) => r.id === resumeId);
      if (matched) {
        setActiveResume(matched);
      } else {
        toast.message("That CV wasn't found. Pick one from your list.");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [location]);

  // Persist in-progress TargetPanel fields so refresh does not lose a pasted JD.
  useEffect(() => {
    saveTargetDraft({
      role: setupTargetRole,
      experience: setupExperience,
      market: setupMarket,
      targetCountryCode: setupTargetCountryCode || undefined,
      jobDescription: setupJobDescription,
    });
  }, [
    setupTargetRole,
    setupExperience,
    setupMarket,
    setupTargetCountryCode,
    setupJobDescription,
  ]);

  const navigateToMode = (nextMode: BuilderMode) => {
    setActiveResume(null);
    setLocation(nextMode === 'home' ? '/builder' : `/builder/${nextMode}`);
  };

  const handleResumeLoad = async (parsed: ParsedResume) => {
    if (!isAuthenticated && resumesList.length >= 3) {
      toast.error('You already have 3 CVs on this device. Sign in to keep more.');
      return;
    }

    try {
      const saved = await storage.saveResume(
        buildResumeFromParsed(parsed, { targetProfile, isAuthenticated })
      );
      setActiveResume(saved);
      toast.success('Your CV is ready to edit.');
    } catch (error: any) {
      if (String(error?.message) === 'GUEST_LIMIT_REACHED') {
        toast.error('You already have 3 CVs on this device. Sign in to keep more.');
        return;
      }
      toast.error(`Your CV wasn't saved: ${error.message}`);
    }
  };

  // V6: consume pipeline result stashed by Targeting screen
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('fromPipeline') !== '1') return;
    try {
      const raw = sessionStorage.getItem('hexacv_pipeline_result');
      if (!raw) return;
      const payload = JSON.parse(raw) as {
        result: ParsedResume & { _pipelineMeta?: unknown };
        role?: string;
        region?: string;
        targetCountryCode?: string;
      };
      sessionStorage.removeItem('hexacv_pipeline_result');
      if (payload.role) setSetupTargetRole(payload.role);
      if (payload.region === 'Gulf' || payload.region === 'India') {
        setSetupMarket(payload.region);
      }
      // Phase 5 — restore the target country picked on the Targeting screen.
      if (payload.targetCountryCode) {
        setSetupTargetCountryCode(payload.targetCountryCode);
      }
      if (payload.role) {
        setTargetProfile({
          targetRole: payload.role,
          experience: setupExperience,
          market:
            payload.region === 'Gulf' || payload.region === 'India'
              ? payload.region
              : setupMarket,
          targetCountryCode: payload.targetCountryCode
            ? payload.targetCountryCode
            : undefined,
          jobDescription: (payload as { jd?: string }).jd || setupJobDescription,
        });
      }
      // Strip meta before save; stash flags for Review
      const { _pipelineMeta, ...resumePayload } = payload.result as any;
      if (_pipelineMeta) {
        try {
          sessionStorage.setItem(
            'hexacv_pipeline_meta',
            JSON.stringify(_pipelineMeta)
          );
        } catch {
          /* ignore */
        }
      }
      void handleResumeLoad(resumePayload as ParsedResume);
    } catch (e) {
      console.warn('Failed to load pipeline result', e);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  const handleResumeUpdate = async (updatedResume: Resume) => {
    try {
      const saved = await storage.saveResume(updatedResume);
      setActiveResume(saved);
      return true;
    } catch (error: any) {
      if (String(error?.message) === 'GUEST_LIMIT_REACHED') {
        toast.error('You already have 3 CVs on this device. Sign in to keep more.');
        return false;
      }
      toast.error(`Your changes weren't saved: ${error.message}`, { id: 'resume-save' });
      return false;
    }
  };

  const handleDeleteDraft = async (id: string, event: MouseEvent) => {
    event.stopPropagation();
    if (!window.confirm('Delete this CV?')) return;

    try {
      await storage.deleteResume(id);
      toast.success('CV deleted.');
      fetchResumes();
    } catch {
      toast.error("That CV wasn't deleted. Try again.");
    }
  };

  const handleModeSelect = (nextMode: BuilderMode) => {
    if (!targetProfile) {
      setPendingMode(nextMode);
      setShowTargetPanel(true);
    } else {
      navigateToMode(nextMode);
    }
  };

  const saveTargetProfile = () => {
    if (!setupTargetRole.trim()) {
      toast.error('Add a job title first.');
      return;
    }

    setTargetProfile({
      targetRole: setupTargetRole.trim(),
      experience: setupExperience,
      market: setupMarket,
      targetCountryCode: setupTargetCountryCode || undefined,
      jobDescription: setupJobDescription,
    });
    setShowTargetPanel(false);
    clearTargetDraft();
    toast.success('Saved.');

    if (pendingMode) {
      const next = pendingMode;
      setPendingMode(null);
      navigateToMode(next);
    }
  };

  const cancelTargetPanel = () => {
    setShowTargetPanel(false);
    if (pendingMode) {
      const next = pendingMode;
      setPendingMode(null);
      navigateToMode(next);
    }
  };

  const startTargetEdit = () => {
    setSetupTargetRole(targetProfile?.targetRole || setupTargetRole);
    setSetupExperience(targetProfile?.experience || setupExperience);
    setSetupMarket(targetProfile?.market || setupMarket);
    setSetupTargetCountryCode(targetProfile?.targetCountryCode || setupTargetCountryCode);
    setSetupJobDescription(targetProfile?.jobDescription || setupJobDescription);
    setShowTargetPanel(true);
  };

  if (activeResume) {
    return (
      <DashboardLayout>
        {!isAuthenticated && (
          <GuestBanner onSignIn={() => setLocation('/login?convert=true')} />
        )}
        <ResumeEditor resume={activeResume} onUpdate={handleResumeUpdate} />
      </DashboardLayout>
    );
  }

  const guestNotice = !isAuthenticated && resumesList.length > 0 && <GuestBanner onSignIn={() => setLocation('/login?convert=true')} />;
  const targetPanel = (
    <TargetPanel
      open={showTargetPanel}
      setupTargetRole={setupTargetRole}
      setupExperience={setupExperience}
      setupTargetCountryCode={setupTargetCountryCode}
      setupJobDescription={setupJobDescription}
      onRoleChange={setSetupTargetRole}
      onExperienceChange={setSetupExperience}
      onTargetCountryCodeChange={(code) => {
        setSetupTargetCountryCode(code);
        setSetupMarket(code ? countryCodeToMarket(code) : 'Global');
      }}
      onJobDescriptionChange={setSetupJobDescription}
      onCancel={cancelTargetPanel}
      onSave={saveTargetProfile}
      isPending={!!pendingMode}
    />
  );

  if (mode === 'home') {
    return (
      <DashboardLayout>
        {guestNotice}
        <PageHead title="New CV" intro="Choose how to start. You can change anything afterwards." />
        <ul className="mt-6 grid list-none gap-x-12 border-b border-border md:mt-8 md:grid-cols-2">
          {BUILDER_MODES.map((item) => (
            <li key={item.mode} className="border-t border-border">
              <button type="button" onClick={() => navigateToMode(item.mode)} className="flex min-h-20 w-full items-center gap-3 py-4 text-left hover:text-primary">
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-semibold">{item.title}</span>
                  <span className="block text-sm text-muted-foreground">{item.description}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        {targetPanel}
        {resumesList.length > 0 && <DraftsList resumesList={resumesList} onOpen={setActiveResume} onDelete={handleDeleteDraft} />}
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      {guestNotice}
      <PageHead title={currentModeConfig?.title} intro={currentModeConfig?.description} />
      {/* The other ways in stay one tap away. */}
      <nav aria-label="How to add your resume" className="mt-6 flex border-b border-border">
        {BUILDER_MODES.map((item) => (
          <button
            key={item.mode}
            type="button"
            aria-current={item.mode === mode ? 'page' : undefined}
            onClick={() => navigateToMode(item.mode)}
            className={cn(
              '-mb-px min-h-11 flex-1 border-b-2 px-1 text-sm font-semibold sm:flex-none sm:px-5',
              item.mode === mode ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {item.tab}
          </button>
        ))}
      </nav>
      {targetPanel}

      <div className="mt-8">
        {mode === 'scratch' ? (
          <>
            <TargetLine targetProfile={targetProfile} onEdit={startTargetEdit} />
            <ResumeScratchBuilder
              onComplete={handleResumeLoad}
              prefilledRole={targetProfile?.targetRole}
              prefilledCountryCode={targetProfile ? (targetProfile.targetCountryCode || marketToCountryCode(targetProfile.market)) : ''}
            />
          </>
        ) : (
          <WithAside
            aside={
              <>
                <Help mode={mode} />
                <section>
                  <h2 className="type-title">The job you want</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {targetProfile ? targetText(targetProfile) : 'Optional. A role or a job description helps the wording fit.'}
                  </p>
                  <Button variant="outline" className="mt-3" onClick={startTargetEdit}>{targetProfile ? 'Change' : 'Add a job'}</Button>
                </section>
              </>
            }
          >
            {mode === 'upload' && <ResumeUploader onParsed={handleResumeLoad} />}
            {mode === 'ai' && (
              <ResumeAIGenerator
                key={targetProfile?.targetRole}
                onGenerated={handleResumeLoad}
                prefilledRole={targetProfile?.targetRole || ''}
                prefilledExperience={targetProfile?.experience || setupExperience}
                prefilledMarket={targetProfile?.market || setupMarket}
                prefilledJobDescription={targetProfile?.jobDescription || setupJobDescription}
              />
            )}
            {mode === 'linkedin' && <ResumeLinkedInImporter onImported={handleResumeLoad} />}
          </WithAside>
        )}
      </div>
    </DashboardLayout>
  );
}

const targetText = (target: TargetProfile) =>
  [target.targetRole, target.experience, target.market, target.jobDescription && 'job description added'].filter(Boolean).join(', ');

const HELP = {
  upload: {
    title: 'What happens next',
    ordered: true,
    lines: ['We read the text in your file.', 'Each part goes into its own section.', 'You check it, change it and download it.'],
  },
  ai: {
    title: 'What to include',
    ordered: false,
    lines: ['Jobs, with dates and what you did', 'Projects and the tools you used', 'Your degree and year', 'Results you can back up'],
  },
  linkedin: {
    title: 'How to get the PDF',
    ordered: true,
    lines: ['Open your own profile on LinkedIn.', 'Choose More, then Save to PDF.', 'Choose that file here. We never ask for your LinkedIn password.'],
  },
};

function Help({ mode }: { mode: keyof typeof HELP }) {
  const { title, ordered, lines } = HELP[mode];
  const List = ordered ? 'ol' : 'ul';
  return (
    <section>
      <h2 className="type-title">{title}</h2>
      <List className={cn('mt-2 space-y-2 pl-5 text-sm text-muted-foreground', ordered ? 'list-decimal' : 'list-disc')}>
        {lines.map((line) => <li key={line}>{line}</li>)}
      </List>
      {mode === 'ai' && <p className="mt-3 text-sm">The draft is written from what you type. Read it before you use it.</p>}
    </section>
  );
}

function GuestBanner({ onSignIn }: { onSignIn: () => void }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warning-soft px-4 py-2">
      <p className="min-w-0 flex-1 basis-56 text-sm">Guest CVs are saved on this device only.</p>
      <Button variant="outline" onClick={onSignIn}>Sign in</Button>
    </div>
  );
}

function TargetLine({ targetProfile, onEdit }: { targetProfile: TargetProfile | null; onEdit: () => void }) {
  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted px-4 py-3">
      <p className="min-w-0 flex-1 basis-56 text-sm">
        <span className="font-semibold">The job you want: </span>
        {targetProfile ? targetText(targetProfile) : 'not set, which is fine.'}
      </p>
      <Button variant="outline" onClick={onEdit}>{targetProfile ? 'Change' : 'Add a job'}</Button>
    </div>
  );
}

const EXPERIENCE = ['Fresher', '1-3 yrs', '3-5 yrs', '5-8 yrs', '8+ yrs'];

function TargetPanel({
  open,
  setupTargetRole,
  setupExperience,
  setupTargetCountryCode,
  setupJobDescription,
  onRoleChange,
  onExperienceChange,
  onTargetCountryCodeChange,
  onJobDescriptionChange,
  onCancel,
  onSave,
  isPending = false,
}: {
  open: boolean;
  setupTargetRole: string;
  setupExperience: string;
  setupTargetCountryCode: string;
  setupJobDescription: string;
  onRoleChange: (value: string) => void;
  onExperienceChange: (value: string) => void;
  onTargetCountryCodeChange: (value: string) => void;
  onJobDescriptionChange: (value: string) => void;
  onCancel: () => void;
  onSave: () => void;
  isPending?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>The job you want</DialogTitle>
          <DialogDescription>Used for the wording and for what your country expects on a CV.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            onSave();
          }}
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="setup-target-role">Job title</Label>
              <Input id="setup-target-role" placeholder="Frontend developer" value={setupTargetRole} onChange={(event) => onRoleChange(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="setup-target-country">Country</Label>
              <select id="setup-target-country" className={`${selectClass} w-full`} value={setupTargetCountryCode} onChange={(event) => onTargetCountryCodeChange(event.target.value)}>
                <option value="">Not set</option>
                {ALL_COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <fieldset>
            <legend className="text-sm font-medium">Experience</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {EXPERIENCE.map((experience) => (
                <ToggleChip key={experience} pressed={setupExperience === experience} onClick={() => onExperienceChange(experience)}>{experience}</ToggleChip>
              ))}
            </div>
          </fieldset>
          <div className="space-y-2">
            <Label htmlFor="setup-job-desc">Job description (optional)</Label>
            <Textarea id="setup-job-desc" rows={5} value={setupJobDescription} onChange={(event) => onJobDescriptionChange(event.target.value)} />
            {looksLikeResumeNotJd(setupJobDescription) && (
              <p className="text-sm text-warning">This looks like a CV, not a job description. You can still continue.</p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCancel}>{isPending ? 'Skip for now' : 'Cancel'}</Button>
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DraftsList({ resumesList, onOpen, onDelete }: {
  resumesList: Resume[];
  onOpen: (resume: Resume) => void;
  onDelete: (id: string, event: MouseEvent) => void;
}) {
  return (
    <section className="mt-10">
      <h2 className="type-title">Or continue with one you have</h2>
      <ul className="mt-3 list-none divide-y divide-border border-y border-border">
        {resumesList.map((resume) => (
          <li key={resume.id} className="flex items-center gap-2 py-2">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{resume.title}</p>
              <p className="text-sm text-muted-foreground">Changed {formatDistanceToNow(new Date(resume.updatedAt || Date.now()), { addSuffix: true })}</p>
            </div>
            <Button variant="outline" aria-label={`Open ${resume.title}`} onClick={() => onOpen(resume)}>Open</Button>
            <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label={`Delete ${resume.title}`} onClick={(event) => onDelete(resume.id, event)}>
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
