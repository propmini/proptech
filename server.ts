import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { USER_TYPES } from './src/types/redevelopment.ts';
import type {
  ApiErrorPayload,
  DistrictProjectsResponse,
  PdfExtractedKeywords,
  PdfUploadResponse,
  RedevelopmentProject,
  SearchResponse,
  SearchResultItem,
  UserType,
} from './src/types/redevelopment.ts';
import {
  BriefingAnalyzerError,
  runBriefingAnalysis,
  type ParsedUserPdf,
} from './server/briefingAnalyzer.ts';
import { getBriefingContext, saveBriefingContext } from './server/briefingContextCache.ts';
import { runCustomExplanationAnalysis } from './server/customExplanationAnalyzer.ts';
import { collectSeoulPortalPublicData } from './server/portalCollector.ts';
import { retrieveRelevantReferences } from './server/referenceLoader.ts';
import { collectSeoulOpenApiData } from './server/seoulOpenApis.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Keep the server alive if an unexpected async rejection or exception occurs in background tasks
process.on('uncaughtException', (err) => {
  console.error('[server] uncaughtException caught (server kept alive):', err?.stack || err);
});

process.on('unhandledRejection', (reason) => {
  console.error('[server] unhandledRejection caught (server kept alive):', reason);
});

function resolveServerPort(): number {
  const portFlagIndex = process.argv.indexOf('--port');
  if (portFlagIndex !== -1 && process.argv[portFlagIndex + 1]) {
    const cliPort = Number(process.argv[portFlagIndex + 1]);
    if (Number.isInteger(cliPort) && cliPort > 0 && cliPort < 65536) {
      return cliPort;
    }
  }
  const envPort = Number(process.env.PORT);
  if (Number.isInteger(envPort) && envPort > 0 && envPort < 65536) {
    return envPort;
  }
  return 3000;
}

const PORT = resolveServerPort();
const HOST = '0.0.0.0';
const SEOUL_SERVICE_NAME = 'TbSeoulRedevStatus';
const SOURCE_LABEL = '서울 열린데이터광장 도시정비사업 통계 (TbSeoulRedevStatus)';
const CACHE_TTL_MS = 10 * 60 * 1000;

// Reverse proxies intercept 502/503/504 and replace JSON with a "Starting Server..." HTML page.
function safeApiStatus(status: number): number {
  if (status === 502 || status === 503 || status === 504) {
    return 500;
  }
  return status;
}

const SEOUL_DISTRICTS = new Set([
  '강남구',
  '강동구',
  '강북구',
  '강서구',
  '관악구',
  '광진구',
  '구로구',
  '금천구',
  '노원구',
  '도봉구',
  '동대문구',
  '동작구',
  '마포구',
  '서대문구',
  '서초구',
  '성동구',
  '성북구',
  '송파구',
  '양천구',
  '영등포구',
  '용산구',
  '은평구',
  '종로구',
  '중구',
  '중랑구',
]);

const NON_ONGOING_STAGE_PATTERNS = [
  '준공',
  '완료',
  '해제',
  '취소',
  '철회',
  '종료',
  '폐지',
  '미추진',
  '미상',
  '확인불가',
  '알수없음',
  '없음',
];

interface RawSeoulRedevRow {
  CODE?: string;
  SEQ_NO?: string;
  DISTRICT?: string;
  ZONE_NM?: string;
  JIBUN_ADDR?: string;
  ROAD_ADDR?: string;
  BIZ_METHOD_PUBLIC_PRIVATE?: string;
  BIZ_METHOD_GENERAL_PROMOTED?: string;
  BIZ_TYPE?: string;
  BIZ_STAGE?: string;
}

interface CacheState {
  projects: RedevelopmentProject[];
  fetchedAt: number;
}

let cachedData: CacheState | null = null;

interface BriefingCacheEntry {
  analysis: import('./src/types/redevelopment.ts').BriefingAnalysisResult;
  analysisContextId: string;
  createdAt: number;
}

const BRIEFING_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_BRIEFING_CACHE_ENTRIES = 100;
const briefingResultCache = new Map<string, BriefingCacheEntry>();

function pruneBriefingResultCache(): void {
  const now = Date.now();
  for (const [key, entry] of briefingResultCache.entries()) {
    if (now - entry.createdAt >= BRIEFING_CACHE_TTL_MS) {
      briefingResultCache.delete(key);
    }
  }
  while (briefingResultCache.size > MAX_BRIEFING_CACHE_ENTRIES) {
    const oldestKey = briefingResultCache.keys().next().value;
    if (!oldestKey) break;
    briefingResultCache.delete(oldestKey);
  }
}

function buildBriefingCacheKey(
  projectId: string,
  userType: UserType,
  files: Express.Multer.File[]
): string {
  const pdfSignature =
    files.length === 0
      ? 'no-pdf'
      : files
          .map((file) => {
            const safeName = decodeUploadedFilename(file.originalname);
            const hash = crypto
              .createHash('sha256')
              .update(file.buffer)
              .digest('hex')
              .slice(0, 12);
            return `${safeName}:${file.size}:${hash}`;
          })
          .sort()
          .join('|');

  return `${projectId.trim()}::${userType}::${pdfSignature}`;
}

class ApiServiceError extends Error {
  status: number;
  payload: ApiErrorPayload;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.status = status;
    this.payload = payload;
  }
}

