"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "../providers/AuthProvider";
import { 
  LayoutDashboard, 
  Scan, 
  Pill, 
  Bell, 
  FileText, 
  MessageCircle, 
  UserCircle, 
  Settings,
  Users
} from "lucide-react";
import { cn } from "@/lib/utils";

export function Sidebar() {
  const { role } = useAuth();
  const pathname = usePathname();

  if (!role) return null;

  const patientLinks = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Scan Prescription", href: "/prescriptions/new", icon: Scan },
    { name: "My Medicines", href: "/medicines", icon: Pill },
    { name: "Reminders", href: "/reminders", icon: Bell },
    { name: "Prescriptions", href: "/prescriptions", icon: FileText },
    { name: "AI Assistant", href: "/assistant", icon: MessageCircle },
  ];

  const doctorLinks = [
    { name: "Dashboard", href: "/doctor", icon: LayoutDashboard },
    { name: "Prescription Reviews", href: "/doctor/reviews", icon: FileText },
    { name: "Patients", href: "/doctor/patients", icon: Users },
  ];

  const bottomLinks = [
    { name: "Profile", href: "/profile", icon: UserCircle },
    { name: "Settings", href: "/settings", icon: Settings },
  ];

  const links = role === "patient" ? patientLinks : doctorLinks;

  return (
    <div className="w-64 flex-shrink-0 bg-white border-r border-slate-200 h-[calc(100vh-64px)] overflow-y-auto hidden md:flex flex-col">
      <div className="flex-1 py-6 px-4 space-y-1">
        <div className="mb-6 px-4">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Menu</p>
        </div>
        {links.map((link) => {
          const Icon = link.icon;
          const isActive = pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-colors",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <Icon className={cn("mr-3 h-5 w-5", isActive ? "text-primary" : "text-slate-400")} />
              {link.name}
            </Link>
          );
        })}
      </div>
      <div className="p-4 border-t border-slate-200 space-y-1">
        {bottomLinks.map((link) => {
          const Icon = link.icon;
          const isActive = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-colors",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <Icon className={cn("mr-3 h-5 w-5", isActive ? "text-primary" : "text-slate-400")} />
              {link.name}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
