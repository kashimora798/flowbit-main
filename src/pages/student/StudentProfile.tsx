import { useState, useEffect, useRef } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { User, Camera, Upload, FileText, Trash2, Eye, Download, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface StudentDoc {
  id: string;
  name: string;
  type: string;
  url: string;
  uploaded_at: string;
  storage_path: string;
}

export default function StudentProfile() {
  const { t } = useLanguage();
  const { user, profile } = useAuth();
  const [student, setStudent] = useState<any>(null);
  const [batches, setBatches] = useState<any[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [documents, setDocuments] = useState<StudentDoc[]>([]);
  const [docType, setDocType] = useState('aadhaar');
  const [editingPhoto, setEditingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) fetchData();
  }, [user]);

  const fetchData = async () => {
    const { data: s } = await supabase.from('students').select('*').eq('student_user_id', user!.id).maybeSingle();
    if (!s) return;
    setStudent(s);
    const { data: enrollments } = await supabase.from('batch_students').select('*, batches(name)').eq('student_id', s.id);
    setBatches(enrollments || []);
    // Parse documents from JSON
    if (s.documents && Array.isArray(s.documents)) {
      setDocuments(s.documents as unknown as StudentDoc[]);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !student) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be less than 5MB');
      return;
    }

    setUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const path = `${user!.id}/profile.${ext}`;
      
      const { error: uploadErr } = await supabase.storage.from('student-photos').upload(path, file, { upsert: true });
      if (uploadErr) throw uploadErr;

      const { data: { publicUrl } } = supabase.storage.from('student-photos').getPublicUrl(path);
      const photoUrl = `${publicUrl}?t=${Date.now()}`;

      await supabase.from('students').update({ photo_url: photoUrl } as any).eq('id', student.id);
      setStudent({ ...student, photo_url: photoUrl });
      setEditingPhoto(false);
      toast.success(t('common.success') || 'Photo updated!');
    } catch (err: any) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!student) return;
    setUploading(true);
    try {
      await supabase.from('students').update({ photo_url: null } as any).eq('id', student.id);
      setStudent({ ...student, photo_url: null });
      setEditingPhoto(false);
      toast.success('Photo removed');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !student) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File must be less than 10MB');
      return;
    }

    setUploadingDoc(true);
    try {
      const ext = file.name.split('.').pop();
      const docId = crypto.randomUUID();
      const storagePath = `${user!.id}/${docType}_${docId}.${ext}`;

      const { error: uploadErr } = await supabase.storage.from('student-documents').upload(storagePath, file);
      if (uploadErr) throw uploadErr;

      // For private bucket, we'll use signed URLs
      const newDoc: StudentDoc = {
        id: docId,
        name: file.name,
        type: docType,
        url: storagePath,
        uploaded_at: new Date().toISOString(),
        storage_path: storagePath,
      };

      const updatedDocs = [...documents, newDoc];
      await supabase.from('students').update({ documents: updatedDocs as any } as any).eq('id', student.id);
      setDocuments(updatedDocs);
      toast.success('Document uploaded!');
    } catch (err: any) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploadingDoc(false);
      if (docInputRef.current) docInputRef.current.value = '';
    }
  };

  const handleDeleteDoc = async (doc: StudentDoc) => {
    if (!student) return;
    try {
      await supabase.storage.from('student-documents').remove([doc.storage_path]);
      const updatedDocs = documents.filter(d => d.id !== doc.id);
      await supabase.from('students').update({ documents: updatedDocs as any } as any).eq('id', student.id);
      setDocuments(updatedDocs);
      toast.success('Document deleted');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleViewDoc = async (doc: StudentDoc) => {
    try {
      const { data, error } = await supabase.storage.from('student-documents').createSignedUrl(doc.storage_path, 300);
      if (error) throw error;
      window.open(data.signedUrl, '_blank');
    } catch (err: any) {
      toast.error(err.message || 'Could not open document');
    }
  };

  const docTypeLabels: Record<string, string> = {
    aadhaar: 'Aadhaar Card',
    marksheet_10: '10th Marksheet',
    marksheet_12: '12th Marksheet',
    photo_id: 'Photo ID',
    birth_certificate: 'Birth Certificate',
    transfer_certificate: 'Transfer Certificate',
    other: 'Other',
  };

  const fields = student ? [
    { label: t('common.name'), value: student.name },
    { label: 'Roll Number', value: student.roll_number },
    { label: t('students.fatherName'), value: student.father_name },
    { label: t('students.motherName'), value: student.mother_name },
    { label: t('common.phone'), value: student.phone },
    { label: t('common.email'), value: student.email || profile?.email },
    { label: t('students.currentClass'), value: student.current_class },
    { label: t('students.board'), value: student.board },
    { label: t('students.targetExam'), value: student.target_exam },
    { label: t('students.admissionDate'), value: student.admission_date },
    { label: t('students.aadhaar'), value: student.aadhaar },
  ] : [];

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <User className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">{t('studentPortal.profile')}</h1>
        </div>

        {/* Profile Photo Section */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="relative group">
                <Avatar className="h-24 w-24 border-2 border-primary/20">
                  {student?.photo_url ? (
                    <AvatarImage src={student.photo_url} alt={student?.name} />
                  ) : null}
                  <AvatarFallback className="text-2xl bg-primary/10 text-primary">
                    {student?.name?.charAt(0)?.toUpperCase() || '?'}
                  </AvatarFallback>
                </Avatar>
                <Dialog open={editingPhoto} onOpenChange={setEditingPhoto}>
                  <DialogTrigger asChild>
                    <Button
                      size="icon"
                      variant="secondary"
                      className="absolute -bottom-1 -right-1 h-8 w-8 rounded-full shadow-md"
                    >
                      <Camera className="h-4 w-4" />
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                      <DialogTitle>Profile Photo</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      {student?.photo_url && (
                        <div className="flex justify-center">
                          <img src={student.photo_url} alt="Current" className="h-32 w-32 rounded-full object-cover border" />
                        </div>
                      )}
                      <div className="flex gap-2">
                        <Button
                          className="flex-1"
                          onClick={() => photoInputRef.current?.click()}
                          disabled={uploading}
                        >
                          {uploading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Upload className="h-4 w-4 mr-2" />}
                          {student?.photo_url ? 'Change Photo' : 'Upload Photo'}
                        </Button>
                        {student?.photo_url && (
                          <Button variant="destructive" onClick={handleRemovePhoto} disabled={uploading}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                      <input
                        ref={photoInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handlePhotoUpload}
                      />
                      <p className="text-xs text-muted-foreground text-center">Max 5MB. JPG, PNG supported.</p>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
              <div>
                <h2 className="text-xl font-bold">{student?.name || '-'}</h2>
                <p className="text-muted-foreground">{student?.roll_number ? `Roll: ${student.roll_number}` : ''}</p>
                <p className="text-sm text-muted-foreground">{profile?.email}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Personal Info */}
        <Card>
          <CardHeader><CardTitle>{t('students.personalInfo')}</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {fields.map((f, i) => (
                <div key={i}>
                  <p className="text-sm text-muted-foreground">{f.label}</p>
                  <p className="font-medium">{f.value || '-'}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Enrolled Batches */}
        <Card>
          <CardHeader><CardTitle>{t('students.enrolledBatches')}</CardTitle></CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {batches.map(b => <Badge key={b.id}>{b.batches?.name}</Badge>)}
              {batches.length === 0 && <p className="text-muted-foreground">{t('students.noBatches')}</p>}
            </div>
          </CardContent>
        </Card>

        {/* Documents Section */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Documents
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Upload new document */}
            <div className="flex flex-col sm:flex-row gap-3 p-4 border rounded-lg bg-muted/30">
              <div className="flex-1">
                <Label className="text-sm mb-1 block">Document Type</Label>
                <Select value={docType} onValueChange={setDocType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(docTypeLabels).map(([key, label]) => (
                      <SelectItem key={key} value={key}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button
                  onClick={() => docInputRef.current?.click()}
                  disabled={uploadingDoc}
                  size="sm"
                >
                  {uploadingDoc ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Upload className="h-4 w-4 mr-2" />}
                  Upload
                </Button>
                <input
                  ref={docInputRef}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  className="hidden"
                  onChange={handleDocUpload}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Accepted: PDF, JPG, PNG. Max 10MB per file.</p>

            {/* Document list */}
            {documents.length > 0 ? (
              <div className="space-y-2">
                {documents.map(doc => (
                  <div key={doc.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="h-5 w-5 text-primary shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{doc.name}</p>
                        <p className="text-xs text-muted-foreground">
                          <Badge variant="outline" className="mr-2 text-xs">{docTypeLabels[doc.type] || doc.type}</Badge>
                          {new Date(doc.uploaded_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleViewDoc(doc)}>
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDeleteDoc(doc)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">No documents uploaded yet</p>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
