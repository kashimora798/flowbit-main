import React, { useState, useRef } from 'react';
import { useSetupWizard } from '@/contexts/SetupWizardContext';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Upload, Sparkles, Loader2, RefreshCw, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import PaletteCard from './PaletteCard';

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
  [key: string]: string;
}

interface Palette {
  id: string;
  name: string;
  mood: string;
  colors: PaletteColors;
}

export default function Step2Branding() {
  const { data, updateData } = useSetupWizard();
  const [uploading, setUploading] = useState(false);
  const [palettes, setPalettes] = useState<Palette[]>([]);
  const [generating, setGenerating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const uploadLogo = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: 'File too large', description: 'Max 5MB', variant: 'destructive' });
      return;
    }
    setUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const path = `logos/institute-logo-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from('documents').upload(path, file, { upsert: true });
      if (error) throw error;
      const { data: urlData } = supabase.storage.from('documents').getPublicUrl(path);
      updateData({ logo_url: urlData.publicUrl });
      toast({ title: 'Logo uploaded!' });
    } catch (e: any) {
      toast({ title: 'Upload failed', description: e.message, variant: 'destructive' });
    }
    setUploading(false);
  };

  const generatePalettes = async () => {
    setGenerating(true);
    try {
      const { data: result, error } = await supabase.functions.invoke('generate-palette', {
        body: { logo_url: data.logo_url, institute_name: data.name, institute_type: data.institute_type }
      });
      if (error) throw error;
      if (result?.error) throw new Error(result.error);
      setPalettes(result.palettes || []);
      if (result.palettes?.length) {
        toast({ title: `${result.palettes.length} palettes generated!` });
      }
    } catch (e: any) {
      toast({ title: 'Generation failed', description: e.message, variant: 'destructive' });
    }
    setGenerating(false);
  };

  const selectPalette = (p: Palette) => {
    updateData({
      selected_palette_id: p.id,
      color_primary: p.colors.primary,
      color_secondary: p.colors.secondary,
      color_accent: p.colors.accent,
      color_background: p.colors.background,
      color_surface: p.colors.surface,
      color_text_primary: p.colors.text_primary,
      color_text_secondary: p.colors.text_secondary,
      color_success: p.colors.success,
      color_warning: p.colors.warning,
      color_error: p.colors.error,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Brand Your Institute</h2>
        <p className="text-muted-foreground mt-1">Upload your logo and let AI generate the perfect color palette.</p>
      </div>

      {/* Logo upload */}
      <div className="bg-white rounded-xl border p-6 space-y-4">
        <Label>Institute Logo</Label>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && uploadLogo(e.target.files[0])} />

        {data.logo_url ? (
          <div className="flex items-center gap-4">
            <img src={data.logo_url} alt="Logo" className="h-20 w-20 object-contain rounded-lg border" />
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Logo uploaded</p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>Replace</Button>
                <Button variant="ghost" size="sm" onClick={() => updateData({ logo_url: '' })}><X className="h-4 w-4" /></Button>
              </div>
            </div>
          </div>
        ) : (
          <button
            onClick={() => fileRef.current?.click()}
            className="w-full border-2 border-dashed rounded-xl p-8 flex flex-col items-center gap-2 hover:border-primary/50 hover:bg-muted/50 transition-colors"
          >
            {uploading ? <Loader2 className="h-8 w-8 animate-spin text-primary" /> : <Upload className="h-8 w-8 text-muted-foreground" />}
            <span className="text-sm text-muted-foreground">Drop your logo here or click to browse</span>
            <span className="text-xs text-muted-foreground">PNG, JPG, SVG • Max 5MB</span>
          </button>
        )}
      </div>

      {/* AI Palette Generator */}
      <div className="bg-white rounded-xl border p-6 space-y-4">
        <div className="flex items-center justify-between">
          <Label>AI Color Palette</Label>
          {palettes.length > 0 && (
            <Button variant="ghost" size="sm" onClick={generatePalettes} disabled={generating}>
              <RefreshCw className="h-4 w-4 mr-1" /> Regenerate
            </Button>
          )}
        </div>

        {palettes.length === 0 ? (
          <Button onClick={generatePalettes} disabled={generating} className="w-full" size="lg">
            {generating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Sparkles className="h-4 w-4 mr-2" />}
            {generating ? 'Generating palettes...' : 'Generate AI Palettes'}
          </Button>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {palettes.map(p => (
              <PaletteCard
                key={p.id}
                {...p}
                selected={data.selected_palette_id === p.id}
                onSelect={() => selectPalette(p)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
