import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import PublicLayout from "@/components/public/PublicLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";

type Course = { id: string; name: string };

export default function RegisterPage() {
  const [params] = useSearchParams();
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState(params.get("course") || "");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    supabase.from("courses").select("id, name").eq("is_active", true)
      .then(({ data }) => { if (data) setCourses(data); });
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const full_name = String(fd.get("full_name") || "").trim();
    const phone = String(fd.get("phone") || "").trim();

    if (!full_name || !phone) { toast.error("Name and phone are required"); return; }

    setLoading(true);
    try {
      const body: Record<string, string> = {
        full_name,
        phone,
        email: String(fd.get("email") || "").trim(),
        father_name: String(fd.get("father_name") || "").trim(),
        mother_name: String(fd.get("mother_name") || "").trim(),
        whatsapp: String(fd.get("whatsapp") || "").trim(),
        current_school: String(fd.get("current_school") || "").trim(),
        current_class: String(fd.get("current_class") || "").trim(),
        board: String(fd.get("board") || "").trim(),
        target_exam: String(fd.get("target_exam") || "").trim(),
      };
      if (courseId) body.course_interested = courseId;

      // Remove empty strings
      Object.keys(body).forEach((k) => { if (!body[k]) delete body[k]; });

      const { error } = await supabase.functions.invoke("register-lead", { body });
      if (error) throw error;
      setSubmitted(true);
    } catch {
      toast.error("Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <PublicLayout>
        <section className="flex min-h-[60vh] items-center justify-center px-4">
          <Card className="max-w-md text-center">
            <CardContent className="p-8">
              <CheckCircle2 className="mx-auto mb-4 h-16 w-16 text-primary" />
              <h2 className="mb-2 text-2xl font-bold">Registration Successful!</h2>
              <p className="mb-6 text-muted-foreground">
                Thank you for your interest in Pinnacle Academy. Our team will contact you within 24 hours.
              </p>
              <div className="flex flex-col gap-2">
                <Link to="/"><Button>Back to Home</Button></Link>
                <Button variant="outline" onClick={() => setSubmitted(false)}>Submit Another</Button>
              </div>
            </CardContent>
          </Card>
        </section>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <section className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Register / Enquiry Form</CardTitle>
            <p className="text-sm text-muted-foreground">Fill in the details and our team will reach out to you</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="full_name">Student Name *</Label>
                  <Input id="full_name" name="full_name" required maxLength={100} />
                </div>
                <div>
                  <Label htmlFor="phone">Phone *</Label>
                  <Input id="phone" name="phone" type="tel" required maxLength={20} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="father_name">Father's Name</Label>
                  <Input id="father_name" name="father_name" maxLength={100} />
                </div>
                <div>
                  <Label htmlFor="mother_name">Mother's Name</Label>
                  <Input id="mother_name" name="mother_name" maxLength={100} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" name="email" type="email" maxLength={255} />
                </div>
                <div>
                  <Label htmlFor="whatsapp">WhatsApp Number</Label>
                  <Input id="whatsapp" name="whatsapp" type="tel" maxLength={20} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="current_school">Current School</Label>
                  <Input id="current_school" name="current_school" maxLength={100} />
                </div>
                <div>
                  <Label htmlFor="current_class">Current Class</Label>
                  <Select name="current_class">
                    <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                    <SelectContent>
                      {["8th", "9th", "10th", "11th", "12th", "Dropper"].map((c) => (
                        <SelectItem key={c} value={c}>{c}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="board">Board</Label>
                  <Select name="board">
                    <SelectTrigger><SelectValue placeholder="Select board" /></SelectTrigger>
                    <SelectContent>
                      {["CBSE", "ICSE", "State Board", "Other"].map((b) => (
                        <SelectItem key={b} value={b}>{b}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="target_exam">Target Exam</Label>
                  <Select name="target_exam">
                    <SelectTrigger><SelectValue placeholder="Select exam" /></SelectTrigger>
                    <SelectContent>
                      {["JEE Main", "JEE Advanced", "NEET", "Board Exams", "Olympiad"].map((e) => (
                        <SelectItem key={e} value={e}>{e}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label>Course Interested</Label>
                <Select value={courseId} onValueChange={setCourseId}>
                  <SelectTrigger><SelectValue placeholder="Select course" /></SelectTrigger>
                  <SelectContent>
                    {courses.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button type="submit" disabled={loading} className="w-full" size="lg">
                {loading ? "Submitting..." : "Submit Registration"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </section>
    </PublicLayout>
  );
}
