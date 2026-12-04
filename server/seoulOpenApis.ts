import { XMLParser } from 'fast-xml-parser';
import type {
  BriefingSourceStatusItem,
  RedevelopmentProject,
} from '../src/types/redevelopment.ts';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  trimValues: true,
  parseTagValue: false,
});

const CACHE_TTL_MS = 30 * 60 * 1000;
const PAGE_SIZE = 1000;
const REQUEST_TIMEOUT_MS = 6500;

export interface UpisRebuildRecord {
  RPT_MNG_CD: string;
  PRJC_CD: string;
  LOGVM: string;
  RPT_TYPE: string;
  LCLSF: string;
  MCLSF: string;
  SCLSF: string;
  PSTN_NM: string;
  RGN_NM: string;
  AREA_EXS: string;
  AREA_ICDC_CD: string;
  AREA_CHG: string;
  AREA_CHG_AFTR: string;
  DCSN_ANCMNT_MNG_CD: string;
}

export interface UpisAnnouncementRecord {
  ANCMNT_MNG_CD: string;
  TKCG_INST: string;
  PRJC_CD: string;
  ANCMNT_TYPE: string;
  ANCMNT_NO: string;
  ANCMNT_YMD: string;
  ANCMNT_INST: string;
  TTL: string;
  CN: string;
}

export interface CombinationBiddingRecord {
  BIZ_NO: string;
  ASCT_NM: string;
  TTL: string;
  REG_DAY: string;
  PBANC_YMD: string;
  BID_NM: string;
  BID_EXPRY_DAY: string;
  BID_ATND_QLFC: string;
  SLCTN_MTHD: string;
  ADD_INFO: string;
}

export interface ShRentAptRecord {
  GU_NM: string;
  APT_NM: string;
  APT_TYPE: string;
  APT_CNT: string;
  APT_OPEN_DT: string;
  APT_ADDR: string;
  APT_ZIP: string;
  APT_TEL: string;
}

export interface CollectedSeoulOpenApiData {
  upisRebuild: UpisRebuildRecord[];
  upisAnnouncements: UpisAnnouncementRecord[];
  combinationBiddings: CombinationBiddingRecord[];
  shRentApts: ShRentAptRecord[];
  sourceStatuses: BriefingSourceStatusItem[];
  warnings: string[];
}

interface AnnouncementCache {
  rows: UpisAnnouncementRecord[];
  totalCount: number;
  isComplete: boolean;
  fetchedAt: number;
}

interface ShRentCache {
  rows: ShRentAptRecord[];
  fetchedAt: number;
}

let announcementCache: AnnouncementCache | null = null;
let announcementInFlight: Promise<AnnouncementCache> | null = null;
let shRentCache: ShRentCache | null = null;

function getSeoulApiKey(): string | null {
  const key = (process.env.SEOUL_OPEN_API_KEY || '').trim();
  if (!key || key === 'MY_SEOUL_OPEN_API_KEY') {
    return null;
  }
  return key;
}

