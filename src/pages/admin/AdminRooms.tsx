import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Plus, Pencil, Trash2 } from 'lucide-react';

const ROOM_TYPES = ['regular', 'lab', 'computer', 'conference'];

export default function AdminRooms() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [rooms, setRooms] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: '', capacity: '40', room_type: 'regular', floor: '', equipment: '' });

  const fetchRooms = async () => {
    const { data } = await supabase.from('rooms').select('*').order('name');
    setRooms(data || []);
  };

  useEffect(() => { fetchRooms(); }, []);

  const handleSave = async () => {
    try {
      const payload: any = {
        name: form.name, capacity: parseInt(form.capacity) || 40,
        room_type: form.room_type, floor: form.floor || null,
        equipment: form.equipment ? form.equipment.split(',').map(s => s.trim()) : null,
      };
      if (editing) {
        const { error } = await supabase.from('rooms').update(payload).eq('id', editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('rooms').insert(payload);
        if (error) throw error;
      }
      toast({ title: t('common.success') });
      setDialogOpen(false);
      setEditing(null);
      fetchRooms();
    } catch (err: any) {
      toast({ title: t('common.error'), description: err.message, variant: 'destructive' });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('common.confirmDelete'))) return;
    await supabase.from('rooms').delete().eq('id', id);
    fetchRooms();
  };

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('rooms.title')}</h1>
          <Button onClick={() => { setEditing(null); setForm({ name: '', capacity: '40', room_type: 'regular', floor: '', equipment: '' }); setDialogOpen(true); }}>
            <Plus className="h-4 w-4 mr-1" />{t('rooms.addRoom')}
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rooms.map(room => (
            <Card key={room.id}>
              <CardContent className="p-4">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h3 className="font-semibold text-lg">{room.name}</h3>
                    <Badge variant="outline">{t(`rooms.${room.room_type}`)}</Badge>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => {
                      setEditing(room);
                      setForm({ name: room.name, capacity: String(room.capacity), room_type: room.room_type, floor: room.floor || '', equipment: room.equipment?.join(', ') || '' });
                      setDialogOpen(true);
                    }}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(room.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </div>
                </div>
                <div className="text-sm space-y-1 text-muted-foreground">
                  <p>{t('rooms.capacity')}: <strong className="text-foreground">{room.capacity}</strong></p>
                  {room.floor && <p>{t('rooms.floor')}: {room.floor}</p>}
                  {room.equipment?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {room.equipment.map((eq: string, i: number) => <Badge key={i} variant="secondary" className="text-xs">{eq}</Badge>)}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
          {rooms.length === 0 && <p className="text-muted-foreground col-span-full text-center py-8">{t('common.noData')}</p>}
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>{editing ? t('rooms.editRoom') : t('rooms.addRoom')}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2"><Label>{t('rooms.roomName')} *</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t('rooms.capacity')}</Label><Input type="number" value={form.capacity} onChange={e => setForm({ ...form, capacity: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t('rooms.roomType')}</Label>
                  <Select value={form.room_type} onValueChange={v => setForm({ ...form, room_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{ROOM_TYPES.map(rt => <SelectItem key={rt} value={rt}>{t(`rooms.${rt}`)}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2"><Label>{t('rooms.floor')}</Label><Input value={form.floor} onChange={e => setForm({ ...form, floor: e.target.value })} placeholder="Ground Floor" /></div>
              <div className="space-y-2"><Label>{t('rooms.equipment')}</Label><Input value={form.equipment} onChange={e => setForm({ ...form, equipment: e.target.value })} placeholder="Projector, AC, Whiteboard" /></div>
              <Button onClick={handleSave} className="w-full">{t('common.save')}</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
