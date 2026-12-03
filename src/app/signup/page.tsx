"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import { UserRole } from "@/lib/auth-types";
import { apiClient } from "@/lib/api-client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Stethoscope, AlertCircle } from "lucide-react";

export default function SignupPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [role, setRole] = useState<UserRole>("patient");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [regNumber, setRegNumber] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      await apiClient.register(name, email, password, role || "patient", regNumber || undefined);
      await login(role, email, password);
      router.push(role === "patient" ? "/dashboard" : "/doctor");
    } catch (err: unknown) {
      setError((err as { message?: string })?.message || "Registration failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-64px)] flex items-center justify-center p-4 py-12">
      <Card className="w-full max-w-md shadow-lg border-slate-200">
        <CardHeader className="space-y-3 text-center pb-6">
          <div className="flex justify-center mb-2">
            <div className="bg-primary text-white p-2 rounded-xl">
              <Stethoscope className="h-8 w-8" />
            </div>
          </div>
          <CardTitle className="text-2xl font-bold">Create an account</CardTitle>
          <CardDescription className="text-base">Join MediScan AI to manage your health</CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex rounded-xl border border-slate-200 overflow-hidden mb-6 bg-slate-50">
            <button
              type="button"
              onClick={() => setRole("patient")}
              className={`flex-1 py-2.5 text-sm font-medium transition-colors ${role === "patient" ? "bg-white shadow-sm text-primary border-r border-slate-200" : "text-slate-600 hover:text-slate-900"}`}
            >
              Patient
            </button>
            <button
              type="button"
              onClick={() => setRole("doctor")}
              className={`flex-1 py-2.5 text-sm font-medium transition-colors ${role === "doctor" ? "bg-white shadow-sm text-primary" : "text-slate-600 hover:text-slate-900"}`}
            >
              Doctor
            </button>
          </div>
          <form onSubmit={handleSignup} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="John Doe"
                required
                className="h-12"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="john@example.com"
                required
                className="h-12"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-12"
              />
            </div>
            {role === "doctor" && (
              <div className="space-y-2">
                <Label htmlFor="registration">Medical Registration Number</Label>
                <Input
                  id="registration"
                  value={regNumber}
                  onChange={(e) => setRegNumber(e.target.value)}
                  placeholder="MCI-XXXXX"
                  required
                  className="h-12"
                />
              </div>
            )}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 text-base font-semibold bg-primary text-white rounded-xl hover:bg-primary/90 transition-colors disabled:opacity-60 mt-4"
            >
              {isLoading ? "Creating account…" : "Sign Up"}
            </button>
          </form>
        </CardContent>
        <CardFooter className="flex flex-col space-y-4 pt-4 border-t">
          <p className="text-center text-sm text-slate-600">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-primary hover:underline">Log in</Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