function normalizeText(value: string): string {
  return (value || '')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[·ㆍ.,\-_()[\]/'"`]/g, '');
}

function stripHtmlAndEntities(value: string): string {
  if (!value) return '';
  return value
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function strField(obj: Record<string, unknown>, key: string): string {
  const val = obj[key];
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

function normalizeRows<T>(rawRow: unknown): T[] {
  if (!rawRow) return [];
  return Array.isArray(rawRow) ? (rawRow as T[]) : [rawRow as T];
}

class XmlApiError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

async function fetchXmlService(
  serviceName: string,
  url: string
): Promise<{ totalCount: number; rows: Record<string, unknown>[] }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });
    const rawXml = await response.text();

    if (!response.ok) {
      throw new XmlApiError('HTTP_ERROR', `${serviceName} HTTP 오류 (${response.status})`);
    }

    const trimmed = rawXml.trim();
    if (!trimmed.startsWith('<')) {
      throw new XmlApiError('INVALID_XML', `${serviceName} 응답이 올바른 XML 형식이 아닙니다.`);
    }

    const parsed = xmlParser.parse(trimmed) as Record<string, unknown>;
    const rootBlock = parsed[serviceName] as Record<string, unknown> | undefined;
    const topResult = parsed.RESULT as Record<string, unknown> | undefined;
    const resultBlock = (rootBlock?.RESULT as Record<string, unknown> | undefined) || topResult;

    const code = resultBlock ? strField(resultBlock, 'CODE') : '';
    const message = resultBlock ? strField(resultBlock, 'MESSAGE') : '';

    if (code && code !== 'INFO-000') {
      if (code === 'INFO-200') {
        return { totalCount: 0, rows: [] };
      }
      if (code === 'INFO-100') {
        throw new XmlApiError('INFO-100', '서울시 Open API 인증키가 유효하지 않습니다.');
      }
      throw new XmlApiError(code, `${serviceName} API 오류 (${code}): ${message || '조회 실패'}`);
    }

    if (!rootBlock) {
      throw new XmlApiError('INVALID_XML', `${serviceName} 응답 본문이 비어 있습니다.`);
    }

    const totalCount = Number(rootBlock.list_total_count) || 0;
    const rows = normalizeRows<Record<string, unknown>>(rootBlock.row);
    return { totalCount, rows };
  } catch (error) {
    if (error instanceof XmlApiError) {
      throw error;
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw new XmlApiError('TIMEOUT', `${serviceName} API 응답 시간이 초과되었습니다.`);
    }
    throw new XmlApiError('NETWORK', `${serviceName} API 호출 중 네트워크 오류가 발생했습니다.`);
  } finally {
    clearTimeout(timer);
  }
}

