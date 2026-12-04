import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { Schema } from '@google/genai';
import type {
  ApiErrorPayload,
  BriefingAnalysisResult,
  BriefingAnnouncementItem,
  BriefingBasicInfoSection,
  BriefingScheduleSection,
  BriefingSourceStatusItem,
  BriefingStageSection,
  NoticeComparisonTable,
  RedevelopmentProject,
  UserType,
} from '../src/types/redevelopment.ts';
import type { PortalCollectionResult } from './portalCollector.ts';
import type { RetrievedReferenceBundle } from './referenceLoader.ts';
import type { CollectedSeoulOpenApiData } from './seoulOpenApis.ts';

export interface ParsedUserPdf {
  fileName: string;
  fileSize: number;
  pageCount: number;
  text: string;
  readable: boolean;
  errorMessage?: string;
}

export class BriefingAnalyzerError extends Error {
  status: number;
  payload: ApiErrorPayload;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.status = status;
    this.payload = payload;
  }
}

const UNKNOWN_TEXT = '현재 확보한 자료에서 확인되지 않음';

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

const BRIEFING_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    lawVerificationNote: {
      type: Type.STRING,
      description: '적용 법령 시행일, 개정 여부 및 경과규정 확인 요약',
    },
    personalConflictAlerts: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '사용자 업로드 자료 내 개인 정보와 현행 법령/공식 자료 간 차이 또는 주의사항',
    },
    basicInfo: {
      type: Type.OBJECT,
      properties: {
        rows: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              value: { type: Type.STRING },
              note: { type: Type.STRING },
            },
            required: ['label', 'value'],
          },
        },
        scaleDetails: {
          type: Type.OBJECT,
          properties: {
            zoneArea: { type: Type.STRING },
            buildingScale: { type: Type.STRING },
            plannedUnits: { type: Type.STRING },
            rentalUnits: { type: Type.STRING },
          },
          required: ['zoneArea', 'buildingScale', 'plannedUnits', 'rentalUnits'],
        },
        easyExplanation: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ['rows', 'scaleDetails', 'easyExplanation'],
    },
    stages: {
      type: Type.OBJECT,
      properties: {
        projectTypeSummary: { type: Type.STRING },
        currentStageName: { type: Type.STRING },
        currentStageBasis: { type: Type.STRING },
        stages: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              order: { type: Type.INTEGER },
              name: { type: Type.STRING },
              status: {
                type: Type.STRING,
                format: 'enum',
                enum: ['completed', 'in_progress', 'upcoming', 'unconfirmed'],
              },
              dateInfo: { type: Type.STRING },
              basis: { type: Type.STRING },
              description: { type: Type.STRING },
            },
            required: ['order', 'name', 'status', 'dateInfo', 'basis', 'description'],
          },
        },
        easyExplanation: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: [
        'projectTypeSummary',
        'currentStageName',
        'currentStageBasis',
        'stages',
        'easyExplanation',
      ],
    },
    schedules: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              startDate: { type: Type.STRING },
              endDate: { type: Type.STRING },
              status: {
                type: Type.STRING,
                format: 'enum',
                enum: ['completed', 'in_progress', 'upcoming', 'unconfirmed'],
              },
              isActionDeadline: { type: Type.BOOLEAN },
              summary: { type: Type.STRING },
              relatedUserTypes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              source: { type: Type.STRING },
            },
            required: [
              'title',
              'startDate',
              'endDate',
              'status',
              'isActionDeadline',
              'summary',
              'relatedUserTypes',
              'source',
            ],
          },
        },
        easyExplanation: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ['items', 'easyExplanation'],
    },
    announcements: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              publishedDate: { type: Type.STRING },
              issuer: { type: Type.STRING },
              noticeNumber: { type: Type.STRING },
              summary: { type: Type.STRING },
              impactOnUserType: { type: Type.STRING },
              actionItems: { type: Type.STRING },
              deadline: { type: Type.STRING },
              sourceName: { type: Type.STRING },
              sourceUrl: { type: Type.STRING },
              relationNote: { type: Type.STRING },
            },
            required: [
              'title',
              'publishedDate',
              'issuer',
              'noticeNumber',
              'summary',
              'impactOnUserType',
              'actionItems',
              'deadline',
              'sourceName',
            ],
          },
        },
        comparisonTable: {
          type: Type.OBJECT,
          properties: {
            columns: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  date: { type: Type.STRING },
                  title: { type: Type.STRING },
                  isLatest: { type: Type.BOOLEAN },
                },
                required: ['date', 'title', 'isLatest'],
              },
            },
            rows: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  item: { type: Type.STRING },
                  valuesByNotice: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  comparisonSummary: { type: Type.STRING },
                  trend: {
                    type: Type.STRING,
                    format: 'enum',
                    enum: ['increase', 'decrease', 'unchanged', 'new', 'unconfirmed'],
                  },
                },
                required: ['item', 'valuesByNotice', 'comparisonSummary', 'trend'],
              },
            },
          },
          required: ['columns', 'rows'],
        },
        easyExplanation: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ['items', 'comparisonTable', 'easyExplanation'],
    },
  },
  required: [
    'lawVerificationNote',
    'personalConflictAlerts',
    'basicInfo',
    'stages',
    'schedules',
    'announcements',
  ],
};

