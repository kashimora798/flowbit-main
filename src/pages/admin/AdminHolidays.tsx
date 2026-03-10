import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { CalendarDays, Plus, Pencil, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';

export default function AdminHolidays() {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const [holidays, setHolidays] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: '', date: '', holiday_type: 'public', description: '' });
  const [filterType, setFilterType] = useState('all');
  const [calendarMonth, setCalendarMonth] = useState(new Date());

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    const { data } = await supabase.from('holidays').select('*').order('date', { ascending: false });
    setHolidays(data || []);
    setLoading(false);
  };

  const save = async () => {
    const payload = { name: form.name, date: form.date, holiday_type: form.holiday_type, description: form.description || null };
    if (editing) {
      const { error } = await supabase.from('holidays').update(payload).eq('id', editing.id);
      if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
    } else {
      const { error } = await supabase.from('holidays').insert(payload);
      if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
    }
    toast({ title: t('common.success') });
    setDialog(false); setEditing(null); setForm({ name: '', date: '', holiday_type: 'public', description: '' });
    fetchData();
  };

  const del = async (id: string) => {
    await supabase.from('holidays').delete().eq('id', id);
    fetchData();
  };

  const filtered = filterType === 'all' ? holidays : holidays.filter(h => h.holiday_type === filterType);
  const typeColors: Record<string, string> = { public: 'bg-red-100 text-red-800', institute: 'bg-blue-100 text-blue-800', custom: 'bg-amber-100 text-amber-800' };

  // Calendar helpers
  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const monthName = calendarMonth.toLocaleString(language === 'hi' ? 'hi-IN' : 'en-US', { month: 'long', year: 'numeric' });
  const dayNames = language === 'hi' ? ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const holidayMap: Record<string, any[]> = {};
  holidays.forEach(h => {
    const d = h.date;
    if (!holidayMap[d]) holidayMap[d] = [];
    holidayMap[d].push(h);
  });

  const prevMonth = () => setCalendarMonth(new Date(year, month - 1, 1));
  const nextMonth = () => setCalendarMonth(new Date(year, month + 1, 1));

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold">{t('holidays.title')}</h1>
          </div>
          <Dialog open={dialog} onOpenChange={setDialog}>
            <DialogTrigger asChild>
              <Button onClick={() => { setEditing(null); setForm({ name: '', date: '', holiday_type: 'public', description: '' }); }}>
                <Plus className="h-4 w-4 mr-1" />{t('holidays.add')}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editing ? t('holidays.edit') : t('holidays.add')}</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>{t('common.name')}</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
                <div><Label>{t('common.date')}</Label><Input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} /></div>
                <div>
                  <Label>{t('common.type')}</Label>
                  <Select value={form.holiday_type} onValueChange={v => setForm({ ...form, holiday_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="public">{t('holidays.public')}</SelectItem>
                      <SelectItem value="institute">{t('holidays.institute')}</SelectItem>
                      <SelectItem value="custom">{t('holidays.custom')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div><Label>{t('common.description')}</Label><Input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
                <Button onClick={save}>{t('common.save')}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <Tabs defaultValue="calendar">
          <TabsList>
            <TabsTrigger value="calendar">{language === 'hi' ? 'कैलेंडर' : 'Calendar'}</TabsTrigger>
            <TabsTrigger value="list">{language === 'hi' ? 'सूची' : 'List'}</TabsTrigger>
          </TabsList>

          <TabsContent value="calendar" className="mt-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <Button variant="ghost" size="icon" onClick={prevMonth}><ChevronLeft className="h-4 w-4" /></Button>
                <CardTitle className="text-lg">{monthName}</CardTitle>
                <Button variant="ghost" size="icon" onClick={nextMonth}><ChevronRight className="h-4 w-4" /></Button>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-7 gap-1 text-center">
                  {dayNames.map(d => <div key={d} className="text-xs font-medium text-muted-foreground py-1">{d}</div>)}
                  {Array.from({ length: firstDayOfWeek }).map((_, i) => <div key={`e-${i}`} />)}
                  {Array.from({ length: daysInMonth }).map((_, i) => {
                    const day = i + 1;
                    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    const dayHolidays = holidayMap[dateStr];
                    const isToday = new Date().toISOString().slice(0, 10) === dateStr;
                    return (
                      <div key={day} className={`relative p-1 min-h-[48px] rounded text-sm ${isToday ? 'ring-2 ring-primary' : ''} ${dayHolidays ? 'bg-destructive/10' : 'hover:bg-muted/50'}`}>
                        <span className={`${dayHolidays ? 'font-bold text-destructive' : ''}`}>{day}</span>
                        {dayHolidays && (
                          <div className="mt-0.5">
                            {dayHolidays.map(h => (
                              <div key={h.id} className="text-[10px] leading-tight text-destructive truncate" title={h.name}>{h.name}</div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="list" className="mt-4 space-y-4">
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('common.all')}</SelectItem>
                <SelectItem value="public">{t('holidays.public')}</SelectItem>
                <SelectItem value="institute">{t('holidays.institute')}</SelectItem>
                <SelectItem value="custom">{t('holidays.custom')}</SelectItem>
              </SelectContent>
            </Select>

            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('common.date')}</TableHead>
                      <TableHead>{t('common.name')}</TableHead>
                      <TableHead>{t('common.type')}</TableHead>
                      <TableHead>{t('common.description')}</TableHead>
                      <TableHead>{t('common.actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map(h => (
                      <TableRow key={h.id}>
                        <TableCell>{h.date}</TableCell>
                        <TableCell className="font-medium">{h.name}</TableCell>
                        <TableCell><Badge className={typeColors[h.holiday_type] || ''}>{t(`holidays.${h.holiday_type}`)}</Badge></TableCell>
                        <TableCell>{h.description || '-'}</TableCell>
                        <TableCell className="flex gap-1">
                          <Button size="sm" variant="ghost" onClick={() => { setEditing(h); setForm({ name: h.name, date: h.date, holiday_type: h.holiday_type, description: h.description || '' }); setDialog(true); }}><Pencil className="h-3 w-3" /></Button>
                          <Button size="sm" variant="ghost" onClick={() => del(h.id)}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filtered.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}