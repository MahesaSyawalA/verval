"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ModalForm } from "@/components/ui";

export interface LogoutConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function LogoutConfirmModal({
  isOpen,
  onClose,
  onConfirm,
}: LogoutConfirmModalProps) {
  return (
    <ModalForm
      isOpen={isOpen}
      onClose={onClose}
      title="Konfirmasi Keluar"
      subtitle="Apakah Anda yakin ingin mengakhiri sesi login?"
      size="md"
      footer={
        <>
          <Button variant="outline" size="md" fullWidth onClick={onClose}>
            Batal
          </Button>
          <Button
            variant="danger"
            size="md"
            fullWidth
            leftIcon={<LogOut className="h-4 w-4" />}
            onClick={onConfirm}
          >
            Ya, Keluar
          </Button>
        </>
      }
    >
      <p className="text-body-sm text-ink-muted leading-relaxed">
        Anda akan keluar dari portal Sistem Informasi RPL dan seluruh modul SSO
        yang terhubung. Pastikan perubahan data yang sedang dikerjakan telah
        disimpan sebelum melanjutkan.
      </p>
    </ModalForm>
  );
}

export function LogoutConfirmButton({ className }: { className?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          className ??
          "inline-flex h-11 items-center gap-2 rounded-full border border-border-soft bg-card px-5 text-body-sm font-medium text-ink hover:bg-primary-50 transition-colors cursor-pointer"
        }
      >
        <LogOut className="h-4 w-4" />
        Keluar
      </button>
      <LogoutConfirmModal
        isOpen={open}
        onClose={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          router.push("/logout");
        }}
      />
    </>
  );
}
