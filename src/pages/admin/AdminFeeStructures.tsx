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
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useToast } from '@/hooks/use-toast';
import { IndianRupee, Plus, Trash2, Eye, ChevronDown, Tag } from 'lucide-react';

type BillingType = 'yearly' | 'monthly' | 'monthly_per_subject';

const BILLING_LABELS: Record<BillingType, string> = {
  yearly: 'Yearly / Lump-sum',
  monthly: 'Monthly (Batch Fee)',
  monthly_per_subject: 'Monthly Per Subject',
};

const BILLING_COLORS: Record<BillingType, string> = {
  yearly: 'bg-blue-100 text-blue-800',
  monthly: 'bg-green-100 text-green-800',
  monthly_per_subject: 'bg-purple-100 text-purple-800',
};

export default function AdminFeeStructures() {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const [structures, setStructures] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({
    name: '', course_id: '', batch_id: '',
    billing_type: 'yearly' as BillingType,
    monthly_amount: '',
    duration_months: '12',
  });
  const [components, setComponents] = useState<{ name: string; amount: string }[]>([]);
  const [discountPresets, setDiscountPresets] = useState<{ name: string; discount_type: string; value: string }[]>([]);
  const [viewStructure, setViewStructure] = useState<any>(null);
  const [viewComponents, setViewComponents] = useState<any[]>([]);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    const [strRes, courseRes, batchRes] = await Promise.all([
      supabase.from('fee_structures').select('*, courses(name), batches(name)').is('deleted_at', null).order('created_at', { ascending: false }),
      supabase.from('courses').select('*').is('deleted_at', null).order('name'),
      supabase.from('batches').select('*').eq('is_active', true).order('name'),
    ]);
    setStructures(strRes.data || []);
    setCourses(courseRes.data || []);
    setBatches(batchRes.data || []);
    setLoading(false);
  };

  // Compute total based on billing type
  const computedMonthlyAmount = form.billing_type === 'monthly'
    ? parseFloat(form.monthly_amount) || 0
    : form.billing_type === 'monthly_per_subject'
      ? components.reduce((s, c) => s + (parseFloat(c.amount) || 0), 0)
      : 0;

  const computedTotal = form.billing_type === 'yearly'
    ? components.reduce((s, c) => s + (parseFloat(c.amount) || 0), 0)
    : computedMonthlyAmount * (parseInt(form.duration_months) || 12);

  const save = async () => {
    const billingType = form.billing_type;
    const durationMonths = parseInt(form.duration_months) || 12;
    const monthlyAmt = billingType === 'monthly'
      ? (parseFloat(form.monthly_amount) || 0)
      : billingType === 'monthly_per_subject'
        ? components.reduce((s, c) => s + (parseFloat(c.amount) || 0), 0)
        : 0;

    const payload: any = {
      name: form.name,
      course_id: form.course_id || null,
      batch_id: form.batch_id || null,
      billing_type: billingType,
      monthly_amount: monthlyAmt,
      duration_months: durationMonths,
      total_amount: computedTotal,
    };

    let structureId: string;
    if (editing) {
      const { error } = await supabase.from('fee_structures').update(payload).eq('id', editing.id);
      if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
      structureId = editing.id;
      await supabase.from('fee_components').delete().eq('fee_structure_id', structureId);
    } else {
      const { data, error } = await supabase.from('fee_structures').insert(payload).select().single();
      if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
      structureId = data.id;
    }

    if (components.length > 0) {
      await supabase.from('fee_components').insert(components.map(c => ({ fee_structure_id: structureId, name: c.name, amount: parseFloat(c.amount) || 0 })));
    }

    // Save discount presets
    await supabase.from('fee_discounts' as any).delete().eq('fee_structure_id', structureId);
    if (discountPresets.length > 0) {
      await supabase.from('fee_discounts' as any).insert(discountPresets.map(d => ({
        fee_structure_id: structureId, name: d.name, discount_type: d.discount_type, value: parseFloat(d.value) || 0,
      })));
    }

    toast({ title: t('common.success') });
    resetForm();
    setDialog(false);
    fetchData();
  };

  const resetForm = () => {
    setEditing(null);
    setForm({ name: '', course_id: '', batch_id: '', billing_type: 'yearly', monthly_amount: '', duration_months: '12' });
    setComponents([]);
    setDiscountPresets([]);
  };

  const openEdit = async (s: any) => {
    const [compRes, discRes] = await Promise.all([
      supabase.from('fee_components').select('*').eq('fee_structure_id', s.id),
      supabase.from('fee_discounts' as any).select('*').eq('fee_structure_id', s.id),
    ]);
    setEditing(s);
    setForm({
      name: s.name,
      course_id: s.course_id || '',
      batch_id: s.batch_id || '',
      billing_type: (s as any).billing_type || 'yearly',
      monthly_amount: ((s as any).monthly_amount || 0).toString(),
      duration_months: ((s as any).duration_months || 12).toString(),
    });
    setComponents((compRes.data || []).map((c: any) => ({ name: c.name, amount: c.amount.toString() })));
    setDiscountPresets(((discRes.data as any[]) || []).map((d: any) => ({ name: d.name, discount_type: d.discount_type, value: String(d.value) })));
    setDialog(true);
  };

  const viewDetails = async (structure: any) => {
    const { data } = await supabase.from('fee_components').select('*').eq('fee_structure_id', structure.id);
    setViewComponents(data || []);
    setViewStructure(structure);
  };

  const del = async (id: string) => {
    await supabase.from('fee_structures').update({ deleted_at: new Date().toISOString() }).eq('id', id);
    fetchData();
  };

  const addComponent = () => setComponents([...components, { name: '', amount: '' }]);
  const updateComponent = (i: number, field: string, val: string) => {
    const updated = [...components];
    (updated[i] as any)[field] = val;
    setComponents(updated);
  };
  const removeComponent = (i: number) => setComponents(components.filter((_, idx) => idx !== i));

  const showComponentsSection = form.billing_type === 'yearly' || form.billing_type === 'monthly_per_subject';
  const componentLabel = form.billing_type === 'monthly_per_subject' ? 'Subjects (Monthly Rate Each)' : t('fees.components');
  const componentAmountLabel = form.billing_type === 'monthly_per_subject' ? '₹/month' : t('fees.amount');

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <IndianRupee className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold">{t('fees.structures')}</h1>
          </div>
          <Dialog open={dialog} onOpenChange={(open) => { setDialog(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button onClick={resetForm}>
                <Plus className="h-4 w-4 mr-1" />{t('fees.addStructure')}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
              <DialogHeader><DialogTitle>{editing ? t('common.edit') : t('fees.addStructure')}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                {/* Billing Type Selector */}
                <div>
                  <Label>Billing Type</Label>
                  <Select value={form.billing_type} onValueChange={v => setForm({ ...form, billing_type: v as BillingType })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="yearly">{BILLING_LABELS.yearly}</SelectItem>
                      <SelectItem value="monthly">{BILLING_LABELS.monthly}</SelectItem>
                      <SelectItem value="monthly_per_subject">{BILLING_LABELS.monthly_per_subject}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div><Label>{t('common.name')}</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>

                <div>
                  <Label>{t('students.course')}</Label>
                  <Select value={form.course_id} onValueChange={v => setForm({ ...form, course_id: v })}>
                    <SelectTrigger><SelectValue placeholder={t('common.select')} /></SelectTrigger>
                    <SelectContent>{courses.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>{t('students.batch')}</Label>
                  <Select value={form.batch_id} onValueChange={v => setForm({ ...form, batch_id: v })}>
                    <SelectTrigger><SelectValue placeholder={t('common.select')} /></SelectTrigger>
                    <SelectContent>{batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>

                {/* Monthly amount field for monthly billing */}
                {form.billing_type === 'monthly' && (
                  <div>
                    <Label>Monthly Amount (₹)</Label>
                    <Input type="number" value={form.monthly_amount} onChange={e => setForm({ ...form, monthly_amount: e.target.value })} placeholder="e.g. 1200" />
                  </div>
                )}

                {/* Duration for monthly types */}
                {(form.billing_type === 'monthly' || form.billing_type === 'monthly_per_subject') && (
                  <div>
                    <Label>Duration (Months)</Label>
                    <Input type="number" value={form.duration_months} onChange={e => setForm({ ...form, duration_months: e.target.value })} placeholder="12" />
                  </div>
                )}

                {/* Components section */}
                {showComponentsSection && (
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <Label>{componentLabel}</Label>
                      <Button size="sm" variant="outline" onClick={addComponent}><Plus className="h-3 w-3 mr-1" />{t('common.add')}</Button>
                    </div>
                    {components.map((c, i) => (
                      <div key={i} className="flex gap-2 items-center">
                        <Input placeholder={form.billing_type === 'monthly_per_subject' ? 'Subject name' : t('common.name')} value={c.name} onChange={e => updateComponent(i, 'name', e.target.value)} />
                        <Input placeholder={componentAmountLabel} type="number" value={c.amount} onChange={e => updateComponent(i, 'amount', e.target.value)} className="w-28" />
                        <Button size="sm" variant="ghost" onClick={() => removeComponent(i)}><Trash2 className="h-3 w-3" /></Button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Discount Presets */}
                <Collapsible>
                  <CollapsibleTrigger className="flex items-center gap-2 text-sm font-medium w-full py-1">
                    <Tag className="h-4 w-4" />
                    <span>{language === 'hi' ? 'छूट प्रीसेट' : 'Discount Presets'}</span>
                    <ChevronDown className="h-3 w-3 ml-auto" />
                  </CollapsibleTrigger>
                  <CollapsibleContent className="space-y-2 pt-2">
                    <Button size="sm" variant="outline" onClick={() => setDiscountPresets([...discountPresets, { name: '', discount_type: 'percentage', value: '' }])}>
                      <Plus className="h-3 w-3 mr-1" />{language === 'hi' ? 'छूट जोड़ें' : 'Add Discount'}
                    </Button>
                    {discountPresets.map((d, i) => (
                      <div key={i} className="flex gap-2 items-center">
                        <Input placeholder={language === 'hi' ? 'नाम' : 'Name'} value={d.name} onChange={e => { const u = [...discountPresets]; u[i].name = e.target.value; setDiscountPresets(u); }} className="flex-1" />
                        <Select value={d.discount_type} onValueChange={v => { const u = [...discountPresets]; u[i].discount_type = v; setDiscountPresets(u); }}>
                          <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="percentage">%</SelectItem>
                            <SelectItem value="fixed">₹</SelectItem>
                          </SelectContent>
                        </Select>
                        <Input type="number" placeholder="Value" value={d.value} onChange={e => { const u = [...discountPresets]; u[i].value = e.target.value; setDiscountPresets(u); }} className="w-20" />
                        <Button size="sm" variant="ghost" onClick={() => setDiscountPresets(discountPresets.filter((_, idx) => idx !== i))}><Trash2 className="h-3 w-3" /></Button>
                      </div>
                    ))}
                  </CollapsibleContent>
                </Collapsible>

                <Card className="bg-muted/50">
                  <CardContent className="p-3 space-y-1 text-sm">
                    {(form.billing_type === 'monthly' || form.billing_type === 'monthly_per_subject') && (
                      <div className="flex justify-between">
                        <span>Monthly Amount</span>
                        <span className="font-semibold">₹{computedMonthlyAmount.toLocaleString()}</span>
                      </div>
                    )}
                    {(form.billing_type === 'monthly' || form.billing_type === 'monthly_per_subject') && (
                      <div className="flex justify-between">
                        <span>Duration</span>
                        <span>{form.duration_months || 12} months</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-base border-t pt-1">
                      <span>{t('common.total')}</span>
                      <span>₹{computedTotal.toLocaleString()}</span>
                    </div>
                  </CardContent>
                </Card>

                <Button onClick={save} className="w-full">{t('common.save')}</Button>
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
                  <TableHead>Type</TableHead>
                  <TableHead>{t('students.course')}</TableHead>
                  <TableHead>{t('students.batch')}</TableHead>
                  <TableHead>{t('fees.amount')}</TableHead>
                  <TableHead>{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {structures.map(s => {
                  const bt = ((s as any).billing_type || 'yearly') as BillingType;
                  return (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell>
                        <Badge className={BILLING_COLORS[bt]}>{BILLING_LABELS[bt]}</Badge>
                      </TableCell>
                      <TableCell>{s.courses?.name || '-'}</TableCell>
                      <TableCell>{s.batches?.name || '-'}</TableCell>
                      <TableCell>
                        {bt !== 'yearly' && (
                          <span className="text-xs text-muted-foreground mr-1">₹{((s as any).monthly_amount || 0).toLocaleString()}/mo ×</span>
                        )}
                        ₹{s.total_amount.toLocaleString()}
                      </TableCell>
                      <TableCell className="flex gap-1">
                        <Button size="sm" variant="ghost" onClick={() => viewDetails(s)}><Eye className="h-3 w-3" /></Button>
                        <Button size="sm" variant="ghost" onClick={() => openEdit(s)}>Edit</Button>
                        <Button size="sm" variant="ghost" onClick={() => del(s.id)}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {viewStructure && (
          <Dialog open={!!viewStructure} onOpenChange={() => setViewStructure(null)}>
            <DialogContent>
              <DialogHeader><DialogTitle>{viewStructure.name} - {t('fees.components')}</DialogTitle></DialogHeader>
              <div className="mb-2">
                <Badge className={BILLING_COLORS[((viewStructure as any).billing_type || 'yearly') as BillingType]}>
                  {BILLING_LABELS[((viewStructure as any).billing_type || 'yearly') as BillingType]}
                </Badge>
              </div>
              <Table>
                <TableHeader><TableRow><TableHead>{t('common.name')}</TableHead><TableHead>{t('fees.amount')}</TableHead></TableRow></TableHeader>
                <TableBody>
                  {viewComponents.map(c => (
                    <TableRow key={c.id}><TableCell>{c.name}</TableCell><TableCell>₹{c.amount}</TableCell></TableRow>
                  ))}
                  {((viewStructure as any).billing_type || 'yearly') !== 'yearly' && (
                    <TableRow><TableCell className="font-medium">Monthly Total</TableCell><TableCell className="font-medium">₹{(viewStructure as any).monthly_amount}</TableCell></TableRow>
                  )}
                  <TableRow className="font-bold"><TableCell>{t('common.total')}</TableCell><TableCell>₹{viewStructure.total_amount}</TableCell></TableRow>
                </TableBody>
              </Table>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </DashboardLayout>
  );
}
