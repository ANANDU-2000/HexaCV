import type { ResumeTemplate } from '@shared/types';

/**
 * The look of the on-screen picture of a CV, used for public samples and for CVs
 * with letters the PDF fonts can't draw. The designs people choose from, and
 * everything that downloads as text, are in shared/cvTemplates.ts.
 */
const DEFAULT_TEMPLATE: ResumeTemplate = {
  id: 'classic-ats-blue',
  name: 'Classic ATS Blue',
  styles: {
    colors: {
      primary: '#1e40af',
      secondary: '#bfdbfe',
      accent: '#2563eb',
      background: '#ffffff',
      text: '#1e293b',
      border: '#cbd5e1',
    },
    fonts: { heading: 'Inter', body: 'Inter' },
    layout: 'single-column',
    spacing: 'normal',
    cornerRadius: 0,
  },
};

export function getDefaultTemplate(): ResumeTemplate {
  return DEFAULT_TEMPLATE;
}
