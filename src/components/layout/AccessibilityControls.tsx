"use client";

import { useAccessibility } from "../providers/AccessibilityProvider";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { ZoomIn, ZoomOut, Contrast } from "lucide-react";

export function AccessibilityControls() {
  const { highContrast, toggleHighContrast, textSize, setTextSize } = useAccessibility();

  return (
    <div className="flex flex-col gap-4 p-4 border rounded-xl bg-card shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Contrast className="w-5 h-5" />
          <Label htmlFor="high-contrast" className="text-base font-medium">High Contrast</Label>
        </div>
        <Switch 
          id="high-contrast" 
          checked={highContrast} 
          onCheckedChange={toggleHighContrast} 
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label className="text-base font-medium">Text Size</Label>
        <div className="flex items-center gap-2">
          <Button 
            variant={textSize === "normal" ? "default" : "outline"}
            onClick={() => setTextSize("normal")}
            className="flex-1"
          >
            Normal
          </Button>
          <Button 
            variant={textSize === "large" ? "default" : "outline"}
            onClick={() => setTextSize("large")}
            className="flex-1"
          >
            <ZoomIn className="w-4 h-4 mr-2" />
            Large
          </Button>
          <Button 
            variant={textSize === "xlarge" ? "default" : "outline"}
            onClick={() => setTextSize("xlarge")}
            className="flex-1"
          >
            <ZoomIn className="w-5 h-5 mr-2" />
            Extra Large
          </Button>
        </div>
      </div>
    </div>
  );
}
