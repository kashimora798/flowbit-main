import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { SEOHead } from "@/components/SEOHead";
import { supabase } from "@/integrations/supabase/client";
import PublicLayout from "@/components/public/PublicLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Clock, BookOpen, ArrowRight, Flame } from "lucide-react";

type Course = {
  id: string;
  name: string;
  category: string | null;
  duration: string | null;
  description: string | null;
  image_url: string | null;
};

const categories = ["All", "Engineering", "Medical", "Foundation", "Board"];

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [filter, setFilter] = useState("All");

  useEffect(() => {
    supabase.from("courses").select("id, name, category, duration, description, image_url").eq("is_active", true)
      .then(({ data }) => { if (data) setCourses(data); });
  }, []);

  const filtered = filter === "All" ? courses : courses.filter((c) => c.category === filter);

  return (
    <PublicLayout>
      <SEOHead title="Courses" description="Explore our wide range of courses designed for your success" />
      {/* Hero with gradient overlay */}
      <section className="relative overflow-hidden hero-gradient-bg py-20 pattern-dots">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,hsl(195_100%_50%/0.2),transparent_60%)]" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <p className="mb-2 text-sm font-bold uppercase tracking-wider text-primary-foreground/60">Explore & Enrol</p>
          <h1 className="text-3xl font-extrabold sm:text-4xl lg:text-5xl text-primary-foreground">Our Courses</h1>
          <p className="mt-3 max-w-xl text-primary-foreground/80 text-lg">
            Choose the right course for your competitive exam preparation. Expert faculty, proven results.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="mb-8 flex flex-wrap gap-2">
          {categories.map((c) => (
            <Button
              key={c}
              variant={filter === c ? "default" : "outline"}
              size="sm"
              onClick={() => setFilter(c)}
              className={`rounded-full ${filter === c ? "" : "hover:border-primary hover:text-primary"}`}
            >
              {c}
            </Button>
          ))}
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c, i) => (
            <Card key={c.id} className="group flex flex-col overflow-hidden border-0 shadow-md transition-all hover:shadow-xl hover:-translate-y-1.5 relative">
              {i < 3 && (
                <div className="absolute top-3 right-3 z-10 rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">Popular</div>
              )}
              <CardContent className="flex flex-1 flex-col p-0">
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
                <div className="flex flex-1 flex-col p-6">
                  {!c.image_url && (
                    <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary w-fit">
                      <Flame className="h-3 w-3" /> {c.category || "General"}
                    </div>
                  )}
                  <h3 className="text-xl font-bold mb-2">{c.name}</h3>
                  <p className="mb-4 flex-1 text-sm text-muted-foreground leading-relaxed">{c.description}</p>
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

        {filtered.length === 0 && (
          <div className="py-16 text-center text-muted-foreground">
            <BookOpen className="mx-auto mb-3 h-12 w-12 text-muted-foreground/40" />
            <p className="text-lg font-medium">No courses found in this category</p>
          </div>
        )}
      </section>
    </PublicLayout>
  );
}