interface GeminiStructuredPayload {
  lawVerificationNote: string;
  personalConflictAlerts: string[];
  basicInfo: BriefingBasicInfoSection;
  stages: BriefingStageSection;
  schedules: BriefingScheduleSection;
  announcements: {
    items: BriefingAnnouncementItem[];
    comparisonTable?: NoticeComparisonTable;
    easyExplanation: string[];
  };
}

function buildContextPrompt(params: {
  project: RedevelopmentProject;
  userType: UserType;
  collectedAt: string;
  userPdfs: ParsedUserPdf[];
  seoulOpenData: CollectedSeoulOpenApiData;
  portalData: PortalCollectionResult;
  referenceBundle: RetrievedReferenceBundle;
}): string {
  const { project, userType, collectedAt, userPdfs, seoulOpenData, portalData, referenceBundle } =
    params;

  const userPdfSection =
    userPdfs.length === 0
      ? '사용자가 추가로 첨부한 PDF 자료 없음.'
      : userPdfs
          .map((pdf, idx) => {
            if (!pdf.readable) {
              return `#### 사용자 첨부 PDF #${idx + 1}: ${pdf.fileName}\n상태: 읽기 실패 (${pdf.errorMessage || '텍스트 추출 불가'}). 읽지 못한 내용을 추측하지 말 것.`;
            }
            return `#### 사용자 첨부 PDF #${idx + 1}: ${pdf.fileName} (${pdf.pageCount}페이지)\n${pdf.text.slice(0, 10000)}`;
          })
          .join('\n\n');

  const rebuildSection =
    seoulOpenData.upisRebuild.length > 0
      ? JSON.stringify(seoulOpenData.upisRebuild.slice(0, 25), null, 2)
      : '조회된 upisRebuild 구역 지정·변경 데이터 없음.';

  const announcementSection =
    seoulOpenData.upisAnnouncements.length > 0
      ? JSON.stringify(seoulOpenData.upisAnnouncements.slice(0, 30), null, 2)
      : '조회된 upisAnnouncement 고시·공고 데이터 없음.';

  const biddingSection =
    seoulOpenData.combinationBiddings.length > 0
      ? JSON.stringify(seoulOpenData.combinationBiddings.slice(0, 25), null, 2)
      : '조회된 ListCombinationBidding 조합 입찰공고 데이터 없음.';

  const shRentSection =
    seoulOpenData.shRentApts.length > 0
      ? JSON.stringify(seoulOpenData.shRentApts.slice(0, 15), null, 2)
      : '조회된 SearchSHRentApt SH 임대아파트 데이터 없음.';

  const portalLinksText =
    portalData.links.length > 0
      ? portalData.links.map((l) => `- ${l.title}: ${l.url}`).join('\n')
      : '확인된 공식 포털 링크 없음.';

  const sourceStatusSummary = [
    ...referenceBundle.sourceStatuses,
    ...seoulOpenData.sourceStatuses,
    portalData.sourceStatus,
  ]
    .map((s) => `- ${s.name}: [${s.status}] ${s.note}`)
    .join('\n');

  return `
분석 기준일: ${collectedAt}
선택된 사용자 유형(최우선 초점 대상): "${userType}"

[1] 사용자가 선택한 정비사업 기본 식별 정보 (서울시 공식 도시정비사업 통계 TbSeoulRedevStatus)
- 사업번호/식별ID: ${project.id}
- 정비사업명: ${project.officialName}
- 자치구: ${project.district}
- 지번주소: ${project.jibunAddress || UNKNOWN_TEXT}
- 도로명주소: ${project.roadAddress || UNKNOWN_TEXT}
- 통합 소재지: ${project.address || UNKNOWN_TEXT}
- 사업유형: ${project.projectType || UNKNOWN_TEXT}
- 공식 현황 단계(BIZ_STAGE): ${project.stage || UNKNOWN_TEXT}
- 공공/민간 구분: ${project.methodPublicPrivate || UNKNOWN_TEXT}
- 일반/촉진 구분: ${project.methodGeneralPromoted || UNKNOWN_TEXT}

[2] 사용자 업로드 PDF 자료 (개인 분담금·분양·보상·조합 내부자료 최우선 반영 대상)
${userPdfSection}

[3] 서울시 Open API 수집 데이터 (XML)
- 데이터 수집 상태 요약:
${sourceStatusSummary}

3-1. upisRebuild (도시계획 정비구역 지정·변경 현황):
${rebuildSection}

3-2. upisAnnouncement (도시계획 고시·공고):
${announcementSection}

3-3. ListCombinationBidding (조합 입찰공고):
${biddingSection}

3-4. SearchSHRentApt (SH 임대아파트 현황):
${shRentSection}

[4] 정비사업 정보몽땅(cleanup.seoul.go.kr) 및 서울도시공간포털(urban.seoul.go.kr) 공개 자료 수집 결과
${portalData.summaryText || '포털 공개 검색 결과 없음.'}
확인된 출처 URL 목록:
${portalLinksText}

[5] 참고 법령·지침·핵심자료 발췌 (시행일·개정일·경과규정 확인용)
법령 기준 요약: ${referenceBundle.lawRevisionSummary}
${referenceBundle.excerptsText}

[작성 규칙 — 반드시 엄격히 준수]
1. 사실 원칙: 위 [1]~[5] 제공 자료와 공식 데이터에서 확인되지 않은 숫자·날짜·기관·고시번호·내용은 절대 지어내지 말고 "${UNKNOWN_TEXT}"이라고 표기하세요.
2. 읽기 실패 자료: 위 [자료 수집 상태]에서 unreadable/error/missing_key로 표시된 자료는 절대 읽은 것처럼 인용하거나 추측하지 마세요.
3. 사용자 유형 맞춤: 모든 설명, 영향, 확인사항, 그리고 각 박스의 '쉬운 내용 설명'은 반드시 "${userType}"의 관점에서 필요한 핵심 정보(권리·의무·금전적 영향·기한·보상요건·운영유의사항 등)에 집중하세요.
4. 쉬운 언어: 정비사업을 전혀 모르는 초보자도 한 번에 이해할 수 있도록 기초적인 단어로 풀어서 설명하세요(필요 시 전문용어 뒤에 괄호로 쉬운 풀이 추가).
5. 우선순위 및 충돌 안내:
   - 법적 권리와 의무는 현행 법령(시행일·경과규정 포함)을 우선하고, 행정절차·사업현황은 유효한 공식 고시·공고문을 우선하세요.
   - 개인별 분담금, 분양 및 보상 관련 정보는 사용자 업로드 PDF를 최우선 반영하되, 현행 법령이나 공식 자료와 충돌할 경우 personalConflictAlerts에 차이를 명확히 안내하세요.
6. 박스별 세부 요구:
   - basicInfo.rows: 반드시 '사업명', '구역', '소재지', '사업 유형', '사업 규모', '사업 주체' 항목을 포함하고(필요 시 '시행 방식', '공식 현황 단계' 추가), scaleDetails에 정비구역 면적·건축 규모·공급 예정 세대수·임대주택 세대수를 분리 기재하세요(미확인 항목은 "${UNKNOWN_TEXT}").
   - stages.stages: 참고자료의 '재개발 재건축사업 시행절차도.pdf'와 '재개발·재건축 정비사업 절차도.pdf'에 제시된 단계 구조(계획수립·정비구역 지정, 시행주체 구성, 실행계획 수립, 공사 및 완료)와 해당 사업 유형(${project.projectType}) 및 시행 방식(조합방식·공공시행자·신탁방식)을 적극 반영하여 전체 절차를 순서대로 구성하세요. 완료된 단계(completed)는 dateInfo에 확인된 인가일·승인일·고시일을 표기하세요. 진행 중인 단계(in_progress)는 반드시 공식 자료(TbSeoulRedevStatus 단계, 고시·공고, 포털 등)에 근거가 있을 때만 표시하고, 추측으로 단정하지 마세요. 공식 자료로 확인되지 않는 단계는 status를 'unconfirmed'로 설정하세요.
   - schedules.items: 참고자료의 '재개발 재건축사업 시행절차도.pdf' 및 '재개발·재건축 정비사업 절차도.pdf'의 법정 공람·의견청취·분양신청·등기·검증 기한 구조와 공식 일정을 적극 반영하여 날짜순(시작일 오름차순, 미확정은 뒤쪽)으로 정렬하고, 완료(completed)·진행 중(in_progress)·예정(upcoming)·미확정(unconfirmed)을 구분하세요. 신청 마감일, 의견 제출 기한, 총회, 분양신청, 입찰 마감 등 사용자 직접 행동 기한은 isActionDeadline=true로 표시하세요.
   - announcements.items: 최신 공고일/고시일 우선(내림차순)으로 정렬하세요. 동일 공고는 중복 제거하고, 정정·변경·취소 공고는 relationNote에 원공고와의 관계를 명시하세요. 제목이나 일부 메타데이터만 확인되고 본문 세부 내용이 없는 경우 summary에 임의로 본문을 지어내지 말고, 확인된 사실만 적은 뒤 "세부 본문은 원문 공고에서 확인 필요"라고 명시하세요. sourceUrl은 위에서 실제 제공된 확인 가능한 URL만 넣거나 없으면 빈 문자열로 두세요.
   - announcements.comparisonTable: 수집된 공고문 전체 내용을 바탕으로 한 눈에 비교표를 작성하세요.
     * columns: 공고일 오래된 순(처음) → 최신 순(마지막)으로 정렬하고, 가장 최신 공고문 열에만 isLatest=true를 지정하세요.
     * rows: 공고문에서 확인되는 비교 항목(예: 정비구역 면적, 주택공급 세대수, 임대주택 세대수, 건축 규모, 용적률·건폐율, 사업 주체·시행 방식, 주요 결정·변경 사항, 입찰·계약 대상 등)을 행으로 구성하세요.
     * valuesByNotice: 각 공고문 열 순서와 정확히 1:1로 대응하는 값을 넣고, 해당 공고문에서 확인할 수 없는 값은 반드시 "확인되지 않음"으로 적으세요.
     * trend 및 comparisonSummary: 처음 공고문과 최신 공고문을 비교하여 수치가 증가하면 trend='increase' (문장에 '↑' 포함), 감소하면 trend='decrease' (문장에 '↓' 포함), 변동이 없으면 trend='unchanged' ("변동 없음"), 최신 공고문에서 처음 확인되면 trend='new', 비교 불가 시 trend='unconfirmed'로 표기하세요.
     * 중립 원칙: 증가와 감소를 긍정적·부정적 변화로 단정하지 말고 사실 그대로만 작성하세요 (예: "주택공급 세대수는 612세대에서 699세대로 증가함 ↑", "정비구역 면적은 변동 없음", "상한용적률 적용값은 최신 공고문에서 새롭게 확인됨").
   - 각 박스(basicInfo, stages, schedules, announcements)의 easyExplanation: 반드시 5문장(5항목) 이내로 구성하여 (1) 현재 어떤 상황인지, (2) "${userType}"에게 어떤 의미인지, (3) 다음에 무엇을 확인·준비해야 하는지를 초보자가 읽기 쉽게 작성하세요.
`.trim();
}

