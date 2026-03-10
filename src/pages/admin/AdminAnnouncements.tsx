import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Plus, Trash2, Pencil, Megaphone, Pin } from 'lucide-react';

export default function AdminAnnouncements() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const { user } = useAuth();
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ title: '', content: '', target_role: 'all', is_pinned: false, expires_at: '' });

  const fetch = async () => {
    const { data } = await supabase.from('announcements').select('*').order('created_at', { ascending: false });
    setAnnouncements(data || []);
  };

  useEffect(() => { fetch(); }, []);

  const handleSave = async () => {
    const payload = {
      ...form,
      expires_at: form.expires_at || null,
      created_by: user?.id,
    };
    if (editing) {
      const { error } = await supabase.from('announcements').update(payload).eq('id', editing.id);
      if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
    } else {
      const { error } = await supabase.from('announcements').insert(payload);
      if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
    }
    toast({ title: t('common.success') });
    setDialogOpen(false);
    setEditing(null);
    setForm({ title: '', content: '', target_role: 'all', is_pinned: false, expires_at: '' });
    fetch();
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('common.confirmDelete'))) return;
    await supabase.from('announcements').delete().eq('id', id);
    fetch();
  };

  const openEdit = (a: any) => {
    setEditing(a);
    setForm({ title: a.title, content: a.content, target_role: a.target_role, is_pinned: a.is_pinned, expires_at: a.expires_at?.split('T')[0] || '' });
    setDialogOpen(true);
  };

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Megaphone className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold">{t('announcements.title')}</h1>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => { setEditing(null); setForm({ title: '', content: '', target_role: 'all', is_pinned: false, expires_at: '' }); }}>
                <Plus className="h-4 w-4 mr-1" />{t('announcements.add')}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editing ? t('announcements.edit') : t('announcements.add')}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div><Label>{t('common.name')} *</Label><Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
                <div><Label>{t('common.description')} *</Label><Textarea value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} rows={3} /></div>
                <div>
                  <Label>{t('announcements.targetRole')}</Label>
                  <Select value={form.target_role} onValueChange={v => setForm({ ...form, target_role: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t('common.all')}</SelectItem>
                      <SelectItem value="student">{t('role.student')}</SelectItem>
                      <SelectItem value="teacher">{t('role.teacher')}</SelectItem>
                      <SelectItem value="parent">{t('role.parent')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div><Label>{t('announcements.expiresAt')}</Label><Input type="date" value={form.expires_at} onChange={e => setForm({ ...form, expires_at: e.target.value })} /></div>
                <div className="flex items-center gap-2">
                  <Switch checked={form.is_pinned} onCheckedChange={v => setForm({ ...form, is_pinned: v })} />
                  <Label>{t('announcements.pinned')}</Label>
                </div>
                <Button onClick={handleSave} className="w-full">{t('common.save')}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('common.name')}</TableHead>
                  <TableHead>{t('announcements.targetRole')}</TableHead>
                  <TableHead>{t('common.date')}</TableHead>
                  <TableHead>{t('common.status')}</TableHead>
                  <TableHead>{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {announcements.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>
                ) : announcements.map(a => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        {a.is_pinned && <Pin className="h-3 w-3 text-primary" />}
                        <span className="font-medium">{a.title}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{a.content}</p>
                    </TableCell>
                    <TableCell><Badge variant="outline">{a.target_role}</Badge></TableCell>
                    <TableCell className="text-sm">{new Date(a.created_at).toLocaleDateString()}</TableCell>
                    <TableCell>
                      {a.expires_at && new Date(a.expires_at) < new Date()
                        ? <Badge variant="destructive">{t('common.inactive')}</Badge>
                        : <Badge>{t('common.active')}</Badge>}
                    </TableCell>
                    <TableCell className="flex gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(a)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(a.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
