import type { Resume, ResumeSection } from '@shared/types';

/**
 * Downloads a CV as a text PDF that applicant systems can read. A CV with letters
 * the built-in fonts can't draw is saved as a picture of the preview instead.
 */
export async function downloadCvPdf(
  sections: ResumeSection[],
  templateId: string | undefined,
  fileName: string,
  preview?: HTMLElement | null
): Promise<'text' | 'picture'> {
  const { buildCvPdf, UnprintableError } = await import('@shared/cvPdf');
  try {
    buildCvPdf(sections, templateId).save(fileName);
    return 'text';
  } catch (error) {
    if (!(error instanceof UnprintableError) || !preview) throw error;
    await exportResumeToPDF(preview, fileName);
    return 'picture';
  }
}

/** Shows the PDF in a new tab without saving it. */
export async function previewCvPdf(sections: ResumeSection[], templateId?: string): Promise<void> {
  // Opened before the PDF code loads, so it isn't blocked as a pop-up.
  const tab = window.open('', '_blank');
  try {
    const { buildCvPdf } = await import('@shared/cvPdf');
    const pdf = buildCvPdf(sections, templateId);
    if (tab) tab.location.href = URL.createObjectURL(pdf.output('blob'));
    else pdf.save('CV-preview.pdf');
  } catch (error) {
    tab?.close();
    throw error;
  }
}

/**
 * Export resume to PDF
 * Note: In production, you would use jsPDF + html2canvas
 * For now, this is a placeholder that uses browser print functionality
 */
export async function exportResumeToPDF(resumeElement: HTMLElement, fileName: string = 'resume.pdf') {
  const originalZoom = resumeElement.style.zoom;
  let captureHost: HTMLDivElement | null = null;
  try {
    const { jsPDF } = await import('jspdf');
    const html2canvas = (await import('html2canvas')).default;

    // Capture a temporary clone at normal coordinates; very large offscreen positions can stall html2canvas.
    captureHost = document.createElement('div');
    captureHost.style.position = 'fixed';
    captureHost.style.left = '0';
    captureHost.style.top = '0';
    captureHost.style.width = '210mm';
    captureHost.style.minHeight = '297mm';
    captureHost.style.pointerEvents = 'none';
    captureHost.style.zIndex = '-1';
    captureHost.style.background = '#ffffff';

    const captureElement = resumeElement.cloneNode(true) as HTMLElement;
    captureElement.removeAttribute('id');
    captureElement.style.zoom = '1';
    captureElement.style.transform = 'none';
    captureHost.appendChild(captureElement);
    document.body.appendChild(captureHost);

    // Wait a brief tick for browser layout rendering before measuring
    await new Promise((resolve) => setTimeout(resolve, 50));

    // Dynamic Pagination Algorithm
    let elementWidth = captureElement.getBoundingClientRect().width;
    if (!elementWidth || elementWidth === 0) {
      elementWidth = 794; // Fallback to standard A4 pixel width at 96 DPI
    }
    const pxPageHeight = (elementWidth * 297) / 210;
    
    let shifted = true;
    let attempts = 0;
    
    while (shifted && attempts < 50) {
      shifted = false;
      attempts++;
      
      const elementsToAvoid = Array.from(captureElement.querySelectorAll('.pdf-avoid-break')) as HTMLElement[];
      const baseTop = captureElement.getBoundingClientRect().top;
      
      for (const el of elementsToAvoid) {
        if (el.dataset.pdfSpacer === 'true') continue;
        
        const rect = el.getBoundingClientRect();
        const relativeTop = rect.top - baseTop;
        const relativeBottom = rect.bottom - baseTop + 10; // 10px safety padding buffer
        
        const pageIndex = Math.floor(relativeTop / pxPageHeight);
        const nextPageBoundary = (pageIndex + 1) * pxPageHeight;
        
        // If element crosses the page boundary
        if (relativeBottom > nextPageBoundary) {
          // Skip if element is taller than a full page
          if (rect.height >= pxPageHeight) continue;
          
          const spacerHeight = nextPageBoundary - relativeTop;
          if (spacerHeight > 0 && spacerHeight < pxPageHeight) {
            const spacer = document.createElement('div');
            spacer.style.height = `${spacerHeight}px`;
            spacer.style.minHeight = `${spacerHeight}px`;
            spacer.style.flexShrink = '0';
            spacer.style.display = 'block';
            spacer.style.width = '100%';
            spacer.className = 'pdf-spacer';
            spacer.dataset.pdfSpacer = 'true';
            
            el.parentNode?.insertBefore(spacer, el);
            shifted = true;
            break; // Restart loop to re-measure positions
          }
        }
      }
    }

    // Render HTML to canvas
    const canvas = await html2canvas(captureElement, {
      scale: 2, // High resolution scaling
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
    });

    // Create PDF from canvas
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    // Scale image to fill exactly the width of the page (A4)
    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 0;

    // Add first page
    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    // Add subsequent pages if there's significant overflow (with 15mm tolerance to avoid trailing blank page)
    while (heightLeft > 15) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    downloadBlob(pdf.output('blob') as Blob, fileName);
  } catch (error) {
    console.error('Failed to export PDF:', error);
    // Fallback to print window if canvas rendering fails
    window.print();
  } finally {
    resumeElement.style.zoom = originalZoom;
    captureHost?.remove();
  }
}

/**
 * Generate a downloadable PDF using canvas rendering
 * This is an alternative approach that doesn't require user interaction
 */
export async function generatePDFFromHTML(
  htmlElement: HTMLElement,
  fileName: string = 'resume.pdf'
): Promise<void> {
  try {
    // Check if jsPDF is available
    const { jsPDF } = await import('jspdf');
    const html2canvas = (await import('html2canvas')).default;

    // Render HTML to canvas
    const canvas = await html2canvas(htmlElement, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
    });

    // Create PDF from canvas
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    // Calculate dimensions
    const imgWidth = pageWidth - 20; // 10mm margins
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 10;

    // Add image to PDF, handling multiple pages if needed
    pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
    heightLeft -= pageHeight - 20;

    while (heightLeft > 15) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
      heightLeft -= pageHeight - 20;
    }

    // Download the PDF
    pdf.save(fileName);
  } catch (error) {
    console.error('Failed to generate PDF:', error);
    // Fallback to print dialog
    window.print();
  }
}

/**
 * Create a blob URL for the PDF
 */
export async function createPDFBlob(htmlElement: HTMLElement): Promise<Blob> {
  try {
    const { jsPDF } = await import('jspdf');
    const html2canvas = (await import('html2canvas')).default;

    // Render HTML to canvas
    const canvas = await html2canvas(htmlElement, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
    });

    // Create PDF from canvas
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    // Calculate dimensions
    const imgWidth = pageWidth - 20;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 10;

    // Add image to PDF
    pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
    heightLeft -= pageHeight - 20;

    while (heightLeft > 15) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
      heightLeft -= pageHeight - 20;
    }

    // Convert to blob
    return pdf.output('blob') as Blob;
  } catch (error) {
    console.error('Failed to create PDF blob:', error);
    throw error;
  }
}

/**
 * Download a blob as a file
 */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
