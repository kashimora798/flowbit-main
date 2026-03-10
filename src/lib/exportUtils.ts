import * as XLSX from 'xlsx';

// Simple CSV/Excel export utilities
export function exportToCSV(data: Record<string, any>[], filename: string) {
  if (data.length === 0) return;
  const headers = Object.keys(data[0]);
  const csvRows = [
    headers.join(','),
    ...data.map(row =>
      headers.map(h => {
        const val = row[h] ?? '';
        const str = String(val).replace(/"/g, '""');
        return `"${str}"`;
      }).join(',')
    ),
  ];
  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportToExcel(data: Record<string, any>[], filename: string, sheetName = 'Sheet1') {
  if (data.length === 0) return;
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

export function printTable(title: string, data: Record<string, any>[]) {
  if (data.length === 0) return;
  const headers = Object.keys(data[0]);
  const rows = data.map(row => `<tr>${headers.map(h => `<td style="padding:6px 10px;border:1px solid #ddd;">${row[h] ?? ''}</td>`).join('')}</tr>`).join('');
  const html = `<!DOCTYPE html><html><head><title>${title}</title><style>
    body{font-family:Arial,sans-serif;padding:20px}
    h1{font-size:18px;margin-bottom:10px}
    table{border-collapse:collapse;width:100%}
    th{background:#f5f5f5;padding:8px 10px;border:1px solid #ddd;text-align:left;font-size:12px}
    td{font-size:12px}
    @media print{body{padding:10px}}
  </style></head><body>
    <h1>${title}</h1>
    <table><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>
    <script>window.onload=function(){window.print()}</script>
  </body></html>`;
  const win = window.open('', '_blank');
  if (win) { win.document.write(html); win.document.close(); }
}

export function printReceipt(receipt: {
  receiptNumber: string;
  studentName: string;
  amount: number;
  paymentMode: string;
  paymentDate: string;
  instituteName?: string;
  notes?: string;
}) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Receipt - ${receipt.receiptNumber}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 40px; max-width: 500px; margin: 0 auto; }
        .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 10px; margin-bottom: 20px; }
        .header h1 { font-size: 18px; margin: 0; }
        .header p { margin: 4px 0; color: #666; font-size: 12px; }
        .receipt-title { text-align: center; font-size: 16px; font-weight: bold; margin: 15px 0; text-transform: uppercase; }
        .details { width: 100%; border-collapse: collapse; }
        .details td { padding: 8px 4px; border-bottom: 1px solid #eee; font-size: 13px; }
        .details td:first-child { font-weight: bold; width: 40%; color: #555; }
        .amount { font-size: 22px; font-weight: bold; text-align: center; margin: 20px 0; color: #2563eb; }
        .footer { text-align: center; margin-top: 30px; font-size: 11px; color: #999; }
        @media print { body { padding: 20px; } }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>${receipt.instituteName || 'Pinnacle Academy'}</h1>
        <p>Fee Payment Receipt</p>
      </div>
      <div class="receipt-title">Payment Receipt</div>
      <table class="details">
        <tr><td>Receipt No.</td><td>${receipt.receiptNumber}</td></tr>
        <tr><td>Student Name</td><td>${receipt.studentName}</td></tr>
        <tr><td>Payment Date</td><td>${receipt.paymentDate}</td></tr>
        <tr><td>Payment Mode</td><td>${receipt.paymentMode.toUpperCase()}</td></tr>
        ${receipt.notes ? `<tr><td>Notes</td><td>${receipt.notes}</td></tr>` : ''}
      </table>
      <div class="amount">₹${receipt.amount.toLocaleString()}</div>
      <div class="footer">This is a computer-generated receipt. No signature required.</div>
      <script>window.onload = function() { window.print(); }</script>
    </body>
    </html>
  `;
  const win = window.open('', '_blank');
  if (win) {
    win.document.write(html);
    win.document.close();
  }
}
