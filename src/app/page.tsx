"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { 
  Scan, 
  Pill, 
  MessageCircle, 
  Bell, 
  ShieldCheck,
  ChevronRight,
  Stethoscope,
  Heart
} from "lucide-react";
import { SafetyDisclaimer } from "@/components/layout/SafetyDisclaimer";
import { useAuth } from "@/components/providers/AuthProvider";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function LandingPage() {
  const { role } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (role === 'patient') router.push('/dashboard');
    else if (role === 'doctor') router.push('/doctor');
  }, [role, router]);

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <main className="flex-1">
        {/* Hero Section */}
        <section className="px-4 py-16 md:py-24 max-w-7xl mx-auto flex flex-col md:flex-row items-center gap-12">
          <div className="flex-1 space-y-8">
            <div className="inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold bg-primary/10 text-primary border-primary/20">
              <ShieldCheck className="w-4 h-4 mr-2" />
              Trusted by Patients & Doctors
            </div>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-slate-900 leading-tight">
              Understand Your<br />
              Prescription.<br />
              <span className="text-primary">Take Control of Your Health.</span>
            </h1>
            <p className="text-lg md:text-xl text-slate-600 max-w-2xl leading-relaxed">
              MediScan AI transforms complex prescriptions into simple, easy-to-understand medicine information using OCR and AI assistance.
            </p>
            
            <SafetyDisclaimer />
            
            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <Link
                href="/login?role=patient"
                className="inline-flex items-center justify-center gap-2 bg-primary text-white text-lg px-8 h-14 rounded-xl font-semibold hover:bg-primary/90 transition-colors shadow-sm"
              >
                Patient Login
                <Scan className="w-5 h-5" />
              </Link>
              <Link
                href="/login?role=doctor"
                className="inline-flex items-center justify-center gap-2 bg-blue-600 text-white text-lg px-8 h-14 rounded-xl font-semibold hover:bg-blue-700 transition-colors shadow-sm"
              >
                Doctor Portal
                <Stethoscope className="w-5 h-5" />
              </Link>
            </div>
          </div>
          
          <div className="flex-1 w-full max-w-md md:max-w-none relative">
            <div className="absolute inset-0 bg-gradient-to-tr from-primary/10 to-transparent rounded-3xl transform rotate-3 scale-105"></div>
            <div className="relative bg-white p-6 rounded-3xl shadow-xl border border-slate-100">
              <div className="space-y-4">
                <div className="flex items-center gap-4 border-b pb-4">
                  <div className="bg-slate-100 w-16 h-16 rounded-xl flex items-center justify-center">
                    <FileIconSvg />
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-slate-200 rounded w-3/4"></div>
                    <div className="h-3 bg-slate-100 rounded w-1/2"></div>
                  </div>
                </div>
                <div className="flex justify-center p-4">
                  <div className="animate-bounce">
                    <Scan className="w-12 h-12 text-primary opacity-50" />
                  </div>
                </div>
                <div className="space-y-3 pt-4 border-t">
                  <div className="bg-green-50 p-4 rounded-xl border border-green-100 flex items-start gap-3">
                    <Pill className="w-6 h-6 text-green-600 mt-0.5 shrink-0" />
                    <div>
                      <h4 className="font-semibold text-green-900">Metformin 500mg</h4>
                      <p className="text-sm text-green-700">Take 1 tablet twice daily after meals</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">How It Works</h2>
              <p className="text-xl text-slate-600">Four simple steps to understand your medicines.</p>
            </div>
            <div className="grid md:grid-cols-4 gap-8">
              <StepCard number="01" title="Upload Prescription" description="Upload or capture a clear photo of your handwritten or printed prescription." icon={<Scan className="w-8 h-8 text-primary" />} />
              <StepCard number="02" title="AI Reads It" description="Our advanced OCR identifies medicines, dosage, and doctor's instructions." icon={<Stethoscope className="w-8 h-8 text-primary" />} />
              <StepCard number="03" title="Understand" description="Get simple explanations, side effects, precautions, and generic alternatives." icon={<Heart className="w-8 h-8 text-primary" />} />
              <StepCard number="04" title="Stay On Track" description="Set personalized reminders and track your daily medication schedule." icon={<Bell className="w-8 h-8 text-primary" />} />
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="py-20 bg-slate-50">
          <div className="max-w-7xl mx-auto px-4">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">Everything You Need</h2>
              <p className="text-xl text-slate-600">Built to make healthcare accessible and easy to understand.</p>
            </div>
            <div className="grid md:grid-cols-3 gap-6">
              <FeatureCard title="Simple Explanations" description="No more confusing medical jargon. We explain what each medicine does in plain language." icon={<MessageCircle className="w-6 h-6" />} />
              <FeatureCard title="Price Comparison" description="Compare prices across different pharmacies to find the best deal for your medicines." icon={<ChevronRight className="w-6 h-6" />} />
              <FeatureCard title="Generic Alternatives" description="Discover more affordable generic medicines with the exact same active ingredients." icon={<Pill className="w-6 h-6" />} />
            </div>
          </div>
        </section>

        {/* Accessibility */}
        <section className="py-20 bg-primary text-white">
          <div className="max-w-7xl mx-auto px-4 text-center">
            <h2 className="text-3xl md:text-5xl font-bold mb-6">Healthcare Information Should Be Easy to Read</h2>
            <p className="text-xl md:text-2xl mb-12 opacity-90 max-w-3xl mx-auto">
              MediScan AI is designed with elderly and low-vision users in mind. Enjoy high contrast modes, large text options, and simple navigation.
            </p>
            <Link href="/login" className="inline-flex items-center justify-center bg-white text-primary text-lg px-8 h-14 rounded-xl font-semibold hover:bg-slate-100 transition-colors">
              Get Started Now
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t py-12">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="bg-primary text-white p-1 rounded-md">
              <Stethoscope className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold text-slate-900">MediScan AI</span>
          </div>
          <p className="text-slate-500 text-sm">Intelligent Prescription Analyzer & Smart Healthcare Assistant</p>
          <div className="flex gap-6 text-sm text-slate-600">
            <Link href="#" className="hover:text-primary">Privacy</Link>
            <Link href="#" className="hover:text-primary">Safety</Link>
            <Link href="#" className="hover:text-primary">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function StepCard({ number, title, description, icon }: { number: string; title: string; description: string; icon: React.ReactNode }) {
  return (
    <div className="relative p-6 rounded-2xl bg-slate-50 border hover:border-primary/50 transition-colors">
      <div className="text-5xl font-black text-slate-100 absolute top-4 right-4">{number}</div>
      <div className="relative z-10">
        <div className="bg-white w-14 h-14 rounded-xl shadow-sm flex items-center justify-center mb-6">{icon}</div>
        <h3 className="text-xl font-bold mb-3">{title}</h3>
        <p className="text-slate-600">{description}</p>
      </div>
    </div>
  );
}

function FeatureCard({ title, description, icon }: { title: string; description: string; icon: React.ReactNode }) {
  return (
    <Card className="border-none shadow-md hover:shadow-lg transition-shadow">
      <CardContent className="p-8">
        <div className="bg-primary/10 w-12 h-12 rounded-full flex items-center justify-center text-primary mb-6">{icon}</div>
        <h3 className="text-xl font-bold mb-3">{title}</h3>
        <p className="text-slate-600 leading-relaxed">{description}</p>
      </CardContent>
    </Card>
  );
}

function FileIconSvg() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400">
      <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path>
      <polyline points="14 2 14 8 20 8"></polyline>
      <line x1="16" y1="13" x2="8" y2="13"></line>
      <line x1="16" y1="17" x2="8" y2="17"></line>
      <line x1="10" y1="9" x2="8" y2="9"></line>
    </svg>
  );
}
