/**
 * Shared per-entry field bodies for resume sections.
 *
 * Both the guided wizard (ResumeScratchBuilder) and the tabbed editor
 * (ResumeEditor's resume-editor/*Tab.tsx) render these instead of each
 * re-implementing the same inputs. Wizard/editor chrome (entry cards, step
 * navigation, AI actions) stays at the call site.
 */
import { useState, type ChangeEvent, type ReactNode } from "react";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Textarea } from "@/shared/ui/textarea";
import { cn } from "@/lib/utils";
import { markBulletEdits } from "@/lib/userEditedMerge";
import {
  hasInvertedDateRange,
  resolveCurrentToggle,
} from "@/lib/resumeDates";
import type {
  Certification,
  Education,
  Experience,
  Language,
  Project,
  Reference,
  SkillCategory,
} from "@shared/types";

const CHECKBOX = "size-5 shrink-0 accent-primary";

/** The label wraps its control, so a click on it or a screen reader finds the right one. */
function Field({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="block text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

/**
 * Text for a list, such as skills split by commas. What was typed stays as typed
 * (a trailing comma or a new line included) until the list changes elsewhere.
 */
function useListText(items: string[], separator: string, onItems: (items: string[]) => void) {
  const split = (text: string) => text.split(separator.trim() || separator).map(part => part.trim()).filter(Boolean);
  const [text, setText] = useState(items.join(separator));
  const inStep = split(text).join("\n") === items.join("\n");
  return {
    value: inStep ? text : items.join(separator),
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setText(event.target.value);
      onItems(split(event.target.value));
    },
  };
}

export function ExperienceFields({
  value: exp,
  onChange,
  trackBulletEdits = false,
}: {
  value: Experience;
  onChange: (patch: Partial<Experience>) => void;
  /** Editor tracks per-bullet manual-edit flags; the wizard does not. */
  trackBulletEdits?: boolean;
}) {
  const bullets = useListText(exp.description, "\n", description =>
    onChange({
      description,
      ...(trackBulletEdits
        ? { descriptionEdited: markBulletEdits(exp.description || [], description, exp.descriptionEdited) }
        : {}),
    })
  );
  const currentId = exp.id ? `current-${exp.id}` : undefined;

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Company name">
          <Input
            placeholder="Company"
            value={exp.company}
            onChange={e => onChange({ company: e.target.value })}
          />
        </Field>
        <Field label="Job title">
          <Input
            placeholder="e.g. Software Engineer"
            value={exp.role}
            onChange={e => onChange({ role: e.target.value })}
          />
        </Field>
        <Field label="Start date">
          <Input
            placeholder="Jan 2022"
            value={exp.startDate}
            onChange={e => onChange({ startDate: e.target.value })}
          />
        </Field>
        <Field label="End date">
          <Input
            placeholder="Present"
            value={exp.endDate}
            disabled={exp.current}
            onChange={e => onChange({ endDate: e.target.value })}
          />
        </Field>
      </div>

      {hasInvertedDateRange(exp.startDate, exp.endDate) && (
        <p className="text-sm font-medium text-warning">
          The end date is before the start date.
        </p>
      )}

      <div className="flex items-center space-x-2">
        <input
          type="checkbox"
          id={currentId}
          checked={exp.current}
          onChange={e =>
            onChange(resolveCurrentToggle(e.target.checked, exp.endDate))
          }
          className={CHECKBOX}
        />
        <label
          htmlFor={currentId}
          className="flex min-h-11 cursor-pointer items-center text-sm"
        >
          I work here now
        </label>
      </div>

      <Field label="What you did, one point per line">
        <Textarea
          placeholder={"Built the billing dashboard in React\nCut page load from 4s to 1.5s"}
          rows={5}
          {...bullets}
        />
      </Field>
    </>
  );
}

