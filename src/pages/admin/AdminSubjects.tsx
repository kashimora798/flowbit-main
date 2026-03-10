import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { BookOpen, Plus, Pencil, Trash2 } from 'lucide-react';

export default function AdminSubjects() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [subjects, setSubjects] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [courseSubjects, setCourseSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: '', code: '', color: '#3B82F6' });
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [filterCourse, setFilterCourse] = useState('all');

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    const [subRes, courseRes, csRes] = await Promise.all([
      supabase.from('subjects').select('*').order('name'),
      supabase.from('courses').select('*').order('name'),
      supabase.from('course_subjects').select('*'),
    ]);
    setSubjects(subRes.data || []);
    setCourses(courseRes.data || []);
    setCourseSubjects(csRes.data || []);
    setLoading(false);
  };

  const getCoursesForSubject = (subjectId: string) => {
    const courseIds = courseSubjects.filter(cs => cs.subject_id === subjectId).map(cs => cs.course_id);
    return courses.filter(c => courseIds.includes(c.id));
  };

  const save = async () => {
    const payload = { name: form.name, code: form.code || null, color: form.color };
    let subjectId: string;

    if (editing) {
      const { error } = await supabase.from('subjects').update(payload).eq('id', editing.id);
      if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
      subjectId = editing.id;
    } else {
      const { data, error } = await supabase.from('subjects').insert(payload).select('id').single();
      if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
      subjectId = data.id;
    }

    // Sync course_subjects: delete old, insert new
    await supabase.from('course_subjects').delete().eq('subject_id', subjectId);
    if (selectedCourseIds.length > 0) {
      const rows = selectedCourseIds.map(cid => ({ course_id: cid, subject_id: subjectId }));
      await supabase.from('course_subjects').insert(rows);
    }

    toast({ title: t('common.success') });
    setDialog(false); setEditing(null); setForm({ name: '', code: '', color: '#3B82F6' }); setSelectedCourseIds([]);
    fetchData();
  };

  const del = async (id: string) => {
    await supabase.from('course_subjects').delete().eq('subject_id', id);
    await supabase.from('subjects').delete().eq('id', id);
    fetchData();
  };

  const toggleCourse = (courseId: string) => {
    setSelectedCourseIds(prev =>
      prev.includes(courseId) ? prev.filter(id => id !== courseId) : [...prev, courseId]
    );
  };

  const openEdit = (s: any) => {
    setEditing(s);
    setForm({ name: s.name, code: s.code || '', color: s.color || '#3B82F6' });
    const linked = courseSubjects.filter(cs => cs.subject_id === s.id).map(cs => cs.course_id);
    setSelectedCourseIds(linked);
    setDialog(true);
  };

  const filtered = filterCourse === 'all'
    ? subjects
    : subjects.filter(s => courseSubjects.some(cs => cs.subject_id === s.id && cs.course_id === filterCourse));

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold">{t('subjects.title')}</h1>
          </div>
          <Dialog open={dialog} onOpenChange={setDialog}>
            <DialogTrigger asChild>
              <Button onClick={() => { setEditing(null); setForm({ name: '', code: '', color: '#3B82F6' }); setSelectedCourseIds([]); }}>
                <Plus className="h-4 w-4 mr-1" />{t('subjects.add')}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editing ? t('subjects.edit') : t('subjects.add')}</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>{t('common.name')}</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
                <div><Label>{t('subjects.code')}</Label><Input value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} /></div>
                <div>
                  <Label>{t('students.course')} (select all that apply)</Label>
                  <div className="grid grid-cols-2 gap-2 mt-2 max-h-40 overflow-y-auto border rounded-md p-2">
                    {courses.map(c => (
                      <label key={c.id} className="flex items-center gap-2 text-sm cursor-pointer">
                        <Checkbox
                          checked={selectedCourseIds.includes(c.id)}
                          onCheckedChange={() => toggleCourse(c.id)}
                        />
                        {c.name}
                      </label>
                    ))}
                  </div>
                </div>
                <div><Label>{t('subjects.color')}</Label><Input type="color" value={form.color} onChange={e => setForm({ ...form, color: e.target.value })} className="h-10 w-20" /></div>
                <Button onClick={save}>{t('common.save')}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="flex gap-2">
          <Select value={filterCourse} onValueChange={setFilterCourse}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('common.all')}</SelectItem>
              {courses.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('subjects.color')}</TableHead>
                  <TableHead>{t('common.name')}</TableHead>
                  <TableHead>{t('subjects.code')}</TableHead>
                  <TableHead>{t('students.course')}</TableHead>
                  <TableHead>{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map(s => (
                  <TableRow key={s.id}>
                    <TableCell><div className="h-5 w-5 rounded-full" style={{ backgroundColor: s.color }} /></TableCell>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell>{s.code || '-'}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {getCoursesForSubject(s.id).map(c => (
                          <Badge key={c.id} variant="secondary" className="text-xs">{c.name}</Badge>
                        ))}
                        {getCoursesForSubject(s.id).length === 0 && <span className="text-muted-foreground text-sm">-</span>}
                      </div>
                    </TableCell>
                    <TableCell className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(s)}><Pencil className="h-3 w-3" /></Button>
                      <Button size="sm" variant="ghost" onClick={() => del(s.id)}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
