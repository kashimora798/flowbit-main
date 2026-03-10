import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SubjectSelect } from '@/components/SubjectSelect';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { Plus, Trash2, Wand2, AlertTriangle } from 'lucide-react';
import { toast as sonnerToast } from 'sonner';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

export default function AdminTimetable() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [slots, setSlots] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [selectedBatch, setSelectedBatch] = useState('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<any | null>(null);
  const [form, setForm] = useState({ batch_id: '', teacher_id: '', room_id: '', subject: '', day_of_week: '0', start_time: '06:00', end_time: '07:00' });
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [conflicts, setConflicts] = useState<string[]>([]);

  const fetchData = async () => {
    const [slotsRes, batchesRes, roomsRes, rolesRes] = await Promise.all([
      supabase.from('timetable_slots').select('*, batches(name), rooms(name), profiles:teacher_id(full_name)').eq('is_active', true).order('day_of_week').order('start_time'),
      supabase.from('batches').select('id, name, room_id, default_start_time, default_end_time').eq('is_active', true),
      supabase.from('rooms').select('id, name').eq('is_active', true),
      supabase.from('user_roles').select('user_id').eq('role', 'teacher'),
    ]);
    setSlots(slotsRes.data || []);
    setBatches(batchesRes.data || []);
    setRooms(roomsRes.data || []);
    if (rolesRes.data?.length) {
      const ids = rolesRes.data.map(r => r.user_id);
      const { data: profiles } = await supabase.from('profiles').select('id, full_name').in('id', ids);
      setTeachers(profiles || []);
    }
  };

  useEffect(() => { fetchData(); }, []);

  // Conflict detection
  const detectConflicts = (allSlots: any[]) => {
    const issues: string[] = [];
    for (let i = 0; i < allSlots.length; i++) {
      for (let j = i + 1; j < allSlots.length; j++) {
        const a = allSlots[i], b = allSlots[j];
        if (a.day_of_week !== b.day_of_week) continue;
        const aStart = a.start_time, aEnd = a.end_time, bStart = b.start_time, bEnd = b.end_time;
        if (aStart < bEnd && bStart < aEnd) {
          if (a.teacher_id && a.teacher_id === b.teacher_id) {
            issues.push(`Teacher conflict: ${(a.profiles as any)?.full_name} on ${DAYS[a.day_of_week]} ${aStart.slice(0,5)}-${aEnd.slice(0,5)} vs ${bStart.slice(0,5)}-${bEnd.slice(0,5)}`);
          }
          if (a.room_id && a.room_id === b.room_id) {
            issues.push(`Room conflict: ${(a.rooms as any)?.name} on ${DAYS[a.day_of_week]} ${aStart.slice(0,5)}-${aEnd.slice(0,5)} vs ${bStart.slice(0,5)}-${bEnd.slice(0,5)}`);
          }
        }
      }
    }
    setConflicts(issues);
  };

  useEffect(() => { detectConflicts(slots); }, [slots]);

  const handleSave = async () => {
    try {
      const payload = {
        batch_id: form.batch_id, teacher_id: form.teacher_id,
        room_id: form.room_id || null, subject: form.subject,
        day_of_week: parseInt(form.day_of_week), start_time: form.start_time, end_time: form.end_time,
      };
      if (editingSlot) {
        const { error } = await supabase.from('timetable_slots').update(payload).eq('id', editingSlot.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('timetable_slots').insert(payload);
        if (error) throw error;
      }
      toast({ title: t('common.success') });
      setDialogOpen(false);
      setEditingSlot(null);
      fetchData();
    } catch (err: any) {
      toast({ title: t('common.error'), description: err.message, variant: 'destructive' });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('common.confirmDelete'))) return;
    await supabase.from('timetable_slots').delete().eq('id', id);
    fetchData();
  };

  const openEdit = (slot: any) => {
    setEditingSlot(slot);
    setForm({
      batch_id: slot.batch_id, teacher_id: slot.teacher_id || '', room_id: slot.room_id || '',
      subject: slot.subject || '', day_of_week: String(slot.day_of_week),
      start_time: slot.start_time || '06:00', end_time: slot.end_time || '07:00',
    });
    setDialogOpen(true);
  };

  // Auto-generate timetable for a batch
  const autoGenerate = async () => {
    if (selectedBatch === 'all') { sonnerToast.error('Select a specific batch first'); return; }
    const batch = batches.find(b => b.id === selectedBatch);
    if (!batch) return;

    // Get batch teachers with subjects
    const { data: batchTeachers } = await supabase.from('batch_teachers')
      .select('teacher_id, subject, profiles:teacher_id(full_name)')
      .eq('batch_id', selectedBatch);
    if (!batchTeachers?.length) { sonnerToast.error('No teachers assigned to this batch'); return; }

    const startTime = batch.default_start_time || '09:00';
    const endTime = batch.default_end_time || '10:00';
    const roomId = batch.room_id || null;

    // Generate slots for Mon-Sat (0-5), one per teacher per day
    const workingDays = [0, 1, 2, 3, 4, 5]; // Mon-Sat
    const newSlots: any[] = [];

    for (const day of workingDays) {
      batchTeachers.forEach((bt, idx) => {
        // Offset time for each teacher in the day
        const [h, m] = startTime.split(':').map(Number);
        const slotStart = `${String(h + idx).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        const slotEnd = `${String(h + idx + 1).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

        newSlots.push({
          batch_id: selectedBatch, teacher_id: bt.teacher_id, room_id: roomId,
          subject: bt.subject || 'General', day_of_week: day,
          start_time: slotStart, end_time: slotEnd,
        });
      });
    }

    if (!confirm(`This will create ${newSlots.length} timetable slots for ${batch.name}. Continue?`)) return;

    const { error } = await supabase.from('timetable_slots').insert(newSlots);
    if (error) { sonnerToast.error(error.message); return; }
    sonnerToast.success(`${newSlots.length} slots created`);
    fetchData();
  };

  const filteredSlots = selectedBatch === 'all' ? slots : slots.filter(s => s.batch_id === selectedBatch);

  const byDay = DAYS.map((day, idx) => ({
    day, dayIndex: idx,
    slots: filteredSlots.filter(s => s.day_of_week === idx).sort((a: any, b: any) => a.start_time.localeCompare(b.start_time)),
  }));

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <h1 className="text-2xl font-bold">{t('timetable.title')}</h1>
          <div className="flex gap-2 flex-wrap">
            <Select value={selectedBatch} onValueChange={setSelectedBatch}>
              <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('common.all')}</SelectItem>
                {batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={() => setViewMode(viewMode === 'grid' ? 'table' : 'grid')}>
              {viewMode === 'grid' ? 'Table View' : 'Grid View'}
            </Button>
            {selectedBatch !== 'all' && (
              <Button variant="outline" onClick={autoGenerate}><Wand2 className="h-4 w-4 mr-1" />Auto-Generate</Button>
            )}
            <Button onClick={() => { setEditingSlot(null); setForm({ batch_id: '', teacher_id: '', room_id: '', subject: '', day_of_week: '0', start_time: '06:00', end_time: '07:00' }); setDialogOpen(true); }}>
              <Plus className="h-4 w-4 mr-1" />{t('timetable.addSlot')}
            </Button>
          </div>
        </div>

        {/* Conflicts */}
        {conflicts.length > 0 && (
          <Card className="border-destructive/50 bg-destructive/5">
            <CardContent className="p-3">
              <div className="flex items-center gap-2 mb-1"><AlertTriangle className="h-4 w-4 text-destructive" /><span className="font-medium text-sm">Scheduling Conflicts</span></div>
              {conflicts.map((c, i) => <p key={i} className="text-xs text-destructive">{c}</p>)}
            </CardContent>
          </Card>
        )}

        {viewMode === 'table' ? (
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Day</TableHead><TableHead>Time</TableHead><TableHead>Subject</TableHead>
                  <TableHead>Batch</TableHead><TableHead>Teacher</TableHead><TableHead>Room</TableHead><TableHead></TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {filteredSlots.length === 0 ? (
                    <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>
                  ) : filteredSlots.sort((a: any, b: any) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time)).map((slot: any) => (
                    <TableRow key={slot.id} className="cursor-pointer hover:bg-muted/50" onClick={() => openEdit(slot)}>
                      <TableCell>{t(`timetable.${DAYS[slot.day_of_week]}`)}</TableCell>
                      <TableCell>{slot.start_time?.slice(0, 5)} - {slot.end_time?.slice(0, 5)}</TableCell>
                      <TableCell><Badge variant="secondary">{slot.subject}</Badge></TableCell>
                      <TableCell>{(slot.batches as any)?.name}</TableCell>
                      <TableCell>{(slot.profiles as any)?.full_name}</TableCell>
                      <TableCell>{(slot.rooms as any)?.name || '-'}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); handleDelete(slot.id); }}>
                          <Trash2 className="h-3 w-3 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {byDay.filter(d => d.slots.length > 0 || selectedBatch === 'all').map(({ day, slots: daySlots }) => (
              <Card key={day}>
                <CardHeader className="py-3">
                  <CardTitle className="text-sm font-semibold">{t(`timetable.${day}`)}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 pt-0">
                  {daySlots.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-2">{t('common.noData')}</p>
                  ) : daySlots.map((slot: any) => (
                    <div key={slot.id} className="border rounded-md p-2 text-sm space-y-1 relative group cursor-pointer" onClick={() => openEdit(slot)}>
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium">{slot.start_time?.slice(0, 5)} - {slot.end_time?.slice(0, 5)}</p>
                          <p className="text-xs text-muted-foreground">{(slot.batches as any)?.name}</p>
                        </div>
                        <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100" onClick={(e) => { e.stopPropagation(); handleDelete(slot.id); }}>
                          <Trash2 className="h-3 w-3 text-destructive" />
                        </Button>
                      </div>
                      <Badge variant="secondary" className="text-xs">{slot.subject}</Badge>
                      <p className="text-xs text-muted-foreground">{(slot.profiles as any)?.full_name}</p>
                      {(slot.rooms as any)?.name && <p className="text-xs text-muted-foreground">📍 {(slot.rooms as any)?.name}</p>}
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>{editingSlot ? 'Edit Slot' : t('timetable.addSlot')}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2"><Label>{t('students.batch')} *</Label>
                <Select value={form.batch_id} onValueChange={v => setForm({ ...form, batch_id: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2"><Label>{t('teachers.subject')} *</Label><SubjectSelect value={form.subject} onValueChange={v => setForm({ ...form, subject: v })} /></div>
              <div className="space-y-2"><Label>{t('nav.teachers')} *</Label>
                <Select value={form.teacher_id} onValueChange={v => setForm({ ...form, teacher_id: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{teachers.map(te => <SelectItem key={te.id} value={te.id}>{te.full_name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2"><Label>{t('batches.room')}</Label>
                <Select value={form.room_id} onValueChange={v => setForm({ ...form, room_id: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{rooms.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2"><Label>{t('timetable.dayOfWeek')} *</Label>
                <Select value={form.day_of_week} onValueChange={v => setForm({ ...form, day_of_week: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{DAYS.map((d, i) => <SelectItem key={i} value={String(i)}>{t(`timetable.${d}`)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t('timetable.startTime')} *</Label><Input type="time" value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t('timetable.endTime')} *</Label><Input type="time" value={form.end_time} onChange={e => setForm({ ...form, end_time: e.target.value })} /></div>
              </div>
              <Button onClick={handleSave} className="w-full">{t('common.save')}</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
