import { Directory, File, Paths } from 'expo-file-system';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function calculateSavedPercent(originalBytes: number, outputBytes: number): number {
  if (originalBytes <= 0) return 0;
  const pct = ((originalBytes - outputBytes) / originalBytes) * 100;
  return Math.round(pct);
}

export function getOutputsDirectory(): Directory {
  const dir = new Directory(Paths.document, 'imagetopdf_outputs');
  if (!dir.exists) {
    dir.create({ idempotent: true, intermediates: true });
  }
  return dir;
}

export function getFileSize(uri: string): number {
  try {
    const file = new File(uri);
    if (!file.exists) return 0;
    if (file.size > 0) return file.size;
    const info = file.info();
    return info.size ?? 0;
  } catch {
    return 0;
  }
}

export function buildOutputFileName(prefix: string, extension: 'jpg' | 'pdf'): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `${prefix}_${stamp}.${extension}`;
}

export function safeDeleteFile(uri: string): void {
  try {
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Ignore cleanup errors on temp files
  }
}
