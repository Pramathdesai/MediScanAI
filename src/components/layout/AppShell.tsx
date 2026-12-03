"use client";

import React from "react";
import { TopBar } from "./TopBar";
import { Sidebar } from "./Sidebar";
import { MobileNavigation } from "./MobileNavigation";
import { useAuth } from "../providers/AuthProvider";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { role } = useAuth();

  return (
    <div className="flex h-dvh min-h-0 flex-col bg-slate-50">
      <TopBar />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {role && <Sidebar />}
        <main className="min-h-0 flex-1 overflow-y-auto pb-16 md:pb-0">
          {children}
        </main>
      </div>
      {role && <MobileNavigation />}
    </div>
  );
}
