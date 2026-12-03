"use client";

import React, { createContext, useContext, useState, useEffect } from "react";

interface AccessibilityContextType {
  highContrast: boolean;
  textSize: "normal" | "large" | "xlarge";
  toggleHighContrast: () => void;
  setTextSize: (size: "normal" | "large" | "xlarge") => void;
}

const AccessibilityContext = createContext<AccessibilityContextType | undefined>(undefined);

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [highContrast, setHighContrast] = useState(false);
  const [textSize, setInternalTextSize] = useState<"normal" | "large" | "xlarge">("normal");
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    // Clear stale high-contrast flags that caused black wireframe mode
    if (localStorage.getItem("mediscan_high_contrast") === "true") {
      localStorage.removeItem("mediscan_high_contrast");
    }
    const savedTextSize = (localStorage.getItem("mediscan_text_size") as "normal" | "large" | "xlarge") || "normal";
    
    setHighContrast(false);
    setInternalTextSize(savedTextSize);
    setIsLoaded(true);

    // Ensure documentElement has clean default classes
    document.documentElement.classList.remove("high-contrast");
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    
    const html = document.documentElement;
    
    if (highContrast) {
      html.classList.add("high-contrast");
    } else {
      html.classList.remove("high-contrast");
    }

    html.classList.remove("text-normal", "text-large", "text-xlarge");
    html.classList.add(`text-${textSize}`);
  }, [highContrast, textSize, isLoaded]);

  const toggleHighContrast = () => {
    setHighContrast((prev) => {
      const next = !prev;
      localStorage.setItem("mediscan_high_contrast", String(next));
      return next;
    });
  };

  const setTextSize = (size: "normal" | "large" | "xlarge") => {
    setInternalTextSize(size);
    localStorage.setItem("mediscan_text_size", size);
  };

  return (
    <AccessibilityContext.Provider value={{ highContrast, textSize, toggleHighContrast, setTextSize }}>
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  const context = useContext(AccessibilityContext);
  if (context === undefined) {
    throw new Error("useAccessibility must be used within an AccessibilityProvider");
  }
  return context;
}
