import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { Schema } from '@google/genai';
import type {
  BriefingAnalysisResult,
  BriefingSourceStatusItem,
  ChecklistItem,
  CustomExplanationCitation,
  CustomExplanationResult,
  CustomExplanationTopicItem,
  RedevelopmentProject,
  UnavailableSourceLimitation,
  UserType,
} from '../src/types/redevelopment.ts';
import { BriefingAnalyzerError, type ParsedUserPdf } from './briefingAnalyzer.ts';
import type { PortalCollectionResult } from './portalCollector.ts';
import type { RetrievedReferenceBundle } from './referenceLoader.ts';
import type { CollectedSeoulOpenApiData } from './seoulOpenApis.ts';

const UNCONFIRMED_PHRASE = '현재 공개된 자료만으로는 확인하기 어렵습니다.';

interface UserTypeTopicSpec {
  boxTitle: string;
  topics: readonly string[];
}

export const USER_TYPE_TOPIC_SPECS: Record<UserType, UserTypeTopicSpec> = {
  소유자: {
    boxTitle: '소유자 입장에서 꼭 알아야 할 핵심 내용',
    topics: [
      '조합원 자격 및 분양자격',
      '관리처분계획',
      '소유권 및 권리 변동',
      '예상 분담금 및 현금청산 관련 사항',
      '소유자가 확인해야 할 주요 일정',
    ],
  },
  조합원: {
    boxTitle: '조합원 입장에서 꼭 알아야 할 핵심 내용',
    topics: [
      '조합원의 권리 및 의무',
      '분양신청 및 분양 관련 사항',
      '종전자산평가 및 분담금',
      '총회 참여 및 의결권',
      '관리처분계획 및 이주 관련 사항',
      '조합원이 확인해야 할 주요 일정',
    ],
  },
  '주거용 세입자': {
    boxTitle: '주거용 세입자 입장에서 꼭 알아야 할 핵심 내용',
    topics: [
      '임대주택 공급 대상 및 신청 자격',
      '주거이전비',
      '이사비',
      '이주 관련 공지 및 일정',
      '임대차보증금 반환 관련 확인 사항',
      '보상 및 지원을 위해 확인해야 할 서류',
    ],
  },
  '상가·영업 세입자': {
    boxTitle: '상가·영업 세입자 입장에서 꼭 알아야 할 핵심 내용',
    topics: [
      '영업손실 보상',
      '영업시설 및 물품 이전 관련 보상',
      '휴업 및 폐업 관련 사항',
      '영업 보상 대상 자격',
      '임대차보증금 반환 관련 확인 사항',
      '영업 관련 증빙서류 및 주요 일정',
    ],
  },
  '조합 운영자': {
    boxTitle: '조합 운영자 입장에서 꼭 알아야 할 핵심 내용',
    topics: [
      '총회 개최 및 의결',
      '조합 임원 선출 및 선거',
      '회계 및 자금 관리',
      '정보공개 의무',
      '조합 운영 관련 법적 의무',
      '현재 사업 단계에서 이행해야 할 행정절차',
    ],
  },
};

