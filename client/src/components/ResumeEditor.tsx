/**
 * One screen for changing a CV: its sections on the left, the page that
 * downloads on the right. Phones switch between the two. Saves as you type.
 */
import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { ArrowDown, ArrowLeft, ArrowUp, ChevronDown, Download, Eye, EyeOff, Redo, Sparkles, Undo } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { cn } from "@/lib/utils";
import { Button } from "@/shared/ui/button";
import { Tabs } from "@/shared/ui/tabs";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { Resume, type ResumeSection, type ResumeSectionType } from "@shared/types";
import { mergeContent } from "@shared/applications";
import { blockOrder } from "@shared/cvOrder";
import { ensureStandardResumeSections } from "@/lib/resumeSections";
import { downloadCvPdf } from "@/lib/pdfExport";
import { buildExportFilename } from "@/lib/exportFilename";
import { getDefaultTemplate } from "@/lib/templates";
import ResumePreview from "./ResumePreview";
import EditorPreview from "./EditorPreview";
import HeaderTab from "./resume-editor/HeaderTab";
import SummaryTab from "./resume-editor/SummaryTab";
import SkillsTab from "./resume-editor/SkillsTab";
import ExperienceTab from "./resume-editor/ExperienceTab";
import ProjectsTab from "./resume-editor/ProjectsTab";
import EducationTab from "./resume-editor/EducationTab";
import CertificationsTab from "./resume-editor/CertificationsTab";
import LanguagesTab from "./resume-editor/LanguagesTab";
import ReferencesTab from "./resume-editor/ReferencesTab";
import CustomTab from "./resume-editor/CustomTab";
import AchievementsTab from "./resume-editor/AchievementsTab";

const SECTION_NAME: Record<ResumeSectionType, string> = {
  header: "Contact details",
  summary: "Summary",
  skills: "Skills",
  experience: "Experience",
  projects: "Projects",
  education: "Education",
  certifications: "Certifications",
  achievements: "Achievements",
  languages: "Languages",
  references: "References",
  custom: "Other sections",
};

/** The list each section's entries live in, for moving them and for saying "Empty". */
const LIST_KEY: Partial<Record<ResumeSectionType, string>> = {
  skills: "skills",
  experience: "experiences",
  projects: "projects",
  education: "educations",
  certifications: "certifications",
  achievements: "achievements",
  languages: "languages",
  references: "references",
  custom: "customSections",
};

/** Sections below the contact details, in the order the page prints them. */
function pageOrder(sections: ResumeSection[]): ResumeSectionType[] {
  const printed = blockOrder(sections, mergeContent(sections)).map(
    block => (block.startsWith("custom") ? "custom" : block) as ResumeSectionType
  );
  const present: ResumeSectionType[] = sections.map(s => s.type).filter(type => type !== "header");
  return Array.from(new Set([...printed, ...present])).filter(type => present.includes(type));
}

interface ResumeEditorProps {
  resume: Resume;
  /** Resolves to false when the change could not be saved. */
  onUpdate: (resume: Resume) => void | boolean | Promise<void | boolean>;
}

