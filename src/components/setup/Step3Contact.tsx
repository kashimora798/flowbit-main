import React from 'react';
import { useSetupWizard } from '@/contexts/SetupWizardContext';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Globe, Facebook, Instagram, Youtube, Twitter, Linkedin, Send } from 'lucide-react';

export default function Step3Contact() {
  const { data, updateData } = useSetupWizard();
  const u = (key: string) => (e: React.ChangeEvent<HTMLInputElement>) => updateData({ [key]: e.target.value } as any);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Contact & Location</h2>
        <p className="text-muted-foreground mt-1">How can students and parents reach you?</p>
      </div>

      {/* Communication */}
      <div className="bg-white rounded-xl border p-6 space-y-4">
        <h3 className="font-semibold">Communication</h3>
        <div className="grid grid-cols-2 gap-4">
          <div><Label>Primary Email *</Label><Input placeholder="admin@institute.com" value={data.email} onChange={u('email')} /></div>
          <div><Label>Support Email</Label><Input placeholder="support@institute.com" value={data.email_support} onChange={u('email_support')} /></div>
          <div><Label>Primary Phone *</Label><Input placeholder="+91 98765 43210" value={data.phone} onChange={u('phone')} /></div>
          <div><Label>Secondary Phone</Label><Input placeholder="+91 98765 43211" value={data.phone_secondary} onChange={u('phone_secondary')} /></div>
        </div>
        <div><Label>WhatsApp Number</Label><Input placeholder="+91 98765 43210" value={data.whatsapp_number} onChange={u('whatsapp_number')} /></div>
      </div>

      {/* Address */}
      <div className="bg-white rounded-xl border p-6 space-y-4">
        <h3 className="font-semibold">Address</h3>
        <div><Label>Address Line 1 *</Label><Input placeholder="123, Education Lane" value={data.address} onChange={u('address')} /></div>
        <div><Label>Address Line 2</Label><Input placeholder="Near City Mall" value={data.address_line2} onChange={u('address_line2')} /></div>
        <div className="grid grid-cols-3 gap-4">
          <div><Label>City *</Label><Input placeholder="Mumbai" value={data.city} onChange={u('city')} /></div>
          <div><Label>State *</Label><Input placeholder="Maharashtra" value={data.state} onChange={u('state')} /></div>
          <div><Label>Pincode *</Label><Input placeholder="400001" value={data.pincode} onChange={u('pincode')} /></div>
        </div>
      </div>

      {/* Social Media */}
      <div className="bg-white rounded-xl border p-6 space-y-4">
        <h3 className="font-semibold">Social Media & Website</h3>
        <div className="grid grid-cols-2 gap-4">
          {[
            { key: 'website', label: 'Website', icon: Globe, placeholder: 'https://www.institute.com' },
            { key: 'facebook_url', label: 'Facebook', icon: Facebook, placeholder: 'https://facebook.com/...' },
            { key: 'instagram_url', label: 'Instagram', icon: Instagram, placeholder: 'https://instagram.com/...' },
            { key: 'youtube_url', label: 'YouTube', icon: Youtube, placeholder: 'https://youtube.com/...' },
            { key: 'twitter_url', label: 'Twitter', icon: Twitter, placeholder: 'https://twitter.com/...' },
            { key: 'linkedin_url', label: 'LinkedIn', icon: Linkedin, placeholder: 'https://linkedin.com/...' },
            { key: 'telegram_url', label: 'Telegram', icon: Send, placeholder: 'https://t.me/...' },
          ].map(({ key, label, icon: Icon, placeholder }) => (
            <div key={key} className="flex items-center gap-2">
              <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
              <div className="flex-1">
                <Label className="text-xs">{label}</Label>
                <Input placeholder={placeholder} value={(data as any)[key] || ''} onChange={u(key)} className="h-9" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
