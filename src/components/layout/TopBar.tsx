"use client";

import React from "react";
import Link from "next/link";
import { useAuth } from "../providers/AuthProvider";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Stethoscope } from "lucide-react";
import { useRouter } from "next/navigation";

export function TopBar() {
  const { user, role, logout } = useAuth();
  const router = useRouter();

  const handleLogout = () => {
    logout();
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-white shadow-sm">
      <div className="flex h-16 items-center px-4 md:px-6">
        <Link href={role ? (role === "patient" ? "/dashboard" : "/doctor") : "/"} className="flex items-center gap-2">
          <div className="bg-primary text-white p-1.5 rounded-lg">
            <Stethoscope className="h-6 w-6" />
          </div>
          <span className="text-xl font-bold tracking-tight text-primary">MediScan AI</span>
        </Link>
        
        <div className="ml-auto flex items-center space-x-4">
          {!user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/login?role=patient"
                className="text-sm font-medium text-slate-700 hover:text-primary transition-colors px-3 py-1.5 rounded-lg hover:bg-slate-100"
              >
                Patient Login
              </Link>
              <Link
                href="/login?role=doctor"
                className="text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors px-3 py-1.5 rounded-lg border border-blue-200"
              >
                Doctor Portal
              </Link>
              <Link
                href="/signup"
                className="text-sm font-medium bg-primary text-white px-3.5 py-1.5 rounded-lg hover:bg-primary/90 transition-colors ml-1"
              >
                Sign up
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                role === "doctor"
                  ? "bg-blue-100 text-blue-800 border border-blue-200"
                  : "bg-emerald-100 text-emerald-800 border border-emerald-200"
              }`}>
                {role === "doctor" ? "Doctor" : "Patient"}
              </span>
              <DropdownMenu>
                <DropdownMenuTrigger className="flex items-center gap-2 focus:outline-none">
                  <Avatar className="h-9 w-9 border-2 border-primary/20">
                    <AvatarImage src={user.avatarUrl} alt={user.name} />
                    <AvatarFallback className="bg-primary/10 text-primary font-semibold">{user.name ? user.name.charAt(0) : "U"}</AvatarFallback>
                  </Avatar>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end">
                  <DropdownMenuLabel>
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">{user.name}</p>
                      <p className="text-xs leading-none text-muted-foreground mt-1">{user.email}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => router.push('/profile')}>
                    Profile
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => router.push('/settings')}>
                    Settings
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="text-red-600 font-medium">
                    Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