function deriveSearchTokens(project: RedevelopmentProject): {
  coreNames: string[];
  dongKeywords: string[];
  district: string;
} {
  const rawName = project.officialName.trim();
  const stripped = rawName
    .replace(
      /(주택재개발|주택재건축|도시정비형재개발|도시환경정비|재개발|재건축|가로주택|소규모재건축|정비사업조합|정비사업|정비구역|촉진구역|사업지구|지구|구역|아파트|단지)/g,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();

  const candidates = new Set<string>();
  if (rawName.length >= 2) candidates.add(rawName);
  if (stripped.length >= 2) candidates.add(stripped);

  // Also add first meaningful chunk before space/parens (e.g. "장위6" or "반포주공1단지")
  const firstWord = rawName.split(/[\s(]/)[0]?.trim();
  if (firstWord && firstWord.length >= 2) candidates.add(firstWord);
  const compactStripped = stripped.replace(/\s+/g, '');
  if (compactStripped.length >= 2) candidates.add(compactStripped);

  // Add "제N" / without-"제" variants (e.g., "장위6" <-> "장위제6")
  for (const base of Array.from(candidates)) {
    const matchWithJe = base.match(/^([가-힣]+?)\s*제(\d+)$/);
    const matchNoJe = base.match(/^([가-힣]+?)\s*(\d+)$/);
    if (matchWithJe) {
      candidates.add(`${matchWithJe[1]}${matchWithJe[2]}`);
      candidates.add(`${matchWithJe[1]}제${matchWithJe[2]}`);
    } else if (matchNoJe) {
      candidates.add(`${matchNoJe[1]}제${matchNoJe[2]}`);
    }
  }

  // Extract dong name from jibunAddress or roadAddress
  const dongSet = new Set<string>();
  const addrSource = `${project.jibunAddress} ${project.roadAddress} ${project.address}`;
  const dongMatches = addrSource.match(/[가-힣0-9]+(?:동|가|로)\b/g);
  if (dongMatches) {
    for (const d of dongMatches) {
      if (d.length >= 2 && d !== '서울특별시') {
        dongSet.add(d);
      }
    }
  }

  return {
    coreNames: Array.from(candidates).slice(0, 6),
    dongKeywords: Array.from(dongSet).slice(0, 3),
    district: project.district.trim(),
  };
}

function isSameDistrictOrUnspecified(text: string, projectDistrict: string): boolean {
  if (!projectDistrict) return true;
  if (text.includes(projectDistrict)) return true;
  const seoulDistricts = [
    '강남구', '강동구', '강북구', '강서구', '관악구', '광진구', '구로구', '금천구',
    '노원구', '도봉구', '동대문구', '동작구', '마포구', '서대문구', '서초구', '성동구',
    '성북구', '송파구', '양천구', '영등포구', '용산구', '은평구', '종로구', '중구', '중랑구',
  ];
  const mentionedOther = seoulDistricts.some((d) => d !== projectDistrict && text.includes(d));
  return !mentionedOther;
}

function includesWithDigitBoundary(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  if (!/\d$/.test(needle)) {
    return haystack.includes(needle);
  }
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`${escaped}(?:[^0-9]|$)`).test(haystack);
}

function matchesProjectCore(
  candidateText: string,
  project: RedevelopmentProject,
  coreNames: string[]
): boolean {
  const normCandidate = normalizeText(candidateText);
  if (!normCandidate) return false;
  const normOfficial = normalizeText(project.officialName);
  if (normOfficial.length >= 2 && includesWithDigitBoundary(normCandidate, normOfficial)) {
    return true;
  }
  for (const core of coreNames) {
    const normCore = normalizeText(core);
    if (normCore.length >= 3 && includesWithDigitBoundary(normCandidate, normCore)) {
      return true;
    }
    if (normCore.length === 2 && normCandidate === normCore) {
      return true;
    }
  }
  return false;
}

async function fetchUpisRebuildMatched(
  apiKey: string,
  project: RedevelopmentProject,
  coreNames: string[],
  dongKeywords: string[]
): Promise<{ rows: UpisRebuildRecord[]; status: BriefingSourceStatusItem }> {
  const seen = new Map<string, UpisRebuildRecord>();
  const queries: Array<{ logvm: string; pstnNm: string; rgnNm: string }> = [];

  for (const name of coreNames.slice(0, 3)) {
    queries.push({ logvm: '%20', pstnNm: '%20', rgnNm: encodeURIComponent(name) });
  }
  if (project.district && dongKeywords[0]) {
    queries.push({
      logvm: encodeURIComponent(project.district),
      pstnNm: encodeURIComponent(dongKeywords[0]),
      rgnNm: '%20',
    });
  }

  let anySuccess = false;
  let lastError: XmlApiError | null = null;

  for (const q of queries) {
    try {
      const firstUrl = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(apiKey)}/xml/upisRebuild/1/${PAGE_SIZE}/${q.logvm}/%20/%20/%20/%20/${q.pstnNm}/${q.rgnNm}/`;
      const firstPage = await fetchXmlService('upisRebuild', firstUrl);
      anySuccess = true;

      const allRaw = [...firstPage.rows];
      for (let start = PAGE_SIZE + 1; start <= firstPage.totalCount; start += PAGE_SIZE) {
        const end = Math.min(start + PAGE_SIZE - 1, firstPage.totalCount);
        const pageUrl = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(apiKey)}/xml/upisRebuild/${start}/${end}/${q.logvm}/%20/%20/%20/%20/${q.pstnNm}/${q.rgnNm}/`;
        const page = await fetchXmlService('upisRebuild', pageUrl);
        allRaw.push(...page.rows);
      }

      for (const r of allRaw) {
        const rec: UpisRebuildRecord = {
          RPT_MNG_CD: strField(r, 'RPT_MNG_CD'),
          PRJC_CD: strField(r, 'PRJC_CD'),
          LOGVM: strField(r, 'LOGVM'),
          RPT_TYPE: strField(r, 'RPT_TYPE'),
          LCLSF: strField(r, 'LCLSF'),
          MCLSF: strField(r, 'MCLSF'),
          SCLSF: strField(r, 'SCLSF'),
          PSTN_NM: strField(r, 'PSTN_NM'),
          RGN_NM: strField(r, 'RGN_NM'),
          AREA_EXS: strField(r, 'AREA_EXS'),
          AREA_ICDC_CD: strField(r, 'AREA_ICDC_CD'),
          AREA_CHG: strField(r, 'AREA_CHG'),
          AREA_CHG_AFTR: strField(r, 'AREA_CHG_AFTR'),
          DCSN_ANCMNT_MNG_CD: strField(r, 'DCSN_ANCMNT_MNG_CD'),
        };

        const combinedPlace = `${rec.LOGVM} ${rec.PSTN_NM}`;
        if (!isSameDistrictOrUnspecified(combinedPlace, project.district)) continue;

        const nameMatches = matchesProjectCore(rec.RGN_NM, project, coreNames);
        const jibunNorm = normalizeText(project.jibunAddress);
        const pstnNorm = normalizeText(rec.PSTN_NM);
        const addrMatches =
          jibunNorm.length >= 4 && pstnNorm.length >= 4 &&
          (pstnNorm.includes(jibunNorm) || jibunNorm.includes(pstnNorm));

        if (nameMatches || addrMatches) {
          const dedupeKey = rec.RPT_MNG_CD || `${rec.PRJC_CD}-${rec.RGN_NM}-${rec.RPT_TYPE}`;
          seen.set(dedupeKey, rec);
        }
      }
    } catch (err) {
      if (err instanceof XmlApiError) {
        lastError = err;
        if (err.code === 'INFO-100') break;
      }
    }
  }

  const rows = Array.from(seen.values());
  if (!anySuccess && lastError) {
    return {
      rows: [],
      status: {
        id: 'api-upisRebuild',
        name: '서울시 도시계획(정비구역) 지정현황 (upisRebuild)',
        category: 'seoul_api',
        status: lastError.code === 'INFO-100' ? 'missing_key' : 'error',
        recordCount: 0,
        note: lastError.message,
      },
    };
  }

  return {
    rows,
    status: {
      id: 'api-upisRebuild',
      name: '서울시 도시계획(정비구역) 지정현황 (upisRebuild)',
      category: 'seoul_api',
      status: rows.length > 0 ? 'loaded' : 'empty',
      recordCount: rows.length,
      note:
        rows.length > 0
          ? `해당 정비구역 지정·변경 이력 ${rows.length}건 확인`
          : '동일 구역명·소재지와 일치하는 도시계획 구역 이력이 조회되지 않았습니다.',
    },
  };
}

