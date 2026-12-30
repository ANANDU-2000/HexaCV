import { useState, type ReactNode } from 'react';
import { ParsedResume, Experience, Project, Education, Certification, SkillCategory } from '@shared/types';
import { Check } from 'lucide-react';
import { nanoid } from 'nanoid';
import { toast } from 'sonner';
import { selectClass } from '@/components/jobs/parts';
import { cn } from '@/lib/utils';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Textarea } from '@/shared/ui/textarea';
import CountryLocationFields from './CountryLocationFields';
import {
  CertificationFields,
  EducationFields,
  ExperienceFields,
  LanguageFields,
  ProjectFields,
  ReferenceFields,
  SkillCategoryFields,
} from './resume-sections/fields';

const STEPS = [
  { id: 'header', label: 'Contact details', hint: 'What an employer needs to reach you. Name and email are required.' },
  { id: 'summary', label: 'Summary', hint: 'Two or three sentences on who you are and what you are good at.' },
  { id: 'skills', label: 'Skills', hint: 'Group them by kind, such as languages, frameworks and tools.' },
  { id: 'experience', label: 'Experience', hint: 'Newest job first. Say what you did and what changed.' },
  { id: 'projects', label: 'Projects', hint: 'College, personal or work projects that show what you can build.' },
  { id: 'education', label: 'Education', hint: 'Your highest qualification first.' },
  { id: 'certifications', label: 'Certifications', hint: 'Only the ones that matter for the job you want.' },
  { id: 'achievements', label: 'Achievements', hint: 'Awards, results or milestones, one at a time.' },
  { id: 'languages', label: 'Languages', hint: 'The languages you speak, and how well.' },
  { id: 'references', label: 'References', hint: 'People who agreed to speak for you.' },
  { id: 'custom', label: 'Other sections', hint: 'Volunteering, publications or anything else.' },
  { id: 'review', label: 'Check and finish', hint: 'You can change anything in the editor afterwards.' },
] as const;
type StepId = (typeof STEPS)[number]['id'];

interface ResumeScratchBuilderProps {
  onComplete: (data: any) => void;
  prefilledRole?: string;
  prefilledCountryCode?: string;
}

