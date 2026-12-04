import { useCallback, useEffect, useRef, useState } from 'react';
import { Building2, Check, KeyRound, Scale, Users } from 'lucide-react';
import { AdditionalPdfModal } from './components/AdditionalPdfModal';
import { ApiKeyModal } from './components/ApiKeyModal';
import { BriefingScreen } from './components/BriefingScreen';
import { CustomExplanationScreen } from './components/CustomExplanationScreen';
import { ProjectSearchSection } from './components/ProjectSearchSection';
import { HeroSkylineIllustration } from './components/VisualGraphics';
import {
  USER_TYPES,
  type AdditionalPdfFile,
  type ApiErrorPayload,
  type BriefingAnalysisResult,
  type BriefingHandoffPayload,
  type CustomExplanationResult,
  type PdfUploadResponse,
  type RedevelopmentProject,
  type SelectionMethod,
  type UserType,
} from './types/redevelopment';

const USER_TYPE_STORAGE_KEY = 're_brief_user_type';
const HANDOFF_STORAGE_KEY = 're_brief_handoff';
const ANALYSIS_STORAGE_KEY = 're_brief_analysis';
const CUSTOM_EXPLANATION_STORAGE_KEY = 're_brief_custom_explanation';
const CHECKLIST_STORAGE_KEY = 're_brief_checklist_state';
const USER_GEMINI_KEY_STORAGE_KEY = 're_brief_user_gemini_key';

const USER_TYPE_CARD_DESCRIPTIONS: Record<UserType, string> = {
  소유자: '토지·건물 소유자 · 조합원 여부 미확정 포함',
  조합원: '조합 가입 완료 · 분양신청·분담금·총회 중심',
  '주거용 세입자': '임대주택·주거이전비·이사비·보증금 확인',
  '상가·영업 세입자': '영업손실 보상·이전비·휴업 및 폐업 요건',
  '조합 운영자': '총회·입찰·회계·정보공개 및 법적 의무',
};

