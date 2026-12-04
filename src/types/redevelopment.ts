export const USER_TYPES = [
  '소유자',
  '조합원',
  '주거용 세입자',
  '상가·영업 세입자',
  '조합 운영자',
] as const;

export type UserType = (typeof USER_TYPES)[number];

export type SelectionMethod = 'search' | 'pdf' | 'map';

export interface RedevelopmentProject {
  id: string;
  seqNo: string;
  officialName: string;
  district: string;
  jibunAddress: string;
  roadAddress: string;
  address: string;
  projectType: string;
  stage: string;
  methodPublicPrivate?: string;
  methodGeneralPromoted?: string;
}

export interface SearchResultItem extends RedevelopmentProject {
  matchScore: number;
  matchType: 'exact' | 'similar';
}

export interface SearchResponse {
  query: string;
  exactMatch: SearchResultItem | null;
  results: SearchResultItem[];
  total: number;
  sourceName: string;
}

export interface DistrictProjectsResponse {
  district: string;
  projects: RedevelopmentProject[];
  excludedUnknownCount: number;
  sourceName: string;
}

export interface PdfExtractedKeywords {
  projectNames: string[];
  zoneNames: string[];
  addresses: string[];
  districts: string[];
}

export interface PdfUploadResponse {
  fileName: string;
  fileSize: number;
  pageCount: number;
  extractedKeywords: PdfExtractedKeywords;
  matches: SearchResultItem[];
  matchStatus: 'confirmed_single' | 'multiple' | 'unidentified' | 'api_unavailable';
  apiError?: ApiErrorPayload;
}

export interface ApiErrorPayload {
  errorCode:
    | 'MISSING_API_KEY'
    | 'INVALID_API_KEY'
    | 'UPSTREAM_ERROR'
    | 'VALIDATION_ERROR'
    | 'PDF_PARSE_ERROR'
    | 'AI_QUOTA_EXCEEDED';
  message: string;
  setupGuide?: string;
}

export interface AdditionalPdfFile {
  id: string;
  file: File;
  fileName: string;
  fileSize: number;
}

export interface BriefingHandoffPayload {
  userType: UserType;
  projectId: string;
  officialName: string;
  district: string;
  address: string;
  jibunAddress: string;
  roadAddress: string;
  projectType: string;
  stage: string;
  methodPublicPrivate?: string;
  methodGeneralPromoted?: string;
  selectionMethod: SelectionMethod;
  pdfInfo: {
    fileName: string;
    fileSize: number;
    extractedKeywords: PdfExtractedKeywords;
  } | null;
  additionalPdfFiles?: {
    fileName: string;
    fileSize: number;
  }[];
  createdAt: string;
}

export type SourceAvailabilityStatus =
  | 'loaded'
  | 'partial'
  | 'empty'
  | 'missing_key'
  | 'error'
  | 'unreadable';

export interface BriefingSourceStatusItem {
  id: string;
  name: string;
  category: 'reference' | 'user_pdf' | 'seoul_api' | 'portal';
  status: SourceAvailabilityStatus;
  recordCount?: number;
  note: string;
}

export interface BasicInfoRow {
  label: string;
  value: string;
  note?: string;
}

export interface BriefingBasicInfoSection {
  rows: BasicInfoRow[];
  scaleDetails: {
    zoneArea: string;
    buildingScale: string;
    plannedUnits: string;
    rentalUnits: string;
  };
  easyExplanation: string[];
}

export type StageStatus = 'completed' | 'in_progress' | 'upcoming' | 'unconfirmed';

export interface BriefingStageItem {
  order: number;
  name: string;
  status: StageStatus;
  dateInfo: string;
  basis: string;
  description: string;
}

export interface BriefingStageSection {
  projectTypeSummary: string;
  currentStageName: string;
  currentStageBasis: string;
  stages: BriefingStageItem[];
  easyExplanation: string[];
}

export type ScheduleStatus = 'completed' | 'in_progress' | 'upcoming' | 'unconfirmed';

export interface BriefingScheduleItem {
  title: string;
  startDate: string;
  endDate: string;
  status: ScheduleStatus;
  isActionDeadline: boolean;
  summary: string;
  relatedUserTypes: string[];
  source: string;
}

export interface BriefingScheduleSection {
  items: BriefingScheduleItem[];
  easyExplanation: string[];
}

export interface BriefingAnnouncementItem {
  title: string;
  publishedDate: string;
  issuer: string;
  noticeNumber: string;
  summary: string;
  impactOnUserType: string;
  actionItems: string;
  deadline: string;
  sourceName: string;
  sourceUrl?: string;
  relationNote?: string;
}

export interface NoticeComparisonColumn {
  date: string;
  title: string;
  isLatest: boolean;
}

export type ComparisonTrend = 'increase' | 'decrease' | 'unchanged' | 'new' | 'unconfirmed';

export interface NoticeComparisonRow {
  item: string;
  valuesByNotice: string[];
  comparisonSummary: string;
  trend: ComparisonTrend;
}

export interface NoticeComparisonTable {
  columns: NoticeComparisonColumn[];
  rows: NoticeComparisonRow[];
}

export interface BriefingAnnouncementSection {
  totalCount: number;
  collectedAt: string;
  items: BriefingAnnouncementItem[];
  comparisonTable?: NoticeComparisonTable;
  easyExplanation: string[];
}

export interface BriefingAnalysisResult {
  analysisContextId?: string;
  fromCache?: boolean;
  projectId: string;
  officialName: string;
  district: string;
  userType: UserType;
  collectedAt: string;
  lawVerificationNote: string;
  personalConflictAlerts: string[];
  warnings: string[];
  sourceStatuses: BriefingSourceStatusItem[];
  basicInfo: BriefingBasicInfoSection;
  stages: BriefingStageSection;
  schedules: BriefingScheduleSection;
  announcements: BriefingAnnouncementSection;
}

export type StagePriority = 'current_priority' | 'upcoming_stage' | 'general';

export interface CustomExplanationTopicItem {
  topicTitle: string;
  stagePriority: StagePriority;
  stagePriorityLabel: string;
  whatItIs: string;
  whyItMatters: string;
  confirmedInProject: string;
  generalRuleNote: string;
  nextAction: string;
  caution: string;
}

export interface CustomExplanationCitation {
  category: 'law' | 'notice' | 'guide' | 'user_pdf' | 'api';
  title: string;
  detail: string;
  url?: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  reason?: string;
}

export interface UnavailableSourceLimitation {
  name: string;
  reason: string;
  limitation: string;
}

export interface CustomExplanationResult {
  contextKey: string;
  projectId: string;
  officialName: string;
  district: string;
  projectType: string;
  currentStage: string;
  userType: UserType;
  generatedAt: string;
  reusedBriefingData: boolean;
  lawVerificationNote: string;
  conflictNotices: string[];
  unavailableSources: UnavailableSourceLimitation[];
  section01: {
    boxTitle: string;
    stageOverview: string;
    items: CustomExplanationTopicItem[];
    citations: CustomExplanationCitation[];
  };
  section02: {
    unionQuestions: ChecklistItem[];
    districtOfficeQuestions: ChecklistItem[];
    selfCheckItems: ChecklistItem[];
    citations: CustomExplanationCitation[];
  };
}

