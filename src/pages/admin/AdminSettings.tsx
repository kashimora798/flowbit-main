import { useState, useEffect, useRef } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { Settings, Plus, Pencil, Trash2, Globe, Image, Upload, Loader2, Palette, BarChart3, Share2, Star } from 'lucide-react';

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_LABELS_HI: Record<string, string> = { Mon: 'सोम', Tue: 'मंगल', Wed: 'बुध', Thu: 'गुरु', Fri: 'शुक्र', Sat: 'शनि', Sun: 'रवि' };

type HeroSlide = {
  id: string; title: string; subtitle: string | null; button_text: string | null;
  button_link: string | null; image_url: string | null; display_order: number;
  is_active: boolean; created_at: string; updated_at: string;
};

type Testimonial = {
  id: string; name: string; exam: string | null; result: string | null;
  quote: string; display_order: number; is_active: boolean;
};

const emptySlideForm = { title: '', subtitle: '', button_text: 'Register Now', button_link: '/register', image_url: '', display_order: 0, is_active: true };
const emptyTestimonialForm = { name: '', exam: '', result: '', quote: '', display_order: 0, is_active: true };

export default function AdminSettings() {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const [settings, setSettings] = useState<any>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [sessionDialog, setSessionDialog] = useState(false);
  const [editingSession, setEditingSession] = useState<any>(null);
  const [sessionForm, setSessionForm] = useState({ name: '', start_date: '', end_date: '', is_current: false });

  // Hero slides state
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>([]);
  const [slideDialog, setSlideDialog] = useState(false);
  const [editingSlide, setEditingSlide] = useState<HeroSlide | null>(null);
  const [slideForm, setSlideForm] = useState(emptySlideForm);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);

  // About Us state
  const [aboutForm, setAboutForm] = useState({ about_vision: '', about_mission: '', about_story: '' });
  const [savingAbout, setSavingAbout] = useState(false);

  // Branding state
  const [brandingForm, setBrandingForm] = useState({ tagline: '', description: '', logo_url: '', favicon_url: '' });
  const [savingBranding, setSavingBranding] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingFavicon, setUploadingFavicon] = useState(false);

  // Colors state
  const [colorsForm, setColorsForm] = useState({ color_primary: '', color_secondary: '', color_accent: '' });
  const [savingColors, setSavingColors] = useState(false);

  // Stats state
  const [statsForm, setStatsForm] = useState<{ value: number; label: string; suffix: string }[]>([
    { value: 2500, label: 'Students Enrolled', suffix: '+' },
    { value: 15, label: 'Courses Offered', suffix: '+' },
    { value: 50, label: 'Expert Faculty', suffix: '+' },
    { value: 95, label: 'Success Rate', suffix: '%' },
  ]);
  const [savingStats, setSavingStats] = useState(false);

  // Social links state
  const [socialForm, setSocialForm] = useState({
    facebook_url: '', instagram_url: '', youtube_url: '',
    twitter_url: '', linkedin_url: '', telegram_url: '',
  });
  const [savingSocial, setSavingSocial] = useState(false);

  // Testimonials state
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [testimonialDialog, setTestimonialDialog] = useState(false);
  const [editingTestimonial, setEditingTestimonial] = useState<Testimonial | null>(null);
  const [testimonialForm, setTestimonialForm] = useState(emptyTestimonialForm);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    const [settingsRes, sessionsRes, slidesRes, testimonialsRes] = await Promise.all([
      supabase.from('institute_settings').select('*').limit(1).maybeSingle(),
      supabase.from('academic_sessions').select('*').order('start_date', { ascending: false }),
      supabase.from('hero_slides' as any).select('*').order('display_order', { ascending: true }),
      supabase.from('testimonials' as any).select('*').order('display_order', { ascending: true }),
    ]);
    const s = settingsRes.data as any;
    setSettings(s);
    setSessions(sessionsRes.data || []);
    setHeroSlides((slidesRes.data as any[]) || []);
    setTestimonials((testimonialsRes.data as any[]) || []);
    if (s) {
      setAboutForm({ about_vision: s.about_vision || '', about_mission: s.about_mission || '', about_story: s.about_story || '' });
      setBrandingForm({ tagline: s.tagline || '', description: s.description || '', logo_url: s.logo_url || '', favicon_url: s.favicon_url || '' });
      setColorsForm({ color_primary: s.color_primary || '#3b82f6', color_secondary: s.color_secondary || '#6366f1', color_accent: s.color_accent || '#f59e0b' });
      setSocialForm({
        facebook_url: s.facebook_url || '', instagram_url: s.instagram_url || '', youtube_url: s.youtube_url || '',
        twitter_url: s.twitter_url || '', linkedin_url: s.linkedin_url || '', telegram_url: s.telegram_url || '',
      });
      const rawStats = s.about_stats;
      if (Array.isArray(rawStats) && rawStats.length >= 4) {
        setStatsForm(rawStats as any);
      }
    }
    setLoading(false);
  };

  const saveSettings = async () => {
    if (!settings) return;
    const { id, created_at, updated_at, ...data } = settings;
    const { error } = await supabase.from('institute_settings').update(data).eq('id', id);
    if (error) toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
    else toast({ title: t('common.success'), description: t('settings.saved') });
  };

  const saveSession = async () => {
    if (editingSession) {
      const { error } = await supabase.from('academic_sessions').update(sessionForm).eq('id', editingSession.id);
      if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
    } else {
      const { error } = await supabase.from('academic_sessions').insert(sessionForm);
      if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
    }
    toast({ title: t('common.success') });
    setSessionDialog(false); setEditingSession(null);
    setSessionForm({ name: '', start_date: '', end_date: '', is_current: false });
    fetchData();
  };

  const setCurrentSession = async (id: string) => {
    await supabase.from('academic_sessions').update({ is_current: false }).neq('id', id);
    await supabase.from('academic_sessions').update({ is_current: true }).eq('id', id);
    fetchData(); toast({ title: t('common.success') });
  };

  const deleteSession = async (id: string) => { await supabase.from('academic_sessions').delete().eq('id', id); fetchData(); };

  const toggleWorkingDay = (day: string) => {
    const current = settings?.working_days || [];
    const updated = current.includes(day) ? current.filter((d: string) => d !== day) : [...current, day];
    setSettings({ ...settings, working_days: updated });
  };

  // Generic image upload
  const uploadImage = async (file: File, bucket: string, prefix: string): Promise<string | null> => {
    if (!file.type.startsWith('image/')) { toast({ title: 'Invalid file', description: 'Please upload an image', variant: 'destructive' }); return null; }
    if (file.size > 5 * 1024 * 1024) { toast({ title: 'File too large', description: 'Max 5MB', variant: 'destructive' }); return null; }
    const ext = file.name.split('.').pop();
    const fileName = `${prefix}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from(bucket).upload(fileName, file, { upsert: true });
    if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return null; }
    const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(fileName);
    return urlData.publicUrl;
  };

  const handleImageUpload = async (file: File) => {
    setUploading(true);
    const url = await uploadImage(file, 'hero-images', 'slide');
    if (url) setSlideForm({ ...slideForm, image_url: url });
    setUploading(false);
  };

  const handleLogoUpload = async (file: File) => {
    setUploadingLogo(true);
    const url = await uploadImage(file, 'hero-images', 'logo');
    if (url) setBrandingForm({ ...brandingForm, logo_url: url });
    setUploadingLogo(false);
  };

  const handleFaviconUpload = async (file: File) => {
    setUploadingFavicon(true);
    const url = await uploadImage(file, 'hero-images', 'favicon');
    if (url) setBrandingForm({ ...brandingForm, favicon_url: url });
    setUploadingFavicon(false);
  };

  // Hero slide CRUD
  const saveSlide = async () => {
    const payload = {
      title: slideForm.title, subtitle: slideForm.subtitle || null,
      button_text: slideForm.button_text || 'Register Now', button_link: slideForm.button_link || '/register',
      image_url: slideForm.image_url || null, display_order: slideForm.display_order, is_active: slideForm.is_active,
    };
    if (editingSlide) {
      const { error } = await supabase.from('hero_slides' as any).update(payload).eq('id', editingSlide.id);
      if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
    } else {
      const { error } = await supabase.from('hero_slides' as any).insert(payload);
      if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
    }
    toast({ title: t('common.success') });
    setSlideDialog(false); setEditingSlide(null); setSlideForm(emptySlideForm); fetchData();
  };

  const deleteSlide = async (id: string) => { await supabase.from('hero_slides' as any).delete().eq('id', id); fetchData(); toast({ title: t('common.success') }); };
  const toggleSlideActive = async (slide: HeroSlide) => { await supabase.from('hero_slides' as any).update({ is_active: !slide.is_active }).eq('id', slide.id); fetchData(); };

  // Save About Us
  const saveAbout = async () => {
    if (!settings?.id) return;
    setSavingAbout(true);
    const { error } = await supabase.from('institute_settings').update({
      about_vision: aboutForm.about_vision || null, about_mission: aboutForm.about_mission || null, about_story: aboutForm.about_story || null,
    } as any).eq('id', settings.id);
    setSavingAbout(false);
    if (error) toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
    else toast({ title: t('common.success'), description: 'About Us content saved!' });
  };

  // Save Branding
  const saveBranding = async () => {
    if (!settings?.id) return;
    setSavingBranding(true);
    const { error } = await supabase.from('institute_settings').update({
      tagline: brandingForm.tagline || null, description: brandingForm.description || null,
      logo_url: brandingForm.logo_url || null, favicon_url: brandingForm.favicon_url || null,
    } as any).eq('id', settings.id);
    setSavingBranding(false);
    if (error) toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
    else toast({ title: t('common.success'), description: 'Branding saved!' });
  };

  // Save Colors
  const saveColors = async () => {
    if (!settings?.id) return;
    setSavingColors(true);
    const { error } = await supabase.from('institute_settings').update({
      color_primary: colorsForm.color_primary || null, color_secondary: colorsForm.color_secondary || null, color_accent: colorsForm.color_accent || null,
    } as any).eq('id', settings.id);
    setSavingColors(false);
    if (error) {
      toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
    } else {
      // Invalidate cache so ThemeApplier picks up changes
      const { invalidateInstituteSettingsCache } = await import('@/hooks/useInstituteSettings');
      invalidateInstituteSettingsCache();
      toast({ title: t('common.success'), description: 'Colors saved! Refresh to see changes everywhere.' });
      // Apply immediately
      window.location.reload();
    }
  };

  // Save Stats
  const saveStats = async () => {
    if (!settings?.id) return;
    setSavingStats(true);
    const { error } = await supabase.from('institute_settings').update({ about_stats: statsForm } as any).eq('id', settings.id);
    setSavingStats(false);
    if (error) toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
    else toast({ title: t('common.success'), description: 'Stats saved!' });
  };

  // Save Social
  const saveSocial = async () => {
    if (!settings?.id) return;
    setSavingSocial(true);
    const { error } = await supabase.from('institute_settings').update(socialForm as any).eq('id', settings.id);
    setSavingSocial(false);
    if (error) toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
    else toast({ title: t('common.success'), description: 'Social links saved!' });
  };

  // Testimonial CRUD
  const saveTestimonial = async () => {
    const payload = {
      name: testimonialForm.name, exam: testimonialForm.exam || null, result: testimonialForm.result || null,
      quote: testimonialForm.quote, display_order: testimonialForm.display_order, is_active: testimonialForm.is_active,
    };
    if (editingTestimonial) {
      const { error } = await supabase.from('testimonials' as any).update(payload).eq('id', editingTestimonial.id);
      if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
    } else {
      const { error } = await supabase.from('testimonials' as any).insert(payload);
      if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
    }
    toast({ title: t('common.success') });
    setTestimonialDialog(false); setEditingTestimonial(null); setTestimonialForm(emptyTestimonialForm); fetchData();
  };

  const deleteTestimonial = async (id: string) => { await supabase.from('testimonials' as any).delete().eq('id', id); fetchData(); toast({ title: t('common.success') }); };

  if (loading) return (
    <DashboardLayout>
      <div className="space-y-6">
        <Skeleton className="h-8 w-40" />
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
        </div>
      </div>
    </DashboardLayout>
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <Settings className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">{t('settings.title')}</h1>
        </div>

        <Tabs defaultValue="institute">
          <TabsList className="flex-wrap">
            <TabsTrigger value="institute">{t('settings.institute')}</TabsTrigger>
            <TabsTrigger value="operations">{language === 'hi' ? 'संचालन' : 'Operations'}</TabsTrigger>
            <TabsTrigger value="sessions">{t('settings.sessions')}</TabsTrigger>
            <TabsTrigger value="website" className="gap-1"><Globe className="h-3.5 w-3.5" />{language === 'hi' ? 'वेबसाइट' : 'Website'}</TabsTrigger>
          </TabsList>

          {/* ===== INSTITUTE TAB ===== */}
          <TabsContent value="institute" className="space-y-4">
            <Card>
              <CardHeader><CardTitle>{t('settings.instituteProfile')}</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { key: 'name', label: t('settings.instituteName') },
                  { key: 'email', label: t('common.email') },
                  { key: 'phone', label: t('common.phone') },
                  { key: 'website', label: t('settings.website') },
                  { key: 'address', label: t('settings.address') },
                  { key: 'city', label: t('settings.city') },
                  { key: 'state', label: t('settings.state') },
                  { key: 'pincode', label: t('settings.pincode') },
                  { key: 'gst_number', label: t('settings.gst') },
                  { key: 'pan_number', label: t('settings.pan') },
                  { key: 'receipt_prefix', label: t('settings.receiptPrefix') },
                ].map(field => (
                  <div key={field.key} className="space-y-1">
                    <Label>{field.label}</Label>
                    <Input value={settings?.[field.key] || ''} onChange={e => setSettings({ ...settings, [field.key]: e.target.value })} />
                  </div>
                ))}
                <div className="space-y-1">
                  <Label>{language === 'hi' ? 'GST प्रतिशत (%)' : 'GST Percentage (%)'}</Label>
                  <Input type="number" min="0" max="100" step="0.01" placeholder="e.g. 18" value={settings?.gst_percentage ?? ''} onChange={e => setSettings({ ...settings, gst_percentage: e.target.value ? parseFloat(e.target.value) : null })} />
                  <p className="text-xs text-muted-foreground">{language === 'hi' ? 'रसीद पर GST दिखाने के लिए सेट करें' : 'Set to show GST breakdown on receipts'}</p>
                </div>
                <div className="space-y-1">
                  <Label>{language === 'hi' ? 'मुद्रा चिह्न' : 'Currency Symbol'}</Label>
                  <Input value={settings?.currency_symbol || '₹'} onChange={e => setSettings({ ...settings, currency_symbol: e.target.value })} placeholder="₹" />
                </div>
                <div className="col-span-full"><Button onClick={saveSettings}>{t('common.save')}</Button></div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ===== OPERATIONS TAB ===== */}
          <TabsContent value="operations" className="space-y-4">
            <Card>
              <CardHeader><CardTitle>{language === 'hi' ? 'कार्य दिवस' : 'Working Days'}</CardTitle></CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-3">
                  {ALL_DAYS.map(day => (
                    <label key={day} className="flex items-center gap-2 cursor-pointer">
                      <Checkbox checked={(settings?.working_days || []).includes(day)} onCheckedChange={() => toggleWorkingDay(day)} />
                      <span className="text-sm">{language === 'hi' ? DAY_LABELS_HI[day] : day}</span>
                    </label>
                  ))}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>{language === 'hi' ? 'कार्य समय' : 'Working Hours'}</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>{language === 'hi' ? 'शुरू' : 'Start Time'}</Label>
                  <Input type="time" value={settings?.working_hours_start || '08:00'} onChange={e => setSettings({ ...settings, working_hours_start: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label>{language === 'hi' ? 'समाप्त' : 'End Time'}</Label>
                  <Input type="time" value={settings?.working_hours_end || '18:00'} onChange={e => setSettings({ ...settings, working_hours_end: e.target.value })} />
                </div>
              </CardContent>
            </Card>
            <Button onClick={saveSettings}>{t('common.save')}</Button>
          </TabsContent>

          {/* ===== SESSIONS TAB ===== */}
          <TabsContent value="sessions" className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-semibold">{t('settings.academicSessions')}</h2>
              <Dialog open={sessionDialog} onOpenChange={setSessionDialog}>
                <DialogTrigger asChild>
                  <Button size="sm" onClick={() => { setEditingSession(null); setSessionForm({ name: '', start_date: '', end_date: '', is_current: false }); }}>
                    <Plus className="h-4 w-4 mr-1" />{t('settings.addSession')}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>{editingSession ? t('settings.editSession') : t('settings.addSession')}</DialogTitle></DialogHeader>
                  <div className="space-y-3">
                    <div><Label>{t('common.name')}</Label><Input value={sessionForm.name} onChange={e => setSessionForm({ ...sessionForm, name: e.target.value })} /></div>
                    <div><Label>{t('batches.startDate')}</Label><Input type="date" value={sessionForm.start_date} onChange={e => setSessionForm({ ...sessionForm, start_date: e.target.value })} /></div>
                    <div><Label>{t('batches.endDate')}</Label><Input type="date" value={sessionForm.end_date} onChange={e => setSessionForm({ ...sessionForm, end_date: e.target.value })} /></div>
                    <Button onClick={saveSession}>{t('common.save')}</Button>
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
                      <TableHead>{t('batches.startDate')}</TableHead>
                      <TableHead>{t('batches.endDate')}</TableHead>
                      <TableHead>{t('common.status')}</TableHead>
                      <TableHead>{t('common.actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sessions.map(s => (
                      <TableRow key={s.id}>
                        <TableCell>{s.name}</TableCell>
                        <TableCell>{s.start_date}</TableCell>
                        <TableCell>{s.end_date}</TableCell>
                        <TableCell>{s.is_current ? <Badge>{t('settings.current')}</Badge> : <Badge variant="outline">{t('common.inactive')}</Badge>}</TableCell>
                        <TableCell className="flex gap-1">
                          {!s.is_current && <Button size="sm" variant="outline" onClick={() => setCurrentSession(s.id)}>{t('settings.setCurrent')}</Button>}
                          <Button size="sm" variant="ghost" onClick={() => { setEditingSession(s); setSessionForm({ name: s.name, start_date: s.start_date, end_date: s.end_date, is_current: s.is_current }); setSessionDialog(true); }}><Pencil className="h-3 w-3" /></Button>
                          <Button size="sm" variant="ghost" onClick={() => deleteSession(s.id)}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ===== WEBSITE TAB ===== */}
          <TabsContent value="website" className="space-y-6">

            {/* --- BRANDING --- */}
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Image className="h-5 w-5 text-primary" /> Branding</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Tagline</Label>
                    <Input value={brandingForm.tagline} onChange={e => setBrandingForm({ ...brandingForm, tagline: e.target.value })} placeholder="Learn. Grow. Succeed." />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Description</Label>
                    <Textarea value={brandingForm.description} onChange={e => setBrandingForm({ ...brandingForm, description: e.target.value })} placeholder="Brief institute description..." rows={2} />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Logo</Label>
                    <div className="flex gap-2 items-center">
                      {brandingForm.logo_url && <img src={brandingForm.logo_url} alt="Logo" className="h-12 w-12 rounded object-cover border" />}
                      <input ref={logoInputRef} type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleLogoUpload(f); e.target.value = ''; }} />
                      <Button type="button" variant="outline" size="sm" disabled={uploadingLogo} onClick={() => logoInputRef.current?.click()}>
                        {uploadingLogo ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Upload className="h-4 w-4 mr-1" />} Upload Logo
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Favicon</Label>
                    <div className="flex gap-2 items-center">
                      {brandingForm.favicon_url && <img src={brandingForm.favicon_url} alt="Favicon" className="h-8 w-8 rounded object-cover border" />}
                      <input ref={faviconInputRef} type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleFaviconUpload(f); e.target.value = ''; }} />
                      <Button type="button" variant="outline" size="sm" disabled={uploadingFavicon} onClick={() => faviconInputRef.current?.click()}>
                        {uploadingFavicon ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Upload className="h-4 w-4 mr-1" />} Upload Favicon
                      </Button>
                    </div>
                  </div>
                </div>
                <Button onClick={saveBranding} disabled={savingBranding}>
                  {savingBranding ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Saving...</> : 'Save Branding'}
                </Button>
              </CardContent>
            </Card>

            {/* --- THEME COLORS --- */}
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Palette className="h-5 w-5 text-primary" /> Theme Colors</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  {(['color_primary', 'color_secondary', 'color_accent'] as const).map(key => (
                    <div key={key} className="space-y-1.5">
                      <Label className="capitalize">{key.replace('color_', '')}</Label>
                      <div className="flex gap-2 items-center">
                        <input type="color" value={colorsForm[key]} onChange={e => setColorsForm({ ...colorsForm, [key]: e.target.value })} className="h-10 w-10 rounded border cursor-pointer" />
                        <Input value={colorsForm[key]} onChange={e => setColorsForm({ ...colorsForm, [key]: e.target.value })} className="flex-1" />
                      </div>
                    </div>
                  ))}
                </div>
                <Button onClick={saveColors} disabled={savingColors}>
                  {savingColors ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Saving...</> : 'Save Colors'}
                </Button>
              </CardContent>
            </Card>

            {/* --- HOMEPAGE STATS --- */}
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5 text-primary" /> Homepage Stats Bar</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">Edit the stats shown on the homepage stats bar.</p>
                {statsForm.map((stat, i) => (
                  <div key={i} className="grid grid-cols-3 gap-3">
                    <div className="space-y-1"><Label>Value</Label><Input type="number" value={stat.value} onChange={e => { const u = [...statsForm]; u[i] = { ...u[i], value: parseInt(e.target.value) || 0 }; setStatsForm(u); }} /></div>
                    <div className="space-y-1"><Label>Label</Label><Input value={stat.label} onChange={e => { const u = [...statsForm]; u[i] = { ...u[i], label: e.target.value }; setStatsForm(u); }} /></div>
                    <div className="space-y-1"><Label>Suffix</Label><Input value={stat.suffix} onChange={e => { const u = [...statsForm]; u[i] = { ...u[i], suffix: e.target.value }; setStatsForm(u); }} placeholder="+ or %" /></div>
                  </div>
                ))}
                <Button onClick={saveStats} disabled={savingStats}>
                  {savingStats ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Saving...</> : 'Save Stats'}
                </Button>
              </CardContent>
            </Card>

            {/* --- SOCIAL LINKS --- */}
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Share2 className="h-5 w-5 text-primary" /> Social Links</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Object.entries(socialForm).map(([key, val]) => (
                    <div key={key} className="space-y-1">
                      <Label className="capitalize">{key.replace('_url', '').replace('_', ' ')}</Label>
                      <Input value={val} onChange={e => setSocialForm({ ...socialForm, [key]: e.target.value })} placeholder={`https://${key.split('_')[0]}.com/...`} />
                    </div>
                  ))}
                </div>
                <Button onClick={saveSocial} disabled={savingSocial}>
                  {savingSocial ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Saving...</> : 'Save Social Links'}
                </Button>
              </CardContent>
            </Card>

            {/* --- TESTIMONIALS --- */}
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-lg font-semibold flex items-center gap-2"><Star className="h-5 w-5 text-primary" /> Testimonials / Achievers</h2>
                <p className="text-sm text-muted-foreground">Manage success stories shown on the homepage</p>
              </div>
              <Dialog open={testimonialDialog} onOpenChange={(open) => { setTestimonialDialog(open); if (!open) { setEditingTestimonial(null); setTestimonialForm(emptyTestimonialForm); } }}>
                <DialogTrigger asChild>
                  <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Add Testimonial</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>{editingTestimonial ? 'Edit Testimonial' : 'New Testimonial'}</DialogTitle></DialogHeader>
                  <div className="space-y-3">
                    <div><Label>Name *</Label><Input value={testimonialForm.name} onChange={e => setTestimonialForm({ ...testimonialForm, name: e.target.value })} placeholder="Student name" /></div>
                    <div className="grid grid-cols-2 gap-3">
                      <div><Label>Exam</Label><Input value={testimonialForm.exam} onChange={e => setTestimonialForm({ ...testimonialForm, exam: e.target.value })} placeholder="e.g. JEE Advanced" /></div>
                      <div><Label>Result</Label><Input value={testimonialForm.result} onChange={e => setTestimonialForm({ ...testimonialForm, result: e.target.value })} placeholder="e.g. AIR 342" /></div>
                    </div>
                    <div><Label>Quote *</Label><Textarea value={testimonialForm.quote} onChange={e => setTestimonialForm({ ...testimonialForm, quote: e.target.value })} rows={3} placeholder="Their success story..." /></div>
                    <div className="grid grid-cols-2 gap-3">
                      <div><Label>Order</Label><Input type="number" value={testimonialForm.display_order} onChange={e => setTestimonialForm({ ...testimonialForm, display_order: parseInt(e.target.value) || 0 })} /></div>
                      <div className="flex items-center gap-2 pt-6">
                        <Switch checked={testimonialForm.is_active} onCheckedChange={v => setTestimonialForm({ ...testimonialForm, is_active: v })} />
                        <Label>Active</Label>
                      </div>
                    </div>
                    <Button onClick={saveTestimonial} disabled={!testimonialForm.name || !testimonialForm.quote} className="w-full">{t('common.save')}</Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {testimonials.length === 0 ? (
              <Card><CardContent className="p-8 text-center text-muted-foreground"><Star className="mx-auto h-10 w-10 mb-3 opacity-40" /><p>No testimonials yet. Add one!</p></CardContent></Card>
            ) : (
              <Card>
                <CardContent className="p-0 overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>#</TableHead><TableHead>Name</TableHead><TableHead>Exam</TableHead><TableHead>Result</TableHead><TableHead>Active</TableHead><TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {testimonials.map(t => (
                        <TableRow key={t.id}>
                          <TableCell className="font-mono text-sm">{t.display_order}</TableCell>
                          <TableCell className="font-medium">{t.name}</TableCell>
                          <TableCell>{t.exam || '-'}</TableCell>
                          <TableCell>{t.result || '-'}</TableCell>
                          <TableCell><Badge variant={t.is_active ? 'default' : 'outline'}>{t.is_active ? 'Yes' : 'No'}</Badge></TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button size="sm" variant="ghost" onClick={() => {
                                setEditingTestimonial(t);
                                setTestimonialForm({ name: t.name, exam: t.exam || '', result: t.result || '', quote: t.quote, display_order: t.display_order, is_active: t.is_active });
                                setTestimonialDialog(true);
                              }}><Pencil className="h-3 w-3" /></Button>
                              <Button size="sm" variant="ghost" onClick={() => deleteTestimonial(t.id)}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}

            {/* --- HERO SLIDER --- */}
            <div className="flex justify-between items-center pt-4 border-t">
              <div>
                <h2 className="text-lg font-semibold flex items-center gap-2"><Image className="h-5 w-5 text-primary" /> Hero Slider</h2>
                <p className="text-sm text-muted-foreground">Manage slides shown in the website hero section</p>
              </div>
              <Dialog open={slideDialog} onOpenChange={(open) => { setSlideDialog(open); if (!open) { setEditingSlide(null); setSlideForm(emptySlideForm); } }}>
                <DialogTrigger asChild>
                  <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Add Slide</Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg">
                  <DialogHeader><DialogTitle>{editingSlide ? 'Edit Slide' : 'New Slide'}</DialogTitle></DialogHeader>
                  <div className="space-y-3">
                    <div><Label>Title *</Label><Input value={slideForm.title} onChange={e => setSlideForm({ ...slideForm, title: e.target.value })} placeholder="e.g. Shape Your Future With Us" /></div>
                    <div><Label>Subtitle</Label><Textarea value={slideForm.subtitle} onChange={e => setSlideForm({ ...slideForm, subtitle: e.target.value })} placeholder="Brief description..." rows={2} /></div>
                    <div className="space-y-2">
                      <Label>Hero Image</Label>
                      <div className="flex gap-2">
                        <Input value={slideForm.image_url} onChange={e => setSlideForm({ ...slideForm, image_url: e.target.value })} placeholder="Paste URL or upload" className="flex-1" />
                        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) handleImageUpload(file); e.target.value = ''; }} />
                        <Button type="button" variant="outline" size="icon" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>
                    {slideForm.image_url && (
                      <div className="rounded-lg overflow-hidden border h-32 bg-muted">
                        <img src={slideForm.image_url} alt="Preview" className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-3">
                      <div><Label>Button Text</Label><Input value={slideForm.button_text} onChange={e => setSlideForm({ ...slideForm, button_text: e.target.value })} /></div>
                      <div><Label>Button Link</Label><Input value={slideForm.button_link} onChange={e => setSlideForm({ ...slideForm, button_link: e.target.value })} /></div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div><Label>Order</Label><Input type="number" value={slideForm.display_order} onChange={e => setSlideForm({ ...slideForm, display_order: parseInt(e.target.value) || 0 })} /></div>
                      <div className="flex items-center gap-2 pt-6">
                        <Switch checked={slideForm.is_active} onCheckedChange={v => setSlideForm({ ...slideForm, is_active: v })} />
                        <Label>Active</Label>
                      </div>
                    </div>
                    <Button onClick={saveSlide} disabled={!slideForm.title} className="w-full">{t('common.save')}</Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {heroSlides.length === 0 ? (
              <Card><CardContent className="p-8 text-center text-muted-foreground"><Image className="mx-auto h-10 w-10 mb-3 opacity-40" /><p>No slides yet. Add one!</p></CardContent></Card>
            ) : (
              <Card>
                <CardContent className="p-0 overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12">#</TableHead><TableHead>Image</TableHead><TableHead>Title</TableHead>
                        <TableHead className="hidden md:table-cell">Button</TableHead><TableHead>Status</TableHead><TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {heroSlides.map((slide) => (
                        <TableRow key={slide.id}>
                          <TableCell className="font-mono text-sm">{slide.display_order}</TableCell>
                          <TableCell>
                            {slide.image_url ? <img src={slide.image_url} alt="" className="h-10 w-16 rounded object-cover" /> :
                            <div className="h-10 w-16 rounded bg-muted flex items-center justify-center"><Image className="h-4 w-4 text-muted-foreground" /></div>}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">{slide.title}</div>
                            {slide.subtitle && <div className="text-xs text-muted-foreground line-clamp-1">{slide.subtitle}</div>}
                          </TableCell>
                          <TableCell className="hidden md:table-cell"><span className="text-xs">{slide.button_text}</span></TableCell>
                          <TableCell><Switch checked={slide.is_active} onCheckedChange={() => toggleSlideActive(slide)} /></TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button size="sm" variant="ghost" onClick={() => {
                                setEditingSlide(slide);
                                setSlideForm({ title: slide.title, subtitle: slide.subtitle || '', button_text: slide.button_text || 'Register Now', button_link: slide.button_link || '/register', image_url: slide.image_url || '', display_order: slide.display_order, is_active: slide.is_active });
                                setSlideDialog(true);
                              }}><Pencil className="h-3 w-3" /></Button>
                              <Button size="sm" variant="ghost" onClick={() => deleteSlide(slide.id)}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}

            {/* --- ABOUT US --- */}
            <div className="pt-4 border-t">
              <h2 className="text-lg font-semibold mb-1">About Us Content</h2>
              <p className="text-sm text-muted-foreground mb-4">Edit the content displayed on the public About page</p>
            </div>
            <Card>
              <CardContent className="p-5 space-y-4">
                <div className="space-y-1.5"><Label className="font-semibold">Our Vision</Label><Textarea value={aboutForm.about_vision} onChange={e => setAboutForm({ ...aboutForm, about_vision: e.target.value })} placeholder="To be the most trusted..." rows={3} /></div>
                <div className="space-y-1.5"><Label className="font-semibold">Our Mission</Label><Textarea value={aboutForm.about_mission} onChange={e => setAboutForm({ ...aboutForm, about_mission: e.target.value })} placeholder="To provide affordable..." rows={3} /></div>
                <div className="space-y-1.5"><Label className="font-semibold">Our Story</Label><Textarea value={aboutForm.about_story} onChange={e => setAboutForm({ ...aboutForm, about_story: e.target.value })} placeholder="Founded by passionate educators..." rows={4} /></div>
                <Button onClick={saveAbout} disabled={savingAbout}>
                  {savingAbout ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Saving...</> : t('common.save')}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
