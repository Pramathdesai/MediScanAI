"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "../providers/AuthProvider";
import { 
  LayoutDashboard, 
  Scan, 
  Pill, 
  MessageCircle, 
  FileText,
  Users
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NavLink {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  isPrimary?: boolean;
}

export function MobileNavigation() {
  const { role } = useAuth();
  const pathname = usePathname();

  if (!role) return null;

  const patientLinks: NavLink[] = [
    { name: "Home", href: "/dashboard", icon: LayoutDashboard },
    { name: "Medicines", href: "/medicines", icon: Pill },
    { name: "Scan", href: "/prescriptions/new", icon: Scan, isPrimary: true },
    { name: "History", href: "/prescriptions", icon: FileText },
    { name: "Assistant", href: "/assistant", icon: MessageCircle },
  ];

  const doctorLinks: NavLink[] = [
    { name: "Home", href: "/doctor", icon: LayoutDashboard },
    { name: "Reviews", href: "/doctor/reviews", icon: FileText },
    { name: "Patients", href: "/doctor/patients", icon: Users },
  ];

  const links = role === "patient" ? patientLinks : doctorLinks;

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-slate-200">
      <div className="flex items-center justify-around h-16">
        {links.map((link) => {
          const Icon = link.icon;
          const isActive = pathname === link.href || (link.href !== "/dashboard" && link.href !== "/doctor" && pathname.startsWith(link.href));
          
          if (link.isPrimary) {
            return (
              <Link
                key={link.href}
                href={link.href}
                className="flex flex-col items-center justify-center relative -top-5"
              >
                <div className="bg-primary text-white h-14 w-14 rounded-full flex items-center justify-center shadow-lg border-4 border-white">
                  <Icon className="h-6 w-6" />
                </div>
                <span className="text-[10px] font-medium text-slate-600 mt-1">{link.name}</span>
              </Link>
            );
          }

          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "flex flex-col items-center justify-center w-full h-full",
                isActive ? "text-primary" : "text-slate-500 hover:text-slate-900"
              )}
            >
              <Icon className={cn("h-5 w-5 mb-1", isActive ? "text-primary" : "text-slate-500")} />
              <span className="text-[10px] font-medium">{link.name}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
