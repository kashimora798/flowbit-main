import React from 'react';
import { Check } from 'lucide-react';

interface PaletteColors {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text_primary: string;
  text_secondary: string;
  success: string;
  warning: string;
  error: string;
}

interface PaletteCardProps {
  id: string;
  name: string;
  mood: string;
  colors: PaletteColors;
  selected: boolean;
  onSelect: () => void;
}

export default function PaletteCard({ name, mood, colors, selected, onSelect }: PaletteCardProps) {
  return (
    <button
      onClick={onSelect}
      className={`relative rounded-xl border-2 p-4 text-left transition-all hover:shadow-lg ${
        selected ? 'border-primary ring-2 ring-primary/20 shadow-md' : 'border-border hover:border-primary/50'
      }`}
    >
      {selected && (
        <div className="absolute top-2 right-2 bg-primary text-primary-foreground rounded-full p-1">
          <Check className="h-3 w-3" />
        </div>
      )}
      <p className="font-semibold text-sm mb-1">{name}</p>
      <p className="text-xs text-muted-foreground mb-3">{mood}</p>
      <div className="flex gap-1.5">
        {[colors.primary, colors.secondary, colors.accent, colors.background, colors.surface].map((c, i) => (
          <div
            key={i}
            className="w-8 h-8 rounded-md border border-black/10"
            style={{ backgroundColor: c }}
            title={c}
          />
        ))}
      </div>
      {/* Mini preview */}
      <div className="mt-3 rounded-lg overflow-hidden border" style={{ backgroundColor: colors.background }}>
        <div className="h-6 flex items-center px-2 gap-1" style={{ backgroundColor: colors.primary }}>
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: colors.surface }} />
          <div className="w-8 h-1.5 rounded" style={{ backgroundColor: colors.surface, opacity: 0.7 }} />
        </div>
        <div className="p-2 space-y-1">
          <div className="w-16 h-1.5 rounded" style={{ backgroundColor: colors.text_primary }} />
          <div className="w-12 h-1 rounded" style={{ backgroundColor: colors.text_secondary }} />
          <div className="flex gap-1 mt-1.5">
            <div className="px-2 py-0.5 rounded text-[6px] text-white" style={{ backgroundColor: colors.accent }}>CTA</div>
            <div className="px-2 py-0.5 rounded text-[6px] border" style={{ borderColor: colors.primary, color: colors.primary }}>Link</div>
          </div>
        </div>
      </div>
    </button>
  );
}