export function ProjectFields({
  value: proj,
  onChange,
  isValidUrl,
}: {
  value: Project;
  onChange: (patch: Partial<Project>) => void;
  isValidUrl?: (url: string) => boolean;
}) {
  const technologies = useListText(proj.technologies || [], ", ", technologies => onChange({ technologies }));
  const linkInvalid = isValidUrl ? !isValidUrl(proj.link || "") : false;

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Project name">
          <Input
            placeholder="My Project"
            value={proj.name}
            onChange={e => onChange({ name: e.target.value })}
          />
        </Field>
        <Field label="Date">
          <Input
            placeholder="e.g. March 2025"
            value={proj.date}
            onChange={e => onChange({ date: e.target.value })}
          />
        </Field>
        <Field label="Technologies, separated by commas">
          <Input
            placeholder="React, Tailwind, Node.js"
            {...technologies}
          />
        </Field>
        <Field label="Link">
          <Input
            placeholder="https://github.com/..."
            value={proj.link}
            className={cn(
              linkInvalid && "border-destructive focus-visible:ring-destructive"
            )}
            onChange={e => onChange({ link: e.target.value })}
          />
          {linkInvalid && (
            <span className="block text-sm text-destructive">
              Please enter a valid URL.
            </span>
          )}
        </Field>
      </div>

      <Field label="Description">
        <Textarea
          placeholder="Detail what you built, technical challenges, and outcomes..."
          value={proj.description}
          onChange={e => onChange({ description: e.target.value })}
          rows={2}
        />
      </Field>
    </>
  );
}

export function EducationFields({
  value: edu,
  onChange,
}: {
  value: Education;
  onChange: (patch: Partial<Education>) => void;
}) {

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Field label="Institution">
        <Input
          placeholder="State University"
          value={edu.institution}
          onChange={e => onChange({ institution: e.target.value })}
        />
      </Field>
      <Field label="Degree">
        <Input
          placeholder="Bachelor of Science"
          value={edu.degree}
          onChange={e => onChange({ degree: e.target.value })}
        />
      </Field>
      <Field label="Field of study">
        <Input
          placeholder="Computer Science"
          value={edu.field}
          onChange={e => onChange({ field: e.target.value })}
        />
      </Field>
      <Field label="Graduation date">
        <Input
          placeholder="e.g. May 2023"
          value={edu.graduationDate}
          onChange={e => onChange({ graduationDate: e.target.value })}
        />
      </Field>
      <Field label="GPA">
        <Input
          placeholder="e.g. 3.8/4.0"
          value={edu.gpa}
          onChange={e => onChange({ gpa: e.target.value })}
        />
      </Field>
    </div>
  );
}

export function CertificationFields({
  value: cert,
  onChange,
  isValidUrl,
}: {
  value: Certification;
  onChange: (patch: Partial<Certification>) => void;
  isValidUrl?: (url: string) => boolean;
}) {
  const linkInvalid = isValidUrl ? !isValidUrl(cert.link || "") : false;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Field label="Certification name">
        <Input
          placeholder="AWS Solutions Architect"
          value={cert.name}
          onChange={e => onChange({ name: e.target.value })}
        />
      </Field>
      <Field label="Issuer">
        <Input
          placeholder="Amazon Web Services"
          value={cert.issuer}
          onChange={e => onChange({ issuer: e.target.value })}
        />
      </Field>
      <Field label="Issue date">
        <Input
          placeholder="e.g. Aug 2024"
          value={cert.date}
          onChange={e => onChange({ date: e.target.value })}
        />
      </Field>
      <Field label="Credential link">
        <Input
          placeholder="https://..."
          value={cert.link}
          className={cn(
            linkInvalid && "border-destructive focus-visible:ring-destructive"
          )}
          onChange={e => onChange({ link: e.target.value })}
        />
        {linkInvalid && (
          <span className="block text-sm text-destructive">
            Please enter a valid URL.
          </span>
        )}
      </Field>
    </div>
  );
}