function normalizeDateForSort(dateStr: string): string {
  const digits = (dateStr || '').replace(/[^0-9]/g, '');
  if (digits.length >= 8) return digits.slice(0, 8);
  if (digits.length === 6) return `${digits}00`;
  if (digits.length === 4) return `${digits}0000`;
  return '00000000';
}

function ensureBasicInfoRows(basicInfo: BriefingBasicInfoSection): BriefingBasicInfoSection {
  const requiredLabels = ['사업명', '구역', '소재지', '사업 유형', '사업 규모', '사업 주체'];
  const existingMap = new Map(basicInfo.rows.map((r) => [r.label.trim(), r]));

  const normalizedRows = requiredLabels.map((label) => {
    const found = existingMap.get(label);
    return found
      ? {
          label,
          value: found.value?.trim() || UNKNOWN_TEXT,
          note: found.note?.trim() || undefined,
        }
      : { label, value: UNKNOWN_TEXT };
  });

  for (const row of basicInfo.rows) {
    if (!requiredLabels.includes(row.label.trim())) {
      normalizedRows.push({
        label: row.label.trim(),
        value: row.value?.trim() || UNKNOWN_TEXT,
        note: row.note?.trim() || undefined,
      });
    }
  }

  return {
    rows: normalizedRows,
    scaleDetails: {
      zoneArea: basicInfo.scaleDetails?.zoneArea?.trim() || UNKNOWN_TEXT,
      buildingScale: basicInfo.scaleDetails?.buildingScale?.trim() || UNKNOWN_TEXT,
      plannedUnits: basicInfo.scaleDetails?.plannedUnits?.trim() || UNKNOWN_TEXT,
      rentalUnits: basicInfo.scaleDetails?.rentalUnits?.trim() || UNKNOWN_TEXT,
    },
    easyExplanation: (basicInfo.easyExplanation || []).filter(Boolean).slice(0, 5),
  };
}