async function ensureAnnouncementCache(apiKey: string): Promise<AnnouncementCache> {
  if (announcementCache && Date.now() - announcementCache.fetchedAt < CACHE_TTL_MS && announcementCache.isComplete) {
    return announcementCache;
  }
  if (announcementInFlight) {
    return announcementInFlight;
  }

  announcementInFlight = (async () => {
    const startTime = Date.now();
    const firstUrl = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(apiKey)}/xml/upisAnnouncement/1/${PAGE_SIZE}/`;
    const firstPage = await fetchXmlService('upisAnnouncement', firstUrl);
    const totalCount = firstPage.totalCount;

    const mapRow = (r: Record<string, unknown>): UpisAnnouncementRecord => ({
      ANCMNT_MNG_CD: strField(r, 'ANCMNT_MNG_CD'),
      TKCG_INST: strField(r, 'TKCG_INST'),
      PRJC_CD: strField(r, 'PRJC_CD'),
      ANCMNT_TYPE: strField(r, 'ANCMNT_TYPE'),
      ANCMNT_NO: strField(r, 'ANCMNT_NO'),
      ANCMNT_YMD: strField(r, 'ANCMNT_YMD'),
      ANCMNT_INST: strField(r, 'ANCMNT_INST'),
      TTL: strField(r, 'TTL'),
      CN: strField(r, 'CN'),
    });

    const collected: UpisAnnouncementRecord[] = firstPage.rows.map(mapRow);
    const ranges: Array<[number, number]> = [];
    for (let start = PAGE_SIZE + 1; start <= totalCount; start += PAGE_SIZE) {
      ranges.push([start, Math.min(start + PAGE_SIZE - 1, totalCount)]);
    }

    let isComplete = true;
    const BATCH_SIZE = 6;
    for (let i = 0; i < ranges.length; i += BATCH_SIZE) {
      if (Date.now() - startTime > 7500) {
        isComplete = false;
        break;
      }
      const batch = ranges.slice(i, i + BATCH_SIZE);
      const batchResults = await Promise.allSettled(
        batch.map(([s, e]) =>
          fetchXmlService(
            'upisAnnouncement',
            `http://openapi.seoul.go.kr:8088/${encodeURIComponent(apiKey)}/xml/upisAnnouncement/${s}/${e}/`
          )
        )
      );
      for (const res of batchResults) {
        if (res.status === 'fulfilled') {
          collected.push(...res.value.rows.map(mapRow));
        } else {
          isComplete = false;
        }
      }
    }

    const result: AnnouncementCache = {
      rows: collected,
      totalCount,
      isComplete,
      fetchedAt: Date.now(),
    };
    announcementCache = result;
    return result;
  })();

  try {
    return await announcementInFlight;
  } finally {
    announcementInFlight = null;
  }
}

