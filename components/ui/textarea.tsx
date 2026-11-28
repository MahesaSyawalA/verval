"use client";

import {
  Description,
  FieldError,
  Label,
  TextArea as HeroTextArea,
  TextField,
} from "@heroui/react";
import {
  forwardRef,
  type ComponentProps,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";
import { TextAreaSkeleton } from "./form-skeleton";

export interface TextAreaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  /** Kelas tambahan untuk label (mis. `sr-only` atau `font-semibold`). */
  labelClassName?: string;
  error?: string;
  helperText?: string;
  isLoading?: boolean;
  size?: "sm" | "md";
}

/**
 * Area teks berbasis HeroUI. Seperti `Input`, `value` dan `onChange(e)`
 * tetap bergaya native.
 */
export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(
  (
    {
      label,
      labelClassName,
      error,
      helperText,
      isLoading,
      size = "md",
      className,
      name,
      rows,
      disabled,
      required,
      "aria-label": ariaLabel,
      "aria-labelledby": ariaLabelledBy,
      ...props
    },
    ref,
  ) => {
    if (isLoading) {
      return (
        <TextAreaSkeleton
          label={label}
          labelClassName={labelClassName}
          rows={rows}
          size={size}
          className={className}
        />
      );
    }
    return (
      <TextField
        fullWidth
        name={name}
        isInvalid={Boolean(error)}
        isDisabled={disabled}
        isRequired={required}
        aria-label={ariaLabel ?? (!label ? (props.placeholder || name || "TextArea") : undefined)}
        aria-labelledby={ariaLabelledBy}
        className="flex w-full flex-col gap-1.5"
      >
        {label && (
          <Label
            className={cn("text-body-sm font-medium text-ink", labelClassName)}
          >
            {label}
          </Label>
        )}
        <HeroTextArea
          ref={ref}
          rows={rows}
          className={cn(
            "w-full resize-none rounded-2xl border bg-card px-4 py-3 text-ink placeholder:text-ink-subtle transition-all duration-200 focus:outline-none focus:ring-2 disabled:bg-surface disabled:opacity-70",
            size === "sm" ? "text-body-sm" : "text-body-md",
            error
              ? "border-danger focus:border-danger focus:ring-danger/20"
              : "border-border-soft focus:border-primary focus:ring-primary/15",
            className,
          )}
          {...(props as ComponentProps<typeof HeroTextArea>)}
        />
        {error ? (
          <FieldError className="text-body-sm font-medium text-danger-ink">
            <span role="alert">{error}</span>
          </FieldError>
        ) : helperText ? (
          <Description className="text-body-sm text-ink-muted">
            {helperText}
          </Description>
        ) : null}
      </TextField>
    );
  },
);

TextArea.displayName = "TextArea";
