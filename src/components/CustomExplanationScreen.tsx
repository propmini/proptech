import { useId, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { PersonaIllustrationSvg } from './VisualGraphics';
import type {
  ApiErrorPayload,
  BriefingHandoffPayload,
  ChecklistItem,
  CustomExplanationCitation,
  CustomExplanationResult,
  RedevelopmentProject,
  UserType,
} from '../types/redevelopment';

const HANDOFF_STORAGE_KEY = 're_brief_handoff';

const BOX_TITLE_BY_USER_TYPE: Record<UserType, string> = {
  소유자: '소유자 입장에서 꼭 알아야 할 핵심 내용',
  조합원: '조합원 입장에서 꼭 알아야 할 핵심 내용',
  '주거용 세입자': '주거용 세입자 입장에서 꼭 알아야 할 핵심 내용',
  '상가·영업 세입자': '상가·영업 세입자 입장에서 꼭 알아야 할 핵심 내용',
  '조합 운영자': '조합 운영자 입장에서 꼭 알아야 할 핵심 내용',
};

const PERSONA_SUMMARY_BY_USER_TYPE: Record<
  UserType,
  {
    subtitle: string;
    rightSummary: string;
    actionSummary: string;
    cautionSummary: string;
  }
> = {
  소유자: {
    subtitle: '토지·건축물 권리가액, 조합원 지위 요건 및 동의·분양 선택 기준 중심 안내',
    rightSummary: '종전자산 감정평가액과 정비사업 동의 여부에 따라 분양권 또는 현금청산 권리가 결정됩니다.',
    actionSummary: '조합설립 동의서·분양신청 통지 시점과 투기과열지구 조합원 지위 양도 제한을 확인하세요.',
    cautionSummary: '공고된 분양신청 기간을 놓치면 현금청산 대상이 될 수 있으므로 마감일을 반드시 챙겨야 합니다.',
  },
  조합원: {
    subtitle: '분양신청, 추정 분담금, 총회 의결권 및 관리처분·이주 절차 중심 안내',
    rightSummary: '조합원 지위로 총회 의결권과 우선 분양신청권, 이주비 대출 및 종후자산 배정 권리를 가집니다.',
    actionSummary: '사업시행계획·관리처분계획 공람 시 비례율과 개인별 추정 분담금 산정 내역을 점검하세요.',
    cautionSummary: '총회 서면결의서 제출 전 정관·예산 변경 조항과 추가 분담금 변동 조건을 꼭 대조하세요.',
  },
  '주거용 세입자': {
    subtitle: '임대주택 입주 자격, 주거이전비·이사비 보상 및 보증금 보호 기준 중심 안내',
    rightSummary: '정비구역 공람공고일 기준 거주 요건을 충족하면 주거이전비·이사비 또는 임대주택 대상이 됩니다.',
    actionSummary: '전입신고일·실거주 증빙서류와 사업시행인가 이후 세입자 보상 신청 공고 일정을 확인하세요.',
    cautionSummary: '기준일 이후 전입하거나 보상 협의 전 무단 퇴거할 경우 주거이전비 지급 대상에서 제외될 수 있습니다.',
  },
  '상가·영업 세입자': {
    subtitle: '영업손실 보상, 휴업·폐업 보상 요건 및 상가 이전·권리금 대응 기준 중심 안내',
    rightSummary: '적법한 사업자등록과 영업 개시 기준일을 충족하면 휴업손실·시설이전비 등 영업보상을 청구할 수 있습니다.',
    actionSummary: '부가가치세 과세표준증명원·임대차계약서·인허가 서류 등 영업 실적 증빙을 미리 정리해 두세요.',
    cautionSummary: '구역 지정 공람공고일 이후 신규 개업·무허가 영업은 영업손실 보상 대상에서 제외될 수 있습니다.',
  },
  '조합 운영자': {
    subtitle: '총회 의결 절차, 시공자·협력업체 입찰, 회계 감사 및 정보공개 법적 의무 중심 안내',
    rightSummary: '도시정비법상 사업시행 주체로서 정관·총회 결의에 따라 정비사업과 예산을 투명하게 집행합니다.',
    actionSummary: '총회 소집 통지 기한, 전자입찰·수의계약 기준, 서울시 정비사업 정보몽땅 공개 기한을 준수하세요.',
    cautionSummary: '법정 서류 15일 이내 공개 의무 위반이나 총회 의결 없는 계약 체결은 형사 처벌 및 인가 취소 사유입니다.',
  },
};

interface CustomExplanationScreenProps {
  onBackToBriefing: () => void;
  userType?: UserType;
  selectedProject?: RedevelopmentProject | null;
  explanation?: CustomExplanationResult | null;
  isLoading?: boolean;
  isWaitingForBriefing?: boolean;
  error?: ApiErrorPayload | null;
  onRetry?: () => void;
  checkedItems?: Record<string, boolean>;
  onToggleChecklistItem?: (itemId: string) => void;
}

function readStoredHandoff(): BriefingHandoffPayload | null {
  try {
    const raw = sessionStorage.getItem(HANDOFF_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as BriefingHandoffPayload;
  } catch {
    return null;
  }
}

function isSafeHttpUrl(url?: string): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function CitationsFooter({
  citations,
  lawVerificationNote,
}: {
  citations: CustomExplanationCitation[];
  lawVerificationNote?: string;
}) {
  if (citations.length === 0 && !lawVerificationNote) return null;

  return (
    <div className="mt-8 rounded-[16px] border border-[#173F35]/20 bg-[#F7F7F2] p-6 md:p-[32px]">
      <h4 className="text-[20px] font-bold leading-[1.4] text-[#173F35]">
        참고 법령 · 공고문 · 자료 출처
      </h4>

      {lawVerificationNote && (
        <p className="mt-3 text-[20px] font-normal leading-[1.7] text-[#26332F]">
          <span className="font-bold text-[#173F35]">적용 법령 기준: </span>
          {lawVerificationNote}
        </p>
      )}

      {citations.length > 0 && (
        <ul className="mt-4 space-y-3 text-[20px] leading-[1.7] text-[#26332F]">
          {citations.map((cite, idx) => (
            <li
              key={`${cite.title}-${idx}`}
              className="flex flex-col gap-1.5 border-t border-[#173F35]/10 pt-3 first:border-t-0 first:pt-0 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
            >
              <div className="min-w-0 flex-1">
                <p className="font-bold text-[#26332F]">{cite.title}</p>
                <p className="font-normal text-[#26332F]">{cite.detail}</p>
              </div>
              {isSafeHttpUrl(cite.url) && (
                <a
                  href={cite.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-[8px] bg-[#173F35] px-3.5 py-2 text-[16px] font-semibold text-[#F7F7F2] transition-opacity hover:opacity-90"
                >
                  <span>원문 링크</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ChecklistGroup({
  title,
  description,
  items,
  checkedItems,
  onToggle,
}: {
  title: string;
  description: string;
  items: ChecklistItem[];
  checkedItems: Record<string, boolean>;
  onToggle: (itemId: string) => void;
}) {
  const totalCount = items.length;
  const checkedCount = items.filter((item) => Boolean(checkedItems[item.id])).length;
  const progressPct = totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;

  return (
    <div className="rounded-[16px] bg-[#F7F7F2] p-6 md:p-[32px]">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
        <h3 className="text-[22px] font-bold leading-[1.4] text-[#173F35]">{title}</h3>
        {totalCount > 0 && (
          <span className="shrink-0 text-[16px] font-bold text-[#173F35] tabular-nums">
            {checkedCount} / {totalCount} 항목 점검 완료 ({progressPct}%)
          </span>
        )}
      </div>
      <p className="mt-2 text-[18px] font-normal leading-[1.6] text-[#26332F]/85">
        {description}
      </p>

      {totalCount > 0 && (
        <div
          role="progressbar"
          aria-label={`${title} 점검 진행률`}
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#DCE7DF]"
        >
          <div
            className="h-full rounded-full bg-[#173F35] transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {items.length === 0 ? (
        <p className="mt-5 text-[20px] leading-[1.7] text-[#26332F]">
          현재 공개된 자료만으로는 확인하기 어렵습니다.
        </p>
      ) : (
        <ul className="mt-6 space-y-5">
          {items.map((item) => {
            const isChecked = Boolean(checkedItems[item.id]);
            return (
              <li
                key={item.id}
                className={`rounded-[14px] border p-5 transition-colors duration-150 ${
                  isChecked
                    ? 'border-[#173F35]/40 bg-[#DCE7DF]/45'
                    : 'border-[#173F35]/15 bg-white/85'
                }`}
              >
                <label className="flex cursor-pointer items-start gap-4">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggle(item.id)}
                    className="mt-1.5 h-6 w-6 shrink-0 cursor-pointer rounded-[6px] border-2 border-[#173F35] accent-[#173F35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173F35]"
                  />
                  <div className="min-w-0 flex-1">
                    <span
                      className={`block break-words text-[20px] font-semibold leading-[1.7] ${
                        isChecked ? 'text-[#173F35] line-through decoration-[#173F35]/50' : 'text-[#26332F]'
                      }`}
                    >
                      {item.text}
                    </span>
                    {item.reason && (
                      <p className="mt-2 break-words text-[20px] font-normal leading-[1.7] text-[#26332F]/85">
                        {item.reason}
                      </p>
                    )}
                  </div>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function CustomExplanationScreen({
  onBackToBriefing,
  userType,
  selectedProject,
  explanation,
  isLoading = false,
  isWaitingForBriefing = false,
  error = null,
  onRetry,
  checkedItems: externalCheckedItems,
  onToggleChecklistItem,
}: CustomExplanationScreenProps) {
  const stored = readStoredHandoff();
  const displayUserType = userType ?? stored?.userType ?? '소유자';
  const hasProject = Boolean(selectedProject?.officialName ?? stored?.officialName);

  // Accordion boxes start collapsed; multiple boxes can stay open simultaneously.
  const [openSections, setOpenSections] = useState<{
    section01: boolean;
    section02: boolean;
  }>({
    section01: false,
    section02: false,
  });

  // Fallback local check state if component is rendered standalone without lifted handler
  const [localCheckedItems, setLocalCheckedItems] = useState<Record<string, boolean>>({});
  const checkedItems = externalCheckedItems ?? localCheckedItems;

  const baseId = useId();
  const section01HeadingId = `${baseId}-section01-heading`;
  const section01PanelId = `${baseId}-section01-panel`;
  const section02HeadingId = `${baseId}-section02-heading`;
  const section02PanelId = `${baseId}-section02-panel`;

  function toggleSection(key: 'section01' | 'section02') {
    setOpenSections((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }

  function handleToggleCheck(itemId: string) {
    if (onToggleChecklistItem) {
      onToggleChecklistItem(itemId);
      return;
    }
    setLocalCheckedItems((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  }

  const section01Title =
    explanation?.section01.boxTitle || BOX_TITLE_BY_USER_TYPE[displayUserType];

  function renderSection01Body() {
    if (!hasProject) {
      return (
        <div className="rounded-[16px] bg-[#F7F7F2] p-6 font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] leading-[1.7] text-[#26332F] md:p-[32px]">
          <p>
            선택된 정비사업 정보가 없습니다. 이전 화면에서 정비사업과 사용자 유형을 먼저 선택해
            주세요.
          </p>
        </div>
      );
    }

    if (isLoading) {
      return (
        <div className="rounded-[16px] bg-[#F7F7F2] p-6 font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] leading-[1.7] text-[#26332F] md:p-[32px]">
          <p>
            {isWaitingForBriefing
              ? '브리핑 화면에서 자료를 수집하고 있어 완료되는 대로 이어서 맞춤 설명을 정리합니다...'
              : `${displayUserType} 입장에 맞춘 핵심 설명을 정리하고 있습니다...`}
          </p>
        </div>
      );
    }

    if (error) {
      return (
        <div className="rounded-[16px] bg-[#F7F7F2] p-6 font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] leading-[1.7] text-[#26332F] md:p-[32px]">
          <p className="break-words">{error.message}</p>
          {error.setupGuide && (
            <p className="mt-2 break-words text-[16px] leading-[1.6] text-[#26332F]/80">
              {error.setupGuide}
            </p>
          )}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 inline-flex h-[48px] items-center gap-2 rounded-[12px] bg-[#173F35] px-5 text-[18px] font-semibold text-[#F7F7F2] transition-opacity hover:opacity-90"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>다시 생성하기</span>
            </button>
          )}
        </div>
      );
    }

    if (!explanation) {
      return (
        <div className="rounded-[16px] bg-[#F7F7F2] p-6 font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] leading-[1.7] text-[#26332F] md:p-[32px]">
          <p>여기에 {displayUserType} 유형에 맞춘 설명이 표시됩니다.</p>
        </div>
      );
    }

    return (
      <div className="font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] leading-[1.8] text-[#26332F]">
        <div className="rounded-[16px] bg-[#F7F7F2] p-6 md:p-[32px]">
          <h3 className="text-[20px] font-bold leading-[1.5] text-[#173F35]">
            사업 유형 및 현재 진행 단계 요약
          </h3>
          <p className="mt-3 break-words text-[20px] font-normal leading-[1.8] text-[#26332F]">
            {explanation.section01.stageOverview}
          </p>
        </div>

        <div className="mt-8 space-y-8">
          {explanation.section01.items.map((item, idx) => (
            <article
              key={`${item.topicTitle}-${idx}`}
              className="rounded-[16px] bg-[#F7F7F2] p-6 md:p-[32px]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#173F35]/15 pb-4">
                <h3 className="text-[22px] font-bold leading-[1.4] text-[#173F35]">
                  {idx + 1}. {item.topicTitle}
                </h3>
                <span
                  className={`rounded-[8px] px-3 py-1 text-[16px] font-bold ${
                    item.stagePriority === 'current_priority'
                      ? 'bg-[#B45309] text-[#F7F7F2]'
                      : item.stagePriority === 'upcoming_stage'
                        ? 'bg-[#DCE7DF] text-[#173F35]'
                        : 'bg-[#E5E7EB] text-[#26332F]'
                  }`}
                >
                  {item.stagePriorityLabel}
                </span>
              </div>

              <div className="mt-6 space-y-6 text-[20px] leading-[1.8] text-[#26332F]">
                <div>
                  <h4 className="font-bold text-[#26332F]">1) 이 제도·절차는 무엇인가요?</h4>
                  <p className="mt-2 break-words font-normal text-[#26332F]">{item.whatItIs}</p>
                </div>

                <div>
                  <h4 className="font-bold text-[#26332F]">
                    2) {displayUserType}에게 왜 중요한가요?
                  </h4>
                  <p className="mt-2 break-words font-normal text-[#26332F]">{item.whyItMatters}</p>
                </div>

                <div className="rounded-[12px] border border-[#173F35]/20 bg-white/85 p-5">
                  <h4 className="font-bold text-[#173F35]">
                    3) 이 사업에서 실제로 확인된 내용
                  </h4>
                  <p className="mt-2 break-words font-normal text-[#26332F]">
                    {item.confirmedInProject}
                  </p>
                </div>

                <div className="rounded-[12px] border border-[#173F35]/15 bg-[#DCE7DF]/35 p-5">
                  <h4 className="font-bold text-[#26332F]">
                    4) 일반적인 정비사업 제도 기준 (참고용 일반 안내)
                  </h4>
                  <p className="mt-2 break-words font-normal text-[#26332F]">
                    {item.generalRuleNote}
                  </p>
                </div>

                <div>
                  <h4 className="font-bold text-[#26332F]">
                    5) 앞으로 무엇을 확인하고 준비해야 하나요?
                  </h4>
                  <p className="mt-2 break-words font-normal text-[#26332F]">{item.nextAction}</p>
                </div>

                <div>
                  <h4 className="font-bold text-[#26332F]">6) 주의해야 할 사항</h4>
                  <p className="mt-2 break-words font-normal text-[#26332F]">{item.caution}</p>
                </div>
              </div>
            </article>
          ))}
        </div>

        <CitationsFooter
          citations={explanation.section01.citations}
          lawVerificationNote={explanation.lawVerificationNote}
        />
      </div>
    );
  }

  function renderSection02Body() {
    if (!hasProject) {
      return (
        <div className="rounded-[16px] bg-[#F7F7F2] p-6 font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] leading-[1.7] text-[#26332F] md:p-[32px]">
          <p>
            선택된 정비사업 정보가 없습니다. 이전 화면에서 정비사업과 사용자 유형을 먼저 선택해
            주세요.
          </p>
        </div>
      );
    }

    if (isLoading) {
      return (
        <div className="rounded-[16px] bg-[#F7F7F2] p-6 font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] leading-[1.7] text-[#26332F] md:p-[32px]">
          <p>
            {isWaitingForBriefing
              ? '브리핑 자료 수집이 완료되는 대로 실전 점검 체크리스트를 구성합니다...'
              : `${displayUserType} 입장 및 현재 진행 단계에 맞춘 실전 점검 체크리스트를 작성하고 있습니다...`}
          </p>
        </div>
      );
    }

    if (error) {
      return (
        <div className="rounded-[16px] bg-[#F7F7F2] p-6 font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] leading-[1.7] text-[#26332F] md:p-[32px]">
          <p className="break-words">{error.message}</p>
          {error.setupGuide && (
            <p className="mt-2 break-words text-[16px] leading-[1.6] text-[#26332F]/80">
              {error.setupGuide}
            </p>
          )}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 inline-flex h-[48px] items-center gap-2 rounded-[12px] bg-[#173F35] px-5 text-[18px] font-semibold text-[#F7F7F2] transition-opacity hover:opacity-90"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>다시 생성하기</span>
            </button>
          )}
        </div>
      );
    }

    if (!explanation) {
      return (
        <div className="rounded-[16px] bg-[#F7F7F2] p-6 font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] leading-[1.7] text-[#26332F] md:p-[32px]">
          <p>여기에 조합·구청 문의용 핵심 질문지와 실전 점검 체크리스트가 표시됩니다.</p>
        </div>
      );
    }

    const unionItems = explanation.section02.unionQuestions;
    const districtItems = explanation.section02.districtOfficeQuestions;
    const selfItems = explanation.section02.selfCheckItems;
    const unionChecked = unionItems.filter((item) => Boolean(checkedItems[item.id])).length;
    const districtChecked = districtItems.filter((item) => Boolean(checkedItems[item.id])).length;
    const selfChecked = selfItems.filter((item) => Boolean(checkedItems[item.id])).length;
    const totalItemsCount = unionItems.length + districtItems.length + selfItems.length;
    const totalCheckedCount = unionChecked + districtChecked + selfChecked;
    const overallProgressPct =
      totalItemsCount > 0 ? Math.round((totalCheckedCount / totalItemsCount) * 100) : 0;

    return (
      <div className="space-y-7 font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] leading-[1.7] text-[#26332F]">
        {/* Real-time Overall Checklist Progress Bar */}
        <div className="rounded-[16px] border border-[#173F35]/20 bg-[#F7F7F2] p-6 md:p-7">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[15px] font-medium text-[#26332F]/75">
                전체 실전 점검 체크리스트 진행률
              </p>
              <p className="mt-1 text-[24px] font-extrabold text-[#173F35] tabular-nums">
                {totalCheckedCount} / {totalItemsCount} 항목 점검 완료
              </p>
            </div>
            <p className="text-[28px] font-extrabold leading-none text-[#173F35] tabular-nums">
              {overallProgressPct}%
            </p>
          </div>

          <div
            role="progressbar"
            aria-label="전체 체크리스트 점검 진행률"
            aria-valuenow={overallProgressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-4 h-3.5 w-full overflow-hidden rounded-full bg-[#DCE7DF]"
          >
            <div
              className="h-full rounded-full bg-[#173F35] transition-all duration-200"
              style={{ width: `${overallProgressPct}%` }}
            />
          </div>

          <p className="mt-3 text-[15px] font-medium text-[#26332F]/80 tabular-nums">
            조합 문의 {unionChecked}/{unionItems.length} · 구청 문의 {districtChecked}/
            {districtItems.length} · 자가 점검 {selfChecked}/{selfItems.length}
          </p>
        </div>

        <ChecklistGroup
          title="조합에 문의할 사항"
          description="조합(또는 추진위원회·사업시행자)에 전화나 방문, 서면으로 바로 물어볼 수 있는 핵심 질문입니다."
          items={unionItems}
          checkedItems={checkedItems}
          onToggle={handleToggleCheck}
        />

        <ChecklistGroup
          title="구청에 문의할 사항"
          description={`관할 ${explanation.district}청 정비사업 담당 부서에 직접 확인하면 좋은 행정·인가·보상 관련 질문입니다.`}
          items={districtItems}
          checkedItems={checkedItems}
          onToggle={handleToggleCheck}
        />

        <ChecklistGroup
          title="스스로 확인해야 할 사항"
          description="권리 누락이나 경제적 손해를 막기 위해 본인이 직접 챙겨야 할 서류, 신청 기한, 공고문, 자격 요건입니다."
          items={selfItems}
          checkedItems={checkedItems}
          onToggle={handleToggleCheck}
        />

        <CitationsFooter citations={explanation.section02.citations} />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#F7F7F2] font-['Pretendard_Variable',Pretendard,sans-serif] text-[#26332F]">
      <main className="mx-auto w-full max-w-[1400px] px-6 py-14 md:px-10 md:py-20">
        <header className="flex flex-col items-center gap-6 md:grid md:grid-cols-[160px_minmax(0,1fr)_160px] md:items-center md:gap-6">
          <button
            type="button"
            onClick={onBackToBriefing}
            className="h-[56px] w-[160px] shrink-0 self-start whitespace-pre rounded-[12px] bg-[#173F35] text-[20px] font-semibold text-[#F7F7F2] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173F35] md:justify-self-start"
          >
            {'←  브리핑'}
          </button>

          <h1 className="text-center text-[36px] font-extrabold leading-[1.25] tracking-[-0.02em] text-[#173F35] sm:text-[42px] md:text-[48px]">
            사용자 맞춤 설명
          </h1>

          <div className="hidden md:block" aria-hidden="true" />
        </header>

        {/* 페르소나 일러스트 배너 + 핵심 권리·주의사항 3줄 요약 그래픽 카드 */}
        {(() => {
          const personaMeta = PERSONA_SUMMARY_BY_USER_TYPE[displayUserType];
          const projectName =
            explanation?.officialName ?? selectedProject?.officialName ?? stored?.officialName;
          const projectDistrict =
            explanation?.district ?? selectedProject?.district ?? stored?.district;
          const projectStage =
            explanation?.currentStage ?? selectedProject?.stage ?? stored?.stage;

          return (
            <section
              aria-label={`${displayUserType} 맞춤형 권리 및 주의사항 요약`}
              className="mt-8 overflow-hidden rounded-[24px] bg-gradient-to-br from-[#173F35] via-[#13362D] to-[#0D2720] p-6 text-[#F7F7F2] md:p-8"
            >
              <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
                <div className="mx-auto w-full max-w-[220px] md:mx-0">
                  <PersonaIllustrationSvg userType={displayUserType} className="h-auto w-full" />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[14px] font-medium text-[#B8D0C4]">
                    <span>{displayUserType} 전용 브리핑</span>
                    {projectName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#F7F7F2]">{projectName}</span>
                      </>
                    )}
                    {projectDistrict && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{projectDistrict}</span>
                      </>
                    )}
                    {projectStage && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#E6C983]">{projectStage}</span>
                      </>
                    )}
                  </div>

                  <h2 className="mt-2 text-balance text-[24px] font-extrabold leading-[1.3] tracking-[-0.02em] text-[#F7F7F2] md:text-[30px]">
                    {displayUserType} 입장에서 꼭 챙겨야 할 핵심 권리와 주의사항
                  </h2>
                  <p className="mt-2 text-[16px] leading-[1.55] text-[#DCE7DF]">
                    {personaMeta.subtitle}
                  </p>
                </div>
              </div>

              {/* 핵심 권리 · 필수 확인 · 주의사항 3줄 요약 그래픽 카드 */}
              <div className="mt-6 grid grid-cols-1 gap-3.5 border-t border-[#F7F7F2]/15 pt-6 md:grid-cols-3">
                <div className="rounded-[14px] border border-[#F7F7F2]/14 bg-[#0B221C]/55 p-4">
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#DCE7DF]/15 text-[#86EFAC]"
                    >
                      <ShieldCheck className="h-4 w-4" />
                    </span>
                    <p className="text-[15px] font-bold text-[#F7F7F2]">01. 핵심 권리</p>
                  </div>
                  <p className="mt-2.5 text-[14px] leading-[1.6] text-[#DCE7DF]">
                    {personaMeta.rightSummary}
                  </p>
                </div>

                <div className="rounded-[14px] border border-[#F7F7F2]/14 bg-[#0B221C]/55 p-4">
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#DCE7DF]/15 text-[#E6C983]"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </span>
                    <p className="text-[15px] font-bold text-[#F7F7F2]">02. 지금 확인할 사항</p>
                  </div>
                  <p className="mt-2.5 text-[14px] leading-[1.6] text-[#DCE7DF]">
                    {personaMeta.actionSummary}
                  </p>
                </div>

                <div className="rounded-[14px] border border-[#E6C983]/35 bg-[#0B221C]/65 p-4">
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#B45309]/30 text-[#FCD34D]"
                    >
                      <ShieldAlert className="h-4 w-4" />
                    </span>
                    <p className="text-[15px] font-bold text-[#FCD34D]">03. 핵심 주의사항</p>
                  </div>
                  <p className="mt-2.5 text-[14px] leading-[1.6] text-[#F7F7F2]/95">
                    {personaMeta.cautionSummary}
                  </p>
                </div>
              </div>
            </section>
          );
        })()}

        {/* Loading Banner */}
        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="mt-10 flex flex-col items-center justify-center gap-4 rounded-[20px] bg-[#DCE7DF] p-8 text-center"
          >
            <Loader2 className="h-9 w-9 animate-spin text-[#173F35]" aria-hidden="true" />
            <div>
              <p className="text-[22px] font-semibold text-[#173F35]">
                {isWaitingForBriefing
                  ? '브리핑 자료 수집을 마무리한 뒤 맞춤 설명을 준비하고 있습니다.'
                  : `${displayUserType} 맞춤형 설명과 실전 점검 체크리스트를 작성하고 있습니다.`}
              </p>
              <p className="mt-2 text-[18px] text-[#26332F]">
                브리핑 화면에서 수집·분석한 공고문과 법령·절차 안내서, 첨부 자료를 바탕으로
                정리 중입니다.
              </p>
            </div>
          </div>
        )}

        {/* Error Banner */}
        {!isLoading && error && (
          <div
            role="alert"
            className="mt-10 rounded-[20px] border-2 border-[#B45309]/40 bg-[#F7F7F2] p-6 md:p-8"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-1 h-6 w-6 shrink-0 text-[#B45309]" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h2 className="text-[20px] font-bold text-[#26332F]">
                  사용자 맞춤 설명을 생성하지 못했습니다.
                </h2>
                <p className="mt-2 break-words text-[18px] leading-[1.6] text-[#26332F]">{error.message}</p>
                {error.setupGuide && (
                  <p className="mt-2 break-words text-[16px] leading-[1.6] text-[#26332F]/85">
                    {error.setupGuide}
                  </p>
                )}
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="mt-4 inline-flex h-[48px] items-center gap-2 rounded-[12px] bg-[#173F35] px-5 text-[18px] font-semibold text-[#F7F7F2] transition-opacity hover:opacity-90"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    <span>다시 생성하기</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Conflict & Partial Data Limitation Banners */}
        {!isLoading &&
          explanation &&
          (explanation.conflictNotices.length > 0 || explanation.unavailableSources.length > 0) && (
            <div className="mt-10 space-y-4">
              {explanation.conflictNotices.length > 0 && (
                <div
                  role="note"
                  className="rounded-[16px] border-2 border-[#B45309]/35 bg-[#FEF3C7]/60 p-6"
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle
                      className="mt-1 h-6 w-6 shrink-0 text-[#B45309]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[20px] font-bold text-[#26332F]">
                        자료 간 내용 불일치 및 적용 기준 안내
                      </h2>
                      <ul className="mt-2 list-disc space-y-2 pl-5 text-[18px] leading-[1.7] text-[#26332F]">
                        {explanation.conflictNotices.map((notice, idx) => (
                          <li key={idx} className="break-words">
                            {notice}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {explanation.unavailableSources.length > 0 && (
                <div className="rounded-[16px] border border-[#173F35]/20 bg-white/85 p-6">
                  <div className="flex items-start gap-3">
                    <Info
                      className="mt-1 h-6 w-6 shrink-0 text-[#173F35]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[18px] font-bold text-[#173F35]">
                        일부 자료 미확보에 따른 분석 범위 안내
                      </h2>
                      <ul className="mt-2 space-y-2 text-[16px] leading-[1.6] text-[#26332F]">
                        {explanation.unavailableSources.map((src, idx) => (
                          <li key={`${src.name}-${idx}`} className="break-words">
                            <span className="font-semibold text-[#173F35]">{src.name}</span>:{' '}
                            {src.reason} — {src.limitation}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

        <div className="mt-14 flex flex-col gap-6 md:mt-16 md:gap-7">
          {/* 01. 입장별 맞춤 설명 */}
          <section
            aria-labelledby={section01HeadingId}
            className="w-full rounded-[20px] bg-[#DCE7DF] p-[32px]"
          >
            <div className="flex items-start justify-between gap-6">
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-normal leading-[1.4] text-[#26332F]">
                  01. 입장별 맞춤 설명
                </p>
                <h2
                  id={section01HeadingId}
                  className="mt-2 text-[22px] font-medium leading-[1.4] text-[#26332F]"
                >
                  {section01Title}
                </h2>
              </div>

              <button
                type="button"
                aria-expanded={openSections.section01}
                aria-controls={section01PanelId}
                aria-label={
                  openSections.section01
                    ? '01. 입장별 맞춤 설명 접기'
                    : '01. 입장별 맞춤 설명 펼치기'
                }
                onClick={() => toggleSection('section01')}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173F35]"
              >
                <svg
                  width="18"
                  height="14"
                  viewBox="0 0 18 14"
                  fill="none"
                  aria-hidden="true"
                  className={`transition-transform duration-300 ease-out motion-reduce:transition-none ${
                    openSections.section01 ? 'rotate-180' : 'rotate-0'
                  }`}
                >
                  <path d="M9 14L0 0H18L9 14Z" fill="#173F35" />
                </svg>
              </button>
            </div>

            <div
              id={section01PanelId}
              role="region"
              aria-labelledby={section01HeadingId}
              aria-hidden={!openSections.section01}
              inert={!openSections.section01}
              className={`grid transition-[grid-template-rows,opacity,margin-top] duration-300 ease-out motion-reduce:transition-none ${
                openSections.section01
                  ? 'visible mt-6 grid-rows-[1fr] opacity-100'
                  : 'invisible mt-0 grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="min-w-0 overflow-hidden">{renderSection01Body()}</div>
            </div>
          </section>

          {/* 조합·구청 문의용 핵심 질문지 / 실전 점검 체크리스트 */}
          <section
            aria-labelledby={section02HeadingId}
            className="w-full rounded-[20px] bg-[#DCE7DF] p-[32px]"
          >
            <div className="flex items-start justify-between gap-6">
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-normal leading-[1.4] text-[#26332F]">
                  조합·구청 문의용 핵심 질문지
                </p>
                <h2
                  id={section02HeadingId}
                  className="mt-2 text-[22px] font-medium leading-[1.4] text-[#26332F]"
                >
                  실전 점검 체크리스트
                </h2>
              </div>

              <button
                type="button"
                aria-expanded={openSections.section02}
                aria-controls={section02PanelId}
                aria-label={
                  openSections.section02
                    ? '실전 점검 체크리스트 접기'
                    : '실전 점검 체크리스트 펼치기'
                }
                onClick={() => toggleSection('section02')}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173F35]"
              >
                <svg
                  width="18"
                  height="14"
                  viewBox="0 0 18 14"
                  fill="none"
                  aria-hidden="true"
                  className={`transition-transform duration-300 ease-out motion-reduce:transition-none ${
                    openSections.section02 ? 'rotate-180' : 'rotate-0'
                  }`}
                >
                  <path d="M9 14L0 0H18L9 14Z" fill="#173F35" />
                </svg>
              </button>
            </div>

            <div
              id={section02PanelId}
              role="region"
              aria-labelledby={section02HeadingId}
              aria-hidden={!openSections.section02}
              inert={!openSections.section02}
              className={`grid transition-[grid-template-rows,opacity,margin-top] duration-300 ease-out motion-reduce:transition-none ${
                openSections.section02
                  ? 'visible mt-6 grid-rows-[1fr] opacity-100'
                  : 'invisible mt-0 grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="min-w-0 overflow-hidden">{renderSection02Body()}</div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