async function fetchUpisAnnouncementsMatched(
  apiKey: string,
  project: RedevelopmentProject,
  coreNames: string[],
  dongKeywords: string[],
  rebuildRows: UpisRebuildRecord[]
): Promise<{ rows: UpisAnnouncementRecord[]; status: BriefingSourceStatusItem }> {
  try {
    const cache = await ensureAnnouncementCache(apiKey);
    const projectCodes = new Set(rebuildRows.map((r) => r.PRJC_CD).filter(Boolean));
    const noticeCodes = new Set(rebuildRows.map((r) => r.DCSN_ANCMNT_MNG_CD).filter(Boolean));

    const matched: UpisAnnouncementRecord[] = [];
    const seen = new Set<string>();

    for (const rec of cache.rows) {
      const codeMatch =
        (rec.PRJC_CD && projectCodes.has(rec.PRJC_CD)) ||
        (rec.ANCMNT_MNG_CD && noticeCodes.has(rec.ANCMNT_MNG_CD));

      const combinedText = `${rec.TTL} ${rec.CN}`;
      const locationContext = `${rec.ANCMNT_INST} ${rec.TKCG_INST} ${rec.TTL} ${rec.CN}`;
      const districtOk = isSameDistrictOrUnspecified(locationContext, project.district);
      const hasDistrictOrDong =
        (project.district && locationContext.includes(project.district)) ||
        dongKeywords.some((d) => locationContext.includes(d));

      const textMatch =
        districtOk &&
        hasDistrictOrDong &&
        matchesProjectCore(combinedText, project, coreNames);

      if (codeMatch || textMatch) {
        const dedupeKey = rec.ANCMNT_MNG_CD || `${rec.ANCMNT_NO}-${rec.ANCMNT_YMD}-${rec.TTL}`;
        if (!seen.has(dedupeKey)) {
          seen.add(dedupeKey);
          matched.push(rec);
        }
      }
    }

    matched.sort((a, b) => (b.ANCMNT_YMD || '').localeCompare(a.ANCMNT_YMD || ''));

    return {
      rows: matched,
      status: {
        id: 'api-upisAnnouncement',
        name: '서울시 도시계획 고시·공고 정보 (upisAnnouncement)',
        category: 'seoul_api',
        status: cache.isComplete ? (matched.length > 0 ? 'loaded' : 'empty') : 'partial',
        recordCount: matched.length,
        note: cache.isComplete
          ? `전체 ${cache.totalCount.toLocaleString()}건 중 본 사업 관련 고시·공고 ${matched.length}건 선별`
          : `전체 ${cache.totalCount.toLocaleString()}건 중 최근 ${cache.rows.length.toLocaleString()}건 조회 완료 · ${matched.length}건 선별`,
      },
    };
  } catch (err) {
    const message = err instanceof XmlApiError ? err.message : '고시·공고 API 조회 실패';
    const isAuth = err instanceof XmlApiError && err.code === 'INFO-100';
    return {
      rows: [],
      status: {
        id: 'api-upisAnnouncement',
        name: '서울시 도시계획 고시·공고 정보 (upisAnnouncement)',
        category: 'seoul_api',
        status: isAuth ? 'missing_key' : 'error',
        recordCount: 0,
        note: message,
      },
    };
  }
}

