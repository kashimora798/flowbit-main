import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  MessageSquare, Send, Copy, ExternalLink, Search, Download, RefreshCw,
  Plus, Edit2, Trash2, Eye, Play, CheckCircle2, Clock, XCircle, AlertTriangle
} from 'lucide-react';
import {
  applyTemplate, buildWhatsAppLink, generateMessagesForBatch,
  logWhatsAppMessage, getInstituteNameForTemplate, createWhatsAppCampaign
} from '@/lib/whatsappReportGenerator';

interface WaTemplate { id: string; name: string; category: string; body: string; is_active: boolean; created_at: string; }
interface GeneratedMsg { studentId: string; studentName: string; fatherName: string; phone: string; messageBody: string; whatsappLink: string; }
interface LogEntry { id: string; recipient_name: string; recipient_phone: string; message_body: string; category: string; status: string; sent_at: string | null; created_at: string; batch_id: string | null; }
interface Campaign { id: string; name: string; status: string; total_messages: number; created_at: string; }

const CATEGORIES = [
  { value: 'attendance', label: 'Attendance' },
  { value: 'fee_reminder', label: 'Fee Reminder' },
  { value: 'test_result', label: 'Test Result' },
  { value: 'admission', label: 'Admission' },
  { value: 'weekly_report', label: 'Weekly Report' },
  { value: 'daily_report', label: 'Daily Report' },
  { value: 'general', label: 'General' },
];

const TEMPLATE_VARIABLES = [
  '{{student_name}}', '{{father_name}}', '{{mother_name}}', '{{batch_name}}',
  '{{attendance_percentage}}', '{{last_test_score}}', '{{total_marks}}', '{{test_name}}',
  '{{fee_due}}', '{{due_date}}', '{{fee_status}}', '{{roll_number}}',
  '{{institute_name}}', '{{date}}', '{{test_summary}}', '{{custom_message}}'
];

const SAMPLE_DATA: Record<string, string> = {
  student_name: 'Rahul Sharma', father_name: 'Suresh Sharma', mother_name: 'Anita Sharma',
  batch_name: 'JEE 2026 Morning', attendance_percentage: '87', last_test_score: '156',
  total_marks: '200', test_name: 'Weekly Test 12', fee_due: '15000', due_date: '15 Mar 2026',
  fee_status: '₹15000 pending', roll_number: 'JEE-042', institute_name: 'Brilliant Academy',
  date: format(new Date(), 'dd MMM yyyy'), test_summary: '156/200', custom_message: 'Your message here'
};

