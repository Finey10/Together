"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

type ToastVariant = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  pushToast: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback(
    (message: string, variant: ToastVariant = "info") => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, message, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismiss = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-50 flex max-w-sm flex-col gap-2.5"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`flex items-center gap-3 rounded-2xl border-[1.5px] px-4 py-3 text-sm shadow-lg transition-all ${
              toast.variant === "success"
                ? "border-[#263042] bg-white text-[#263042] dark:border-[#99C2EC]/40 dark:bg-[#111826] dark:text-[#ECE9E2]"
                : toast.variant === "error"
                ? "border-[#9B2C2C] bg-[#FBEAEA] text-[#9B2C2C] dark:border-[#F87171]/40 dark:bg-[#2A1419] dark:text-[#FCA5A5]"
                : "border-[#8DA8C4] bg-white text-[#263042] dark:border-white/15 dark:bg-[#111826] dark:text-[#ECE9E2]"
            }`}
          >
            {toast.variant === "success" && (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#A5BDD6] text-[#263042] dark:bg-[#99C2EC] dark:text-[#080B10]">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            )}
            {toast.variant === "error" && (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#9B2C2C] dark:bg-[#1A0D10] dark:text-[#FCA5A5]">
                <AlertCircle className="h-4 w-4" />
              </span>
            )}
            {toast.variant === "info" && (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#DCE7F3] text-[#263042] dark:bg-[#1B2638] dark:text-[#99C2EC]">
                <Info className="h-4 w-4" />
              </span>
            )}
            <p className="flex-1 text-xs font-semibold leading-snug">
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded-full p-1 text-[#5F6D80] hover:bg-[#EDF1F6] hover:text-[#263042] dark:text-[#98A4B7] dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}