function resolveGeminiApiKeys(userApiKey?: string): { keys: string[]; isUserProvided: boolean } {
  const trimmedUser = (userApiKey || '').trim();
  if (trimmedUser && trimmedUser !== 'MY_GEMINI_API_KEY') {
    return { keys: [trimmedUser], isUserProvided: true };
  }

  const rawEnv = [
    process.env.GEMINI_API_KEY || '',
    process.env.GEMINI_API_KEYS || '',
    process.env.API_KEY || '',
    process.env.GOOGLE_API_KEY || '',
  ]
    .join(',')
    .split(',')
    .map((k) => k.trim())
    .filter((k) => k.length > 0 && k !== 'MY_GEMINI_API_KEY');

  return { keys: Array.from(new Set(rawEnv)), isUserProvided: false };
}

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const CUSTOM_EXPLANATION_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    lawVerificationNote: {
      type: Type.STRING,
      description: '해당 사업과 사안에 적용되는 법령 시행일, 개정사항 및 경과규정 확인 요약',
    },
    conflictNotices: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        '자료 간 내용이 서로 일치하지 않는 경우 공식 자료 여부, 작성일, 시행일, 적용 범위 비교 및 불일치 안내',
    },
    stageOverview: {
      type: Type.STRING,
      description:
        '사업 유형(재개발·재건축 등)의 제도 차이와 현재 진행 단계를 반영한 전체 핵심 요약 (현재 단계 우선 사항과 향후 단계 사항 구분 포함)',
    },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          topicTitle: { type: Type.STRING },
          stagePriority: {
            type: Type.STRING,
            format: 'enum',
            enum: ['current_priority', 'upcoming_stage', 'general'],
          },
          stagePriorityLabel: { type: Type.STRING },
          whatItIs: { type: Type.STRING },
          whyItMatters: { type: Type.STRING },
          confirmedInProject: { type: Type.STRING },
          generalRuleNote: { type: Type.STRING },
          nextAction: { type: Type.STRING },
          caution: { type: Type.STRING },
        },
        required: [
          'topicTitle',
          'stagePriority',
          'stagePriorityLabel',
          'whatItIs',
          'whyItMatters',
          'confirmedInProject',
          'generalRuleNote',
          'nextAction',
          'caution',
        ],
      },
    },
    section01Citations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: {
            type: Type.STRING,
            format: 'enum',
            enum: ['law', 'notice', 'guide', 'user_pdf', 'api'],
          },
          title: { type: Type.STRING },
          detail: { type: Type.STRING },
          url: { type: Type.STRING },
        },
        required: ['category', 'title', 'detail'],
      },
    },
    unionQuestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          text: { type: Type.STRING },
          reason: { type: Type.STRING },
        },
        required: ['text', 'reason'],
      },
    },
    districtOfficeQuestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          text: { type: Type.STRING },
          reason: { type: Type.STRING },
        },
        required: ['text', 'reason'],
      },
    },
    selfCheckItems: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          text: { type: Type.STRING },
          reason: { type: Type.STRING },
        },
        required: ['text', 'reason'],
      },
    },
    section02Citations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: {
            type: Type.STRING,
            format: 'enum',
            enum: ['law', 'notice', 'guide', 'user_pdf', 'api'],
          },
          title: { type: Type.STRING },
          detail: { type: Type.STRING },
          url: { type: Type.STRING },
        },
        required: ['category', 'title', 'detail'],
      },
    },
  },
  required: [
    'lawVerificationNote',
    'conflictNotices',
    'stageOverview',
    'items',
    'section01Citations',
    'unionQuestions',
    'districtOfficeQuestions',
    'selfCheckItems',
    'section02Citations',
  ],
};

interface GeminiCustomPayload {
  lawVerificationNote: string;
  conflictNotices: string[];
  stageOverview: string;
  items: CustomExplanationTopicItem[];
  section01Citations: CustomExplanationCitation[];
  unionQuestions: Array<{ text: string; reason: string }>;
  districtOfficeQuestions: Array<{ text: string; reason: string }>;
  selfCheckItems: Array<{ text: string; reason: string }>;
  section02Citations: CustomExplanationCitation[];
}