function getSeoulApiKey(): string | null {
  const key = (process.env.SEOUL_OPEN_API_KEY || '').trim();
  if (!key || key === 'MY_SEOUL_OPEN_API_KEY') {
    return null;
  }
  return key;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[·ㆍ.,\-_()[\]/'"`]/g, '');
}

function tokenizeKorean(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[·ㆍ.,\-_()[\]/'"`]/g, ' ')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
}

function bigramDice(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) {
    return a.includes(b) || b.includes(a) ? 0.5 : 0;
  }
  const bigramsA = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2);
    bigramsA.set(bg, (bigramsA.get(bg) || 0) + 1);
  }
  let overlap = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2);
    const count = bigramsA.get(bg) || 0;
    if (count > 0) {
      overlap++;
      bigramsA.set(bg, count - 1);
    }
  }
  return (2 * overlap) / (a.length - 1 + (b.length - 1));
}

function computeSimilarityScore(query: string, project: RedevelopmentProject): {
  score: number;
  matchType: 'exact' | 'similar';
} {
  const normQuery = normalizeText(query);
  const normName = normalizeText(project.officialName);

  if (!normQuery || !normName) {
    return { score: 0, matchType: 'similar' };
  }

  if (normName === normQuery) {
    return { score: 1, matchType: 'exact' };
  }

  const stripSuffix = (s: string) =>
    s.replace(/(주택재개발|주택재건축|도시정비형재개발|재개발|재건축|정비사업|정비구역|구역|아파트|단지)$/g, '');
  const strippedQuery = stripSuffix(normQuery);
  const strippedName = stripSuffix(normName);

  if (strippedQuery.length >= 2 && strippedName === strippedQuery) {
    return { score: 0.98, matchType: 'exact' };
  }

  if (normName.startsWith(normQuery)) {
    return { score: 0.92, matchType: 'similar' };
  }

  if (normName.includes(normQuery)) {
    const lengthRatio = Math.min(1, normQuery.length / Math.max(normName.length, 1));
    return { score: 0.8 + lengthRatio * 0.1, matchType: 'similar' };
  }

  if (normQuery.includes(normName) && normName.length >= 2) {
    return { score: 0.78, matchType: 'similar' };
  }

  const queryTokens = tokenizeKorean(query);
  const targetTokens = tokenizeKorean(
    `${project.officialName} ${project.district} ${project.jibunAddress} ${project.roadAddress}`
  );

  let tokenHits = 0;
  for (const qt of queryTokens) {
    if (targetTokens.some((tt) => tt.includes(qt) || qt.includes(tt))) {
      tokenHits++;
    }
  }
  const tokenScore = queryTokens.length > 0 ? tokenHits / queryTokens.length : 0;
  const diceName = bigramDice(normQuery, normName);
  const diceStripped =
    strippedQuery.length >= 2 && strippedName.length >= 2
      ? bigramDice(strippedQuery, strippedName)
      : 0;
  const addrNorm = normalizeText(`${project.district}${project.jibunAddress}${project.roadAddress}`);
  const addrBonus = addrNorm.includes(normQuery) && normQuery.length >= 2 ? 0.55 : 0;

  const combined = Math.max(diceName * 0.85, diceStripped * 0.85, tokenScore * 0.72, addrBonus);
  return {
    score: Number(combined.toFixed(4)),
    matchType: 'similar',
  };
}

function formatAddress(row: RawSeoulRedevRow): string {
  const district = (row.DISTRICT || '').trim();
  const road = (row.ROAD_ADDR || '').trim();
  const jibun = (row.JIBUN_ADDR || '').trim();
  const primary = road || jibun;
  if (!district && !primary) return '';
  if (!primary) return `서울특별시 ${district}`;
  return `서울특별시 ${district} ${primary}`.trim();
}

function mapRawRow(row: RawSeoulRedevRow): RedevelopmentProject | null {
  const officialName = (row.ZONE_NM || '').trim();
  const district = (row.DISTRICT || '').trim();
  if (!officialName) return null;

  const code = (row.CODE || '').trim();
  const seqNo = (row.SEQ_NO || '').trim();
  const id = code || (seqNo ? `SEQ-${seqNo}` : `${district}-${officialName}`);

  return {
    id,
    seqNo,
    officialName,
    district,
    jibunAddress: (row.JIBUN_ADDR || '').trim(),
    roadAddress: (row.ROAD_ADDR || '').trim(),
    address: formatAddress(row),
    projectType: (row.BIZ_TYPE || '').trim() || '정보 미제공',
    stage: (row.BIZ_STAGE || '').trim(),
    methodPublicPrivate: (row.BIZ_METHOD_PUBLIC_PRIVATE || '').trim() || undefined,
    methodGeneralPromoted: (row.BIZ_METHOD_GENERAL_PROMOTED || '').trim() || undefined,
  };
}

function isConfirmedOngoingStage(stage: string): boolean {
  const trimmed = stage.trim();
  if (!trimmed) return false;
  const normalized = normalizeText(trimmed);
  if (!normalized) return false;
  return !NON_ONGOING_STAGE_PATTERNS.some((pattern) => normalized.includes(pattern));
}

