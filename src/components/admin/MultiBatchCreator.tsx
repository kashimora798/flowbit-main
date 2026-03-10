import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Layers, X } from 'lucide-react';

interface Course {
  id: string;
  name: string;
}

interface MultiBatchCreatorProps {
  courses: Course[];
  onCreated: () => void;
}

const CLASS_OPTIONS = Array.from({ length: 12 }, (_, i) => ({
  label: `Class ${i + 1}`,
  value: i + 1,
}));

export default function MultiBatchCreator({ courses, onCreated }: MultiBatchCreatorProps) {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);
  const [selectedClasses, setSelectedClasses] = useState<number[]>([]);
  const [capacity, setCapacity] = useState('30');
  const [schedule, setSchedule] = useState('');
  const [creating, setCreating] = useState(false);
  const [namePattern, setNamePattern] = useState('{course} Class {class}');

  const toggleCourse = (id: string) => {
    setSelectedCourses(prev =>
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    );
  };

  const toggleClass = (cls: number) => {
    setSelectedClasses(prev =>
      prev.includes(cls) ? prev.filter(c => c !== cls) : [...prev, cls]
    );
  };

  const selectAllClasses = () => {
    if (selectedClasses.length === 12) {
      setSelectedClasses([]);
    } else {
      setSelectedClasses(CLASS_OPTIONS.map(c => c.value));
    }
  };

  const selectClassRange = (start: number, end: number) => {
    const range = Array.from({ length: end - start + 1 }, (_, i) => start + i);
    setSelectedClasses(range);
  };

  const getPreviewBatches = () => {
    const batches: { name: string; courseId: string }[] = [];
    for (const courseId of selectedCourses) {
      const course = courses.find(c => c.id === courseId);
      if (!course) continue;
      for (const cls of selectedClasses.sort((a, b) => a - b)) {
        const name = namePattern
          .replace('{course}', course.name)
          .replace('{class}', String(cls));
        batches.push({ name, courseId });
      }
    }
    return batches;
  };

  const preview = getPreviewBatches();

  const handleCreate = async () => {
    if (preview.length === 0) return;
    setCreating(true);
    try {
      const payload = preview.map(b => ({
        name: b.name,
        course_id: b.courseId,
        capacity: parseInt(capacity) || 30,
        schedule: schedule || null,
      }));
      const { error } = await supabase.from('batches').insert(payload);
      if (error) throw error;
      toast({ title: `${preview.length} batches created successfully!` });
      setOpen(false);
      resetForm();
      onCreated();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
    setCreating(false);
  };

  const resetForm = () => {
    setSelectedCourses([]);
    setSelectedClasses([]);
    setCapacity('30');
    setSchedule('');
    setNamePattern('{course} Class {class}');
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" onClick={resetForm}>
          <Layers className="h-4 w-4 mr-1" />
          Bulk Create Batches
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bulk Create Batches</DialogTitle>
        </DialogHeader>
        <div className="space-y-5">
          {/* Step 1: Select Courses */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold">1. Select Courses</Label>
            <div className="flex flex-wrap gap-2">
              {courses.map(c => (
                <Badge
                  key={c.id}
                  variant={selectedCourses.includes(c.id) ? 'default' : 'outline'}
                  className="cursor-pointer px-3 py-1.5 text-sm"
                  onClick={() => toggleCourse(c.id)}
                >
                  {selectedCourses.includes(c.id) && '✓ '}{c.name}
                </Badge>
              ))}
              {courses.length === 0 && (
                <p className="text-sm text-muted-foreground">No courses found. Create courses first.</p>
              )}
            </div>
          </div>

          {/* Step 2: Select Classes */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold">2. Select Classes</Label>
            <div className="flex gap-2 mb-2">
              <Button type="button" variant="outline" size="sm" onClick={selectAllClasses}>
                {selectedClasses.length === 12 ? 'Deselect All' : 'Select All (1–12)'}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => selectClassRange(1, 5)}>
                1–5
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => selectClassRange(6, 10)}>
                6–10
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => selectClassRange(11, 12)}>
                11–12
              </Button>
            </div>
            <div className="grid grid-cols-6 gap-2">
              {CLASS_OPTIONS.map(c => (
                <label
                  key={c.value}
                  className={`flex items-center gap-1.5 border rounded-md px-3 py-2 cursor-pointer text-sm transition-colors ${
                    selectedClasses.includes(c.value) ? 'bg-primary/10 border-primary' : 'hover:bg-muted'
                  }`}
                >
                  <Checkbox
                    checked={selectedClasses.includes(c.value)}
                    onCheckedChange={() => toggleClass(c.value)}
                  />
                  {c.label}
                </label>
              ))}
            </div>
          </div>

          {/* Step 3: Settings */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Naming Pattern</Label>
              <Input
                value={namePattern}
                onChange={e => setNamePattern(e.target.value)}
                placeholder="{course} Class {class}"
              />
              <p className="text-xs text-muted-foreground">Use {'{course}'} and {'{class}'} as placeholders</p>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold">{t('batches.capacity')}</Label>
              <Input type="number" value={capacity} onChange={e => setCapacity(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-semibold">{t('batches.schedule')}</Label>
            <Input value={schedule} onChange={e => setSchedule(e.target.value)} placeholder="Mon-Fri 9AM-3PM (optional)" />
          </div>

          {/* Preview */}
          {preview.length > 0 && (
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Preview ({preview.length} batches)</Label>
              <div className="border rounded-md p-3 max-h-48 overflow-y-auto">
                <div className="flex flex-wrap gap-1.5">
                  {preview.map((b, i) => (
                    <Badge key={i} variant="secondary" className="text-xs">
                      {b.name}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          )}

          <Button
            onClick={handleCreate}
            disabled={preview.length === 0 || creating}
            className="w-full"
          >
            {creating ? 'Creating...' : `Create ${preview.length} Batches`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