function buildUnavailableSources(
  sourceStatuses: BriefingSourceStatusItem[],
  warnings: string[]
): UnavailableSourceLimitation[] {
  const unavailable: UnavailableSourceLimitation[] = [];
  const seen = new Set<string>();

  for (const src of sourceStatuses) {
    if (
      src.status === 'error' ||
      src.status === 'missing_key' ||
      src.status === 'unreadable'
    ) {
      seen.add(src.name);
      let limitation =
        '해당 자료의 세부 내용이 확보되지 않아 일반 법령·절차 기준으로 설명하며, 구체적 수치·일정은 조합 또는 구청 확인이 필요합니다.';
      if (src.category === 'seoul_api') {
        limitation =
          '서울시 Open API 데이터를 불러오지 못해 해당 API에서 제공하는 고시·지정·입찰·임대단지 세부 내역을 반영하지 못했습니다.';
      } else if (src.category === 'portal') {
        limitation =
          '정비사업 정보몽땅·서울도시공간포털 추가 검색이 제한되어 포털에 게시된 최신 세부 공고 원문이나 링크를 모두 확인하지 못했을 수 있습니다.';
      } else if (src.category === 'user_pdf') {
        limitation =
          '업로드하신 PDF 문서에서 텍스트를 읽지 못해 개인별 분담금·보상·통지 내역은 반영되지 않았습니다.';
      } else if (src.category === 'reference') {
        limitation =
          '일부 사전 참고 법령·지침 문서를 읽지 못해 해당 문서의 세부 조문 인용이 제한될 수 있습니다.';
      }
      unavailable.push({
        name: src.name,
        reason: src.note,
        limitation,
      });
    }
  }

  for (const w of warnings) {
    const prefix = w.split(':')[0]?.trim();
    if (prefix && !seen.has(prefix) && !unavailable.some((u) => w.includes(u.name))) {
      unavailable.push({
        name: prefix,
        reason: w,
        limitation:
          '일부 자료 수집이 완전하지 않아 미확인 항목은 단정하지 않고 별도 확인 안내로 표기했습니다.',
      });
    }
  }

  return unavailable;
}

