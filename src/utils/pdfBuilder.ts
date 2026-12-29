import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { PDFDocument } from 'pdf-lib';

import {
  buildOutputFileName,
  getFileSize,
  getOutputsDirectory,
  safeDeleteFile,
} from './formatters';

export interface PdfImageInput {
  uri: string;
  name?: string;
  mimeType?: string;
  size?: number;
}

export interface PdfFileInput {
  uri: string;
  name: string;
  size?: number;
}

export interface PdfBuildResult {
  uri: string;
  fileName: string;
  originalSize: number;
  outputSize: number;
  pageCount: number;
}

const MAX_PDF_PAGE_WIDTH = 595.28; // A4 width in points

function isPngUri(uri: string, mimeType?: string): boolean {
  if (mimeType?.toLowerCase().includes('png')) return true;
  return uri.toLowerCase().endsWith('.png');
}

function isJpegUri(uri: string, mimeType?: string): boolean {
  if (mimeType?.toLowerCase().includes('jpeg') || mimeType?.toLowerCase().includes('jpg')) {
    return true;
  }
  const lower = uri.toLowerCase();
  return lower.endsWith('.jpg') || lower.endsWith('.jpeg');
}

async function normalizeToJpegBytes(uri: string): Promise<{ bytes: Uint8Array; tempUri: string }> {
  const rendered = await ImageManipulator.manipulate(uri).renderAsync();
  const saved = await rendered.saveAsync({
    compress: 0.92,
    format: SaveFormat.JPEG,
  });
  const tempFile = new File(saved.uri);
  const bytes = await tempFile.bytes();
  return { bytes, tempUri: saved.uri };
}

/**
 * Converts an ordered list of images into a single offline PDF using `pdf-lib`.
 */
export async function imagesToPdf(images: PdfImageInput[]): Promise<PdfBuildResult> {
  if (images.length === 0) {
    throw new Error('Select at least one image to create a PDF.');
  }

  const pdfDoc = await PDFDocument.create();
  let originalSize = 0;

  for (const img of images) {
    const srcFile = new File(img.uri);
    if (!srcFile.exists) {
      throw new Error(`Image not found: ${img.name ?? img.uri}`);
    }
    originalSize += img.size ?? srcFile.size;

    let embeddedImage;
    let tempUriToClean: string | null = null;

    try {
      if (isPngUri(img.uri, img.mimeType)) {
        const bytes = await srcFile.bytes();
        embeddedImage = await pdfDoc.embedPng(bytes);
      } else if (isJpegUri(img.uri, img.mimeType)) {
        const bytes = await srcFile.bytes();
        embeddedImage = await pdfDoc.embedJpg(bytes);
      } else {
        const normalized = await normalizeToJpegBytes(img.uri);
        tempUriToClean = normalized.tempUri;
        embeddedImage = await pdfDoc.embedJpg(normalized.bytes);
      }
    } catch {
      // Fallback: normalize any unusual JPEG/PNG encoding via ImageManipulator
      const normalized = await normalizeToJpegBytes(img.uri);
      tempUriToClean = normalized.tempUri;
      embeddedImage = await pdfDoc.embedJpg(normalized.bytes);
    } finally {
      if (tempUriToClean) {
        safeDeleteFile(tempUriToClean);
      }
    }

    const scale =
      embeddedImage.width > MAX_PDF_PAGE_WIDTH
        ? MAX_PDF_PAGE_WIDTH / embeddedImage.width
        : 1;
    const pageWidth = embeddedImage.width * scale;
    const pageHeight = embeddedImage.height * scale;

    const page = pdfDoc.addPage([pageWidth, pageHeight]);
    page.drawImage(embeddedImage, {
      x: 0,
      y: 0,
      width: pageWidth,
      height: pageHeight,
    });
  }

  const pdfBytes = await pdfDoc.save();
  const fileName = buildOutputFileName('images_to_pdf', 'pdf');
  const destination = new File(getOutputsDirectory(), fileName);
  await destination.write(pdfBytes);

  return {
    uri: destination.uri,
    fileName,
    originalSize,
    outputSize: getFileSize(destination.uri) || pdfBytes.byteLength,
    pageCount: pdfDoc.getPageCount(),
  };
}

/**
 * Merges 2 or more PDF files into a single offline PDF using `pdf-lib`.
 */
export async function mergePdfs(pdfs: PdfFileInput[]): Promise<PdfBuildResult> {
  if (pdfs.length < 2) {
    throw new Error('Select at least 2 PDF files to merge.');
  }

  const mergedPdf = await PDFDocument.create();
  let originalSize = 0;

  for (const item of pdfs) {
    const srcFile = new File(item.uri);
    if (!srcFile.exists) {
      throw new Error(`PDF file not found: ${item.name}`);
    }
    originalSize += item.size ?? srcFile.size;

    const bytes = await srcFile.bytes();
    let srcDoc: PDFDocument;
    try {
      srcDoc = await PDFDocument.load(bytes);
    } catch {
      throw new Error(`"${item.name}" appears to be corrupt or password-protected.`);
    }

    const indices = srcDoc.getPageIndices();
    const copiedPages = await mergedPdf.copyPages(srcDoc, indices);
    for (const page of copiedPages) {
      mergedPdf.addPage(page);
    }
  }

  const pdfBytes = await mergedPdf.save();
  const fileName = buildOutputFileName('merged_pdf', 'pdf');
  const destination = new File(getOutputsDirectory(), fileName);
  await destination.write(pdfBytes);

  return {
    uri: destination.uri,
    fileName,
    originalSize,
    outputSize: getFileSize(destination.uri) || pdfBytes.byteLength,
    pageCount: mergedPdf.getPageCount(),
  };
}