async function fetchCombinationBiddingsMatched(
  apiKey: string,
  project: RedevelopmentProject,
  coreNames: string[]
): Promise<{ rows: CombinationBiddingRecord[]; status: BriefingSourceStatusItem }> {
  const seen = new Map<string, CombinationBiddingRecord>();
  const queries: Array<{ bizNo: string; asctNm: string }> = [];

  if (project.id && /^\d+-\d+$/.test(project.id)) {
    queries.push({ bizNo: encodeURIComponent(project.id), asctNm: '%20' });
  }
  for (const name of coreNames.slice(0, 5)) {
    queries.push({ bizNo: '%20', asctNm: encodeURIComponent(name) });
  }

  let anySuccess = false;
  let lastError: XmlApiError | null = null;

  for (const q of queries) {
    try {
      const firstUrl = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(apiKey)}/xml/ListCombinationBidding/1/${PAGE_SIZE}/${q.bizNo}/${q.asctNm}/`;
      const firstPage = await fetchXmlService('ListCombinationBidding', firstUrl);
      anySuccess = true;

      const allRaw = [...firstPage.rows];
      for (let start = PAGE_SIZE + 1; start <= firstPage.totalCount; start += PAGE_SIZE) {
        const end = Math.min(start + PAGE_SIZE - 1, firstPage.totalCount);
        const pageUrl = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(apiKey)}/xml/ListCombinationBidding/${start}/${end}/${q.bizNo}/${q.asctNm}/`;
        const page = await fetchXmlService('ListCombinationBidding', pageUrl);
        allRaw.push(...page.rows);
      }

      for (const r of allRaw) {
        const rec: CombinationBiddingRecord = {
          BIZ_NO: strField(r, 'BIZ_NO'),
          ASCT_NM: strField(r, 'ASCT_NM'),
          TTL: strField(r, 'TTL'),
          REG_DAY: strField(r, 'REG_DAY'),
          PBANC_YMD: strField(r, 'PBANC_YMD'),
          BID_NM: strField(r, 'BID_NM'),
          BID_EXPRY_DAY: strField(r, 'BID_EXPRY_DAY'),
          BID_ATND_QLFC: stripHtmlAndEntities(strField(r, 'BID_ATND_QLFC')).slice(0, 1200),
          SLCTN_MTHD: stripHtmlAndEntities(strField(r, 'SLCTN_MTHD')).slice(0, 400),
          ADD_INFO: stripHtmlAndEntities(strField(r, 'ADD_INFO')).slice(0, 800),
        };

        const exactBizNo = project.id && rec.BIZ_NO && rec.BIZ_NO === project.id;
        const textContext = `${rec.ASCT_NM} ${rec.TTL} ${rec.BID_NM}`;
        const districtOk = isSameDistrictOrUnspecified(
          `${rec.ASCT_NM} ${rec.TTL} ${rec.ADD_INFO}`,
          project.district
        );
        const nameMatch = districtOk && matchesProjectCore(textContext, project, coreNames);

        if (exactBizNo || nameMatch) {
          const dedupeKey = `${rec.BIZ_NO}-${rec.TTL}-${rec.REG_DAY}`;
          seen.set(dedupeKey, rec);
        }
      }
    } catch (err) {
      if (err instanceof XmlApiError) {
        lastError = err;
        if (err.code === 'INFO-100') break;
      }
    }
  }

  const rows = Array.from(seen.values()).sort((a, b) => {
    const dateA = a.PBANC_YMD || a.REG_DAY || '';
    const dateB = b.PBANC_YMD || b.REG_DAY || '';
    return dateB.localeCompare(dateA);
  });

  if (!anySuccess && lastError) {
    return {
      rows: [],
      status: {
        id: 'api-ListCombinationBidding',
        name: '서울시 정비사업 조합 입찰공고 현황 (ListCombinationBidding)',
        category: 'seoul_api',
        status: lastError.code === 'INFO-100' ? 'missing_key' : 'error',
        recordCount: 0,
        note: lastError.message,
      },
    };
  }

  return {
    rows,
    status: {
      id: 'api-ListCombinationBidding',
      name: '서울시 정비사업 조합 입찰공고 현황 (ListCombinationBidding)',
      category: 'seoul_api',
      status: rows.length > 0 ? 'loaded' : 'empty',
      recordCount: rows.length,
      note:
        rows.length > 0
          ? `해당 조합·사업 입찰공고 ${rows.length}건 확인`
          : '동일 조합 또는 사업명과 일치하는 입찰공고가 조회되지 않았습니다.',
    },
  };
}