function buildCustomExplanationPrompt(params: {
  project: RedevelopmentProject;
  userType: UserType;
  generatedAt: string;
  briefingAnalysis: BriefingAnalysisResult | null;
  userPdfs: ParsedUserPdf[];
  seoulOpenData: CollectedSeoulOpenApiData | null;
  portalData: PortalCollectionResult | null;
  referenceBundle: RetrievedReferenceBundle;
  unavailableSources: UnavailableSourceLimitation[];
}): string {
  const {
    project,
    userType,
    generatedAt,
    briefingAnalysis,
    userPdfs,
    seoulOpenData,
    portalData,
    referenceBundle,
    unavailableSources,
  } = params;

  const spec = USER_TYPE_TOPIC_SPECS[userType];
  const currentStage =
    briefingAnalysis?.stages?.currentStageName || project.stage || '확인되지 않음';

  const briefingSummaryBlock = briefingAnalysis
    ? JSON.stringify(
        {
          collectedAt: briefingAnalysis.collectedAt,
          lawVerificationNote: briefingAnalysis.lawVerificationNote,
          personalConflictAlerts: briefingAnalysis.personalConflictAlerts,
          basicInfo: briefingAnalysis.basicInfo,
          stages: {
            projectTypeSummary: briefingAnalysis.stages.projectTypeSummary,
            currentStageName: briefingAnalysis.stages.currentStageName,
            currentStageBasis: briefingAnalysis.stages.currentStageBasis,
            completedOrActiveStages: briefingAnalysis.stages.stages.filter(
              (s) => s.status === 'completed' || s.status === 'in_progress'
            ),
            upcomingStages: briefingAnalysis.stages.stages.filter(
              (s) => s.status === 'upcoming'
            ),
          },
          schedules: briefingAnalysis.schedules.items,
          announcements: briefingAnalysis.announcements.items,
          comparisonTable: briefingAnalysis.announcements.comparisonTable,
        },
        null,
        2
      ).slice(0, 18000)
    : '브리핑 화면 선행 분석 데이터 없음 (아래 확보된 Open API, 포털 및 참고자료 기준으로 작성).';

  const userPdfBlock =
    userPdfs.length > 0
      ? userPdfs
          .map((pdf, i) =>
            pdf.readable
              ? `#### 사용자 업로드 자료 #${i + 1}: ${pdf.fileName} (${pdf.pageCount}쪽)\n${pdf.text.slice(0, 8000)}`
              : `#### 사용자 업로드 자료 #${i + 1}: ${pdf.fileName}\n상태: 읽기 실패 (${pdf.errorMessage || '텍스트 추출 불가'})`
          )
          .join('\n\n')
      : '별도 업로드 PDF 없음 (또는 브리핑 결과에 이미 반영됨).';

  const openApiBlock = seoulOpenData
    ? [
        `upisRebuild (${seoulOpenData.upisRebuild.length}건): ${JSON.stringify(seoulOpenData.upisRebuild.slice(0, 12))}`,
        `upisAnnouncement (${seoulOpenData.upisAnnouncements.length}건): ${JSON.stringify(seoulOpenData.upisAnnouncements.slice(0, 15))}`,
        `ListCombinationBidding (${seoulOpenData.combinationBiddings.length}건): ${JSON.stringify(seoulOpenData.combinationBiddings.slice(0, 12))}`,
        `SearchSHRentApt (${seoulOpenData.shRentApts.length}건): ${JSON.stringify(seoulOpenData.shRentApts.slice(0, 10))}`,
      ].join('\n')
    : 'Open API 원본 미보유 (브리핑 분석 데이터 우선 참고).';

  const portalBlock = portalData
    ? `${portalData.summaryText.slice(0, 3500)}\n확인된 링크:\n${portalData.links.map((l) => `- ${l.title}: ${l.url}`).join('\n') || '없음'}`
    : '포털 추가 수집 데이터 미보유 (브리핑 분석 데이터 내 원문 출처 참고).';

  const unavailableBlock =
    unavailableSources.length > 0
      ? unavailableSources.map((u) => `- ${u.name}: ${u.reason}`).join('\n')
      : '모든 기본 참조 자료 및 수집 채널 정상 확인.';

  return `
생성 기준일: ${generatedAt}
선택된 사용자 유형(오직 이 입장만 설명할 것): "${userType}"
박스 제목: "${spec.boxTitle}"

[1] 사용자가 선택한 정비사업 핵심 정보 (내부 데이터)
- 사업 ID: ${project.id}
- 정비사업명: ${project.officialName}
- 자치구: ${project.district}
- 소재지: ${project.address || project.roadAddress || project.jibunAddress || '확인되지 않음'}
- 사업 유형: ${project.projectType || '확인되지 않음'}
- 현재 진행 단계: ${currentStage}
- 공공/민간 구분: ${project.methodPublicPrivate || '확인되지 않음'}
- 일반/촉진 구분: ${project.methodGeneralPromoted || '확인되지 않음'}

[2] 브리핑 화면에서 이미 수집·분석한 자료 (최우선 재사용 대상)
${briefingSummaryBlock}

[3] 사용자 업로드 자료
${userPdfBlock}

[4] 서울시 Open API 수집 원본 요약
${openApiBlock}

[5] 정비사업 정보몽땅 · 서울도시공간포털 공개 자료
${portalBlock}

[6] 개발자 제공 법령·절차 안내서·FAQ 및 기타 참고 자료
법령 개정·시행일 요약: ${referenceBundle.lawRevisionSummary}
${referenceBundle.excerptsText}

[7] 불러오지 못하거나 제한된 자료 목록
${unavailableBlock}

[작성 지침 — 반드시 모든 항목을 엄격히 준수]
1. 단일 사용자 유형 집중:
   - 오직 "${userType}" 입장에 해당하는 내용만 작성하세요. 다른 사용자 유형(예: 선택되지 않은 세입자/조합원/운영자 등)에 관한 설명은 넣지 마세요.
   - 01번 박스의 items 배열은 반드시 아래 지정된 topicTitle을 순서대로 정확히 1개씩 포함해야 합니다:
${spec.topics.map((t, idx) => `     ${idx + 1}. "${t}"`).join('\n')}

2. 쉬운 말과 친절한 의미 설명:
   - 정비사업을 전혀 모르는 초보자도 이해할 수 있도록 기초적인 단어로 충분히 자세하게 풀어 쓰세요.
   - 전문용어(예: 관리처분계획, 종전자산평가, 비례율, 권리산정기준일, 매도청구, 수용재결, 주거이전비 등)가 나오면 반드시 바로 뒤에 쉬운 말로 뜻을 함께 설명하세요.
   - 법 조문이나 공고 문구만 옮겨 적지 말고, "내 집/내 보증금/내 영업/내 권리에 구체적으로 어떤 영향을 주는지" 사용자 입장의 의미를 설명하세요.

3. 사업 유형 차이 및 현재 단계 우선순위 반영:
   - "${project.projectType}" 사업의 제도적 특성(재개발과 재건축의 조합원 강제가입 vs 동의제, 토지수용 vs 매도청구, 세입자 주거이전비·영업보상 적용 여부, 소규모정비 특례법 차이 등)을 명확히 구분해 설명하세요.
   - 현재 단계("${currentStage}")에서 지금 당장 챙겨야 하는 사항은 stagePriority="current_priority"(stagePriorityLabel="현재 단계 핵심 점검")로 우선 설명하고, 아직 도래하지 않은 이후 단계 사항은 stagePriority="upcoming_stage"(stagePriorityLabel="향후 단계 대비")로 명확히 구분하세요.

4. 각 설명 항목(items)의 필수 6필드 구성:
   - whatItIs: 해당 제도 또는 절차가 무엇인지 (기초 용어 풀이 포함)
   - whyItMatters: "${userType}"에게 왜 중요한지 (권리·금전·거주/영업·책임 관점)
   - confirmedInProject: 현재 "${project.officialName}"의 공고문·고시문·Open API·브리핑·업로드 자료에서 실제로 확인된 구체적 사실만 기재. 자료에서 확인되지 않은 일정·금액·자격·보상 여부 등은 절대 지어내지 말고 반드시 "${UNCONFIRMED_PHRASE}" 문구를 포함한 뒤 추가로 확인해야 할 서류나 문의처(예: 조합 사무실, ${project.district}청 정비사업 담당 부서, 정비사업 정보몽땅 등)를 안내하세요.
   - generalRuleNote: "일반적인 정비사업 제도 기준"으로서 법령·절차 안내서상 기준을 적되, 위 사업별 확인 내용(confirmedInProject)과 혼동되지 않게 구분하세요. 개인의 법적 자격이나 보상 대상 여부를 단정하지 마세요.
   - nextAction: 사용자가 지금 또는 다가오는 일정에 맞추어 무엇을 확인하거나 준비해야 하는지 구체적 행동 안내.
   - caution: 기한 도과, 권리 변동, 법령 시행일·경과규정, 불일치 자료 등 주의해야 할 사항.

5. 자료 신뢰성, 법령 시행일·경과규정 및 불일치 안내:
   - 해당 사업과 무관한 타 지역·타 사업 정보는 절대 포함하지 마세요.
   - 법령 인용 시 적용되는 시행일 및 경과규정(예: 2021년 요약집 vs 현행 도시정비법, 재건축진단 개편, 토지보상법 시행규칙 기준 등)을 확인하여 lawVerificationNote와 관련 항목에 반영하세요.
   - 자료 간(예: 과거 안내서 vs 현행 법령, 개인 첨부 PDF vs 공식 공고, 초기 고시 vs 변경 고시) 불일치가 발견되면 공식 자료 여부, 작성일, 시행일 및 적용 범위를 비교하여 conflictNotices에 명확히 알려주세요. 불일치가 없으면 빈 배열 []로 두세요.

6. 하단 출처 및 링크(section01Citations, section02Citations):
   - 참고한 법령명, 조문, 공고문명, 고시일, 자료 출처 등을 구체적으로 기재하세요.
   - 위 [2]~[5]에 실제로 포함된 안전하고 확인된 원문 URL이 있는 경우에만 url 필드에 넣고, 확인된 URL이 없으면 url은 비워 두세요(절대 URL을 지어내지 마세요).

7. 02번 박스 '실전 점검 체크리스트 (조합·구청 문의용 핵심 질문지)':
   - 현재 사업 단계("${currentStage}"), 사업 유형("${project.projectType}"), 사용자 유형("${userType}"), 자치구("${project.district}")에 맞추어 권리 보호 및 경제적 손해 예방에 직결되는 실전 항목으로 구성하세요.
   - unionQuestions (4~6개): 사용자가 조합(또는 추진위원회·사업시행자)에 전화/방문/서면으로 바로 물어볼 수 있는 구체적 질문 문장("~인가요?", "~언제인가요?" 형태) + 왜 물어봐야 하는지(reason).
   - districtOfficeQuestions (4~5개): 사용자가 "${project.district}청" 정비사업 담당 부서에 직접 문의할 수 있는 구체적 질문 문장(행정 인가·공람·보상계획 열람·정보공개·분쟁조정 등) + reason.
   - selfCheckItems (5~7개): 사용자가 직접 확인하거나 준비해야 할 서류, 신청 기한, 공고문, 등기·전입·사업자등록·자격 조건 등 구체적 행동 체크리스트 + reason.
`.trim();
}

