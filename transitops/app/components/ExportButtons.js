'use client';

import { Download } from 'lucide-react';

export default function ExportButtons({ 
  data = [], 
  headers = [], 
  pdfTitle = "Report", 
  pdfHeaders = [], 
  pdfBody = [], 
  filename = "export" 
}) {
  
  const handleCSV = () => {
    if (!data.length) return;
    const csvHeaders = headers.length ? headers : Object.keys(data[0]);
    const csvContent = [
      csvHeaders.join(','),
      ...data.map(row => 
        csvHeaders.map(header => {
          const val = row[header] !== undefined && row[header] !== null ? row[header] : '';
          return `"${String(val).replace(/"/g, '""')}"`;
        }).join(',')
      )
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `${filename}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePDF = async () => {
    try {
      const jsPDF = (await import('jspdf')).default;
      await import('jspdf-autotable');
      const doc = new jsPDF();
      
      // Title
      doc.setFontSize(20);
      doc.setTextColor(99, 102, 241);
      doc.text(pdfTitle, 14, 22);
      
      // Date
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 30);
      
      // AutoTable
      doc.autoTable({
        startY: 38,
        head: pdfHeaders,
        body: pdfBody,
        theme: 'grid',
        headStyles: { fillColor: [99, 102, 241] },
      });
      
      doc.save(`${filename}.pdf`);
    } catch (e) {
      console.error("PDF generation failed:", e);
    }
  };

  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <button className="btn btn-secondary btn-sm" onClick={handleCSV}>
        <Download size={14} /> Export CSV
      </button>
      <button className="btn btn-primary btn-sm" onClick={handlePDF}>
        <Download size={14} /> Export PDF
      </button>
    </div>
  );
}
