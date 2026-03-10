import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useLanguage } from '@/contexts/LanguageContext';

interface SubjectSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  courseId?: string;
  /** Show "All" option for filters */
  showAll?: boolean;
  className?: string;
}

export function SubjectSelect({ value, onValueChange, placeholder, courseId, showAll, className }: SubjectSelectProps) {
  const { t } = useLanguage();
  const [subjects, setSubjects] = useState<{ id: string; name: string; code: string | null; color: string | null }[]>([]);

  useEffect(() => {
    const fetch = async () => {
      if (courseId) {
        // Query via junction table for course-specific subjects
        const { data } = await supabase
          .from('course_subjects')
          .select('subject_id, subjects(id, name, code, color)')
          .eq('course_id', courseId);
        const subs = (data || [])
          .map((cs: any) => cs.subjects)
          .filter(Boolean)
          .sort((a: any, b: any) => a.name.localeCompare(b.name));
        setSubjects(subs);
      } else {
        // All active subjects
        const { data } = await supabase
          .from('subjects')
          .select('id, name, code, color')
          .eq('is_active', true)
          .order('name');
        setSubjects(data || []);
      }
    };
    fetch();
  }, [courseId]);

  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger className={className}>
        <SelectValue placeholder={placeholder || t('teachers.subject')} />
      </SelectTrigger>
      <SelectContent>
        {showAll && <SelectItem value="all">{t('common.all')}</SelectItem>}
        {subjects.map(s => (
          <SelectItem key={s.id} value={s.name}>
            <div className="flex items-center gap-2">
              {s.color && <div className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: s.color }} />}
              <span>{s.name}</span>
              {s.code && <span className="text-muted-foreground text-xs">({s.code})</span>}
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
