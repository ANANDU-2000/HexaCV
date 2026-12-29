import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Textarea } from '@/shared/ui/textarea';
import {
  AlignLeft,
  Award,
  Briefcase,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Code,
  FileText,
  Folder,
  Globe,
  GraduationCap,
  LayoutList,
  Plus,
  Trophy,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ParsedResume, Experience, Project, Education, Certification, SkillCategory } from '@shared/types';
import { nanoid } from 'nanoid';
import { toast } from 'sonner';
import CountryLocationFields from './CountryLocationFields';
import {
  CertificationFields,
  EducationFields,
  ExperienceFields,
  LanguageFields,
  ProjectFields,
  ReferenceFields,
  SkillCategoryFields,
  type SectionFieldClassNames,
} from './resume-sections/fields';

interface ResumeScratchBuilderProps {
  onComplete: (data: any) => void;
  prefilledRole?: string;
  prefilledCountryCode?: string;
}

/** Wizard-styled overrides so shared section fields match this page's look. */
const SCRATCH_FIELD_CLASSES: SectionFieldClassNames = {
  input:
    'rounded-lg border-border bg-muted mt-1 text-foreground',
  label: 'font-semibold text-foreground text-xs',
  checkbox:
    'w-4 h-4 rounded text-primary focus:ring-primary border-border bg-muted',
};

