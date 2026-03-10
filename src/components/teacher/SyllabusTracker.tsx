import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { BookOpenCheck, Plus, CheckCircle2, Clock, AlertCircle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { format, isPast, isToday, addDays } from 'date-fns';

interface SyllabusPlanRow {
  id: string;
  batch_id: string;
  chapter_id: string;
  target_date: string;
  is_completed: boolean;
  completed_at: string | null;
  notes: string | null;
  chapter_title: string;
  subject_name: string | null;
}

interface Props {
  batchIds: string[];
  userId: string;
}

export function SyllabusTracker({ batchIds, userId }: Props) {
  const [batches, setBatches] = useState<{ id: string; name: string }[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<string>('');
  const [plans, setPlans] = useState<SyllabusPlanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [chapters, setChapters] = useState<{ id: string; title: string; subject_name: string | null }[]>([]);
  const [newChapterId, setNewChapterId] = useState('');
  const [newTargetDate, setNewTargetDate] = useState('');

  useEffect(() => {
    if (batchIds.length === 0) { setLoading(false); return; }
    fetchBatches();
  }, [batchIds]);

  useEffect(() => {
    if (selectedBatch) fetchPlans();
  }, [selectedBatch]);

  async function fetchBatches() {
    const { data } = await supabase.from('batches').select('id, name').in('id', batchIds).eq('is_active', true);
    setBatches(data || []);
    if (data && data.length > 0) setSelectedBatch(data[0].id);
    setLoading(false);
  }

  async function fetchPlans() {
    const { data: planRows } = await (supabase as any)
      .from('syllabus_plan')
      .select('*, lms_chapters(title, subject_id, subjects(name))')
      .eq('batch_id', selectedBatch)
      .order('target_date');

    const mapped: SyllabusPlanRow[] = (planRows || []).map((p: any) => ({
      id: p.id,
      batch_id: p.batch_id,
      chapter_id: p.chapter_id,
      target_date: p.target_date,
      is_completed: p.is_completed,
      completed_at: p.completed_at,
      notes: p.notes,
      chapter_title: p.lms_chapters?.title || 'Unknown',
      subject_name: p.lms_chapters?.subjects?.name || null,
    }));
    setPlans(mapped);
  }

  async function openAddDialog() {
    const { data } = await supabase
      .from('lms_chapters')
      .select('id, title, subject_id, subjects(name)')
      .eq('batch_id', selectedBatch)
      .order('display_order');

    const existingChapterIds = plans.map(p => p.chapter_id);
    const available = (data || [])
      .filter((c: any) => !existingChapterIds.includes(c.id))
      .map((c: any) => ({ id: c.id, title: c.title, subject_name: (c.subjects as any)?.name || null }));

    setChapters(available);
    setNewChapterId('');
    setNewTargetDate(format(addDays(new Date(), 7), 'yyyy-MM-dd'));
    setAddOpen(true);
  }

  async function addPlan() {
    if (!newChapterId || !newTargetDate) { toast.error('Select chapter and target date'); return; }
    const { error } = await (supabase as any).from('syllabus_plan').insert({
      batch_id: selectedBatch,
      chapter_id: newChapterId,
      target_date: newTargetDate,
      created_by: userId,
    });
    if (error) { toast.error(error.message); return; }
    toast.success('Chapter added to syllabus plan');
    setAddOpen(false);
    fetchPlans();
  }

  async function toggleComplete(plan: SyllabusPlanRow) {
    const newCompleted = !plan.is_completed;
    const { error } = await (supabase as any).from('syllabus_plan').update({
      is_completed: newCompleted,
      completed_at: newCompleted ? new Date().toISOString() : null,
    }).eq('id', plan.id);
    if (error) { toast.error(error.message); return; }
    fetchPlans();
  }

  async function deletePlan(id: string) {
    await (supabase as any).from('syllabus_plan').delete().eq('id', id);
    fetchPlans();
  }

  if (loading) return <Skeleton className="h-48 rounded-xl" />;
  if (batchIds.length === 0) return null;

  const completed = plans.filter(p => p.is_completed).length;
  const total = plans.length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const overdue = plans.filter(p => !p.is_completed && isPast(new Date(p.target_date)) && !isToday(new Date(p.target_date))).length;

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <BookOpenCheck className="h-5 w-5" /> Syllabus Tracker
          </CardTitle>
          <div className="flex items-center gap-2">
            {batches.length > 1 && (
              <Select value={selectedBatch} onValueChange={setSelectedBatch}>
                <SelectTrigger className="w-40 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {batches.map(b => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Button size="sm" variant="outline" onClick={openAddDialog}>
              <Plus className="h-4 w-4 mr-1" /> Add Chapter
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {total === 0 ? (
            <p className="text-muted-foreground text-sm text-center py-4">
              No syllabus plan yet. Add chapters with target dates to track progress.
            </p>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <Progress value={pct} className="flex-1 h-3" />
                <span className="text-sm font-medium">{pct}%</span>
                {overdue > 0 && (
                  <Badge variant="destructive" className="text-xs">
                    <AlertCircle className="h-3 w-3 mr-1" /> {overdue} overdue
                  </Badge>
                )}
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {plans.map(p => {
                  const isOverdue = !p.is_completed && isPast(new Date(p.target_date)) && !isToday(new Date(p.target_date));
                  return (
                    <div key={p.id} className={`flex items-center gap-3 p-2 rounded-lg ${p.is_completed ? 'bg-muted/30' : isOverdue ? 'bg-destructive/5' : 'bg-muted/50'}`}>
                      <Checkbox
                        checked={p.is_completed}
                        onCheckedChange={() => toggleComplete(p)}
                      />
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-medium ${p.is_completed ? 'line-through text-muted-foreground' : ''}`}>
                          {p.chapter_title}
                        </p>
                        <div className="flex items-center gap-2">
                          {p.subject_name && <span className="text-xs text-muted-foreground">{p.subject_name}</span>}
                          <span className={`text-xs ${isOverdue ? 'text-destructive font-medium' : 'text-muted-foreground'}`}>
                            {isOverdue ? '⚠️ ' : ''}{format(new Date(p.target_date), 'dd MMM yyyy')}
                          </span>
                        </div>
                      </div>
                      {p.is_completed ? (
                        <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                      ) : (
                        <Clock className={`h-4 w-4 shrink-0 ${isOverdue ? 'text-destructive' : 'text-muted-foreground'}`} />
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                        onClick={() => deletePlan(p.id)}
                      >
                        ×
                      </Button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Chapter to Syllabus Plan</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Chapter</Label>
              <Select value={newChapterId} onValueChange={setNewChapterId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select chapter" />
                </SelectTrigger>
                <SelectContent>
                  {chapters.map(c => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.title} {c.subject_name ? `(${c.subject_name})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {chapters.length === 0 && (
                <p className="text-xs text-muted-foreground mt-1">All chapters already planned or no LMS chapters exist for this batch.</p>
              )}
            </div>
            <div>
              <Label>Target Completion Date</Label>
              <Input type="date" value={newTargetDate} onChange={e => setNewTargetDate(e.target.value)} />
            </div>
            <Button onClick={addPlan} disabled={!newChapterId || !newTargetDate} className="w-full">
              Add to Plan
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
