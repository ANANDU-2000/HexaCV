import { useState } from 'react';
import { ParsedResume } from '@shared/types';
import { selectClass } from '@/components/jobs/parts';
import { trpc } from '@/lib/trpc';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Textarea } from '@/shared/ui/textarea';

interface ResumeAIGeneratorProps {
  onGenerated: (data: ParsedResume) => void;
  prefilledRole?: string;
  prefilledExperience?: string;
  prefilledMarket?: string;
  prefilledJobDescription?: string;
}

const LEVELS = ['Fresher', '1–3 yrs', '3–5 yrs', '5–8 yrs', '8+ yrs'];
const MARKETS = ['India', 'Gulf', 'US', 'Global'];

export default function ResumeAIGenerator({
  onGenerated,
  prefilledRole,
  prefilledExperience,
  prefilledMarket,
  prefilledJobDescription,
}: ResumeAIGeneratorProps) {
  const [jobTitle, setJobTitle] = useState(prefilledRole || '');
  const [experienceLevel, setExperienceLevel] = useState(prefilledExperience || '3–5 yrs');
  const [market, setMarket] = useState(prefilledMarket || 'Global');
  const [experienceDetails, setExperienceDetails] = useState('');
  const [jobDescription, setJobDescription] = useState(prefilledJobDescription || '');
  const [problem, setProblem] = useState<string | null>(null);

  const generate = trpc.ai.generateFullResume.useMutation({
    onSuccess: data => {
      onGenerated({
        header: data.header || {},
        summary: data.summary || '',
        skills: data.skills || [],
        experiences: data.experiences || [],
        projects: data.projects || [],
        educations: data.educations || [],
        certifications: data.certifications || [],
        ...data,
      } as ParsedResume);
    },
    onError: error => setProblem(error.message || "The CV wasn't written. Try again."),
  });

  // The target chosen above this form already answers these.
  const hasTarget = !!(prefilledRole && prefilledExperience && prefilledMarket);

  const submit = () => {
    const role = prefilledRole || jobTitle;
    if (!role.trim()) return setProblem('Add the job title you want.');
    setProblem(null);
    generate.mutate({
      jobTitle: role,
      experienceLevel: prefilledExperience || experienceLevel,
      market: prefilledMarket || market,
      experienceDetails,
      jobDescription: prefilledJobDescription || jobDescription,
    });
  };

  return (
    <form
      className="space-y-6"
      onSubmit={event => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="experience-summary">What you have done</Label>
        <Textarea
          id="experience-summary"
          placeholder="Two years building React apps at a small company in Kochi. Before that, a BTech in computer science and a final-year project on…"
          rows={10}
          value={experienceDetails}
          onChange={event => setExperienceDetails(event.target.value)}
        />
      </div>

      {!hasTarget && (
        <>
          <div className="grid gap-6 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="target-role">Job title you want</Label>
              <Input id="target-role" placeholder="Frontend developer" value={jobTitle} onChange={event => setJobTitle(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="experience-level">Experience</Label>
              <select id="experience-level" className={`${selectClass} w-full`} value={experienceLevel} onChange={event => setExperienceLevel(event.target.value)}>
                {Array.from(new Set([experienceLevel, ...LEVELS])).map(level => <option key={level}>{level}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="target-market">Where you're applying</Label>
              <select id="target-market" className={`${selectClass} w-full`} value={market} onChange={event => setMarket(event.target.value)}>
                {MARKETS.map(name => <option key={name}>{name}</option>)}
              </select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="job-description">Job description (optional)</Label>
            <Textarea id="job-description" rows={4} value={jobDescription} onChange={event => setJobDescription(event.target.value)} />
          </div>
        </>
      )}

      {problem && <p role="alert" className="rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive">{problem}</p>}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="submit" size="lg" loading={generate.isPending}>
          {generate.isPending ? 'Writing your CV' : 'Write my CV'}
        </Button>
        <p className="text-sm text-muted-foreground">Uses 1 credit. If it fails, the credit is returned.</p>
      </div>
    </form>
  );
}
