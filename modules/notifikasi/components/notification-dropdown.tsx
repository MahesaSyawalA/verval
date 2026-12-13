"use client";

import { alertToast } from "@/components/ui";
import { getErrorMessage } from "@/lib/http";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useMarkNotifikasiRead,
  useNotifikasi,
  useNotifikasiRealtime,
} from "../hooks/use-notifikasi";
import type { NotifikasiItem, TipeNotifikasi } from "../types";

export function getNotifikasiBadgeProps(tipe: TipeNotifikasi): {
  label: string;
  className: string;
} {
  switch (tipe) {
    case "RAPAT_PENGINGAT_1J":
      return {
        label: "1j",
        className: "bg-accent-100 text-warning-ink",
      };
    case "RAPAT_PENGINGAT_H1":
      return {
        label: "H-1",
        className: "bg-accent-100 text-warning-ink",
      };
    case "UNDANGAN_BARU":
      return {
        label: "U",
        className: "bg-primary-50 text-brand",
      };
    case "NOTULENSI_FINAL":
      return {
        label: "N",
        className: "bg-primary-50 text-brand",
      };
    case "TIKET_DITOLAK":
      return {
        label: "T",
        className: "bg-danger-soft text-danger-ink",
      };
    case "TIKET_DISETUJUI":
      return {
        label: "T",
        className: "bg-success-soft text-success-ink",
      };
    default:
      return {
        label: "T",
        className: "bg-primary-50 text-brand",
      };
  }
}

function formatNotifikasiTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Baru saja";
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const timeStr = `${hours}:${minutes}`;

  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (isSameDay) return `Hari ini, ${timeStr}`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) return `Kemarin, ${timeStr}`;

  const dateLabel = date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  return `${dateLabel}, ${timeStr}`;
}

export interface NotificationDropdownProps {
  initialItems?: NotifikasiItem[];
  initialUnreadCount?: number;
  /** ID pengguna untuk berlangganan notifikasi realtime (Pusher). */
  userId?: string;
}

export function NotificationDropdown({
  initialItems,
  userId,
  initialUnreadCount,
}: NotificationDropdownProps) {
  useNotifikasiRealtime(userId);
  const [isOpen, setIsOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const query = useNotifikasi();
  const markReadMutation = useMarkNotifikasiRead();

  const items = query.data?.items ?? initialItems ?? [];
  const unreadCount =
    query.data?.unreadCount ??
    initialUnreadCount ??
    items.filter((item) => !item.isRead).length;

  const displayedItems = showAll ? items : items.slice(0, 4);

  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  async function handleMarkAllRead() {
    try {
      await markReadMutation.mutateAsync({ markAll: true });
      alertToast.success("Semua notifikasi ditandai sudah dibaca.");
    } catch (err) {
      alertToast.error(getErrorMessage(err, "Gagal menandai notifikasi."));
    }
  }

  async function handleItemClick(item: NotifikasiItem) {
    if (item.isRead || markReadMutation.isPending) return;
    // Tanpa toast sukses: perubahan tampilan item sudah menjadi umpan baliknya.
    try {
      await markReadMutation.mutateAsync({ notifikasiId: item.id });
    } catch (err) {
      alertToast.error(getErrorMessage(err, "Gagal menandai notifikasi."));
    }
  }

  return (
    <div ref={containerRef} className="sm:relative">
      <button
        type="button"
        aria-label="Notifikasi"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="relative flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-card text-ink shadow-xs border border-border-soft/70 hover:bg-primary-50 transition-colors cursor-pointer"
      >
        <Bell className="h-4 w-4 sm:h-5 sm:w-5" />
        {unreadCount > 0 ? (
          <span
            data-testid="notifikasi-unread-dot"
            className="absolute top-2 right-2 sm:top-3 sm:right-3 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-card"
          />
        ) : null}
      </button>

      {isOpen ? (
        <div
          role="dialog"
          aria-label="Panel Notifikasi"
          className="absolute inset-x-4 top-full mt-2 z-50 flex max-h-[calc(100dvh-6rem)] flex-col rounded-[24px] border border-border-soft bg-card p-4 shadow-xl sm:inset-x-auto sm:right-0 sm:top-14 sm:mt-0 sm:w-[390px]"
        >
          <div className="mb-3 flex shrink-0 items-center justify-between px-1">
            <h2 className="font-heading text-body font-bold text-ink">
              Notifikasi
            </h2>
            <button
              type="button"
              disabled={unreadCount === 0 || markReadMutation.isPending}
              onClick={handleMarkAllRead}
              className="text-caption font-semibold text-brand hover:underline disabled:opacity-50 cursor-pointer"
            >
              {markReadMutation.isPending ? "Memproses..." : "Tandai dibaca"}
            </button>
          </div>

          {items.length === 0 ? (
            <div className="rounded-2xl bg-surface p-6 text-center text-body-sm text-ink-muted">
              Belum ada notifikasi terbaru.
            </div>
          ) : (
            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto no-scrollbar pr-0.5 sm:max-h-[420px]">
              {displayedItems.map((item) => {
                const badge = getNotifikasiBadgeProps(item.tipeNotifikasi);
                return (
                  <div
                    key={item.id}
                    onClick={() => void handleItemClick(item)}
                    className={cn(
                      "flex items-start gap-3 rounded-2xl border p-3.5 transition-colors cursor-pointer",
                      item.isRead
                        ? "border-border-soft bg-card hover:bg-surface/60"
                        : "border-primary/15 bg-surface hover:bg-primary-50/50",
                    )}
                  >
                    <div
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-heading text-caption font-bold",
                        badge.className,
                      )}
                    >
                      {badge.label}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-body-sm text-ink leading-snug">
                        {item.judulNotifikasi}
                      </p>
                      <p className="mt-0.5 text-caption text-ink-muted leading-relaxed">
                        {item.pesan}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-ink-subtle">
                          {formatNotifikasiTime(item.createdAt)}
                        </span>
                        {item.tipeNotifikasi === "RAPAT_PENGINGAT_1J" ? (
                          <Link
                            href="/rapat"
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsOpen(false);
                            }}
                            className="inline-flex items-center justify-center rounded-full bg-accent px-3 py-1 text-[11px] font-semibold text-on-accent hover:bg-accent-500 transition-colors"
                          >
                            Lihat Jadwal
                          </Link>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* <div className="mt-3 pt-1">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="w-full rounded-xl bg-surface py-2.5 text-center text-caption font-semibold text-ink hover:bg-primary-50 transition-colors cursor-pointer"
            >
              {showAll && items.length > 4
                ? "Tampilkan lebih sedikit"
                : "Lihat semua notifikasi"}
            </button>
          </div> */}
        </div>
      ) : null}
    </div>
  );
}
