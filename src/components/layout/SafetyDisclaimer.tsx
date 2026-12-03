import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function SafetyDisclaimer() {
  return (
    <Alert variant="default" className="bg-blue-50 border-blue-200 text-blue-900 mb-6">
      <AlertTriangle className="h-4 w-4 text-blue-600" />
      <AlertTitle className="font-semibold text-blue-800">Designed to Assist, Not Replace Your Doctor</AlertTitle>
      <AlertDescription className="text-blue-700 mt-1 text-sm md:text-base">
        MediScan AI provides informational assistance and does not replace professional medical advice. Always consult your doctor or pharmacist before making medication-related decisions.
      </AlertDescription>
    </Alert>
  );
}
