
import { useState, useEffect } from 'react';
import { CRANIAL_NERVES } from '@/data/cranial-nerve-data';
import { supabase } from "@/integrations/supabase/client";
import { cn } from '@/lib/utils';
import { Zap } from 'lucide-react';

const CranialNervePrintable = () => {
  const [customImages, setCustomImages] = useState<Record<string, { primary: string | null, secondary: string | null }>>({});
  const [, setLoading] = useState(true);

  useEffect(() => {
    const fetchImages = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data } = await supabase
          .from('brain_reflex_customizations')
          .select('reflex_id, image_url, secondary_image_url')
          .like('reflex_id', 'cn%');

        const mapping: Record<string, { primary: string | null, secondary: string | null }> = {};
        data?.forEach(item => {
          mapping[item.reflex_id] = {
            primary: item.image_url,
            secondary: item.secondary_image_url
          };
        });
        setCustomImages(mapping);
      } catch (err) {
        console.error("Failed to fetch images:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchImages();
  }, []);

  const NerveCard = ({ nerve }: { nerve: any }) => {
    const images = customImages[`cn${nerve.id}`];
    
    const nucleiColor = 
      nerve.nuclei === 'Cortex' ? "bg-purple-600" :
      nerve.nuclei === 'Midbrain' ? "bg-amber-500" :
      nerve.nuclei === 'Pons' ? "bg-indigo-600" :
      "bg-rose-600";

    return (
      <div className="border border-foreground/20 p-2 flex flex-col h-full break-inside-avoid bg-card">
        <div className="flex items-start justify-between mb-1.5 border-b border-foreground/10 pb-1 min-h-[28px]">
          <div className="flex flex-col">
            <h4 className="font-semibold text-[10px] uppercase leading-none">{nerve.name}</h4>
            <p className="text-[7px] font-bold text-muted-foreground uppercase mt-0.5">{nerve.latinName}</p>
          </div>
          <div className="flex flex-col items-end gap-0.5">
            <span className={cn("text-[6px] font-semibold px-1 py-0.5 rounded-sm text-primary-foreground leading-none uppercase", nucleiColor)}>
              {nerve.nuclei}
            </span>
            <span className="text-[6px] font-bold text-muted-foreground uppercase tracking-[0.14em]">
              {nerve.toneEffect} Tone
            </span>
          </div>
        </div>
        
        <div className="relative aspect-[2/1] bg-muted/50 border border-border/50 mb-2 overflow-hidden flex items-center justify-center shrink-0">
          {images?.primary ? (
            <img loading="lazy" decoding="async" src={images.primary} alt={nerve.name} className="w-full h-full object-cover" />
          ) : (
            <Zap size={16} className="text-muted-foreground/60" />
          )}
          
          {images?.secondary && (
            <div className="absolute bottom-0.5 right-0.5 w-[22%] aspect-square border border-primary-foreground/20 shadow-sm overflow-hidden bg-card">
              <img loading="lazy" decoding="async" src={images.secondary} alt="Inset" className="w-full h-full object-cover" />
            </div>
          )}
        </div>

        <div className="space-y-1 text-[7px] leading-[1.1] text-foreground">
          <p><strong>Stem:</strong> {nerve.stemPoint}</p>
          <p><strong>Reflex:</strong> {nerve.reflexPoint}</p>
          <p><strong>Stim:</strong> {nerve.stimulus}</p>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-card text-foreground p-4 sm:p-6 max-w-[297mm] mx-auto font-sans print:p-0 print:m-0 print:max-w-none">
      {/* Header */}
      <div className="border-b-2 border-foreground/20 pb-1.5 mb-4 flex justify-between items-end">
        <div className="space-y-0.5">
          <h1 className="text-2xl font-serif font-bold tracking-tight uppercase leading-none">Cranial Nerve Reference</h1>
          <p className="text-xs font-medium text-muted-foreground">Functional Neuro Health • Clinical Infrastructure • v2.4</p>
        </div>
        <div className="text-right">
          <p className="text-xs font-medium text-muted-foreground">A4 Landscape Edition</p>
        </div>
      </div>

      {/* 4x3 Grid for 12 Nerves */}
      <div className="grid gap-2 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 print:grid-cols-4">
        {CRANIAL_NERVES.map(n => (
          <NerveCard key={n.id} nerve={n} />
        ))}
      </div>

      {/* Footer */}
      <div className="mt-4 pt-2 border-t border-border flex justify-between items-center">
        <div className="flex gap-6 text-xs font-medium text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-purple-600" /> Cortex
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Midbrain (Flexors)
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-indigo-600" /> Pons (Extensors)
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-rose-600" /> Medulla (Flexors)
          </div>
        </div>
        <p className="text-[7px] font-semibold text-muted-foreground/60 uppercase tracking-[0.14em]">Confidential Practitioner Resource</p>
      </div>

      <style>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 8mm;
          }
          body {
            background: white;
            -webkit-print-color-adjust: exact;
          }
          body * {
            visibility: visible !important;
          }
        }
      `}</style>
    </div>
  );
};

export default CranialNervePrintable;