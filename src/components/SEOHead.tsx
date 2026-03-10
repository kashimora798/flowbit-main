import { useEffect } from 'react';
import { useInstituteSettings } from '@/hooks/useInstituteSettings';

interface SEOHeadProps {
  title?: string;
  description?: string;
}

export function SEOHead({ title, description }: SEOHeadProps) {
  const { settings } = useInstituteSettings();
  const instituteName = settings?.name || 'Institute';

  useEffect(() => {
    const fullTitle = title ? `${title} | ${instituteName}` : instituteName;
    document.title = fullTitle;

    // Meta description
    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute('content', description || settings?.description || `${instituteName} - Excellence in Education`);

    // OG tags
    const setOG = (property: string, content: string) => {
      let tag = document.querySelector(`meta[property="${property}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute('property', property);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    };
    setOG('og:title', fullTitle);
    setOG('og:description', description || settings?.description || '');
    setOG('og:type', 'website');
    if (settings?.logo_url) setOG('og:image', settings.logo_url);

    // Favicon
    if (settings?.favicon_url || settings?.logo_url) {
      let link = document.querySelector('link[rel="icon"]') as HTMLLinkElement;
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = settings.favicon_url || settings.logo_url || '';
    }
  }, [title, description, settings, instituteName]);

  return null;
}
