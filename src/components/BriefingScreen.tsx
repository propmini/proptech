import { useEffect, useId, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  Clock,
  ExternalLink,
  HelpCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type {
  ApiErrorPayload,
  BriefingAnalysisResult,
  BriefingScheduleItem,
  ComparisonTrend,
  NoticeComparisonTable,
  RedevelopmentProject,
  ScheduleStatus,
  StageStatus,
  UserType,
} from '../types/redevelopment';
import {
  ArchitectureStageGaugeSvg,
  SpecMetricIcon,
  StageVisualRoadmap,
} from './VisualGraphics';

interface AccordionSectionConfig {
  id: 'basic-info' | 'stage-visualization' | 'schedule-visualization' | 'notice-analysis';
  subtitle: string;
  title: string;
  placeholder: string;
}

const BRIEFING_SECTIONS: AccordionSectionConfig[] = [
  {
    id: 'basic-info',
    subtitle: '01. 사업 기본 설명',
    title: '이 정비사업은 어떤 곳에서 무엇을 하는 사업인가요?',
    placeholder: '여기에 사업 기본 설명이 표시됩니다.',
  },
  {
    id: 'stage-visualization',
    subtitle: '02. 사업 단계 시각화',
    title: '전체 절차 중 지금 어디까지 왔나요?',
    placeholder: '여기에 사업 단계 시각화가 표시됩니다.',
  },
  {
    id: 'schedule-visualization',
    subtitle: '03. 주요 일정 시각화',
    title: '지나온 일정과 앞으로 챙겨야 할 날짜',
    placeholder: '여기에 주요 일정 시각화가 표시됩니다.',
  },
  {
    id: 'notice-analysis',
    subtitle: '04. 공고문 전체 분석 (최신 공고문 우선 정렬)',
    title: '이 사업과 관련된 공고문과 쉬운 해설',
    placeholder: '여기에 공고문 분석 내용이 표시됩니다.',
  },
];

interface BriefingScreenProps {
  onBackToSearch: () => void;
  onGoToCustomExplanation: () => void;
  userType: UserType;
  selectedProject: RedevelopmentProject | null;
  analysis: BriefingAnalysisResult | null;
  isLoading: boolean;
  error: ApiErrorPayload | null;
  onRetry: () => void;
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

function getScheduleStatusMeta(status: ScheduleStatus): {
  label: string;
  badgeClass: string;
} {
  switch (status) {
    case 'completed':
      return {
        label: '완료',
        badgeClass: 'bg-[#173F35] text-[#F7F7F2]',
      };
    case 'in_progress':
      return {
        label: '진행 중',
        badgeClass: 'bg-[#B45309] text-[#F7F7F2]',
      };
    case 'upcoming':
      return {
        label: '예정',
        badgeClass: 'bg-[#E5E7EB] text-[#26332F]',
      };
    default:
      return {
        label: '미확정',
        badgeClass: 'border border-[#26332F]/35 bg-white text-[#26332F]',
      };
  }
}

function getStageStatusMeta(status: StageStatus): {
  label: string;
  circleClass: string;
  cardClass: string;
  badgeClass: string;
  lineClass: string;
} {
  switch (status) {
    case 'completed':
      return {
        label: '완료',
        circleClass: 'bg-[#173F35] text-[#F7F7F2] border-[#173F35]',
        cardClass: 'border-[#173F35]/25 bg-white',
        badgeClass: 'bg-[#173F35] text-[#F7F7F2]',
        lineClass: 'bg-[#173F35]',
      };
    case 'in_progress':
      return {
        label: '현재 진행 중',
        circleClass: 'bg-[#B45309] text-[#F7F7F2] border-[#B45309] ring-4 ring-[#B45309]/20',
        cardClass: 'border-2 border-[#B45309] bg-[#FFFBEB]',
        badgeClass: 'bg-[#B45309] text-[#F7F7F2]',
        lineClass: 'bg-[#B45309]',
      };
    case 'upcoming':
      return {
        label: '예정',
        circleClass: 'bg-[#E5E7EB] text-[#4B5563] border-[#CBD5E1]',
        cardClass: 'border-[#D1D5DB] bg-[#F8FAFC]',
        badgeClass: 'bg-[#E5E7EB] text-[#374151]',
        lineClass: 'bg-[#CBD5E1]',
      };
    default:
      return {
        label: '확인 필요',
        circleClass: 'bg-white text-[#26332F] border-dashed border-2 border-[#26332F]/50',
        cardClass: 'border-dashed border-2 border-[#26332F]/30 bg-white/75',
        badgeClass: 'border border-[#26332F]/40 bg-white text-[#26332F]',
        lineClass: 'bg-[#CBD5E1]',
      };
  }
}

function getComparisonTrendMeta(trend: ComparisonTrend): {
  label: string;
  badgeClass: string;
} {
  switch (trend) {
    case 'increase':
      return {
        label: '증가 ↑',
        badgeClass: 'bg-[#DCE7DF] text-[#173F35] border border-[#173F35]/30',
      };
    case 'decrease':
      return {
        label: '감소 ↓',
        badgeClass: 'bg-[#FFEDD5] text-[#9A3412] border border-[#C2410C]/30',
      };
    case 'unchanged':
      return {
        label: '변동 없음 -',
        badgeClass: 'bg-[#E2E8F0] text-[#334155] border border-[#94A3B8]/40',
      };
    case 'new':
      return {
        label: '신규 확인',
        badgeClass: 'bg-[#DBEAFE] text-[#1E40AF] border border-[#2563EB]/30',
      };
    default:
      return {
        label: '비교 불가',
        badgeClass: 'bg-[#F3F4F6] text-[#4B5563] border border-[#D1D5DB]',
      };
  }
}

const LOADING_STEPS = [
  {
    number: '1',
    title: '서울시 공공데이터 조회',
    description: '정비사업 통계·고시·입찰 정보 수집',
  },
  {
    number: '2',
    title: '현행 법령·고시 대조',
    description: '도시정비법·시행규칙·절차도 검토',
  },
  {
    number: '3',
    title: '입장별 맞춤 브리핑 생성',
    description: '선택하신 유형 기준 쉬운 해설 정리',
  },
] as const;

function extractFloorAreaRatio(
  rows: BriefingAnalysisResult['basicInfo']['rows'],
  buildingScale: string
): string | null {
  const ratioRow = rows.find((row) => row.label.includes('용적률'));
  if (ratioRow && ratioRow.value.trim() && !ratioRow.value.includes('확인되지 않음')) {
    return ratioRow.value.trim();
  }
  const combined = [buildingScale, ...rows.map((r) => `${r.label} ${r.value} ${r.note || ''}`)].join(' ');
  const match = combined.match(/용적률\s*[:：]?\s*([0-9.,]+\s*%)/);
  if (match) return match[1];
  return null;
}

function inferDashboardProgress(
  analysis: BriefingAnalysisResult | null,
  selectedProject: RedevelopmentProject | null
): number {
  if (analysis && analysis.stages.stages.length > 0) {
    const total = analysis.stages.stages.length;
    const completed = analysis.stages.stages.filter((s) => s.status === 'completed').length;
    const inProgress = analysis.stages.stages.filter((s) => s.status === 'in_progress').length;
    return Math.min(100, Math.round(((completed + inProgress * 0.5) / total) * 100));
  }
  const stageText = (selectedProject?.stage || '').replace(/\s+/g, '');
  if (!stageText) return 20;
  if (stageText.includes('준공') || stageText.includes('입주') || stageText.includes('청산')) return 95;
  if (stageText.includes('착공')) return 88;
  if (stageText.includes('이주') || stageText.includes('철거')) return 78;
  if (stageText.includes('관리처분')) return 68;
  if (stageText.includes('사업시행')) return 55;
  if (stageText.includes('조합')) return 42;
  if (stageText.includes('추진위')) return 28;
  return 16;
}

function EasyExplanationBox({ lines }: { lines: string[] }) {
  const safeLines = lines.filter((line) => line.trim().length > 0).slice(0, 5);
  return (
    <div className="mt-[24px] rounded-[20px] bg-[#173F35] p-[32px] text-left font-['Pretendard_Variable',Pretendard,sans-serif]">
      <h3 className="text-left font-['Pretendard_Variable',Pretendard,sans-serif] text-[24px] font-bold leading-[1.4] text-[#F7F7F2]">
        쉬운 내용 설명
      </h3>
      {safeLines.length > 0 ? (
        <ul className="mt-[16px] space-y-2.5 text-left font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] font-normal leading-[1.8] text-[#F7F7F2]">
          {safeLines.map((line, index) => (
            <li key={index} className="break-words">
              {line}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-[16px] text-left font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] font-normal leading-[1.8] text-[#F7F7F2]">
          현재 확보한 자료에서 확인되지 않음
        </p>
      )}
    </div>
  );
}

function NoticeComparisonBox({ table }: { table?: NoticeComparisonTable }) {
  const hasRows = Boolean(table && table.columns.length > 0 && table.rows.length > 0);
  const changedRows = table
    ? table.rows.filter(
        (row) => row.trend === 'increase' || row.trend === 'decrease' || row.trend === 'new'
      )
    : [];
  const increaseCount = table
    ? table.rows.filter((row) => row.trend === 'increase').length
    : 0;
  const decreaseCount = table
    ? table.rows.filter((row) => row.trend === 'decrease').length
    : 0;
  const unchangedCount = table
    ? table.rows.filter((row) => row.trend === 'unchanged').length
    : 0;

  return (
    <div className="mt-[24px] w-full overflow-hidden rounded-[20px] bg-[#173F35] p-6 text-left font-['Pretendard_Variable',Pretendard,sans-serif] md:p-[32px]">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-left font-['Pretendard_Variable',Pretendard,sans-serif] text-[24px] font-bold leading-[1.4] text-[#F7F7F2]">
            고시 차수별 수치 변화 · 한 눈에 비교하기
          </h3>
          {hasRows && table && (
            <p className="mt-1 text-[15px] text-[#DCE7DF] tabular-nums">
              총 {table.columns.length}개 고시 차수 · 증가 {increaseCount}건 · 감소 {decreaseCount}건 · 변동 없음 {unchangedCount}건
            </p>
          )}
        </div>
      </div>

      {!hasRows || !table ? (
        <div className="mt-[16px] rounded-[12px] border border-[#BBCAC0] bg-[#F7F7F2] p-[16px] font-['Pretendard_Variable',Pretendard,sans-serif] text-[18px] leading-[1.6] text-[#26332F]">
          수집된 공고문에서 시점별로 비교할 수 있는 항목이 확인되지 않았습니다.
        </div>
      ) : (
        <>
          {/* Highlighted Change-Point Summary Box */}
          <div className="mt-5 rounded-[14px] border border-[#E5C97B] bg-[#FBF5E4] p-5 text-[#26332F]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[19px] font-bold text-[#5F4D23]">
                단일 고시만 보면 놓치기 쉬운 주요 변경 포인트
              </p>
              <span className="text-[15px] font-semibold text-[#5F4D23]/85 tabular-nums">
                전체 {table.rows.length}개 항목 중 변동·신규 {changedRows.length}건
              </span>
            </div>

            {changedRows.length > 0 ? (
              <ul className="mt-3.5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {changedRows.map((row, idx) => {
                  const trendMeta = getComparisonTrendMeta(row.trend);
                  return (
                    <li
                      key={`change-point-${row.item}-${idx}`}
                      className="flex items-start justify-between gap-3 rounded-[10px] border border-[#E5C97B]/70 bg-white/90 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[16px] font-bold text-[#173F35]">{row.item}</p>
                        <p className="mt-1 break-words text-[16px] leading-[1.5] text-[#26332F] tabular-nums">
                          {row.comparisonSummary}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 whitespace-nowrap rounded-[8px] px-2.5 py-1 text-[13px] font-bold ${trendMeta.badgeClass}`}
                      >
                        {trendMeta.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-2.5 text-[16px] leading-[1.6] text-[#5F4D23]">
                초기 고시 대비 수치 증가·감소가 확인된 항목이 없으며, 주요 계획 수치가 동일하게 유지되거나 비교 자료가 제한적입니다.
              </p>
            )}
          </div>

          <div className="mt-5 w-full max-w-full overflow-x-auto rounded-[12px] border border-[#BBCAC0] bg-[#F7F7F2]">
            <table className="w-max min-w-full border-separate border-spacing-0 text-left font-['Pretendard_Variable',Pretendard,sans-serif] text-[17px] leading-[1.6] text-[#26332F] tabular-nums">
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="sticky left-0 z-20 whitespace-nowrap border-b border-r border-[#BBCAC0] bg-[#DCE7DF] p-[16px] align-top text-[17px] font-bold leading-[1.5] text-[#26332F]"
                  >
                    비교 항목
                  </th>
                  {table.columns.map((col, colIdx) => (
                    <th
                      key={`${col.date}-${colIdx}`}
                      scope="col"
                      className={`min-w-[165px] border-b border-r border-[#BBCAC0] p-[16px] align-top text-[17px] font-bold leading-[1.5] ${
                        col.isLatest
                          ? 'border-x-2 border-x-[#173F35]/45 bg-[#CFE2D5] text-[#173F35]'
                          : 'bg-[#DCE7DF] text-[#26332F]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{col.date}</span>
                        {col.isLatest && (
                          <span className="inline-block whitespace-nowrap rounded-[6px] bg-[#173F35] px-2 py-0.5 text-[12px] font-bold text-[#F7F7F2]">
                            최신 고시
                          </span>
                        )}
                      </div>
                      {col.title && (
                        <div className="mt-1 max-w-[220px] break-words text-[13px] font-medium leading-[1.4] text-[#26332F]/80">
                          {col.title}
                        </div>
                      )}
                    </th>
                  ))}
                  <th
                    scope="col"
                    className="min-w-[220px] whitespace-nowrap border-b border-[#BBCAC0] bg-[#F4E9C8] p-[16px] align-top text-[17px] font-bold leading-[1.5] text-[#5F4D23]"
                  >
                    처음과 비교하면?
                  </th>
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row, rowIdx) => {
                  const isLastRow = rowIdx === table.rows.length - 1;
                  const rowBgClass = rowIdx % 2 === 0 ? 'bg-[#F7F7F2]' : 'bg-[#EBF0E9]';
                  const rowBorderBottom = isLastRow ? '' : 'border-b border-[#BBCAC0]';
                  const trendMeta = getComparisonTrendMeta(row.trend);

                  return (
                    <tr key={`${row.item}-${rowIdx}`}>
                      <th
                        scope="row"
                        className={`sticky left-0 z-10 whitespace-nowrap border-r border-[#BBCAC0] ${rowBorderBottom} ${rowBgClass} p-[16px] align-top text-[17px] font-bold leading-[1.5] text-[#26332F]`}
                      >
                        {row.item}
                      </th>
                      {table.columns.map((col, colIdx) => {
                        const cellVal = row.valuesByNotice[colIdx] || '확인되지 않음';
                        return (
                          <td
                            key={`${rowIdx}-${colIdx}`}
                            className={`min-w-[165px] border-r border-[#BBCAC0] ${rowBorderBottom} ${
                              col.isLatest
                                ? 'border-x-2 border-x-[#173F35]/45 bg-[#E3EFE7] font-bold text-[#173F35]'
                                : `${rowBgClass} font-normal text-[#26332F]`
                            } p-[16px] align-top text-[17px] leading-[1.55]`}
                          >
                            {cellVal}
                          </td>
                        );
                      })}
                      <td
                        className={`${rowBorderBottom} bg-[#FBF5E4] p-[16px] align-top text-[16px] leading-[1.55] text-[#5F4D23]`}
                      >
                        <span
                          className={`inline-block whitespace-nowrap rounded-[6px] px-2.5 py-0.5 text-[13px] font-bold ${trendMeta.badgeClass}`}
                        >
                          {trendMeta.label}
                        </span>
                        <p className="mt-1.5 font-semibold text-[#3F3316]">
                          {row.comparisonSummary}
                        </p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Comparison Summary */}
          <div className="mt-[16px] rounded-[12px] border border-[#BBCAC0] bg-[#F4E9C8] p-[16px] font-['Pretendard_Variable',Pretendard,sans-serif] text-[#5F4D23] md:hidden">
            <p className="text-[18px] font-bold leading-[1.6]">항목별 처음 대비 변화</p>
            <ul className="mt-3 space-y-2.5">
              {table.rows.map((row, rowIdx) => {
                const trendMeta = getComparisonTrendMeta(row.trend);
                return (
                  <li
                    key={`mobile-${row.item}-${rowIdx}`}
                    className="border-t border-[#BBCAC0] pt-2.5 text-[17px] leading-[1.55]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-[#26332F]">{row.item}</p>
                      <span
                        className={`shrink-0 whitespace-nowrap rounded-[6px] px-2 py-0.5 text-[12px] font-bold ${trendMeta.badgeClass}`}
                      >
                        {trendMeta.label}
                      </span>
                    </div>
                    <p className="mt-1 font-semibold text-[#5F4D23] tabular-nums">
                      {row.comparisonSummary}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

export function BriefingScreen({
  onBackToSearch,
  onGoToCustomExplanation,
  userType,
  selectedProject,
  analysis,
  isLoading,
  error,
  onRetry,
}: BriefingScreenProps) {
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    'basic-info': true,
    'stage-visualization': true,
    'schedule-visualization': true,
    'notice-analysis': true,
  });
  const [showSources, setShowSources] = useState(false);
  const [loadingStepIndex, setLoadingStepIndex] = useState(0);
  const baseId = useId();

  useEffect(() => {
    if (!isLoading) {
      setLoadingStepIndex(0);
      return;
    }
    setLoadingStepIndex(0);
    const step1Timer = window.setTimeout(() => setLoadingStepIndex(1), 2200);
    const step2Timer = window.setTimeout(() => setLoadingStepIndex(2), 5000);
    return () => {
      window.clearTimeout(step1Timer);
      window.clearTimeout(step2Timer);
    };
  }, [isLoading]);

  useEffect(() => {
    if (analysis) {
      setOpenSections({
        'basic-info': true,
        'stage-visualization': true,
        'schedule-visualization': true,
        'notice-analysis': true,
      });
    }
  }, [analysis]);

  function toggleSection(sectionId: string) {
    setOpenSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  }

  function renderSectionBody(sectionId: AccordionSectionConfig['id']) {
    if (isLoading) {
      return (
        <div className="rounded-[16px] bg-[#F7F7F2] p-[32px] font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] leading-[1.6] text-[#26332F]">
          <p>서울시 공식 Open API, 법령 자료 및 첨부 문서를 바탕으로 분석하고 있습니다...</p>
        </div>
      );
    }

    if (!analysis) {
      const sectionMeta = BRIEFING_SECTIONS.find((s) => s.id === sectionId);
      return (
        <div className="rounded-[16px] bg-[#F7F7F2] p-[32px] font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] leading-[1.6] text-[#26332F]">
          <p>{sectionMeta?.placeholder}</p>
        </div>
      );
    }

    if (sectionId === 'basic-info') {
      const { basicInfo } = analysis;
      const floorAreaRatio = extractFloorAreaRatio(
        basicInfo.rows,
        basicInfo.scaleDetails.buildingScale
      );

      return (
        <div className="font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] leading-[1.6] text-[#26332F]">
          {/* 비주얼 스펙 아이콘 카드 그리드 (면적 · 세대수 · 층수/규모 · 용적률/임대) */}
          <div className="mb-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-start gap-3.5 rounded-[16px] border border-[#173F35]/15 bg-[#F7F7F2] p-5">
              <SpecMetricIcon kind="area" />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold text-[#26332F]/70">정비구역 면적</p>
                <p className="mt-1 break-words text-[18px] font-bold leading-[1.35] text-[#173F35] tabular-nums">
                  {basicInfo.scaleDetails.zoneArea}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-[16px] border border-[#173F35]/15 bg-[#F7F7F2] p-5">
              <SpecMetricIcon kind="units" />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold text-[#26332F]/70">공급 예정 세대수</p>
                <p className="mt-1 break-words text-[18px] font-bold leading-[1.35] text-[#173F35] tabular-nums">
                  {basicInfo.scaleDetails.plannedUnits}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-[16px] border border-[#173F35]/15 bg-[#F7F7F2] p-5">
              <SpecMetricIcon kind="building" />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold text-[#26332F]/70">건축 규모 · 층수</p>
                <p className="mt-1 break-words text-[18px] font-bold leading-[1.35] text-[#173F35] tabular-nums">
                  {basicInfo.scaleDetails.buildingScale}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-[16px] border border-[#173F35]/15 bg-[#F7F7F2] p-5">
              <SpecMetricIcon kind="ratio" />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold text-[#26332F]/70">
                  {floorAreaRatio ? '계획 용적률' : '임대주택 세대수'}
                </p>
                <p className="mt-1 break-words text-[18px] font-bold leading-[1.35] text-[#173F35] tabular-nums">
                  {floorAreaRatio ?? basicInfo.scaleDetails.rentalUnits}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-[16px] bg-[#F7F7F2] p-6 md:p-[32px]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[20px] text-[#26332F]">
                <thead>
                  <tr className="border-b-2 border-[#173F35]/20">
                    <th
                      scope="col"
                      className="w-[30%] min-w-[140px] py-3.5 pr-4 font-semibold text-[#173F35]"
                    >
                      항목
                    </th>
                    <th scope="col" className="py-3.5 font-semibold text-[#173F35]">
                      내용
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#173F35]/15">
                  {basicInfo.rows.map((row, idx) => (
                    <tr key={`${row.label}-${idx}`} className="align-top">
                      <th
                        scope="row"
                        className="py-4 pr-4 font-semibold text-[#26332F]"
                      >
                        {row.label}
                      </th>
                      <td className="break-words py-4 font-normal text-[#26332F]">
                        <p>{row.value}</p>
                        {row.note && (
                          <p className="mt-1 text-[16px] text-[#26332F]/75">{row.note}</p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 rounded-[14px] border border-[#173F35]/15 bg-white/75 p-5">
              <p className="text-[20px] font-semibold text-[#173F35]">사업 규모 세부 내역</p>
              <dl className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-[10px] bg-[#F7F7F2] p-4">
                  <dt className="text-[16px] font-medium text-[#26332F]/75">정비구역 면적</dt>
                  <dd className="mt-1 break-words text-[20px] font-medium text-[#26332F]">
                    {basicInfo.scaleDetails.zoneArea}
                  </dd>
                </div>
                <div className="rounded-[10px] bg-[#F7F7F2] p-4">
                  <dt className="text-[16px] font-medium text-[#26332F]/75">건축 규모</dt>
                  <dd className="mt-1 break-words text-[20px] font-medium text-[#26332F]">
                    {basicInfo.scaleDetails.buildingScale}
                  </dd>
                </div>
                <div className="rounded-[10px] bg-[#F7F7F2] p-4">
                  <dt className="text-[16px] font-medium text-[#26332F]/75">공급 예정 세대수</dt>
                  <dd className="mt-1 break-words text-[20px] font-medium text-[#26332F]">
                    {basicInfo.scaleDetails.plannedUnits}
                  </dd>
                </div>
                <div className="rounded-[10px] bg-[#F7F7F2] p-4">
                  <dt className="text-[16px] font-medium text-[#26332F]/75">임대주택 세대수</dt>
                  <dd className="mt-1 break-words text-[20px] font-medium text-[#26332F]">
                    {basicInfo.scaleDetails.rentalUnits}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <EasyExplanationBox lines={basicInfo.easyExplanation} />
        </div>
      );
    }

    if (sectionId === 'stage-visualization') {
      const { stages } = analysis;
      const totalStages = stages.stages.length;
      const completedStages = stages.stages.filter((s) => s.status === 'completed').length;
      const inProgressStages = stages.stages.filter((s) => s.status === 'in_progress').length;
      const upcomingStages = stages.stages.filter((s) => s.status === 'upcoming').length;
      const unconfirmedStages = stages.stages.filter((s) => s.status === 'unconfirmed').length;
      const completedPct = totalStages > 0 ? (completedStages / totalStages) * 100 : 0;
      const inProgressPct = totalStages > 0 ? (inProgressStages / totalStages) * 100 : 0;
      const overallProgressPct =
        totalStages > 0
          ? Math.min(100, Math.round(((completedStages + inProgressStages * 0.5) / totalStages) * 100))
          : 0;

      return (
        <div className="font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] leading-[1.6] text-[#26332F]">
          <div className="rounded-[16px] bg-[#F7F7F2] p-6 md:p-[32px]">
            <div className="rounded-[14px] border border-[#173F35]/15 bg-white p-5 md:p-6">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-[20px] font-bold text-[#173F35]">
                    현재 확인된 공식 단계: {stages.currentStageName}
                  </p>
                  <p className="mt-1.5 break-words text-[18px] font-normal text-[#26332F]">
                    적용 절차 유형: {stages.projectTypeSummary}
                  </p>
                  <p className="mt-1 break-words text-[16px] font-normal text-[#26332F]/80">
                    판단 근거: {stages.currentStageBasis}
                  </p>
                </div>
                <div className="shrink-0 text-left md:text-right tabular-nums">
                  <p className="text-[14px] font-medium text-[#26332F]/70">전체 절차 진행률</p>
                  <p className="text-[30px] font-extrabold leading-[1.2] text-[#173F35]">
                    {overallProgressPct}%
                  </p>
                </div>
              </div>

              {/* Top Stage Progress Summary Bar */}
              {totalStages > 0 && (
                <div className="mt-5 border-t border-[#173F35]/12 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[15px] text-[#26332F]/85 tabular-nums">
                    <span className="font-semibold text-[#173F35]">
                      완료 {completedStages}단계 · 진행 중 {inProgressStages}단계 · 예정 {upcomingStages}단계
                      {unconfirmedStages > 0 ? ` · 확인 필요 ${unconfirmedStages}단계` : ''}
                    </span>
                    <span>총 {totalStages}단계</span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="정비사업 단계 진행률"
                    aria-valuenow={overallProgressPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="mt-2.5 flex h-3.5 w-full overflow-hidden rounded-full bg-[#DCE7DF]"
                  >
                    {completedPct > 0 && (
                      <div
                        className="h-full bg-[#173F35] transition-all duration-300"
                        style={{ width: `${completedPct}%` }}
                      />
                    )}
                    {inProgressPct > 0 && (
                      <div
                        className="h-full bg-[#B45309] transition-all duration-300"
                        style={{ width: `${inProgressPct}%` }}
                      />
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 가로형 7단계 비주얼 로드맵 일러스트 */}
            <StageVisualRoadmap
              stages={stages.stages}
              currentStageName={stages.currentStageName}
            />

            <div className="mt-6 flex flex-wrap gap-3 text-[15px]">
              <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#173F35] px-3 py-1.5 font-semibold text-[#F7F7F2]">
                <Check className="h-4 w-4" aria-hidden="true" />
                완료
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#B45309] px-3 py-1.5 font-semibold text-[#F7F7F2]">
                <Clock className="h-4 w-4" aria-hidden="true" />
                현재 진행 중
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#E5E7EB] px-3 py-1.5 font-semibold text-[#374151]">
                예정
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#26332F]/40 bg-white px-3 py-1.5 font-semibold text-[#26332F]">
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
                확인 필요
              </span>
            </div>

            <ol className="mt-8 space-y-0">
              {stages.stages.map((stage, idx) => {
                const meta = getStageStatusMeta(stage.status);
                const isLast = idx === stages.stages.length - 1;
                return (
                  <li key={`${stage.order}-${stage.name}`} className="relative flex gap-4 pb-6 last:pb-0">
                    {!isLast && (
                      <div
                        aria-hidden="true"
                        className={`absolute left-[19px] top-10 bottom-0 w-[3px] ${meta.lineClass}`}
                      />
                    )}
                    <div
                      className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-[16px] font-bold tabular-nums ${meta.circleClass}`}
                      aria-hidden="true"
                    >
                      {stage.status === 'completed' ? (
                        <Check className="h-5 w-5" />
                      ) : stage.status === 'in_progress' ? (
                        <Clock className="h-5 w-5" />
                      ) : stage.status === 'unconfirmed' ? (
                        '?'
                      ) : (
                        stage.order
                      )}
                    </div>

                    <div className={`min-w-0 flex-1 rounded-[14px] border p-5 ${meta.cardClass}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-[20px] font-bold text-[#26332F] tabular-nums">
                          {stage.order}. {stage.name}
                        </h4>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] px-3 py-1 text-[14px] font-bold ${meta.badgeClass}`}
                        >
                          {stage.status === 'completed' && (
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {stage.status === 'in_progress' && (
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {meta.label}
                        </span>
                      </div>
                      {stage.dateInfo && (
                        <p className="mt-2 break-words text-[18px] font-semibold text-[#173F35] tabular-nums">
                          인가·승인·고시일: {stage.dateInfo}
                        </p>
                      )}
                      <p className="mt-2 break-words text-[18px] font-normal text-[#26332F]">
                        {stage.description}
                      </p>
                      <p className="mt-2 break-words text-[15px] text-[#26332F]/75">
                        근거: {stage.basis}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          <EasyExplanationBox lines={stages.easyExplanation} />
        </div>
      );
    }

    if (sectionId === 'schedule-visualization') {
      const { schedules } = analysis;
      const pastItems = schedules.items.filter((item) => item.status === 'completed');
      const activeAndUpcomingItems = schedules.items.filter((item) => item.status !== 'completed');
      const deadlineCount = schedules.items.filter((item) => item.isActionDeadline).length;

      const renderScheduleCard = (item: BriefingScheduleItem, idx: number, prefix: string) => {
        const statusMeta = getScheduleStatusMeta(item.status);
        const isPast = item.status === 'completed';

        return (
          <li
            key={`${prefix}-${item.title}-${idx}`}
            className={`relative rounded-[14px] border p-5 md:p-6 ${
              item.isActionDeadline
                ? 'border-2 border-[#B45309] bg-[#FFFBEB]'
                : isPast
                  ? 'border-[#173F35]/15 bg-white/75'
                  : 'border-[#173F35]/25 bg-white'
            }`}
          >
            <span
              aria-hidden="true"
              className={`absolute -left-[29px] top-7 h-3.5 w-3.5 rounded-full border-2 border-[#F7F7F2] md:-left-[37px] ${
                item.isActionDeadline
                  ? 'bg-[#B45309]'
                  : isPast
                    ? 'bg-[#173F35]/60'
                    : 'bg-[#173F35]'
              }`}
            />

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`whitespace-nowrap rounded-[8px] px-3 py-1 text-[14px] font-bold ${statusMeta.badgeClass}`}
                >
                  {statusMeta.label}
                </span>
                {item.isActionDeadline && (
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[8px] bg-[#B45309] px-3 py-1 text-[14px] font-bold text-[#F7F7F2]">
                    <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    마감 기한 중요 · 직접 확인·신청 필요
                  </span>
                )}
              </div>
            </div>

            <h4 className="mt-3 break-words text-[20px] font-bold text-[#26332F]">
              {item.title}
            </h4>

            <div
              className={`mt-3 grid grid-cols-1 gap-2.5 rounded-[10px] px-4 py-3 text-[17px] sm:grid-cols-2 tabular-nums ${
                item.isActionDeadline ? 'bg-[#FEF3C7]/75' : 'bg-[#F7F7F2]'
              }`}
            >
              <p className="text-[#26332F]">
                <span className="font-semibold text-[#173F35]">시작일: </span>
                {item.startDate}
              </p>
              <p className={item.isActionDeadline ? 'font-bold text-[#9A3412]' : 'text-[#26332F]'}>
                <span className="font-semibold text-[#173F35]">
                  {item.isActionDeadline ? '마감·종료일: ' : '종료일: '}
                </span>
                {item.endDate}
              </p>
            </div>

            <p className="mt-3 break-words text-[18px] text-[#26332F]">
              <span className="font-semibold text-[#173F35]">주요 내용: </span>
              {item.summary}
            </p>

            <p className="mt-2 break-words text-[17px] text-[#26332F]">
              <span className="font-semibold text-[#173F35]">관련 사용자 유형: </span>
              {item.relatedUserTypes.length > 0
                ? item.relatedUserTypes.join(', ')
                : '현재 확보한 자료에서 확인되지 않음'}
            </p>

            <p className="mt-2 break-words text-[15px] text-[#26332F]/75">
              <span className="font-semibold text-[#173F35]">출처: </span>
              {item.source}
            </p>
          </li>
        );
      };

      return (
        <div className="font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] leading-[1.6] text-[#26332F]">
          <div className="rounded-[16px] bg-[#F7F7F2] p-6 md:p-[32px]">
            {schedules.items.length === 0 ? (
              <p className="text-[20px] text-[#26332F]">
                현재 확보한 자료에서 확인된 구체적 일정이 없습니다.
              </p>
            ) : (
              <>
                {/* Schedule Flow Summary Strip */}
                <div className="mb-7 grid grid-cols-1 gap-3 rounded-[14px] border border-[#173F35]/15 bg-white p-4 sm:grid-cols-3 tabular-nums">
                  <div className="px-2 py-1">
                    <p className="text-[14px] font-medium text-[#26332F]/70">지나온 일정 (완료)</p>
                    <p className="mt-0.5 text-[22px] font-bold text-[#173F35]">
                      {pastItems.length}건
                    </p>
                  </div>
                  <div className="border-t border-[#173F35]/10 px-2 pt-2 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-1">
                    <p className="text-[14px] font-medium text-[#26332F]/70">
                      앞으로 챙길 일정 (진행·예정)
                    </p>
                    <p className="mt-0.5 text-[22px] font-bold text-[#173F35]">
                      {activeAndUpcomingItems.length}건
                    </p>
                  </div>
                  <div className="border-t border-[#173F35]/10 px-2 pt-2 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-1">
                    <p className="text-[14px] font-medium text-[#9A3412]">
                      직접 확인·신청 마감 중요 일정
                    </p>
                    <p className="mt-0.5 text-[22px] font-bold text-[#B45309]">
                      {deadlineCount}건
                    </p>
                  </div>
                </div>

                {pastItems.length > 0 && (
                  <div>
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <h3 className="text-[18px] font-bold text-[#26332F]/80">
                        지나온 주요 일정
                      </h3>
                      <span className="text-[14px] font-medium text-[#26332F]/65 tabular-nums">
                        완료 {pastItems.length}건
                      </span>
                    </div>
                    <ol className="space-y-4 border-l-[3px] border-[#173F35]/25 pl-5 md:pl-7">
                      {pastItems.map((item, idx) => renderScheduleCard(item, idx, 'past'))}
                    </ol>
                  </div>
                )}

                {pastItems.length > 0 && activeAndUpcomingItems.length > 0 && (
                  <div
                    className="my-7 flex items-center gap-3 text-[14px] font-bold text-[#173F35]"
                    aria-hidden="true"
                  >
                    <div className="h-[1px] flex-1 bg-[#173F35]/25" />
                    <span>현재 시점 기준 · 앞으로 챙겨야 할 일정</span>
                    <div className="h-[1px] flex-1 bg-[#173F35]/25" />
                  </div>
                )}

                {activeAndUpcomingItems.length > 0 && (
                  <div>
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <h3 className="text-[18px] font-bold text-[#173F35]">
                        진행 중 · 앞으로 챙겨야 할 일정
                      </h3>
                      <span className="text-[14px] font-medium text-[#173F35]/80 tabular-nums">
                        총 {activeAndUpcomingItems.length}건
                      </span>
                    </div>
                    <ol className="space-y-4 border-l-[3px] border-[#B45309]/45 pl-5 md:pl-7">
                      {activeAndUpcomingItems.map((item, idx) =>
                        renderScheduleCard(item, idx, 'upcoming')
                      )}
                    </ol>
                  </div>
                )}
              </>
            )}
          </div>

          <EasyExplanationBox lines={schedules.easyExplanation} />
        </div>
      );
    }

    // 04. 공고문 전체 분석
    const { announcements } = analysis;
    return (
      <div className="font-['Pretendard_Variable',Pretendard,sans-serif] text-[20px] leading-[1.6] text-[#26332F]">
        <div className="rounded-[16px] bg-[#F7F7F2] p-6 md:p-[32px]">
          <div className="flex flex-col gap-2 rounded-[12px] border border-[#173F35]/15 bg-white/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[20px] font-semibold text-[#173F35]">
              수집된 공고문 총 {announcements.totalCount}건 (최신 공고문 우선 정렬)
            </p>
            <p className="text-[18px] text-[#26332F]/80">
              자료 수집 기준일: {announcements.collectedAt}
            </p>
          </div>

          {announcements.items.length === 0 ? (
            <p className="mt-6 text-[20px] text-[#26332F]">
              현재 확보한 공식 Open API·포털·첨부 자료에서 본 사업과 일치하는 공고문이 확인되지 않았습니다.
            </p>
          ) : (
            <div className="mt-6 space-y-6">
              {announcements.items.map((item, idx) => (
                <article
                  key={`${item.noticeNumber}-${item.title}-${idx}`}
                  className="rounded-[16px] border border-[#173F35]/20 bg-white/85 p-6 md:p-7"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#173F35]/15 pb-4">
                    <div className="min-w-0 flex-1">
                      <h4 className="break-words text-[20px] font-bold text-[#173F35]">
                        {item.title}
                      </h4>
                      {item.relationNote && (
                        <p className="mt-1.5 text-[17px] font-medium text-[#B45309]">
                          연계 안내: {item.relationNote}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 rounded-[8px] bg-[#DCE7DF] px-3.5 py-1.5 text-[17px] font-semibold text-[#173F35]">
                      {item.publishedDate}
                    </span>
                  </div>

                  <dl className="mt-5 space-y-3.5 text-[20px] leading-[1.6] text-[#26332F]">
                    <div>
                      <dt className="inline font-semibold text-[#173F35]">발행기관: </dt>
                      <dd className="inline break-words">{item.issuer}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-[#173F35]">공고번호·고시번호: </dt>
                      <dd className="inline break-words">{item.noticeNumber}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-[#173F35]">주요 내용</dt>
                      <dd className="mt-1 break-words">{item.summary}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-[#173F35]">
                        {analysis.userType} 입장에 미치는 영향
                      </dt>
                      <dd className="mt-1 break-words">{item.impactOnUserType}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-[#173F35]">확인·대응 사항</dt>
                      <dd className="mt-1 break-words">{item.actionItems}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-[#173F35]">관련 신청·제출 기한: </dt>
                      <dd className="inline break-words font-medium">{item.deadline}</dd>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <div>
                        <dt className="inline font-semibold text-[#173F35]">원문 출처: </dt>
                        <dd className="inline break-words">{item.sourceName}</dd>
                      </div>
                      {isSafeHttpUrl(item.sourceUrl) && (
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#173F35] px-3.5 py-1.5 text-[16px] font-semibold text-[#F7F7F2] transition-opacity hover:opacity-90"
                        >
                          <span>원문 열람</span>
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          )}
        </div>

        <NoticeComparisonBox table={announcements.comparisonTable} />

        <EasyExplanationBox lines={announcements.easyExplanation} />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#F7F7F2] font-['Pretendard_Variable',Pretendard,sans-serif] text-[#26332F]">
      <main className="mx-auto w-full max-w-[1400px] px-6 py-14 md:px-10 md:py-20">
        <header className="flex flex-col items-center gap-6 md:grid md:grid-cols-[160px_minmax(0,1fr)] md:items-center md:gap-8 lg:grid-cols-[minmax(160px,1fr)_auto_minmax(0,1fr)] lg:gap-6">
          <button
            type="button"
            onClick={onBackToSearch}
            className="h-[56px] w-[160px] shrink-0 justify-self-start whitespace-pre rounded-[12px] bg-[#173F35] text-[20px] font-semibold text-[#F7F7F2] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173F35]"
          >
            {'←  다시 검색'}
          </button>
          <h1 className="text-center text-[32px] font-extrabold leading-[1.25] tracking-[-0.02em] text-[#173F35] sm:text-[40px] md:text-[48px]">
            공고문 분석 및 사업 단계 시각화
          </h1>
        </header>

        {/* Visual Summary Dashboard Card */}
        {(selectedProject || analysis) && (() => {
          const dashboardName = analysis?.officialName ?? selectedProject?.officialName ?? '';
          const dashboardDistrict = analysis?.district ?? selectedProject?.district ?? '';
          const dashboardProjectType =
            selectedProject?.projectType ||
            analysis?.stages.projectTypeSummary ||
            '정비사업';
          const dashboardStage =
            analysis?.stages.currentStageName || selectedProject?.stage || '단계 확인 중';
          const dashboardUserType = analysis?.userType ?? userType;
          const dashboardProgressPct = inferDashboardProgress(analysis, selectedProject);

          return (
            <section
              aria-label="선택된 정비사업 요약 대시보드"
              className="mt-8 overflow-hidden rounded-[24px] bg-gradient-to-br from-[#173F35] via-[#13362D] to-[#0D2720] p-6 text-[#F7F7F2] md:p-8"
            >
              <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,1.35fr)_340px]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[14px] font-medium text-[#B8D0C4]">
                    <span>서울시 정비사업 브리핑 대시보드</span>
                    {analysis?.fromCache && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#E6C983]">24시간 캐시 즉시 불러옴</span>
                      </>
                    )}
                  </div>

                  <h2 className="mt-2 break-words text-[26px] font-extrabold leading-[1.25] tracking-[-0.02em] text-[#F7F7F2] md:text-[34px]">
                    {dashboardName}
                  </h2>

                  <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-[12px] border border-[#F7F7F2]/12 bg-[#0B221C]/50 px-3.5 py-3">
                      <dt className="text-[12px] font-medium text-[#B8D0C4]">자치구</dt>
                      <dd className="mt-1 truncate text-[16px] font-bold text-[#F7F7F2]">
                        {dashboardDistrict}
                      </dd>
                    </div>
                    <div className="rounded-[12px] border border-[#F7F7F2]/12 bg-[#0B221C]/50 px-3.5 py-3">
                      <dt className="text-[12px] font-medium text-[#B8D0C4]">사업 유형</dt>
                      <dd className="mt-1 truncate text-[16px] font-bold text-[#F7F7F2]">
                        {dashboardProjectType}
                      </dd>
                    </div>
                    <div className="rounded-[12px] border border-[#E6C983]/35 bg-[#0B221C]/65 px-3.5 py-3">
                      <dt className="text-[12px] font-medium text-[#E6C983]">현재 단계</dt>
                      <dd className="mt-1 truncate text-[16px] font-bold text-[#F7F7F2]">
                        {dashboardStage}
                      </dd>
                    </div>
                    <div className="rounded-[12px] border border-[#F7F7F2]/12 bg-[#0B221C]/50 px-3.5 py-3">
                      <dt className="text-[12px] font-medium text-[#B8D0C4]">분석 입장</dt>
                      <dd className="mt-1 truncate text-[16px] font-bold text-[#F7F7F2]">
                        {dashboardUserType}
                      </dd>
                    </div>
                  </dl>

                  {analysis && (
                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={() => setShowSources((prev) => !prev)}
                        className="text-[14px] font-semibold text-[#DCE7DF] underline underline-offset-4 transition-colors hover:text-[#F7F7F2]"
                      >
                        {showSources ? '참고·수집 자료 상태 닫기' : '참고·수집 자료 및 법령 기준 보기'}
                      </button>
                    </div>
                  )}
                </div>

                <div className="mx-auto w-full max-w-[340px] lg:ml-auto lg:mr-0">
                  <ArchitectureStageGaugeSvg
                    progressPct={dashboardProgressPct}
                    projectType={dashboardProjectType}
                    stageName={dashboardStage}
                  />
                </div>
              </div>

              {analysis && showSources && (
                <div className="mt-6 space-y-3 border-t border-[#F7F7F2]/15 pt-5 text-[15px] text-[#DCE7DF]">
                  <p>
                    <span className="font-semibold text-[#E6C983]">적용 법령 기준: </span>
                    {analysis.lawVerificationNote}
                  </p>
                  <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {analysis.sourceStatuses.map((src) => (
                      <li
                        key={src.id}
                        className="rounded-[12px] border border-[#F7F7F2]/12 bg-[#0B221C]/55 px-4 py-3"
                      >
                        <p className="font-semibold text-[#F7F7F2]">
                          {src.name}{' '}
                          <span className="ml-1 font-normal text-[#B8D0C4]">[{src.status}]</span>
                        </p>
                        <p className="mt-0.5 text-[14px] text-[#DCE7DF]/90">{src.note}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          );
        })()}

        {/* 3-Step Loading Banner */}
        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="mt-8 rounded-[20px] bg-[#DCE7DF] p-6 md:p-8"
          >
            <div className="flex flex-col items-center gap-2 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#173F35]" aria-hidden="true" />
              <p className="text-[22px] font-bold text-[#173F35]">
                정비사업 자료를 수집하고 맞춤형 브리핑을 작성하고 있습니다.
              </p>
              <p className="text-[16px] text-[#26332F]/85">
                동일 구역·입장으로 이미 조회한 이력이 있으면 24시간 동안 즉시 불러옵니다.
              </p>
            </div>

            <ol className="mt-6 flex flex-col items-stretch gap-3 md:flex-row md:items-center">
              {LOADING_STEPS.map((step, idx) => {
                const isDone = idx < loadingStepIndex;
                const isActive = idx === loadingStepIndex;
                return (
                  <li key={step.number} className="flex flex-1 items-center gap-3">
                    <div
                      className={`flex w-full items-start gap-3 rounded-[14px] border px-4 py-3.5 transition-colors duration-200 ${
                        isActive
                          ? 'border-[#173F35] bg-[#173F35] text-[#F7F7F2]'
                          : isDone
                            ? 'border-[#173F35]/35 bg-white text-[#173F35]'
                            : 'border-[#173F35]/15 bg-[#F7F7F2]/80 text-[#26332F]/70'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[14px] font-bold tabular-nums ${
                          isActive
                            ? 'bg-[#F7F7F2] text-[#173F35]'
                            : isDone
                              ? 'bg-[#173F35] text-[#F7F7F2]'
                              : 'bg-[#DCE7DF] text-[#26332F]'
                        }`}
                      >
                        {isDone ? (
                          <Check className="h-4 w-4" />
                        ) : isActive ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          step.number
                        )}
                      </span>
                      <div className="min-w-0 flex-1 text-left">
                        <p className="text-[16px] font-bold leading-[1.35]">
                          {step.number}. {step.title}
                        </p>
                        <p
                          className={`mt-0.5 text-[13px] leading-[1.4] ${
                            isActive ? 'text-[#DCE7DF]' : 'text-[#26332F]/75'
                          }`}
                        >
                          {idx === 2 ? `${userType} 입장에 맞춘 쉬운 해설 정리` : step.description}
                        </p>
                      </div>
                    </div>
                    {idx < LOADING_STEPS.length - 1 && (
                      <ArrowRight
                        className="hidden h-5 w-5 shrink-0 text-[#173F35]/60 md:block"
                        aria-hidden="true"
                      />
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {/* Fatal Error Banner */}
        {!isLoading && error && (
          <div
            role="alert"
            className="mt-8 rounded-[20px] border-2 border-[#B45309]/40 bg-[#F7F7F2] p-6 md:p-8"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-1 h-6 w-6 shrink-0 text-[#B45309]" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h2 className="text-[20px] font-bold text-[#26332F]">
                  브리핑 분석을 완료하지 못했습니다.
                </h2>
                <p className="mt-2 break-words text-[18px] leading-[1.6] text-[#26332F]">{error.message}</p>
                {error.setupGuide && (
                  <p className="mt-2 break-words text-[16px] leading-[1.6] text-[#26332F]/85">
                    {error.setupGuide}
                  </p>
                )}
                <button
                  type="button"
                  onClick={onRetry}
                  className="mt-4 inline-flex h-[48px] items-center gap-2 rounded-[12px] bg-[#173F35] px-5 text-[18px] font-semibold text-[#F7F7F2] transition-opacity hover:opacity-90"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>다시 분석하기</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Warnings & Personal Conflict Alerts */}
        {!isLoading && analysis && (analysis.personalConflictAlerts.length > 0 || analysis.warnings.length > 0) && (
          <div className="mt-8 space-y-4">
            {analysis.personalConflictAlerts.length > 0 && (
              <div
                role="note"
                className="rounded-[16px] border-2 border-[#B45309]/35 bg-[#FEF3C7]/60 p-6"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-1 h-6 w-6 shrink-0 text-[#B45309]" aria-hidden="true" />
                  <div>
                    <h2 className="text-[20px] font-bold text-[#26332F]">
                      첨부 PDF 개인 자료와 현행 법령·공식 자료 비교 안내
                    </h2>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[18px] leading-[1.6] text-[#26332F]">
                      {analysis.personalConflictAlerts.map((alert, i) => (
                        <li key={i}>{alert}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {analysis.warnings.length > 0 && (
              <div className="rounded-[16px] border border-[#173F35]/20 bg-white/80 p-5">
                <p className="text-[17px] font-semibold text-[#173F35]">
                  일부 자료 수집 제한 안내 (미확보 자료는 추측 없이 비워 두거나 미확인으로 표시했습니다)
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-[16px] text-[#26332F]/85">
                  {analysis.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* 4 Briefing Boxes */}
        <div className="mt-10 flex flex-col gap-[20px] md:mt-12">
          {BRIEFING_SECTIONS.map((section) => {
            const isOpen = Boolean(openSections[section.id]);
            const headingId = `${baseId}-${section.id}-heading`;
            const panelId = `${baseId}-${section.id}-panel`;

            return (
              <section
                key={section.id}
                aria-labelledby={headingId}
                className="w-full rounded-[20px] bg-[#DCE7DF] p-[32px]"
              >
                <div className="flex items-start justify-between gap-6">
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] font-normal leading-[1.4] text-[#26332F]">
                      {section.subtitle}
                    </p>
                    <h2
                      id={headingId}
                      className="mt-2 text-[22px] font-medium leading-[1.4] text-[#26332F]"
                    >
                      {section.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    aria-label={
                      isOpen ? `${section.subtitle} 접기` : `${section.subtitle} 펼치기`
                    }
                    onClick={() => toggleSection(section.id)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173F35]"
                  >
                    <svg
                      width="18"
                      height="14"
                      viewBox="0 0 18 14"
                      fill="none"
                      aria-hidden="true"
                      className={`transition-transform duration-300 ease-out motion-reduce:transition-none ${
                        isOpen ? 'rotate-180' : 'rotate-0'
                      }`}
                    >
                      <path d="M9 14L0 0H18L9 14Z" fill="#173F35" />
                    </svg>
                  </button>
                </div>

                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={headingId}
                  aria-hidden={!isOpen}
                  className={`grid transition-[grid-template-rows,opacity,margin-top] duration-300 ease-out motion-reduce:transition-none ${
                    isOpen ? 'mt-6 grid-rows-[1fr] opacity-100' : 'mt-0 grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="min-w-0 overflow-hidden">{renderSectionBody(section.id)}</div>
                </div>
              </section>
            );
          })}
        </div>

        <div className="mt-10 flex justify-end md:mt-12">
          <button
            type="button"
            onClick={onGoToCustomExplanation}
            className="h-[56px] w-[240px] shrink-0 whitespace-pre rounded-[12px] bg-[#173F35] text-[20px] font-semibold text-[#F7F7F2] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173F35]"
          >
            {'사용자 맞춤 설명  →'}
          </button>
        </div>
      </main>
    </div>
  );
}
