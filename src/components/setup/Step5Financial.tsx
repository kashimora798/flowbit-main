import React from 'react';
import { useSetupWizard } from '@/contexts/SetupWizardContext';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const CURRENCIES = [
  { value: 'INR', symbol: '₹', label: 'Indian Rupee (₹)' },
  { value: 'USD', symbol: '$', label: 'US Dollar ($)' },
  { value: 'GBP', symbol: '£', label: 'British Pound (£)' },
  { value: 'EUR', symbol: '€', label: 'Euro (€)' },
];

export default function Step5Financial() {
  const { data, updateData } = useSetupWizard();

  const handleCurrency = (val: string) => {
    const cur = CURRENCIES.find(c => c.value === val);
    updateData({ currency: val, currency_symbol: cur?.symbol || val });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Fee & Financial Settings</h2>
        <p className="text-muted-foreground mt-1">Configure your fee collection and financial preferences.</p>
      </div>

      {/* Currency & Tax */}
      <div className="bg-white rounded-xl border p-6 space-y-4">
        <h3 className="font-semibold">Currency & Tax</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>Currency</Label>
            <Select value={data.currency} onValueChange={handleCurrency}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{CURRENCIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>GST Number</Label><Input placeholder="27AAAAA0000A1Z5" value={data.gst_number} onChange={e => updateData({ gst_number: e.target.value })} /></div>
        </div>
        <div><Label>GST Percentage (%)</Label><Input type="number" placeholder="18" value={data.gst_percentage} onChange={e => updateData({ gst_percentage: e.target.value })} /></div>
      </div>

      {/* Late Fee Policy */}
      <div className="bg-white rounded-xl border p-6 space-y-4">
        <h3 className="font-semibold">Late Fee Policy</h3>
        <div className="grid grid-cols-2 gap-4">
          <div><Label>Late Fee Amount ({data.currency_symbol})</Label><Input type="number" placeholder="500" value={data.late_fee_amount} onChange={e => updateData({ late_fee_amount: e.target.value })} /></div>
          <div><Label>Grace Period (days)</Label><Input type="number" placeholder="10" value={data.late_fee_after_days} onChange={e => updateData({ late_fee_after_days: e.target.value })} /></div>
        </div>
      </div>

      {/* Receipt */}
      <div className="bg-white rounded-xl border p-6 space-y-4">
        <h3 className="font-semibold">Receipt Settings</h3>
        <div>
          <Label>Receipt Prefix</Label>
          <Input placeholder="RCP" value={data.receipt_prefix} onChange={e => updateData({ receipt_prefix: e.target.value })} />
          <p className="text-xs text-muted-foreground mt-1">Preview: {data.receipt_prefix || 'RCP'}-1001, {data.receipt_prefix || 'RCP'}-1002...</p>
        </div>
      </div>
    </div>
  );
}
