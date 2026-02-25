import CustomToast from "@/components/CustomToast";
import { useCustomToast } from "@/hooks/useCustomToast";
import React, { createContext, ReactNode, useContext } from "react";

import type { ToastType } from "@/hooks/useCustomToast";

interface ToastContextType {
  show: (
    message: string,
    duration?: number,
    type?: ToastType,
    noPadding?: boolean,
  ) => void;
  hide: () => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return context;
};

interface ToastProviderProps {
  children: ReactNode;
}

export const ToastProvider = ({ children }: ToastProviderProps) => {
  const { toast, show, hide } = useCustomToast();

  return (
    <ToastContext.Provider value={{ show, hide }}>
      {children}
      <CustomToast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        noPadding={toast.noPadding}
        onHide={hide}
      />
    </ToastContext.Provider>
  );
};
