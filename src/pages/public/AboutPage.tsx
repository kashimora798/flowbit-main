import PublicLayout from "@/components/public/PublicLayout";
import { SEOHead } from "@/components/SEOHead";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Target, Eye, Award, Building, BookOpen, Users } from "lucide-react";
import classroomImg from "@/assets/classroom.jpg";
import { useInstituteSettings } from "@/hooks/useInstituteSettings";

const infrastructure = [
  { icon: Building, title: "Smart Classrooms", desc: "AC equipped with projectors & smart boards" },
  { icon: BookOpen, title: "Science Labs", desc: "Fully equipped physics, chemistry & biology labs" },
  { icon: Users, title: "Seminar Hall", desc: "120-seater hall for workshops & seminars" },
  { icon: Award, title: "Digital Library", desc: "Extensive collection of reference books & e-resources" },
];

export default function AboutPage() {
  const { settings, loading } = useInstituteSettings();

  if (loading) {
    return (
      <PublicLayout>
        <section className="hero-gradient-bg py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-3">
            <Skeleton className="h-4 w-24 bg-primary-foreground/20" />
            <Skeleton className="h-10 w-64 bg-primary-foreground/20" />
            <Skeleton className="h-6 w-full max-w-2xl bg-primary-foreground/20" />
          </div>
        </section>
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <div className="grid gap-8 md:grid-cols-2">
            <Skeleton className="h-64 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        </section>
      </PublicLayout>
    );
  }

  const name = settings?.name || "FlowBit";
  const established = settings?.established_year || 2020;

  const milestones = [
    { year: `${established}`, event: `${name} founded with a vision to transform competitive exam coaching` },
    { year: `${established + 1}`, event: "First batch of IIT selections — students cracked JEE Advanced" },
    { year: `${established + 2}`, event: "Expanded to 500+ students, launched NEET coaching wing" },
    { year: `${established + 3}`, event: "Launched Foundation programs for Class 9-10" },
    { year: `${established + 4}`, event: "Crossed 2000+ students, 50+ IIT/AIIMS selections" },
    { year: `${established + 5}`, event: "State-of-the-art campus with modern labs & seminar halls" },
  ];

  return (
    <PublicLayout>
      <SEOHead title="About Us" description="Learn about our mission, vision, and commitment to education" />
      {/* Hero */}
      <section className="relative overflow-hidden hero-gradient-bg py-20 pattern-dots">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_80%,hsl(195_100%_50%/0.2),transparent_50%)]" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 animate-fade-in-up">
          <p className="mb-2 text-sm font-bold uppercase tracking-wider text-primary-foreground/60">Since {established}</p>
          <h1 className="text-3xl font-extrabold sm:text-4xl lg:text-5xl text-primary-foreground">About {name}</h1>
          <p className="mt-4 max-w-2xl text-lg text-primary-foreground/80">
            {settings?.description || `${name} has been a beacon of academic excellence in competitive exam preparation, empowering students to achieve their dreams through quality education.`}
          </p>
        </div>
      </section>

      {/* Vision & Mission */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="grid gap-8 md:grid-cols-2">
          <Card className="border-0 shadow-lg overflow-hidden border-l-4 border-l-primary">
            <CardContent className="p-0">
              <div className="bg-gradient-to-br from-primary/5 to-muted/50 p-8">
                <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
                  <Eye className="h-7 w-7 text-primary" />
                </div>
                <h2 className="mb-3 text-2xl font-extrabold">Our Vision</h2>
                <p className="leading-relaxed text-muted-foreground">
                  {(settings as any)?.about_vision || "To be the most trusted and result-oriented coaching institute, empowering students to achieve their academic dreams through innovative teaching methods and personalized mentorship."}
                </p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-0 shadow-lg overflow-hidden border-l-4 border-l-accent">
            <CardContent className="p-0">
              <div className="bg-gradient-to-br from-accent/5 to-muted/50 p-8">
                <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10">
                  <Target className="h-7 w-7 text-accent" />
                </div>
                <h2 className="mb-3 text-2xl font-extrabold">Our Mission</h2>
                <p className="leading-relaxed text-muted-foreground">
                  {(settings as any)?.about_mission || "To provide affordable, high-quality education that nurtures critical thinking and problem-solving skills. We believe every student has the potential to excel with the right guidance and support."}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Classroom + Story */}
      <section className="relative overflow-hidden">
        <div className="grid lg:grid-cols-2">
          <div className="relative h-64 lg:h-auto overflow-hidden">
            <img src={classroomImg} alt="Our modern classroom" className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-r from-transparent to-foreground/10" />
          </div>
          <div className="bg-muted p-8 lg:p-14 flex flex-col justify-center">
            <p className="mb-2 text-sm font-bold uppercase tracking-wider text-primary">Our Story</p>
            <h2 className="mb-6 text-3xl font-extrabold">From Vision to 2500+ Students</h2>
            <div className="space-y-4 text-muted-foreground leading-relaxed">
              {(settings as any)?.about_story ? (
                <p>{(settings as any).about_story}</p>
              ) : (
                <>
                  <p>
                    {name} was founded by passionate educators who believed every student deserves access
                    to world-class coaching for competitive exams like JEE and NEET.
                  </p>
                  <p>
                    Starting with a small group of students, we have grown to serve 2,500+ students across
                    multiple courses. Our alumni include IIT toppers, AIIMS scholars, and NEET qualifiers.
                  </p>
                </>
              )}
            </div>
            <div className="mt-6 grid grid-cols-3 gap-4">
              <div className="text-center rounded-xl bg-background p-4 shadow-sm"><div className="text-2xl font-extrabold text-primary">50+</div><div className="text-xs text-muted-foreground">IIT Selections</div></div>
              <div className="text-center rounded-xl bg-background p-4 shadow-sm"><div className="text-2xl font-extrabold text-primary">100+</div><div className="text-xs text-muted-foreground">NEET Qualifiers</div></div>
              <div className="text-center rounded-xl bg-background p-4 shadow-sm"><div className="text-2xl font-extrabold text-primary">95%</div><div className="text-xs text-muted-foreground">Success Rate</div></div>
            </div>
          </div>
        </div>
      </section>

      {/* Infrastructure */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-10 text-center">
            <p className="mb-1 text-sm font-bold uppercase tracking-wider text-primary">World-Class Facilities</p>
            <h2 className="text-3xl font-extrabold">Our Infrastructure</h2>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {infrastructure.map((item, i) => (
              <Card key={item.title} className="border-0 shadow-md text-center transition-all hover:shadow-xl hover:-translate-y-2 group">
                <CardContent className="p-6">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 group-hover:bg-primary transition-colors">
                    <item.icon className="h-7 w-7 text-primary group-hover:text-primary-foreground transition-colors" />
                  </div>
                  <h3 className="mb-1 font-bold">{item.title}</h3>
                  <p className="text-sm text-muted-foreground">{item.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Timeline */}
      <section className="bg-muted/50 py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="mb-10 text-center">
            <p className="mb-1 text-sm font-bold uppercase tracking-wider text-primary">Our Journey</p>
            <h2 className="text-3xl font-extrabold">Milestones</h2>
          </div>
          <div className="space-y-0">
            {milestones.map((m, i) => (
              <div key={m.year} className="flex gap-4 animate-fade-in-up" style={{ animationDelay: `${i * 0.1}s` }}>
                <div className="flex flex-col items-center">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground shadow-md">
                    {m.year.slice(-2)}
                  </div>
                  {i < milestones.length - 1 && <div className="w-0.5 flex-1 bg-primary/20" />}
                </div>
                <div className="pb-8">
                  <div className="text-sm font-bold text-primary">{m.year}</div>
                  <p className="text-muted-foreground">{m.event}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
