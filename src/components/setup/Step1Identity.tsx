import React, { useState } from 'react';
import { useSetupWizard } from '@/contexts/SetupWizardContext';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Button } from '@/components/ui/button';
import { Sparkles, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

const INSTITUTE_TYPES = [
  { value: 'coaching', label: 'Coaching Center' },
  { value: 'school', label: 'School' },
  { value: 'college', label: 'College' },
  { value: 'online', label: 'Online Academy' },
  { value: 'skill', label: 'Skill Training' },
  { value: 'test_prep', label: 'Test Prep' },
];

const STUDENT_COUNTS = [
  '1-50', '51-200', '201-500', '501-1000', '1000+'
];

export default function Step1Identity() {
  const { data, updateData } = useSetupWizard();
  const [generating, setGenerating] = useState(false);

  const generateDescription = async () => {
    if (!data.name) {
      toast({ title: 'Enter institute name first', variant: 'destructive' });
      return;
    }
    setGenerating(true);
    try {
      const { data: result, error } = await supabase.functions.invoke('generate-description', {
        body: { institute_name: data.name, institute_type: data.institute_type, established_year: data.established_year }
      });
      if (error) throw error;
      if (result?.error) throw new Error(result.error);
      updateData({ description: result.description });
      toast({ title: 'Description generated!' });
    } catch (e: any) {
      toast({ title: 'Failed to generate', description: e.message, variant: 'destructive' });
    }
    setGenerating(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">Welcome! Let's set up your institute</h2>
        <p className="text-slate-500 mt-1">Start with the basics — tell us about your organization so we can tailor the experience.</p>
      </div>

      <div className="space-y-4 bg-white rounded-xl border p-6">
        <div>
          <Label htmlFor="inst-name">Institute Full Name *</Label>
          <Input id="inst-name" placeholder="e.g., Apex Coaching Institute" value={data.name} onChange={e => updateData({ name: e.target.value })} />
        </div>

        <div>
          <Label htmlFor="inst-tagline">Tagline / Motto</Label>
          <Input id="inst-tagline" placeholder="e.g., Shaping Tomorrow's Leaders" value={data.tagline} onChange={e => updateData({ tagline: e.target.value })} />
        </div>

        <div>
          <Label htmlFor="inst-desc">About Your Institute</Label>
          <Textarea id="inst-desc" placeholder="Describe your institute..." rows={4} value={data.description} onChange={e => updateData({ description: e.target.value })} />
          <Button variant="ghost" size="sm" className="mt-1 text-primary" onClick={generateDescription} disabled={generating}>
            {generating ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1" />}
            Generate with AI
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="inst-year">Established Year</Label>
            <Input id="inst-year" type="number" placeholder="2024" value={data.established_year} onChange={e => updateData({ established_year: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="inst-reg">Registration Number</Label>
            <Input id="inst-reg" placeholder="REG/2024/XXXX" value={data.registration_number} onChange={e => updateData({ registration_number: e.target.value })} />
          </div>
        </div>

        <div>
          <Label className="text-slate-700 font-medium">Institute Type *</Label>
          <RadioGroup value={data.institute_type} onValueChange={v => updateData({ institute_type: v })} className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-3">
            {INSTITUTE_TYPES.map(t => (
              <div key={t.value} className={`flex items-center space-x-2 border rounded-lg p-3 cursor-pointer transition-all ${data.institute_type === t.value ? 'bg-primary/5 border-primary shadow-sm' : 'hover:bg-slate-50'}`}>
                <RadioGroupItem value={t.value} id={`type-${t.value}`} className="sr-only" />
                <Label htmlFor={`type-${t.value}`} className="font-normal cursor-pointer w-full text-center">{t.label}</Label>
              </div>
            ))}
          </RadioGroup>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
          <div>
            <Label className="text-slate-700 font-medium">Expected Student Count</Label>
            <RadioGroup value={data.student_count_estimate} onValueChange={v => updateData({ student_count_estimate: v })} className="flex flex-wrap gap-2 mt-3">
               {STUDENT_COUNTS.map(c => (
                 <div key={c} className={`border rounded-md px-3 py-1.5 text-sm cursor-pointer transition-all ${data.student_count_estimate === c ? 'bg-primary text-primary-foreground border-primary' : 'bg-white hover:bg-slate-50' }`} onClick={() => updateData({ student_count_estimate: c })}>
                   {c}
                 </div>
               ))}
            </RadioGroup>
          </div>
          <div>
            <Label htmlFor="inst-branches" className="text-slate-700 font-medium">Number of Branches</Label>
            <Input id="inst-branches" type="number" min="1" max="100" placeholder="e.g., 1" className="mt-3" value={data.branch_count} onChange={e => updateData({ branch_count: e.target.value })} />
            <p className="text-xs text-muted-foreground mt-1">Leave as 1 if single location.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