export async function runBriefingAnalysis(params: {
  project: RedevelopmentProject;
  userType: UserType;
  userPdfs: ParsedUserPdf[];
  seoulOpenData: CollectedSeoulOpenApiData;
  portalData: PortalCollectionResult;
  referenceBundle: RetrievedReferenceBundle;
  userApiKey?: string;
}): Promise<BriefingAnalysisResult> {
  const { keys: candidateKeys, isUserProvided } = resolveGeminiApiKeys(params.userApiKey);
  if (candidateKeys.length === 0) {
    throw new BriefingAnalyzerError(400, {
      errorCode: 'MISSING_API_KEY',
      message: 'AI 브리핑 분석을 위한 GEMINI_API_KEY가 서버에 설정되지 않았습니다.',
      setupGuide:
        '상단의 "내 API 키 설정" 버튼에서 개인 Gemini API 키를 입력하거나, 서버 환경변수 GEMINI_API_KEY를 설정해 주세요.',
    });
  }

  const collectedAt = new Date().toLocaleDateString('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const userPdfStatuses: BriefingSourceStatusItem[] = params.userPdfs.map((pdf, idx) => ({
    id: `user-pdf-${idx + 1}`,
    name: `사용자 업로드 PDF: ${pdf.fileName}`,
    category: 'user_pdf',
    status: pdf.readable ? 'loaded' : 'unreadable',
    recordCount: pdf.pageCount,
    note: pdf.readable
      ? `${pdf.pageCount}페이지 텍스트 추출 완료 (개인·내부자료 최우선 반영)`
      : `문서 읽기 실패: ${pdf.errorMessage || '텍스트를 추출할 수 없습니다.'}`,
  }));

  const allSourceStatuses: BriefingSourceStatusItem[] = [
    ...params.referenceBundle.sourceStatuses,
    ...userPdfStatuses,
    ...params.seoulOpenData.sourceStatuses,
    params.portalData.sourceStatus,
  ];

  const warnings: string[] = [
    ...params.seoulOpenData.warnings,
    ...(params.portalData.warning ? [params.portalData.warning] : []),
    ...userPdfStatuses
      .filter((s) => s.status === 'unreadable')
      .map((s) => `${s.name}: ${s.note}`),
  ];

  const prompt = buildContextPrompt({
    project: params.project,
    userType: params.userType,
    collectedAt,
    userPdfs: params.userPdfs,
    seoulOpenData: params.seoulOpenData,
    portalData: params.portalData,
    referenceBundle: params.referenceBundle,
  });

  let rawResponseText = '';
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
            '당신은 서울특별시 정비사업(재개발·재건축·소규모정비 등) 전문 법률·행정 분석가입니다. 확보된 공식 데이터, 법령·지침, 사용자 첨부 자료에만 근거하여 정확하고 추측 없는 JSON 결과를 생성하며, 모든 설명은 정비사업을 처음 접하는 사용자도 쉽게 이해할 수 있도록 풀어서 작성합니다.',
          responseMimeType: 'application/json',
          responseSchema: BRIEFING_RESPONSE_SCHEMA,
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
      rawResponseText = response.text || '';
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
    console.error('[briefingAnalyzer] Gemini generateContent error:', sanitizedMsg.slice(0, 500));

    if (rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')) {
      throw new BriefingAnalyzerError(429, {
        errorCode: 'AI_QUOTA_EXCEEDED',
        message: 'AI 분석 요청 한도(Quota)가 초과되었습니다. 잠시 후 다시 시도해 주세요.',
        setupGuide: isUserProvided
          ? '입력하신 개인 API 키의 호출 한도가 초과되었습니다. 상단 "내 API 키 설정"에서 키를 확인하거나 삭제해 주세요.'
          : '상단 "내 API 키 설정" 버튼에서 개인 Gemini API 키를 등록하면 바로 분석을 이어갈 수 있습니다.',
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
          ? '입력하신 개인 Gemini API 키가 유효하지 않아 분석을 진행할 수 없습니다.'
          : '서버의 GEMINI_API_KEY가 유효하지 않아 분석을 진행할 수 없습니다.',
        setupGuide: isUserProvided
          ? '상단 "내 API 키 설정"에서 올바른 Gemini API 키를 다시 입력하거나 삭제해 주세요.'
          : '상단 "내 API 키 설정"에서 개인 API 키를 입력하거나 서버 환경변수 GEMINI_API_KEY를 확인해 주세요.',
      });
    }
    throw new BriefingAnalyzerError(500, {
      errorCode: 'UPSTREAM_ERROR',
      message: 'AI 브리핑 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
      setupGuide: sanitizedMsg ? `원인: ${sanitizedMsg.slice(0, 220)}` : undefined,
    });
  }

  let parsed: GeminiStructuredPayload;
  try {
    parsed = JSON.parse(rawResponseText) as GeminiStructuredPayload;
  } catch {
    throw new BriefingAnalyzerError(500, {
      errorCode: 'UPSTREAM_ERROR',
      message: 'AI 분석 응답을 구조화된 데이터로 해석하지 못했습니다. 다시 시도해 주세요.',
    });
  }

  const allowedPortalUrls = new Set(params.portalData.links.map((l) => l.url));

  const sortedAnnouncements = [...(parsed.announcements?.items || [])]
    .map((item) => {
      const candidateUrl = (item.sourceUrl || '').trim();
      const validUrl =
        candidateUrl &&
        isSafeHttpUrl(candidateUrl) &&
        (allowedPortalUrls.has(candidateUrl) ||
          candidateUrl.includes('seoul.go.kr') ||
          candidateUrl.includes('law.go.kr'))
          ? candidateUrl
          : undefined;
      return {
        ...item,
        publishedDate: item.publishedDate?.trim() || UNKNOWN_TEXT,
        issuer: item.issuer?.trim() || UNKNOWN_TEXT,
        noticeNumber: item.noticeNumber?.trim() || UNKNOWN_TEXT,
        summary: item.summary?.trim() || UNKNOWN_TEXT,
        impactOnUserType: item.impactOnUserType?.trim() || UNKNOWN_TEXT,
        actionItems: item.actionItems?.trim() || UNKNOWN_TEXT,
        deadline: item.deadline?.trim() || '해당 없음 또는 확인되지 않음',
        sourceName: item.sourceName?.trim() || UNKNOWN_TEXT,
        sourceUrl: validUrl,
        relationNote: item.relationNote?.trim() || undefined,
      };
    })
    .sort((a, b) =>
      normalizeDateForSort(b.publishedDate).localeCompare(normalizeDateForSort(a.publishedDate))
    );

  const sortedSchedules = [...(parsed.schedules?.items || [])].sort((a, b) => {
    const da = normalizeDateForSort(a.startDate);
    const db = normalizeDateForSort(b.startDate);
    if (da === '00000000' && db !== '00000000') return 1;
    if (db === '00000000' && da !== '00000000') return -1;
    return da.localeCompare(db);
  });

  const orderedStages = [...(parsed.stages?.stages || [])].sort((a, b) => a.order - b.order);

  const rawComparison = parsed.announcements?.comparisonTable;
  let comparisonTable: NoticeComparisonTable | undefined;
  if (rawComparison && Array.isArray(rawComparison.columns) && rawComparison.columns.length > 0) {
    const indexedCols = rawComparison.columns.map((col, origIdx) => ({
      date: col.date?.trim() || UNKNOWN_TEXT,
      title: col.title?.trim() || '',
      origIdx,
      sortKey: normalizeDateForSort(col.date || ''),
    }));
    indexedCols.sort((a, b) => a.sortKey.localeCompare(b.sortKey));

    const columns = indexedCols.map((c, idx) => ({
      date: c.date,
      title: c.title,
      isLatest: idx === indexedCols.length - 1,
    }));

    const rows = (rawComparison.rows || []).map((row) => {
      const origValues = Array.isArray(row.valuesByNotice) ? row.valuesByNotice : [];
      const reorderedValues = indexedCols.map(
        (c) => origValues[c.origIdx]?.trim() || '확인되지 않음'
      );
      const trend = row.trend || 'unconfirmed';
      let summary = row.comparisonSummary?.trim() || '확인되지 않음';
      if (trend === 'increase' && !summary.includes('↑')) {
        summary = `${summary} ↑`;
      } else if (trend === 'decrease' && !summary.includes('↓')) {
        summary = `${summary} ↓`;
      } else if (trend === 'unchanged' && !summary.includes('변동 없음')) {
        summary = summary === '확인되지 않음' ? '변동 없음' : `${summary} (변동 없음)`;
      }
      return {
        item: row.item?.trim() || '항목',
        valuesByNotice: reorderedValues,
        comparisonSummary: summary,
        trend,
      };
    });

    comparisonTable = { columns, rows };
  }

  return {
    projectId: params.project.id,
    officialName: params.project.officialName,
    district: params.project.district,
    userType: params.userType,
    collectedAt,
    lawVerificationNote:
      parsed.lawVerificationNote?.trim() || params.referenceBundle.lawRevisionSummary,
    personalConflictAlerts: (parsed.personalConflictAlerts || []).filter(Boolean),
    warnings: Array.from(new Set(warnings)),
    sourceStatuses: allSourceStatuses,
    basicInfo: ensureBasicInfoRows(parsed.basicInfo),
    stages: {
      projectTypeSummary: parsed.stages?.projectTypeSummary?.trim() || params.project.projectType,
      currentStageName:
        parsed.stages?.currentStageName?.trim() || params.project.stage || UNKNOWN_TEXT,
      currentStageBasis: parsed.stages?.currentStageBasis?.trim() || UNKNOWN_TEXT,
      stages: orderedStages,
      easyExplanation: (parsed.stages?.easyExplanation || []).filter(Boolean).slice(0, 5),
    },
    schedules: {
      items: sortedSchedules,
      easyExplanation: (parsed.schedules?.easyExplanation || []).filter(Boolean).slice(0, 5),
    },
    announcements: {
      totalCount: sortedAnnouncements.length,
      collectedAt,
      items: sortedAnnouncements,
      comparisonTable,
      easyExplanation: (parsed.announcements?.easyExplanation || []).filter(Boolean).slice(0, 5),
    },
  };
}
