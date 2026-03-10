import React from 'react';
import { useSetupWizard } from '@/contexts/SetupWizardContext';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const MONTHS = [
  { value: '01', label: 'January' }, { value: '02', label: 'February' }, { value: '03', label: 'March' },
  { value: '04', label: 'April' }, { value: '05', label: 'May' }, { value: '06', label: 'June' },
  { value: '07', label: 'July' }, { value: '08', label: 'August' }, { value: '09', label: 'September' },
  { value: '10', label: 'October' }, { value: '11', label: 'November' }, { value: '12', label: 'December' },
];

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function Step4Academic() {
  const { data, updateData } = useSetupWizard();

  const toggleDay = (day: string) => {
    const days = data.working_days.includes(day)
      ? data.working_days.filter(d => d !== day)
      : [...data.working_days, day];
    updateData({ working_days: days });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Academic Settings</h2>
        <p className="text-muted-foreground mt-1">Configure your academic calendar and grading system.</p>
      </div>

      {/* Academic Year */}
      <div className="bg-white rounded-xl border p-6 space-y-4">
        <h3 className="font-semibold">Academic Year</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>Year Starts</Label>
            <Select value={data.academic_year_start} onValueChange={v => updateData({ academic_year_start: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{MONTHS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label>Year Ends</Label>
            <Select value={data.academic_year_end} onValueChange={v => updateData({ academic_year_end: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{MONTHS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Grading */}
      <div className="bg-white rounded-xl border p-6 space-y-4">
        <h3 className="font-semibold">Grading System</h3>
        <RadioGroup value={data.grading_system} onValueChange={v => updateData({ grading_system: v })} className="flex flex-wrap gap-4">
          {[{ v: 'percentage', l: 'Percentage (0-100)' }, { v: 'cgpa', l: 'CGPA (0-10)' }, { v: 'grades', l: 'Letter Grades' }].map(g => (
            <div key={g.v} className="flex items-center space-x-2">
              <RadioGroupItem value={g.v} id={`grade-${g.v}`} />
              <Label htmlFor={`grade-${g.v}`} className="font-normal cursor-pointer">{g.l}</Label>
            </div>
          ))}
        </RadioGroup>
        <div className="grid grid-cols-2 gap-4">
          <div><Label>Passing Marks</Label><Input type="number" value={data.passing_marks} onChange={e => updateData({ passing_marks: e.target.value })} /></div>
          <div><Label>Maximum Marks</Label><Input type="number" value={data.max_marks} onChange={e => updateData({ max_marks: e.target.value })} /></div>
        </div>
      </div>

      {/* Working Schedule */}
      <div className="bg-white rounded-xl border p-6 space-y-4">
        <h3 className="font-semibold">Working Schedule</h3>
        <div>
          <Label>Working Days</Label>
          <div className="flex flex-wrap gap-2 mt-2">
            {DAYS.map(d => (
              <button
                key={d}
                onClick={() => toggleDay(d)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  data.working_days.includes(d) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><Label>Start Time</Label><Input type="time" value={data.working_hours_start} onChange={e => updateData({ working_hours_start: e.target.value })} /></div>
          <div><Label>End Time</Label><Input type="time" value={data.working_hours_end} onChange={e => updateData({ working_hours_end: e.target.value })} /></div>
        </div>
      </div>
    </div>
  );
}