export default function ResumeScratchBuilder({ onComplete, prefilledRole, prefilledCountryCode }: ResumeScratchBuilderProps) {
  const [currentStep, setCurrentStep] = useState<StepId>('header');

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
  const [skills, setSkills] = useState<SkillCategory[]>([]);
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [educations, setEducations] = useState<Education[]>([]);
  const [certifications, setCertifications] = useState<Certification[]>([]);
  const [achievements, setAchievements] = useState<string[]>([]);
  const [achievementInput, setAchievementInput] = useState('');
  
  const [languages, setLanguages] = useState<any[]>([]);
  const [references, setReferences] = useState<any[]>([]);
  const [customSections, setCustomSections] = useState<any[]>([]);

  const stepIndex = STEPS.findIndex((s) => s.id === currentStep);
  // A new section starts from its top, not wherever the last one was scrolled to.
  const goTo = (id: StepId) => {
    setCurrentStep(id);
    window.scrollTo({ top: 0 });
  };
  const handleNextStep = () => {
    if (stepIndex < STEPS.length - 1) goTo(STEPS[stepIndex + 1].id);
  };
  const handlePrevStep = () => {
    if (stepIndex > 0) goTo(STEPS[stepIndex - 1].id);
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
    setCustomSections([...customSections, { id: nanoid(), title: '', items: [{ id: nanoid(), title: '', subtitle: '', description: '' }] }]);
  };

  const handleAddCustomItem = (sectIdx: number) => {
    const { items } = customSections[sectIdx];
    patchListItem(customSections, sectIdx, { items: [...items, { id: nanoid(), title: '', subtitle: '', description: '' }] }, setCustomSections);
  };

  const handleFinish = () => {
    if (!header.name || !header.email) {
      toast.error('Add your name and email first.');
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

  const step = STEPS[stepIndex];
  const filled = [
    ['Name', header.name],
    ['Email', header.email],
    ['Summary', summary.trim() ? 'Written' : ''],
    ['Skills', count(skills.reduce((total, group) => total + group.skills.length, 0), 'skill')],
    ['Experience', count(experiences.length, 'job')],
    ['Projects', count(projects.length, 'project')],
    ['Education', count(educations.length, 'qualification')],
    ['Certifications', count(certifications.length, 'certification')],
    ['Achievements', count(achievements.length, 'achievement')],
    ['Languages', count(languages.length, 'language')],
    ['References', count(references.length, 'reference')],
    ['Other sections', count(customSections.length, 'section')],
  ];

  return (
    <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[240px_minmax(0,1fr)]">
      <nav aria-label="Sections" className="hidden lg:block">
        <ol className="sticky top-6 list-none border-y border-border">
          {STEPS.map(item => (
            <li key={item.id} className="border-b border-border last:border-b-0">
              <button
                type="button"
                aria-current={currentStep === item.id ? 'step' : undefined}
                onClick={() => goTo(item.id)}
                className={cn(
                  'flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm hover:text-primary',
                  currentStep === item.id ? 'font-semibold text-primary' : 'text-foreground'
                )}
              >
                {item.label}
                {isStepCompleted(item.id) && <Check className="size-4 text-success" aria-label="Filled in" />}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="flex items-center justify-between gap-3 lg:hidden">
        <p className="text-sm text-muted-foreground" aria-live="polite">Section {stepIndex + 1} of {STEPS.length}</p>
        <select aria-label="Jump to a section" value={currentStep} onChange={e => goTo(e.target.value as StepId)} className={selectClass}>
          {STEPS.map(item => (
            <option key={item.id} value={item.id}>{item.label}{isStepCompleted(item.id) ? ' (filled in)' : ''}</option>
          ))}
        </select>
      </div>

      <div className="min-w-0">
        <h2 className="text-xl font-semibold tracking-tight">{step.label}</h2>
        <p className="mt-1 text-muted-foreground">{step.hint}</p>

        <div className="mt-6">
          {currentStep === 'header' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="name">Full name</Label>
                  <Input id="name" autoComplete="name" required value={header.name} onChange={e => setHeader({ ...header, name: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="jobTitle">Job title</Label>
                  <Input id="jobTitle" placeholder="Frontend developer" value={header.jobTitle} onChange={e => setHeader({ ...header, jobTitle: e.target.value })} />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" autoComplete="email" required value={header.email} onChange={e => setHeader({ ...header, email: e.target.value })} />
                </div>
              </div>
              <CountryLocationFields
                countryCode={header.countryCode}
                locationFields={header.locationFields}
                phone={header.phone}
                targetCountryCode={header.targetCountryCode}
                location={header.location}
                onCountryChange={code => setHeader(h => ({ ...h, countryCode: code }))}
                onTargetCountryChange={code => setHeader(h => ({ ...h, targetCountryCode: code }))}
                onLocationFieldChange={fields => setHeader(h => ({ ...h, locationFields: fields }))}
                onPhoneChange={phone => setHeader(h => ({ ...h, phone }))}
                onLocationStringChange={location => setHeader(h => ({ ...h, location }))}
              />
              <div className="grid gap-4 sm:grid-cols-3">
                {([['linkedin', 'LinkedIn', 'linkedin.com/in/you'], ['github', 'GitHub', 'github.com/you'], ['portfolio', 'Your website', 'you.dev']] as const).map(([key, label, example]) => (
                  <div key={key} className="space-y-1.5">
                    <Label htmlFor={key}>{label}</Label>
                    <Input id={key} placeholder={example} value={header[key]} onChange={e => setHeader({ ...header, [key]: e.target.value })} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {currentStep === 'summary' && (
            <div className="space-y-1.5">
              <Label htmlFor="summary">Summary</Label>
              <Textarea id="summary" rows={7} value={summary} onChange={e => setSummary(e.target.value)} />
            </div>
          )}

          {currentStep === 'skills' && (
            <div>
              {skills.map((group, idx) => (
                <Entry key={idx} title={group.category || `Skill group ${idx + 1}`} onRemove={() => setSkills(skills.filter((_, i) => i !== idx))}>
                  <SkillCategoryFields value={group} onChange={patch => patchListItem(skills, idx, patch, setSkills)} />
                </Entry>
              ))}
              <Button variant="outline" onClick={() => setSkills([...skills, { category: '', skills: [] }])}>Add a skill group</Button>
            </div>
          )}

          {currentStep === 'experience' && (
            <div>
              {experiences.map((item, idx) => (
                <Entry key={item.id} title={`Job ${idx + 1}`} onRemove={() => setExperiences(experiences.filter((_, i) => i !== idx))}>
                  <ExperienceFields value={item} onChange={patch => patchListItem(experiences, idx, patch, setExperiences)} />
                </Entry>
              ))}
              <Button variant="outline" onClick={handleAddExperience}>Add a job</Button>
            </div>
          )}
          {currentStep === 'projects' && (
            <div>
              {projects.map((item, idx) => (
                <Entry key={item.id} title={`Project ${idx + 1}`} onRemove={() => setProjects(projects.filter((_, i) => i !== idx))}>
                  <ProjectFields value={item} onChange={patch => patchListItem(projects, idx, patch, setProjects)} />
                </Entry>
              ))}
              <Button variant="outline" onClick={handleAddProject}>Add a project</Button>
            </div>
          )}
          {currentStep === 'education' && (
            <div>
              {educations.map((item, idx) => (
                <Entry key={item.id} title={`Qualification ${idx + 1}`} onRemove={() => setEducations(educations.filter((_, i) => i !== idx))}>
                  <EducationFields value={item} onChange={patch => patchListItem(educations, idx, patch, setEducations)} />
                </Entry>
              ))}
              <Button variant="outline" onClick={handleAddEducation}>Add a qualification</Button>
            </div>
          )}
          {currentStep === 'certifications' && (
            <div>
              {certifications.map((item, idx) => (
                <Entry key={item.id} title={`Certification ${idx + 1}`} onRemove={() => setCertifications(certifications.filter((_, i) => i !== idx))}>
                  <CertificationFields value={item} onChange={patch => patchListItem(certifications, idx, patch, setCertifications)} />
                </Entry>
              ))}
              <Button variant="outline" onClick={handleAddCertification}>Add a certification</Button>
            </div>
          )}

          {currentStep === 'achievements' && (
            <div>
              <form
                className="flex flex-col gap-2 sm:flex-row sm:items-end"
                onSubmit={e => {
                  e.preventDefault();
                  if (!achievementInput.trim()) return;
                  setAchievements([...achievements, achievementInput.trim()]);
                  setAchievementInput('');
                }}
              >
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="achievement">Achievement</Label>
                  <Input id="achievement" placeholder="First place in a college hackathon" value={achievementInput} onChange={e => setAchievementInput(e.target.value)} />
                </div>
                <Button type="submit" variant="outline">Add</Button>
              </form>
              {achievements.length > 0 && (
                <ul className="mt-6 list-none divide-y divide-border border-y border-border">
                  {achievements.map((text, idx) => (
                    <li key={idx} className="flex items-center justify-between gap-3 py-1.5">
                      <span className="min-w-0 break-words">{text}</span>
                      <Button variant="ghost" aria-label={`Remove ${text}`} onClick={() => setAchievements(achievements.filter((_, i) => i !== idx))}>Remove</Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {currentStep === 'languages' && (
            <div>
              {languages.map((item, idx) => (
                <Entry key={idx} title={`Language ${idx + 1}`} onRemove={() => setLanguages(languages.filter((_, i) => i !== idx))}>
                  <LanguageFields value={item} onChange={patch => patchListItem(languages, idx, patch, setLanguages)} />
                </Entry>
              ))}
              <Button variant="outline" onClick={handleAddLanguage}>Add a language</Button>
            </div>
          )}
          {currentStep === 'references' && (
            <div>
              {references.map((item, idx) => (
                <Entry key={item.id} title={`Reference ${idx + 1}`} onRemove={() => setReferences(references.filter((_, i) => i !== idx))}>
                  <ReferenceFields value={item} onChange={patch => patchListItem(references, idx, patch, setReferences)} />
                </Entry>
              ))}
              <Button variant="outline" onClick={handleAddReference}>Add a reference</Button>
            </div>
          )}

          {currentStep === 'custom' && (
            <div>
              {customSections.map((section, sectionIdx) => {
                const change = (patch: object) => patchListItem(customSections, sectionIdx, patch, setCustomSections);
                const changeItem = (id: string, patch: object) =>
                  change({ items: section.items.map((item: any) => (item.id === id ? { ...item, ...patch } : item)) });
                return (
                  <Entry key={section.id} title={section.title || `Section ${sectionIdx + 1}`} onRemove={() => setCustomSections(customSections.filter(s => s.id !== section.id))}>
                    <div className="space-y-1.5">
                      <Label htmlFor={`title-${section.id}`}>Section name</Label>
                      <Input id={`title-${section.id}`} value={section.title} onChange={e => change({ title: e.target.value })} />
                    </div>
                    {section.items.map((item: any, itemIdx: number) => (
                      <fieldset key={item.id} className="space-y-4 rounded-lg bg-muted p-4">
                        <legend className="sr-only">Entry {itemIdx + 1}</legend>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label htmlFor={`t-${item.id}`}>Title</Label>
                            <Input id={`t-${item.id}`} value={item.title} onChange={e => changeItem(item.id, { title: e.target.value })} />
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor={`s-${item.id}`}>Organisation</Label>
                            <Input id={`s-${item.id}`} value={item.subtitle} onChange={e => changeItem(item.id, { subtitle: e.target.value })} />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor={`d-${item.id}`}>Description</Label>
                          <Textarea id={`d-${item.id}`} rows={3} value={item.description} onChange={e => changeItem(item.id, { description: e.target.value })} />
                        </div>
                        <Button variant="ghost" onClick={() => change({ items: section.items.filter((i: any) => i.id !== item.id) })}>Remove this entry</Button>
                      </fieldset>
                    ))}
                    <Button variant="outline" onClick={() => handleAddCustomItem(sectionIdx)}>Add an entry</Button>
                  </Entry>
                );
              })}
              <Button variant="outline" onClick={handleAddCustomSection}>Add a section</Button>
            </div>
          )}

          {currentStep === 'review' && (
            <dl className="divide-y divide-border border-y border-border">
              {filled.map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className={cn('min-w-0 break-words text-right', value ? 'font-medium' : 'text-muted-foreground')}>{value || 'Not added'}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <div className="mt-8 flex gap-3 border-t border-border pt-6">
          {stepIndex > 0 && <Button size="lg" variant="outline" onClick={handlePrevStep}>Back</Button>}
          {currentStep === 'review' ? (
            <Button size="lg" className="flex-1 sm:flex-none" onClick={handleFinish}>Open in the editor</Button>
          ) : (
            <Button size="lg" className="flex-1 sm:flex-none" onClick={handleNextStep}>Continue</Button>
          )}
        </div>
      </div>
    </div>
  );
}

const count = (n: number, noun: string) => (n ? `${n} ${noun}${n === 1 ? '' : 's'}` : '');

/** One job, project or course: its fields under a name, with a way to take it out. */
function Entry({ title, onRemove, children }: { title: string; onRemove: () => void; children: ReactNode }) {
  return (
    <section className="mb-6 space-y-4 border-b border-border pb-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        <Button variant="ghost" aria-label={`Remove ${title}`} onClick={onRemove}>Remove</Button>
      </div>
      {children}
    </section>
  );
}
