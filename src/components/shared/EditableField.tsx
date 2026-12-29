
import { useState, useEffect, useRef, useLayoutEffect, useCallback } from "react"; import type { MouseEvent, ElementType } from 'react';
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { Loader2, Edit3, CheckCircle2, AlertCircle, Sparkles, Copy, Check, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { showSuccess } from "@/utils/toast";
import { usePrivacyMode } from "@/hooks/use-privacy-mode";

type InputElement = HTMLInputElement | HTMLTextAreaElement;

interface EditableFieldProps {
 field: string;
 label: string;
 value: string | null | undefined;
 multiline?: boolean;
 className?: string;
 placeholder?: string;
 onSave: (field: string, value: string | null) => Promise<void>;
}

const SMART_CHIPS = [
 "Inhibited", "Hypertonic", "Cleared", "Balanced", "Priority", "Switching", "ESR", "K27", "TL"
];

const EditableField = ({ 
 field, 
 label, 
 value: propValue, 
 multiline = false,
 className = "",
 placeholder = "Click to add...",
 onSave
}: EditableFieldProps) => {
 const normalizedProp = propValue ?? '';
 const [localValue, setLocalValue] = useState(normalizedProp);
 const [isFocused, setIsFocused] = useState(false);
 const [isSaving, setIsSaving] = useState(false);
 const [showSaved, setShowSaved] = useState(false);
 const [hasError, setHasError] = useState(false);
 const [isCopied, setIsCopied] = useState(false);
 const { isPrivate } = usePrivacyMode();
 
 const inputRef = useRef<InputElement>(null);
 const debounceTimer = useRef<NodeJS.Timeout | null>(null);
 const lastCommittedRef = useRef(normalizedProp);

 useEffect(() => {
 if (!isFocused && normalizedProp !== lastCommittedRef.current) {
 setLocalValue(normalizedProp);
 lastCommittedRef.current = normalizedProp;
 }
 }, [normalizedProp, isFocused]);

 const debouncedSave = useCallback((newValue: string) => {
 if (debounceTimer.current) clearTimeout(debounceTimer.current);
 
 const trimmed = newValue.trim();
 if (trimmed === lastCommittedRef.current) return;

 setIsSaving(true);
 setShowSaved(false);
 setHasError(false);
 
 debounceTimer.current = setTimeout(async () => {
 const valueToSave = trimmed === '' ? null : trimmed;
 
 try {
 await onSave(field, valueToSave);
 lastCommittedRef.current = trimmed;
 setIsSaving(false);
 setShowSaved(true);
 setTimeout(() => setShowSaved(false), 3000);
 } catch (error) {
 console.error("Debounced save failed:", error);
 setIsSaving(false);
 setHasError(true);
 }
 }, 1200);
 }, [field, onSave]);

 const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
 const newValue = e.target.value;
 setLocalValue(newValue);
 debouncedSave(newValue);
 };

 const handleChipClick = (chip: string) => {
 const newValue = localValue ? `${localValue.trim()} ${chip}` : chip;
 setLocalValue(newValue);
 debouncedSave(newValue);
 setTimeout(() => inputRef.current?.focus(), 0);
 };

 const handleCopy = (e: MouseEvent) => {
 e.stopPropagation();
 if (!localValue) return;
 navigator.clipboard.writeText(localValue);
 setIsCopied(true);
 showSuccess("Copied to clipboard");
 setTimeout(() => setIsCopied(false), 2000);
 };

 const handleFocus = () => {
 setIsFocused(true);
 if (debounceTimer.current) clearTimeout(debounceTimer.current);
 };

 const handleBlur = () => {
 if (debounceTimer.current) {
 clearTimeout(debounceTimer.current);
 const trimmed = localValue.trim();
 if (trimmed !== lastCommittedRef.current) {
 setIsSaving(true);
 setHasError(false);
      onSave(field, trimmed === '' ? null : trimmed)
      .then(() => {
        setIsSaving(false);
        setShowSaved(true);
        lastCommittedRef.current = trimmed;
        setTimeout(() => setShowSaved(false), 3000);
      })
      .catch(() => {
        setIsSaving(false);
        setHasError(true);
      });
 }
 }
 setTimeout(() => setIsFocused(false), 200);
 };

 useLayoutEffect(() => {
 if (isFocused && inputRef.current && document.activeElement !== inputRef.current) {
 const pos = localValue.length;
 inputRef.current.focus();
 inputRef.current.setSelectionRange(pos, pos);
 }
 }, [isFocused, localValue]);

 const isEmpty = !localValue && !isFocused;
 const InputComponent = multiline ? Textarea : Input as ElementType<any>;

 const isSensitive = ['goal', 'issue', 'journal', 'notes', 'additional_notes', 'session_north_star'].includes(field.toLowerCase());
 const shouldBlur = isPrivate && isSensitive && !isFocused;

 const isNoBorder = className.includes('border-none');

 return (
 <div 
 className={cn(
 "group relative p-6 transition-all duration-500",
 !isNoBorder && "border border-border rounded-xl",
 isFocused 
 ? (isNoBorder ? "" : "bg-card border-primary shadow-premium ring-4 ring-primary/5") 
 : hasError 
 ? (isNoBorder ? "" : "bg-destructive/10 border-border ")
 : (isNoBorder ? "" : "bg-muted/20 border-transparent hover:bg-card hover:border-border hover:shadow-sm"),
 isNoBorder && "p-0", 
 className
 )}
 onClick={() => {
 if (!isFocused) {
 setIsFocused(true);
 setTimeout(() => inputRef.current?.focus(), 0);
 }
 }}
 >
 <div className={cn("flex items-center justify-between h-5", label ? "mb-4" : isNoBorder ? "absolute -top-10 right-0" : "mb-1")}>
 <div className="flex items-center gap-3">
 {label && (
 <p className={cn(
 "font-semibold uppercase text-[10px] tracking-wider transition-colors",
 isFocused ? "text-primary" : hasError ? "text-destructive" : "text-muted-foreground/60"
 )}>
 {label}
 </p>
 )}
 {isPrivate && isSensitive && (
 <Badge variant="outline" className="h-4 px-2 text-[10px] font-semibold uppercase border-border text-destructive-strong bg-destructive/10">
 <EyeOff size={8} className="mr-1" /> Private
 </Badge>
 )}
 </div>
 <div className="flex items-center gap-2 min-w-[60px] justify-end">
 {isSaving && (
 <div className="flex items-center gap-2 text-[10px] font-semibold text-primary animate-pulse">
 <Loader2 size={10} className="animate-spin" /> SYNCING
 </div>
 )}
 {showSaved && !isSaving && (
 <div className="flex items-center gap-2 text-[10px] font-semibold text-success animate-in fade-in slide-in-from-right-2">
 <CheckCircle2 size={10} /> SAVED
 </div>
 )}
 {hasError && !isSaving && (
 <div className="flex items-center gap-2 text-[10px] font-semibold text-destructive">
 <AlertCircle size={10} /> ERROR
 </div>
 )}
 {!isFocused && !isSaving && !showSaved && !hasError && (
 <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all duration-300">
 <Button aria-label={isCopied ? "Copied" : "Copy"} title={isCopied ? "Copied" : "Copy"} variant="ghost" size="icon" className="h-7 w-7 rounded-xl text-muted-foreground hover:text-primary hover:bg-muted" onClick={handleCopy}>
 {isCopied ? <Check size={14} className="text-success" /> : <Copy size={14} />}
 </Button>
 <Edit3 size={14} className="text-muted-foreground/20" />
 </div>
 )}
 </div>
 </div>
 
 <div className={cn("relative", multiline && "h-full")}>
 {isFocused ? (
 <div className={cn("space-y-6", multiline && "h-full flex flex-col")}>
 <InputComponent
 ref={inputRef}
 value={localValue}
 onChange={handleChange}
 onFocus={handleFocus}
  onBlur={handleBlur}
 placeholder={placeholder}
 className={cn(
 "transition-all duration-300 border-none focus-visible:ring-0 text-sm font-medium text-foreground placeholder:text-muted-foreground/30 bg-transparent w-full",
 isNoBorder ? "p-1" : "p-0",
 multiline ? "resize-none flex-1 min-h-[120px]" : ""
 )}
 />
 <div className="flex flex-wrap gap-2 pt-4 border-t border-border animate-in fade-in slide-in-from-bottom-2 duration-500 shrink-0 pb-1">
 <div className="flex items-center gap-2 mr-3 text-xs font-medium text-muted-foreground/60">
 <Sparkles size={12} className="text-primary/70" /> Quick Tags:
 </div>
 {SMART_CHIPS.map(chip => (
 <Button
 key={chip}
 variant="outline"
 size="sm"
 onClick={(e) => {
 e.stopPropagation();
 handleChipClick(chip);
 }}
 className="text-[11px] font-semibold text-muted-foreground hover:bg-primary/80 hover:text-primary-foreground transition-all hover:scale-[1.03] active:scale-95"
 >
 {chip}
 </Button>
 ))}
 </div>
 </div>
 ) : (
 <p className={cn(
 "text-sm leading-relaxed whitespace-pre-wrap transition-all duration-200",
 isNoBorder ? "p-1" : "p-0",
 isEmpty ? "text-muted-foreground/40" : "text-foreground",
 shouldBlur && "blur-sensitive"
 )}>
 {isEmpty ? placeholder : localValue}
 </p>
 )}
 </div>
 </div>
 );
};

export default EditableField;