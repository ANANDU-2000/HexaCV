import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Textarea } from '@/shared/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Loader2, Sparkles } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { ParsedResume } from '@shared/types';
import { toast } from 'sonner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';

interface ResumeAIGeneratorProps {
  onGenerated: (data: ParsedResume) => void;
  prefilledRole?: string;
  prefilledExperience?: string;
  prefilledMarket?: string;
  prefilledJobDescription?: string;
}

export default function ResumeAIGenerator({ 
  onGenerated, 
  prefilledRole, 
  prefilledExperience, 
  prefilledMarket, 
  prefilledJobDescription 
}: ResumeAIGeneratorProps) {
  const [jobTitle, setJobTitle] = useState(prefilledRole || '');
  const [experienceLevel, setExperienceLevel] = useState(prefilledExperience || '3–5 yrs');
  const [market, setMarket] = useState(prefilledMarket || 'Global');
  const [experienceDetails, setExperienceDetails] = useState('');
  const [jobDescription, setJobDescription] = useState(prefilledJobDescription || '');

  const generateMutation = trpc.ai.generateFullResume.useMutation({
    onSuccess: (data) => {
      toast.success('Resume generated successfully!');
      // Map generated response to ParsedResume format
      const parsedResume: ParsedResume = {
        header: data.header || {},
        summary: data.summary || '',
        skills: data.skills || [],
        experiences: data.experiences || [],
        projects: data.projects || [],
        educations: data.educations || [],
        certifications: data.certifications || [],
        // Fallback for fields not present in ParsedResume definition but in output
        ...data
      };
      onGenerated(parsedResume);
    },
    onError: (err) => {
      console.error(err);
      toast.error('Failed to generate resume. Using template structure.');
    }
  });

  const handleGenerate = () => {
    const finalJobTitle = prefilledRole || jobTitle;
    if (!finalJobTitle.trim()) {
      toast.error('Please enter a target job title.');
      return;
    }
    generateMutation.mutate({
      jobTitle: finalJobTitle,
      experienceLevel: prefilledExperience || experienceLevel,
      market: prefilledMarket || market,
      experienceDetails,
      jobDescription: prefilledJobDescription || jobDescription
    });
  };

  const hasPrefilled = !!(prefilledRole && prefilledExperience && prefilledMarket);

  return (
    <Card className="border-border  rounded-2xl overflow-hidden shadow-sm bg-white  backdrop-blur-md">
      <CardHeader className="bg-muted/50  border-b border-border  p-6">
        <CardTitle className="flex items-center gap-2.5 font-bold text-foreground  text-lg">
          <Sparkles className="w-5 h-5 text-success  animate-pulse" />
          Smart Resume Generator
        </CardTitle>
        <CardDescription className="text-muted-foreground  text-sm mt-1 leading-relaxed">
          Provide your background highlights to auto-generate a tailored resume matching your target preferences.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-6 space-y-5">
        {hasPrefilled && (
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 text-xs space-y-1">
            <span className="font-bold text-muted-foreground  uppercase tracking-wider block">Target Profile Configuration</span>
            <div className="text-foreground  mt-1 leading-relaxed font-semibold">
              Role: <span className="text-primary ">{prefilledRole}</span> &middot; Experience: <span className="text-primary ">{prefilledExperience}</span> &middot; Market: <span className="text-primary ">{prefilledMarket}</span>
            </div>
            {prefilledJobDescription && (
              <p className="text-[10px] text-muted-foreground  italic mt-1 truncate">
                Job Description aligned: "{prefilledJobDescription.slice(0, 80)}..."
              </p>
            )}
          </div>
        )}

        {!hasPrefilled && (
          <>
            <div className="space-y-2">
              <Label htmlFor="target-role" className="font-semibold text-foreground  text-xs uppercase tracking-wider">Target Job Title *</Label>
              <Input
                id="target-role"
                placeholder="e.g. Generative AI Engineer"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="rounded-xl border-border  focus-visible:ring-primary py-5 text-sm bg-white  text-foreground "
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="experience-level" className="font-semibold text-foreground  text-xs uppercase tracking-wider">Experience Level</Label>
                <Select value={experienceLevel} onValueChange={setExperienceLevel}>
                  <SelectTrigger id="experience-level" className="w-full rounded-xl border-border  focus-visible:ring-primary py-5 text-sm bg-white  text-foreground ">
                    <SelectValue placeholder="Select level" />
                  </SelectTrigger>
                  <SelectContent className="bg-white  border-border  text-foreground ">
                    <SelectItem value="Fresher">Fresher</SelectItem>
                    <SelectItem value="1–3 yrs">1–3 yrs</SelectItem>
                    <SelectItem value="3–5 yrs">3–5 yrs</SelectItem>
                    <SelectItem value="5–8 yrs">5–8 yrs</SelectItem>
                    <SelectItem value="8+ yrs">8+ yrs</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="target-market" className="font-semibold text-foreground  text-xs uppercase tracking-wider">Target Market</Label>
                <Select value={market} onValueChange={setMarket}>
                  <SelectTrigger id="target-market" className="w-full rounded-xl border-border  focus-visible:ring-primary py-5 text-sm bg-white  text-foreground ">
                    <SelectValue placeholder="Select market" />
                  </SelectTrigger>
                  <SelectContent className="bg-white  border-border  text-foreground ">
                    <SelectItem value="India">India</SelectItem>
                    <SelectItem value="Gulf">Gulf</SelectItem>
                    <SelectItem value="US">US</SelectItem>
                    <SelectItem value="Global">Global</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </>
        )}

        <div className="space-y-2">
          <Label htmlFor="experience-summary" className="font-semibold text-foreground  text-xs uppercase tracking-wider">Your Background & Highlights</Label>
          <Textarea
            id="experience-summary"
            placeholder="e.g. 5 years of experience building React apps, worked at Google and Amazon, designed high-performance billing system, proficient in GraphQL..."
            rows={4}
            value={experienceDetails}
            onChange={(e) => setExperienceDetails(e.target.value)}
            className="rounded-xl border-border  focus-visible:ring-primary text-sm leading-relaxed p-3.5 bg-white  text-foreground "
          />
        </div>

        {!hasPrefilled && (
          <div className="space-y-2">
            <Label htmlFor="job-description" className="font-semibold text-foreground  text-xs uppercase tracking-wider">Job Description (Optional)</Label>
            <Textarea
              id="job-description"
              placeholder="Paste target job description to match keywords and align resume layout to requirements..."
              rows={4}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              className="rounded-xl border-border  focus-visible:ring-primary text-sm leading-relaxed p-3.5 bg-white  text-foreground "
            />
          </div>
        )}

        <Button
          onClick={handleGenerate}
          disabled={generateMutation.isPending}
          className="w-full bg-primary hover:bg-primary/90 text-white font-bold gap-2 py-6 rounded-full shadow-md hover:shadow transition-all text-sm mt-2"
        >
          {generateMutation.isPending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Generating Resume...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Generate with HexaSmart
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