async function fetchSeoulPage(
  apiKey: string,
  start: number,
  end: number
): Promise<{ totalCount: number; rows: RawSeoulRedevRow[] }> {
  const url = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(apiKey)}/json/${SEOUL_SERVICE_NAME}/${start}/${end}/`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8500);

  try {
    const response = await fetch(url, { signal: controller.signal });
    const rawText = await response.text();

    if (!response.ok) {
      throw new ApiServiceError(500, {
        errorCode: 'UPSTREAM_ERROR',
        message: `서울시 공공데이터 API 응답 오류 (HTTP ${response.status})`,
      });
    }

    if (rawText.trim().startsWith('<')) {
      const codeMatch = rawText.match(/<CODE>([^<]+)<\/CODE>/i);
      const msgMatch = rawText.match(/<MESSAGE>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/MESSAGE>/i);
      const code = codeMatch?.[1]?.trim() || 'UNKNOWN';
      const msg = msgMatch?.[1]?.trim() || '서울시 Open API XML 오류가 반환되었습니다.';

      if (code === 'INFO-100') {
        throw new ApiServiceError(401, {
          errorCode: 'INVALID_API_KEY',
          message: `서울시 Open API 인증키가 유효하지 않습니다: ${msg}`,
          setupGuide:
            '서울 열린데이터광장(data.seoul.go.kr)에서 발급받은 유효한 인증키를 서버 환경변수 SEOUL_OPEN_API_KEY에 설정해 주세요.',
        });
      }

      throw new ApiServiceError(500, {
        errorCode: 'UPSTREAM_ERROR',
        message: `서울시 Open API 오류 (${code}): ${msg}`,
      });
    }

    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const serviceBlock = parsed[SEOUL_SERVICE_NAME] as
      | {
          list_total_count?: number;
          RESULT?: { CODE?: string; MESSAGE?: string };
          row?: RawSeoulRedevRow[];
        }
      | undefined;

    const topResult = parsed.RESULT as { CODE?: string; MESSAGE?: string } | undefined;
    const result = serviceBlock?.RESULT || topResult;

    if (result?.CODE && result.CODE !== 'INFO-000') {
      if (result.CODE === 'INFO-100') {
        throw new ApiServiceError(401, {
          errorCode: 'INVALID_API_KEY',
          message: `서울시 Open API 인증키가 유효하지 않습니다: ${result.MESSAGE || ''}`.trim(),
          setupGuide:
            '서울 열린데이터광장(data.seoul.go.kr)에서 발급받은 유효한 인증키를 서버 환경변수 SEOUL_OPEN_API_KEY에 설정해 주세요.',
        });
      }
      if (result.CODE === 'INFO-200') {
        return { totalCount: 0, rows: [] };
      }
      throw new ApiServiceError(500, {
        errorCode: 'UPSTREAM_ERROR',
        message: `서울시 Open API 오류 (${result.CODE}): ${result.MESSAGE || '데이터 조회에 실패했습니다.'}`,
      });
    }

    if (!serviceBlock) {
      throw new ApiServiceError(500, {
        errorCode: 'UPSTREAM_ERROR',
        message: '서울시 Open API 응답 형식을 해석할 수 없습니다.',
      });
    }

    return {
      totalCount: Number(serviceBlock.list_total_count) || 0,
      rows: Array.isArray(serviceBlock.row) ? serviceBlock.row : [],
    };
  } catch (error) {
    if (error instanceof ApiServiceError) {
      throw error;
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiServiceError(500, {
        errorCode: 'UPSTREAM_ERROR',
        message: '서울시 공공데이터 API 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.',
      });
    }
    throw new ApiServiceError(500, {
      errorCode: 'UPSTREAM_ERROR',
      message: '서울시 공공데이터 API 연결 중 오류가 발생했습니다.',
    });
  } finally {
    clearTimeout(timer);
  }
}

async function getOfficialProjects(): Promise<RedevelopmentProject[]> {
  const apiKey = getSeoulApiKey();
  if (!apiKey) {
    throw new ApiServiceError(400, {
      errorCode: 'MISSING_API_KEY',
      message: '서울시 공공데이터 Open API 인증키(SEOUL_OPEN_API_KEY)가 설정되지 않았습니다.',
      setupGuide:
        '서울 열린데이터광장(data.seoul.go.kr)에서 "서울특별시 도시정비사업 통계(TbSeoulRedevStatus, OA-22856)" 인증키를 발급받아 서버 환경변수 SEOUL_OPEN_API_KEY에 설정해 주세요.',
    });
  }

  if (cachedData && Date.now() - cachedData.fetchedAt < CACHE_TTL_MS) {
    return cachedData.projects;
  }

  const allProjects: RedevelopmentProject[] = [];
  const firstPage = await fetchSeoulPage(apiKey, 1, 1000);
  for (const row of firstPage.rows) {
    const mapped = mapRawRow(row);
    if (mapped) allProjects.push(mapped);
  }

  const totalCount = firstPage.totalCount;
  for (let start = 1001; start <= totalCount; start += 1000) {
    const end = Math.min(start + 999, totalCount);
    const page = await fetchSeoulPage(apiKey, start, end);
    for (const row of page.rows) {
      const mapped = mapRawRow(row);
      if (mapped) allProjects.push(mapped);
    }
  }

  cachedData = {
    projects: allProjects,
    fetchedAt: Date.now(),
  };

  return allProjects;
}

async function extractTextFromPdfBuffer(
  buffer: Buffer,
  maxPagesLimit = 30
): Promise<{
  text: string;
  pageCount: number;
}> {
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    verbosity: 0,
  });
  const pdf = await loadingTask.promise;
  try {
    const maxPages = Math.min(pdf.numPages, maxPagesLimit);
    const pageTexts: string[] = [];

    for (let pageNumber = 1; pageNumber <= maxPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter((s) => s.length > 0);
      pageTexts.push(strings.join(' '));
    }

    return {
      text: pageTexts.join('\n'),
      pageCount: pdf.numPages,
    };
  } finally {
    await pdf.cleanup();
    await loadingTask.destroy();
  }
}

function extractCandidatesFromPdfText(text: string): PdfExtractedKeywords {
  const cleaned = text.replace(/\r/g, '\n').replace(/[ \t]+/g, ' ');
  const projectNames = new Set<string>();
  const zoneNames = new Set<string>();
  const addresses = new Set<string>();
  const districts = new Set<string>();

  for (const district of SEOUL_DISTRICTS) {
    if (cleaned.includes(district)) {
      districts.add(district);
    }
  }

  const projectPatterns = [
    /(?:정비사업명|사\s*업\s*명|단\s*지\s*명)\s*[:：]?\s*([가-힣0-9A-Za-z·\-\s]{2,40})/g,
    /([가-힣0-9·]{2,20}(?:주택재개발|주택재건축|도시정비형\s*재개발|재개발|재건축)(?:정비사업|사업)?)/g,
    /([가-힣0-9·]{2,15}아파트)/g,
  ];
  for (const regex of projectPatterns) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(cleaned)) !== null && projectNames.size < 12) {
      const candidate = match[1].trim().replace(/\s+/g, ' ');
      if (candidate.length >= 2 && candidate.length <= 40) {
        projectNames.add(candidate);
      }
    }
  }

  const zonePatterns = [
    /(?:정비구역명|구\s*역\s*명|사업구역)\s*[:：]?\s*([가-힣0-9A-Za-z·\-\s]{2,35})/g,
    /([가-힣0-9·]{2,20}(?:재정비촉진구역|정비구역|촉진구역|구역))/g,
  ];
  for (const regex of zonePatterns) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(cleaned)) !== null && zoneNames.size < 12) {
      const candidate = match[1].trim().replace(/\s+/g, ' ');
      if (candidate.length >= 2 && candidate.length <= 35) {
        zoneNames.add(candidate);
      }
    }
  }

  const addressPatterns = [
    /(?:소재지|사업위치|위\s*치|대지위치|주소)\s*[:：]?\s*((?:서울특별시|서울시|서울)?\s*[가-힣]{2,4}구\s+[가-힣0-9·\-\s]{2,40})/g,
    /((?:서울특별시|서울시)\s+[가-힣]{2,4}구\s+[가-힣0-9]+(?:동|로|가|길)\s*[0-9\-]*(?:\s*번지)?(?:\s*일대)?)/g,
    /([가-힣]{2,4}구\s+[가-힣0-9]+(?:동|로|가)\s+[0-9]+(?:\-[0-9]+)?(?:\s*일대)?)/g,
  ];
  for (const regex of addressPatterns) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(cleaned)) !== null && addresses.size < 12) {
      const candidate = match[1].trim().replace(/\s+/g, ' ');
      if (candidate.length >= 5 && candidate.length <= 55) {
        addresses.add(candidate);
      }
    }
  }

  return {
    projectNames: Array.from(projectNames),
    zoneNames: Array.from(zoneNames),
    addresses: Array.from(addresses),
    districts: Array.from(districts),
  };
}

function matchPdfAgainstProjects(
  fullText: string,
  extracted: PdfExtractedKeywords,
  projects: RedevelopmentProject[]
): SearchResultItem[] {
  const normFullText = normalizeText(fullText);
  const candidateStrings = [
    ...extracted.projectNames,
    ...extracted.zoneNames,
    ...extracted.addresses,
  ];

  const scored: SearchResultItem[] = [];

  for (const project of projects) {
    const normName = normalizeText(project.officialName);
    const normJibun = normalizeText(project.jibunAddress);
    const normRoad = normalizeText(project.roadAddress);
    const hasDistrict =
      extracted.districts.length === 0 || extracted.districts.includes(project.district);

    let bestScore = 0;
    let matchType: 'exact' | 'similar' = 'similar';

    if (normName.length >= 2 && normFullText.includes(normName)) {
      bestScore = hasDistrict ? 0.99 : 0.86;
      matchType = hasDistrict ? 'exact' : 'similar';
    }

    for (const candidate of candidateStrings) {
      const sim = computeSimilarityScore(candidate, project);
      const adjusted = hasDistrict ? sim.score : sim.score * 0.75;
      if (adjusted > bestScore) {
        bestScore = adjusted;
        matchType = sim.matchType;
      }
    }

    if (normJibun.length >= 4 && normFullText.includes(normJibun) && hasDistrict) {
      bestScore = Math.max(bestScore, 0.92);
    }
    if (normRoad.length >= 4 && normFullText.includes(normRoad) && hasDistrict) {
      bestScore = Math.max(bestScore, 0.92);
    }

    if (bestScore >= 0.52) {
      scored.push({
        ...project,
        matchScore: Number(bestScore.toFixed(4)),
        matchType,
      });
    }
  }

  scored.sort((a, b) => b.matchScore - a.matchScore);
  return scored.slice(0, 10);
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const isPdfMime =
      file.mimetype === 'application/pdf' || file.mimetype === 'application/x-pdf';
    const isPdfExt = file.originalname.toLowerCase().endsWith('.pdf');
    if (isPdfMime || isPdfExt) {
      cb(null, true);
    } else {
      cb(new ApiServiceError(400, {
        errorCode: 'VALIDATION_ERROR',
        message: 'PDF 파일(.pdf)만 업로드할 수 있습니다.',
      }));
    }
  },
});

const briefingUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024,
    files: 12,
  },
  fileFilter: (_req, file, cb) => {
    const isPdfMime =
      file.mimetype === 'application/pdf' || file.mimetype === 'application/x-pdf';
    const isPdfExt = file.originalname.toLowerCase().endsWith('.pdf');
    if (isPdfMime || isPdfExt) {
      cb(null, true);
    } else {
      cb(new ApiServiceError(400, {
        errorCode: 'VALIDATION_ERROR',
        message: 'PDF 파일(.pdf)만 업로드할 수 있습니다.',
      }));
    }
  },
});

function decodeUploadedFilename(rawName: string): string {
  const fallback = rawName || 'document.pdf';
  const hasHangulAlready = /[가-힣]/.test(fallback);
  const decodedLatin1 = hasHangulAlready
    ? fallback
    : Buffer.from(fallback, 'latin1').toString('utf8');
  const resolved =
    !hasHangulAlready && /[가-힣]/.test(decodedLatin1) && !decodedLatin1.includes('\uFFFD')
      ? decodedLatin1
      : fallback;
  return path.basename(resolved);
}

function extractUserGeminiKey(req: Request): string | undefined {
  const raw = req.header('x-user-gemini-key');
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 256 || /[\r\n\s]/.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Ensure every /api/* route always advertises JSON and never gets cached by proxies
  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/projects/search', async (req: Request, res: Response) => {
    try {
      const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (!rawQuery) {
        res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: '검색할 정비사업명 또는 아파트명을 입력해 주세요.',
        } satisfies ApiErrorPayload);
        return;
      }
      if (rawQuery.length > 100) {
        res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: '검색어는 100자 이하로 입력해 주세요.',
        } satisfies ApiErrorPayload);
        return;
      }

      const projects = await getOfficialProjects();
      const scored = projects
        .map((project) => {
          const { score, matchType } = computeSimilarityScore(rawQuery, project);
          return {
            ...project,
            matchScore: score,
            matchType,
          } satisfies SearchResultItem;
        })
        .filter((item) => item.matchScore >= 0.25)
        .sort((a, b) => b.matchScore - a.matchScore);

      const exactMatches = scored.filter((item) => item.matchType === 'exact');
      const exactMatch = exactMatches.length === 1 ? exactMatches[0] : null;
      const results = exactMatch ? [exactMatch] : scored.slice(0, 10);

      res.json({
        query: rawQuery,
        exactMatch,
        results,
        total: results.length,
        sourceName: SOURCE_LABEL,
      } satisfies SearchResponse);
    } catch (error) {
      if (error instanceof ApiServiceError) {
        res.status(safeApiStatus(error.status)).json(error.payload);
        return;
      }
      res.status(500).json({
        errorCode: 'UPSTREAM_ERROR',
        message: '정비사업 검색 중 서버 오류가 발생했습니다.',
      } satisfies ApiErrorPayload);
    }
  });

  app.get('/api/projects/district', async (req: Request, res: Response) => {
    try {
      const district = typeof req.query.name === 'string' ? req.query.name.trim() : '';
      if (!district || !SEOUL_DISTRICTS.has(district)) {
        res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: '유효한 서울특별시 자치구명을 선택해 주세요.',
        } satisfies ApiErrorPayload);
        return;
      }

      const allProjects = await getOfficialProjects();
      const districtProjects = allProjects.filter((p) => p.district === district);
      const ongoingProjects = districtProjects.filter((p) => isConfirmedOngoingStage(p.stage));
      const excludedUnknownCount = districtProjects.length - ongoingProjects.length;

      ongoingProjects.sort((a, b) => a.officialName.localeCompare(b.officialName, 'ko'));

      res.json({
        district,
        projects: ongoingProjects,
        excludedUnknownCount,
        sourceName: SOURCE_LABEL,
      } satisfies DistrictProjectsResponse);
    } catch (error) {
      if (error instanceof ApiServiceError) {
        res.status(safeApiStatus(error.status)).json(error.payload);
        return;
      }
      res.status(500).json({
        errorCode: 'UPSTREAM_ERROR',
        message: '자치구 정비사업 조회 중 서버 오류가 발생했습니다.',
      } satisfies ApiErrorPayload);
    }
  });

  app.post(
    '/api/projects/parse-pdf',
    upload.single('file'),
    async (req: Request, res: Response) => {
      try {
        const file = req.file;
        if (!file) {
          res.status(400).json({
            errorCode: 'VALIDATION_ERROR',
            message: '업로드된 PDF 파일이 없습니다.',
          } satisfies ApiErrorPayload);
          return;
        }

        const header = file.buffer.subarray(0, 5).toString('ascii');
        if (header !== '%PDF-') {
          res.status(400).json({
            errorCode: 'VALIDATION_ERROR',
            message: '올바른 PDF 형식의 파일만 업로드할 수 있습니다.',
          } satisfies ApiErrorPayload);
          return;
        }

        let extractedText = '';
        let pageCount = 0;
        try {
          const parsed = await extractTextFromPdfBuffer(file.buffer);
          extractedText = parsed.text;
          pageCount = parsed.pageCount;
        } catch {
          res.status(422).json({
            errorCode: 'PDF_PARSE_ERROR',
            message: 'PDF 문서에서 텍스트를 추출하지 못했습니다. 스캔 이미지 PDF이거나 암호화된 문서일 수 있습니다.',
          } satisfies ApiErrorPayload);
          return;
        }

        const rawName = file.originalname || 'document.pdf';
        const hasHangulAlready = /[가-힣]/.test(rawName);
        const decodedLatin1 = hasHangulAlready
          ? rawName
          : Buffer.from(rawName, 'latin1').toString('utf8');
        const originalFileName =
          !hasHangulAlready && /[가-힣]/.test(decodedLatin1) && !decodedLatin1.includes('\uFFFD')
            ? decodedLatin1
            : rawName;
        const safeFileName = path.basename(originalFileName);
        const extractedKeywords = extractCandidatesFromPdfText(extractedText);

        let officialProjects: RedevelopmentProject[] = [];
        try {
          officialProjects = await getOfficialProjects();
        } catch (apiErr) {
          const apiErrorPayload: ApiErrorPayload =
            apiErr instanceof ApiServiceError
              ? apiErr.payload
              : {
                  errorCode: 'UPSTREAM_ERROR',
                  message: '서울시 공식 정비사업 데이터를 불러오지 못해 문서 대조를 완료할 수 없습니다.',
                };

          res.json({
            fileName: safeFileName,
            fileSize: file.size,
            pageCount,
            extractedKeywords,
            matches: [],
            matchStatus: 'api_unavailable',
            apiError: apiErrorPayload,
          } satisfies PdfUploadResponse);
          return;
        }

        const matches = matchPdfAgainstProjects(extractedText, extractedKeywords, officialProjects);

        let matchStatus: PdfUploadResponse['matchStatus'] = 'unidentified';
        if (matches.length === 1) {
          matchStatus = 'confirmed_single';
        } else if (matches.length > 1) {
          const top = matches[0];
          const second = matches[1];
          if (top.matchScore >= 0.95 && top.matchScore - second.matchScore >= 0.2) {
            matchStatus = 'confirmed_single';
          } else {
            matchStatus = 'multiple';
          }
        }

        res.json({
          fileName: safeFileName,
          fileSize: file.size,
          pageCount,
          extractedKeywords,
          matches: matchStatus === 'confirmed_single' ? [matches[0]] : matches,
          matchStatus,
        } satisfies PdfUploadResponse);
      } catch (error) {
        if (error instanceof ApiServiceError) {
          res.status(safeApiStatus(error.status)).json(error.payload);
          return;
        }
        res.status(500).json({
          errorCode: 'PDF_PARSE_ERROR',
          message: 'PDF 문서를 처리하는 중 오류가 발생했습니다.',
        } satisfies ApiErrorPayload);
      }
    }
  );

  app.post(
    '/api/briefing/analyze',
    briefingUpload.array('files', 12),
    async (req: Request, res: Response) => {
      try {
        const rawUserType = typeof req.body?.userType === 'string' ? req.body.userType.trim() : '';
        if (!USER_TYPES.includes(rawUserType as UserType)) {
          res.status(400).json({
            errorCode: 'VALIDATION_ERROR',
            message: '올바른 사용자 유형을 선택해 주세요.',
          } satisfies ApiErrorPayload);
          return;
        }
        const userType = rawUserType as UserType;

        const rawProjectJson = typeof req.body?.project === 'string' ? req.body.project : '';
        if (!rawProjectJson) {
          res.status(400).json({
            errorCode: 'VALIDATION_ERROR',
            message: '분석할 정비사업 정보가 전달되지 않았습니다.',
          } satisfies ApiErrorPayload);
          return;
        }

        let projectInput: RedevelopmentProject;
        try {
          projectInput = JSON.parse(rawProjectJson) as RedevelopmentProject;
        } catch {
          res.status(400).json({
            errorCode: 'VALIDATION_ERROR',
            message: '정비사업 정보 형식이 올바르지 않습니다.',
          } satisfies ApiErrorPayload);
          return;
        }

        if (!projectInput?.officialName || !projectInput?.district) {
          res.status(400).json({
            errorCode: 'VALIDATION_ERROR',
            message: '정비사업명과 자치구 정보가 필요합니다.',
          } satisfies ApiErrorPayload);
          return;
        }

        const uploadedFiles = Array.isArray(req.files) ? req.files : [];
        const cacheKey = buildBriefingCacheKey(
          projectInput.id || `${projectInput.district}-${projectInput.officialName}`,
          userType,
          uploadedFiles
        );

        pruneBriefingResultCache();
        const cachedBriefing = briefingResultCache.get(cacheKey);
        if (cachedBriefing && Date.now() - cachedBriefing.createdAt < BRIEFING_CACHE_TTL_MS) {
          res.json({
            ...cachedBriefing.analysis,
            analysisContextId: cachedBriefing.analysisContextId,
            fromCache: true,
          });
          return;
        }

        // Enrich with latest TbSeoulRedevStatus fields if available
        let enrichedProject = projectInput;
        try {
          const officialList = await getOfficialProjects();
          const matched = officialList.find(
            (p) =>
              p.id === projectInput.id ||
              (p.officialName === projectInput.officialName && p.district === projectInput.district)
          );
          if (matched) {
            enrichedProject = matched;
          }
        } catch {
          // Proceed with client-supplied verified project fields if TbSeoulRedevStatus refresh is unavailable
        }

        const userPdfs: ParsedUserPdf[] = await Promise.all(
          uploadedFiles.map(async (file): Promise<ParsedUserPdf> => {
            const safeName = decodeUploadedFilename(file.originalname);
            const header = file.buffer.subarray(0, 5).toString('ascii');
            if (header !== '%PDF-') {
              return {
                fileName: safeName,
                fileSize: file.size,
                pageCount: 0,
                text: '',
                readable: false,
                errorMessage: '올바른 PDF 파일 헤더(%PDF-)가 아닙니다.',
              };
            }
            try {
              const parsed = await extractTextFromPdfBuffer(file.buffer, 60);
              const trimmed = parsed.text.trim();
              if (!trimmed) {
                return {
                  fileName: safeName,
                  fileSize: file.size,
                  pageCount: parsed.pageCount,
                  text: '',
                  readable: false,
                  errorMessage: '텍스트를 추출할 수 없는 스캔 이미지 PDF일 수 있습니다.',
                };
              }
              return {
                fileName: safeName,
                fileSize: file.size,
                pageCount: parsed.pageCount,
                text: trimmed,
                readable: true,
              };
            } catch {
              return {
                fileName: safeName,
                fileSize: file.size,
                pageCount: 0,
                text: '',
                readable: false,
                errorMessage: '암호화되었거나 손상된 PDF 문서입니다.',
              };
            }
          })
        );

        const userGeminiKey = extractUserGeminiKey(req);

        const [seoulOpenData, portalData] = await Promise.all([
          collectSeoulOpenApiData(enrichedProject),
          collectSeoulPortalPublicData(enrichedProject, userGeminiKey),
        ]);

        const referenceBundle = await retrieveRelevantReferences({
          userType,
          projectType: enrichedProject.projectType || '',
          stage: enrichedProject.stage || '',
          hasBiddingRecords: seoulOpenData.combinationBiddings.length > 0,
        });

        const analysis = await runBriefingAnalysis({
          project: enrichedProject,
          userType,
          userPdfs,
          seoulOpenData,
          portalData,
          referenceBundle,
          userApiKey: userGeminiKey,
        });

        const analysisContextId = saveBriefingContext({
          project: enrichedProject,
          userType,
          userPdfs,
          seoulOpenData,
          portalData,
          referenceBundle,
          analysis,
        });

        briefingResultCache.set(cacheKey, {
          analysis,
          analysisContextId,
          createdAt: Date.now(),
        });
        pruneBriefingResultCache();

        res.json({
          ...analysis,
          analysisContextId,
          fromCache: false,
        });
      } catch (error) {
        if (error instanceof BriefingAnalyzerError) {
          res.status(safeApiStatus(error.status)).json(error.payload);
          return;
        }
        if (error instanceof ApiServiceError) {
          res.status(safeApiStatus(error.status)).json(error.payload);
          return;
        }
        const detail = error instanceof Error ? error.message : String(error);
        console.error('[server] /api/briefing/analyze unexpected error:', detail);
        res.status(500).json({
          errorCode: 'UPSTREAM_ERROR',
          message: '정비사업 브리핑 분석 중 서버 오류가 발생했습니다.',
          setupGuide: detail ? `원인: ${detail.slice(0, 220)}` : undefined,
        } satisfies ApiErrorPayload);
      }
    }
  );

  app.post('/api/custom-explanation/generate', async (req: Request, res: Response) => {
    try {
      const rawUserType = typeof req.body?.userType === 'string' ? req.body.userType.trim() : '';
      if (!USER_TYPES.includes(rawUserType as UserType)) {
        res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: '올바른 사용자 유형이 전달되지 않았습니다.',
        } satisfies ApiErrorPayload);
        return;
      }
      const userType = rawUserType as UserType;

      const projectInput = req.body?.project as RedevelopmentProject | undefined;
      if (!projectInput?.officialName || !projectInput?.district) {
        res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: '선택된 정비사업 정보가 전달되지 않았습니다.',
        } satisfies ApiErrorPayload);
        return;
      }

      const briefingAnalysis =
        (req.body?.briefingAnalysis as import('./src/types/redevelopment.ts').BriefingAnalysisResult | null) ||
        null;
      const analysisContextId =
        typeof req.body?.analysisContextId === 'string'
          ? req.body.analysisContextId.trim()
          : briefingAnalysis?.analysisContextId;
      const contextKey =
        typeof req.body?.contextKey === 'string' && req.body.contextKey.trim()
          ? req.body.contextKey.trim()
          : `${projectInput.id}::${userType}`;

      const userGeminiKey = extractUserGeminiKey(req);
      const cachedContext = getBriefingContext(analysisContextId, projectInput.id, userType);

      if (cachedContext) {
        const result = await runCustomExplanationAnalysis({
          project: cachedContext.project,
          userType,
          contextKey,
          reusedBriefingData: true,
          briefingAnalysis: briefingAnalysis || cachedContext.analysis,
          userPdfs: cachedContext.userPdfs,
          seoulOpenData: cachedContext.seoulOpenData,
          portalData: cachedContext.portalData,
          referenceBundle: cachedContext.referenceBundle,
          userApiKey: userGeminiKey,
        });
        res.json(result);
        return;
      }

      // Fallback when server cache expired or user opened custom explanation directly:
      // Reuse briefingAnalysis if already present so we don't duplicate portal searches.
      let seoulOpenData = null;
      let portalData = null;
      if (!briefingAnalysis) {
        [seoulOpenData, portalData] = await Promise.all([
          collectSeoulOpenApiData(projectInput),
          collectSeoulPortalPublicData(projectInput, userGeminiKey),
        ]);
      }

      const hasBiddingRecords =
        Boolean(seoulOpenData?.combinationBiddings.length) ||
        Boolean(
          briefingAnalysis?.announcements.items.some(
            (item) => item.title.includes('입찰') || item.sourceName.includes('입찰')
          )
        );

      const referenceBundle = await retrieveRelevantReferences({
        userType,
        projectType: projectInput.projectType || '',
        stage: briefingAnalysis?.stages?.currentStageName || projectInput.stage || '',
        hasBiddingRecords,
      });

      const result = await runCustomExplanationAnalysis({
        project: projectInput,
        userType,
        contextKey,
        reusedBriefingData: Boolean(briefingAnalysis),
        briefingAnalysis,
        userPdfs: [],
        seoulOpenData,
        portalData,
        referenceBundle,
        userApiKey: userGeminiKey,
      });

      res.json(result);
    } catch (error) {
      if (error instanceof BriefingAnalyzerError) {
        res.status(safeApiStatus(error.status)).json(error.payload);
        return;
      }
      if (error instanceof ApiServiceError) {
        res.status(safeApiStatus(error.status)).json(error.payload);
        return;
      }
      const detail = error instanceof Error ? error.message : String(error);
      console.error('[server] /api/custom-explanation/generate unexpected error:', detail);
      res.status(500).json({
        errorCode: 'UPSTREAM_ERROR',
        message: '사용자 맞춤 설명 생성 중 서버 오류가 발생했습니다.',
        setupGuide: detail ? `원인: ${detail.slice(0, 220)}` : undefined,
      } satisfies ApiErrorPayload);
    }
  });

  // Catch-all for unmatched /api/* routes so they NEVER fall through to Vite/HTML
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({
      errorCode: 'VALIDATION_ERROR',
      message: '요청하신 API 경로를 찾을 수 없습니다.',
    } satisfies ApiErrorPayload);
  });

  // Dedicated JSON error middleware for all /api/* errors (including multer & JSON parse errors)
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (err instanceof multer.MulterError) {
      const message =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'PDF 파일 크기가 허용 용량(개당 최대 15MB)을 초과했습니다.'
          : err.code === 'LIMIT_FILE_COUNT'
            ? 'PDF 파일은 최대 12개까지 한 번에 첨부할 수 있습니다.'
            : '파일 업로드 처리 중 오류가 발생했습니다.';
      res.status(400).json({
        errorCode: 'VALIDATION_ERROR',
        message,
      } satisfies ApiErrorPayload);
      return;
    }
    if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
      res.status(400).json({
        errorCode: 'VALIDATION_ERROR',
        message: '요청 본문의 JSON 형식이 올바르지 않습니다.',
      } satisfies ApiErrorPayload);
      return;
    }
    if (err instanceof BriefingAnalyzerError) {
      res.status(safeApiStatus(err.status)).json(err.payload);
      return;
    }
    if (err instanceof ApiServiceError) {
      res.status(safeApiStatus(err.status)).json(err.payload);
      return;
    }
    const detail = err instanceof Error ? err.message : String(err);
    console.error('[server] /api middleware error:', detail);
    res.status(500).json({
      errorCode: 'UPSTREAM_ERROR',
      message: '요청을 처리하는 중 서버 오류가 발생했습니다.',
      setupGuide: detail ? `원인: ${detail.slice(0, 220)}` : undefined,
    } satisfies ApiErrorPayload);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  // Final fallback error handler (guarantees JSON for /api/* even if thrown late)
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const detail = err instanceof Error ? err.message : String(err);
    console.error('[server] fallback error:', detail);
    if (res.headersSent) return;
    if (req.path.startsWith('/api')) {
      res.status(500).json({
        errorCode: 'UPSTREAM_ERROR',
        message: 'API 요청 처리 중 예기치 않은 서버 오류가 발생했습니다.',
        setupGuide: detail ? `원인: ${detail.slice(0, 220)}` : undefined,
      } satisfies ApiErrorPayload);
      return;
    }
    res.status(500).type('text/plain; charset=utf-8').send('Internal Server Error');
  });

  const server = app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });

  server.on('error', (err) => {
    console.error('[server] HTTP server listen error:', err);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
