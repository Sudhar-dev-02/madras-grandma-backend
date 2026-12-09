// Dependency-free PDF 1.4 writer. Each invoice starts a new A4 page.
const ascii = (s) =>
  String(s ?? '')
    .normalize('NFKD')
    .replace(/[^\x20-\x7e]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const escape = (s) => ascii(s).replace(/([\\()])/g, '\\$1');
const amount = (n) => 'INR ' + Number(n).toFixed(2);

function wrap(s, length = 72) {
  const words = ascii(s).split(' '),
    lines = [];
  let line = '';
  for (let w of words) {
    while (w.length > length) {
      if (line) {
        lines.push(line);
        line = '';
      }
      lines.push(w.slice(0, length));
      w = w.slice(length);
    }
    if ((line + ' ' + w).trim().length > length) {
      lines.push(line);
      line = w;
    } else line = (line + ' ' + w).trim();
  }
  if (line) lines.push(line);
  return lines;
}

function billPdf(bills, copy = false) {
  const streams = [];
  for (const bill of bills) {
    const order = bill.order;
    const chunks = [];
    for (let i = 0; i < order.lines.length; i += 3) chunks.push(order.lines.slice(i, i + 3));
    if (!chunks.length) chunks.push([]);
    chunks.forEach((items, index) => {
      const cmds = [];
      const text = (
        x,
        y,
        value,
        size = 10,
        bold = false,
        color = '0.22 0.15 0.11',
      ) =>
        cmds.push(
          `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${color} rg 1 0 0 1 ${x} ${y} Tm (${escape(value)}) Tj ET`,
        );

      cmds.push('0.98 0.97 0.94 rg 0 0 595 842 re f');
      cmds.push('0.91 0.88 0.84 RG 1 w 36 36 523 770 re S');
      cmds.push('0.85 0.32 0.09 rg 48 760 120 20 re f');
      text(54, 767, 'MADRAS GRANDMA', 10, true, '1 1 1');
      text(48, 736, copy ? 'INVOICE - COPY' : 'TAX INVOICE', 16, true);
      text(48, 722, bill.invoiceId, 9, false, '0.47 0.42 0.38');
      text(390, 764, 'Order ' + order.id, 10, true);
      text(390, 750, 'Date: ' + order.createdAt.slice(0, 10), 9);
      text(390, 736, 'Customer: ' + bill.customerId, 9);
      if (chunks.length > 1)
        text(390, 722, `Sheet ${index + 1} of ${chunks.length}`, 9, false, '0.47 0.42 0.38');

      cmds.push('0.91 0.88 0.84 RG 0.5 w 48 710 499 0 m 48 710 l S');
      text(48, 694, 'BILLED TO', 9, true, '0.47 0.42 0.38');
      text(48, 680, order.customer.name, 10, true);
      const addr = wrap(
        [
          order.customer.address,
          order.customer.city,
          order.customer.state,
          order.customer.postal,
          order.country,
        ]
          .filter(Boolean)
          .join(', '),
        45,
      );
      addr.slice(0, 3).forEach((line, i) => text(48, 666 - i * 13, line, 9));
      text(48, 624, 'Phone: ' + order.customer.phone, 9);
      text(48, 611, 'Email: ' + order.customer.email, 9);

      text(330, 694, 'FULFILLED BY', 9, true, '0.47 0.42 0.38');
      text(330, 680, bill.seller.name, 10, true);
      wrap(bill.seller.address, 40)
        .slice(0, 3)
        .forEach((line, i) => text(330, 666 - i * 13, line, 9));
      text(330, 624, 'Email: ' + bill.seller.email, 9);
      text(330, 611, 'Contact: ' + bill.seller.phone, 9);

      cmds.push('0.95 0.93 0.89 rg 48 580 499 22 re f');
      text(54, 587, 'ITEM DESCRIPTION', 9, true);
      text(320, 587, 'PACK', 9, true);
      text(390, 587, 'QTY', 9, true);
      text(440, 587, 'PRICE', 9, true);
      text(495, 587, 'TOTAL', 9, true);

      let y = 556;
      items.forEach((item) => {
        text(54, y, item.title, 10, true);
        text(320, y, `${item.size} g`, 9);
        text(395, y, String(item.quantity), 9);
        text(435, y, amount(item.price), 9);
        text(485, y, amount(item.price * item.quantity), 9);
        cmds.push(`0.93 0.90 0.86 RG 0.5 w 48 ${y - 8} 499 0 m 48 ${y - 8} l S`);
        y -= 26;
      });

      if (index === chunks.length - 1) {
        cmds.push('0.96 0.94 0.90 rg 330 380 217 110 re f');
        text(342, 470, 'Subtotal', 9);
        text(475, 470, amount(order.subtotal), 9);
        text(342, 452, 'Discount', 9);
        text(475, 452, '-' + amount(order.discount), 9);
        text(342, 434, 'Shipping', 9);
        text(475, 434, amount(order.shipping), 9);
        cmds.push('0.85 0.32 0.09 RG 1 w 342 422 193 0 m 342 422 l S');
        text(342, 404, 'Total Payable', 11, true, '0.85 0.32 0.09');
        text(465, 404, amount(order.total), 11, true, '0.85 0.32 0.09');
      }

      text(
        48,
        180,
        order.preview
          ? 'PREVIEW NOTICE: Generated in preview mode. No live payment was processed.'
          : 'Payment received via ' + order.payment,
        8,
        false,
        '0.47 0.42 0.38',
      );
      text(
        48,
        168,
        'Thank you for bringing Madras Grandma into your home. Freshly packed with love.',
        8,
        false,
        '0.47 0.42 0.38',
      );
      streams.push(cmds.join('\n'));
    });
  }

  const objects = [];
  const add = (content) => {
    objects.push(content);
    return objects.length;
  };

  const fontRegular = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBold = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageIds = [];
  for (const stream of streams) {
    const streamObj = add(
      `<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}\nendstream`,
    );
    const pageObj = add(
      `<< /Type /Page /Parent 4 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontBold} 0 R >> >> /Contents ${streamObj} 0 R >>`,
    );
    pageIds.push(pageObj);
  }

  const pagesObj = add(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`,
  );
  const catalogObj = add(`<< /Type /Catalog /Pages ${pagesObj} 0 R >>`);

  let out = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(out, 'utf8'));
    out += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const startxref = Buffer.byteLength(out, 'utf8');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++)
    out += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogObj} 0 R >>\nstartxref\n${startxref}\n%%EOF`;
  return Buffer.from(out, 'utf8');
}

module.exports = { billPdf };