async function fetchShRentAptMatched(
  apiKey: string,
  project: RedevelopmentProject,
  coreNames: string[]
): Promise<{ rows: ShRentAptRecord[]; status: BriefingSourceStatusItem }> {
  try {
    let allRows: ShRentAptRecord[] = [];
    if (shRentCache && Date.now() - shRentCache.fetchedAt < CACHE_TTL_MS) {
      allRows = shRentCache.rows;
    } else {
      const firstUrl = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(apiKey)}/xml/SearchSHRentApt/1/${PAGE_SIZE}/`;
      const firstPage = await fetchXmlService('SearchSHRentApt', firstUrl);
      const raw = [...firstPage.rows];
      for (let start = PAGE_SIZE + 1; start <= firstPage.totalCount; start += PAGE_SIZE) {
        const end = Math.min(start + PAGE_SIZE - 1, firstPage.totalCount);
        const page = await fetchXmlService(
          'SearchSHRentApt',
          `http://openapi.seoul.go.kr:8088/${encodeURIComponent(apiKey)}/xml/SearchSHRentApt/${start}/${end}/`
        );
        raw.push(...page.rows);
      }

      allRows = raw.map((r) => ({
        GU_NM: strField(r, 'GU_NM'),
        APT_NM: strField(r, 'APT_NM'),
        APT_TYPE: strField(r, 'APT_TYPE'),
        APT_CNT: strField(r, 'APT_CNT'),
        APT_OPEN_DT: strField(r, 'APT_OPEN_DT'),
        APT_ADDR: strField(r, 'APT_ADDR'),
        APT_ZIP: strField(r, 'APT_ZIP'),
        APT_TEL: strField(r, 'APT_TEL'),
      }));
      shRentCache = { rows: allRows, fetchedAt: Date.now() };
    }

    const normJibun = normalizeText(project.jibunAddress);
    const normRoad = normalizeText(project.roadAddress);

    const matched = allRows.filter((rec) => {
      if (project.district && rec.GU_NM && rec.GU_NM !== project.district) {
        return false;
      }
      if (matchesProjectCore(rec.APT_NM, project, coreNames)) {
        return true;
      }
      const normAddr = normalizeText(rec.APT_ADDR);
      if (
        (normJibun.length >= 5 && normAddr.includes(normJibun)) ||
        (normRoad.length >= 5 && normAddr.includes(normRoad))
      ) {
        return true;
      }
      return false;
    });

    return {
      rows: matched,
      status: {
        id: 'api-SearchSHRentApt',
        name: '서울주택도시공사(SH) 임대아파트 현황 (SearchSHRentApt)',
        category: 'seoul_api',
        status: matched.length > 0 ? 'loaded' : 'empty',
        recordCount: matched.length,
        note:
          matched.length > 0
            ? `동일 자치구·단지명/소재지 일치 SH 임대단지 ${matched.length}건 확인`
            : '해당 사업지명·주소와 일치하는 SH 임대아파트 단지가 조회되지 않았습니다.',
      },
    };
  } catch (err) {
    const message = err instanceof XmlApiError ? err.message : 'SH 임대아파트 API 조회 실패';
    const isAuth = err instanceof XmlApiError && err.code === 'INFO-100';
    return {
      rows: [],
      status: {
        id: 'api-SearchSHRentApt',
        name: '서울주택도시공사(SH) 임대아파트 현황 (SearchSHRentApt)',
        category: 'seoul_api',
        status: isAuth ? 'missing_key' : 'error',
        recordCount: 0,
        note: message,
      },
    };
  }
}

