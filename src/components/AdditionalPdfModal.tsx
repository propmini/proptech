import { useEffect, useId, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent, KeyboardEvent } from 'react';
import { FileText, Upload, X } from 'lucide-react';
import type { AdditionalPdfFile } from '../types/redevelopment';

interface AdditionalPdfModalProps {
  isOpen: boolean;
  files: AdditionalPdfFile[];
  onFilesChange: (files: AdditionalPdfFile[]) => void;
  onStart: () => void;
}

function isPdfFile(file: File): boolean {
  return (
    file.type === 'application/pdf' ||
    file.type === 'application/x-pdf' ||
    file.name.toLowerCase().endsWith('.pdf')
  );
}

export function AdditionalPdfModal({
  isOpen,
  files,
  onFilesChange,
  onStart,
}: AdditionalPdfModalProps) {
  const titleId = useId();
  const descriptionId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const dragCounterRef = useRef(0);

  const [isDragging, setIsDragging] = useState(false);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  function appendFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;

    const incoming = Array.from(fileList);
    const validPdfs = incoming.filter(isPdfFile);
    const hasInvalid = validPdfs.length !== incoming.length;

    if (hasInvalid) {
      setValidationMessage('PDF 형식(.pdf)의 파일만 첨부할 수 있습니다.');
    } else {
      setValidationMessage(null);
    }

    if (validPdfs.length === 0) return;

    const existingSignatures = new Set(
      files.map((item) => `${item.fileName}::${item.fileSize}::${item.file.lastModified}`)
    );

    const nextItems: AdditionalPdfFile[] = [...files];
    for (const file of validPdfs) {
      const signature = `${file.name}::${file.size}::${file.lastModified}`;
      if (existingSignatures.has(signature)) continue;
      existingSignatures.add(signature);

      nextItems.push({
        id: `${signature}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        fileName: file.name,
        fileSize: file.size,
      });
    }

    onFilesChange(nextItems);
  }

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    appendFiles(event.target.files);
    event.target.value = '';
  }

  function handleDropzoneClick() {
    fileInputRef.current?.click();
  }

  function handleDropzoneKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      fileInputRef.current?.click();
    }
  }

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragCounterRef.current += 1;
    setIsDragging(true);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) {
      setIsDragging(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragging(false);
    appendFiles(event.dataTransfer.files);
  }

  function handleRemoveFile(id: string) {
    setValidationMessage(null);
    onFilesChange(files.filter((item) => item.id !== id));
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#173F35]/50 p-4 sm:p-6"
      aria-hidden={false}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className="max-h-[calc(100vh-32px)] w-full max-w-[768px] overflow-y-auto rounded-[64px] bg-[#F7F7F2] p-[32px] text-[#26332F] outline-none"
      >
        <h2
          id={titleId}
          className="text-center text-[22px] font-medium leading-[1.4] text-[#26332F]"
        >
          분석 시작 전, 추가로 제출하실 PDF 자료가 있나요?
        </h2>

        <p
          id={descriptionId}
          className="mt-[16px] text-center text-[16px] font-normal leading-[1.5] text-[#26332F]"
        >
          공개된 서울시 정보 외에 조합 내부 안내문, 총회 책자, 개인 분양·보상 통지서, 정관 등
          사용자님만 가지고 계신 내부 PDF 자료가 있다면 함께 첨부해 주세요. AI가 공고문 분석과
          맞춤형 브리핑을 작성할 때 이 자료를 최우선으로 반영합니다.
        </p>

        <div className="mt-[24px] w-full">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            onChange={handleFileInputChange}
            className="sr-only"
            aria-label="추가 PDF 자료 선택"
          />

          <div
            role="button"
            tabIndex={0}
            onClick={handleDropzoneClick}
            onKeyDown={handleDropzoneKeyDown}
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`flex min-h-[120px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-[12px] bg-[#DCE7DF] px-6 py-5 text-center text-[16px] text-[#26332F] transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173F35] ${
              isDragging ? 'ring-2 ring-[#173F35] brightness-95' : 'hover:brightness-[0.98]'
            }`}
          >
            <Upload className="h-6 w-6 shrink-0 text-[#26332F]" aria-hidden="true" />
            <span className="font-normal">PDF 파일을 선택하거나 이곳에 끌어다 놓으세요.</span>
          </div>

          {validationMessage && (
            <p role="alert" className="mt-2.5 text-center text-[14px] font-medium text-[#173F35]">
              {validationMessage}
            </p>
          )}

          {files.length > 0 && (
            <ul className="mt-3 space-y-2" aria-label="첨부된 추가 PDF 파일 목록">
              {files.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-[12px] bg-[#DCE7DF] px-4 py-2.5 text-[15px] text-[#26332F]"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <FileText className="h-4 w-4 shrink-0 text-[#173F35]" aria-hidden="true" />
                    <span className="truncate font-medium">{item.fileName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveFile(item.id)}
                    aria-label={`${item.fileName} 삭제`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] text-[#26332F] transition-colors hover:bg-[#173F35]/10 focus-visible:outline-2 focus-visible:outline-[#173F35]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-3 text-center text-[14px] font-normal text-[#26332F]">
            추가 자료가 없다면 바로 시작하셔도 됩니다.
          </p>
        </div>

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={onStart}
            className="flex h-[56px] w-full max-w-[320px] items-center justify-center rounded-[12px] bg-[#173F35] text-[20px] font-semibold text-[#F7F7F2] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173F35] sm:w-[320px]"
          >
            시작
          </button>
        </div>
      </div>
    </div>
  );
}