export function LanguageFields({
  value: lang,
  onChange,
}: {
  value: Language;
  onChange: (patch: Partial<Language>) => void;
}) {

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Field label="Language">
        <Input
          placeholder="e.g. French"
          value={lang.language}
          onChange={e => onChange({ language: e.target.value })}
        />
      </Field>
      <Field label="Proficiency">
        <Input
          placeholder="e.g. Professional Working, Native"
          value={lang.proficiency}
          onChange={e => onChange({ proficiency: e.target.value })}
        />
      </Field>
    </div>
  );
}

export function ReferenceFields({
  value: ref,
  onChange,
  isValidEmail,
  isValidPhone,
}: {
  value: Reference;
  onChange: (patch: Partial<Reference>) => void;
  isValidEmail?: (email: string) => boolean;
  isValidPhone?: (phone: string) => boolean;
}) {
  const availableId = ref.id ? `ref-available-${ref.id}` : undefined;
  const emailInvalid = isValidEmail ? !isValidEmail(ref.email || "") : false;
  const phoneInvalid = isValidPhone ? !isValidPhone(ref.phone || "") : false;

  return (
    <>
      <div className="flex items-center space-x-2 pb-1">
        <input
          type="checkbox"
          id={availableId}
          checked={ref.availableOnRequest}
          onChange={e => onChange({ availableOnRequest: e.target.checked })}
          className={CHECKBOX}
        />
        <Label
          htmlFor={availableId}
          className="flex min-h-11 cursor-pointer items-center text-sm font-normal"
        >
          Leave off the CV (give it on request)
        </Label>
      </div>

      {!ref.availableOnRequest && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Name">
            <Input
              placeholder="e.g. Jane Doe"
              value={ref.name}
              onChange={e => onChange({ name: e.target.value })}
            />
          </Field>
          <Field label="Company">
            <Input
              placeholder="e.g. Google"
              value={ref.company}
              onChange={e => onChange({ company: e.target.value })}
            />
          </Field>
          <Field label="Title">
            <Input
              placeholder="e.g. Director of Engineering"
              value={ref.title}
              onChange={e => onChange({ title: e.target.value })}
            />
          </Field>
          <Field label="Email">
            <Input
              type="email"
              placeholder="jane.doe@example.com"
              value={ref.email}
              className={cn(
                emailInvalid &&
                  "border-destructive focus-visible:ring-destructive"
              )}
              onChange={e => onChange({ email: e.target.value })}
            />
            {emailInvalid && (
              <span className="block text-sm text-destructive">
                Invalid email format.
              </span>
            )}
          </Field>
          <Field label="Phone" className="col-span-full">
            <Input
              aria-label="Phone"
              placeholder="e.g. +1 (555) 019-2834"
              value={ref.phone}
              className={cn(
                phoneInvalid &&
                  "border-destructive focus-visible:ring-destructive"
              )}
              onChange={e => onChange({ phone: e.target.value })}
            />
            {phoneInvalid && (
              <span className="block text-sm text-destructive">
                Invalid phone number.
              </span>
            )}
          </Field>
        </div>
      )}
    </>
  );
}

export function SkillCategoryFields({
  value: group,
  onChange,
  action,
}: {
  value: SkillCategory;
  onChange: (patch: Partial<SkillCategory>) => void;
  /** Rendered beside the category input (e.g. editor's "Remove" button). */
  action?: ReactNode;
}) {
  const skills = useListText(group.skills || [], ", ", skills => onChange({ skills }));
  return (
    <>
      <div className="flex items-end justify-between gap-2">
        <Field label="Kind of skill" className="max-w-xs flex-1">
          <Input placeholder="Languages" value={group.category} onChange={e => onChange({ category: e.target.value })} />
        </Field>
        {action}
      </div>
      <Field label="Skills, separated by commas">
        <Input placeholder="JavaScript, Python" {...skills} />
      </Field>
    </>
  );
}
