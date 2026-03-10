import React from 'react';
import { useSetupWizard } from '@/contexts/SetupWizardContext';
import { Button } from '@/components/ui/button';
import { Check, Pencil, MapPin, Phone, Mail, Globe, Sparkles } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

const AVAILABLE_FEATURES = [
  { id: 'attendance', label: 'Attendance Tracking', desc: 'Manage daily roll calls and reports' },
  { id: 'finance', label: 'Fee Management', desc: 'Collect fees, generate receipts, tracking' },
  { id: 'lms', label: 'Learning Management (LMS)', desc: 'Share study material to students' },
  { id: 'exams', label: 'Online Exams', desc: 'Secure objective and subjective tests' },
  { id: 'leads', label: 'Lead Management', desc: 'Track admissions and enquiries' },
  { id: 'whatsapp', label: 'WhatsApp Marketing', desc: 'Bulk notifications and alerts' },
];

interface SectionProps {
  title: string;
  stepNum: number;
  children: React.ReactNode;
  onEdit: () => void;
}

function ReviewSection({ title, children, onEdit }: SectionProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200/60 p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between mb-3 border-b pb-3">
        <div className="flex items-center gap-2">
          <div className="bg-primary/10 p-1.5 rounded-md">
            <Check className="h-4 w-4 text-primary" strokeWidth={3} />
          </div>
          <h3 className="font-semibold text-slate-800">{title}</h3>
        </div>
        <Button variant="ghost" size="sm" onClick={onEdit} className="text-muted-foreground hover:text-primary"><Pencil className="h-3 w-3 mr-1" /> Edit</Button>
      </div>
      <div className="text-sm text-slate-600 space-y-1">{children}</div>
    </div>
  );
}

interface Step6ReviewProps {
  onGoToStep: (step: number) => void;
}

export default function Step6Review({ onGoToStep }: Step6ReviewProps) {
  const { data, updateData } = useSetupWizard();

  const toggleFeature = (id: string) => {
    const fw = data.features_wanted || [];
    if (fw.includes(id)) {
      updateData({ features_wanted: fw.filter(f => f !== id) });
    } else {
      updateData({ features_wanted: [...fw, id] });
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">Ready for Launch! 🚀</h2>
        <p className="text-slate-500 mt-1">Review your workspace configuration and select the features you need.</p>
      </div>

      {/* Feature Selection */}
      <div className="bg-gradient-to-br from-primary/5 to-primary/10 rounded-2xl border border-primary/20 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="h-5 w-5 text-primary" />
          <h3 className="font-bold text-lg text-slate-800">Tailor Your Experience</h3>
        </div>
        <p className="text-sm text-slate-600 mb-4">Which modules do you plan to use actively? (You can change this later)</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {AVAILABLE_FEATURES.map(f => {
            const isChecked = (data.features_wanted || []).includes(f.id);
            return (
              <div 
                key={f.id} 
                className={`flex items-start space-x-3 p-3 rounded-xl border cursor-pointer transition-all ${isChecked ? 'bg-white border-primary shadow-sm' : 'bg-white/50 border-transparent hover:bg-white'}`}
                onClick={() => toggleFeature(f.id)}
              >
                <Checkbox id={`feat-${f.id}`} checked={isChecked} onCheckedChange={() => toggleFeature(f.id)} className="mt-1" />
                <div className="grid gap-1.5 leading-none cursor-pointer">
                  <Label htmlFor={`feat-${f.id}`} className="font-medium text-slate-800 cursor-pointer">{f.label}</Label>
                  <p className="text-xs text-slate-500">{f.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Institute Preview Card */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5 shadow-sm">
        {data.logo_url ? (
           <img src={data.logo_url} alt="Logo" className="h-20 w-20 object-contain rounded-xl border bg-slate-50 p-1 shadow-sm" />
        ) : (
           <div className="h-20 w-20 rounded-xl bg-slate-100 border flex items-center justify-center text-slate-400 font-bold text-2xl shadow-sm">
             {data.name?.charAt(0) || 'I'}
           </div>
        )}
        <div className="flex-1">
          <h3 className="text-xl font-bold text-slate-800">{data.name || 'Your Institute'}</h3>
          {data.tagline && <p className="text-sm text-slate-500 mt-1 italic">"{data.tagline}"</p>}
          <div className="flex flex-wrap gap-4 mt-3 text-xs text-slate-600 font-medium">
            {data.city && <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-primary" />{data.city}, {data.state}</span>}
            {data.phone && <span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 text-primary" />{data.phone}</span>}
            {data.email && <span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5 text-primary" />{data.email}</span>}
            {data.website && <span className="flex items-center gap-1.5"><Globe className="h-3.5 w-3.5 text-primary" />{data.website}</span>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Sections summary */}
        <ReviewSection title="Identity" stepNum={1} onEdit={() => onGoToStep(1)}>
          <p><strong>Type:</strong> {data.institute_type}</p>
          <p><strong>Students:</strong> {data.student_count_estimate}</p>
          <p><strong>Branches:</strong> {data.branch_count}</p>
          {data.established_year && <p><strong>Est:</strong> {data.established_year}</p>}
        </ReviewSection>

        <ReviewSection title="Contact" stepNum={3} onEdit={() => onGoToStep(3)}>
          <p><strong>Email:</strong> {data.email}</p>
          <p><strong>Phone:</strong> {data.phone}</p>
          <p><strong>City:</strong> {data.city}</p>
        </ReviewSection>

        <ReviewSection title="Academic" stepNum={4} onEdit={() => onGoToStep(4)}>
          <p><strong>System:</strong> {data.grading_system}</p>
          <p><strong>Pass Marks:</strong> {data.passing_marks} / {data.max_marks}</p>
          <p><strong>Schedule:</strong> {data.working_hours_start} - {data.working_hours_end}</p>
        </ReviewSection>

        <ReviewSection title="Financial" stepNum={5} onEdit={() => onGoToStep(5)}>
          <p><strong>Currency:</strong> {data.currency} ({data.currency_symbol})</p>
          <p><strong>Receipt Mode:</strong> {data.receipt_prefix}-XXXX</p>
          {data.gst_number && <p><strong>GST:</strong> {data.gst_number}</p>}
        </ReviewSection>
      </div>

    </div>
  );
}
