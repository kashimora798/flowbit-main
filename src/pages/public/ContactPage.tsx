import { useState } from "react";
import PublicLayout from "@/components/public/PublicLayout";
import { SEOHead } from "@/components/SEOHead";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Phone, Mail, MapPin, Clock, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useInstituteSettings } from "@/hooks/useInstituteSettings";

export default function ContactPage() {
  const [loading, setLoading] = useState(false);
  const { settings, loading: settingsLoading } = useInstituteSettings();

  if (settingsLoading) {
    return (
      <PublicLayout>
        <section className="hero-gradient-bg py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-3">
            <Skeleton className="h-10 w-48 bg-primary-foreground/20" />
            <Skeleton className="h-5 w-64 bg-primary-foreground/20" />
          </div>
        </section>
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-2">
            <Skeleton className="h-96 rounded-xl" />
            <div className="space-y-6">
              <Skeleton className="h-48 rounded-xl" />
              <Skeleton className="h-48 rounded-xl" />
            </div>
          </div>
        </section>
      </PublicLayout>
    );
  }

  const phone = settings?.phone || "+91 98765 43210";
  const email = settings?.email || "info@flowbit.in";
  const address = [settings?.address, settings?.address_line2, settings?.city, settings?.state, settings?.pincode]
    .filter(Boolean).join(", ") || "42, Knowledge Park, Sector 62, Noida, Uttar Pradesh - 201301";
  const workStart = settings?.working_hours_start?.slice(0, 5) || "08:00";
  const workEnd = settings?.working_hours_end?.slice(0, 5) || "18:00";
  const workDays = settings?.working_days?.join(", ") || "Mon - Sat";

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") || "").trim();
    const phoneVal = String(fd.get("phone") || "").trim();
    const emailVal = String(fd.get("email") || "").trim();
    const message = String(fd.get("message") || "").trim();

    if (!name || !phoneVal) { toast.error("Name and phone are required"); return; }

    setLoading(true);
    try {
      const { error } = await supabase.functions.invoke("register-lead", {
        body: { full_name: name, phone: phoneVal, email: emailVal, message },
      });
      if (error) throw error;
      toast.success("Message sent! We'll get back to you soon.");
      (e.target as HTMLFormElement).reset();
    } catch {
      toast.error("Failed to send message. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const contactItems = [
    { icon: MapPin, label: "Address", value: address },
    { icon: Phone, label: "Phone", value: phone },
    { icon: Mail, label: "Email", value: email },
    { icon: Clock, label: "Hours", value: `${workDays}: ${workStart} - ${workEnd}` },
  ];

  return (
    <PublicLayout>
      <SEOHead title="Contact Us" description="Get in touch with us for admissions and inquiries" />
      {/* Gradient Hero */}
      <section className="relative overflow-hidden hero-gradient-bg py-16 pattern-dots">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,hsl(195_100%_50%/0.15),transparent_60%)]" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 animate-fade-in-up">
          <h1 className="text-3xl font-extrabold sm:text-4xl text-primary-foreground">Contact Us</h1>
          <p className="mt-2 text-primary-foreground/80">Get in touch with us for any queries or information</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-2">
          {/* Form */}
          <Card className="border-0 shadow-xl rounded-2xl">
            <CardContent className="p-8">
              <h2 className="mb-6 text-xl font-bold">Send a Message</h2>
              <form onSubmit={handleSubmit} className="space-y-5">
                <div><Label htmlFor="name">Name *</Label><Input id="name" name="name" required maxLength={100} className="mt-1.5 rounded-xl" /></div>
                <div><Label htmlFor="phone">Phone *</Label><Input id="phone" name="phone" type="tel" required maxLength={20} className="mt-1.5 rounded-xl" /></div>
                <div><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" maxLength={255} className="mt-1.5 rounded-xl" /></div>
                <div><Label htmlFor="message">Message</Label><Textarea id="message" name="message" rows={4} maxLength={1000} className="mt-1.5 rounded-xl" /></div>
                <Button type="submit" disabled={loading} className="w-full rounded-full gap-2 h-11">
                  {loading ? "Sending..." : <><Send className="h-4 w-4" /> Send Message</>}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Contact Info */}
          <div className="space-y-6">
            <Card className="border-0 shadow-xl rounded-2xl">
              <CardContent className="p-8">
                <h2 className="mb-6 text-xl font-bold">Contact Information</h2>
                <ul className="space-y-5">
                  {contactItems.map((item) => (
                    <li key={item.label} className="flex items-start gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
                        <item.icon className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{item.label}</div>
                        <div className="text-sm text-foreground mt-0.5">{item.value}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-xl rounded-2xl overflow-hidden">
              <CardContent className="p-0">
                {settings?.google_maps_embed ? (
                  <iframe src={settings.google_maps_embed} className="h-56 w-full" loading="lazy" title="Map" />
                ) : (
                  <div className="flex items-center justify-center bg-muted p-12 text-center text-muted-foreground">
                    <div>
                      <MapPin className="mx-auto mb-2 h-8 w-8" />
                      <p className="text-sm">Map — {settings?.city || "Location"}</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
