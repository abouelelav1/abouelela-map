export interface ScannedImage {
  /** Path relative to assets/images, with extension. */
  rel: string;
  /** Slot key: lower-case path without extension. */
  key: string;
  ext: string;
  full: string;
}

export interface Subject {
  id: string;
  ar: string;
  en: string;
  sample?: boolean;
}

export interface SlotSpec {
  pattern: string;
  ext: string;
  ratio: string;
  size: string;
  transparent: boolean;
  source: string;
  optional: boolean;
  titleAr: string;
  titleEn: string;
  usedInAr: string;
  notesAr?: string;
}

export interface SlotsFile {
  slots: Record<string, SlotSpec>;
  brand: { file: string; ratio: string; size: string; usedInAr: string }[];
}

export interface GenerateResult {
  manifest: string;
  doc: string;
  files: ScannedImage[];
  duplicates: string[];
  changed: string[];
}

export const IMAGES_DIR: string;
export const MANIFEST_FILE: string;
export const DOC_FILE: string;
export function scanImages(imagesDir?: string): ScannedImage[];
export function readImageSize(file: string): { width: number; height: number } | null;
export function buildManifestSource(files: ScannedImage[]): { source: string; duplicates: string[] };
export function scanGamePack(gameDir?: string): Set<string>;
export function buildDoc(input: {
  slotsSpec: SlotsFile;
  subjects: Record<string, Subject[]>;
  files: ScannedImage[];
  brandInfo: (file: string) => { present: boolean; size: { width: number; height: number } | null };
  /** Keys covered by the bundled game icon pack (e.g. heroes/layla). */
  gamePack?: ReadonlySet<string>;
}): string;
export function loadSubjects(seedDir?: string): Record<string, Subject[]>;
export function generate(options?: { write?: boolean; ensure?: boolean }): GenerateResult;
export function watch(options?: { log?: (message: string) => void }): import('fs').FSWatcher;
