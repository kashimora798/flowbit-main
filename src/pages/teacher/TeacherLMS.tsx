import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { toast } from '@/hooks/use-toast';
import {
  Plus, BookOpen, FileText, Video, StickyNote, Edit2, Trash2,
  Upload, Eye, EyeOff, GripVertical, Calendar, ChevronUp, ChevronDown
} from 'lucide-react';

interface Chapter {
  id: string;
  batch_id: string;
  subject_id: string | null;
  title: string;
  description: string | null;
  display_order: number;
  is_published: boolean;
  created_by: string | null;
}

interface ContentItem {
  id: string;
  chapter_id: string;
  title: string;
  content_type: string;
  description: string | null;
  file_url: string | null;
  video_url: string | null;
  scheduled_date: string | null;
  display_order: number;
  is_published: boolean;
}

const contentTypeIcons: Record<string, any> = {
  pdf: FileText,
  video: Video,
  notes: StickyNote,
  dpp: BookOpen,
};

const contentTypeLabels: Record<string, string> = {
  pdf: 'PDF / Document',
  video: 'Video (YouTube)',
  notes: 'Notes / Text',
  dpp: 'DPP / Practice',
};

export default function TeacherLMS() {
  const { user } = useAuth();
  const [batches, setBatches] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [selectedBatch, setSelectedBatch] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('all');
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [contentMap, setContentMap] = useState<Record<string, ContentItem[]>>({});
  const [loading, setLoading] = useState(false);

  // Chapter dialog
  const [chapterDialog, setChapterDialog] = useState(false);
  const [editingChapter, setEditingChapter] = useState<Chapter | null>(null);
  const [chapterForm, setChapterForm] = useState({ title: '', description: '', subject_id: '' });

  // Content dialog
  const [contentDialog, setContentDialog] = useState(false);
  const [contentChapterId, setContentChapterId] = useState('');
  const [editingContent, setEditingContent] = useState<ContentItem | null>(null);
  const [contentForm, setContentForm] = useState({
    title: '', content_type: 'notes', description: '', video_url: '', scheduled_date: '',
  });
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (user) fetchBatches();
  }, [user]);

  useEffect(() => {
    if (selectedBatch) {
      fetchChapters();
      fetchSubjects();
    }
  }, [selectedBatch, selectedSubject]);

  const fetchBatches = async () => {
    const { data: bt } = await supabase.from('batch_teachers').select('batch_id, batches(id, name)').eq('teacher_id', user!.id);
    const uniqueBatches = (bt || []).map((b: any) => b.batches).filter(Boolean);
    setBatches(uniqueBatches);
    if (uniqueBatches.length > 0 && !selectedBatch) setSelectedBatch(uniqueBatches[0].id);
  };

  const fetchSubjects = async () => {
    const { data } = await supabase.from('subjects').select('*').eq('is_active', true).order('name');
    setSubjects(data || []);
  };

  const fetchChapters = async () => {
    setLoading(true);
    let query = supabase.from('lms_chapters').select('*').eq('batch_id', selectedBatch).order('display_order');
    if (selectedSubject && selectedSubject !== 'all') query = query.eq('subject_id', selectedSubject);
    const { data } = await query;
    const chaps = (data || []) as Chapter[];
    setChapters(chaps);

    // Fetch content for all chapters
    if (chaps.length > 0) {
      const { data: content } = await supabase
        .from('lms_content')
        .select('*')
        .in('chapter_id', chaps.map(c => c.id))
        .order('display_order');
      const map: Record<string, ContentItem[]> = {};
      (content || []).forEach((c: any) => {
        if (!map[c.chapter_id]) map[c.chapter_id] = [];
        map[c.chapter_id].push(c);
      });
      setContentMap(map);
    } else {
      setContentMap({});
    }
    setLoading(false);
  };

  // Chapter CRUD
  const openChapterDialog = (chapter?: Chapter) => {
    if (chapter) {
      setEditingChapter(chapter);
      setChapterForm({ title: chapter.title, description: chapter.description || '', subject_id: chapter.subject_id || '' });
    } else {
      setEditingChapter(null);
      setChapterForm({ title: '', description: '', subject_id: '' });
    }
    setChapterDialog(true);
  };

  const saveChapter = async () => {
    if (!chapterForm.title.trim()) return;
    const payload = {
      batch_id: selectedBatch,
      title: chapterForm.title,
      description: chapterForm.description || null,
      subject_id: chapterForm.subject_id || null,
      created_by: user!.id,
    };

    if (editingChapter) {
      await supabase.from('lms_chapters').update(payload).eq('id', editingChapter.id);
    } else {
      const maxOrder = chapters.length > 0 ? Math.max(...chapters.map(c => c.display_order)) + 1 : 0;
      await supabase.from('lms_chapters').insert({ ...payload, display_order: maxOrder });
    }
    setChapterDialog(false);
    fetchChapters();
    toast({ title: editingChapter ? 'Chapter updated' : 'Chapter created' });
  };

  const deleteChapter = async (id: string) => {
    if (!confirm('Delete this chapter and all its content?')) return;
    await supabase.from('lms_chapters').delete().eq('id', id);
    fetchChapters();
    toast({ title: 'Chapter deleted' });
  };

  const toggleChapterPublish = async (chapter: Chapter) => {
    await supabase.from('lms_chapters').update({ is_published: !chapter.is_published }).eq('id', chapter.id);
    fetchChapters();
  };

  const moveChapter = async (chapter: Chapter, direction: 'up' | 'down') => {
    const idx = chapters.findIndex(c => c.id === chapter.id);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= chapters.length) return;
    const other = chapters[swapIdx];
    await Promise.all([
      supabase.from('lms_chapters').update({ display_order: other.display_order }).eq('id', chapter.id),
      supabase.from('lms_chapters').update({ display_order: chapter.display_order }).eq('id', other.id),
    ]);
    fetchChapters();
  };

  // Content CRUD
  const openContentDialog = (chapterId: string, content?: ContentItem) => {
    setContentChapterId(chapterId);
    if (content) {
      setEditingContent(content);
      setContentForm({
        title: content.title,
        content_type: content.content_type,
        description: content.description || '',
        video_url: content.video_url || '',
        scheduled_date: content.scheduled_date || '',
      });
    } else {
      setEditingContent(null);
      setContentForm({ title: '', content_type: 'notes', description: '', video_url: '', scheduled_date: '' });
    }
    setUploadFile(null);
    setContentDialog(true);
  };

  const saveContent = async () => {
    if (!contentForm.title.trim()) return;
    setUploading(true);

    let file_url: string | null = editingContent?.file_url || null;

    // Upload file if present
    if (uploadFile && contentForm.content_type === 'pdf') {
      const ext = uploadFile.name.split('.').pop();
      const path = `lms/${selectedBatch}/${contentChapterId}/${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from('documents').upload(path, uploadFile);
      if (error) {
        toast({ title: 'Upload failed', description: error.message, variant: 'destructive' });
        setUploading(false);
        return;
      }
      const { data: urlData } = supabase.storage.from('documents').getPublicUrl(path);
      file_url = urlData.publicUrl;
    }

    const payload: any = {
      chapter_id: contentChapterId,
      title: contentForm.title,
      content_type: contentForm.content_type,
      description: contentForm.description || null,
      video_url: contentForm.content_type === 'video' ? contentForm.video_url : null,
      file_url: contentForm.content_type === 'pdf' ? file_url : null,
      scheduled_date: contentForm.scheduled_date || null,
      created_by: user!.id,
    };

    if (editingContent) {
      await supabase.from('lms_content').update(payload).eq('id', editingContent.id);
    } else {
      const existing = contentMap[contentChapterId] || [];
      const maxOrder = existing.length > 0 ? Math.max(...existing.map(c => c.display_order)) + 1 : 0;
      await supabase.from('lms_content').insert({ ...payload, display_order: maxOrder });
    }

    setUploading(false);
    setContentDialog(false);
    fetchChapters();
    toast({ title: editingContent ? 'Content updated' : 'Content added' });
  };

  const deleteContent = async (id: string) => {
    if (!confirm('Delete this content item?')) return;
    await supabase.from('lms_content').delete().eq('id', id);
    fetchChapters();
    toast({ title: 'Content deleted' });
  };

  const toggleContentPublish = async (item: ContentItem) => {
    await supabase.from('lms_content').update({ is_published: !item.is_published }).eq('id', item.id);
    fetchChapters();
  };

  const moveContent = async (chapterId: string, item: ContentItem, direction: 'up' | 'down') => {
    const items = contentMap[chapterId] || [];
    const idx = items.findIndex(c => c.id === item.id);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= items.length) return;
    const other = items[swapIdx];
    await Promise.all([
      supabase.from('lms_content').update({ display_order: other.display_order }).eq('id', item.id),
      supabase.from('lms_content').update({ display_order: item.display_order }).eq('id', other.id),
    ]);
    fetchChapters();
  };

  const getSubjectName = (id: string | null) => {
    if (!id) return '';
    return subjects.find(s => s.id === id)?.name || '';
  };

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <h1 className="text-2xl font-bold">LMS Content Manager</h1>
          <Button onClick={() => openChapterDialog()} disabled={!selectedBatch}>
            <Plus className="h-4 w-4 mr-2" /> New Chapter
          </Button>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <Select value={selectedBatch} onValueChange={setSelectedBatch}>
            <SelectTrigger className="w-full sm:w-[240px]">
              <SelectValue placeholder="Select Batch" />
            </SelectTrigger>
            <SelectContent>
              {batches.map(b => (
                <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedSubject} onValueChange={setSelectedSubject}>
            <SelectTrigger className="w-full sm:w-[200px]">
              <SelectValue placeholder="All Subjects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {subjects.map(s => (
                <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Chapters */}
        {loading ? (
          <div className="text-center py-12 text-muted-foreground">Loading...</div>
        ) : chapters.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No chapters yet. Create your first chapter to start adding content.</p>
            </CardContent>
          </Card>
        ) : (
          <Accordion type="multiple" className="space-y-3">
            {chapters.map((chapter, idx) => (
              <AccordionItem key={chapter.id} value={chapter.id} className="border rounded-lg overflow-hidden">
                <AccordionTrigger className="px-4 py-3 hover:no-underline">
                  <div className="flex items-center gap-3 flex-1 text-left">
                    <div className="flex flex-col gap-0.5">
                      <button onClick={(e) => { e.stopPropagation(); moveChapter(chapter, 'up'); }} disabled={idx === 0} className="text-muted-foreground hover:text-foreground disabled:opacity-30">
                        <ChevronUp className="h-3 w-3" />
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); moveChapter(chapter, 'down'); }} disabled={idx === chapters.length - 1} className="text-muted-foreground hover:text-foreground disabled:opacity-30">
                        <ChevronDown className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold">{chapter.title}</span>
                        {chapter.subject_id && (
                          <Badge variant="secondary" className="text-xs">{getSubjectName(chapter.subject_id)}</Badge>
                        )}
                        <Badge variant={chapter.is_published ? 'default' : 'outline'} className="text-xs">
                          {chapter.is_published ? 'Published' : 'Draft'}
                        </Badge>
                      </div>
                      {chapter.description && (
                        <p className="text-sm text-muted-foreground truncate mt-0.5">{chapter.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleChapterPublish(chapter)}>
                        {chapter.is_published ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openChapterDialog(chapter)}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteChapter(chapter.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-4">
                  <div className="space-y-2">
                    {(contentMap[chapter.id] || []).map((item, cIdx) => {
                      const Icon = contentTypeIcons[item.content_type] || FileText;
                      return (
                        <div key={item.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 group">
                          <div className="flex flex-col gap-0.5">
                            <button onClick={() => moveContent(chapter.id, item, 'up')} disabled={cIdx === 0} className="text-muted-foreground hover:text-foreground disabled:opacity-30">
                              <ChevronUp className="h-3 w-3" />
                            </button>
                            <button onClick={() => moveContent(chapter.id, item, 'down')} disabled={cIdx === (contentMap[chapter.id]?.length || 1) - 1} className="text-muted-foreground hover:text-foreground disabled:opacity-30">
                              <ChevronDown className="h-3 w-3" />
                            </button>
                          </div>
                          <Icon className="h-5 w-5 text-primary shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-medium text-sm">{item.title}</span>
                              <Badge variant="outline" className="text-xs">{contentTypeLabels[item.content_type] || item.content_type}</Badge>
                              {item.scheduled_date && (
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Calendar className="h-3 w-3" /> {item.scheduled_date}
                                </span>
                              )}
                              {!item.is_published && <Badge variant="outline" className="text-xs border-amber-500 text-amber-600">Draft</Badge>}
                            </div>
                            {item.description && <p className="text-xs text-muted-foreground truncate">{item.description}</p>}
                          </div>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleContentPublish(item)}>
                              {item.is_published ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openContentDialog(chapter.id, item)}>
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteContent(item.id)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                    <Button variant="outline" size="sm" className="w-full mt-2" onClick={() => openContentDialog(chapter.id)}>
                      <Plus className="h-4 w-4 mr-2" /> Add Content
                    </Button>
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        )}

        {/* Chapter Dialog */}
        <Dialog open={chapterDialog} onOpenChange={setChapterDialog}>
          <DialogContent className="max-w-[95vw] sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{editingChapter ? 'Edit Chapter' : 'New Chapter'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Title *</Label>
                <Input value={chapterForm.title} onChange={e => setChapterForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Kinematics, Algebra" />
              </div>
              <div>
                <Label>Subject</Label>
                <Select value={chapterForm.subject_id} onValueChange={v => setChapterForm(f => ({ ...f, subject_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                  <SelectContent>
                    {subjects.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Description</Label>
                <Textarea value={chapterForm.description} onChange={e => setChapterForm(f => ({ ...f, description: e.target.value }))} rows={3} />
              </div>
              <Button onClick={saveChapter} className="w-full">{editingChapter ? 'Update' : 'Create'} Chapter</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Content Dialog */}
        <Dialog open={contentDialog} onOpenChange={setContentDialog}>
          <DialogContent className="max-w-[95vw] sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{editingContent ? 'Edit Content' : 'Add Content'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Title *</Label>
                <Input value={contentForm.title} onChange={e => setContentForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Day 1 - Introduction" />
              </div>
              <div>
                <Label>Type</Label>
                <Select value={contentForm.content_type} onValueChange={v => setContentForm(f => ({ ...f, content_type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(contentTypeLabels).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {contentForm.content_type === 'video' && (
                <div>
                  <Label>YouTube URL</Label>
                  <Input value={contentForm.video_url} onChange={e => setContentForm(f => ({ ...f, video_url: e.target.value }))} placeholder="https://youtube.com/watch?v=..." />
                </div>
              )}

              {contentForm.content_type === 'pdf' && (
                <div>
                  <Label>Upload PDF</Label>
                  <Input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx" onChange={e => setUploadFile(e.target.files?.[0] || null)} />
                  {editingContent?.file_url && !uploadFile && (
                    <p className="text-xs text-muted-foreground mt-1">Current file attached. Upload new to replace.</p>
                  )}
                </div>
              )}

              <div>
                <Label>Description</Label>
                <Textarea value={contentForm.description} onChange={e => setContentForm(f => ({ ...f, description: e.target.value }))} rows={3} placeholder="Optional notes about this content" />
              </div>

              <div>
                <Label>Scheduled Date (optional)</Label>
                <Input type="date" value={contentForm.scheduled_date} onChange={e => setContentForm(f => ({ ...f, scheduled_date: e.target.value }))} />
                <p className="text-xs text-muted-foreground mt-1">Students will only see this after this date</p>
              </div>

              <Button onClick={saveContent} disabled={uploading} className="w-full">
                {uploading ? 'Uploading...' : editingContent ? 'Update' : 'Add'} Content
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
