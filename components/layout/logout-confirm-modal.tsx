"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui";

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
    <ConfirmDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      status="danger"
      icon={<LogOut className="h-5 w-5" />}
      title="Konfirmasi Keluar"
      subtitle="Apakah Anda yakin ingin mengakhiri sesi login?"
      description="Anda akan keluar dari portal Sistem Informasi RPL dan seluruh modul SSO yang terhubung. Pastikan perubahan data yang sedang dikerjakan telah disimpan sebelum melanjutkan."
      cancelLabel="Batal"
      confirmLabel="Ya, Keluar"
      confirmIcon={<LogOut className="h-4 w-4" />}
    />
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
