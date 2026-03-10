import { useEffect } from 'react';
import { useInstituteSettings } from '@/hooks/useInstituteSettings';

function hexToHSL(hex: string): string | null {
  if (!hex || !hex.startsWith('#')) return null;
  let r = 0, g = 0, b = 0;
  if (hex.length === 4) {
    r = parseInt(hex[1] + hex[1], 16);
    g = parseInt(hex[2] + hex[2], 16);
    b = parseInt(hex[3] + hex[3], 16);
  } else if (hex.length === 7) {
    r = parseInt(hex.slice(1, 3), 16);
    g = parseInt(hex.slice(3, 5), 16);
    b = parseInt(hex.slice(5, 7), 16);
  } else return null;

  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)); break;
      case g: h = ((b - r) / d + 2); break;
      case b: h = ((r - g) / d + 4); break;
    }
    h *= 60;
  }

  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

function generatePalette(primaryHSL: string, secondaryHSL: string | null, accentHSL: string | null) {
  const root = document.documentElement;
  
  // Primary
  root.style.setProperty('--primary', primaryHSL);
  root.style.setProperty('--ring', primaryHSL);

  // Parse primary hue for derived colors
  const parts = primaryHSL.split(' ');
  const hue = parseInt(parts[0]);

  // Secondary
  if (secondaryHSL) {
    root.style.setProperty('--secondary', secondaryHSL);
  }

  // Accent
  if (accentHSL) {
    root.style.setProperty('--accent', accentHSL);
  }

  // Sidebar colors derived from primary
  root.style.setProperty('--sidebar-background', `${hue} 35% 12%`);
  root.style.setProperty('--sidebar-primary', accentHSL || `${hue} 100% 50%`);
  root.style.setProperty('--sidebar-accent', `${hue} 30% 20%`);
  root.style.setProperty('--sidebar-border', `${hue} 25% 18%`);
  root.style.setProperty('--sidebar-ring', accentHSL || `${hue} 100% 50%`);

  // Gradient variables
  root.style.setProperty('--hero-gradient', `linear-gradient(135deg, hsl(${primaryHSL}), hsl(${hue} 100% 28%))`);
  root.style.setProperty('--shadow-card', `0 4px 24px -4px hsl(${primaryHSL} / 0.12)`);
  root.style.setProperty('--shadow-hero', `0 20px 60px -12px hsl(${primaryHSL} / 0.25)`);
}

export function ThemeApplier() {
  const { settings } = useInstituteSettings();

  useEffect(() => {
    if (!settings) return;

    const primaryHSL = hexToHSL(settings.color_primary || '');
    if (!primaryHSL) return;

    const secondaryHSL = hexToHSL(settings.color_secondary || '');
    const accentHSL = hexToHSL(settings.color_accent || '');

    generatePalette(primaryHSL, secondaryHSL, accentHSL);
  }, [settings]);

  return null;
}
