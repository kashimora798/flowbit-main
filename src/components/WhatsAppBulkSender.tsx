import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { MessageSquare, Send, X, CheckCircle, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { createWhatsAppCampaign } from '@/lib/whatsappReportGenerator';

export interface WhatsAppRecipient {
  studentName: string;
  phone: string;
  message: string;
  studentId?: string;
}

interface WhatsAppBulkSenderProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recipients: WhatsAppRecipient[];
  title: string;
  batchId?: string;
  reportType?: string;
}

export function WhatsAppBulkSender({ open, onOpenChange, recipients, title, batchId, reportType }: WhatsAppBulkSenderProps) {
  const { user } = useAuth();
  const [sentIds, setSentIds] = useState<Set<number>>(new Set());

  const validRecipients = recipients.filter(r => r.phone);

  const openWhatsApp = (phone: string, message: string) => {
    const cleaned = phone.replace(/[^0-9]/g, '');
    const number = cleaned.startsWith('91') ? cleaned : `91${cleaned}`;
    const url = `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  const logMessage = async (recipient: WhatsAppRecipient, campaignId?: string) => {
    try {
      await supabase.from('whatsapp_log').insert({
        student_id: recipient.studentId || null,
        recipient_phone: recipient.phone,
        recipient_name: recipient.studentName,
        message_body: recipient.message,
        status: campaignId ? 'pending' : 'sent',
        batch_id: batchId || null,
        campaign_id: campaignId || null,
        category: reportType || 'manual',
        sent_by: user?.id || null,
      });
    } catch (e) {
      // Silent fail for logging
    }
  };

  const handleSendOne = async (idx: number) => {
    const r = validRecipients[idx];
    openWhatsApp(r.phone, r.message);
    await logMessage(r);
    setSentIds(prev => new Set(prev).add(idx));
  };

  const handleRequestApproval = async () => {
    if (validRecipients.length === 0) return;

    try {
      const campaignName = `Manual Entry - ${title} - ${new Date().toLocaleDateString()}`;
      const { campaignId, error: campErr } = await createWhatsAppCampaign(campaignName, validRecipients.length, user?.id);

      if (campErr || !campaignId) throw new Error("Could not create campaign");

      const promises = validRecipients.filter((_, i) => !sentIds.has(i)).map((r, i) => {
        setSentIds(prev => new Set(prev).add(i));
        return logMessage(r, campaignId);
      });

      await Promise.all(promises);
      toast.success(`Created campaign with ${promises.length} messages. Awaiting approval.`);
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message || 'Failed to create campaign');
    }
  };

  const handleClose = () => {
    setSentIds(new Set());
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-green-600" />
            {title}
          </DialogTitle>
        </DialogHeader>

        {validRecipients.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">No recipients with phone numbers found.</p>
        ) : (
          <>
            <div className="text-sm text-muted-foreground mb-2">
              {validRecipients.length} recipient(s) • {sentIds.size} sent
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {validRecipients.map((r, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="font-medium">{r.studentName}</TableCell>
                    <TableCell>{r.phone}</TableCell>
                    <TableCell className="text-right">
                      {sentIds.has(idx) ? (
                        <Badge variant="secondary" className="gap-1">
                          <CheckCircle className="h-3 w-3" /> Sent
                        </Badge>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => handleSendOne(idx)} className="gap-1">
                          <Send className="h-3 w-3" /> Send
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}

        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={handleClose}>
            <X className="h-4 w-4 mr-1" /> Dismiss
          </Button>
          {validRecipients.length > 0 && (
            <Button onClick={handleRequestApproval} className="gap-1 bg-amber-600 hover:bg-amber-700 text-white">
              <Clock className="h-4 w-4" /> Request Approval ({validRecipients.length - sentIds.size})
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