// ─── Send Reports Tab ───
function SendReportsTab() {
  const { user } = useAuth();
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatch, setSelectedBatch] = useState('');
  const [reportType, setReportType] = useState('attendance');
  const [templates, setTemplates] = useState<WaTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [messages, setMessages] = useState<GeneratedMsg[]>([]);
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    supabase.from('batches').select('id, name').eq('is_active', true).then(({ data }) => setBatches(data || []));
    supabase.from('whatsapp_templates').select('*').eq('is_active', true).then(({ data }) => setTemplates((data as any) || []));
  }, []);

  useEffect(() => {
    const match = templates.find(t => t.category === reportType);
    if (match) setSelectedTemplate(match.id);
  }, [reportType, templates]);

  const handleGenerate = async () => {
    if (!selectedBatch || !selectedTemplate) { toast.error('Select batch and template'); return; }
    setGenerating(true);
    try {
      const template = templates.find(t => t.id === selectedTemplate);
      if (!template) return;
      const msgs = await generateMessagesForBatch(selectedBatch, template.body, reportType);
      setMessages(msgs);
      toast.success(`Generated ${msgs.length} messages`);
    } catch (e: any) {
      toast.error(e.message || 'Failed to generate');
    } finally { setGenerating(false); }
  };

  const handleSendOne = async (msg: GeneratedMsg) => {
    window.open(msg.whatsappLink, '_blank');
    await logWhatsAppMessage({
      templateId: selectedTemplate, studentId: msg.studentId, recipientPhone: msg.phone,
      recipientName: msg.studentName, messageBody: msg.messageBody, category: reportType,
      status: 'clicked', sentBy: user?.id, batchId: selectedBatch,
    });
    toast.success(`Opened WhatsApp for ${msg.studentName}`);
  };

  const handleCopyAll = () => {
    const text = messages.map(m => `${m.studentName} (${m.phone}):\n${m.messageBody}`).join('\n\n---\n\n');
    navigator.clipboard.writeText(text);
    toast.success('All messages copied to clipboard');
  };

  const handleRequestApproval = async () => {
    setSending(true);
    try {
      const template = templates.find(t => t.id === selectedTemplate);
      const batch = batches.find(b => b.id === selectedBatch);
      const campaignName = `${batch?.name || 'Manual'} - ${CATEGORIES.find(c => c.value === reportType)?.label} - ${format(new Date(), 'dd MMM HH:mm')}`;
      
      const { campaignId, error: campaignErr } = await createWhatsAppCampaign(campaignName, messages.length, user?.id);
      if (campaignErr || !campaignId) throw new Error('Failed to create campaign');

      for (const msg of messages) {
        await logWhatsAppMessage({
          templateId: selectedTemplate, studentId: msg.studentId, recipientPhone: msg.phone,
          recipientName: msg.studentName, messageBody: msg.messageBody, category: reportType,
          status: 'pending', sentBy: user?.id, batchId: selectedBatch, campaignId
        });
      }
      toast.success(`Created campaign with ${messages.length} messages. Awaiting approval.`);
      setMessages([]);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Send className="h-5 w-5" /> Send Batch Reports</CardTitle>
          <CardDescription>Select a batch and report type to generate personalized WhatsApp messages</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Batch</Label>
              <Select value={selectedBatch} onValueChange={setSelectedBatch}>
                <SelectTrigger><SelectValue placeholder="Select batch" /></SelectTrigger>
                <SelectContent>{batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Report Type</Label>
              <Select value={reportType} onValueChange={setReportType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Template</Label>
              <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
                <SelectTrigger><SelectValue placeholder="Select template" /></SelectTrigger>
                <SelectContent>{templates.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <Button onClick={handleGenerate} disabled={generating} className="gap-2">
            {generating ? <RefreshCw className="h-4 w-4 animate-spin" /> : <MessageSquare className="h-4 w-4" />}
            Generate Messages
          </Button>
        </CardContent>
      </Card>

      {messages.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Generated Messages ({messages.length})</CardTitle>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleCopyAll} className="gap-1"><Copy className="h-4 w-4" /> Copy All</Button>
                <Button size="sm" onClick={handleRequestApproval} disabled={sending} className="gap-1 bg-amber-600 hover:bg-amber-700 text-white"><Clock className="h-4 w-4" /> Request Approval</Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-[500px] overflow-y-auto">
              {messages.map((msg, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-lg border bg-muted/30">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-sm">{msg.studentName}</span>
                      <Badge variant="outline" className="text-xs">{msg.phone}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground whitespace-pre-line">{msg.messageBody}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button size="icon" variant="ghost" onClick={() => { navigator.clipboard.writeText(msg.messageBody); toast.success('Copied'); }}>
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="default" onClick={() => handleSendOne(msg)}>
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ─── Templates Tab ───
function TemplatesTab() {
  const [templates, setTemplates] = useState<WaTemplate[]>([]);
  const [editingTemplate, setEditingTemplate] = useState<WaTemplate | null>(null);
  const [showDialog, setShowDialog] = useState(false);
  const [form, setForm] = useState({ name: '', category: 'general', body: '' });

  const load = async () => {
    const { data } = await supabase.from('whatsapp_templates').select('*').order('created_at');
    setTemplates((data as any) || []);
  };
  useEffect(() => { load(); }, []);

  const handleSave = async () => {
    if (!form.name || !form.body) { toast.error('Name and body required'); return; }
    if (editingTemplate) {
      await supabase.from('whatsapp_templates').update({ name: form.name, category: form.category, body: form.body }).eq('id', editingTemplate.id);
      toast.success('Template updated');
    } else {
      await supabase.from('whatsapp_templates').insert({ name: form.name, category: form.category, body: form.body });
      toast.success('Template created');
    }
    setShowDialog(false);
    setEditingTemplate(null);
    setForm({ name: '', category: 'general', body: '' });
    load();
  };

  const handleDelete = async (id: string) => {
    await supabase.from('whatsapp_templates').delete().eq('id', id);
    toast.success('Template deleted');
    load();
  };

  const handleToggle = async (id: string, active: boolean) => {
    await supabase.from('whatsapp_templates').update({ is_active: !active }).eq('id', id);
    load();
  };

  const openEdit = (t: WaTemplate) => {
    setEditingTemplate(t);
    setForm({ name: t.name, category: t.category, body: t.body });
    setShowDialog(true);
  };

  const openNew = () => {
    setEditingTemplate(null);
    setForm({ name: '', category: 'general', body: '' });
    setShowDialog(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Message Templates</h3>
        <Button onClick={openNew} className="gap-2"><Plus className="h-4 w-4" /> New Template</Button>
      </div>

      <div className="grid gap-4">
        {templates.map(t => (
          <Card key={t.id}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <h4 className="font-medium">{t.name}</h4>
                    <Badge variant={t.is_active ? 'default' : 'secondary'}>{t.is_active ? 'Active' : 'Inactive'}</Badge>
                    <Badge variant="outline">{CATEGORIES.find(c => c.value === t.category)?.label || t.category}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-pre-line bg-muted/50 p-3 rounded">{t.body}</p>
                  <div className="mt-2">
                    <p className="text-xs text-muted-foreground font-medium">Preview with sample data:</p>
                    <p className="text-sm mt-1 p-2 bg-accent/20 rounded">{applyTemplate(t.body, SAMPLE_DATA)}</p>
                  </div>
                </div>
                <div className="flex flex-col gap-1 shrink-0">
                  <Switch checked={t.is_active} onCheckedChange={() => handleToggle(t.id, t.is_active)} />
                  <Button size="icon" variant="ghost" onClick={() => openEdit(t)}><Edit2 className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => handleDelete(t.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingTemplate ? 'Edit Template' : 'New Template'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Template Name</Label>
                <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Fee Reminder" />
              </div>
              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Message Body</Label>
              <Textarea value={form.body} onChange={e => setForm(f => ({ ...f, body: e.target.value }))} rows={5} placeholder="Type your message..." />
            </div>
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Available Variables (click to insert)</Label>
              <div className="flex flex-wrap gap-1">
                {TEMPLATE_VARIABLES.map(v => (
                  <Badge key={v} variant="outline" className="cursor-pointer hover:bg-accent text-xs"
                    onClick={() => setForm(f => ({ ...f, body: f.body + v }))}>
                    {v}
                  </Badge>
                ))}
              </div>
            </div>
            {form.body && (
              <div className="space-y-1">
                <Label className="text-xs">Live Preview:</Label>
                <div className="p-3 bg-muted rounded text-sm whitespace-pre-line">{applyTemplate(form.body, SAMPLE_DATA)}</div>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowDialog(false)}>Cancel</Button>
              <Button onClick={handleSave}>{editingTemplate ? 'Update' : 'Create'}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Automated Alerts Tab ───
function AlertsTab() {
  const [batches, setBatches] = useState<any[]>([]);
  const [templates, setTemplates] = useState<WaTemplate[]>([]);
  const [selectedBatch, setSelectedBatch] = useState('');
  const [running, setRunning] = useState<string | null>(null);
  const { user } = useAuth();

  useEffect(() => {
    supabase.from('batches').select('id, name').eq('is_active', true).then(({ data }) => setBatches(data || []));
    supabase.from('whatsapp_templates').select('*').eq('is_active', true).then(({ data }) => setTemplates((data as any) || []));
  }, []);

  const alerts = [
    { key: 'attendance', title: 'Daily Absence Alert', desc: 'Notify parents when their ward is absent', trigger: 'Triggers when attendance is marked as absent', icon: AlertTriangle },
    { key: 'fee_reminder', title: 'Fee Overdue Reminder', desc: 'Remind parents about pending fee dues', trigger: 'Triggers when installment due date has passed', icon: Clock },
    { key: 'test_result', title: 'Test Score Notification', desc: 'Send test scores to parents after results', trigger: 'Triggers when exam results are released', icon: CheckCircle2 },
    { key: 'weekly_report', title: 'Weekly Attendance Summary', desc: 'Weekly attendance + performance summary', trigger: 'Triggers every Saturday', icon: MessageSquare },
    { key: 'admission', title: 'Admission Confirmation', desc: 'Welcome message on new admission', trigger: 'Triggers when student is enrolled', icon: CheckCircle2 },
  ];

  const handleRunNow = async (alertKey: string) => {
    if (!selectedBatch) { toast.error('Select a batch first'); return; }
    setRunning(alertKey);
    try {
      const template = templates.find(t => t.category === alertKey);
      const msgs = await generateMessagesForBatch(selectedBatch, template.body, alertKey);
      const batch = batches.find(b => b.id === selectedBatch);
      const campaignName = `Auto: ${batch?.name || 'Batch'} - ${alerts.find(a => a.key === alertKey)?.title} - ${format(new Date(), 'dd MMM HH:mm')}`;
      const { campaignId, error: campErr } = await createWhatsAppCampaign(campaignName, msgs.length, user?.id);
      
      if (campErr || !campaignId) throw new Error("Could not create campaign");

      for (const msg of msgs) {
        await logWhatsAppMessage({
          templateId: template.id, studentId: msg.studentId, recipientPhone: msg.phone,
          recipientName: msg.studentName, messageBody: msg.messageBody, category: alertKey,
          status: 'pending', sentBy: user?.id, batchId: selectedBatch, campaignId
        });
      }
      toast.success(`Created campaign with ${msgs.length} messages. Please approve it in the Approvals tab.`);
    } catch (e: any) {
      toast.error(e.message);
    } finally { setRunning(null); }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Automated Alert Configuration</CardTitle>
          <CardDescription>Configure and manually trigger WhatsApp alerts. Select a batch to run alerts.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="max-w-xs mb-6">
            <Label>Target Batch</Label>
            <Select value={selectedBatch} onValueChange={setSelectedBatch}>
              <SelectTrigger><SelectValue placeholder="Select batch" /></SelectTrigger>
              <SelectContent>{batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-4">
            {alerts.map(alert => {
              const template = templates.find(t => t.category === alert.key);
              return (
                <div key={alert.key} className="flex items-center justify-between p-4 rounded-lg border">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-primary/10">
                      <alert.icon className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <h4 className="font-medium">{alert.title}</h4>
                      <p className="text-sm text-muted-foreground">{alert.desc}</p>
                      <p className="text-xs text-muted-foreground mt-1">{alert.trigger}</p>
                      {template ? (
                        <Badge variant="outline" className="mt-1 text-xs">Template: {template.name}</Badge>
                      ) : (
                        <Badge variant="destructive" className="mt-1 text-xs">No template configured</Badge>
                      )}
                    </div>
                  </div>
                  <Button variant="outline" size="sm" className="gap-1" disabled={!template || !selectedBatch || running === alert.key}
                    onClick={() => handleRunNow(alert.key)}>
                    {running === alert.key ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                    Run Now
                  </Button>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Message Log Tab ───
function MessageLogTab() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [batches, setBatches] = useState<any[]>([]);
  const [filterBatch, setFilterBatch] = useState('all');

  const load = async () => {
    let q = supabase.from('whatsapp_log').select('*').order('created_at', { ascending: false }).limit(500);
    if (filterCategory !== 'all') q = q.eq('category', filterCategory);
    if (filterStatus !== 'all') q = q.eq('status', filterStatus);
    if (filterBatch !== 'all') q = q.eq('batch_id', filterBatch);
    const { data } = await q;
    setLogs((data as any) || []);
  };

  useEffect(() => { load(); }, [filterCategory, filterStatus, filterBatch]);
  useEffect(() => {
    supabase.from('batches').select('id, name').then(({ data }) => setBatches(data || []));
  }, []);

  const filtered = logs.filter(l =>
    !search || l.recipient_name.toLowerCase().includes(search.toLowerCase()) || l.recipient_phone.includes(search)
  );

  const exportCSV = () => {
    const header = 'Name,Phone,Category,Status,Message,Sent At,Created At\n';
    const rows = filtered.map(l =>
      `"${l.recipient_name}","${l.recipient_phone}","${l.category}","${l.status}","${l.message_body.replace(/"/g, '""')}","${l.sent_at || ''}","${l.created_at}"`
    ).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `whatsapp_log_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  const statusIcon = (status: string) => {
    switch (status) {
      case 'clicked': case 'sent': return <CheckCircle2 className="h-4 w-4 text-primary" />;
      case 'pending': return <Clock className="h-4 w-4 text-muted-foreground" />;
      case 'failed': return <XCircle className="h-4 w-4 text-destructive" />;
      default: return <Clock className="h-4 w-4" />;
    }
  };

  const handleResend = (log: LogEntry) => {
    const link = buildWhatsAppLink(log.recipient_phone, log.message_body);
    window.open(link, '_blank');
    toast.success(`Reopened WhatsApp for ${log.recipient_name}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search by name or phone..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={filterCategory} onValueChange={setFilterCategory}>
          <SelectTrigger className="w-[150px]"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[130px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="clicked">Clicked</SelectItem>
            <SelectItem value="sent">Sent</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterBatch} onValueChange={setFilterBatch}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Batch" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Batches</SelectItem>
            {batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={exportCSV} className="gap-1"><Download className="h-4 w-4" /> Export CSV</Button>
        <Button variant="outline" size="sm" onClick={load} className="gap-1"><RefreshCw className="h-4 w-4" /> Refresh</Button>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Recipient</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Message</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">No messages logged yet</TableCell></TableRow>
              ) : filtered.map(log => (
                <TableRow key={log.id}>
                  <TableCell className="font-medium">{log.recipient_name}</TableCell>
                  <TableCell className="text-sm">{log.recipient_phone}</TableCell>
                  <TableCell><Badge variant="outline" className="text-xs">{log.category}</Badge></TableCell>
                  <TableCell><div className="flex items-center gap-1">{statusIcon(log.status)}<span className="text-xs capitalize">{log.status}</span></div></TableCell>
                  <TableCell className="max-w-[200px] truncate text-xs text-muted-foreground">{log.message_body}</TableCell>
                  <TableCell className="text-xs">{format(new Date(log.created_at), 'dd MMM, HH:mm')}</TableCell>
                  <TableCell>
                    <Button size="icon" variant="ghost" onClick={() => handleResend(log)} title="Resend">
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Approvals Tab ───
function ApprovalsTab() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const load = async () => {
    const { data } = await supabase.from('whatsapp_campaigns')
      .select('id, name, status, total_messages, created_at')
      .order('created_at', { ascending: false })
      .limit(50);
    setCampaigns((data as any) || []);
  };

  useEffect(() => { load(); }, []);

  const handleApprove = async (id: string) => {
    setLoadingId(id);
    try {
      await supabase.from('whatsapp_campaigns').update({ status: 'approved' }).eq('id', id);
      toast.success('Campaign approved! It will be sent shortly.');
      
      // Call the edge function manually for this implementation (simulate cron/trigger)
      const { data: { session } } = await supabase.auth.getSession();
      fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/whatsapp-send-campaign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token}`
        },
        body: JSON.stringify({ campaign_id: id })
      }).catch(console.error); // Send and forget

      load();
    } catch (e: any) {
      toast.error('Failed to approve');
    } finally {
      setLoadingId(null);
    }
  };

  const handleCancel = async (id: string) => {
    setLoadingId(id);
    await supabase.from('whatsapp_campaigns').update({ status: 'failed' }).eq('id', id);
    toast.success('Campaign cancelled');
    load();
    setLoadingId(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Message Campaigns</h3>
        <Button variant="outline" size="sm" onClick={load} className="gap-1"><RefreshCw className="h-4 w-4" /> Refresh</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Campaign Name</TableHead>
                <TableHead>Messages</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {campaigns.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">No campaigns found</TableCell></TableRow>
              ) : campaigns.map(c => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell>{c.total_messages}</TableCell>
                  <TableCell>
                    <Badge variant={c.status === 'pending_approval' ? 'secondary' : c.status === 'completed' || c.status === 'approved' ? 'default' : 'destructive'}>
                      {String(c.status).replace('_', ' ')}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">{format(new Date(c.created_at), 'dd MMM, HH:mm')}</TableCell>
                  <TableCell>
                    {c.status === 'pending_approval' && (
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => handleApprove(c.id)} disabled={loadingId === c.id} className="bg-green-600 hover:bg-green-700 text-white">Approve & Send</Button>
                        <Button size="sm" variant="destructive" onClick={() => handleCancel(c.id)} disabled={loadingId === c.id}>Cancel</Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Main Page ───
export default function AdminWhatsApp() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><MessageSquare className="h-7 w-7 text-primary" /> WhatsApp Reports</h1>
          <p className="text-muted-foreground">Send batch-wise reports, manage templates, configure alerts, and view message history</p>
        </div>

        <Tabs defaultValue="send" className="space-y-4">
          <TabsList className="grid grid-cols-5 w-full max-w-3xl">
            <TabsTrigger value="send">Send Reports</TabsTrigger>
            <TabsTrigger value="approvals">Approvals</TabsTrigger>
            <TabsTrigger value="templates">Templates</TabsTrigger>
            <TabsTrigger value="alerts">Alerts</TabsTrigger>
            <TabsTrigger value="log">Message Log</TabsTrigger>
          </TabsList>

          <TabsContent value="send"><SendReportsTab /></TabsContent>
          <TabsContent value="approvals"><ApprovalsTab /></TabsContent>
          <TabsContent value="templates"><TemplatesTab /></TabsContent>
          <TabsContent value="alerts"><AlertsTab /></TabsContent>
          <TabsContent value="log"><MessageLogTab /></TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
