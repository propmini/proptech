import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { BriefingSourceStatusItem, UserType } from '../src/types/redevelopment.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ASSETS_DIR = path.resolve(__dirname, '..', 'public', 'assets', 'aistudio');

interface ReferenceDocConfig {
  id: string;
  displayName: string;
  fileName: string;
  kind: 'txt' | 'pdf';
  roleDescription: string;
}

const REFERENCE_DOCS: ReferenceDocConfig[] = [
  {
    id: 'ref-core-guide',
    displayName: '개발브리핑_핵심자료_통합.txt',
    fileName: '______________4f509077.txt',
    kind: 'txt',
    roleDescription: '정비사업의 일반적 개념 및 추진 절차',
  },
  {
    id: 'ref-urban-redev-act',
    displayName: '도시 및 주거환경정비법.pdf',
    fileName: '_____________6fcab0e2.pdf',
    kind: 'pdf',
    roleDescription: '정비사업의 법적 근거, 권리·의무 및 행정절차',
  },
  {
    id: 'ref-ethics-contract',
    displayName: '조합임원의 윤리규범과 계약업무 처리 시 유의사항.pdf',
    fileName: '___________________________192b7057.pdf',
    kind: 'pdf',
    roleDescription: '조합 운영, 윤리규범 및 시공자·용역 계약 업무',
  },
  {
    id: 'ref-land-comp-rule',
    displayName: '토지보상법 시행규칙.pdf',
    fileName: '___________9bc97fd4.pdf',
    kind: 'pdf',
    roleDescription: '토지·건축물·주거이전비·영업손실 등 보상 기준과 요건',
  },
  {
    id: 'ref-execution-flowchart',
    displayName: '재개발 재건축사업 시행절차도.pdf',
    fileName: '________________f90de76f.pdf',
    kind: 'pdf',
    roleDescription: '재개발·재건축 4대 단계(20단계) 시행 절차 및 시공자 선정·법정 기한 도해',
  },
  {
    id: 'ref-maintenance-flowchart',
    displayName: '재개발·재건축 정비사업 절차도.pdf',
    fileName: '_________________259d38c3.pdf',
    kind: 'pdf',
    roleDescription: '재개발·재건축 9단계 절차, 시행방식별 비교·분담금 산식·수용/매도청구 절차 도해',
  },
];

