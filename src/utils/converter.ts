import JSZip from 'jszip';
import { marked } from 'marked';
import TurndownService from 'turndown';
import { jsPDF } from 'jspdf';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';

// Use a CDN for the worker to avoid Vite build configuration issues with pdfjs-dist
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

const turndownService = new TurndownService();

export type SupportedFormat = 'txt' | 'md' | 'html' | 'pdf' | 'docx' | 'zip';

export interface ConversionResult {
  url?: string;
  filename?: string;
  error?: string;
  isZip?: boolean;
  zipData?: any; // Tree structure
}

export async function convertFile(
  file: File,
  targetFormat: SupportedFormat
): Promise<ConversionResult> {
  try {
    const ext = file.name.split('.').pop()?.toLowerCase() as SupportedFormat;
    
    // Handle ZIP files
    if (ext === 'zip') {
      const zip = new JSZip();
      const loadedZip = await zip.loadAsync(file);
      const tree = buildZipTree(loadedZip);
      return { isZip: true, zipData: tree };
    }

    // Read input content
    let htmlContent = '';
    let textContent = '';

    if (ext === 'docx') {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.convertToHtml({ arrayBuffer });
      htmlContent = result.value;
      textContent = turndownService.turndown(htmlContent); // fallback text
    } else if (ext === 'pdf') {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      let text = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContentPage = await page.getTextContent();
        text += textContentPage.items.map((item: any) => item.str).join(' ') + '\n';
      }
      textContent = text;
      htmlContent = `<p>${text.replace(/\n/g, '<br>')}</p>`;
    } else {
      textContent = await file.text();
      if (ext === 'md') {
        htmlContent = await marked.parse(textContent);
      } else if (ext === 'html') {
        htmlContent = textContent;
        textContent = turndownService.turndown(htmlContent);
      } else {
        htmlContent = `<p>${textContent.replace(/\n/g, '<br>')}</p>`;
      }
    }

    // Convert to target format
    let outputBlob: Blob;
    let outputFilename = file.name.replace(/\.[^/.]+$/, "") + `.${targetFormat}`;

    switch (targetFormat) {
      case 'txt':
        outputBlob = new Blob([textContent], { type: 'text/plain' });
        break;
      case 'md':
        const mdContent = ext === 'md' ? textContent : turndownService.turndown(htmlContent);
        outputBlob = new Blob([mdContent], { type: 'text/markdown' });
        break;
      case 'html':
        outputBlob = new Blob([htmlContent], { type: 'text/html' });
        break;
      case 'pdf':
        const doc = new jsPDF();
        const splitText = doc.splitTextToSize(textContent, 180);
        doc.text(splitText, 15, 15);
        outputBlob = doc.output('blob');
        break;
      default:
        return { error: `Conversion to ${targetFormat} is not supported yet.` };
    }

    return {
      url: URL.createObjectURL(outputBlob),
      filename: outputFilename,
    };
  } catch (err: any) {
    console.error(err);
    return { error: err.message || 'An error occurred during conversion.' };
  }
}

// Helper to build a tree structure from JSZip
function buildZipTree(zip: JSZip) {
  const root: any = { name: 'root', type: 'folder', children: {} };

  zip.forEach((relativePath, zipEntry) => {
    const parts = relativePath.split('/').filter(Boolean);
    let current = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const isLast = i === parts.length - 1;
      const isFolder = zipEntry.dir && isLast;

      if (!current.children[part]) {
        current.children[part] = {
          name: part,
          type: isFolder ? 'folder' : (isLast ? 'file' : 'folder'),
          children: {},
          path: relativePath,
          entry: isLast && !isFolder ? zipEntry : null
        };
      }
      current = current.children[part];
    }
  });

  return root;
}
