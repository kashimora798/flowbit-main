import { Link } from "react-router-dom";
import { Phone, Mail, MapPin, Send } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useInstituteSettings } from "@/hooks/useInstituteSettings";
import defaultLogo from "@/assets/logo.png";

export default function PublicFooter() {
  const { settings, loading } = useInstituteSettings();

  const name = settings?.name || "FlowBit";
  const logoSrc = settings?.logo_url || defaultLogo;
  const tagline = settings?.tagline || "All-in-One Learning Platform for Competitive Exams.";
  const phone = settings?.phone || "+91 98765 43210";
  const email = settings?.email || "info@flowbit.in";
  const address = [settings?.address, settings?.address_line2, settings?.city, settings?.state, settings?.pincode].
  filter(Boolean).join(", ") || "42, Knowledge Park, Sector 62, Noida";

  return (
    <footer className="bg-foreground text-background">
      {/* Gradient accent line */}
      <div className="h-1 bg-gradient-to-r from-primary via-accent to-primary" />

      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div>
            <div className="mb-4 flex items-center gap-2.5">
              {loading ? (
                <>
                  <Skeleton className="h-12 w-12 rounded-xl bg-background/20" />
                  <Skeleton className="h-5 w-28 bg-background/20" />
                </>
              ) : (
                <>
                  <img src={logoSrc} alt={name} className="h-12 w-12 rounded-lg object-cover" />
                  <span className="text-lg font-extrabold">{name}</span>
                </>
              )}
            </div>
            <p className="text-sm leading-relaxed text-background/60 mb-6">{tagline}</p>

            {/* Newsletter (visual) */}
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-background/40 mb-2">Stay Updated</p>
              <div className="flex gap-1.5">
                <Input placeholder="Your email" className="h-9 rounded-full bg-background/10 border-background/20 text-background placeholder:text-background/40 text-xs" />
                <Button size="sm" className="rounded-full h-9 w-9 p-0 bg-primary hover:bg-primary/80">
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="mb-4 text-sm font-bold uppercase tracking-wider text-background/40">Quick Links</h4>
            <ul className="space-y-2.5 text-sm text-background/60">
              <li><Link to="/courses" className="hover:text-primary transition-colors">Courses</Link></li>
              <li><Link to="/about" className="hover:text-primary transition-colors">About Us</Link></li>
              <li><Link to="/contact" className="hover:text-primary transition-colors">Contact</Link></li>
              <li><Link to="/register" className="hover:text-primary transition-colors">Register</Link></li>
            </ul>
          </div>

          {/* Social Links */}
          <div>
            <h4 className="mb-4 text-sm font-bold uppercase tracking-wider text-background/40">Follow Us</h4>
            <div className="flex flex-wrap gap-2 mb-4">
              {settings?.facebook_url && (
                <a href={settings.facebook_url} target="_blank" rel="noreferrer" className="flex h-9 w-9 items-center justify-center rounded-full bg-background/10 hover:bg-primary transition-colors text-background/60 hover:text-background text-xs font-bold">f</a>
              )}
              {settings?.instagram_url && (
                <a href={settings.instagram_url} target="_blank" rel="noreferrer" className="flex h-9 w-9 items-center justify-center rounded-full bg-background/10 hover:bg-primary transition-colors text-background/60 hover:text-background text-xs font-bold">ig</a>
              )}
              {settings?.youtube_url && (
                <a href={settings.youtube_url} target="_blank" rel="noreferrer" className="flex h-9 w-9 items-center justify-center rounded-full bg-background/10 hover:bg-primary transition-colors text-background/60 hover:text-background text-xs font-bold">yt</a>
              )}
              {settings?.twitter_url && (
                <a href={settings.twitter_url} target="_blank" rel="noreferrer" className="flex h-9 w-9 items-center justify-center rounded-full bg-background/10 hover:bg-primary transition-colors text-background/60 hover:text-background text-xs font-bold">x</a>
              )}
              {settings?.linkedin_url && (
                <a href={settings.linkedin_url} target="_blank" rel="noreferrer" className="flex h-9 w-9 items-center justify-center rounded-full bg-background/10 hover:bg-primary transition-colors text-background/60 hover:text-background text-xs font-bold">in</a>
              )}
            </div>
            {!settings?.facebook_url && !settings?.instagram_url && !settings?.youtube_url && (
              <p className="text-xs text-background/30">No social links configured</p>
            )}
          </div>

          {/* Contact */}
          <div>
            <h4 className="mb-4 text-sm font-bold uppercase tracking-wider text-background/40">Contact Us</h4>
            <ul className="space-y-3 text-sm text-background/60">
              <li className="flex items-start gap-2.5">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/20">
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                </div>
                {address}
              </li>
              <li className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/20">
                  <Phone className="h-3.5 w-3.5 text-primary" />
                </div>
                {phone}
              </li>
              <li className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/20">
                  <Mail className="h-3.5 w-3.5 text-primary" />
                </div>
                {email}
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-background/10 pt-6 text-center text-xs text-background/40">
          © {new Date().getFullYear()} {name}. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
