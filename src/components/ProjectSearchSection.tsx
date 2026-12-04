import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { FileText, MapPin, RefreshCw, Search, Trash2, Upload, X } from 'lucide-react';
import { SeoulDistrictMap } from './SeoulDistrictMap';
import { SeoulDistrictOverviewSvg } from './VisualGraphics';
import type {
  ApiErrorPayload,
  DistrictProjectsResponse,
  PdfUploadResponse,
  RedevelopmentProject,
  SearchResponse,
  SearchResultItem,
  SelectionMethod,
} from '../types/redevelopment';

interface ProjectSearchSectionProps {
  selectedProject: RedevelopmentProject | null;
  onSelectProject: (project: RedevelopmentProject | null, method: SelectionMethod) => void;
  onPdfStateChange: (pdfData: PdfUploadResponse | null) => void;
  onPdfFileChange?: (file: File | null) => void;
}

export function ProjectSearchSection({
  selectedProject,
  onSelectProject,
  onPdfStateChange,
  onPdfFileChange,
}: ProjectSearchSectionProps) {
  // Search state
  const [searchInput, setSearchInput] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResponse, setSearchResponse] = useState<SearchResponse | null>(null);
  const [searchError, setSearchError] = useState<ApiErrorPayload | null>(null);

  // PDF upload state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isParsingPdf, setIsParsingPdf] = useState(false);
  const [pdfResult, setPdfResult] = useState<PdfUploadResponse | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  // District map popup state
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null);
  const [isDistrictPopupOpen, setIsDistrictPopupOpen] = useState(false);
  const [isLoadingDistrict, setIsLoadingDistrict] = useState(false);
  const [districtResponse, setDistrictResponse] = useState<DistrictProjectsResponse | null>(null);
  const [districtError, setDistrictError] = useState<ApiErrorPayload | null>(null);

  useEffect(() => {
    if (!isDistrictPopupOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsDistrictPopupOpen(false);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isDistrictPopupOpen]);

  async function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setSearchError({
        errorCode: 'VALIDATION_ERROR',
        message: '검색할 정비사업명 또는 아파트명을 입력해 주세요.',
      });
      setSearchResponse(null);
      return;
    }

    setIsSearching(true);
    setSearchError(null);

    try {
      const response = await fetch(`/api/projects/search?q=${encodeURIComponent(trimmed)}`);
      const data = await response.json();

      if (!response.ok) {
        setSearchError(data as ApiErrorPayload);
        setSearchResponse(null);
        return;
      }

      const typed = data as SearchResponse;
      setSearchResponse(typed);

      if (typed.exactMatch) {
        onSelectProject(typed.exactMatch, 'search');
      }
    } catch {
      setSearchError({
        errorCode: 'UPSTREAM_ERROR',
        message: '서버와 통신하는 중 오류가 발생했습니다. 네트워크 연결을 확인해 주세요.',
      });
      setSearchResponse(null);
    } finally {
      setIsSearching(false);
    }
  }

  async function handleFileSelected(file: File | undefined) {
    if (!file) return;

    const isPdfType =
      file.type === 'application/pdf' ||
      file.type === 'application/x-pdf' ||
      file.name.toLowerCase().endsWith('.pdf');

    if (!isPdfType) {
      setPdfError('PDF 파일(.pdf)만 업로드할 수 있습니다.');
      return;
    }

    setUploadedFileName(file.name);
    onPdfFileChange?.(file);
    setPdfError(null);
    setPdfResult(null);
    setIsParsingPdf(true);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/projects/parse-pdf', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();

      if (!response.ok) {
        const err = data as ApiErrorPayload;
        setPdfError(err.message || 'PDF 문서를 처리하지 못했습니다.');
        onPdfStateChange(null);
        return;
      }

      const typed = data as PdfUploadResponse;
      setPdfResult(typed);
      onPdfStateChange(typed);
    } catch {
      setPdfError('PDF 문서 업로드 중 네트워크 오류가 발생했습니다.');
      onPdfStateChange(null);
    } finally {
      setIsParsingPdf(false);
    }
  }

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    void handleFileSelected(file);
    event.target.value = '';
  }

  function handleRemovePdf() {
    setUploadedFileName(null);
    setPdfResult(null);
    setPdfError(null);
    onPdfStateChange(null);
    onPdfFileChange?.(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  async function handleSelectDistrict(districtName: string) {
    setSelectedDistrict(districtName);
    setIsDistrictPopupOpen(true);
    setIsLoadingDistrict(true);
    setDistrictError(null);
    setDistrictResponse(null);

    try {
      const response = await fetch(
        `/api/projects/district?name=${encodeURIComponent(districtName)}`
      );
      const data = await response.json();

      if (!response.ok) {
        setDistrictError(data as ApiErrorPayload);
        return;
      }

      setDistrictResponse(data as DistrictProjectsResponse);
    } catch {
      setDistrictError({
        errorCode: 'UPSTREAM_ERROR',
        message: '자치구 정비사업 목록을 조회하는 중 네트워크 오류가 발생했습니다.',
      });
    } finally {
      setIsLoadingDistrict(false);
    }
  }

  function renderApiErrorBlock(error: ApiErrorPayload) {
    return (
      <div
        role="alert"
        className="rounded-[12px] bg-[#F7F7F2] px-4 py-3.5 text-[14px] leading-[1.6] text-[#26332F]"
      >
        <p className="font-semibold text-[#173F35]">데이터 조회 실패: {error.message}</p>
        {error.setupGuide && (
          <p className="mt-1.5 text-[13px] text-[#26332F]/85">{error.setupGuide}</p>
        )}
      </div>
    );
  }

  function renderProjectOptionRow(
    project: RedevelopmentProject | SearchResultItem,
    method: SelectionMethod,
    showStage: boolean
  ) {
    const isChosen = selectedProject?.id === project.id;
    return (
      <li key={`${method}-${project.id}`}>
        <button
          type="button"
          onClick={() => onSelectProject(project, method)}
          className={`flex w-full items-center justify-between gap-3 rounded-[10px] px-4 py-3 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173F35] ${
            isChosen
              ? 'bg-[#173F35] text-[#F7F7F2]'
              : 'bg-[#F7F7F2] text-[#26332F] hover:bg-[#173F35]/10'
          }`}
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] font-semibold">{project.officialName}</p>
            <p
              className={`mt-0.5 truncate text-[14px] ${
                isChosen ? 'text-[#F7F7F2]/85' : 'text-[#26332F]/75'
              }`}
            >
              {showStage ? (
                <>
                  <span>{project.projectType}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{project.stage}</span>
                </>
              ) : (
                <>
                  <span>{project.district}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{project.projectType}</span>
                </>
              )}
            </p>
          </div>
          <span
            className={`shrink-0 text-[13px] font-medium ${
              isChosen ? 'text-[#F7F7F2]' : 'text-[#173F35]'
            }`}
          >
            {isChosen ? '선택됨' : '선택'}
          </span>
        </button>
      </li>
    );
  }

  const singlePdfCandidate =
    pdfResult?.matchStatus === 'confirmed_single' ? pdfResult.matches[0] : null;

  const hasSearchPanel = isSearching || Boolean(searchError) || Boolean(searchResponse);
  const hasPdfPanel = isParsingPdf || Boolean(pdfError) || Boolean(pdfResult);

  return (
    <section
      aria-labelledby="section-search-title"
      className="flex flex-col rounded-[28px] bg-[#DCE7DF] p-6 md:rounded-[40px] md:p-[32px] lg:h-[710px]"
    >
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Left Column: Search & PDF Upload */}
        <div className="flex min-h-0 flex-col lg:h-full">
          <div className="shrink-0">
            <p id="section-search-title" className="text-[16px] font-normal text-[#26332F]">
              02. 정비사업 찾기
            </p>
            <h2 className="mt-2 text-[19px] font-medium leading-[1.45] text-[#26332F] md:text-[22px]">
              사업 이름으로 검색하거나 PDF 문서를 올려주세요.
            </h2>
          </div>

          {/* 4-2. 사업명 검색 칸 */}
          <form onSubmit={handleSearchSubmit} className="mt-5 shrink-0">
            <div className="flex h-[56px] w-full items-center gap-3 rounded-[12px] bg-[#F7F7F2] px-4 focus-within:ring-2 focus-within:ring-[#173F35]">
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="정비사업명 또는 아파트명을 입력하세요."
                aria-label="정비사업명 또는 아파트명 검색"
                className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-[#26332F] placeholder:text-[#26332F]/55 focus:outline-none md:text-[18px]"
              />
              <button
                type="submit"
                disabled={isSearching}
                aria-label="정비사업 검색"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] text-[#26332F] transition-colors hover:bg-[#DCE7DF]/70 focus-visible:outline-2 focus-visible:outline-[#173F35] disabled:opacity-50"
              >
                <Search className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </form>

          {/* Search Status / Results (Fixed height budget with internal scroll) */}
          {hasSearchPanel && (
            <div className="mt-3 flex min-h-0 flex-1 flex-col">
              {isSearching && (
                <p className="px-1 text-[14px] text-[#26332F]/80">
                  서울시 공식 정비사업 데이터를 조회하고 있습니다...
                </p>
              )}

              {searchError && (
                <div className="min-h-0 overflow-y-auto">{renderApiErrorBlock(searchError)}</div>
              )}

              {!isSearching && !searchError && searchResponse && (
                <>
                  {searchResponse.results.length === 0 ? (
                    <div className="rounded-[12px] bg-[#F7F7F2] px-4 py-3.5 text-[15px] text-[#26332F]">
                      일치하는 정비사업을 찾을 수 없습니다.
                    </div>
                  ) : searchResponse.exactMatch ? (
                    <div className="rounded-[12px] bg-[#F7F7F2] px-4 py-3.5 text-[15px] text-[#26332F]">
                      <p className="font-semibold text-[#173F35]">
                        일치하는 정비사업이 자동 선택되었습니다.
                      </p>
                      <p className="mt-1 text-[14px] text-[#26332F]/85">
                        {searchResponse.exactMatch.officialName} ·{' '}
                        {searchResponse.exactMatch.district} ·{' '}
                        {searchResponse.exactMatch.projectType}
                      </p>
                    </div>
                  ) : (
                    <div className="flex min-h-0 flex-1 flex-col rounded-[12px] bg-[#F7F7F2]/60 p-2">
                      <p className="shrink-0 px-2 py-1.5 text-[13px] font-medium text-[#26332F]/80">
                        유사한 정비사업 {searchResponse.results.length}건 (하나를 선택해 주세요)
                      </p>
                      <ul className="mt-1 min-h-0 max-h-[260px] flex-1 space-y-1.5 overflow-y-auto pr-1 lg:max-h-none">
                        {searchResponse.results.map((item) =>
                          renderProjectOptionRow(item, 'search', false)
                        )}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* 4-3. PDF 파일 업로드 칸 */}
          <div className="mt-4 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={handleFileInputChange}
              className="sr-only"
              id="redevelopment-pdf-upload"
            />

            {!uploadedFileName ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-[56px] w-full items-center justify-between rounded-[12px] bg-[#F7F7F2] px-4 text-left text-[16px] font-medium text-[#26332F] transition-colors hover:bg-[#F7F7F2]/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173F35] md:text-[18px]"
              >
                <span className="truncate">PDF 문서 업로드</span>
                <Upload className="h-5 w-5 shrink-0 text-[#26332F]" aria-hidden="true" />
              </button>
            ) : (
              <div className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-[12px] bg-[#F7F7F2] px-4 py-2.5">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <FileText className="h-5 w-5 shrink-0 text-[#173F35]" aria-hidden="true" />
                  <span className="truncate text-[16px] font-medium text-[#26332F]">
                    {uploadedFileName}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-9 items-center gap-1 rounded-[8px] px-2.5 text-[13px] font-medium text-[#173F35] transition-colors hover:bg-[#DCE7DF]/70"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>교체</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRemovePdf}
                    className="inline-flex h-9 items-center gap-1 rounded-[8px] px-2.5 text-[13px] font-medium text-[#26332F]/80 transition-colors hover:bg-[#DCE7DF]/70"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>제거</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* PDF Extraction & Verification Feedback (Fixed height budget with internal scroll) */}
          {hasPdfPanel && (
            <div className="mt-3 flex min-h-0 flex-1 flex-col">
              {isParsingPdf && (
                <p className="px-1 text-[14px] text-[#26332F]/80">
                  업로드한 PDF 문서에서 사업 정보를 확인하고 있습니다...
                </p>
              )}

              {pdfError && (
                <div
                  role="alert"
                  className="rounded-[12px] bg-[#F7F7F2] px-4 py-3.5 text-[14px] text-[#26332F]"
                >
                  {pdfError}
                </div>
              )}

              {!isParsingPdf && !pdfError && pdfResult && (
                <div className="flex min-h-0 flex-1 flex-col rounded-[12px] bg-[#F7F7F2] px-4 py-3.5 text-[14px] leading-[1.6] text-[#26332F]">
                  <div className="shrink-0">
                    <p className="font-semibold text-[#173F35]">문서 추출 정보</p>
                    <div className="mt-1 space-y-0.5 text-[13px] text-[#26332F]/85">
                      <p className="truncate">
                        정비사업명·구역명:{' '}
                        {[
                          ...pdfResult.extractedKeywords.projectNames,
                          ...pdfResult.extractedKeywords.zoneNames,
                        ]
                          .slice(0, 3)
                          .join(', ') || '문서에서 확인되지 않음'}
                      </p>
                      <p className="truncate">
                        소재지·자치구:{' '}
                        {[
                          ...pdfResult.extractedKeywords.addresses,
                          ...pdfResult.extractedKeywords.districts,
                        ]
                          .slice(0, 3)
                          .join(', ') || '문서에서 확인되지 않음'}
                      </p>
                    </div>
                  </div>

                  {pdfResult.matchStatus === 'api_unavailable' && pdfResult.apiError && (
                    <div className="mt-2.5 min-h-0 overflow-y-auto border-t border-[#173F35]/10 pt-2.5">
                      <p className="font-semibold text-[#173F35]">
                        서울시 공식 데이터 대조 불가: {pdfResult.apiError.message}
                      </p>
                      {pdfResult.apiError.setupGuide && (
                        <p className="mt-1 text-[13px] text-[#26332F]/85">
                          {pdfResult.apiError.setupGuide}
                        </p>
                      )}
                    </div>
                  )}

                  {pdfResult.matchStatus === 'confirmed_single' && singlePdfCandidate && (
                    <div className="mt-2.5 shrink-0 border-t border-[#173F35]/10 pt-2.5">
                      <p className="font-medium text-[#26332F]">
                        문서 내용과 일치하는 정비사업이 확인되었습니다. 이 사업으로 선택할까요?
                      </p>
                      <div className="mt-2 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="truncate text-[15px] font-semibold text-[#173F35]">
                            {singlePdfCandidate.officialName}
                          </p>
                          <p className="truncate text-[13px] text-[#26332F]/80">
                            {singlePdfCandidate.district} · {singlePdfCandidate.projectType} ·{' '}
                            {singlePdfCandidate.address}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectProject(singlePdfCandidate, 'pdf')}
                          className="h-10 shrink-0 rounded-[10px] bg-[#173F35] px-4 text-[14px] font-semibold text-[#F7F7F2] transition-opacity hover:opacity-90"
                        >
                          {selectedProject?.id === singlePdfCandidate.id
                            ? '선택 완료'
                            : '이 사업으로 선택'}
                        </button>
                      </div>
                    </div>
                  )}

                  {pdfResult.matchStatus === 'multiple' && (
                    <div className="mt-2.5 flex min-h-0 flex-1 flex-col border-t border-[#173F35]/10 pt-2.5">
                      <p className="mb-2 shrink-0 font-medium text-[#26332F]">
                        여러 정비사업이 확인되었습니다. 해당하는 사업 하나를 선택해 주세요.
                      </p>
                      <ul className="min-h-0 max-h-[220px] flex-1 space-y-1.5 overflow-y-auto rounded-[10px] bg-[#DCE7DF]/50 p-1.5 lg:max-h-none">
                        {pdfResult.matches.map((item) => renderProjectOptionRow(item, 'pdf', false))}
                      </ul>
                    </div>
                  )}

                  {pdfResult.matchStatus === 'unidentified' && (
                    <p className="mt-2.5 shrink-0 border-t border-[#173F35]/10 pt-2.5 font-medium text-[#26332F]">
                      문서에서 일치하는 서울시 정비사업을 식별할 수 없습니다. 위 검색 칸에서
                      사업명을 직접 검색해 주세요.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 구역 선택 전 빈 상태 프리뷰 일러스트 카드 */}
          {!hasSearchPanel && !hasPdfPanel && (
            <div className="mt-5 flex flex-1 flex-col justify-between rounded-[18px] border border-[#173F35]/15 bg-[#F7F7F2] p-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[16px] font-bold text-[#173F35]">
                    서울시 25개 자치구 정비사업 권역 프리뷰
                  </p>
                  <span className="text-[13px] font-medium text-[#26332F]/70 tabular-nums">
                    지도 클릭 · 바로 조회
                  </span>
                </div>
                <p className="mt-1 text-[13px] leading-[1.5] text-[#26332F]/80">
                  우측 서울 지도에서 자치구를 선택하거나 아래 주요 자치구를 눌러 진행 중인 정비사업을 바로 살펴보세요.
                </p>
              </div>

              <div className="my-3">
                <SeoulDistrictOverviewSvg className="h-auto w-full" />
              </div>

              <div>
                <p className="text-[12px] font-semibold text-[#26332F]/70">
                  주요 자치구 바로 조회
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {['강남구', '용산구', '성동구', '영등포구', '노원구', '성북구'].map((gu) => (
                    <button
                      key={gu}
                      type="button"
                      onClick={() => void handleSelectDistrict(gu)}
                      className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[10px] border px-3 text-[13px] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173F35] ${
                        selectedDistrict === gu
                          ? 'border-[#173F35] bg-[#173F35] text-[#F7F7F2]'
                          : 'border-[#173F35]/20 bg-white text-[#173F35] hover:border-[#173F35] hover:bg-[#DCE7DF]/60'
                      }`}
                    >
                      <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{gu}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Seoul 25-District Map with Translucent Popup Overlay */}
        <div className="relative min-h-[340px] lg:h-full">
          <SeoulDistrictMap
            selectedDistrict={selectedDistrict}
            onSelectDistrict={handleSelectDistrict}
          />

          {isDistrictPopupOpen && selectedDistrict && (
            <div
              role="dialog"
              aria-modal="false"
              aria-label={`${selectedDistrict} 정비사업 목록`}
              className="absolute inset-3 z-20 flex flex-col rounded-[20px] bg-[#F7F7F2]/88 p-4 backdrop-blur-[4px] md:inset-4 md:p-5"
            >
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#173F35]/15 pb-3">
                <div className="flex items-baseline gap-2.5 min-w-0">
                  <h3 className="truncate text-[17px] font-bold text-[#173F35] md:text-[18px]">
                    {selectedDistrict} 진행 중인 정비사업
                  </h3>
                  {!isLoadingDistrict && !districtError && districtResponse && (
                    <span className="shrink-0 text-[14px] font-medium tabular-nums text-[#26332F]/80">
                      {districtResponse.projects.length}건
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsDistrictPopupOpen(false)}
                  aria-label="자치구 목록 팝업 닫기"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-[#26332F] transition-colors hover:bg-[#DCE7DF]/80 focus-visible:outline-2 focus-visible:outline-[#173F35]"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-3 flex min-h-0 flex-1 flex-col">
                {isLoadingDistrict && (
                  <p className="py-4 text-[15px] text-[#26332F]">
                    {selectedDistrict}의 현재 진행 중인 정비사업을 조회하고 있습니다...
                  </p>
                )}

                {districtError && (
                  <div className="min-h-0 overflow-y-auto">
                    {renderApiErrorBlock(districtError)}
                  </div>
                )}

                {!isLoadingDistrict && !districtError && districtResponse && (
                  <>
                    {districtResponse.projects.length === 0 ? (
                      <p className="py-4 text-[15px] text-[#26332F]">
                        {districtResponse.district}에서 현재 진행 중인 것으로 확인된 정비사업이
                        없습니다.
                      </p>
                    ) : (
                      <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
                        {districtResponse.projects.map((item) =>
                          renderProjectOptionRow(item, 'map', true)
                        )}
                      </ul>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 5. 최종 선택된 정비사업 정보 표시 (Fixed height slot so section size stays constant) */}
      <div className="mt-5 shrink-0 lg:h-[76px]">
        {selectedProject ? (
          <div className="flex h-full flex-col justify-between gap-3 rounded-[16px] bg-[#F7F7F2] px-6 py-3.5 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-[#26332F]/75">최종 선택된 정비사업</p>
              <div className="mt-0.5 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3">
                <p className="truncate text-[18px] font-bold text-[#173F35] md:text-[20px]">
                  {selectedProject.officialName}
                </p>
                <p className="truncate text-[15px] font-normal text-[#26332F] md:text-[16px]">
                  {selectedProject.address}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectProject(null, 'search')}
              className="self-start rounded-[8px] px-3 py-1.5 text-[14px] font-medium text-[#26332F]/80 transition-colors hover:bg-[#DCE7DF]/70 sm:self-center"
            >
              선택 해제
            </button>
          </div>
        ) : (
          <div className="flex h-full items-center justify-between gap-4 rounded-[16px] border border-dashed border-[#173F35]/25 bg-[#F7F7F2]/75 px-6 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#DCE7DF] text-[#173F35]"
              >
                <MapPin className="h-4 w-4" />
              </span>
              <p className="truncate text-[14px] font-medium text-[#26332F]/80 md:text-[15px]">
                정비사업을 검색하거나 우측 지도에서 자치구를 선택하면 이곳에 선택 구역 요약이 표시됩니다.
              </p>
            </div>
            <span className="hidden shrink-0 text-[13px] font-semibold text-[#173F35]/75 sm:inline">
              구역 선택 대기 중
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
