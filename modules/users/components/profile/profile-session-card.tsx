"use client";

import { useRouter } from "next/navigation";
import { LayoutGrid, LogOut, Moon, Sun } from "lucide-react";
import { useState } from "react";
import { LogoutConfirmModal } from "@/components/layout/logout-confirm-modal";
import { useTheme } from "@/components/layout/theme-toggle";
import { Button, Card } from "@/components/ui";
import { cn } from "@/lib/utils";

export function ProfileSessionCard() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [logoutOpen, setLogoutOpen] = useState(false);

  return (
    <>
      <Card className="p-5 sm:p-6">
        <h2 className="font-heading text-base sm:text-h6 font-bold text-ink">
          Preferensi &amp; Sesi
        </h2>
        <p className="mt-0.5 text-body-sm text-ink-muted">
          Pengaturan tampilan lokal browser dan navigasi portal akun Anda.
        </p>

        {/* Pengatur Tema — layout fleksibel agar deskripsi tetap 1-2 baris rapi */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface p-4">
          <div className="min-w-[140px]">
            <p className="text-body-sm font-bold text-ink">Tema tampilan</p>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              Tersimpan di perangkat ini saja
            </p>
          </div>
          <div
            role="group"
            aria-label="Pilih tema tampilan"
            className="inline-flex shrink-0 rounded-full border border-border-soft/80 bg-card p-1"
          >
            <button
              type="button"
              onClick={() => setTheme("light")}
              aria-pressed={theme === "light"}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer",
                theme === "light"
                  ? "bg-primary text-white shadow-xs"
                  : "text-ink-muted hover:text-ink",
              )}
            >
              <Sun className="h-3.5 w-3.5" />
              Terang
            </button>
            <button
              type="button"
              onClick={() => setTheme("dark")}
              aria-pressed={theme === "dark"}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer",
                theme === "dark"
                  ? "bg-primary text-white shadow-xs"
                  : "text-ink-muted hover:text-ink",
              )}
            >
              <Moon className="h-3.5 w-3.5" />
              Gelap
            </button>
          </div>
        </div>

        {/* Aksi Sesi — 50:50 di desktop, stack di mobile */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Button
            variant="accent"
            size="md"
            fullWidth
            leftIcon={<LayoutGrid className="h-4 w-4 shrink-0" />}
            onClick={() => router.push("/menu")}
            className="px-3.5 text-body-sm font-semibold whitespace-nowrap"
          >
            Portal Menu Utama
          </Button>
          <Button
            variant="ghost"
            size="md"
            fullWidth
            leftIcon={<LogOut className="h-4 w-4 shrink-0" />}
            onClick={() => setLogoutOpen(true)}
            className="bg-danger-bg! px-3.5 text-body-sm font-semibold text-danger-ink! hover:opacity-90 whitespace-nowrap"
          >
            Keluar
          </Button>
        </div>
      </Card>

      <LogoutConfirmModal
        isOpen={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={() => {
          setLogoutOpen(false);
          window.location.replace("/logout");
        }}
      />
    </>
  );
}
