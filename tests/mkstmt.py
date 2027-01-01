"""Writes a small made-up mortgage statement PDF for the tests, with no extra packages."""
LINES=['SAMPLE HOME LENDING  Mortgage Statement','Payment Due Date 01/01/2027','Interest Rate 6.000%','Unpaid Principal Balance $99,251.37',
 'Explanation of Amount Due','Principal $253.00','Interest $497.00','Escrow (Taxes and Insurance) $150.00','Regular Monthly Payment $900.00',
 'Past Payments Breakdown   Paid Last Month   Paid Year to Date','Principal $252.49 $2,990.00','Interest $497.51 $6,010.00','Escrow (Taxes and Insurance) $150.00 $1,800.00']
def make(path):
    text='BT /F1 11 Tf '+''.join('1 0 0 1 50 %d Tm (%s) Tj '%(740-18*i,l.replace('(','\\(').replace(')','\\)')) for i,l in enumerate(LINES))+'ET'
    objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
      '<< /Length %d >>\nstream\n%s\nendstream'%(len(text),text),'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
    out=b'%PDF-1.4\n';off=[]
    for n,o in enumerate(objs,1):
        off.append(len(out));out+=('%d 0 obj\n%s\nendobj\n'%(n,o)).encode()
    x=len(out);out+=('xref\n0 %d\n0000000000 65535 f \n'%(len(objs)+1)+''.join('%010d 00000 n \n'%o for o in off)+'trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF'%(len(objs)+1,x)).encode()
    open(path,'wb').write(out);return path