function normalizeChecklist(
  prefix: string,
  items: Array<{ text?: string; reason?: string }> | undefined
): ChecklistItem[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item, idx) => ({
      id: `${prefix}-${idx + 1}`,
      text: (item?.text || '').trim(),
      reason: (item?.reason || '').trim() || undefined,
    }))
    .filter((item) => item.text.length > 0);
}

function normalizeCitations(
  items: CustomExplanationCitation[] | undefined,
  allowedUrls: Set<string>
): CustomExplanationCitation[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const out: CustomExplanationCitation[] = [];

  for (const item of items) {
    const title = (item?.title || '').trim();
    const detail = (item?.detail || '').trim();
    if (!title && !detail) continue;

    const dedupeKey = `${title}::${detail}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const rawUrl = (item?.url || '').trim();
    const safeUrl =
      rawUrl &&
      isSafeHttpUrl(rawUrl) &&
      (allowedUrls.has(rawUrl) ||
        rawUrl.includes('seoul.go.kr') ||
        rawUrl.includes('law.go.kr'))
        ? rawUrl
        : undefined;

    out.push({
      category: item?.category || 'guide',
      title: title || '참고 자료',
      detail: detail || '상세 기준 확인',
      url: safeUrl,
    });
  }

  return out;
}

export async function runCustomExplanationAnalysis(params: {
  project: RedevelopmentProject;
  userType: UserType;
  contextKey: string;
  reusedBriefingData: boolean;
  briefingAnalysis: BriefingAnalysisResult | null;
  userPdfs: ParsedUserPdf[];
  seoulOpenData: CollectedSeoulOpenApiData | null;
  portalData: PortalCollectionResult | null;
  referenceBundle: RetrievedReferenceBundle;
  userApiKey?: string;
}): Promise<CustomExplanationResult> {
  const { keys: candidateKeys, isUserProvided } = resolveGeminiApiKeys(params.userApiKey);
  if (candidateKeys.length === 0) {
    throw new BriefingAnalyzerError(400, {
      errorCode: 'MISSING_API_KEY',
      message: '사용자 맞춤 설명 생성을 위한 GEMINI_API_KEY가 서버에 설정되지 않았습니다.',
      setupGuide:
        '상단의 "내 API 키 설정" 버튼에서 개인 Gemini API 키를 입력하거나, 서버 환경변수 GEMINI_API_KEY를 설정해 주세요.',
    });
  }

  const generatedAt = new Date().toLocaleDateString('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const mergedSourceStatuses: BriefingSourceStatusItem[] =
    params.briefingAnalysis?.sourceStatuses && params.briefingAnalysis.sourceStatuses.length > 0
      ? params.briefingAnalysis.sourceStatuses
      : [
          ...params.referenceBundle.sourceStatuses,
          ...(params.seoulOpenData?.sourceStatuses || []),
          ...(params.portalData ? [params.portalData.sourceStatus] : []),
        ];

  const mergedWarnings: string[] = Array.from(
    new Set([
      ...(params.briefingAnalysis?.warnings || []),
      ...(params.seoulOpenData?.warnings || []),
      ...(params.portalData?.warning ? [params.portalData.warning] : []),
    ])
  );

  const unavailableSources = buildUnavailableSources(mergedSourceStatuses, mergedWarnings);

  const prompt = buildCustomExplanationPrompt({
    project: params.project,
    userType: params.userType,
    generatedAt,
    briefingAnalysis: params.briefingAnalysis,
    userPdfs: params.userPdfs,
    seoulOpenData: params.seoulOpenData,
    portalData: params.portalData,
    referenceBundle: params.referenceBundle,
    unavailableSources,
  });

  let rawText = '';
  let lastError: unknown = null;
  for (let keyIdx = 0; keyIdx < candidateKeys.length; keyIdx++) {
    const activeKey = candidateKeys[keyIdx];
    const ai = new GoogleGenAI({
      apiKey: activeKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const invokeGenerate = () =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            '당신은 서울특별시 정비사업(재개발·재건축·소규모주택정비 등) 전문 법률·행정 안내 전문가입니다. 선택한 사용자 유형 한 가지 관점에만 집중하여 초보자도 이해하기 쉬운 말로 설명하고, 확인되지 않은 사실은 절대 지어내지 않으며, 공식 자료와 일반 제도를 엄격히 구분해 JSON으로 반환합니다.',
          responseMimeType: 'application/json',
          responseSchema: CUSTOM_EXPLANATION_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

    try {
      let response;
      try {
        response = await invokeGenerate();
      } catch (firstErr) {
        const firstMsg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        if (firstMsg.includes('503') || firstMsg.includes('UNAVAILABLE')) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          response = await invokeGenerate();
        } else {
          throw firstErr;
        }
      }
      rawText = response.text || '';
      lastError = null;
      break;
    } catch (error) {
      lastError = error;
      const rawMsg = error instanceof Error ? error.message : String(error);
      const isRetryableKeyError =
        rawMsg.includes('429') ||
        rawMsg.includes('RESOURCE_EXHAUSTED') ||
        rawMsg.includes('503') ||
        rawMsg.includes('UNAVAILABLE');
      if (isRetryableKeyError && keyIdx < candidateKeys.length - 1) {
        continue;
      }
      break;
    }
  }

  if (lastError) {
    const rawMsg = lastError instanceof Error ? lastError.message : String(lastError);
    const sanitizedMsg = rawMsg
      .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
      .replace(/key=[^&\s"']+/gi, 'key=[REDACTED]')
      .trim();
    console.error('[customExplanationAnalyzer] Gemini error:', sanitizedMsg.slice(0, 500));

    if (rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')) {
      throw new BriefingAnalyzerError(429, {
        errorCode: 'AI_QUOTA_EXCEEDED',
        message: 'AI 맞춤 설명 생성 요청 한도(Quota)가 초과되었습니다. 잠시 후 다시 시도해 주세요.',
        setupGuide: isUserProvided
          ? '입력하신 개인 API 키의 호출 한도가 초과되었습니다. 상단 "내 API 키 설정"에서 키를 확인하거나 삭제해 주세요.'
          : '상단 "내 API 키 설정" 버튼에서 개인 Gemini API 키를 등록하면 바로 맞춤 설명을 생성할 수 있습니다.',
      });
    }
    if (
      rawMsg.includes('API_KEY_INVALID') ||
      rawMsg.includes('API key not valid') ||
      rawMsg.includes('PERMISSION_DENIED') ||
      rawMsg.includes('401') ||
      rawMsg.includes('403')
    ) {
      throw new BriefingAnalyzerError(401, {
        errorCode: 'INVALID_API_KEY',
        message: isUserProvided
          ? '입력하신 개인 Gemini API 키가 유효하지 않아 맞춤 설명을 생성할 수 없습니다.'
          : '서버의 GEMINI_API_KEY가 유효하지 않아 맞춤 설명을 생성할 수 없습니다.',
        setupGuide: isUserProvided
          ? '상단 "내 API 키 설정"에서 올바른 Gemini API 키를 다시 입력하거나 삭제해 주세요.'
          : '상단 "내 API 키 설정"에서 개인 API 키를 입력하거나 서버 환경변수 GEMINI_API_KEY를 확인해 주세요.',
      });
    }
    throw new BriefingAnalyzerError(500, {
      errorCode: 'UPSTREAM_ERROR',
      message: '사용자 맞춤 설명 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
      setupGuide: sanitizedMsg ? `원인: ${sanitizedMsg.slice(0, 220)}` : undefined,
    });
  }

  let parsed: GeminiCustomPayload;
  try {
    parsed = JSON.parse(rawText) as GeminiCustomPayload;
  } catch {
    throw new BriefingAnalyzerError(500, {
      errorCode: 'UPSTREAM_ERROR',
      message: 'AI 맞춤 설명 응답을 해석하지 못했습니다. 다시 시도해 주세요.',
    });
  }

  const spec = USER_TYPE_TOPIC_SPECS[params.userType];
  const rawItemByTitle = new Map<string, CustomExplanationTopicItem>();
  for (const item of parsed.items || []) {
    if (item?.topicTitle) {
      rawItemByTitle.set(item.topicTitle.replace(/\s+/g, ''), item);
    }
  }

  const normalizedItems: CustomExplanationTopicItem[] = spec.topics.map((expectedTitle) => {
    const matched =
      rawItemByTitle.get(expectedTitle.replace(/\s+/g, '')) ||
      (parsed.items || []).find((i) =>
        i?.topicTitle?.replace(/\s+/g, '').includes(expectedTitle.replace(/\s+/g, '').slice(0, 4))
      );

    return {
      topicTitle: expectedTitle,
      stagePriority: matched?.stagePriority || 'general',
      stagePriorityLabel:
        matched?.stagePriorityLabel?.trim() ||
        (matched?.stagePriority === 'current_priority'
          ? '현재 단계 핵심 점검'
          : matched?.stagePriority === 'upcoming_stage'
            ? '향후 단계 대비'
            : '주요 확인 사항'),
      whatItIs: matched?.whatItIs?.trim() || UNCONFIRMED_PHRASE,
      whyItMatters: matched?.whyItMatters?.trim() || UNCONFIRMED_PHRASE,
      confirmedInProject:
        matched?.confirmedInProject?.trim() ||
        `${UNCONFIRMED_PHRASE} 관할 ${params.project.district}청 정비사업 담당 부서 또는 사업시행자(조합·추진위원회) 공고문을 통해 확인하시기 바랍니다.`,
      generalRuleNote: matched?.generalRuleNote?.trim() || UNCONFIRMED_PHRASE,
      nextAction:
        matched?.nextAction?.trim() ||
        `정비사업 정보몽땅 및 ${params.project.district}청 고시·공고를 통해 최신 안내문을 확인해 주세요.`,
      caution:
        matched?.caution?.trim() ||
        '개별 권리·자격·보상 대상 여부는 본 자료만으로 확정할 수 없으며, 공고일·등기·계약 내역을 반드시 함께 확인해야 합니다.',
    };
  });

  const allowedUrls = new Set<string>([
    ...(params.portalData?.links.map((l) => l.url) || []),
    ...(params.briefingAnalysis?.announcements.items
      .map((a) => a.sourceUrl)
      .filter((u): u is string => Boolean(u)) || []),
  ]);

  const currentStage =
    params.briefingAnalysis?.stages?.currentStageName ||
    params.project.stage ||
    '현재 진행 단계 미확인';

  const combinedConflicts = Array.from(
    new Set([
      ...(params.briefingAnalysis?.personalConflictAlerts || []),
      ...(parsed.conflictNotices || []).map((s) => s.trim()).filter(Boolean),
    ])
  );

  return {
    contextKey: params.contextKey,
    projectId: params.project.id,
    officialName: params.project.officialName,
    district: params.project.district,
    projectType: params.project.projectType,
    currentStage,
    userType: params.userType,
    generatedAt,
    reusedBriefingData: params.reusedBriefingData,
    lawVerificationNote:
      parsed.lawVerificationNote?.trim() ||
      params.briefingAnalysis?.lawVerificationNote ||
      params.referenceBundle.lawRevisionSummary,
    conflictNotices: combinedConflicts,
    unavailableSources,
    section01: {
      boxTitle: spec.boxTitle,
      stageOverview:
        parsed.stageOverview?.trim() ||
        `${params.project.officialName}(${params.project.projectType})의 현재 확인 단계는 "${currentStage}"이며, ${params.userType} 입장에서 지금 확인해야 할 사항과 이후 단계 사항을 구분하여 정리했습니다.`,
      items: normalizedItems,
      citations: normalizeCitations(parsed.section01Citations, allowedUrls),
    },
    section02: {
      unionQuestions: normalizeChecklist('union', parsed.unionQuestions),
      districtOfficeQuestions: normalizeChecklist('district', parsed.districtOfficeQuestions),
      selfCheckItems: normalizeChecklist('self', parsed.selfCheckItems),
      citations: normalizeCitations(parsed.section02Citations, allowedUrls),
    },
  };
}