export default function ResumeScratchBuilder({ onComplete, prefilledRole, prefilledCountryCode }: ResumeScratchBuilderProps) {
  const [currentStep, setCurrentStep] = useState<'header' | 'summary' | 'skills' | 'experience' | 'projects' | 'education' | 'certifications' | 'achievements' | 'languages' | 'references' | 'custom' | 'review'>('header');

  const [header, setHeader] = useState({
    name: '',
    jobTitle: prefilledRole || '',
    email: '',
    phone: '',
    location: '',
    linkedin: '',
    github: '',
    portfolio: '',
    countryCode: '',
    targetCountryCode: prefilledCountryCode || '',
    locationFields: {} as Record<string, string>,
  });

  const [summary, setSummary] = useState('');
  const [skills, setSkills] = useState<SkillCategory[]>([
    { category: 'Frontend', skills: ['React', 'TypeScript', 'Tailwind CSS'] },
    { category: 'Backend', skills: ['Node.js', 'Express', 'SQL'] }
  ]);
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [educations, setEducations] = useState<Education[]>([]);
  const [certifications, setCertifications] = useState<Certification[]>([]);
  const [achievements, setAchievements] = useState<string[]>([]);
  const [achievementInput, setAchievementInput] = useState('');
  
  const [languages, setLanguages] = useState<any[]>([]);
  const [references, setReferences] = useState<any[]>([]);
  const [customSections, setCustomSections] = useState<any[]>([]);

  const steps = [
    { id: 'header', label: 'Header', icon: User },
    { id: 'summary', label: 'Summary', icon: AlignLeft },
    { id: 'skills', label: 'Skills', icon: Code },
    { id: 'experience', label: 'Experience', icon: Briefcase },
    { id: 'projects', label: 'Projects', icon: Folder },
    { id: 'education', label: 'Education', icon: GraduationCap },
    { id: 'certifications', label: 'Certifications', icon: Award },
    { id: 'achievements', label: 'Achievements', icon: Trophy },
    { id: 'languages', label: 'Languages', icon: Globe },
    { id: 'references', label: 'References', icon: Users },
    { id: 'custom', label: 'Custom', icon: LayoutList },
    { id: 'review', label: 'Review', icon: FileText },
  ];

  const stepIndex = steps.findIndex((s) => s.id === currentStep);
  // A new section starts from its top, not wherever the last one was scrolled to.
  const goTo = (id: string) => {
    setCurrentStep(id as typeof currentStep);
    window.scrollTo({ top: 0 });
  };
  const handleNextStep = () => {
    if (stepIndex < steps.length - 1) goTo(steps[stepIndex + 1].id);
  };
  const handlePrevStep = () => {
    if (stepIndex > 0) goTo(steps[stepIndex - 1].id);
  };

  const handleAddExperience = () => {
    setExperiences([
      ...experiences,
      {
        id: nanoid(),
        company: '',
        role: '',
        startDate: '',
        endDate: '',
        current: false,
        description: []
      }
    ]);
  };

  const handleAddProject = () => {
    setProjects([
      ...projects,
      {
        id: nanoid(),
        name: '',
        description: '',
        technologies: [],
        link: '',
        date: ''
      }
    ]);
  };

  const handleAddEducation = () => {
    setEducations([
      ...educations,
      {
        id: nanoid(),
        institution: '',
        degree: '',
        field: '',
        graduationDate: '',
        gpa: ''
      }
    ]);
  };

  const handleAddCertification = () => {
    setCertifications([
      ...certifications,
      {
        id: nanoid(),
        name: '',
        issuer: '',
        date: '',
        link: ''
      }
    ]);
  };

  const handleAddLanguage = () => {
    setLanguages([...languages, { language: '', proficiency: 'Full Professional' }]);
  };

  const handleAddReference = () => {
    setReferences([...references, { id: nanoid(), name: '', company: '', title: '', email: '', phone: '', availableOnRequest: false }]);
  };

  const patchListItem = <T,>(
    list: T[],
    idx: number,
    patch: Partial<T>,
    setter: (next: T[]) => void
  ) => {
    setter(list.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const handleAddCustomSection = () => {
    setCustomSections([...customSections, { id: nanoid(), title: 'Volunteer Work', items: [{ id: nanoid(), title: '', subtitle: '', description: '' }] }]);
  };

  const handleAddCustomItem = (sectIdx: number) => {
    const list = [...customSections];
    list[sectIdx].items.push({ id: nanoid(), title: '', subtitle: '', description: '' });
    setCustomSections(list);
  };

  const handleFinish = () => {
    if (!header.name || !header.email) {
      toast.error('Please complete your name and email in the Header step.');
      setCurrentStep('header');
      return;
    }

    const finalLinks = [
      { label: 'LinkedIn', url: header.linkedin },
      { label: 'GitHub', url: header.github },
      { label: 'Portfolio', url: header.portfolio }
    ].filter(l => l.url);

    const payload = {
      header: {
        name: header.name,
        jobTitle: header.jobTitle,
        email: header.email,
        phone: header.phone,
        location: header.location,
        links: finalLinks,
        countryCode: header.countryCode,
        targetCountryCode: header.targetCountryCode,
        locationFields: header.locationFields,
      },
      summary,
      skills,
      experiences,
      projects,
      educations,
      certifications,
      achievements,
      languages,
      references,
      customSections
    };

    onComplete(payload as any);
  };

  const isStepCompleted = (stepId: string) => {
    switch (stepId) {
      case 'header':
        return !!(header.name.trim() && header.email.trim());
      case 'summary':
        return !!summary.trim();
      case 'skills':
        return skills.length > 0 && skills.some(s => s.skills.length > 0);
      case 'experience':
        return experiences.length > 0 && experiences.some(e => e.company.trim() && e.role.trim());
      case 'projects':
        return projects.length > 0 && projects.some(p => p.name.trim());
      case 'education':
        return educations.length > 0 && educations.some(e => e.institution.trim() && e.degree.trim());
      case 'certifications':
        return certifications.length > 0 && certifications.some(c => c.name.trim());
      case 'achievements':
        return achievements.length > 0;
      case 'languages':
        return languages.length > 0 && languages.some(l => l.language.trim());
      case 'references':
        return references.length > 0;
      case 'custom':
        return customSections.length > 0 && customSections.some(s => s.title.trim());
      case 'review':
        return false;
      default:
        return false;
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start text-foreground">
      {/* Desktop Sidebar Stepper — Premium */}
      <div className="hidden md:flex md:col-span-3 lg:col-span-3 flex-col gap-1.5 border-r border-border pr-6 sticky top-24">
        <h3 className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-[0.2em] pl-4 mb-3">Resume Steps</h3>
        {steps.map((step, index) => {
          const isActive = currentStep === step.id;
          const isDone = isStepCompleted(step.id);
          const StepIcon = step.icon;
          return (
            <button
              key={step.id}
              onClick={() => setCurrentStep(step.id as any)}
              className={cn(
                'flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-200',
                isActive
                  ? 'bg-primary text-white shadow-lg scale-[1.02]'
                  : isDone
                    ? 'text-foreground hover:bg-muted'
                    : 'text-muted-foreground hover:bg-muted',
              )}
            >
              <span className={cn(
                'flex items-center justify-center w-7 h-7 rounded-lg font-bold shrink-0 text-xs transition-all',
                isActive && 'bg-white/20',
                isDone && 'bg-primary/20 text-primary',
                !isActive && !isDone && 'bg-muted text-muted-foreground',
              )}>
                {isDone ? <CheckCircle className="w-3.5 h-3.5" /> : <StepIcon className="w-3.5 h-3.5" />}
              </span>
              <div className="flex flex-col min-w-0">
                <span className="text-[9px] font-bold uppercase tracking-wider opacity-60 leading-none">Step {index + 1}</span>
                <span className="text-xs font-semibold truncate leading-tight mt-0.5">{step.label}</span>
              </div>
              {/* Active indicator */}
              {isActive && <div className="ml-auto w-1 h-8 rounded-full bg-card" />}
            </button>
          );
        })}
      </div>

      {/* Phone: where you are, and a jump to any section */}
      <div className="w-full space-y-2 md:hidden">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-muted-foreground" aria-live="polite">
            Step {stepIndex + 1} of {steps.length}
          </p>
          <select
            aria-label="Jump to a section"
            value={currentStep}
            onChange={e => goTo(e.target.value)}
            className="h-11 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground"
          >
            {steps.map(step => (
              <option key={step.id} value={step.id}>
                {step.label}
                {isStepCompleted(step.id) ? ' ✓' : ''}
              </option>
            ))}
          </select>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }} />
        </div>
      </div>

      {/* Form Content Area */}
      <div className="col-span-1 md:col-span-9 lg:col-span-9 space-y-6 w-full">
        <Card className="border-0 bg-transparent shadow-none md:rounded-2xl md:border md:border-border md:bg-card">
          <CardHeader className="px-0 py-0 md:border-b md:border-border md:p-6">
            <CardTitle className="text-xl font-extrabold text-foreground flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                {(() => {
                  const SectionIcon = steps.find((s) => s.id === currentStep)?.icon || FileText;
                  return <SectionIcon className="h-4 w-4" />;
                })()}
              </div>
              {steps.find((s) => s.id === currentStep)?.label}
            </CardTitle>
            <CardDescription className="text-muted-foreground text-xs mt-1 ml-10">
              {currentStep === 'header' && 'Provide your name, title, contact details, and social links.'}
              {currentStep === 'summary' && 'Write a compelling professional summary.'}
              {currentStep === 'skills' && 'Add categorized skills to make your resume keyword-rich.'}
              {currentStep === 'experience' && 'Detail your work history and achievements.'}
              {currentStep === 'projects' && 'Add significant side projects or work achievements.'}
              {currentStep === 'education' && 'Add your degree, school, and academic achievements.'}
              {currentStep === 'certifications' && 'List relevant certifications and professional courses.'}
              {currentStep === 'achievements' && 'List key quantified achievements.'}
              {currentStep === 'languages' && 'List languages you speak and your proficiency levels.'}
              {currentStep === 'references' && 'Add professional references or mark them available upon request.'}
              {currentStep === 'custom' && 'Create any additional custom sections.'}
              {currentStep === 'review' && 'Verify details before loading into the live resume editor.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 px-0 py-4 md:p-8">
            {/* Header Step */}
            {currentStep === 'header' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-slide-up">
                  <div>
                    <Label htmlFor="name" className="font-semibold text-foreground text-xs">Full Name *</Label>
                    <Input
                      id="name"
                      placeholder="John Doe"
                      value={header.name}
                      onChange={(e) => setHeader({ ...header, name: e.target.value })}
                      className="rounded-lg border-border bg-muted mt-1 text-foreground"
                    />
                  </div>
                  <div>
                    <Label htmlFor="jobTitle" className="font-semibold text-foreground text-xs">Job Title *</Label>
                    <Input
                      id="jobTitle"
                      placeholder="Full Stack Engineer"
                      value={header.jobTitle}
                      onChange={(e) => setHeader({ ...header, jobTitle: e.target.value })}
                      className="rounded-lg border-border bg-muted mt-1 text-foreground"
                    />
                  </div>
                  <div>
                    <Label htmlFor="email" className="font-semibold text-foreground text-xs">Email Address *</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="john@example.com"
                      value={header.email}
                      onChange={(e) => setHeader({ ...header, email: e.target.value })}
                      className="rounded-lg border-border bg-muted mt-1 text-foreground"
                    />
                  </div>
                  <div className="col-span-1 md:col-span-2">
                    <CountryLocationFields
                      countryCode={header.countryCode}
                      locationFields={header.locationFields}
                      phone={header.phone}
                      targetCountryCode={header.targetCountryCode}
                      location={header.location}
                      onCountryChange={(code) => setHeader({ ...header, countryCode: code })}
                      onTargetCountryChange={(code) => setHeader({ ...header, targetCountryCode: code })}
                      onLocationFieldChange={(fields) => setHeader({ ...header, locationFields: fields })}
                      onPhoneChange={(phone) => setHeader({ ...header, phone })}
                      onLocationStringChange={(location) => setHeader({ ...header, location })}
                    />
                  </div>
                </div>

                {/* Social links */}
                <div className="border-t border-border pt-5 space-y-4 animate-fade-slide-up">
                  <Label className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">Social and Website Profiles</Label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <Label htmlFor="linkedin" className="font-semibold text-foreground text-xs">LinkedIn URL</Label>
                      <Input
                        id="linkedin"
                        placeholder="linkedin.com/in/username"
                        value={header.linkedin}
                        onChange={(e) => setHeader({ ...header, linkedin: e.target.value })}
                        className="rounded-lg border-border bg-muted mt-1 text-foreground"
                      />
                    </div>
                    <div>
                      <Label htmlFor="github" className="font-semibold text-foreground text-xs">GitHub URL</Label>
                      <Input
                        id="github"
                        placeholder="github.com/username"
                        value={header.github}
                        onChange={(e) => setHeader({ ...header, github: e.target.value })}
                        className="rounded-lg border-border bg-muted mt-1 text-foreground"
                      />
                    </div>
                    <div>
                      <Label htmlFor="portfolio" className="font-semibold text-foreground text-xs">Portfolio URL</Label>
                      <Input
                        id="portfolio"
                        placeholder="yourportfolio.com"
                        value={header.portfolio}
                        onChange={(e) => setHeader({ ...header, portfolio: e.target.value })}
                        className="rounded-lg border-border bg-muted mt-1 text-foreground"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Summary Step */}
            {currentStep === 'summary' && (
              <div className="space-y-2 animate-fade-slide-up">
                <Label htmlFor="summary" className="font-semibold text-foreground text-xs">Professional Summary</Label>
                <Textarea
                  id="summary"
                  placeholder="Detail your professional experience, major achievements, and core skills..."
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  rows={7}
                  className="rounded-xl border-border bg-muted p-3 mt-1 leading-relaxed text-sm text-foreground"
                />
              </div>
            )}

            {/* Skills Step */}
            {currentStep === 'skills' && (
              <div className="space-y-4 animate-fade-slide-up">
                {skills.map((skillGroup, idx) => (
                  <div key={idx} className="border border-border rounded-xl p-4 bg-muted space-y-3 shadow-sm">
                    <SkillCategoryFields
                      value={skillGroup}
                      classNames={SCRATCH_FIELD_CLASSES}
                      onChange={(patch) => patchListItem(skills, idx, patch, setSkills)}
                      action={
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setSkills(skills.filter((_, i) => i !== idx))}
                          className="text-muted-foreground hover:text-destructive rounded-lg h-11 w-11 hover:bg-destructive/10 border border-border bg-muted"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      }
                    />
                  </div>
                ))}
                <Button
                  variant="outline"
                  onClick={() => setSkills([...skills, { category: '', skills: [] }])}
                  className="w-full gap-2 border-2 border-dashed border-border rounded-xl py-5 bg-card text-foreground font-semibold hover:border-primary hover:bg-primary/5 hover:text-primary transition-all duration-200"
                >
                  <Plus className="w-4 h-4" />
                  Add Skill Category
                </Button>
              </div>
            )}

            {/* Experience Step */}
            {currentStep === 'experience' && (
              <div className="space-y-5 animate-fade-slide-up">
                {experiences.map((exp, idx) => (
                  <div key={exp.id} className="border border-border rounded-xl p-5 bg-muted space-y-4 shadow-sm">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-foreground text-sm">Experience #{idx + 1}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setExperiences(experiences.filter((e) => e.id !== exp.id))}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 rounded-lg px-2.5 h-11 border border-border bg-muted"
                      >
                        <Trash2 className="w-4 h-4 mr-1.5 inline" /> Delete Position
                      </Button>
                    </div>
                    <ExperienceFields
                      value={exp}
                      classNames={SCRATCH_FIELD_CLASSES}
                      onChange={(patch) => patchListItem(experiences, idx, patch, setExperiences)}
                    />
                  </div>
                ))}
                <Button
                  variant="outline"
                  onClick={handleAddExperience}
                  className="w-full gap-2 border-2 border-dashed border-border rounded-xl py-5 bg-card text-foreground font-semibold hover:border-primary hover:bg-primary/5 hover:text-primary transition-all duration-200"
                >
                  <Plus className="w-4 h-4" />
                  Add Professional Experience
                </Button>
              </div>
            )}

            {/* Projects Step */}
            {currentStep === 'projects' && (
              <div className="space-y-5 animate-fade-slide-up">
                {projects.map((proj, idx) => (
                  <div key={proj.id} className="border border-border rounded-xl p-5 bg-muted space-y-4 shadow-sm">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-foreground text-sm">Project #{idx + 1}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setProjects(projects.filter((p) => p.id !== proj.id))}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 rounded-lg px-2.5 h-11"
                      >
                        <Trash2 className="w-4 h-4 mr-1.5 inline" /> Delete Project
                      </Button>
                    </div>
                    <ProjectFields
                      value={proj}
                      classNames={SCRATCH_FIELD_CLASSES}
                      onChange={(patch) => patchListItem(projects, idx, patch, setProjects)}
                    />
                  </div>
                ))}
                <Button
                  variant="outline"
                  onClick={handleAddProject}
                  className="w-full gap-2 border-dashed border-border rounded-xl py-5 bg-muted hover:bg-muted"
                >
                  <Plus className="w-4 h-4" />
                  Add Project Detail
                </Button>
              </div>
            )}

            {/* Education Step */}
            {currentStep === 'education' && (
              <div className="space-y-5 animate-fade-slide-up">
                {educations.map((edu, idx) => (
                  <div key={edu.id} className="border border-border rounded-xl p-5 bg-muted space-y-4 shadow-sm">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-foreground text-sm">Education #{idx + 1}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEducations(educations.filter((e) => e.id !== edu.id))}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 rounded-lg px-2.5 h-11"
                      >
                        <Trash2 className="w-4 h-4 mr-1.5 inline" /> Delete Record
                      </Button>
                    </div>
                    <EducationFields
                      value={edu}
                      classNames={SCRATCH_FIELD_CLASSES}
                      onChange={(patch) => patchListItem(educations, idx, patch, setEducations)}
                    />
                  </div>
                ))}
                <Button
                  variant="outline"
                  onClick={handleAddEducation}
                  className="w-full gap-2 border-dashed border-border rounded-xl py-5 bg-muted hover:bg-muted"
                >
                  <Plus className="w-4 h-4" />
                  Add Education Background
                </Button>
              </div>
            )}

            {/* Certifications Step */}
            {currentStep === 'certifications' && (
              <div className="space-y-5 animate-fade-slide-up">
                {certifications.map((cert, idx) => (
                  <div key={cert.id} className="border border-border rounded-xl p-5 bg-muted space-y-4 shadow-sm">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-foreground text-sm">Certification #{idx + 1}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setCertifications(certifications.filter((c) => c.id !== cert.id))}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 rounded-lg px-2.5 h-11"
                      >
                        <Trash2 className="w-4 h-4 mr-1.5 inline" /> Delete Certification
                      </Button>
                    </div>
                    <CertificationFields
                      value={cert}
                      classNames={SCRATCH_FIELD_CLASSES}
                      onChange={(patch) => patchListItem(certifications, idx, patch, setCertifications)}
                    />
                  </div>
                ))}
                <Button
                  variant="outline"
                  onClick={handleAddCertification}
                  className="w-full gap-2 border-dashed border-border rounded-xl py-5 bg-muted hover:bg-muted"
                >
                  <Plus className="w-4 h-4" />
                  Add Certification
                </Button>
              </div>
            )}

            {/* Achievements Step */}
            {currentStep === 'achievements' && (
              <div className="space-y-4 animate-fade-slide-up">
                <Label className="font-semibold text-foreground text-xs">Achievements (add major milestones and quantified successes)</Label>
                <div className="flex gap-2 mt-1">
                  <Input
                    value={achievementInput}
                    onChange={(e) => setAchievementInput(e.target.value)}
                    placeholder="e.g., Increased system performance by 40% using memory caching."
                    className="rounded-lg border-border bg-muted"
                  />
                  <Button
                    type="button"
                    onClick={() => {
                      if (achievementInput.trim()) {
                        setAchievements([...achievements, achievementInput.trim()]);
                        setAchievementInput('');
                      }
                    }}
                    className="bg-primary hover:bg-primary text-white shrink-0 rounded-full"
                  >
                    Add
                  </Button>
                </div>
                <ul className="space-y-2 mt-4">
                  {achievements.map((ach, idx) => (
                    <li key={idx} className="flex justify-between items-center bg-muted border border-border p-2.5 rounded-lg text-sm text-foreground shadow-sm">
                      <span>{ach}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setAchievements(achievements.filter((_, i) => i !== idx))}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 rounded-lg px-2 h-11"
                      >
                        Delete
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Languages Step */}
            {currentStep === 'languages' && (
              <div className="space-y-4 animate-fade-slide-up">
                {languages.map((lang, idx) => (
                  <div key={idx} className="border border-border rounded-xl p-4 bg-muted space-y-4 shadow-sm">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-foreground text-sm">Language #{idx + 1}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setLanguages(languages.filter((_, i) => i !== idx))}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 rounded-lg h-11"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                    <LanguageFields
                      value={lang}
                      classNames={SCRATCH_FIELD_CLASSES}
                      onChange={(patch) => patchListItem(languages, idx, patch, setLanguages)}
                    />
                  </div>
                ))}
                <Button
                  variant="outline"
                  onClick={handleAddLanguage}
                  className="w-full gap-2 border-dashed border-border rounded-xl py-5 bg-muted hover:bg-muted"
                >
                  <Plus className="w-4 h-4" />
                  Add Language
                </Button>
              </div>
            )}

            {/* References Step */}
            {currentStep === 'references' && (
              <div className="space-y-4 animate-fade-slide-up">
                {references.map((ref, idx) => (
                  <div key={ref.id} className="border border-border rounded-xl p-4 bg-muted space-y-4 shadow-sm">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-foreground text-sm">Reference #{idx + 1}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setReferences(references.filter((r) => r.id !== ref.id))}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 rounded-lg h-11"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                    <ReferenceFields
                      value={ref}
                      classNames={SCRATCH_FIELD_CLASSES}
                      onChange={(patch) => patchListItem(references, idx, patch, setReferences)}
                    />
                  </div>
                ))}
                <Button
                  variant="outline"
                  onClick={handleAddReference}
                  className="w-full gap-2 border-dashed border-border rounded-xl py-5 bg-muted hover:bg-muted"
                >
                  <Plus className="w-4 h-4" />
                  Add Reference
                </Button>
              </div>
            )}

            {/* Custom Sections Step */}
            {currentStep === 'custom' && (
              <div className="space-y-6 animate-fade-slide-up">
                {customSections.map((sect, sectIdx) => (
                  <div key={sect.id} className="border border-border rounded-xl p-5 space-y-4 bg-muted shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                      <div className="w-full sm:w-2/3">
                        <Label className="font-semibold text-foreground text-xs uppercase tracking-wider">Section Title *</Label>
                        <Input
                          placeholder="e.g. Volunteer Work, Publications"
                          value={sect.title}
                          className="font-bold text-foreground rounded-lg mt-1 border-border bg-muted"
                          onChange={(e) => {
                            const list = [...customSections];
                            list[sectIdx].title = e.target.value;
                            setCustomSections(list);
                          }}
                        />
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setCustomSections(customSections.filter((s) => s.id !== sect.id))}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 rounded-lg h-9 mt-4 sm:mt-6 px-3 border border-border bg-muted"
                      >
                        <Trash2 className="w-4 h-4 mr-1.5 inline" /> Delete Section
                      </Button>
                    </div>

                    <div className="space-y-4 pt-2">
                      <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Items in Section</Label>
                      {sect.items.map((item: any, itemIdx: number) => (
                        <div key={item.id} className="border border-border bg-muted rounded-xl p-4 space-y-3 shadow-sm">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-muted-foreground">Item #{itemIdx + 1}</span>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                const list = [...customSections];
                                list[sectIdx].items = list[sectIdx].items.filter((i: any) => i.id !== item.id);
                                setCustomSections(list);
                              }}
                              className="text-destructive hover:text-destructive h-11 w-11 rounded-lg hover:bg-destructive/10 border border-border bg-muted"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <Label className="font-semibold text-foreground text-xs">Item Title *</Label>
                              <Input
                                placeholder="e.g. Volunteer Coordinator"
                                value={item.title}
                                onChange={(e) => {
                                  const list = [...customSections];
                                  list[sectIdx].items[itemIdx].title = e.target.value;
                                  setCustomSections(list);
                                }}
                                className="rounded-lg border-border bg-muted mt-1 text-foreground"
                              />
                            </div>
                            <div>
                              <Label className="font-semibold text-foreground text-xs">Subtitle / Organization</Label>
                              <Input
                                placeholder="e.g. Red Cross"
                                value={item.subtitle}
                                onChange={(e) => {
                                  const list = [...customSections];
                                  list[sectIdx].items[itemIdx].subtitle = e.target.value;
                                  setCustomSections(list);
                                }}
                                className="rounded-lg border-border bg-muted mt-1 text-foreground"
                              />
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <Label className="font-semibold text-foreground text-xs">Description</Label>
                            <Textarea
                              placeholder="Describe your role or achievements..."
                              value={item.description}
                              onChange={(e) => {
                                const list = [...customSections];
                                list[sectIdx].items[itemIdx].description = e.target.value;
                                setCustomSections(list);
                              }}
                              rows={2.5}
                              className="rounded-lg border-border bg-muted text-xs leading-relaxed text-foreground"
                            />
                          </div>
                        </div>
                      ))}

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleAddCustomItem(sectIdx)}
                        className="gap-1.5 rounded-lg border-border bg-muted hover:bg-muted text-foreground mt-2"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Item
                      </Button>
                    </div>
                  </div>
                ))}
                <Button
                  variant="outline"
                  onClick={handleAddCustomSection}
                  className="w-full gap-2 border-dashed border-border rounded-xl py-5 bg-muted hover:bg-muted text-foreground"
                >
                  <Plus className="w-4 h-4" />
                  Add Custom Section
                </Button>
              </div>
            )}

            {/* Review Step — Premium Dashboard */}
            {currentStep === 'review' && (
              <div className="space-y-6 animate-fade-slide-up">
                {/* Success banner */}
                <div className="bg-primary/10 border border-primary/20 rounded-xl p-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                    <CheckCircle className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-primary">Ready to edit</p>
                    <p className="text-xs text-primary mt-0.5">
                      Check your details below, then continue. You can change anything in the editor.
                    </p>
                  </div>
                </div>

                {/* Summary cards grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[
                    { label: 'Name', value: header.name || 'Not set', icon: User },
                    { label: 'Summary', value: summary ? `${summary.slice(0, 40)}...` : 'Not set', icon: AlignLeft },
                    { label: 'Skills', value: `${skills.reduce((a, s) => a + s.skills.length, 0)} skills`, icon: Code },
                    { label: 'Experience', value: `${experiences.length} positions`, icon: Briefcase },
                    { label: 'Projects', value: `${projects.length} projects`, icon: Folder },
                    { label: 'Education', value: `${educations.length} records`, icon: GraduationCap },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-border bg-card p-4 shadow-sm">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                        <item.icon className="h-3.5 w-3.5" />
                        {item.label}
                      </div>
                      <p className="text-sm font-bold text-foreground truncate">{item.value}</p>
                    </div>
                  ))}
                </div>

                {/* Additional sections badges */}
                <div className="flex flex-wrap gap-2">
                  {certifications.length > 0 && <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground">{certifications.length} Certifications</span>}
                  {achievements.length > 0 && <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground">{achievements.length} Achievements</span>}
                  {languages.length > 0 && <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground">{languages.length} Languages</span>}
                  {references.length > 0 && <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground">{references.length} References</span>}
                  {customSections.length > 0 && <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground">{customSections.length} Custom</span>}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Navigation Buttons — Premium */}
        <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-between gap-3 border-t border-border bg-background px-4 py-3 md:static md:mx-0 md:border-0 md:bg-transparent md:px-0">
          <Button
            variant="outline"
            onClick={handlePrevStep}
            disabled={currentStep === 'header'}
            className="gap-2 rounded-xl border-border bg-card px-6 py-5 font-bold text-foreground shadow-sm hover:bg-card hover:shadow-md disabled:opacity-40 transition-all duration-200"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </Button>

          {currentStep !== 'review' ? (
            <Button
              onClick={handleNextStep}
              className="bg-primary text-white font-bold gap-2 px-8 py-5 rounded-full shadow-lg hover:shadow-xl transition-all duration-200"
            >
              Continue
              <ChevronRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button
              onClick={handleFinish}
              className="bg-primary text-white font-bold gap-2 px-8 py-5 rounded-full shadow-lg hover:shadow-xl transition-all duration-200"
            >
              <CheckCircle className="w-4 h-4" />
              Continue to Live Editor
              <ChevronRight className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
