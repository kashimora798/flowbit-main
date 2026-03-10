import { useState, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Plus, Search, Pencil, Eye, UserCheck, LayoutGrid, List, Calendar, BarChart3, GripVertical } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const STAGES = ['new_inquiry', 'contacted', 'demo_scheduled', 'demo_attended', 'negotiation', 'admission_done', 'lost'];
const SOURCES = ['walk_in', 'phone_call', 'website', 'facebook', 'google_ad', 'referral', 'school', 'newspaper', 'pamphlet', 'alumni'];

const stageColor = (stage: string) => {
  const map: Record<string, string> = {
    new_inquiry: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
    contacted: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
    demo_scheduled: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
    demo_attended: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200',
    negotiation: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
    admission_done: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    lost: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  };
  return map[stage] || '';
};

const stageBorderColor = (stage: string) => {
  const map: Record<string, string> = {
    new_inquiry: 'border-t-blue-500', contacted: 'border-t-yellow-500',
    demo_scheduled: 'border-t-purple-500', demo_attended: 'border-t-indigo-500',
    negotiation: 'border-t-orange-500', admission_done: 'border-t-green-500',
    lost: 'border-t-red-500',
  };
  return map[stage] || '';
};

export default function AdminLeads() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [leads, setLeads] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [detailLead, setDetailLead] = useState<any>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [followUps, setFollowUps] = useState<any[]>([]);
  const [demoClasses, setDemoClasses] = useState<any[]>([]);
  const [followUpForm, setFollowUpForm] = useState({ follow_up_type: 'call', notes: '', outcome: '', next_follow_up: '' });
  const [demoForm, setDemoForm] = useState({ scheduled_date: '', scheduled_time: '10:00', batch_id: '', room_id: '', notes: '' });
  const [demoDialogOpen, setDemoDialogOpen] = useState(false);
  const [demoLeadId, setDemoLeadId] = useState<string | null>(null);
  const [form, setForm] = useState({
    full_name: '', father_name: '', mother_name: '', phone: '', whatsapp: '', email: '',
    current_school: '', current_class: '', board: '', previous_percentage: '',
    target_exam: '', target_year: '', course_interested: '', batch_preference: '',
    source: 'walk_in', stage: 'new_inquiry', notes: '', follow_up_date: '',
  });

  const fetchData = useCallback(async () => {
    const [leadsRes, coursesRes, batchesRes, roomsRes] = await Promise.all([
      supabase.from('leads').select('*, courses:course_interested(name)').order('created_at', { ascending: false }),
      supabase.from('courses').select('id, name'),
      supabase.from('batches').select('id, name').eq('is_active', true),
      supabase.from('rooms').select('id, name').eq('is_active', true),
    ]);
    let filtered = leadsRes.data || [];
    if (search) filtered = filtered.filter(l => l.full_name.toLowerCase().includes(search.toLowerCase()) || l.phone?.includes(search));
    if (stageFilter !== 'all') filtered = filtered.filter(l => l.stage === stageFilter);
    setLeads(filtered);
    setCourses(coursesRes.data || []);
    setBatches(batchesRes.data || []);
    setRooms(roomsRes.data || []);
  }, [search, stageFilter]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const resetForm = () => setForm({
    full_name: '', father_name: '', mother_name: '', phone: '', whatsapp: '', email: '',
    current_school: '', current_class: '', board: '', previous_percentage: '',
    target_exam: '', target_year: '', course_interested: '', batch_preference: '',
    source: 'walk_in', stage: 'new_inquiry', notes: '', follow_up_date: '',
  });

  const handleSave = async () => {
    try {
      const payload: any = { ...form };
      payload.course_interested = payload.course_interested || null;
      payload.previous_percentage = payload.previous_percentage ? Number(payload.previous_percentage) : null;
      payload.follow_up_date = payload.follow_up_date || null;
      Object.keys(payload).forEach(k => { if (payload[k] === '') payload[k] = null; });
      payload.full_name = form.full_name;
      payload.phone = form.phone;
      payload.source = form.source;
      payload.stage = form.stage;

      if (editing) {
        const { error } = await supabase.from('leads').update(payload).eq('id', editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('leads').insert(payload);
        if (error) throw error;
      }
      toast({ title: t('common.success') });
      setDialogOpen(false);
      setEditing(null);
      resetForm();
      fetchData();
    } catch (err: any) {
      toast({ title: t('common.error'), description: err.message, variant: 'destructive' });
    }
  };

  const openDetail = async (lead: any) => {
    setDetailLead(lead);
    setDetailOpen(true);
    const [followUpRes, demoRes] = await Promise.all([
      supabase.from('lead_follow_ups').select('*').eq('lead_id', lead.id).order('created_at', { ascending: false }),
      supabase.from('demo_classes').select('*, batches(name), rooms(name)').eq('lead_id', lead.id).order('scheduled_date', { ascending: false }),
    ]);
    setFollowUps(followUpRes.data || []);
    setDemoClasses(demoRes.data || []);
  };

  const addFollowUp = async () => {
    if (!detailLead) return;
    try {
      const payload: any = { lead_id: detailLead.id, ...followUpForm };
      payload.next_follow_up = payload.next_follow_up || null;
      Object.keys(payload).forEach(k => { if (payload[k] === '') payload[k] = null; });
      payload.lead_id = detailLead.id;
      payload.follow_up_type = followUpForm.follow_up_type;
      const { error } = await supabase.from('lead_follow_ups').insert(payload);
      if (error) throw error;
      const updates: any = {};
      if (followUpForm.next_follow_up) updates.follow_up_date = followUpForm.next_follow_up;
      if (followUpForm.outcome === 'interested' && detailLead.stage === 'new_inquiry') updates.stage = 'contacted';
      if (Object.keys(updates).length > 0) await supabase.from('leads').update(updates).eq('id', detailLead.id);
      setFollowUpForm({ follow_up_type: 'call', notes: '', outcome: '', next_follow_up: '' });
      openDetail(detailLead);
      fetchData();
    } catch (err: any) {
      toast({ title: t('common.error'), description: err.message, variant: 'destructive' });
    }
  };

  const updateStage = async (leadId: string, newStage: string) => {
    await supabase.from('leads').update({ stage: newStage }).eq('id', leadId);
    fetchData();
    if (detailLead?.id === leadId) setDetailLead({ ...detailLead, stage: newStage });
  };

  const scheduleDemo = async () => {
    if (!demoLeadId || !demoForm.scheduled_date) return;
    try {
      const payload: any = {
        lead_id: demoLeadId,
        scheduled_date: demoForm.scheduled_date,
        scheduled_time: demoForm.scheduled_time || '10:00',
        batch_id: demoForm.batch_id || null,
        room_id: demoForm.room_id || null,
        notes: demoForm.notes || null,
      };
      const { error } = await supabase.from('demo_classes').insert(payload);
      if (error) throw error;
      // Update lead stage to demo_scheduled
      await supabase.from('leads').update({ stage: 'demo_scheduled' }).eq('id', demoLeadId);
      toast({ title: t('common.success'), description: t('leads.demoScheduled') });
      setDemoDialogOpen(false);
      setDemoForm({ scheduled_date: '', scheduled_time: '10:00', batch_id: '', room_id: '', notes: '' });
      fetchData();
    } catch (err: any) {
      toast({ title: t('common.error'), description: err.message, variant: 'destructive' });
    }
  };

  const markDemoAttended = async (demoId: string, leadId: string) => {
    await supabase.from('demo_classes').update({ attended: true, status: 'attended' }).eq('id', demoId);
    await supabase.from('leads').update({ stage: 'demo_attended' }).eq('id', leadId);
    if (detailLead) openDetail(detailLead);
    fetchData();
    toast({ title: t('common.success') });
  };

  const stageCounts = STAGES.reduce((acc, s) => {
    acc[s] = leads.filter(l => l.stage === s).length; return acc;
  }, {} as Record<string, number>);

  // Kanban view
  const KanbanView = () => (
    <div className="flex gap-3 overflow-x-auto pb-4">
      {STAGES.map(stage => (
        <div key={stage} className={`min-w-[260px] max-w-[280px] flex-shrink-0 rounded-lg border border-t-4 ${stageBorderColor(stage)} bg-muted/30`}>
          <div className="p-3 border-b">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">{t(`leads.${stage}`)}</h3>
              <Badge variant="secondary" className="text-xs">{stageCounts[stage] || 0}</Badge>
            </div>
          </div>
          <div className="p-2 space-y-2 max-h-[60vh] overflow-y-auto">
            {leads.filter(l => l.stage === stage).map(lead => (
              <Card key={lead.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => openDetail(lead)}>
                <CardContent className="p-3 space-y-1">
                  <div className="flex items-start justify-between">
                    <p className="font-medium text-sm">{lead.full_name}</p>
                    <GripVertical className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                  </div>
                  <p className="text-xs text-muted-foreground">{lead.phone}</p>
                  {lead.courses?.name && <Badge variant="outline" className="text-xs">{(lead.courses as any).name}</Badge>}
                  {lead.follow_up_date && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Calendar className="h-3 w-3" />{lead.follow_up_date}
                    </p>
                  )}
                  <div className="flex gap-1 pt-1">
                    <Badge variant="outline" className="text-[10px]">{t(`leads.${lead.source}`)}</Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
            {leads.filter(l => l.stage === stage).length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">{t('common.noData')}</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <h1 className="text-2xl font-bold">{t('leads.title')}</h1>
          <div className="flex gap-2 flex-wrap">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder={t('common.search')} value={search} onChange={e => setSearch(e.target.value)} className="pl-9 w-56" />
            </div>
            <Select value={stageFilter} onValueChange={setStageFilter}>
              <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('common.all')}</SelectItem>
                {STAGES.map(s => <SelectItem key={s} value={s}>{t(`leads.${s}`)}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="flex border rounded-md">
              <Button variant={viewMode === 'list' ? 'secondary' : 'ghost'} size="icon" onClick={() => setViewMode('list')}><List className="h-4 w-4" /></Button>
              <Button variant={viewMode === 'kanban' ? 'secondary' : 'ghost'} size="icon" onClick={() => setViewMode('kanban')}><LayoutGrid className="h-4 w-4" /></Button>
            </div>
            <Button variant="outline" onClick={() => navigate('/admin/leads/analytics')}>
              <BarChart3 className="h-4 w-4 mr-1" />{t('leads.analytics')}
            </Button>
            <Button onClick={() => { setEditing(null); resetForm(); setDialogOpen(true); }}>
              <Plus className="h-4 w-4 mr-1" />{t('leads.addLead')}
            </Button>
          </div>
        </div>

        {/* Stage Pipeline Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {STAGES.map(s => (
            <Card key={s} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setStageFilter(s === stageFilter ? 'all' : s)}>
              <CardContent className="p-3 text-center">
                <p className="text-xs text-muted-foreground">{t(`leads.${s}`)}</p>
                <p className="text-2xl font-bold">{stageCounts[s] || 0}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Views */}
        {viewMode === 'kanban' ? <KanbanView /> : (
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>{t('leads.fullName')}</TableHead>
                  <TableHead>{t('common.phone')}</TableHead>
                  <TableHead>{t('leads.source')}</TableHead>
                  <TableHead>{t('leads.stage')}</TableHead>
                  <TableHead>{t('leads.courseInterested')}</TableHead>
                  <TableHead>{t('leads.followUpDate')}</TableHead>
                  <TableHead className="text-right">{t('common.actions')}</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {leads.length === 0 ? (
                    <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>
                  ) : leads.map(lead => (
                    <TableRow key={lead.id}>
                      <TableCell className="font-medium">{lead.full_name}</TableCell>
                      <TableCell>{lead.phone}</TableCell>
                      <TableCell><Badge variant="outline">{t(`leads.${lead.source}`)}</Badge></TableCell>
                      <TableCell><span className={`px-2 py-1 rounded-full text-xs font-medium ${stageColor(lead.stage)}`}>{t(`leads.${lead.stage}`)}</span></TableCell>
                      <TableCell>{(lead.courses as any)?.name || '-'}</TableCell>
                      <TableCell>{lead.follow_up_date || '-'}</TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="ghost" size="icon" onClick={() => openDetail(lead)}><Eye className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => {
                          setEditing(lead);
                          setForm({
                            full_name: lead.full_name, father_name: lead.father_name || '', mother_name: lead.mother_name || '',
                            phone: lead.phone, whatsapp: lead.whatsapp || '', email: lead.email || '',
                            current_school: lead.current_school || '', current_class: lead.current_class || '', board: lead.board || '',
                            previous_percentage: lead.previous_percentage?.toString() || '', target_exam: lead.target_exam || '',
                            target_year: lead.target_year || '', course_interested: lead.course_interested || '',
                            batch_preference: lead.batch_preference || '', source: lead.source, stage: lead.stage,
                            notes: lead.notes || '', follow_up_date: lead.follow_up_date || '',
                          });
                          setDialogOpen(true);
                        }}><Pencil className="h-4 w-4" /></Button>
                        {lead.stage !== 'demo_scheduled' && lead.stage !== 'demo_attended' && lead.stage !== 'admission_done' && (
                          <Button variant="ghost" size="icon" title={t('leads.scheduleDemo')} onClick={() => { setDemoLeadId(lead.id); setDemoDialogOpen(true); }}>
                            <Calendar className="h-4 w-4" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Add/Edit Lead Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{editing ? t('leads.editLead') : t('leads.addLead')}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t('leads.fullName')} *</Label><Input value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t('students.fatherName')}</Label><Input value={form.father_name} onChange={e => setForm({ ...form, father_name: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t('students.motherName')}</Label><Input value={form.mother_name} onChange={e => setForm({ ...form, mother_name: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t('common.phone')} *</Label><Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t('students.whatsapp')}</Label><Input value={form.whatsapp} onChange={e => setForm({ ...form, whatsapp: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t('common.email')}</Label><Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2"><Label>{t('students.currentSchool')}</Label><Input value={form.current_school} onChange={e => setForm({ ...form, current_school: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t('students.currentClass')}</Label><Input value={form.current_class} onChange={e => setForm({ ...form, current_class: e.target.value })} /></div>
                <div className="space-y-2">
                  <Label>{t('students.board')}</Label>
                  <Select value={form.board} onValueChange={v => setForm({ ...form, board: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CBSE">CBSE</SelectItem>
                      <SelectItem value="UP Board">UP Board</SelectItem>
                      <SelectItem value="ICSE">ICSE</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2"><Label>{t('students.previousPercentage')}</Label><Input type="number" value={form.previous_percentage} onChange={e => setForm({ ...form, previous_percentage: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t('students.targetExam')}</Label>
                  <Select value={form.target_exam} onValueChange={v => setForm({ ...form, target_exam: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="JEE">JEE</SelectItem><SelectItem value="NEET">NEET</SelectItem>
                      <SelectItem value="Board">Board</SelectItem><SelectItem value="UPSC">UPSC</SelectItem>
                      <SelectItem value="SSC">SSC</SelectItem><SelectItem value="Foundation">Foundation</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label>{t('students.targetYear')}</Label><Input value={form.target_year} onChange={e => setForm({ ...form, target_year: e.target.value })} placeholder="2025" /></div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2"><Label>{t('leads.courseInterested')}</Label>
                  <Select value={form.course_interested} onValueChange={v => setForm({ ...form, course_interested: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{courses.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label>{t('leads.source')} *</Label>
                  <Select value={form.source} onValueChange={v => setForm({ ...form, source: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{SOURCES.map(s => <SelectItem key={s} value={s}>{t(`leads.${s}`)}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label>{t('leads.batchPreference')}</Label>
                  <Select value={form.batch_preference} onValueChange={v => setForm({ ...form, batch_preference: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="morning">{t('leads.morning')}</SelectItem>
                      <SelectItem value="evening">{t('leads.evening')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t('leads.stage')}</Label>
                  <Select value={form.stage} onValueChange={v => setForm({ ...form, stage: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{STAGES.map(s => <SelectItem key={s} value={s}>{t(`leads.${s}`)}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label>{t('leads.followUpDate')}</Label><Input type="date" value={form.follow_up_date} onChange={e => setForm({ ...form, follow_up_date: e.target.value })} /></div>
              </div>
              <div className="space-y-2"><Label>{t('common.notes')}</Label><Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} /></div>
              <Button onClick={handleSave} className="w-full">{t('common.save')}</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Schedule Demo Dialog */}
        <Dialog open={demoDialogOpen} onOpenChange={setDemoDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>{t('leads.scheduleDemo')}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t('common.date')} *</Label><Input type="date" value={demoForm.scheduled_date} onChange={e => setDemoForm({ ...demoForm, scheduled_date: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t('leads.time')}</Label><Input type="time" value={demoForm.scheduled_time} onChange={e => setDemoForm({ ...demoForm, scheduled_time: e.target.value })} /></div>
              </div>
              <div className="space-y-2"><Label>{t('students.batch')}</Label>
                <Select value={demoForm.batch_id} onValueChange={v => setDemoForm({ ...demoForm, batch_id: v })}>
                  <SelectTrigger><SelectValue placeholder={t('common.select')} /></SelectTrigger>
                  <SelectContent>{batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2"><Label>{t('rooms.roomName')}</Label>
                <Select value={demoForm.room_id} onValueChange={v => setDemoForm({ ...demoForm, room_id: v })}>
                  <SelectTrigger><SelectValue placeholder={t('common.select')} /></SelectTrigger>
                  <SelectContent>{rooms.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2"><Label>{t('common.notes')}</Label><Textarea value={demoForm.notes} onChange={e => setDemoForm({ ...demoForm, notes: e.target.value })} rows={2} /></div>
              <Button onClick={scheduleDemo} className="w-full">{t('leads.scheduleDemo')}</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Lead Detail Dialog */}
        <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{detailLead?.full_name} — {t('common.details')}</DialogTitle></DialogHeader>
            {detailLead && (
              <Tabs defaultValue="info">
                <TabsList className="w-full">
                  <TabsTrigger value="info" className="flex-1">{t('common.details')}</TabsTrigger>
                  <TabsTrigger value="followups" className="flex-1">{t('leads.followUpHistory')}</TabsTrigger>
                  <TabsTrigger value="demos" className="flex-1">{t('leads.demoClasses')}</TabsTrigger>
                </TabsList>
                <TabsContent value="info" className="space-y-4 mt-4">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div><span className="text-muted-foreground">{t('common.phone')}:</span> <strong>{detailLead.phone}</strong></div>
                    <div><span className="text-muted-foreground">{t('common.email')}:</span> <strong>{detailLead.email || '-'}</strong></div>
                    <div><span className="text-muted-foreground">{t('students.fatherName')}:</span> <strong>{detailLead.father_name || '-'}</strong></div>
                    <div><span className="text-muted-foreground">{t('students.motherName')}:</span> <strong>{detailLead.mother_name || '-'}</strong></div>
                    <div><span className="text-muted-foreground">{t('leads.source')}:</span> <strong>{t(`leads.${detailLead.source}`)}</strong></div>
                    <div><span className="text-muted-foreground">{t('leads.stage')}:</span> <span className={`px-2 py-1 rounded-full text-xs font-medium ${stageColor(detailLead.stage)}`}>{t(`leads.${detailLead.stage}`)}</span></div>
                    <div><span className="text-muted-foreground">{t('students.targetExam')}:</span> <strong>{detailLead.target_exam || '-'}</strong></div>
                    <div><span className="text-muted-foreground">{t('students.currentSchool')}:</span> <strong>{detailLead.current_school || '-'}</strong></div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2 border-t">
                    {STAGES.filter(s => s !== detailLead.stage).map(s => (
                      <Button key={s} variant="outline" size="sm" onClick={() => updateStage(detailLead.id, s)}>
                        {t(`leads.${s}`)}
                      </Button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    {detailLead.stage !== 'demo_scheduled' && detailLead.stage !== 'admission_done' && detailLead.stage !== 'lost' && (
                      <Button variant="outline" className="flex-1" onClick={() => { setDemoLeadId(detailLead.id); setDemoDialogOpen(true); }}>
                        <Calendar className="h-4 w-4 mr-2" />{t('leads.scheduleDemo')}
                      </Button>
                    )}
                    {detailLead.stage !== 'admission_done' && detailLead.stage !== 'lost' && (
                      <Button className="flex-1" onClick={() => navigate(`/admin/admission/${detailLead.id}`)}>
                        <UserCheck className="h-4 w-4 mr-2" />{t('leads.startAdmission')}
                      </Button>
                    )}
                  </div>
                </TabsContent>
                <TabsContent value="followups" className="space-y-4 mt-4">
                  <Card>
                    <CardHeader className="py-3"><CardTitle className="text-sm">{t('leads.addFollowUp')}</CardTitle></CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <Select value={followUpForm.follow_up_type} onValueChange={v => setFollowUpForm({ ...followUpForm, follow_up_type: v })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {['call', 'sms', 'whatsapp', 'email', 'meeting'].map(t2 => <SelectItem key={t2} value={t2}>{t(`leads.${t2}`)}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <Select value={followUpForm.outcome} onValueChange={v => setFollowUpForm({ ...followUpForm, outcome: v })}>
                          <SelectTrigger><SelectValue placeholder={t('leads.outcome')} /></SelectTrigger>
                          <SelectContent>
                            {['interested', 'not_interested', 'callback', 'no_response'].map(o => <SelectItem key={o} value={o}>{t(`leads.${o}`)}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <Textarea placeholder={t('common.notes')} value={followUpForm.notes} onChange={e => setFollowUpForm({ ...followUpForm, notes: e.target.value })} rows={2} />
                      <div className="flex gap-2 items-end">
                        <div className="flex-1 space-y-1"><Label className="text-xs">{t('leads.followUpDate')}</Label><Input type="date" value={followUpForm.next_follow_up} onChange={e => setFollowUpForm({ ...followUpForm, next_follow_up: e.target.value })} /></div>
                        <Button onClick={addFollowUp}>{t('common.add')}</Button>
                      </div>
                    </CardContent>
                  </Card>
                  {followUps.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">{t('common.noData')}</p>
                  ) : followUps.map(fu => (
                    <div key={fu.id} className="border rounded-md p-3 text-sm space-y-1">
                      <div className="flex justify-between">
                        <Badge variant="outline">{t(`leads.${fu.follow_up_type}`)}</Badge>
                        <span className="text-xs text-muted-foreground">{new Date(fu.created_at).toLocaleString()}</span>
                      </div>
                      {fu.notes && <p>{fu.notes}</p>}
                      {fu.outcome && <p className="text-muted-foreground">{t('leads.outcome')}: <strong>{t(`leads.${fu.outcome}`)}</strong></p>}
                      {fu.next_follow_up && <p className="text-muted-foreground">{t('leads.followUpDate')}: {fu.next_follow_up}</p>}
                    </div>
                  ))}
                </TabsContent>
                <TabsContent value="demos" className="space-y-4 mt-4">
                  {demoClasses.length === 0 ? (
                    <div className="text-center py-8">
                      <p className="text-sm text-muted-foreground mb-2">{t('leads.noDemos')}</p>
                      <Button size="sm" onClick={() => { setDemoLeadId(detailLead.id); setDemoDialogOpen(true); }}>
                        <Calendar className="h-4 w-4 mr-1" />{t('leads.scheduleDemo')}
                      </Button>
                    </div>
                  ) : demoClasses.map(demo => (
                    <Card key={demo.id}>
                      <CardContent className="p-3 space-y-2">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium text-sm">{demo.scheduled_date} — {demo.scheduled_time}</p>
                            {demo.batches?.name && <p className="text-xs text-muted-foreground">{t('students.batch')}: {demo.batches.name}</p>}
                            {demo.rooms?.name && <p className="text-xs text-muted-foreground">{t('rooms.roomName')}: {demo.rooms.name}</p>}
                          </div>
                          <Badge variant={demo.attended ? 'default' : 'outline'}>
                            {demo.attended ? t('leads.attended') : t('leads.scheduled')}
                          </Badge>
                        </div>
                        {demo.notes && <p className="text-xs text-muted-foreground">{demo.notes}</p>}
                        {!demo.attended && (
                          <Button size="sm" variant="outline" onClick={() => markDemoAttended(demo.id, detailLead.id)}>
                            {t('leads.markAttended')}
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </TabsContent>
              </Tabs>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
