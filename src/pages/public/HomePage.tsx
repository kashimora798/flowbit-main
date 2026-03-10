import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import PublicLayout from "@/components/public/PublicLayout";
import { SEOHead } from "@/components/SEOHead";
import {
  GraduationCap, Users, BookOpen, Award, Clock,
  Star, ChevronRight, ArrowRight, TrendingUp, Flame,
  Monitor, BarChart3, Shield, Trophy, Wifi,
  CheckCircle2, Headphones, FileText, Zap, Play
} from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useInstituteSettings } from "@/hooks/useInstituteSettings";
import defaultLogo from "@/assets/logo.png";
import heroBanner from "@/assets/hero-banner.jpg";

/* ── Animated Counter ── */
function AnimatedCounter({ end, label, suffix = "+" }: { end: number; label: string; suffix?: string }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let start = 0;
    const step = Math.max(1, Math.floor(end / 40));
    const timer = setInterval(() => {
      start += step;
      if (start >= end) { setCount(end); clearInterval(timer); }
      else setCount(start);
    }, 30);
    return () => clearInterval(timer);
  }, [end]);

  return (
    <div className="text-center">
      <div className="text-3xl font-extrabold text-primary-foreground sm:text-4xl lg:text-5xl">{count.toLocaleString()}{suffix}</div>
      <div className="mt-1 text-sm font-medium text-primary-foreground/70">{label}</div>
    </div>
  );
}

/* ── Types ── */
type Course = { id: string; name: string; category: string | null; duration: string | null; description: string | null; image_url: string | null };
type HeroSlide = { id: string; title: string; subtitle: string | null; button_text: string | null; button_link: string | null; image_url: string | null; display_order: number };
type Testimonial = { id: string; name: string; exam: string | null; result: string | null; quote: string };

/* ── Static Data ── */
const featureBadges = [
  { icon: Play, title: "Live Classes", desc: "Interactive sessions with top faculty" },
  { icon: FileText, title: "10,000+ Tests", desc: "Practice with exam-level papers" },
  { icon: Headphones, title: "24×7 Doubt Support", desc: "Get answers anytime, anywhere" },
  { icon: GraduationCap, title: "Expert Faculty", desc: "IIT/AIIMS alumni educators" },
];

const trustFeatures = [
  { icon: Monitor, title: "Smart Classrooms", desc: "Digital boards & modern teaching aids" },
  { icon: BarChart3, title: "Real-time Analytics", desc: "Live performance tracking for students & parents" },
  { icon: Shield, title: "Secure Records", desc: "Encrypted storage of all academic data" },
  { icon: Trophy, title: "Mock Tests & Rankings", desc: "Competitive practice with national rankings" },
  { icon: Wifi, title: "WhatsApp Reports", desc: "Automated daily/weekly reports to parents" },
  { icon: Award, title: "Scholarship Programs", desc: "Merit-based scholarships for toppers" },
];

const howItWorks = [
  { step: "01", title: "Register Online", desc: "Fill a simple form and get enrolled", icon: FileText },
  { step: "02", title: "Attend Classes", desc: "Join interactive sessions with experts", icon: Monitor },
  { step: "03", title: "Track Progress", desc: "Monitor with real-time analytics", icon: BarChart3 },
  { step: "04", title: "Achieve Goals", desc: "Crack competitive exams with confidence", icon: Trophy },
];

const fallbackTestimonials: Testimonial[] = [
  { id: '1', name: "Aarav Sharma", exam: "JEE Advanced", result: "AIR 342", quote: "The structured approach and amazing faculty helped me crack JEE Advanced!" },
  { id: '2', name: "Priya Patel", exam: "NEET UG", result: "680/720", quote: "The personal mentorship and doubt sessions were key to my NEET success." },
  { id: '3', name: "Rohan Gupta", exam: "JEE Main", result: "99.2 %ile", quote: "Best coaching platform! The test series prepared me perfectly for the exam." },
];

