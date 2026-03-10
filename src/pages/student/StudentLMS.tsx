import { useState, useEffect, useRef, useCallback } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { toast } from '@/hooks/use-toast';
import {
  BookOpen, FileText, Video, StickyNote, CheckCircle2, Circle, Play,
  ExternalLink, Calendar, TrendingUp, Clock, Lock
} from 'lucide-react';
import { awardXP } from '@/lib/xpManager';

const contentTypeIcons: Record<string, any> = {
  pdf: FileText, video: Video, notes: StickyNote, dpp: BookOpen,
};

export default function StudentLMS() {
  const { user } = useAuth();
  const [studentId, setStudentId] = useState<string | null>(null);
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatch, setSelectedBatch] = useState('');
  const [subjects, setSubjects] = useState<any[]>([]);
  const [selectedSubject, setSelectedSubject] = useState('all');
  const [chapters, setChapters] = useState<any[]>([]);
  const [contentMap, setContentMap] = useState<Record<string, any[]>>({});
  const [progressMap, setProgressMap] = useState<Record<string, string>>({});
  const [timeSpent, setTimeSpent] = useState<Record<string, number>>({});
  const [activeTimers, setActiveTimers] = useState<Record<string, boolean>>({});
  const timerIntervals = useRef<Record<string, NodeJS.Timeout>>({});
  const timerStartTs = useRef<Record<string, number>>({}); // timestamp-based tracking
  const pausedTimerIds = useRef<Set<string>>(new Set()); // timers paused by visibility
  const [loading, setLoading] = useState(false);
  const [videoModal, setVideoModal] = useState<{ url: string; contentId: string } | null>(null);

  useEffect(() => {
    if (user) fetchStudentAndBatches();
  }, [user]);

  useEffect(() => {
    if (selectedBatch && studentId) fetchContent();
  }, [selectedBatch, selectedSubject, studentId]);

  // Page Visibility API — pause all timers when tab is hidden
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        // Pause all active timers
        Object.keys(timerIntervals.current).forEach(id => {
          // Flush elapsed time before pausing
          if (timerStartTs.current[id]) {
            const elapsed = Math.floor((Date.now() - timerStartTs.current[id]) / 1000);
            if (elapsed > 0) {
              setTimeSpent(prev => ({ ...prev, [id]: (prev[id] || 0) + elapsed }));
            }
            delete timerStartTs.current[id];
          }
          clearInterval(timerIntervals.current[id]);
          delete timerIntervals.current[id];
          pausedTimerIds.current.add(id);
        });
        setActiveTimers({});
      } else {
        // Resume paused timers
        pausedTimerIds.current.forEach(id => {
          startTimerInternal(id);
        });
        pausedTimerIds.current.clear();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const fetchStudentAndBatches = async () => {
    const { data: student } = await supabase.from('students').select('id').eq('student_user_id', user!.id).maybeSingle();
    if (!student) return;
    setStudentId(student.id);

    const { data: bs } = await supabase.from('batch_students').select('batch_id, batches(id, name)').eq('student_id', student.id);
    const batchList = (bs || []).map((b: any) => b.batches).filter(Boolean);
    setBatches(batchList);
    if (batchList.length > 0) setSelectedBatch(batchList[0].id);
  };

  const fetchContent = async () => {
    setLoading(true);

    const { data: subjectData } = await supabase.from('subjects').select('*').eq('is_active', true).order('name');
    setSubjects(subjectData || []);

    let chQuery = supabase.from('lms_chapters').select('*').eq('batch_id', selectedBatch).order('display_order');
    if (selectedSubject !== 'all') chQuery = chQuery.eq('subject_id', selectedSubject);
    const { data: chaps } = await chQuery;
    setChapters(chaps || []);

    if (chaps && chaps.length > 0) {
      const { data: content } = await supabase
        .from('lms_content')
        .select('*')
        .in('chapter_id', chaps.map((c: any) => c.id))
        .order('display_order');

      const map: Record<string, any[]> = {};
      (content || []).forEach((c: any) => {
        if (!map[c.chapter_id]) map[c.chapter_id] = [];
        map[c.chapter_id].push(c);
      });
      setContentMap(map);

      const contentIds = (content || []).map((c: any) => c.id);
      if (contentIds.length > 0 && studentId) {
        const { data: progress } = await supabase
          .from('lms_progress')
          .select('content_id, status')
          .eq('student_id', studentId)
          .in('content_id', contentIds);
        const pMap: Record<string, string> = {};
        (progress || []).forEach((p: any) => { pMap[p.content_id] = p.status; });
        setProgressMap(pMap);
      }
    } else {
      setContentMap({});
      setProgressMap({});
    }
    setLoading(false);
  };

  const getMinTime = (contentType: string) => {
    if (contentType === 'video') return 0;
    if (contentType === 'pdf') return 75;
    return 60;
  };

  // Internal timer start — uses timestamp-based delta for accuracy
  const startTimerInternal = (contentId: string) => {
    if (timerIntervals.current[contentId]) return; // already running
    timerStartTs.current[contentId] = Date.now();
    timerIntervals.current[contentId] = setInterval(() => {
      const startTs = timerStartTs.current[contentId];
      if (!startTs) return;
      const elapsed = Math.floor((Date.now() - startTs) / 1000);
      if (elapsed > 0) {
        setTimeSpent(prev => ({ ...prev, [contentId]: (prev[contentId] || 0) + elapsed }));
        timerStartTs.current[contentId] = Date.now();
      }
    }, 1000);
    setActiveTimers(prev => ({ ...prev, [contentId]: true }));
  };

  // Start timer for non-video content (hover-based)
  const startTimer = (contentId: string, contentType: string) => {
    if (contentType === 'video') return; // videos only track in modal
    if (activeTimers[contentId]) return;
    startTimerInternal(contentId);
  };

  // Stop timer
  const stopTimer = (contentId: string) => {
    if (timerIntervals.current[contentId]) {
      // Flush remaining elapsed time
      const startTs = timerStartTs.current[contentId];
      if (startTs) {
        const elapsed = Math.floor((Date.now() - startTs) / 1000);
        if (elapsed > 0) {
          setTimeSpent(prev => ({ ...prev, [contentId]: (prev[contentId] || 0) + elapsed }));
        }
        delete timerStartTs.current[contentId];
      }
      clearInterval(timerIntervals.current[contentId]);
      delete timerIntervals.current[contentId];
    }
    setActiveTimers(prev => ({ ...prev, [contentId]: false }));
    pausedTimerIds.current.delete(contentId);
  };

  // Open video modal — start timer for video content
  const openVideoModal = (url: string, contentId: string) => {
    setVideoModal({ url, contentId });
    startTimerInternal(contentId);
  };

  // Close video modal — stop timer
  const closeVideoModal = () => {
    if (videoModal) {
      stopTimer(videoModal.contentId);
    }
    setVideoModal(null);
  };

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      Object.values(timerIntervals.current).forEach(clearInterval);
    };
  }, []);

  const canMarkComplete = (item: any) => {
    const existing = progressMap[item.id];
    if (existing === 'completed') return true;
    const spent = timeSpent[item.id] || 0;
    const minTime = getMinTime(item.content_type);
    if (item.content_type === 'video' && item.duration_seconds > 0) {
      return spent >= item.duration_seconds * 0.8;
    }
    return spent >= minTime;
  };

  const markComplete = async (contentId: string, contentType: string) => {
    if (!studentId) return;
    const existing = progressMap[contentId];
    if (existing === 'completed') {
      await supabase.from('lms_progress').delete().eq('student_id', studentId).eq('content_id', contentId);
      setProgressMap(p => { const n = { ...p }; delete n[contentId]; return n; });
    } else {
      const spent = timeSpent[contentId] || 0;
      await supabase.from('lms_progress').upsert({
        student_id: studentId,
        content_id: contentId,
        status: 'completed',
        completed_at: new Date().toISOString(),
        time_spent_seconds: spent,
      }, { onConflict: 'student_id,content_id' });
      setProgressMap(p => ({ ...p, [contentId]: 'completed' }));
      stopTimer(contentId);
      await awardXP(studentId, 5, 'lms_content_complete', { total_content_completed_increment: 1 });
    }
  };

  const getYouTubeEmbedUrl = (url: string) => {
    try {
      const u = new URL(url);
      let videoId = '';
      if (u.hostname.includes('youtu.be')) videoId = u.pathname.slice(1);
      else videoId = u.searchParams.get('v') || '';
      return videoId ? `https://www.youtube.com/embed/${videoId}` : url;
    } catch { return url; }
  };

  const getChapterProgress = (chapterId: string) => {
    const items = contentMap[chapterId] || [];
    if (items.length === 0) return { completed: 0, total: 0, pct: 0 };
    const completed = items.filter(i => progressMap[i.id] === 'completed').length;
    return { completed, total: items.length, pct: Math.round((completed / items.length) * 100) };
  };

  const chapterSubjectIds = [...new Set(chapters.map(c => c.subject_id).filter(Boolean))];
  const availableSubjects = subjects.filter(s => chapterSubjectIds.includes(s.id));

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <BookOpen className="h-6 w-6 text-primary" /> My Learning
        </h1>

        {batches.length > 1 ? (
          <Tabs value={selectedBatch} onValueChange={setSelectedBatch}>
            <TabsList>
              {batches.map(b => (
                <TabsTrigger key={b.id} value={b.id}>{b.name}</TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        ) : batches.length === 1 && (
          <Badge variant="secondary" className="text-sm">{batches[0].name}</Badge>
        )}

        {availableSubjects.length > 0 && (
          <Tabs value={selectedSubject} onValueChange={setSelectedSubject}>
            <TabsList className="flex-wrap h-auto">
              <TabsTrigger value="all">All</TabsTrigger>
              {availableSubjects.map(s => (
                <TabsTrigger key={s.id} value={s.id}>{s.name}</TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        )}

        {chapters.length > 0 && (() => {
          const allItems = Object.values(contentMap).flat();
          const totalCompleted = allItems.filter(i => progressMap[i.id] === 'completed').length;
          const totalItems = allItems.length;
          const pct = totalItems > 0 ? Math.round((totalCompleted / totalItems) * 100) : 0;
          return (
            <Card>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-primary" /> Overall Progress
                  </span>
                  <span className="text-sm font-bold">{pct}% ({totalCompleted}/{totalItems})</span>
                </div>
                <Progress value={pct} className="h-2" />
              </CardContent>
            </Card>
          );
        })()}

        {loading ? (
          <div className="text-center py-12 text-muted-foreground">Loading content...</div>
        ) : chapters.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No content available yet. Check back soon!</p>
            </CardContent>
          </Card>
        ) : (
          <Accordion type="multiple" defaultValue={chapters.slice(0, 2).map(c => c.id)} className="space-y-3">
            {chapters.map(chapter => {
              const prog = getChapterProgress(chapter.id);
              const subjectName = subjects.find(s => s.id === chapter.subject_id)?.name;
              return (
                <AccordionItem key={chapter.id} value={chapter.id} className="border rounded-lg overflow-hidden">
                  <AccordionTrigger className="px-4 py-3 hover:no-underline">
                    <div className="flex-1 text-left space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold">{chapter.title}</span>
                        {subjectName && <Badge variant="secondary" className="text-xs">{subjectName}</Badge>}
                      </div>
                      <div className="flex items-center gap-2">
                        <Progress value={prog.pct} className="h-1.5 flex-1 max-w-[200px]" />
                        <span className="text-xs text-muted-foreground">{prog.completed}/{prog.total}</span>
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="px-4 pb-4">
                    <div className="space-y-2">
                      {(contentMap[chapter.id] || []).map(item => {
                        const Icon = contentTypeIcons[item.content_type] || FileText;
                        const isCompleted = progressMap[item.id] === 'completed';
                        const spent = timeSpent[item.id] || 0;
                        const isTimerActive = activeTimers[item.id];
                        return (
                          <div
                            key={item.id}
                            className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${isCompleted ? 'bg-primary/5 border-primary/20' : 'bg-card hover:bg-muted/50'}`}
                            onMouseEnter={() => { if (!isCompleted) startTimer(item.id, item.content_type); }}
                            onMouseLeave={() => { if (item.content_type !== 'video') stopTimer(item.id); }}
                          >
                            <button onClick={() => {
                              if (isCompleted || canMarkComplete(item)) {
                                markComplete(item.id, item.content_type);
                              } else {
                                const minTime = getMinTime(item.content_type);
                                const remaining = item.content_type === 'video' && item.duration_seconds > 0
                                  ? Math.ceil(item.duration_seconds * 0.8 - spent)
                                  : minTime - spent;
                                toast({ title: `Please spend at least ${Math.max(remaining, 1)}s more viewing this content`, variant: 'destructive' });
                              }
                            }} className="shrink-0">
                              {isCompleted
                                ? <CheckCircle2 className="h-5 w-5 text-primary" />
                                : canMarkComplete(item)
                                  ? <Circle className="h-5 w-5 text-muted-foreground" />
                                  : <Lock className="h-4 w-4 text-muted-foreground" />
                              }
                            </button>
                            <Icon className="h-5 w-5 text-muted-foreground shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className={`font-medium text-sm ${isCompleted ? 'line-through opacity-70' : ''}`}>{item.title}</p>
                              {item.description && <p className="text-xs text-muted-foreground truncate">{item.description}</p>}
                              <div className="flex items-center gap-2 mt-0.5">
                                {item.scheduled_date && (
                                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                                    <Calendar className="h-3 w-3" /> {item.scheduled_date}
                                  </span>
                                )}
                                {!isCompleted && spent > 0 && (
                                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                                    <Clock className="h-3 w-3" /> {spent}s {isTimerActive && '⏱'}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="shrink-0">
                              {item.content_type === 'video' && item.video_url && (
                                <Button variant="ghost" size="sm" onClick={() => openVideoModal(item.video_url, item.id)}>
                                  <Play className="h-4 w-4 mr-1" /> Watch
                                </Button>
                              )}
                              {item.content_type === 'pdf' && item.file_url && (
                                <Button variant="ghost" size="sm" asChild>
                                  <a href={item.file_url} target="_blank" rel="noopener noreferrer">
                                    <ExternalLink className="h-4 w-4 mr-1" /> Open
                                  </a>
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {(contentMap[chapter.id] || []).length === 0 && (
                        <p className="text-sm text-muted-foreground text-center py-4">No content available in this chapter yet.</p>
                      )}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        )}

        {/* Video Modal */}
        {videoModal && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={closeVideoModal}>
            <div className="w-full max-w-3xl aspect-video bg-black rounded-lg overflow-hidden" onClick={e => e.stopPropagation()}>
              <iframe
                src={getYouTubeEmbedUrl(videoModal.url)}
                className="w-full h-full"
                allowFullScreen
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              />
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
