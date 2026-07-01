export interface ExportSubsection {
  heading: string;
  lines: string[];
}

export interface ExportSection {
  heading?: string;
  lines?: string[];
  subsections?: ExportSubsection[];
}
