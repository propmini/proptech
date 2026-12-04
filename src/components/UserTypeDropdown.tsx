import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { USER_TYPES, type UserType } from '../types/redevelopment';

interface UserTypeDropdownProps {
  value: UserType;
  onChange: (nextValue: UserType) => void;
}

export function UserTypeDropdown({ value, onChange }: UserTypeDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(() =>
    USER_TYPES.indexOf(value)
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonId = useId();
  const listboxId = useId();

  useEffect(() => {
    setHighlightedIndex(USER_TYPES.indexOf(value));
  }, [value]);

  useEffect(() => {
    if (!isOpen) return;
    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isOpen]);

  function handleSelect(option: UserType) {
    onChange(option);
    setIsOpen(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      setHighlightedIndex((prev) => (prev + 1) % USER_TYPES.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      setHighlightedIndex((prev) => (prev - 1 + USER_TYPES.length) % USER_TYPES.length);
    } else if (event.key === 'Enter' || event.key === ' ') {
      if (isOpen) {
        event.preventDefault();
        const chosen = USER_TYPES[highlightedIndex];
        if (chosen) handleSelect(chosen);
      }
    } else if (event.key === 'Escape') {
      setIsOpen(false);
    }
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        id={buttonId}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className="flex h-[56px] w-full items-center justify-between rounded-[12px] bg-[#F7F7F2] px-5 text-left text-[18px] font-medium text-[#26332F] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173F35] md:text-[22px]"
      >
        <span className="truncate">{value}</span>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-[#26332F] transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <ul
          id={listboxId}
          role="listbox"
          aria-labelledby={buttonId}
          className="absolute left-0 right-0 top-[62px] z-30 overflow-hidden rounded-[12px] bg-[#F7F7F2] py-1.5 ring-1 ring-[#173F35]/15"
        >
          {USER_TYPES.map((option, index) => {
            const isSelected = option === value;
            const isHighlighted = index === highlightedIndex;
            return (
              <li
                key={option}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHighlightedIndex(index)}
                onClick={() => handleSelect(option)}
                className={`flex h-[50px] cursor-pointer items-center justify-between px-5 text-[18px] transition-colors md:text-[22px] ${
                  isSelected
                    ? 'bg-[#173F35] font-semibold text-[#F7F7F2]'
                    : isHighlighted
                      ? 'bg-[#DCE7DF]/60 font-medium text-[#26332F]'
                      : 'font-normal text-[#26332F]'
                }`}
              >
                <span className="truncate">{option}</span>
                {isSelected && <Check className="h-5 w-5 shrink-0" aria-hidden="true" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