/* ═══════════════ COMPONENT ═══════════════ */
export default function HomePage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [dataLoading, setDataLoading] = useState(true);
  const { settings, loading: settingsLoading } = useInstituteSettings();

  const instituteName = settings?.name || "FlowBit";
  const logoSrc = settings?.logo_url || defaultLogo;
  const tagline = settings?.tagline || "Learn. Grow. Succeed.";
  const description = settings?.description;

  const statsData = (() => {
    const raw = settings?.about_stats;
    if (Array.isArray(raw) && raw.length >= 4) return raw as { value: number; label: string; suffix?: string }[];
    return [
      { value: 2500, label: "Students Enrolled", suffix: "+" },
      { value: 15, label: "Courses Offered", suffix: "+" },
      { value: 50, label: "Expert Faculty", suffix: "+" },
      { value: 95, label: "Success Rate", suffix: "%" },
    ];
  })();

  useEffect(() => {
    const fetchAll = async () => {
      setDataLoading(true);
      const [coursesRes, slidesRes, testimonialsRes] = await Promise.all([
        supabase.from("courses").select("id, name, category, duration, description, image_url").eq("is_active", true).limit(6),
        supabase.from("hero_slides" as any).select("*").eq("is_active", true).order("display_order", { ascending: true }),
        supabase.from("testimonials" as any).select("*").eq("is_active", true).order("display_order", { ascending: true }),
      ]);
      if (coursesRes.data) setCourses(coursesRes.data);
      if (slidesRes.data) setHeroSlides(slidesRes.data as any[]);
      const tData = testimonialsRes.data as any[] | null;
      setTestimonials(tData && tData.length > 0 ? tData : fallbackTestimonials);
      setDataLoading(false);
    };
    fetchAll();
  }, []);

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = setInterval(() => setCurrentSlide(prev => (prev + 1) % heroSlides.length), 5000);
    return () => clearInterval(timer);
  }, [heroSlides.length]);

  const isLoading = settingsLoading || dataLoading;
  const hasSlides = heroSlides.length > 0;

  if (isLoading) {
    return (
      <PublicLayout>
        <section className="hero-gradient-bg min-h-[560px] flex items-center justify-center">
          <div className="mx-auto max-w-4xl px-4 text-center space-y-4 w-full">
            <Skeleton className="h-12 w-3/4 mx-auto bg-primary-foreground/20" />
            <Skeleton className="h-6 w-1/2 mx-auto bg-primary-foreground/20" />
            <Skeleton className="h-12 w-40 mx-auto rounded-full bg-primary-foreground/20" />
          </div>
        </section>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <SEOHead title="Home" description="Your trusted coaching partner for academic excellence" />
      {/* ═══════ SECTION 1 — HERO ═══════ */}
      {hasSlides ? (
        <section className="relative overflow-hidden min-h-[560px] lg:min-h-[620px]">
          {heroSlides.map((slide, index) => (
            <div key={slide.id} className={`absolute inset-0 transition-opacity duration-700 ${index === currentSlide ? 'opacity-100 z-10' : 'opacity-0 z-0'}`}>
              {slide.image_url && <img src={slide.image_url} alt={slide.title} className="absolute inset-0 w-full h-full object-cover" loading="eager" />}
              <div className="absolute inset-0 bg-gradient-to-r from-foreground/80 via-foreground/50 to-transparent" />
              <div className="relative z-10 flex items-center min-h-[560px] lg:min-h-[620px]">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 w-full">
                  <div className="max-w-xl animate-fade-in-up">
                    <h1 className="text-4xl font-extrabold leading-tight text-background sm:text-5xl lg:text-6xl drop-shadow-lg">{slide.title}</h1>
                    {slide.subtitle && <p className="mt-4 text-lg text-background/80 sm:text-xl">{slide.subtitle}</p>}
                    {slide.button_text && (
                      <Link to={slide.button_link || '/register'}>
                        <Button size="lg" className="mt-8 rounded-full px-8 py-4 text-base font-semibold shadow-2xl hover:scale-105 transition-transform">
                          {slide.button_text} <ChevronRight className="h-5 w-5 ml-1" />
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
          {heroSlides.length > 1 && (
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex gap-2">
              {heroSlides.map((_, i) => (
                <button key={i} onClick={() => setCurrentSlide(i)} className={`h-2.5 rounded-full transition-all ${i === currentSlide ? 'w-8 bg-primary' : 'w-2.5 bg-background/50'}`} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="relative overflow-hidden hero-gradient-bg pattern-dots min-h-[560px] lg:min-h-[620px]">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,hsl(195_100%_50%/0.15),transparent_60%)]" />
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
            <div className="grid items-center gap-12 py-20 lg:grid-cols-2 lg:py-28">
              <div className="animate-fade-in-up">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-primary-foreground/10 px-4 py-1.5 text-sm font-bold text-primary-foreground/80 backdrop-blur-sm">
                  <Zap className="h-4 w-4 text-accent" /> #1 Coaching Platform
                </div>
                <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-primary-foreground sm:text-5xl lg:text-[3.5rem]">
                  Your Gateway to{" "}
                  <span className="relative">
                    <span className="relative z-10">Academic Excellence</span>
                    <span className="absolute bottom-1 left-0 z-0 h-3 w-full bg-accent/30 rounded" />
                  </span>
                </h1>
                <p className="mt-5 text-lg leading-relaxed text-primary-foreground/75 max-w-lg">
                  {description || "We prepare students for JEE, NEET, and competitive exams with expert faculty, cutting-edge technology, and a proven track record."}
                </p>
                <div className="mt-8 flex flex-wrap gap-4">
                  <Link to="/register">
                    <Button size="lg" className="h-13 gap-2 rounded-full bg-background text-foreground px-8 text-base font-bold hover:bg-background/90 shadow-xl hover:scale-105 transition-transform">
                      Register Now <ChevronRight className="h-5 w-5" />
                    </Button>
                  </Link>
                  <Link to="/courses">
                    <Button size="lg" variant="outline" className="h-13 gap-2 rounded-full border-2 border-primary-foreground/30 px-8 text-base text-primary-foreground hover:bg-primary-foreground/10">
                      <BookOpen className="h-5 w-5" /> Explore Courses
                    </Button>
                  </Link>
                </div>
              </div>
              <div className="relative hidden lg:flex items-center justify-center animate-slide-in-right-custom">
                <div className="relative">
                  <div className="absolute -inset-4 rounded-3xl bg-primary-foreground/5 blur-xl" />
                  <div className="relative rounded-3xl bg-primary-foreground/10 backdrop-blur-sm border border-primary-foreground/10 p-10 text-center">
                    <img src={logoSrc} alt={instituteName} className="mx-auto h-28 w-28 mb-5 drop-shadow-2xl animate-float" />
                    <h2 className="text-3xl font-extrabold text-primary-foreground">{instituteName}</h2>
                    <p className="mt-2 text-primary-foreground/70 text-lg">{tagline}</p>
                    <div className="mt-6 grid grid-cols-2 gap-3">
                      {statsData.slice(0, 4).map((s, i) => (
                        <div key={i} className="rounded-xl bg-primary-foreground/10 p-3">
                          <div className="text-xl font-extrabold text-primary-foreground">{s.value}{s.suffix}</div>
                          <div className="text-xs text-primary-foreground/60">{s.label}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ═══════ SECTION 2 — STATS STRIP ═══════ */}
      <section className="hero-gradient-bg relative overflow-hidden">
        <div className="absolute inset-0 pattern-dots opacity-30" />
        <div className="relative mx-auto max-w-5xl px-4 py-12">
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {statsData.map((stat, i) => (
              <AnimatedCounter key={i} end={stat.value} label={stat.label} suffix={stat.suffix || "+"} />
            ))}
          </div>
        </div>
      </section>

      {/* ═══════ SECTION 3 — FEATURE BADGES (PW-Style) ═══════ */}
      <section className="py-16 bg-background">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {featureBadges.map((f, i) => (
              <div key={f.title} className={`group flex items-start gap-4 rounded-2xl border bg-card p-5 shadow-sm transition-all hover:shadow-lg hover:-translate-y-1 hover:border-primary/30 animate-fade-in-up animation-delay-${(i + 1) * 100}`}>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 group-hover:bg-primary transition-colors">
                  <f.icon className="h-6 w-6 text-primary group-hover:text-primary-foreground transition-colors" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">{f.title}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════ SECTION 4 — COURSES ═══════ */}
      <section className="bg-muted/50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-12 text-center">
            <p className="mb-2 text-sm font-bold uppercase tracking-wider text-primary">What We Offer</p>
            <h2 className="text-3xl font-extrabold sm:text-4xl text-foreground">Explore Our Courses</h2>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((c, i) => (
              <Card key={c.id} className="group overflow-hidden border-0 shadow-md transition-all hover:shadow-xl hover:-translate-y-1.5 relative">
                {i < 3 && (
                  <div className="absolute top-3 right-3 z-10 rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">Popular</div>
                )}
                <CardContent className="p-0">
                  {c.image_url ? (
                    <div className="relative h-44 overflow-hidden">
                      <img src={c.image_url} alt={c.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
                      <div className="absolute inset-0 bg-gradient-to-t from-foreground/60 to-transparent" />
                      <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">
                        <Flame className="h-3 w-3" /> {c.category || "General"}
                      </div>
                    </div>
                  ) : (
                    <div className="h-3 bg-gradient-to-r from-primary to-accent" />
                  )}
                  <div className="p-6">
                    {!c.image_url && (
                      <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                        <Flame className="h-3 w-3" /> {c.category || "General"}
                      </div>
                    )}
                    <h3 className="text-lg font-bold text-foreground mb-2">{c.name}</h3>
                    <p className="mb-4 line-clamp-2 text-sm text-muted-foreground leading-relaxed">{c.description}</p>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                        <Clock className="h-4 w-4 text-primary" /> {c.duration}
                      </span>
                      <Link to={`/register?course=${c.id}`}>
                        <Button size="sm" className="gap-1 rounded-full">
                          Register <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          {courses.length > 0 && (
            <div className="mt-10 text-center">
              <Link to="/courses">
                <Button variant="outline" className="gap-2 rounded-full border-primary text-primary hover:bg-primary/5">
                  View All Courses <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* ═══════ SECTION 5 — WHY CHOOSE US ═══════ */}
      <section className="py-20 bg-background">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <p className="mb-2 text-sm font-bold uppercase tracking-wider text-primary">Why Choose Us</p>
              <h2 className="text-3xl font-extrabold sm:text-4xl text-foreground">
                A Complete Digital <span className="gradient-text">Learning Ecosystem</span>
              </h2>
              <p className="mt-4 text-muted-foreground leading-relaxed max-w-md">
                We've built a technology-powered platform that keeps parents informed and students ahead of the competition.
              </p>
              <div className="mt-8 space-y-4">
                {trustFeatures.map((f) => (
                  <div key={f.title} className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                      <f.icon className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-foreground">{f.title}</h3>
                      <p className="text-xs text-muted-foreground">{f.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
              <Link to="/about">
                <Button variant="outline" className="mt-8 gap-2 rounded-full border-primary text-primary hover:bg-primary/5">
                  Learn More <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                { val: "40+", label: "Offline Centres", icon: "🏫" },
                { val: "50+", label: "IIT Selections", icon: "🎯" },
                { val: "100+", label: "NEET Qualifiers", icon: "🏥" },
                { val: "5+", label: "Years of Trust", icon: "⭐" },
              ].map((item, i) => (
                <div key={item.label} className={`rounded-2xl bg-gradient-to-br from-primary/5 to-muted p-6 text-center shadow-sm border hover:shadow-md transition-shadow animate-fade-in-up animation-delay-${(i + 1) * 100}`}>
                  <div className="text-3xl mb-2">{item.icon}</div>
                  <div className="text-2xl font-extrabold text-primary">{item.val}</div>
                  <div className="text-xs text-muted-foreground mt-1">{item.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══════ SECTION 6 — HOW IT WORKS ═══════ */}
      <section className="py-20 bg-muted/30">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="mb-14 text-center">
            <p className="mb-2 text-sm font-bold uppercase tracking-wider text-primary">Simple Process</p>
            <h2 className="text-3xl font-extrabold sm:text-4xl text-foreground">How It Works</h2>
          </div>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {howItWorks.map((item, i) => (
              <div key={item.step} className="relative text-center animate-fade-in-up" style={{ animationDelay: `${i * 0.1}s` }}>
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
                  <item.icon className="h-7 w-7" />
                </div>
                <div className="text-xs font-bold text-primary mb-1">STEP {item.step}</div>
                <h3 className="text-lg font-bold text-foreground mb-1">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.desc}</p>
                {i < howItWorks.length - 1 && (
                  <div className="hidden lg:block absolute top-8 -right-4 w-8">
                    <ArrowRight className="h-5 w-5 text-primary/40" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════ SECTION 7 — TESTIMONIALS / ACHIEVERS ═══════ */}
      <section className="hero-gradient-bg py-20 relative overflow-hidden">
        <div className="absolute inset-0 pattern-dots opacity-20" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-12 text-center">
            <p className="mb-2 text-sm font-bold uppercase tracking-wider text-primary-foreground/60">Success Stories</p>
            <h2 className="text-3xl font-extrabold sm:text-4xl text-primary-foreground">Our Achievers</h2>
          </div>
          <div className="grid gap-6 sm:grid-cols-3">
            {testimonials.map((t) => (
              <Card key={t.id} className="border-0 bg-primary-foreground/10 backdrop-blur-sm hover:bg-primary-foreground/15 transition-colors">
                <CardContent className="p-6">
                  <div className="mb-3 flex gap-1">
                    {[...Array(5)].map((_, i) => <Star key={i} className="h-4 w-4 fill-accent text-accent" />)}
                  </div>
                  <p className="mb-5 text-sm italic leading-relaxed text-primary-foreground/85">"{t.quote}"</p>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-primary-foreground">{t.name}</div>
                      <div className="text-xs text-primary-foreground/60">{t.exam}</div>
                    </div>
                    {t.result && (
                      <div className="rounded-full bg-accent px-4 py-1.5 text-sm font-extrabold text-accent-foreground">{t.result}</div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════ PARENT PORTAL CTA ═══════ */}
      <section className="bg-background py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="rounded-3xl bg-gradient-to-br from-muted to-background border shadow-xl p-8 sm:p-12">
            <div className="flex flex-col sm:flex-row items-center gap-8">
              <div className="flex-shrink-0 flex h-20 w-20 items-center justify-center rounded-2xl bg-primary/10">
                <Users className="h-10 w-10 text-primary" />
              </div>
              <div className="flex-1 text-center sm:text-left">
                <h3 className="text-2xl font-extrabold text-foreground">Parent Portal</h3>
                <p className="mt-2 text-muted-foreground leading-relaxed">
                  Track your child's attendance, performance, fee status, and announcements — all in one place.
                </p>
              </div>
              <Link to="/portal/parent">
                <Button size="lg" className="h-12 gap-2 rounded-full px-8 text-base shadow-lg whitespace-nowrap">
                  <Users className="h-5 w-5" /> Parent Login
                </Button>
              </Link>
            </div>
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { icon: CheckCircle2, text: "Live Attendance" },
                { icon: CheckCircle2, text: "Test Results" },
                { icon: CheckCircle2, text: "Fee Status" },
                { icon: CheckCircle2, text: "WhatsApp Reports" },
              ].map(item => (
                <div key={item.text} className="flex items-center gap-2 text-sm text-muted-foreground">
                  <item.icon className="h-4 w-4 text-primary flex-shrink-0" />
                  <span>{item.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══════ FINAL CTA ═══════ */}
      <section className="relative overflow-hidden py-20 bg-muted/50">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,hsl(var(--primary)/0.05),transparent_70%)]" />
        <div className="relative mx-auto max-w-3xl px-4 text-center">
          <TrendingUp className="mx-auto mb-4 h-10 w-10 text-primary" />
          <h2 className="text-3xl font-extrabold sm:text-4xl text-foreground">Ready to Begin Your Journey?</h2>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground text-lg">
            Join thousands of successful students. Register now and take the first step toward your dream career.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link to="/register">
              <Button size="lg" className="h-12 gap-2 rounded-full px-8 text-base shadow-lg hover:scale-105 transition-transform">
                Register Now — It's Free <ArrowRight className="h-5 w-5" />
              </Button>
            </Link>
            <Link to="/contact">
              <Button size="lg" variant="outline" className="h-12 gap-2 rounded-full border-2 border-primary px-8 text-base text-primary hover:bg-primary/5">
                Talk to Counsellor
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
