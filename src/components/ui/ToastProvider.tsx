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
            className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm shadow-lg backdrop-blur-md transition-all ${
              toast.variant === "success"
                ? "border-[#D49664] bg-[#FFFBF6]/95 text-[#2C1E15] dark:border-[#F4B37D]/45 dark:bg-[#241912]/95 dark:text-[#F7EDE2]"
                : toast.variant === "error"
                ? "border-[#9B2C2C] bg-[#FBEAEA] text-[#9B2C2C] dark:border-[#F87171]/40 dark:bg-[#361A18] dark:text-[#FCA5A5]"
                : "border-[#DFD0C0] bg-[#FFFBF6]/95 text-[#2C1E15] dark:border-[#7A7FB8]/45 dark:bg-[#211B24]/95 dark:text-[#F7EDE2]"
            }`}
          >
            {toast.variant === "success" && (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F4B37D] text-[#2C1E15]">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            )}
            {toast.variant === "error" && (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#9B2C2C] dark:bg-[#20100F] dark:text-[#FCA5A5]">
                <AlertCircle className="h-4 w-4" />
              </span>
            )}
            {toast.variant === "info" && (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E8E7F5] text-[#3C437A] dark:bg-[#3C437A] dark:text-[#F7EDE2]">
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
              className="rounded-full p-1 text-[#786252] hover:bg-[#FAF4EC] hover:text-[#2C1E15] dark:text-[#C2AE9D] dark:hover:bg-white/10 dark:hover:text-white"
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
