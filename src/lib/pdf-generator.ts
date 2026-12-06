import PDFDocument from 'pdfkit';
import type { NoteDefinition, NoteExample } from '../db/schema.ts';

export interface PrintableNote {
  topic: string;
  subject: string;
  format: string;
  language: string;
  summary: string;
  definitions: NoteDefinition[];
  keyPoints: string[];
  examples: NoteExample[];
  createdAt: Date;
}

export function buildNotePdfBuffer(note: PrintableNote): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 52,
        bufferPages: true,
        info: {
          Title: `${note.topic} - StudyMate AI Notes`,
          Author: 'StudyMate AI',
          Subject: note.subject,
        },
      });

      const buffers: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      // Header Banner
      doc
        .fillColor('#1E3A8A')
        .font('Helvetica-Bold')
        .fontSize(10)
        .text('STUDYMATE AI  ·  PERSONAL STUDY NOTES', { align: 'left' });

      doc.moveDown(0.4);
      doc
        .fillColor('#0F172A')
        .font('Helvetica-Bold')
        .fontSize(22)
        .text(note.topic);

      doc.moveDown(0.3);
      doc
        .fillColor('#475569')
        .font('Helvetica')
        .fontSize(10)
        .text(
          `Subject: ${note.subject}   ·   Format: ${note.format.toUpperCase()}   ·   Language: ${note.language.toUpperCase()}   ·   Date: ${new Date(note.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}`
        );

      doc.moveDown(0.8);
      doc
        .moveTo(52, doc.y)
        .lineTo(543, doc.y)
        .strokeColor('#CBD5E1')
        .lineWidth(1)
        .stroke();

      // Executive Summary
      doc.moveDown(0.9);
      doc
        .fillColor('#2563EB')
        .font('Helvetica-Bold')
        .fontSize(12)
        .text('SUMMARY');
      doc.moveDown(0.35);
      doc
        .fillColor('#1E293B')
        .font('Helvetica')
        .fontSize(10.5)
        .text(note.summary, { lineGap: 4 });

      // Key Definitions
      if (note.definitions && note.definitions.length > 0) {
        doc.moveDown(1);
        doc
          .fillColor('#2563EB')
          .font('Helvetica-Bold')
          .fontSize(12)
          .text('IMPORTANT DEFINITIONS');
        doc.moveDown(0.4);

        for (const item of note.definitions) {
          doc
            .fillColor('#0F172A')
            .font('Helvetica-Bold')
            .fontSize(10.5)
            .text(item.term);
          doc
            .fillColor('#334155')
            .font('Helvetica')
            .fontSize(10)
            .text(item.definition, { indent: 12, lineGap: 3 });
          doc.moveDown(0.45);
        }
      }

      // Key Points
      if (note.keyPoints && note.keyPoints.length > 0) {
        doc.moveDown(0.6);
        doc
          .fillColor('#2563EB')
          .font('Helvetica-Bold')
          .fontSize(12)
          .text('KEY TAKEAWAYS');
        doc.moveDown(0.4);

        note.keyPoints.forEach((pt, idx) => {
          doc
            .fillColor('#1E293B')
            .font('Helvetica')
            .fontSize(10.5)
            .text(`${idx + 1}.  ${pt}`, { indent: 6, lineGap: 3 });
          doc.moveDown(0.3);
        });
      }

      // Examples
      if (note.examples && note.examples.length > 0) {
        doc.moveDown(0.8);
        doc
          .fillColor('#2563EB')
          .font('Helvetica-Bold')
          .fontSize(12)
          .text('PRACTICAL EXAMPLES');
        doc.moveDown(0.4);

        for (const ex of note.examples) {
          doc
            .fillColor('#0F172A')
            .font('Helvetica-Bold')
            .fontSize(10.5)
            .text(ex.title);
          doc.moveDown(0.2);
          doc
            .fillColor('#334155')
            .font('Helvetica')
            .fontSize(10)
            .text(ex.content, { lineGap: 3 });

          if (ex.code) {
            doc.moveDown(0.3);
            doc
              .fillColor('#0F172A')
              .font('Courier')
              .fontSize(9)
              .text(ex.code, { indent: 10, lineGap: 2 });
          }
          doc.moveDown(0.6);
        }
      }

      // Page numbers
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        doc
          .fillColor('#94A3B8')
          .font('Helvetica')
          .fontSize(8.5)
          .text(
            `StudyMate AI  ·  Page ${i + 1} of ${range.count}`,
            52,
            doc.page.height - 40,
            { align: 'center', width: doc.page.width - 104 }
          );
      }

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
