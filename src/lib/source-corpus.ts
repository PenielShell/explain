export type OfficialSource = {
  url: string;
  publisher: string;
  /** Phrases that must appear on the page, as a cheap check against drift. */
  expect?: string[];
};

export type LetterTypeSources = {
  key: string;
  label_en: string;
  label_de: string;
  sources: OfficialSource[];
};

export type SourceManifest = {
  comment?: string;
  letterTypes: LetterTypeSources[];
};

export type FlatSource = OfficialSource & {
  letterType: string;
  label_en: string;
  label_de: string;
};

export function flattenSources(manifest: SourceManifest): FlatSource[] {
  return manifest.letterTypes.flatMap((type) =>
    type.sources.map((source) => ({
      ...source,
      letterType: type.key,
      label_en: type.label_en,
      label_de: type.label_de,
    })),
  );
}

/** The letter-type keys Claude is allowed to classify a letter as. */
export function letterTypeKeys(manifest: SourceManifest): string[] {
  return manifest.letterTypes.map((type) => type.key);
}
