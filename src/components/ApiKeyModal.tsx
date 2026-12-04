import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, Trash2, X } from 'lucide-react';

interface ApiKeyModalProps {
  isOpen: boolean;
  savedKey: string;
  onSave: (nextKey: string) => void;
  onClear: () => void;
  onClose: () => void;
}

export function ApiKeyModal({
  isOpen,
  savedKey,
  onSave,
  onClear,
  onClose,
}: ApiKeyModalProps) {
  const [draftKey, setDraftKey] = useState(savedKey);
  const [showKey, setShowKey] = useState(false);
  const [validationMessage, setValidationMessage] = useState('');
  const titleId = useId();
  const inputId = useId();

  useEffect(() => {
    if (!isOpen) return;
    setDraftKey(savedKey);
    setShowKey(false);
    setValidationMessage('');
  }, [isOpen, savedKey]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = draftKey.trim();
    if (!trimmed) {
      onClear();
      onClose();
      return;
    }
    if (/\s/.test(trimmed)) {
      setValidationMessage('API 키에 공백이나 줄바꿈이 포함되어 있습니다.');
      return;
    }
    onSave(trimmed);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F241E]/55 p-4 backdrop-blur-[2px]"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-[540px] rounded-[20px] border border-[#173F35]/15 bg-[#F7F7F2] p-6 text-[#26332F] shadow-xl md:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 shrink-0 text-[#173F35]" aria-hidden="true" />
            <h2 id={titleId} className="text-[22px] font-bold leading-[1.3] text-[#173F35]">
              내 Gemini API 키 설정
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="API 키 설정 창 닫기"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] text-[#26332F]/75 transition-colors hover:bg-[#DCE7DF]/70 hover:text-[#173F35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173F35]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-3 text-[15px] leading-[1.6] text-[#26332F]/85">
          개인 Gemini API 키를 입력하면 이 브라우저(<code className="font-mono text-[14px]">localStorage</code>)에만 저장되며, 브리핑·맞춤 설명 분석 요청 시 서버 기본 키보다 우선 사용됩니다.
        </p>

        <form onSubmit={handleSubmit} className="mt-5">
          <label
            htmlFor={inputId}
            className="block text-[15px] font-semibold text-[#173F35]"
          >
            Gemini API 키
          </label>
          <div className="relative mt-2">
            <input
              id={inputId}
              type={showKey ? 'text' : 'password'}
              value={draftKey}
              onChange={(e) => {
                setDraftKey(e.target.value);
                if (validationMessage) setValidationMessage('');
              }}
              placeholder="AIza..."
              autoComplete="off"
              spellCheck={false}
              className="h-[50px] w-full rounded-[12px] border border-[#173F35]/25 bg-white pl-4 pr-12 font-mono text-[15px] text-[#26332F] placeholder:text-[#26332F]/40 focus:border-[#173F35] focus:outline-none focus:ring-2 focus:ring-[#173F35]/20"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label={showKey ? 'API 키 숨기기' : 'API 키 보기'}
              className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[8px] text-[#26332F]/70 transition-colors hover:bg-[#DCE7DF]/60 hover:text-[#173F35]"
            >
              {showKey ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {validationMessage && (
            <p className="mt-2 text-[14px] font-medium text-[#B45309]" role="alert">
              {validationMessage}
            </p>
          )}

          <p className="mt-2.5 text-[13px] leading-[1.55] text-[#26332F]/70">
            키를 비워두고 저장하거나 삭제하면 서버에 설정된 기본 키로 자동 전환됩니다.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            {savedKey ? (
              <button
                type="button"
                onClick={() => {
                  onClear();
                  onClose();
                }}
                className="inline-flex h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[#B45309]/35 px-4 text-[15px] font-semibold text-[#B45309] transition-colors hover:bg-[#FEF3C7]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B45309]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>저장된 키 삭제</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="h-[44px] whitespace-nowrap rounded-[10px] border border-[#173F35]/20 bg-white px-4 text-[15px] font-medium text-[#26332F] transition-colors hover:bg-[#DCE7DF]/50"
              >
                닫기
              </button>
              <button
                type="submit"
                className="h-[44px] whitespace-nowrap rounded-[10px] bg-[#173F35] px-5 text-[15px] font-semibold text-[#F7F7F2] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173F35]"
              >
                저장하기
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