const DIAGRAM_PDF_DIGESTS: Record<string, string> = {
  'ref-execution-flowchart': [
    '[재개발 재건축사업 시행절차도.pdf — 한국부동산원·한국주택정비사업조합협회·한국주택경제]',
    'I. 계획수립단계: (1) 도시·주거환경정비기본방침 수립(법 제3조, 국토부장관 10년마다 수립·5년마다 타당성 검토) → (2) 도시·주거환경정비기본계획 수립(법 제4조~제6조, 10년 단위·5년 검토, 14일 이상 주민공람, 지방의회 60일 이내 의견청취, 도시계획위원회 심의) → (3) 기본계획 확정·고시(법 제7조) → (4) 정비구역 지정(법 제8조~제15조, 30일 이상 주민공람·설명회, 지방의회 60일 이내 의견청취, 도시계획위원회 심의) → (5) 정비계획 결정 및 정비구역 지정·고시(법 제16조). 참고: 재건축 안전진단(법 제12조), 정비계획 입안제안(법 제14조), 행위제한(법 제19조).',
    'II. 시행주체 구성단계: (6) 조합설립추진위원회 구성·승인(법 제31조~제34조, 토지등소유자 과반수 동의·5인 이상 위원, 조합직접설립 시 생략 가능) → (7) 조합설립동의서 징구(법 제35조: 재개발 소유자 3/4 및 면적 1/2 이상, 재건축 동별 과반수·전체 3/4 및 면적 3/4 이상) → (8) 창립총회(법 제32조·영 제27조, 정관 확정·임원·대의원 선임) → (9) 조합설립인가(법 제35조·영 제30조, 인가일로부터 30일 이내 주사무소 등기) → (10) 시공자 선정(법 제29조·영 제24조·계약업무 처리기준 제4장: 선정계획 수립 → 입찰공고 → 현장설명회 → 입찰접수/개찰 → 총회상정업체 결정 → 총회 선정 → 계약체결; 일반/제한/지명경쟁입찰 및 2회 유찰 시 수의계약).',
    'III. 실행계획 수립단계: (11) 건축심의(법 제27조·건축법 제4조) → (12) 사업시행계획인가(법 제50조, 총회 의결, 14일 이상 공람·의견청취[법 제56조], 인가·고시 및 인허가 의제[법 제57조]) → (13) 종전·종후자산평가(법 제74조·제76조, 사업시행계획인가 고시일 기준 감정평가법인 2인 이상 평가) → (14) 토지등소유자 분양신청(법 제72조, 사업시행계획인가 고시일로부터 120일 이내 통지·공고, 통지일로부터 30~60일 이내 신청·20일 범위 내 1회 연장 가능) → (15) 관리처분계획인가 고시(법 제74~79조, 총회 의결, 30일 이상 공람[법 제78조], 시장·군수 등 인가·고시; 사업비 10% 이상 또는 분담금 20% 이상 증액 시 타당성 검증).',
    'IV. 공사 및 완료단계: (16) 이주 및 철거(법 제81조·제87조, 관리처분인가 고시 후 사용·수익 정지, 이주비 지급, 주거이전비·영업손실보상·명도/수용·매도청구 후 철거) → (17) 착공 및 일반분양(주택공급에 관한 규칙 제20조 등, 착공신고·시공보증/분양보증[법 제80조]·입주자모집공고 승인·청약) → (18) 준공인가 및 공사완료 고시(법 제83조) → (19) 토지분할 및 이전고시(법 제84조·제86조, 확정측량·분할·이전고시 다음 날 소유권 취득·등기) → (20) 조합해산 및 청산(법 제89조·제101조, 청산금 정산·해산총회·청산등기). 기타: 매도청구(법 제64조), 토지수용(법 제63·65조), 정보공개(법 제124조), 회계감사(법 제112조).',
  ].join('\n'),
  'ref-maintenance-flowchart': [
    '[재개발·재건축 정비사업 절차도.pdf — 한국부동산원(Korea Real Estate Board)]',
    'I. 계획수립 및 정비구역 지정: 1. 기본계획 수립(법 제3~7조: 10년 단위·5년 검토, 주민공람 14일 이상, 지방의회 의견청취 60일 이내) → 2. 조합설립추진위원회 구성(법 제31~34조: 과반수 동의, 5인 이상 위원, 주민총회·운영규정) → 3. 정비구역 지정(법 제8~16조: 기초조사·정보공개·주민설명회·공람 30일 이상·의회 의견청취 60일·심의·고시). 참고: 재건축 진단(구 안전진단, 법 제12~13조, 주택단지 10% 이상 요청 시 착수·현지조사 생략 등 2025.6.4. 개편).',
    'II. 사업시행: 4. 조합의 설립(법 제35~36조·영 제27조: 동의서 징구 → 창립총회 → 설립인가 → 30일 내 등기; 조합 의사결정: 총회·대의원회·이사회·전자적 의결·온라인총회) → 5. 시공자 선정(법 제29조·영 제24조: 선정계획 → 입찰공고 → 현장설명회 → 입찰접수 → 합동홍보설명회 → 총회 → 계약) → 6. 사업시행계획 인가(법 제50~57조: 통합심의[법 제50조의2]·총회 의결·주민공람 14일 이상·인가·고시) → 7. 관리처분계획 인가 등(법 제72~79조: 감정평가 → 분양신청 통지[120일 내] 및 신청[30~60일, 20일 연장] → 관리처분계획서 작성 → 총회 의결 → 공람 30일 이상 → 인가·고시 → 타당성 검증 및 공사비 검증[법 제78조, 제29조의2]).',
    'III. 공사 및 완료: 8. 착공 및 일반분양(사용·수익 정지, 이주·철거 및 세입자 주거이전비·이사비·영업손실보상, 동·호수 추첨·분양계약, 착공·일반분양) → 9. 사업완료(법 제83~89조: 준공인가 및 공사완료 고시 → 입주개시 → 확정측량·토지분할 → 이전고시 → 등기촉탁 → 청산금 징수·지급 → 조합 해산 및 청산[해산 후 3주 내 등기]).',
    '시행방식별 비교 및 주요 공식: (1) 조합방식(재개발·재건축) vs 공공시행자방식(LH·SH 등, 추진위·조합 불필요 또는 주민대표회의) vs 지정개발자(신탁방식, 토지등소유자 1/3 이상 신탁 등). (2) 분담금 산정: 권리가액 = 종전자산평가액 × 비례율, 비례율 = (종후자산총액 - 총사업비) ÷ 종전자산총액 × 100%, 조합원 분담금(청산금) = 분양가격 - 권리가액. (3) 매도청구(재건축, 법 제64조: 조합설립 미동의자·분양미신청자 등) vs 수용절차(재개발, 법 제63·65조: 공익사업 토지보상법 준용·현금청산 협의/재결). (4) 조합실태점검(법 제113조) 및 정보공개(법 제124조: 작성·변경 후 15일 이내 공개).',
  ].join('\n'),
};