function readStoredUserGeminiKey(): string {
  try {
    return (localStorage.getItem(USER_GEMINI_KEY_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

function formatRawResponsePreview(rawText: string): string {
  const stripped = rawText
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped) return '';
  return stripped.length > 300 ? `${stripped.slice(0, 300)}...` : stripped;
}

async function parseApiResponse<T>(
  response: Response,
  actionLabel: string
): Promise<{ ok: true; data: T } | { ok: false; error: ApiErrorPayload }> {
  const rawText = await response.text();
  let parsed: unknown = null;
  let isJson = false;

  if (rawText.trim()) {
    try {
      parsed = JSON.parse(rawText);
      isJson = true;
    } catch {
      isJson = false;
    }
  }

  const statusText = response.statusText ? ` ${response.statusText}` : '';
  const statusLabel = `HTTP ${response.status}${statusText}`;

  if (!response.ok) {
    if (isJson && parsed && typeof parsed === 'object' && 'message' in parsed) {
      const payload = parsed as Partial<ApiErrorPayload>;
      const message =
        typeof payload.message === 'string' && payload.message.trim()
          ? payload.message.trim()
          : `${actionLabel} 요청 실패 (${statusLabel})`;
      const guideParts: string[] = [`상태 코드: ${statusLabel}`];
      if (typeof payload.setupGuide === 'string' && payload.setupGuide.trim()) {
        guideParts.push(payload.setupGuide.trim());
      }
      return {
        ok: false,
        error: {
          errorCode: payload.errorCode || 'UPSTREAM_ERROR',
          message,
          setupGuide: guideParts.join(' · '),
        },
      };
    }

    const preview = formatRawResponsePreview(rawText);
    return {
      ok: false,
      error: {
        errorCode: 'UPSTREAM_ERROR',
        message: `${actionLabel} 요청이 실패했습니다 (${statusLabel}).`,
        setupGuide: preview
          ? `응답 본문(${statusLabel}): ${preview}`
          : `서버가 JSON이 아닌 빈 오류 응답(${statusLabel})을 반환했습니다.`,
      },
    };
  }

  if (!isJson || parsed === null) {
    const preview = formatRawResponsePreview(rawText);
    return {
      ok: false,
      error: {
        errorCode: 'UPSTREAM_ERROR',
        message: `${actionLabel} 응답이 올바른 JSON 형식이 아닙니다 (${statusLabel}).`,
        setupGuide: preview
          ? `응답 본문(${statusLabel}): ${preview}`
          : `서버가 비어 있는 응답(${statusLabel})을 반환했습니다.`,
      },
    };
  }

  return { ok: true, data: parsed as T };
}

function readStoredProjectFromHandoff(): RedevelopmentProject | null {
  try {
    const raw = sessionStorage.getItem(HANDOFF_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BriefingHandoffPayload;
    if (!parsed?.officialName || !parsed?.district) return null;
    return {
      id: parsed.projectId,
      seqNo: '',
      officialName: parsed.officialName,
      district: parsed.district,
      address: parsed.address,
      jibunAddress: parsed.jibunAddress,
      roadAddress: parsed.roadAddress,
      projectType: parsed.projectType,
      stage: parsed.stage,
      methodPublicPrivate: parsed.methodPublicPrivate,
      methodGeneralPromoted: parsed.methodGeneralPromoted,
    };
  } catch {
    return null;
  }
}

function readStoredAnalysis(): BriefingAnalysisResult | null {
  try {
    const raw = sessionStorage.getItem(ANALYSIS_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as BriefingAnalysisResult;
  } catch {
    return null;
  }
}

function readStoredCustomExplanation(): CustomExplanationResult | null {
  try {
    const raw = sessionStorage.getItem(CUSTOM_EXPLANATION_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CustomExplanationResult;
  } catch {
    return null;
  }
}

function readStoredChecklistState(): Record<string, Record<string, boolean>> {
  try {
    const raw = sessionStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, Record<string, boolean>>;
  } catch {
    return {};
  }
}

export default function App() {
  const [userType, setUserType] = useState<UserType>(() => {
    try {
      const saved = sessionStorage.getItem(USER_TYPE_STORAGE_KEY);
      if (
        saved === '소유자' ||
        saved === '조합원' ||
        saved === '주거용 세입자' ||
        saved === '상가·영업 세입자' ||
        saved === '조합 운영자'
      ) {
        return saved;
      }
    } catch {
      // ignore storage access errors
    }
    return '소유자';
  });

  const [userGeminiKey, setUserGeminiKey] = useState<string>(() => readStoredUserGeminiKey());
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);

  const [selectedProject, setSelectedProject] = useState<RedevelopmentProject | null>(null);
  const [selectionMethod, setSelectionMethod] = useState<SelectionMethod>('search');
  const [uploadedPdf, setUploadedPdf] = useState<PdfUploadResponse | null>(null);
  const [searchPdfFile, setSearchPdfFile] = useState<File | null>(null);
  const [additionalPdfFiles, setAdditionalPdfFiles] = useState<AdditionalPdfFile[]>([]);
  const [isAdditionalPdfModalOpen, setIsAdditionalPdfModalOpen] = useState(false);

  const [briefingAnalysis, setBriefingAnalysis] = useState<BriefingAnalysisResult | null>(() =>
    readStoredAnalysis()
  );
  const [isBriefingLoading, setIsBriefingLoading] = useState(false);
  const [briefingError, setBriefingError] = useState<ApiErrorPayload | null>(null);
  const analysisAbortRef = useRef<AbortController | null>(null);

  const [customExplanation, setCustomExplanation] = useState<CustomExplanationResult | null>(() =>
    readStoredCustomExplanation()
  );
  const [isCustomLoading, setIsCustomLoading] = useState(false);
  const [customError, setCustomError] = useState<ApiErrorPayload | null>(null);
  const customAbortRef = useRef<AbortController | null>(null);

  const [checklistByContext, setChecklistByContext] = useState<
    Record<string, Record<string, boolean>>
  >(() => readStoredChecklistState());

  const [activeScreen, setActiveScreen] = useState<'search' | 'briefing' | 'custom-explanation'>(
    () => {
      if (window.location.hash === '#custom-explanation') return 'custom-explanation';
      if (window.location.hash === '#briefing') return 'briefing';
      return 'search';
    }
  );

  useEffect(() => {
    try {
      sessionStorage.setItem(USER_TYPE_STORAGE_KEY, userType);
    } catch {
      // ignore storage access errors
    }
  }, [userType]);

  useEffect(() => {
    function handlePopState() {
      setIsAdditionalPdfModalOpen(false);
      setIsApiKeyModalOpen(false);
      if (window.location.hash === '#custom-explanation') {
        setActiveScreen('custom-explanation');
      } else if (window.location.hash === '#briefing') {
        setActiveScreen('briefing');
      } else {
        setActiveScreen('search');
      }
    }

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  function handleSaveUserGeminiKey(nextKey: string) {
    const trimmed = nextKey.trim();
    setUserGeminiKey(trimmed);
    try {
      if (trimmed) {
        localStorage.setItem(USER_GEMINI_KEY_STORAGE_KEY, trimmed);
      } else {
        localStorage.removeItem(USER_GEMINI_KEY_STORAGE_KEY);
      }
    } catch {
      // ignore storage access errors
    }
  }

  function handleClearUserGeminiKey() {
    setUserGeminiKey('');
    try {
      localStorage.removeItem(USER_GEMINI_KEY_STORAGE_KEY);
    } catch {
      // ignore storage access errors
    }
  }

  const executeBriefingAnalysis = useCallback(
    async (
      targetUserType: UserType,
      targetProject: RedevelopmentProject,
      primaryPdfFile: File | null,
      extraPdfFiles: AdditionalPdfFile[]
    ) => {
      analysisAbortRef.current?.abort();
      const controller = new AbortController();
      analysisAbortRef.current = controller;

      setIsBriefingLoading(true);
      setBriefingError(null);
      setBriefingAnalysis(null);
      customAbortRef.current?.abort();
      setIsCustomLoading(false);
      setCustomError(null);
      setCustomExplanation(null);
      try {
        sessionStorage.removeItem(ANALYSIS_STORAGE_KEY);
        sessionStorage.removeItem(CUSTOM_EXPLANATION_STORAGE_KEY);
      } catch {
        // ignore storage access errors
      }

      const formData = new FormData();
      formData.append('userType', targetUserType);
      formData.append('project', JSON.stringify(targetProject));

      if (primaryPdfFile) {
        formData.append('files', primaryPdfFile);
      }
      for (const item of extraPdfFiles) {
        formData.append('files', item.file);
      }

      const activeUserKey = userGeminiKey.trim() || readStoredUserGeminiKey();
      const requestHeaders: Record<string, string> = {};
      if (activeUserKey) {
        requestHeaders['x-user-gemini-key'] = activeUserKey;
      }

      try {
        const response = await fetch('/api/briefing/analyze', {
          method: 'POST',
          headers: requestHeaders,
          body: formData,
          signal: controller.signal,
        });

        const parsedResult = await parseApiResponse<BriefingAnalysisResult>(
          response,
          '브리핑 분석'
        );
        if (controller.signal.aborted) return;

        if (!parsedResult.ok) {
          setBriefingError(parsedResult.error);
          return;
        }

        const typed = parsedResult.data;
        setBriefingAnalysis(typed);
        try {
          sessionStorage.setItem(ANALYSIS_STORAGE_KEY, JSON.stringify(typed));
        } catch {
          // ignore storage quota errors
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        const detail = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
        setBriefingError({
          errorCode: 'UPSTREAM_ERROR',
          message: '브리핑 분석 요청 중 연결 오류가 발생했습니다.',
          setupGuide: `상세 원인: ${detail}`,
        });
      } finally {
        if (!controller.signal.aborted) {
          setIsBriefingLoading(false);
        }
      }
    },
    [userGeminiKey]
  );

  // Recover project and run analysis if user refreshed on #briefing with stored handoff
  useEffect(() => {
    if (activeScreen !== 'briefing') return;
    if (briefingAnalysis || isBriefingLoading || briefingError) return;

    const projectToRun = selectedProject ?? readStoredProjectFromHandoff();
    if (!projectToRun) return;

    void executeBriefingAnalysis(userType, projectToRun, searchPdfFile, additionalPdfFiles);
  }, [
    activeScreen,
    additionalPdfFiles,
    briefingAnalysis,
    briefingError,
    executeBriefingAnalysis,
    isBriefingLoading,
    searchPdfFile,
    selectedProject,
    userType,
  ]);

  const executeCustomExplanation = useCallback(
    async (
      targetUserType: UserType,
      targetProject: RedevelopmentProject,
      currentBriefing: BriefingAnalysisResult | null,
      contextKey: string
    ) => {
      customAbortRef.current?.abort();
      const controller = new AbortController();
      customAbortRef.current = controller;

      setIsCustomLoading(true);
      setCustomError(null);

      const matchingBriefing =
        currentBriefing &&
        currentBriefing.projectId === targetProject.id &&
        currentBriefing.userType === targetUserType
          ? currentBriefing
          : null;

      const activeUserKey = userGeminiKey.trim() || readStoredUserGeminiKey();
      const requestHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (activeUserKey) {
        requestHeaders['x-user-gemini-key'] = activeUserKey;
      }

      try {
        const response = await fetch('/api/custom-explanation/generate', {
          method: 'POST',
          headers: requestHeaders,
          body: JSON.stringify({
            userType: targetUserType,
            project: targetProject,
            briefingAnalysis: matchingBriefing,
            analysisContextId: matchingBriefing?.analysisContextId,
            contextKey,
          }),
          signal: controller.signal,
        });

        const parsedResult = await parseApiResponse<CustomExplanationResult>(
          response,
          '사용자 맞춤 설명 생성'
        );
        if (controller.signal.aborted) return;

        if (!parsedResult.ok) {
          setCustomError(parsedResult.error);
          return;
        }

        const typed = parsedResult.data;
        setCustomExplanation(typed);
        try {
          sessionStorage.setItem(CUSTOM_EXPLANATION_STORAGE_KEY, JSON.stringify(typed));
        } catch {
          // ignore storage quota errors
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        const detail = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
        setCustomError({
          errorCode: 'UPSTREAM_ERROR',
          message: '맞춤 설명 생성 요청 중 연결 오류가 발생했습니다.',
          setupGuide: `상세 원인: ${detail}`,
        });
      } finally {
        if (!controller.signal.aborted) {
          setIsCustomLoading(false);
        }
      }
    },
    [userGeminiKey]
  );

  // Trigger custom explanation once per (project, userType, briefing context), reusing briefing results
  useEffect(() => {
    if (activeScreen !== 'custom-explanation') return;
    if (isBriefingLoading) return; // Wait for ongoing briefing collection so we reuse its data
    if (isCustomLoading || customError) return;

    const activeProject = selectedProject ?? readStoredProjectFromHandoff();
    if (!activeProject) return;

    const matchingBriefing =
      briefingAnalysis &&
      briefingAnalysis.projectId === activeProject.id &&
      briefingAnalysis.userType === userType
        ? briefingAnalysis
        : null;

    const contextKey = `${activeProject.id}::${userType}::${
      matchingBriefing?.analysisContextId || matchingBriefing?.collectedAt || 'direct'
    }`;

    if (customExplanation && customExplanation.contextKey === contextKey) {
      return;
    }

    void executeCustomExplanation(userType, activeProject, matchingBriefing, contextKey);
  }, [
    activeScreen,
    briefingAnalysis,
    customError,
    customExplanation,
    executeCustomExplanation,
    isBriefingLoading,
    isCustomLoading,
    selectedProject,
    userType,
  ]);

  function handleSelectProject(project: RedevelopmentProject | null, method: SelectionMethod) {
    setSelectedProject(project);
    setSelectionMethod(method);
  }

  function handleOpenAdditionalPdfModal() {
    if (!userType || !selectedProject) return;
    setIsAdditionalPdfModalOpen(true);
  }

  function handleConfirmStartBriefing() {
    if (!userType || !selectedProject) return;

    const payload: BriefingHandoffPayload = {
      userType,
      projectId: selectedProject.id,
      officialName: selectedProject.officialName,
      district: selectedProject.district,
      address: selectedProject.address,
      jibunAddress: selectedProject.jibunAddress,
      roadAddress: selectedProject.roadAddress,
      projectType: selectedProject.projectType,
      stage: selectedProject.stage,
      methodPublicPrivate: selectedProject.methodPublicPrivate,
      methodGeneralPromoted: selectedProject.methodGeneralPromoted,
      selectionMethod,
      pdfInfo: uploadedPdf
        ? {
            fileName: uploadedPdf.fileName,
            fileSize: uploadedPdf.fileSize,
            extractedKeywords: uploadedPdf.extractedKeywords,
          }
        : null,
      additionalPdfFiles: additionalPdfFiles.map((item) => ({
        fileName: item.fileName,
        fileSize: item.fileSize,
      })),
      createdAt: new Date().toISOString(),
    };

    try {
      sessionStorage.setItem(HANDOFF_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage access errors
    }

    setIsAdditionalPdfModalOpen(false);
    window.history.pushState({ screen: 'briefing' }, '', '#briefing');
    setActiveScreen('briefing');
    window.scrollTo(0, 0);

    void executeBriefingAnalysis(userType, selectedProject, searchPdfFile, additionalPdfFiles);
  }

  function handleRetryBriefing() {
    const targetProject = selectedProject ?? readStoredProjectFromHandoff();
    if (!targetProject) return;
    void executeBriefingAnalysis(userType, targetProject, searchPdfFile, additionalPdfFiles);
  }

  function handleBackToSearch() {
    analysisAbortRef.current?.abort();
    setIsBriefingLoading(false);
    if (
      window.location.hash === '#briefing' ||
      window.location.hash === '#custom-explanation'
    ) {
      window.history.pushState(
        { screen: 'search' },
        '',
        `${window.location.pathname}${window.location.search}`
      );
    }
    setActiveScreen('search');
    window.scrollTo(0, 0);
  }

  function handleGoToCustomExplanation() {
    window.history.pushState({ screen: 'custom-explanation' }, '', '#custom-explanation');
    setActiveScreen('custom-explanation');
    window.scrollTo(0, 0);
  }

  function handleBackToBriefing() {
    window.history.pushState({ screen: 'briefing' }, '', '#briefing');
    setActiveScreen('briefing');
    window.scrollTo(0, 0);
  }

  function handleRetryCustomExplanation() {
    const activeProject = selectedProject ?? readStoredProjectFromHandoff();
    if (!activeProject) return;
    const matchingBriefing =
      briefingAnalysis &&
      briefingAnalysis.projectId === activeProject.id &&
      briefingAnalysis.userType === userType
        ? briefingAnalysis
        : null;
    const contextKey = `${activeProject.id}::${userType}::${
      matchingBriefing?.analysisContextId || matchingBriefing?.collectedAt || 'direct'
    }`;
    void executeCustomExplanation(userType, activeProject, matchingBriefing, contextKey);
  }

  function handleToggleChecklistItem(checklistScopeKey: string, itemId: string) {
    setChecklistByContext((prev) => {
      const currentScope = prev[checklistScopeKey] || {};
      const next = {
        ...prev,
        [checklistScopeKey]: {
          ...currentScope,
          [itemId]: !currentScope[itemId],
        },
      };
      try {
        sessionStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }

  if (activeScreen === 'custom-explanation') {
    const activeProject = selectedProject ?? readStoredProjectFromHandoff();
    const checklistScopeKey = `${activeProject?.id || 'none'}::${userType}`;
    const matchingBriefing =
      briefingAnalysis &&
      activeProject &&
      briefingAnalysis.projectId === activeProject.id &&
      briefingAnalysis.userType === userType
        ? briefingAnalysis
        : null;
    const expectedContextKey = activeProject
      ? `${activeProject.id}::${userType}::${
          matchingBriefing?.analysisContextId || matchingBriefing?.collectedAt || 'direct'
        }`
      : '';
    const activeCustomExplanation =
      customExplanation && customExplanation.contextKey === expectedContextKey
        ? customExplanation
        : null;

    return (
      <CustomExplanationScreen
        onBackToBriefing={handleBackToBriefing}
        userType={userType}
        selectedProject={activeProject}
        explanation={activeCustomExplanation}
        isLoading={isBriefingLoading || isCustomLoading}
        isWaitingForBriefing={isBriefingLoading}
        error={customError}
        onRetry={handleRetryCustomExplanation}
        checkedItems={checklistByContext[checklistScopeKey] || {}}
        onToggleChecklistItem={(itemId) => handleToggleChecklistItem(checklistScopeKey, itemId)}
      />
    );
  }

  if (activeScreen === 'briefing') {
    const activeProject = selectedProject ?? readStoredProjectFromHandoff();
    return (
      <BriefingScreen
        onBackToSearch={handleBackToSearch}
        onGoToCustomExplanation={handleGoToCustomExplanation}
        userType={userType}
        selectedProject={activeProject}
        analysis={briefingAnalysis}
        isLoading={isBriefingLoading}
        error={briefingError}
        onRetry={handleRetryBriefing}
      />
    );
  }

  const canStartBriefing = Boolean(userType && selectedProject);
  const isModalOpen = isAdditionalPdfModalOpen || isApiKeyModalOpen;
  const hasPersonalKey = Boolean(userGeminiKey.trim());

  return (
    <div className="min-h-screen w-full bg-[#F7F7F2] text-[#26332F]">
      <main
        inert={isModalOpen}
        aria-hidden={isModalOpen}
        className="mx-auto max-w-[1600px] px-[4%] py-8 md:py-12"
      >
        {/* 1. 딥 에메랄드 히어로 배너 */}
        <header className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#173F35] via-[#13362D] to-[#0D2720] px-6 py-8 text-[#F7F7F2] md:px-10 md:py-10">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(340px,0.9fr)]">
            <div className="min-w-0">
              <p className="text-[14px] font-medium tracking-[0.01em] text-[#B8D0C4] md:text-[15px]">
                서울특별시 정비사업 맞춤형 안내
              </p>
              <h1 className="mt-2 text-balance text-[30px] font-extrabold leading-[1.2] tracking-[-0.02em] text-[#F7F7F2] md:text-[44px]">
                Re: Brief 재개발 브리핑
              </h1>
              <p className="mt-3 max-w-2xl text-[16px] font-normal leading-[1.58] text-[#DCE7DF] md:text-[20px]">
                궁금한 서울시 정비사업을 찾고, 내 상황에 맞는 쉬운 브리핑을 받아보세요.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsApiKeyModalOpen(true)}
                  className="inline-flex h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] border border-[#F7F7F2]/30 bg-[#F7F7F2]/10 px-4 text-[15px] font-semibold text-[#F7F7F2] transition-colors duration-150 hover:bg-[#F7F7F2]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7F7F2]"
                >
                  <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{hasPersonalKey ? '내 API 키 설정 · 적용됨' : '내 API 키 설정'}</span>
                </button>
                {hasPersonalKey && (
                  <p className="text-[13px] font-medium text-[#E6C983]">
                    개인 Gemini API 키가 우선 적용됩니다.
                  </p>
                )}
              </div>
            </div>

            <div className="mx-auto w-full max-w-[460px] lg:ml-auto lg:mr-0">
              <HeroSkylineIllustration className="h-auto w-full" />
            </div>
          </div>

          {/* 핵심 신뢰 지표 배지 3개 */}
          <div className="mt-7 grid grid-cols-1 gap-3 border-t border-[#F7F7F2]/15 pt-5 sm:grid-cols-3">
            <div className="flex items-center gap-3.5 rounded-[14px] border border-[#F7F7F2]/12 bg-[#0B221C]/45 px-4 py-3.5">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#F7F7F2]/12 text-[#E6C983]"
              >
                <Building2 className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-bold leading-[1.35] text-[#F7F7F2]">
                  서울시 25개 자치구 정비사업 연동
                </p>
                <p className="mt-0.5 text-[13px] leading-[1.4] text-[#B8D0C4]">
                  실시간 공공데이터·추진 현황 조회
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-[14px] border border-[#F7F7F2]/12 bg-[#0B221C]/45 px-4 py-3.5">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#F7F7F2]/12 text-[#E6C983]"
              >
                <Scale className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-bold leading-[1.35] text-[#F7F7F2]">
                  도시정비법 기준 자동 대조
                </p>
                <p className="mt-0.5 text-[13px] leading-[1.4] text-[#B8D0C4]">
                  현행 법령·고시 수치 변화 정밀 비교
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-[14px] border border-[#F7F7F2]/12 bg-[#0B221C]/45 px-4 py-3.5">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#F7F7F2]/12 text-[#E6C983]"
              >
                <Users className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-bold leading-[1.35] text-[#F7F7F2]">
                  5대 이해관계자 맞춤 브리핑
                </p>
                <p className="mt-0.5 text-[13px] leading-[1.4] text-[#B8D0C4]">
                  소유자·조합원·세입자·운영자 관점 해설
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* 2. 사용자 유형 선택 카드 (5종) */}
        <section
          aria-labelledby="section-user-type-title"
          className="mt-8 rounded-[20px] bg-[#DCE7DF] p-6 md:mt-10 md:p-[32px]"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p id="section-user-type-title" className="text-[16px] font-normal text-[#26332F]">
                01. 사용자 유형 선택
              </p>
              <h2 className="mt-1.5 text-[20px] font-semibold leading-[1.4] text-[#173F35] md:text-[24px]">
                어떤 입장으로 사업을 살펴보시나요?
              </h2>
            </div>
            <p className="text-[14px] font-normal text-[#26332F]/85 md:text-[15px]">
              조합원 여부를 모르겠다면 소유자를 선택해 주세요.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-labelledby="section-user-type-title"
            className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
          >
            {USER_TYPES.map((option) => {
              const isSelected = option === userType;
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setUserType(option)}
                  className={`flex min-h-[108px] flex-col justify-between rounded-[14px] border p-4 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173F35] ${
                    isSelected
                      ? 'border-[#173F35] bg-[#173F35] text-[#F7F7F2]'
                      : 'border-[#173F35]/15 bg-[#F7F7F2] text-[#26332F] hover:border-[#173F35]/45 hover:bg-white'
                  }`}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <span
                      className={`text-[18px] font-bold leading-[1.35] ${
                        isSelected ? 'text-[#F7F7F2]' : 'text-[#173F35]'
                      }`}
                    >
                      {option}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        isSelected
                          ? 'border-[#F7F7F2] bg-[#F7F7F2] text-[#173F35]'
                          : 'border-[#173F35]/30 bg-transparent'
                      }`}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                    </span>
                  </div>
                  <p
                    className={`mt-3 text-[13px] leading-[1.5] ${
                      isSelected ? 'text-[#DCE7DF]' : 'text-[#26332F]/75'
                    }`}
                  >
                    {USER_TYPE_CARD_DESCRIPTIONS[option]}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. 정비사업 찾기 영역 & 선택 정보 */}
        <div className="mt-8 md:mt-10">
          <ProjectSearchSection
            selectedProject={selectedProject}
            onSelectProject={handleSelectProject}
            onPdfStateChange={setUploadedPdf}
            onPdfFileChange={setSearchPdfFile}
          />
        </div>

        {/* 4. 브리핑 시작 버튼 */}
        <div className="mt-10 flex flex-col items-center md:mt-12">
          <button
            type="button"
            disabled={!canStartBriefing}
            onClick={handleOpenAdditionalPdfModal}
            className="h-[56px] w-full max-w-[320px] rounded-[12px] bg-[#173F35] text-[20px] font-semibold text-[#F7F7F2] transition-opacity duration-150 enabled:hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173F35] disabled:cursor-not-allowed disabled:opacity-45 md:w-[320px]"
          >
            브리핑 시작
          </button>
        </div>
      </main>

      <AdditionalPdfModal
        isOpen={isAdditionalPdfModalOpen}
        files={additionalPdfFiles}
        onFilesChange={setAdditionalPdfFiles}
        onStart={handleConfirmStartBriefing}
      />

      <ApiKeyModal
        isOpen={isApiKeyModalOpen}
        savedKey={userGeminiKey}
        onSave={handleSaveUserGeminiKey}
        onClear={handleClearUserGeminiKey}
        onClose={() => setIsApiKeyModalOpen(false)}
      />
    </div>
  );
}
