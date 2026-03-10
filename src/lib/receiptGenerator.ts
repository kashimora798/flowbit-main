// Professional branded receipt generator
// Uses institute_settings for branding

export interface ReceiptLineItem {
  description: string;
  amount: number;
  installmentNumber?: number;
  dueDate?: string;
}

export interface ReceiptData {
  receiptNumber: string;
  studentName: string;
  rollNumber?: string;
  feeStructureName?: string;
  installmentNumber?: number;
  amount: number;
  paymentMode: string;
  paymentDate: string;
  notes?: string;
  // Online payment transaction reference
  transactionId?: string;
  // Partial payment details
  isPartialPayment?: boolean;
  installmentTotal?: number;
  totalPaidSoFar?: number;
  remainingBalance?: number;
  // Month/period info
  feeMonth?: string;
  feePeriod?: string;
  // Discount info
  discountAmount?: number;
  discountReason?: string;
  // Multi-installment consolidated receipt
  lineItems?: ReceiptLineItem[];
  institute: {
    name: string;
    logoUrl?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
    phone?: string | null;
    email?: string | null;
    gstNumber?: string | null;
    gstPercentage?: number | null;
    panNumber?: string | null;
    website?: string | null;
  };
}

function numberToWords(num: number): string {
  if (num === 0) return 'Zero';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convert(n: number): string {
    if (n < 20) return ones[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
    if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' and ' + convert(n % 100) : '');
    if (n < 100000) return convert(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 ? ' ' + convert(n % 1000) : '');
    if (n < 10000000) return convert(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 ? ' ' + convert(n % 100000) : '');
    return convert(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 ? ' ' + convert(n % 10000000) : '');
  }

  const intPart = Math.floor(num);
  const decPart = Math.round((num - intPart) * 100);
  let result = convert(intPart) + ' Rupees';
  if (decPart > 0) result += ' and ' + convert(decPart) + ' Paise';
  return result + ' Only';
}

function buildAddress(inst: ReceiptData['institute']): string {
  const parts = [inst.address, inst.city, inst.state, inst.pincode].filter(Boolean);
  return parts.join(', ');
}

