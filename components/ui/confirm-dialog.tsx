"use client";

import { AlertDialog } from "@heroui/react";
import type { ReactNode } from "react";
import { Button } from "./button";

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  subtitle?: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmIcon?: ReactNode;
  icon?: ReactNode;
  status?: "danger" | "warning" | "default";
  isLoading?: boolean;
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  subtitle,
  description,
  confirmLabel = "Konfirmasi",
  cancelLabel = "Batal",
  confirmIcon,
  icon,
  status = "danger",
  isLoading = false,
}: ConfirmDialogProps) {
  return (
    <AlertDialog
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AlertDialog.Backdrop className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-xs p-4">
        <AlertDialog.Container className="flex w-full items-center justify-center">
          <AlertDialog.Dialog className="w-full max-w-md rounded-3xl border border-border-soft bg-card p-6 shadow-xl outline-none space-y-5">
            <AlertDialog.Header className="flex items-start gap-3.5">
              {icon && (
                <AlertDialog.Icon
                  status={status}
                  className={
                    status === "danger"
                      ? "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-danger-bg text-danger-ink"
                      : "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-50 text-brand"
                  }
                >
                  {icon}
                </AlertDialog.Icon>
              )}
              <div className="space-y-1">
                <AlertDialog.Heading className="font-heading text-h5 font-bold text-ink">
                  {title}
                </AlertDialog.Heading>
                {subtitle && (
                  <p className="text-body-sm text-ink-muted">{subtitle}</p>
                )}
              </div>
            </AlertDialog.Header>

            <AlertDialog.Body>
              <div className="text-body-sm text-ink-muted leading-relaxed">
                {description}
              </div>
            </AlertDialog.Body>

            <AlertDialog.Footer className="flex items-center justify-end gap-3 pt-2 border-t border-border-soft">
              <Button
                variant="outline"
                size="md"
                fullWidth
                disabled={isLoading}
                onClick={onClose}
              >
                {cancelLabel}
              </Button>
              <Button
                variant={status === "danger" ? "danger" : "primary"}
                size="md"
                fullWidth
                isLoading={isLoading}
                leftIcon={confirmIcon}
                onClick={onConfirm}
              >
                {confirmLabel}
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  );
}
