export type PermissionState = "ALLOWED" | "CONDITIONAL" | "PROHIBITED" | "UNKNOWN" | "EXPIRED";

export type PublishingMode =
  | "FULL_CONTENT"
  | "FULL_CONTENT_UNMODIFIED"
  | "ORIGINAL_REPORTING"
  | "DATA_DRIVEN_ARTICLE"
  | "METADATA_ONLY"
  | "LINK_ONLY"
  | "QUARANTINED"
  | "BLOCKED";

export type PipelineStage =
  | "DISCOVERED"
  | "FETCH_PENDING"
  | "FETCHING"
  | "FETCHED"
  | "NORMALIZING"
  | "NORMALIZED"
  | "DUPLICATE"
  | "RIGHTS_CHECKING"
  | "RIGHTS_VERIFIED"
  | "PROCESSING"
  | "FACT_CHECKING"
  | "QUALITY_CHECKING"
  | "READY_TO_PUBLISH"
  | "PUBLISHING"
  | "PUBLISHED"
  | "RETRY_PENDING"
  | "QUARANTINED"
  | "BLOCKED"
  | "FAILED"
  | "SKIPPED";

export type ErrorClassification =
  | "TEMPORARY_NETWORK"
  | "DNS_FAILURE"
  | "TLS_FAILURE"
  | "TIMEOUT"
  | "RATE_LIMIT"
  | "INVALID_RESPONSE"
  | "INVALID_RSS"
  | "API_UNAVAILABLE"
  | "SOURCE_UNAVAILABLE"
  | "EXTRACTION_FAILURE"
  | "DATABASE_FAILURE"
  | "DUPLICATE_ARTICLE"
  | "PERMISSION_REQUIRED"
  | "COPYRIGHT_RESTRICTION"
  | "INVALID_IMAGE_RIGHTS"
  | "CONTENT_QUALITY_FAILURE"
  | "AI_UNAVAILABLE"
  | "AI_BUDGET_EXCEEDED"
  | "PERMANENT_FAILURE";

export type ContentOrigin =
  | "editorial"
  | "official_release"
  | "government_release"
  | "data_report"
  | "original_report"
  | "automated_desk";

export interface ComplianceEvaluation {
  allowed: boolean;
  requiresQuarantine: boolean;
  effectiveMode: PublishingMode;
  reasons: string[];
  requiredAttribution: string | null;
  allowSourceLink: boolean;
  allowModification: boolean;
  checkedAt: string;
}

export interface QualityEvaluation {
  passed: boolean;
  quarantine: boolean;
  score: number;
  failures: string[];
  warnings: string[];
  wordCount: number;
}

export interface DiscoveredCandidate {
  externalId: string;
  canonicalUrl: string;
  headline: string;
  summary: string;
  publishedAt: Date | null;
  imageUrl?: string | null;
  language?: string;
  issuingDepartment?: string | null;
  categoryHint?: string | null;
  rawPayload?: Record<string, unknown>;
}

export interface FetchedContent {
  rightsEvidence?: string;
  headline: string;
  subheadline?: string | null;
  paragraphs: string[];
  headings?: string[];
  lists?: string[][];
  tables?: Array<{ headers: string[]; rows: string[][] }>;
  publishedAt: Date;
  issuingDepartment?: string | null;
  authorName?: string | null;
  imageUrl?: string | null;
  imageCaption?: string | null;
  references?: string[];
  rawHtmlLength?: number;
}