export function generateReceiptHTML(data: ReceiptData): string {
  const addr = buildAddress(data.institute);
  const amountWords = numberToWords(data.amount);
  const hasGST = data.institute.gstNumber && data.institute.gstPercentage;
  const gstAmount = hasGST ? (data.amount * (data.institute.gstPercentage! / (100 + data.institute.gstPercentage!))) : 0;
  const baseAmount = hasGST ? data.amount - gstAmount : data.amount;

  return `<!DOCTYPE html>
<html><head><title>Receipt - ${data.receiptNumber}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 30px; max-width: 700px; margin: 0 auto; color: #1a1a1a; }
  .receipt-border { border: 2px solid #1a1a1a; padding: 25px; }
  .header { text-align: center; border-bottom: 2px solid #1a1a1a; padding-bottom: 15px; margin-bottom: 15px; }
  .header .logo { max-height: 60px; margin-bottom: 8px; }
  .header h1 { font-size: 22px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; }
  .header .tagline { font-size: 11px; color: #555; margin-top: 2px; }
  .header .contact { font-size: 11px; color: #666; margin-top: 4px; }
  .receipt-title { text-align: center; font-size: 16px; font-weight: 700; text-transform: uppercase; background: #f0f0f0; padding: 6px; margin-bottom: 15px; letter-spacing: 2px; border: 1px solid #ddd; }
  .meta-row { display: flex; justify-content: space-between; margin-bottom: 12px; font-size: 13px; }
  .meta-row .label { font-weight: 600; color: #444; }
  .details-table { width: 100%; border-collapse: collapse; margin: 15px 0; }
  .details-table th { background: #f5f5f5; text-align: left; padding: 8px 10px; border: 1px solid #ddd; font-size: 12px; font-weight: 600; text-transform: uppercase; color: #555; }
  .details-table td { padding: 8px 10px; border: 1px solid #ddd; font-size: 13px; }
  .details-table .amount-col { text-align: right; font-weight: 600; }
  .total-row td { font-weight: 700 !important; font-size: 15px !important; background: #f9f9f9; }
  .amount-words { font-size: 12px; font-style: italic; color: #333; padding: 8px 0; border-top: 1px dashed #ccc; margin-top: 5px; }
  .gst-info { font-size: 11px; color: #666; margin-top: 4px; }
  .footer { margin-top: 30px; display: flex; justify-content: space-between; align-items: flex-end; }
  .footer .stamp { text-align: center; }
  .footer .stamp .line { width: 180px; border-top: 1px solid #333; margin-top: 50px; padding-top: 4px; font-size: 11px; color: #555; }
  .footer-note { text-align: center; margin-top: 20px; font-size: 10px; color: #999; border-top: 1px solid #eee; padding-top: 8px; }
  @media print { body { padding: 15px; } .no-print { display: none !important; } }
  .print-actions { text-align: center; margin-bottom: 20px; }
  .print-actions button { padding: 8px 20px; margin: 0 5px; font-size: 14px; cursor: pointer; border: 1px solid #333; background: #fff; border-radius: 4px; }
  .print-actions button:hover { background: #f0f0f0; }
</style></head><body>
<div class="print-actions no-print">
  <button onclick="window.print()">🖨️ Print Receipt</button>
  <button onclick="window.close()">✕ Close</button>
</div>
<div class="receipt-border">
  <div class="header">
    ${data.institute.logoUrl ? `<img src="${data.institute.logoUrl}" class="logo" alt="Logo" />` : ''}
    <h1>${data.institute.name}</h1>
    ${addr ? `<p class="contact">${addr}</p>` : ''}
    ${data.institute.phone || data.institute.email ? `<p class="contact">${[data.institute.phone ? 'Ph: ' + data.institute.phone : '', data.institute.email ? 'Email: ' + data.institute.email : ''].filter(Boolean).join(' | ')}</p>` : ''}
    ${data.institute.gstNumber ? `<p class="contact">GSTIN: ${data.institute.gstNumber}</p>` : ''}
    ${data.institute.panNumber ? `<p class="contact">PAN: ${data.institute.panNumber}</p>` : ''}
  </div>
  <div class="receipt-title">Fee Payment Receipt</div>
  <div class="meta-row">
    <div><span class="label">Receipt No:</span> ${data.receiptNumber}</div>
    <div><span class="label">Date:</span> ${data.paymentDate}</div>
  </div>
  <div class="meta-row">
    <div><span class="label">Student Name:</span> ${data.studentName}</div>
    ${data.rollNumber ? `<div><span class="label">Roll No:</span> ${data.rollNumber}</div>` : ''}
  </div>
   ${data.feeStructureName ? `<div class="meta-row"><div><span class="label">Fee Structure:</span> ${data.feeStructureName}</div>${data.installmentNumber ? `<div><span class="label">Installment:</span> #${data.installmentNumber}</div>` : ''}</div>` : ''}
   ${data.feeMonth ? `<div class="meta-row"><div><span class="label">Fee For:</span> ${data.feeMonth}</div></div>` : ''}
   ${data.feePeriod ? `<div class="meta-row"><div><span class="label">Fee Period:</span> ${data.feePeriod}</div></div>` : ''}
   
   <table class="details-table">
     <thead><tr><th>Description</th><th style="text-align:right">Amount (₹)</th></tr></thead>
     <tbody>
       ${data.lineItems && data.lineItems.length > 1 ? `
         ${data.lineItems.map(item => `
           <tr><td>${item.description}${item.dueDate ? ' (Due: ' + item.dueDate + ')' : ''}</td><td class="amount-col">₹${item.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td></tr>
         `).join('')}
       ` : hasGST ? `
         <tr><td>Fee Amount (Before Tax)</td><td class="amount-col">₹${baseAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td></tr>
         <tr><td>GST @ ${data.institute.gstPercentage}%</td><td class="amount-col">₹${gstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td></tr>
       ` : `
         <tr><td>Fee Payment${data.feeStructureName ? ' - ' + data.feeStructureName : ''}${data.installmentNumber ? ' (Installment #' + data.installmentNumber + ')' : ''}${data.feeMonth ? ' [' + data.feeMonth + ']' : ''}</td><td class="amount-col">₹${data.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td></tr>
       `}
       ${data.discountAmount && data.discountAmount > 0 ? `
         <tr style="color:#16a34a"><td>Discount${data.discountReason ? ' (' + data.discountReason + ')' : ''}</td><td class="amount-col" style="color:#16a34a">-₹${data.discountAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td></tr>
       ` : ''}
       <tr class="total-row"><td>${data.isPartialPayment ? 'Amount Paid (Partial)' : 'Total Amount'}</td><td class="amount-col">₹${data.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td></tr>
     </tbody>
   </table>
   ${data.isPartialPayment && data.installmentTotal ? `
   <table class="details-table" style="margin-top:8px">
     <tbody>
       <tr><td>Installment Total</td><td class="amount-col">₹${data.installmentTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td></tr>
       <tr><td>Total Paid So Far</td><td class="amount-col">₹${(data.totalPaidSoFar || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td></tr>
       <tr style="color:#c00;font-weight:600"><td>Remaining Balance</td><td class="amount-col">₹${(data.remainingBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td></tr>
     </tbody>
   </table>` : ''}
   <div class="amount-words"><strong>Amount in words:</strong> ${amountWords}</div>
   <div class="meta-row" style="margin-top:10px">
     <div><span class="label">Payment Mode:</span> ${data.paymentMode.replace(/_/g, ' ').toUpperCase()}</div>
     ${data.transactionId ? `<div><span class="label">Transaction ID:</span> ${data.transactionId}</div>` : ''}
   </div>
   ${data.notes ? `<div class="meta-row"><div><span class="label">Remarks:</span> ${data.notes}</div></div>` : ''}
  
  <div class="footer">
    <div class="stamp"><div class="line">Student/Parent Signature</div></div>
    <div class="stamp"><div class="line">Authorized Signatory</div></div>
  </div>
  <div class="footer-note">This is a computer-generated receipt. ${data.institute.website ? '| ' + data.institute.website : ''}</div>
</div>
</body></html>`;
}

export function openReceiptWindow(data: ReceiptData) {
  const html = generateReceiptHTML(data);
  const win = window.open('', '_blank', 'width=750,height=900');
  if (win) {
    win.document.write(html);
    win.document.close();
  }
}

export function printMultipleReceipts(receipts: ReceiptData[]) {
  const allHtml = receipts.map(r => generateReceiptHTML(r)).join('<div style="page-break-after:always"></div>');
  const win = window.open('', '_blank');
  if (win) {
    win.document.write(`<html><head><title>Receipts</title></head><body>${allHtml}<script>window.onload=function(){window.print()}<\/script></body></html>`);
    win.document.close();
  }
}