interface PageChunk {
  pageNumber: number;
  text: string;
}

interface LoadedReferenceDoc {
  config: ReferenceDocConfig;
  readable: boolean;
  errorMessage?: string;
  pageCount: number;
  pages: PageChunk[];
  rawText: string;
  revisionNote: string;
}

let cachedIndexPromise: Promise<LoadedReferenceDoc[]> | null = null;

function resolveAssetPath(fileName: string): string {
  const safeBase = path.basename(fileName);
  const resolved = path.resolve(ASSETS_DIR, safeBase);
  const allowedPrefix = ASSETS_DIR.endsWith(path.sep) ? ASSETS_DIR : `${ASSETS_DIR}${path.sep}`;
  if (!resolved.startsWith(allowedPrefix)) {
    throw new Error(`허용된 자료 경로를 벗어난 파일 접근입니다: ${safeBase}`);
  }
  return resolved;
}

async function extractPdfPages(filePath: string): Promise<PageChunk[]> {
  const buffer = await fs.readFile(filePath);
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    verbosity: 0,
  });
  const pdf = await loadingTask.promise;
  try {
    const pages: PageChunk[] = [];
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter((s) => s.length > 0);
      const text = strings.join(' ').replace(/\s+/g, ' ').trim();
      if (text) {
        pages.push({ pageNumber: pageNum, text });
      }
    }
    return pages;
  } finally {
    await pdf.cleanup();
    await loadingTask.destroy();
  }
}

function detectRevisionNote(docId: string, firstPagesText: string): string {
  if (docId === 'ref-urban-redev-act') {
    const match = firstPagesText.match(/\[시행\s*([^\]]+)\]\s*\[([^\]]+)\]/);
    return match ? `시행일 ${match[1].trim()} (${match[2].trim()})` : '시행일 정보 본문 확인 필요';
  }
  if (docId === 'ref-land-comp-rule') {
    const match = firstPagesText.match(/\[시행\s*([^\]]+)\]\s*\[([^\]]+)\]/);
    const revMatch = firstPagesText.match(/개정\s*20\d{2}\.\s*\d{1,2}\.\s*\d{1,2}\.?/);
    if (match) return `시행일 ${match[1].trim()} (${match[2].trim()})`;
    if (revMatch) return revMatch[0];
    return '시행·개정 정보 본문 확인 필요';
  }
  if (docId === 'ref-ethics-contract') {
    return '한국부동산원 발간 안내서 (2021.12 기준 — 현행 도시정비법 개정사항과 대조 필요)';
  }
  return '정비사업 개념·절차 통합 참고자료';
}

