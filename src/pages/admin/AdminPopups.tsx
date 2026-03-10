import { useState, useEffect, useRef } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Plus, Pencil, Trash2, Upload, Loader2, ImageIcon, Megaphone } from 'lucide-react';

type Popup = {
  id: string;
  title: string;
  image_url: string;
  link_url: string | null;
  is_active: boolean;
  display_order: number;
  created_at: string;
};

export default function AdminPopups() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [popups, setPopups] = useState<Popup[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Popup | null>(null);
  const [form, setForm] = useState({ title: '', image_url: '', link_url: '', is_active: true, display_order: 0 });
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchData = async () => {
    setLoading(true);
    const { data } = await supabase.from('marketing_popups').select('*').order('display_order');
    setPopups((data as any[]) || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const handleImageUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast({ title: t('common.error'), description: 'Please upload an image file', variant: 'destructive' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: t('common.error'), description: 'Max 5MB', variant: 'destructive' });
      return;
    }
    setUploading(true);
    const ext = file.name.split('.').pop();
    const fileName = `popup-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('hero-images').upload(fileName, file, { upsert: true });
    if (error) {
      toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
      setUploading(false);
      return;
    }
    const { data: urlData } = supabase.storage.from('hero-images').getPublicUrl(fileName);
    setForm({ ...form, image_url: urlData.publicUrl });
    setUploading(false);
  };

  const handleSave = async () => {
    if (!form.image_url) {
      toast({ title: t('common.error'), description: 'Please upload a poster image', variant: 'destructive' });
      return;
    }
    const payload = {
      title: form.title,
      image_url: form.image_url,
      link_url: form.link_url || null,
      is_active: form.is_active,
      display_order: form.display_order,
    };
    if (editing) {
      const { error } = await supabase.from('marketing_popups').update(payload).eq('id', editing.id);
      if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
    } else {
      const { error } = await supabase.from('marketing_popups').insert(payload);
      if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
    }
    toast({ title: t('common.success') });
    setDialogOpen(false);
    setEditing(null);
    setForm({ title: '', image_url: '', link_url: '', is_active: true, display_order: 0 });
    fetchData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('common.confirmDelete'))) return;
    await supabase.from('marketing_popups').delete().eq('id', id);
    fetchData();
  };

  const toggleActive = async (popup: Popup) => {
    await supabase.from('marketing_popups').update({ is_active: !popup.is_active }).eq('id', popup.id);
    fetchData();
  };

  const openEdit = (p: Popup) => {
    setEditing(p);
    setForm({ title: p.title, image_url: p.image_url, link_url: p.link_url || '', is_active: p.is_active, display_order: p.display_order });
    setDialogOpen(true);
  };

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Megaphone className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold">Marketing Popups</h1>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => { setEditing(null); setForm({ title: '', image_url: '', link_url: '', is_active: true, display_order: 0 }); }}>
                <Plus className="h-4 w-4 mr-1" /> Add Popup
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader><DialogTitle>{editing ? 'Edit Popup' : 'Add Popup'}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Title</Label>
                  <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Summer Batch Offer" />
                </div>

                <div className="space-y-2">
                  <Label>Poster Image *</Label>
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={e => { if (e.target.files?.[0]) handleImageUpload(e.target.files[0]); }} />
                  {form.image_url ? (
                    <div className="relative group">
                      <img src={form.image_url} alt="Popup poster" className="w-full max-h-48 object-contain rounded-lg border bg-muted" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-2">
                        <Button size="sm" variant="secondary" onClick={() => fileInputRef.current?.click()}>Change</Button>
                        <Button size="sm" variant="destructive" onClick={() => setForm({ ...form, image_url: '' })}>Remove</Button>
                      </div>
                    </div>
                  ) : (
                    <Button variant="outline" className="w-full h-28 border-dashed flex flex-col gap-1" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                      {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
                      <span className="text-xs text-muted-foreground">{uploading ? 'Uploading...' : 'Click to upload poster image'}</span>
                    </Button>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>Link URL (optional)</Label>
                  <Input value={form.link_url} onChange={e => setForm({ ...form, link_url: e.target.value })} placeholder="e.g. /register or https://..." />
                </div>

                <div className="flex items-center gap-3">
                  <Switch checked={form.is_active} onCheckedChange={v => setForm({ ...form, is_active: v })} />
                  <Label>Active</Label>
                </div>

                <div className="space-y-2">
                  <Label>Display Order</Label>
                  <Input type="number" value={form.display_order} onChange={e => setForm({ ...form, display_order: parseInt(e.target.value) || 0 })} />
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
                  <TableHead>Poster</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Link</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead className="text-right">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {popups.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>
                ) : popups.map(p => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <img src={p.image_url} alt={p.title} className="h-12 w-20 object-cover rounded border" />
                    </TableCell>
                    <TableCell className="font-medium">{p.title || '-'}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-xs text-muted-foreground">{p.link_url || '-'}</TableCell>
                    <TableCell>
                      <Switch checked={p.is_active} onCheckedChange={() => toggleActive(p)} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(p)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(p.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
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
