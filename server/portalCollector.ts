import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type {
  BriefingSourceStatusItem,
  RedevelopmentProject,
} from '../src/types/redevelopment.ts';

export interface PortalGroundingLink {
  title: string;
  url: string;
}

export interface PortalCollectionResult {
  summaryText: string;
  links: PortalGroundingLink[];
  sourceStatus: BriefingSourceStatusItem;
  warning?: string;
}

const PORTAL_SEARCH_TIMEOUT_MS = 8000;

function getGeminiApiKey(userApiKey?: string): string | null {
  const userKey = (userApiKey || '').trim();
  if (userKey && userKey !== 'MY_GEMINI_API_KEY') {
    return userKey;
  }
  const rawEnv = [
    process.env.GEMINI_API_KEY || '',
    process.env.GEMINI_API_KEYS || '',
    process.env.API_KEY || '',
    process.env.GOOGLE_API_KEY || '',
  ].join(',');
  const firstEnvKey = rawEnv
    .split(',')
    .map((k) => k.trim())
    .find((k) => k.length > 0 && k !== 'MY_GEMINI_API_KEY');
  return firstEnvKey || null;
}

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function createEmptyPortalResult(note: string, warning?: string): PortalCollectionResult {
  return {
    summaryText: '',
    links: [],
    sourceStatus: {
      id: 'portal-seoul',
      name: '정비사업 정보몽땅 · 서울도시공간포털 공개 자료',
      category: 'portal',
      status: 'empty',
      recordCount: 0,
      note,
    },
    ...(warning ? { warning } : {}),
  };
}

export async function collectSeoulPortalPublicData(
  project: RedevelopmentProject,
  userApiKey?: string
): Promise<PortalCollectionResult> {
  const apiKey = getGeminiApiKey(userApiKey);
  if (!apiKey) {
    return {
      summaryText: '',
      links: [],
      sourceStatus: {
        id: 'portal-seoul',
        name: '정비사업 정보몽땅 · 서울도시공간포털 공개 자료',
        category: 'portal',
        status: 'missing_key',
        recordCount: 0,
        note: 'GEMINI_API_KEY가 설정되지 않아 공개 포털 웹 검색 수집을 건너뛰었습니다.',
      },
      warning: '정비사업 정보몽땅·서울도시공간포털 공개 검색을 위해 GEMINI_API_KEY가 필요합니다.',
    };
  }

  let timeoutTimer: ReturnType<typeof setTimeout> | undefined;
  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        timeout: PORTAL_SEARCH_TIMEOUT_MS,
      },
    });

    const prompt = [
      `서울특별시 ${project.district} 소재 '${project.officialName}' (소재지: ${project.address || project.jibunAddress || project.roadAddress}, 사업유형: ${project.projectType})에 대해`,
      `정비사업 정보몽땅(cleanup.seoul.go.kr) 및 서울도시공간포털(urban.seoul.go.kr) 등 서울특별시 공식 공개 페이지에서 확인되는 공개 자료만 사실 그대로 정리해 주세요.`,
      `다음 항목 중 실제로 검색 결과에서 확인된 수치·날짜·기관명만 적고, 확인되지 않은 항목은 "확인되지 않음"으로 적으세요:`,
      `1) 정비구역 면적, 건축규모(지하/지상 층수, 연면적 등), 총 공급 예정 세대수, 임대주택 세대수`,
      `2) 사업시행자 / 조합명(또는 추진위원회명) 및 시행방식`,
      `3) 정비구역 지정, 추진위 승인, 조합설립인가, 사업시행계획인가, 관리처분계획인가, 착공, 준공 등 공식 확인된 단계별 고시·인가일과 고시번호`,
      `4) 최근 공개된 공람·총회·분양신청·고시·입찰 등 주요 공고 및 일정`,
      `유사한 이름의 다른 자치구·다른 구역 자료는 절대 섞지 마세요.`,
    ].join('\n');

    const generatePromise = ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    // Attach noop catch so a late rejection after timeout never triggers unhandledRejection
    generatePromise.catch(() => {});

    const timeoutPromise = new Promise<null>((resolve) => {
      timeoutTimer = setTimeout(() => resolve(null), PORTAL_SEARCH_TIMEOUT_MS);
    });

    const response = await Promise.race([generatePromise, timeoutPromise]);
    if (!response) {
      return createEmptyPortalResult(
        '공개 포털 웹 검색이 8초를 초과하여 건너뛰고 확보된 공공데이터로 분석을 진행했습니다.'
      );
    }

    const summaryText = (response.text || '').trim();
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const seenUrls = new Set<string>();
    const links: PortalGroundingLink[] = [];

    for (const chunk of chunks) {
      const web = (chunk as { web?: { uri?: string; title?: string } })?.web;
      if (web?.uri && isSafeHttpUrl(web.uri) && !seenUrls.has(web.uri)) {
        seenUrls.add(web.uri);
        links.push({
          title: (web.title || '공식 포털 검색 출처').trim(),
          url: web.uri,
        });
      }
    }

    const hasPortalDomain = links.some(
      (l) =>
        l.url.includes('cleanup.seoul.go.kr') ||
        l.url.includes('urban.seoul.go.kr') ||
        l.url.includes('seoul.go.kr')
    );

    if (!summaryText && links.length === 0) {
      return createEmptyPortalResult(
        '검색 가능한 정비사업 정보몽땅·서울도시공간포털 공개 상세 자료가 확인되지 않았습니다.'
      );
    }

    return {
      summaryText: summaryText.slice(0, 4000),
      links: links.slice(0, 12),
      sourceStatus: {
        id: 'portal-seoul',
        name: '정비사업 정보몽땅 · 서울도시공간포털 공개 자료',
        category: 'portal',
        status: hasPortalDomain ? 'loaded' : 'partial',
        recordCount: links.length,
        note:
          links.length > 0
            ? `서울시 공개 포털 및 공식 출처 웹 근거 ${links.length}건 확인`
            : '공개 포털 검색 요약 확인(개별 출처 URL 미제공)',
      },
    };
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message : '포털 공개 자료 검색 오류';
    const isQuota = rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED');
    return createEmptyPortalResult(
      isQuota
        ? 'AI 검색 호출 한도 초과로 포털 웹 검색을 건너뛰었습니다.'
        : '공개 포털 웹 검색이 지연되거나 실패하여 확보된 서울시 Open API 및 첨부 자료만으로 분석합니다.'
    );
  } finally {
    if (timeoutTimer) {
      clearTimeout(timeoutTimer);
    }
  }
}