async function loadAllReferenceDocs(): Promise<LoadedReferenceDoc[]> {
  const results = await Promise.all(
    REFERENCE_DOCS.map(async (config): Promise<LoadedReferenceDoc> => {
      try {
        const filePath = resolveAssetPath(config.fileName);
        if (config.kind === 'txt') {
          const rawText = await fs.readFile(filePath, 'utf-8');
          const sections = rawText
            .split(/(?=^#\s+\[)/m)
            .map((s) => s.trim())
            .filter(Boolean);
          const pages: PageChunk[] = sections.map((sec, idx) => ({
            pageNumber: idx + 1,
            text: sec,
          }));
          return {
            config,
            readable: rawText.trim().length > 0,
            pageCount: pages.length,
            pages,
            rawText,
            revisionNote: detectRevisionNote(config.id, rawText.slice(0, 600)),
          };
        }

        const buffer = await fs.readFile(filePath);
        const header = buffer.subarray(0, 5).toString('ascii');
        if (header !== '%PDF-') {
          throw new Error('올바른 PDF 파일 형식이 아닙니다.');
        }

        const pages = await extractPdfPages(filePath);
        const diagramDigest = DIAGRAM_PDF_DIGESTS[config.id];

        if (pages.length === 0 && diagramDigest) {
          return {
            config,
            readable: true,
            pageCount: 1,
            pages: [{ pageNumber: 1, text: diagramDigest }],
            rawText: diagramDigest,
            revisionNote: '도해형 절차도 PDF 확인 및 단계·기한 구조 반영',
          };
        }

        const firstText = pages
          .slice(0, 3)
          .map((p) => p.text)
          .join(' ');
        return {
          config,
          readable: pages.length > 0,
          pageCount: pages.length,
          pages,
          rawText: '',
          revisionNote: detectRevisionNote(config.id, firstText),
        };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : '파일을 읽을 수 없습니다.';
        return {
          config,
          readable: false,
          errorMessage: message,
          pageCount: 0,
          pages: [],
          rawText: '',
          revisionNote: '파일 읽기 실패',
        };
      }
    })
  );

  return results;
}

export async function getReferenceIndex(): Promise<LoadedReferenceDoc[]> {
  if (!cachedIndexPromise) {
    cachedIndexPromise = loadAllReferenceDocs();
  }
  return cachedIndexPromise;
}

function getKeywordsForContext(params: {
  userType: UserType;
  projectType: string;
  stage: string;
  hasBiddingRecords: boolean;
}): { keywords: string[]; docWeights: Record<string, number> } {
  const keywords = new Set<string>([
    '정비구역',
    '정비계획',
    '추진위원회',
    '조합설립',
    '사업시행계획',
    '관리처분계획',
    '분양신청',
    '고시',
    '공람',
    '총회',
    '부칙',
    '경과조치',
    '적용례',
  ]);

  const docWeights: Record<string, number> = {
    'ref-core-guide': 1,
    'ref-urban-redev-act': 1.2,
    'ref-ethics-contract': params.hasBiddingRecords ? 1.0 : 0.7,
    'ref-land-comp-rule': 0.8,
  };

  if (params.projectType.includes('재건축')) {
    keywords.add('재건축');
    keywords.add('안전진단');
    keywords.add('매도청구');
  } else if (params.projectType.includes('재개발')) {
    keywords.add('재개발');
    keywords.add('수용');
    keywords.add('임대주택');
  } else if (params.projectType.includes('소규모') || params.projectType.includes('가로주택')) {
    keywords.add('소규모');
    keywords.add('신탁');
    keywords.add('공공');
  }

  if (params.stage) {
    for (const token of params.stage.split(/\s+/)) {
      if (token.trim().length >= 2) keywords.add(token.trim());
    }
  }

  switch (params.userType) {
    case '소유자':
      [
        '토지등소유자',
        '동의',
        '조합원',
        '분양신청',
        '현금청산',
        '매도청구',
        '수용',
        '종전자산',
        '보상',
      ].forEach((k) => keywords.add(k));
      docWeights['ref-land-comp-rule'] = 1.0;
      break;
    case '조합원':
      [
        '조합원',
        '분양신청',
        '종전자산',
        '종후자산',
        '분담금',
        '청산금',
        '관리처분',
        '투기과열지구',
        '지위양도',
        '현금청산',
        '총회',
      ].forEach((k) => keywords.add(k));
      break;
    case '주거용 세입자':
      [
        '세입자',
        '주거이전비',
        '이사비',
        '임대주택',
        '이주대책',
        '임시거주시설',
        '공람공고',
        '보상',
        '명도',
      ].forEach((k) => keywords.add(k));
      docWeights['ref-land-comp-rule'] = 1.5;
      break;
    case '상가·영업 세입자':
      [
        '영업손실',
        '휴업보상',
        '영업보상',
        '상가',
        '세입자',
        '폐업',
        '이전비',
        '사업인정고시',
        '임대차',
        '보상',
      ].forEach((k) => keywords.add(k));
      docWeights['ref-land-comp-rule'] = 1.6;
      break;
    case '조합 운영자':
      [
        '조합임원',
        '윤리',
        '계약',
        '시공자',
        '선정',
        '일반경쟁입찰',
        '정보공개',
        '대의원회',
        '총회',
        '벌칙',
        '금품',
        '해임',
      ].forEach((k) => keywords.add(k));
      docWeights['ref-ethics-contract'] = 1.6;
      break;
  }

  return { keywords: Array.from(keywords), docWeights };
}

function scorePage(text: string, keywords: string[]): number {
  let score = 0;
  for (const kw of keywords) {
    if (text.includes(kw)) {
      score += 1;
    }
  }
  return score;
}

export interface RetrievedReferenceBundle {
  sourceStatuses: BriefingSourceStatusItem[];
  excerptsText: string;
  lawRevisionSummary: string;
}

export async function retrieveRelevantReferences(params: {
  userType: UserType;
  projectType: string;
  stage: string;
  hasBiddingRecords: boolean;
}): Promise<RetrievedReferenceBundle> {
  const docs = await getReferenceIndex();
  const { keywords, docWeights } = getKeywordsForContext(params);

  const sourceStatuses: BriefingSourceStatusItem[] = docs.map((doc) => ({
    id: doc.config.id,
    name: doc.config.displayName,
    category: 'reference',
    status: doc.readable ? 'loaded' : 'unreadable',
    recordCount: doc.pageCount,
    note: doc.readable
      ? `${doc.config.roleDescription} (${doc.pageCount}개 단위 확인 · ${doc.revisionNote})`
      : `파일을 읽지 못했습니다: ${doc.errorMessage || '알 수 없는 오류'}`,
  }));

  const parts: string[] = [];

  for (const doc of docs) {
    if (!doc.readable) {
      parts.push(
        `### [참고자료 읽기 실패] ${doc.config.displayName}\n상태: 읽을 수 없음 (${doc.errorMessage || '오류'}). 이 자료의 내용은 분석에 반영할 수 없음.`
      );
      continue;
    }

    if (doc.config.id === 'ref-core-guide' || DIAGRAM_PDF_DIGESTS[doc.config.id]) {
      parts.push(
        `### [참고자료] ${doc.config.displayName} (${doc.revisionNote})\n${doc.rawText.slice(0, 3800)}`
      );
      continue;
    }

    const maxPagesToInclude =
      doc.config.id === 'ref-urban-redev-act'
        ? 4
        : doc.config.id === 'ref-land-comp-rule'
          ? (docWeights[doc.config.id] > 1.1 ? 3 : 2)
          : docWeights[doc.config.id] > 1.1
            ? 3
            : 2;

    // Always keep page 1 (effective date / metadata) and up to 1 transitional provision page (부칙)
    const mandatoryPageNums = new Set<number>([1]);
    for (const p of doc.pages) {
      if (p.text.includes('부칙') && (p.text.includes('시행일') || p.text.includes('경과조치'))) {
        mandatoryPageNums.add(p.pageNumber);
        if (mandatoryPageNums.size >= 2) break;
      }
    }

    const scored = doc.pages
      .filter((p) => !mandatoryPageNums.has(p.pageNumber))
      .map((p) => ({
        pageNumber: p.pageNumber,
        text: p.text,
        score: scorePage(p.text, keywords),
      }))
      .sort((a, b) => b.score - a.score || a.pageNumber - b.pageNumber)
      .slice(0, Math.max(1, maxPagesToInclude - mandatoryPageNums.size));

    const selectedPages = [
      ...doc.pages.filter((p) => mandatoryPageNums.has(p.pageNumber)),
      ...scored.map((s) => ({ pageNumber: s.pageNumber, text: s.text })),
    ].sort((a, b) => a.pageNumber - b.pageNumber);

    const formattedPages = selectedPages
      .map((p) => `[p.${p.pageNumber}] ${p.text.slice(0, 600)}`)
      .join('\n\n');

    parts.push(
      `### [참고자료] ${doc.config.displayName} (${doc.revisionNote} / 총 ${doc.pageCount}페이지 중 주요 발췌)\n${formattedPages}`
    );
  }

  const lawDoc = docs.find((d) => d.config.id === 'ref-urban-redev-act');
  const compDoc = docs.find((d) => d.config.id === 'ref-land-comp-rule');
  const ethicsDoc = docs.find((d) => d.config.id === 'ref-ethics-contract');

  const lawRevisionSummary = [
    lawDoc?.readable ? `도시정비법(${lawDoc.revisionNote})` : '도시정비법(미확인)',
    compDoc?.readable ? `토지보상법 시행규칙(${compDoc.revisionNote})` : '토지보상법 시행규칙(미확인)',
    ethicsDoc?.readable ? `윤리·계약 안내서(${ethicsDoc.revisionNote})` : '윤리·계약 안내서(미확인)',
  ].join(' · ');

  return {
    sourceStatuses,
    excerptsText: parts.join('\n\n'),
    lawRevisionSummary,
  };
}
