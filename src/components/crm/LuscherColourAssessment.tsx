
import { useState, useEffect, useMemo } from "react";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ChevronDown, Palette, Info, RotateCcw, Flower, Zap, BookOpen, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LUSCHER_COLORS, LUSCHER_COMBINATIONS, LuscherCombinationResult } from "@/data/luscher-data";
import { showSuccess, showError } from "@/utils/toast";

interface LuscherColourAssessmentProps {
  appointmentId: string;
  initialColor1: string | null | undefined;
  initialColor2: string | null | undefined;
  onSaveColors: (color1: string | null, color2: string | null) => Promise<void>;
}

const LuscherColourAssessment = ({ 
  appointmentId: _appointmentId, 
  initialColor1, 
  initialColor2, 
  onSaveColors 
}: LuscherColourAssessmentProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [color1, setColor1] = useState<string>(initialColor1 || '');
  const [color2, setColor2] = useState<string>(initialColor2 || '');
  const [isSaving, setIsSaving] = useState(false);

  // Sync internal state when external props change
  useEffect(() => {
    setColor1(initialColor1 || '');
    setColor2(initialColor2 || '');
  }, [initialColor1, initialColor2]);

  const colorOptions = useMemo(() => Object.entries(LUSCHER_COLORS).map(([key, value]) => ({
    code: key,
    name: value.name,
    hex: value.hex,
  })), []);

  const selectedPairKey = useMemo(() => {
    if (color1 && color2) {
      return color1 + color2;
    }
    return null;
  }, [color1, color2]);

  const result: LuscherCombinationResult | undefined = useMemo(() => {
    if (selectedPairKey) {
      return LUSCHER_COMBINATIONS[selectedPairKey];
    }
    return undefined;
  }, [selectedPairKey]);

  const handleSave = async (c1: string, c2: string) => {
    setIsSaving(true);
    try {
      // Use the passed silent save function
      await onSaveColors(c1 || null, c2 || null);

      showSuccess("Luscher Colour selection saved.");
    } catch (error: any) {
      console.error("[LuscherColourAssessment] Error saving colors:", error);
      showError(error.message || "Failed to save Luscher Colour selection.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleColorSelect = (colorCode: string, selectionIndex: 1 | 2) => {
    let newC1 = color1;
    let newC2 = color2;

    if (selectionIndex === 1) {
      newC1 = colorCode;
      // If C1 is set to C2's value, clear C2
      if (newC1 === newC2) newC2 = '';
    } else {
      newC2 = colorCode;
      // If C2 is set to C1's value, clear C1
      if (newC2 === newC1) newC1 = '';
    }

    // Update local state immediately
    setColor1(newC1);
    setColor2(newC2);
    
    // Only save if both colors are selected
    if (newC1 && newC2) {
      handleSave(newC1, newC2);
    }
  };

  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const executeReset = () => {
    setShowResetConfirm(false);
    if (!color1 && !color2) return;
    setColor1('');
    setColor2('');
    handleSave('', '');
  };

  const hasSelection = color1 || color2;

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Card className="border border-border shadow-sm rounded-2xl bg-card overflow-hidden">
        <CollapsibleTrigger asChild>
          <CardHeader className="bg-gradient-to-r from-violet-50 to-purple-50 border-b border-violet-100 cursor-pointer hover:from-violet-100 hover:to-purple-100 transition-colors">
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-violet-600 rounded-xl flex items-center justify-center shadow-lg shadow-violet-200">
                  <Palette size={24} className="text-primary-foreground" />
                </div>
                <div>
                  <CardTitle className="text-xl font-bold text-foreground">Luscher Colour (Ps14)</CardTitle>
                  <CardDescription className="text-muted-foreground">Bach Flower essence reference via colour pairs</CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {hasSelection && (
                  <Button 
                    variant="outline" 
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowResetConfirm(true);
                    }}
                    disabled={isSaving}
                    className="border-destructive/20 text-destructive-strong hover:bg-destructive/5 h-8 px-3"
                  >
                    <RotateCcw size={16} className="mr-1" />
                    Reset
                  </Button>
                )}
                {result && (
                  <Badge className="px-4 py-2 text-sm font-bold shadow-sm bg-violet-600 text-primary-foreground hover:bg-violet-700">
                    {result.bachFlower}
                  </Badge>
                )}
                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Expand colour test" title="Expand colour test" >
                  <ChevronDown className={cn("h-5 w-5 transition-transform text-muted-foreground", isOpen && "rotate-180")} />
                </Button>
              </div>
            </div>
          </CardHeader>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <CardContent className="p-6 space-y-6">
            <Alert className="bg-primary/5 border-primary/20">
              <Info className="h-4 w-4 text-primary" />
              <AlertDescription className="text-sm text-primary">
                <strong>Protocol:</strong> Use P/L mode to identify the two colours in order (Color 1 then Color 2). The combination determines the required Bach Flower essence.
              </AlertDescription>
            </Alert>

            {/* Color Selection */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Color 1 Selection */}
              <div className="lg:col-span-1 space-y-3 p-4 border border-border rounded-xl bg-muted/50">
                <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                  1. Color 1 (Primary)
                </h3>
                <div className="flex flex-wrap gap-2">
                  {colorOptions.map(color => (
                    <Button
                      key={color.code}
                      onClick={() => handleColorSelect(color.code, 1)}
                      disabled={isSaving || color.code === color2}
                      className={cn(
                        "h-10 text-xs font-semibold border-2 transition-all",
                        color1 === color.code 
                          ? "ring-2 ring-offset-2 ring-violet-500" 
                          : "hover:ring-1 hover:ring-violet-300",
                        color.code === color2 && "opacity-50 cursor-not-allowed"
                      )}
                      style={{ backgroundColor: color.hex, color: color.code === '7' || color.code === '1' ? 'white' : 'black', borderColor: color.hex }}
                    >
                      {color.name}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Color 2 Selection */}
              <div className="lg:col-span-1 space-y-3 p-4 border border-border rounded-xl bg-muted/50">
                <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                  2. Color 2 (Secondary)
                </h3>
                <div className="flex flex-wrap gap-2">
                  {colorOptions.map(color => (
                    <Button
                      key={color.code}
                      onClick={() => handleColorSelect(color.code, 2)}
                      disabled={isSaving || color.code === color1}
                      className={cn(
                        "h-10 text-xs font-semibold border-2 transition-all",
                        color2 === color.code 
                          ? "ring-2 ring-offset-2 ring-violet-500" 
                          : "hover:ring-1 hover:ring-violet-300",
                        color.code === color1 && "opacity-50 cursor-not-allowed"
                      )}
                      style={{ backgroundColor: color.hex, color: color.code === '7' || color.code === '1' ? 'white' : 'black', borderColor: color.hex }}
                    >
                      {color.name}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Current Selection Display */}
              <div className="lg:col-span-1 space-y-3 p-4 border-2 border-violet-200 rounded-xl bg-violet-50">
                <h3 className="text-base font-bold text-violet-900 flex items-center gap-2">
                  Current Selection
                </h3>
                <div className="flex gap-3">
                  <div className="flex-1 p-3 rounded-lg border border-violet-300 bg-card text-center">
                    <p className="text-xs font-medium text-muted-foreground mb-1">Color 1</p>
                    <div className="h-8 w-full rounded-md mx-auto border" style={{ backgroundColor: LUSCHER_COLORS[color1]?.hex || '#e2e8f0' }} />
                    <p className="text-sm font-semibold mt-1 text-foreground">{LUSCHER_COLORS[color1]?.name || 'None'}</p>
                  </div>
                  <div className="flex-1 p-3 rounded-lg border border-violet-300 bg-card text-center">
                    <p className="text-xs font-medium text-muted-foreground mb-1">Color 2</p>
                    <div className="h-8 w-full rounded-md mx-auto border" style={{ backgroundColor: LUSCHER_COLORS[color2]?.hex || '#e2e8f0' }} />
                    <p className="text-sm font-semibold mt-1 text-foreground">{LUSCHER_COLORS[color2]?.name || 'None'}</p>
                  </div>
                </div>
                {selectedPairKey && (
                  <p className="text-xs text-violet-700 font-bold text-center pt-2">Pair Code: {selectedPairKey}</p>
                )}
              </div>
            </div>

            {/* Results Display */}
            {result && (
              <Card className="border-2 border-violet-500 shadow-lg rounded-2xl bg-card overflow-hidden">
                <CardHeader className="bg-violet-600 p-4">
                  <CardTitle className="text-2xl font-bold text-primary-foreground flex items-center gap-3">
                    <Flower size={24} /> {result.bachFlower}
                  </CardTitle>
                  <CardDescription className="text-violet-200">Recommended Bach Flower Essence</CardDescription>
                </CardHeader>
                <CardContent className="p-6 space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <h4 className="text-sm font-bold text-muted-foreground uppercase tracking-[0.14em] flex items-center gap-2">
                        <Zap size={16} className="text-violet-500" /> Qualities
                      </h4>
                      <p className="text-lg font-semibold text-foreground leading-relaxed">{result.qualities}</p>
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-sm font-bold text-muted-foreground uppercase tracking-[0.14em] flex items-center gap-2">
                        <Palette size={16} className="text-violet-500" /> Pattern
                      </h4>
                      <p className="text-sm text-foreground/80 leading-relaxed">{result.pattern}</p>
                    </div>
                  </div>

                  <div className="pt-6 border-t border-border/50 space-y-6">
                    <div className="p-5 bg-violet-50 rounded-2xl border border-violet-100">
                      <h4 className="text-sm font-bold text-violet-600 uppercase tracking-[0.14em] flex items-center gap-2 mb-2">
                        <BookOpen size={16} /> The Lesson
                      </h4>
                      <p className="text-base font-medium text-foreground leading-relaxed">
                        {result.lesson}
                      </p>
                    </div>

                    <div className="p-5 bg-primary/10 rounded-2xl border border-primary/25">
                      <h4 className="text-sm font-bold text-primary-strong uppercase tracking-[0.14em] flex items-center gap-2 mb-2">
                        <Sparkles size={16} /> Affirmation
                      </h4>
                      <p className="text-lg font-bold text-primary-strong italic leading-relaxed">
                        "{result.affirmation}"
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
            
            {!result && color1 && color2 && (
              <Alert variant="destructive" className="bg-destructive/5 border-destructive/20">
                <AlertDescription className="text-sm text-destructive">
                  Combination {selectedPairKey} not found in the Luscher data. Please check the selected colors.
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </CollapsibleContent>
      </Card>

      <ConfirmDialog
        open={showResetConfirm}
        onOpenChange={setShowResetConfirm}
        title="Reset Luscher Colour selection?"
        description="This will clear your current colour selection."
        confirmLabel="Reset"
        onConfirm={executeReset}
      />
    </Collapsible>
  );
};

export default LuscherColourAssessment;