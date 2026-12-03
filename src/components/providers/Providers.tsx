"use client";

import { AuthProvider } from "./AuthProvider";
import { AccessibilityProvider } from "./AccessibilityProvider";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AccessibilityProvider>
      <AuthProvider>
        {children}
      </AuthProvider>
    </AccessibilityProvider>
  );
}