export default function ResumeEditor({ resume, onUpdate }: ResumeEditorProps) {
  const [localResume, setLocalResume] = useState<Resume>(resume);
  const [open, setOpen] = useState<ResumeSectionType | null>("header");
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [autoSaveStatus, setAutoSaveStatus] = useState<"saved" | "saving" | "failed">("saved");
  const exportPreviewRef = useRef<HTMLDivElement>(null);
  const wide = useMediaQuery("(min-width: 1024px)");
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();

  // Validation helpers
  const isValidEmail = (email: string) => {
    if (!email) return true;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  const isValidUrl = (url: string) => {
    if (!url) return true;
    try {
      let testUrl = url;
      if (!url.startsWith("http://") && !url.startsWith("https://")) {
        testUrl = "https://" + url;
      }
      new URL(testUrl);
      return true;
    } catch {
      return false;
    }
  };

  const isValidPhone = (phone: string) => {
    if (!phone) return true;
    return /^[+]*[(]{0,1}[0-9]{1,4}[)]{0,1}[-\s./0-9]*$/.test(phone);
  };

  // Keep in step when another CV is opened.
  useEffect(() => {
    setLocalResume(resume);
  }, [resume.id]);

  // Every standard section exists, so each one can be filled in.
  useEffect(() => {
    const normalized = ensureStandardResumeSections(resume);
    if (JSON.stringify(normalized.sections) !== JSON.stringify(resume.sections)) {
      onUpdate(normalized);
      setLocalResume(normalized);
    }
  }, [resume.id]);

  // History stack for Undo/Redo
  const [history, setHistory] = useState<Resume[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const historyTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  /** The last save failed, so what is on screen is not stored yet. */
  const unsavedRef = useRef(false);

  // Latest-value refs so the unmount cleanup can flush a pending save with the
  // most recent state instead of a stale closure snapshot.
  const onUpdateRef = useRef(onUpdate);
  const localResumeRef = useRef(localResume);
  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);
  useEffect(() => {
    localResumeRef.current = localResume;
  }, [localResume]);

  // Initialize history
  useEffect(() => {
    if (history.length === 0) {
      setHistory([resume]);
      setHistoryIndex(0);
    }
  }, []);

  // Cleanup on unmount: clear timers and flush any pending save so edits made
  // within the 1.5s debounce window aren't silently dropped when navigating away.
  useEffect(() => {
    return () => {
      if (historyTimeoutRef.current) clearTimeout(historyTimeoutRef.current);
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      if (saveTimeoutRef.current || unsavedRef.current) onUpdateRef.current(localResumeRef.current);
    };
  }, []);

  // Warn before closing/refreshing the tab while a save is still pending.
  useEffect(() => {
    const warnLeaving = (event: BeforeUnloadEvent) => {
      if (saveTimeoutRef.current || unsavedRef.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warnLeaving);
    return () => window.removeEventListener("beforeunload", warnLeaving);
  }, []);

  // Debounced helper to push to history
  const pushToHistory = (updated: Resume) => {
    if (historyTimeoutRef.current) {
      clearTimeout(historyTimeoutRef.current);
    }

    historyTimeoutRef.current = setTimeout(() => {
      setHistory(prevHistory => {
        const nextHistory = prevHistory.slice(0, historyIndex + 1);
        const lastEntry = nextHistory[nextHistory.length - 1];
        if (
          lastEntry &&
          JSON.stringify(lastEntry.sections) ===
            JSON.stringify(updated.sections)
        ) {
          return prevHistory;
        }
        setHistoryIndex(nextHistory.length);
        return [...nextHistory, updated];
      });
    }, 800);
  };

  const saveNow = async (next: Resume) => {
    setAutoSaveStatus("saving");
    const saved = (await onUpdateRef.current(next)) !== false;
    // A newer edit is already waiting, and its own save will report.
    if (saveTimeoutRef.current) return;
    unsavedRef.current = !saved;
    setAutoSaveStatus(saved ? "saved" : "failed");
  };

  // Update local resume data immediately and parent data after 1.5s debounce
  const updateResumeData = (updated: Resume) => {
    setLocalResume(updated);
    setAutoSaveStatus("saving");

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      saveTimeoutRef.current = null;
      pushToHistory(updated);
      void saveNow(updated);
    }, 1500);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const nextIndex = historyIndex - 1;
      // Cancel any pending debounced save/history push so a stale snapshot
      // doesn't fire after the undo and re-persist the content we just reverted.
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      if (historyTimeoutRef.current) clearTimeout(historyTimeoutRef.current);
      setHistoryIndex(nextIndex);
      const prev = history[nextIndex];
      setLocalResume(prev);
      saveTimeoutRef.current = null;
      void saveNow(prev);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1;
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      if (historyTimeoutRef.current) clearTimeout(historyTimeoutRef.current);
      setHistoryIndex(nextIndex);
      const next = history[nextIndex];
      setLocalResume(next);
      saveTimeoutRef.current = null;
      void saveNow(next);
    }
  };

  const resolveExportName = (ext: "pdf" | "docx") => {
    const header = localResume.sections.find((s) => s.type === "header")?.content
      ?.header as { name?: string } | undefined;
    const targetRole =
      (localResume as any).targetRole ||
      (localResume as any).jobTitle ||
      undefined;
    return buildExportFilename({
      name: header?.name,
      targetRole,
      titleFallback: localResume.title,
      ext,
    });
  };

  const handleExportPDF = async () => {
    const element = exportPreviewRef.current;
    if (!element) {
      toast.error("Failed to prepare resume preview. Please try again.");
      return;
    }
    const filename = resolveExportName("pdf");
    toast.info(`Downloading ${filename}…`);
    try {
      const kind = await downloadCvPdf(localResume.sections, filename, element);
      toast.success(`Downloaded ${filename}${kind === "picture" ? " as a picture: some letters can't go in a text PDF." : ""}`);
    } catch (e) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : "Failed to export PDF.");
    }
  };

  const handleExportDOCX = async () => {
    const filename = resolveExportName("docx");
    try {
      // Loaded on demand: the Word library is only needed here.
      const { downloadDocx } = await import("@/lib/docxExport");
      await downloadDocx(localResume.sections, filename);
      toast.success(`Downloaded ${filename}`);
    } catch (e) {
      console.error(e);
      toast.error("Failed to export Word document.");
    }
  };

  // Handlers for updating specific resume sections
  const updateSection = (type: string, fields: any) => {
    const updatedSections = localResume.sections.map(sec => {
      if (sec.type === type) {
        return {
          ...sec,
          content: {
            ...sec.content,
            ...fields,
          },
        };
      }
      return sec;
    });
    updateResumeData({ ...localResume, sections: updatedSections });
  };

  const getSectionContent = (type: string): any => {
    return localResume.sections.find(s => s.type === type)?.content || {};
  };

  // Reorder list items (experience, project, education, language, reference, etc.)
  const moveItem = (
    sectionType: string,
    index: number,
    direction: "up" | "down"
  ) => {
    const content = getSectionContent(sectionType);
    const listKey = LIST_KEY[sectionType as ResumeSectionType];
    if (!listKey) return;

    const list = [...(content[listKey] || [])];
    if (direction === "up" && index > 0) {
      const temp = list[index];
      list[index] = list[index - 1];
      list[index - 1] = temp;
    } else if (direction === "down" && index < list.length - 1) {
      const temp = list[index];
      list[index] = list[index + 1];
      list[index + 1] = temp;
    }

    updateSection(sectionType, { [listKey]: list });
  };

  /** Saves anything still waiting before leaving for another screen. */
  const leaveFor = async (to: string) => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
      await onUpdate(localResumeRef.current);
    }
    navigate(to);
  };
  const viewPath = `/cv/view?id=${encodeURIComponent(localResume.id)}`;

  const order = pageOrder(localResume.sections);
  const byType = new Map(localResume.sections.map(s => [s.type, s]));

  /** Moving a section fixes the whole order as the person's own. */
  const moveSection = (index: number, by: -1 | 1) => {
    const next = [...order];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    const sections = localResume.sections.map(s => ({ ...s, order: s.type === "header" ? 1 : next.indexOf(s.type) + 2, placed: true }));
    updateResumeData({ ...localResume, sections: sections.sort((a, b) => a.order - b.order) });
  };

  const toggleVisible = (type: ResumeSectionType) =>
    updateResumeData({
      ...localResume,
      sections: localResume.sections.map(s => (s.type === type ? { ...s, visible: !s.visible } : s)),
    });

  const isEmpty = (type: ResumeSectionType) => {
    const content = getSectionContent(type);
    if (type === "header") return !content.header?.name?.trim();
    if (type === "summary") return !content.summary?.trim();
    return !content[LIST_KEY[type]!]?.length;
  };

  const shared = { getSectionContent, updateSection, moveItem };
  const fields = (type: ResumeSectionType) => {
    switch (type) {
      case "header":
        return <HeaderTab getSectionContent={getSectionContent} updateSection={updateSection} isValidEmail={isValidEmail} isValidUrl={isValidUrl} />;
      case "summary":
        return <SummaryTab getSectionContent={getSectionContent} updateSection={updateSection} />;
      case "skills":
        return <SkillsTab getSectionContent={getSectionContent} updateSection={updateSection} />;
      case "experience":
        return <ExperienceTab {...shared} />;
      case "projects":
        return <ProjectsTab {...shared} isValidUrl={isValidUrl} />;
      case "education":
        return <EducationTab {...shared} />;
      case "certifications":
        return <CertificationsTab {...shared} isValidUrl={isValidUrl} />;
      case "achievements":
        return <AchievementsTab getSectionContent={getSectionContent} updateSection={updateSection} />;
      case "languages":
        return <LanguagesTab {...shared} />;
      case "references":
        return <ReferencesTab {...shared} isValidEmail={isValidEmail} isValidPhone={isValidPhone} />;
      default:
        return <CustomTab {...shared} />;
    }
  };

  const row = (type: ResumeSectionType, index: number) => {
    const section = byType.get(type);
    if (!section) return null;
    const expanded = open === type;
    const name = SECTION_NAME[type];
    const movable = type !== "header";
    return (
      <li key={type} data-section={type} className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex items-center gap-1 pr-2">
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setOpen(expanded ? null : type)}
            className="flex min-h-14 min-w-0 flex-1 items-center gap-2 px-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", !expanded && "-rotate-90")} aria-hidden />
            <span className={cn("truncate font-medium", !section.visible && "text-muted-foreground line-through")}>{name}</span>
            {isEmpty(type) && <span className="text-xs text-muted-foreground">Empty</span>}
          </button>
          {movable && (
            <>
              <Button variant="ghost" size="icon" className="h-11 w-9" disabled={index === 0} onClick={() => moveSection(index, -1)} aria-label={`Move ${name} up`}>
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-11 w-9" disabled={index === order.length - 1} onClick={() => moveSection(index, 1)} aria-label={`Move ${name} down`}>
                <ArrowDown className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-11 w-9" onClick={() => toggleVisible(type)} aria-pressed={!section.visible} aria-label={`Hide ${name} from the CV`}>
                {section.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4 text-muted-foreground" />}
              </Button>
            </>
          )}
        </div>
        {expanded && (
          <div className="border-t border-border p-4">
            <Tabs value={type}>{fields(type)}</Tabs>
          </div>
        )}
      </li>
    );
  };

  /** Clicking a part of the page opens it for editing. */
  const openSection = (type: string) => {
    const target = byType.has(type as ResumeSectionType) ? (type as ResumeSectionType) : "header";
    setOpen(target);
    setView("edit");
    setTimeout(() => document.querySelector(`[data-section="${target}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  };

  return (
    <div className="mx-auto w-full max-w-6xl pb-4 font-sans text-foreground">
      <Link
        href={viewPath}
        onClick={event => {
          event.preventDefault();
          void leaveFor(viewPath);
        }}
        className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground no-underline hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to this CV
      </Link>

      <h1 className="sr-only">Edit CV</h1>
      <div className="flex flex-wrap items-center gap-2">
        <input
          aria-label="CV name"
          value={localResume.title}
          onChange={e => updateResumeData({ ...localResume, title: e.target.value })}
          className="h-11 min-w-0 basis-full rounded-lg sm:flex-1 sm:basis-60 border border-transparent bg-transparent px-2 font-display text-2xl hover:border-border focus:border-primary focus:outline-none"
        />
        <div className="ml-auto flex items-center gap-2">
          <span role="status" className="text-xs text-muted-foreground">
            {autoSaveStatus === "saving" ? "Saving…" : autoSaveStatus === "failed" ? "Not saved" : "Saved"}
          </span>
          <Button variant="outline" size="icon" className="h-11 w-11" onClick={handleUndo} disabled={historyIndex <= 0} aria-label="Undo">
            <Undo className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" className="h-11 w-11" onClick={handleRedo} disabled={historyIndex >= history.length - 1} aria-label="Redo">
            <Redo className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        <Button variant="accent" className="h-11 flex-1 sm:flex-none" onClick={handleExportPDF}>
          <Download className="h-4 w-4" /> Download PDF
        </Button>
        {isAuthenticated && (
          <Button variant="outline" className="h-11 flex-1 sm:flex-none" onClick={() => void leaveFor(`${viewPath}&write=1`)}>
            <Sparkles className="h-4 w-4" /> Improve the wording
          </Button>
        )}
        <Button variant="ghost" className="h-11 text-muted-foreground" onClick={handleExportDOCX}>
          Download Word
        </Button>
      </div>

      {!wide && (
        <div className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border" role="group" aria-label="Edit or preview">
          {(["edit", "preview"] as const).map(name => (
            <button
              key={name}
              type="button"
              aria-pressed={view === name}
              onClick={() => setView(name)}
              className={cn("min-h-11 text-sm font-medium", view === name ? "bg-primary text-primary-foreground" : "bg-card")}
            >
              {name === "edit" ? "Edit" : "Preview"}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3 grid items-start gap-4 lg:grid-cols-2">
        {(wide || view === "edit") && (
          <ul className="min-w-0 space-y-2">
            {row("header", 0)}
            {order.map(row)}
          </ul>
        )}
        {(wide || view === "preview") && (
          <aside aria-label="Preview" className="min-w-0 overflow-hidden rounded-xl border border-border bg-muted lg:sticky lg:top-4 lg:h-[calc(100dvh-2rem)]">
            <EditorPreview
              resume={localResume}
              templateId={getDefaultTemplate().id}
              zoom={100}
              contentId="resume-preview"
              onSectionSelect={openSection}
            />
          </aside>
        )}
      </div>

      {/* Only used for a picture PDF, when a CV has letters the PDF fonts can't draw. */}
      <div aria-hidden="true" className="pointer-events-none fixed left-[-10000px] top-0 h-[1200px] w-[900px] overflow-visible bg-white">
        <ResumePreview
          resume={localResume}
          templateId={getDefaultTemplate().id}
          zoom={100}
          contentRef={exportPreviewRef}
          contentId="resume-pdf-content"
          placeholders={false}
        />
      </div>
    </div>
  );
}
