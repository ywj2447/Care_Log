import React, { useRef } from "react";

export interface HangulInputProps {
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onValueChange?: (value: string) => void;
  className?: string;
  placeholder?: string;
  type?: string;
  lang?: string;
  autoCapitalize?: string;
  autoCorrect?: string;
  spellCheck?: boolean;
  [key: string]: any;
}

export function HangulInput({
  value,
  onChange,
  onKeyDown,
  onValueChange,
  className = "",
  ...props
}: HangulInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (onValueChange) {
      onValueChange(e.target.value);
    } else {
      onChange?.(e);
    }
  };

  return (
    <input
      ref={inputRef}
      value={value}
      onChange={handleChange}
      onKeyDown={onKeyDown}
      className={className}
      {...props}
    />
  );
}

export interface HangulTextareaProps {
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onValueChange?: (value: string) => void;
  className?: string;
  placeholder?: string;
  rows?: number;
  lang?: string;
  autoCapitalize?: string;
  autoCorrect?: string;
  spellCheck?: boolean;
  [key: string]: any;
}

export function HangulTextarea({
  value,
  onChange,
  onKeyDown,
  onValueChange,
  className = "",
  ...props
}: HangulTextareaProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (onValueChange) {
      onValueChange(e.target.value);
    } else {
      onChange?.(e);
    }
  };

  return (
    <textarea
      ref={textareaRef}
      value={value}
      onChange={handleChange}
      onKeyDown={onKeyDown}
      className={className}
      {...props}
    />
  );
}
