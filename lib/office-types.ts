export type OfficeEdition = {
  name: string;
  name_en?: string;
  product_id: string;
};

export type OfficeSeries = {
  id: string;
  series: string;
  series_en?: string;
  tagline: string;
  tagline_en?: string;
  editions: OfficeEdition[];
};

export type OfficeLegacyEntry = {
  series: string;
  series_en?: string;
  edition: string;
  edition_en?: string;
  language: string;
  language_en?: string;
  arch: string;
  filename: string;
  size: string;
  sha1: string;
  note: string;
  note_en?: string;
};

export type OfficeDoc = {
  modern: OfficeSeries[];
  legacy: OfficeLegacyEntry[];
};

export type OfficeOdtInfo = {
  name: string;
  version: string;
  filename: string;
  url: string;
  size_bytes: number;
  sha256: string;
  date_published?: string;
};

export type OfficeOfficialDoc = {
  source?: string;
  fetched_at?: string;
  odt?: OfficeOdtInfo;
};