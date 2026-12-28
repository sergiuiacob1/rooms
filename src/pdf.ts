import bold from '@expo-google-fonts/roboto/700Bold/Roboto_700Bold.ttf?url';
import regular from '@expo-google-fonts/roboto/400Regular/Roboto_400Regular.ttf?url';
import { jsPDF } from 'jspdf';
import autoTable, { type RowInput } from 'jspdf-autotable';
import { buildingViews, byName, count, fold, isoDay, type Data } from './domain';

export type PdfOrder = 'name' | 'room';

async function base64(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error('fetch font');
  const bytes = new Uint8Array(await res.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** A4 list of who stays where. The PDF built-in fonts lack ă/ș/ț, hence Roboto. */
export async function exportPdf(trip: string, data: Data, order: PdfOrder) {
  const doc = new jsPDF({ format: 'a4', unit: 'mm', compress: true });
  const fonts = await Promise.all([base64(regular), base64(bold)]);
  (['normal', 'bold'] as const).forEach((style, i) => {
    doc.addFileToVFS(`Roboto-${style}.ttf`, fonts[i]!);
    doc.addFont(`Roboto-${style}.ttf`, 'Roboto', style);
  });

  const margin = 15;
  const buildings = buildingViews(data);
  const now = new Date();
  const placed = data.people.filter((p) => p.room_id).length;
  doc.setFont('Roboto', 'bold').setFontSize(18).setTextColor('#16211f');
  const title = doc.splitTextToSize(trip, 210 - 2 * margin) as string[];
  doc.text(title, margin, 21);
  const top = 21 + (title.length - 1) * 7.5;
  doc.setFont('Roboto', 'normal').setFontSize(10).setTextColor('#566662');
  doc.text(
    `${order === 'name' ? 'Lista participanților' : 'Cazare pe camere'}: ${count(data.people.length, 'persoană', 'persoane')}, din care ${placed} cu cameră · ${now.toLocaleDateString('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' })}`,
    margin,
    top + 6,
  );

  const table = (head: RowInput[], body: RowInput[], startY: number, widths: Record<number, { cellWidth: number }>) =>
    autoTable(doc, {
      head,
      body,
      startY,
      columnStyles: widths,
      margin: { top: margin, left: margin, right: margin, bottom: 18 },
      theme: 'plain',
      rowPageBreak: 'avoid',
      styles: { font: 'Roboto', fontSize: 10, textColor: '#16211f', cellPadding: 2, lineColor: '#dbe3e0', lineWidth: { bottom: 0.2 } },
      headStyles: { fontStyle: 'bold', textColor: '#0f766e', lineColor: '#0f766e', lineWidth: { bottom: 0.4 } },
    });

  if (order === 'name') {
    const where = new Map(buildings.flatMap((b) => b.rooms.map((r) => [r.id, [b.name, r.name]] as const)));
    table(
      [['Nr.', 'Nume', 'Clădire', 'Cameră']],
      data.people.toSorted(byName).map((p, i) => [
        String(i + 1),
        p.name,
        ...((p.room_id && where.get(p.room_id)) || ['Fără cameră', '–']),
      ]),
      top + 12,
      { 0: { cellWidth: 12 }, 1: { cellWidth: 78 }, 2: { cellWidth: 52 }, 3: { cellWidth: 38 } },
    );
  } else {
    // One table per building: its title is part of the table head, so it repeats on every
    // page, and each row names its room, so no page needs the previous one to make sense.
    let y = top + 12;
    const section = (title: string, body: RowInput[]) => {
      const heading = { content: title, colSpan: 2, styles: { fontSize: 12, fillColor: '#dcf0ec', textColor: '#115e57' } };
      table([[heading], ['Cameră', 'Nume']], body, y, {
        0: { cellWidth: 70 }, 1: { cellWidth: 110 },
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    };
    for (const b of buildings) {
      section(
        `${b.name} (${b.taken} din ${count(b.places, 'loc ocupat', 'locuri ocupate')})`,
        b.rooms.flatMap((r): RowInput[] => {
          const label = `${r.name} (${r.people.length}/${r.capacity})`;
          return r.people.length
            ? r.people.map((p) => [label, p.name])
            : [[label, { content: 'Liberă', styles: { textColor: '#566662' } }]];
        }),
      );
    }
    const without = data.people.filter((p) => !p.room_id).sort(byName);
    if (without.length) section(`Fără cameră (${without.length})`, without.map((p) => ['–', p.name]));
  }

  const pages = doc.getNumberOfPages();
  doc.setFont('Roboto', 'normal').setFontSize(9).setTextColor('#566662');
  for (let i = 1; i <= pages; i++)
    doc.setPage(i).text(`Pagina ${i} din ${pages}`, 210 - margin, 287, { align: 'right' });
  doc.save(`cazare-${fold(trip).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${isoDay(now)}.pdf`);
}
