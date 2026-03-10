import { useState, useEffect, useMemo } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import {
  MessageSquare, Plus, CheckCircle, Pin, Clock, Send, User, ChevronLeft
} from 'lucide-react';
import { format } from 'date-fns';

export default function StudentForums() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();

  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [discussions, setDiscussions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<Record<string, string>>({});

  // View state
  const [viewingThread, setViewingThread] = useState<any>(null);
  const [replies, setReplies] = useState<any[]>([]);
  const [replyBody, setReplyBody] = useState('');
  const [replying, setReplying] = useState(false);

  // New discussion
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchBatches();
  }, [user]);

  useEffect(() => {
    if (selectedBatchId) fetchDiscussions();
  }, [selectedBatchId]);

  const fetchBatches = async () => {
    if (!user) return;
    const { data: student } = await supabase.from('students').select('id').eq('student_user_id', user.id).maybeSingle();
    if (!student) { setLoading(false); return; }

    const { data: bs } = await supabase.from('batch_students').select('batch_id, batches(id, name)').eq('student_id', student.id);
    const batchList = (bs || []).map((b: any) => b.batches).filter(Boolean);
    setBatches(batchList);
    if (batchList.length > 0) setSelectedBatchId(batchList[0].id);
    setLoading(false);
  };

  const fetchDiscussions = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('discussions')
      .select('*')
      .eq('batch_id', selectedBatchId)
      .order('is_pinned', { ascending: false })
      .order('updated_at', { ascending: false });

    setDiscussions(data || []);

    // Fetch author profiles
    const authorIds = [...new Set((data || []).map(d => d.author_id))];
    if (authorIds.length > 0) {
      const { data: profs } = await supabase.from('profiles').select('id, full_name').in('id', authorIds);
      const map: Record<string, string> = {};
      (profs || []).forEach(p => { map[p.id] = p.full_name; });
      setProfiles(prev => ({ ...prev, ...map }));
    }
    setLoading(false);
  };

  const createDiscussion = async () => {
    if (!newTitle.trim() || !newBody.trim() || !user) return;
    setCreating(true);
    const { error } = await supabase.from('discussions').insert({
      batch_id: selectedBatchId,
      author_id: user.id,
      title: newTitle.trim(),
      body: newBody.trim(),
    } as any);

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Discussion created!' });
      setNewTitle('');
      setNewBody('');
      setShowNewDialog(false);
      fetchDiscussions();
    }
    setCreating(false);
  };

  const openThread = async (discussion: any) => {
    setViewingThread(discussion);
    const { data } = await supabase
      .from('discussion_replies')
      .select('*')
      .eq('discussion_id', discussion.id)
      .order('created_at', { ascending: true });

    setReplies(data || []);

    // Fetch reply author profiles
    const authorIds = [...new Set((data || []).map(r => r.author_id))];
    if (authorIds.length > 0) {
      const { data: profs } = await supabase.from('profiles').select('id, full_name').in('id', authorIds);
      const map: Record<string, string> = {};
      (profs || []).forEach(p => { map[p.id] = p.full_name; });
      setProfiles(prev => ({ ...prev, ...map }));
    }
  };

  const postReply = async () => {
    if (!replyBody.trim() || !user || !viewingThread) return;
    setReplying(true);
    const { error } = await supabase.from('discussion_replies').insert({
      discussion_id: viewingThread.id,
      author_id: user.id,
      body: replyBody.trim(),
    } as any);

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      setReplyBody('');
      openThread(viewingThread);
    }
    setReplying(false);
  };

  if (loading && batches.length === 0) {
    return (
      <DashboardLayout>
        <div className="space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </DashboardLayout>
    );
  }

  // Thread view
  if (viewingThread) {
    return (
      <DashboardLayout>
        <div className="space-y-4">
          <Button variant="ghost" size="sm" onClick={() => { setViewingThread(null); fetchDiscussions(); }}>
            <ChevronLeft className="h-4 w-4 mr-1" /> Back to Discussions
          </Button>

          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-lg">{viewingThread.title}</CardTitle>
                  <CardDescription className="flex items-center gap-2 mt-1">
                    <User className="h-3 w-3" />
                    {profiles[viewingThread.author_id] || 'Unknown'} •
                    {format(new Date(viewingThread.created_at), 'dd MMM yyyy, hh:mm a')}
                  </CardDescription>
                </div>
                <div className="flex gap-1">
                  {viewingThread.is_pinned && <Badge variant="secondary"><Pin className="h-3 w-3 mr-1" /> Pinned</Badge>}
                  {viewingThread.is_resolved && <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"><CheckCircle className="h-3 w-3 mr-1" /> Resolved</Badge>}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-wrap">{viewingThread.body}</p>
            </CardContent>
          </Card>

          <Separator />

          <h3 className="font-semibold text-sm text-muted-foreground">{replies.length} {replies.length === 1 ? 'Reply' : 'Replies'}</h3>

          <div className="space-y-3">
            {replies.map(r => (
              <Card key={r.id} className={r.is_accepted ? 'border-green-500 border-l-4' : ''}>
                <CardContent className="pt-4 pb-3">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                      {(profiles[r.author_id] || '?').charAt(0).toUpperCase()}
                    </div>
                    <span className="text-sm font-medium">{profiles[r.author_id] || 'Unknown'}</span>
                    <span className="text-xs text-muted-foreground">{format(new Date(r.created_at), 'dd MMM, hh:mm a')}</span>
                    {r.is_accepted && <Badge className="bg-green-100 text-green-800 text-xs">Accepted</Badge>}
                  </div>
                  <p className="text-sm whitespace-pre-wrap ml-8">{r.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Reply input */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex gap-2">
                <Textarea
                  placeholder="Write a reply..."
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  rows={2}
                  className="flex-1"
                />
                <Button onClick={postReply} disabled={replying || !replyBody.trim()} size="sm" className="self-end">
                  <Send className="h-4 w-4 mr-1" /> Reply
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <MessageSquare className="h-6 w-6 text-primary" /> Discussion Forums
          </h1>
          <div className="flex gap-2">
            {batches.length > 1 && (
              <Select value={selectedBatchId} onValueChange={setSelectedBatchId}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Select batch" />
                </SelectTrigger>
                <SelectContent>
                  {batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <Button onClick={() => setShowNewDialog(true)}>
              <Plus className="h-4 w-4 mr-1" /> New Discussion
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}
          </div>
        ) : discussions.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <MessageSquare className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground">No discussions yet. Start one!</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {discussions.map(d => (
              <Card key={d.id} className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => openThread(d)}>
                <CardContent className="py-3 px-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        {d.is_pinned && <Pin className="h-3.5 w-3.5 text-primary shrink-0" />}
                        <h3 className="font-semibold text-sm truncate">{d.title}</h3>
                        {d.is_resolved && <CheckCircle className="h-3.5 w-3.5 text-green-600 shrink-0" />}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-1">{d.body}</p>
                      <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                        <span>{profiles[d.author_id] || 'Unknown'}</span>
                        <span>{format(new Date(d.updated_at), 'dd MMM yyyy')}</span>
                      </div>
                    </div>
                    <Badge variant="secondary" className="shrink-0 text-xs">
                      <MessageSquare className="h-3 w-3 mr-1" /> {d.reply_count}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* New Discussion Dialog */}
        <Dialog open={showNewDialog} onOpenChange={setShowNewDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Start a Discussion</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
              <Textarea placeholder="What's on your mind?" value={newBody} onChange={(e) => setNewBody(e.target.value)} rows={4} />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowNewDialog(false)}>Cancel</Button>
              <Button onClick={createDiscussion} disabled={creating || !newTitle.trim() || !newBody.trim()}>
                {creating ? 'Posting...' : 'Post Discussion'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