export async function collectSeoulOpenApiData(
  project: RedevelopmentProject
): Promise<CollectedSeoulOpenApiData> {
  const apiKey = getSeoulApiKey();
  if (!apiKey) {
    const missingNote =
      '서버 환경변수 SEOUL_OPEN_API_KEY가 설정되지 않아 서울시 Open API를 조회할 수 없습니다.';
    return {
      upisRebuild: [],
      upisAnnouncements: [],
      combinationBiddings: [],
      shRentApts: [],
      warnings: [missingNote],
      sourceStatuses: [
        {
          id: 'api-upisRebuild',
          name: '서울시 도시계획(정비구역) 지정현황 (upisRebuild)',
          category: 'seoul_api',
          status: 'missing_key',
          recordCount: 0,
          note: missingNote,
        },
        {
          id: 'api-upisAnnouncement',
          name: '서울시 도시계획 고시·공고 정보 (upisAnnouncement)',
          category: 'seoul_api',
          status: 'missing_key',
          recordCount: 0,
          note: missingNote,
        },
        {
          id: 'api-ListCombinationBidding',
          name: '서울시 정비사업 조합 입찰공고 현황 (ListCombinationBidding)',
          category: 'seoul_api',
          status: 'missing_key',
          recordCount: 0,
          note: missingNote,
        },
        {
          id: 'api-SearchSHRentApt',
          name: '서울주택도시공사(SH) 임대아파트 현황 (SearchSHRentApt)',
          category: 'seoul_api',
          status: 'missing_key',
          recordCount: 0,
          note: missingNote,
        },
      ],
    };
  }

  const { coreNames, dongKeywords } = deriveSearchTokens(project);

  // Step 1: upisRebuild + ListCombinationBidding + SearchSHRentApt in parallel
  const [rebuildRes, biddingRes, shRentRes] = await Promise.all([
    fetchUpisRebuildMatched(apiKey, project, coreNames, dongKeywords),
    fetchCombinationBiddingsMatched(apiKey, project, coreNames),
    fetchShRentAptMatched(apiKey, project, coreNames),
  ]);

  // Step 2: upisAnnouncement using PRJC_CD / DCSN_ANCMNT_MNG_CD discovered from upisRebuild
  const announcementRes = await fetchUpisAnnouncementsMatched(
    apiKey,
    project,
    coreNames,
    dongKeywords,
    rebuildRes.rows
  );

  const sourceStatuses = [
    rebuildRes.status,
    announcementRes.status,
    biddingRes.status,
    shRentRes.status,
  ];

  const warnings: string[] = [];
  for (const st of sourceStatuses) {
    if (st.status === 'error' || st.status === 'missing_key' || st.status === 'partial') {
      warnings.push(`${st.name}: ${st.note}`);
    }
  }

  return {
    upisRebuild: rebuildRes.rows,
    upisAnnouncements: announcementRes.rows,
    combinationBiddings: biddingRes.rows,
    shRentApts: shRentRes.rows,
    sourceStatuses,
    warnings,
  };
}
