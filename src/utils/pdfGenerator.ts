import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { supabase } from '@/integrations/supabase/client';
import { getTemplatePathsForDevice } from './pdfTemplateSets';

const BUCKET = 'pdf-templates';

interface OfferItem {
  lp: number;
  name: string;
  description: string;
  unit: string;
  qty: number;
}

interface OptionalItem {
  name: string;
  description: string;
  unit: string;
  price: number;
}

interface GeneratePdfParams {
  clientName: string;
  investmentAddress: string;
  advisorName: string;
  offerNumber: string;
  date: string;
  finalPrice: number | null;
  showPriceNet: boolean;
  includePrice: boolean;
  validityDays: number;
  items: OfferItem[];
  optionalItems: OptionalItem[];
  templateName: string;
  category: string;
  deviceType?: string;
  model?: string;
}

async function fetchFromStorage(path: string): Promise<ArrayBuffer | null> {
  try {
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
    if (!data?.publicUrl) return null;
    const res = await fetch(data.publicUrl);
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

function wrapText(text: string, font: any, size: number, maxWidth: number): string[] {
  if (!text) return [''];
  const words = text.split(' ');
  const lines: string[] = [];
  let currentLine = words[0] || '';
  for (let i = 1; i < words.length; i++) {
    const word = words[i];
    const width = font.widthOfTextAtSize(`${currentLine} ${word}`, size);
    if (width < maxWidth) {
      currentLine += ` ${word}`;
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  }
  lines.push(currentLine);
  return lines;
}

export async function generateOfferPDF(params: GeneratePdfParams): Promise<Blob | null> {
  const {
    clientName, investmentAddress, advisorName, offerNumber, date,
    finalPrice, showPriceNet, includePrice, validityDays,
    items, optionalItems, templateName, category,
    deviceType, model,
  } = params;

  try {
    // Get template paths for this device
    const templatePaths = deviceType
      ? getTemplatePathsForDevice(deviceType, model)
      : [];

    // Try to fetch fonts: first local, then from storage
    async function loadFont(filename: string): Promise<ArrayBuffer | null> {
      // Try local public folder first
      try {
        const localRes = await fetch(`/fonts/${filename}`);
        if (localRes.ok) {
          const buf = await localRes.arrayBuffer();
          if (buf.byteLength > 1000) return buf;
        }
      } catch { /* ignore */ }
      // Fallback to storage bucket
      return fetchFromStorage(`fonts/${filename}`);
    }

    const [boldFontBytes, regularFontBytes] = await Promise.all([
      loadFont('OpenSans-Bold.ttf'),
      loadFont('OpenSans-Regular.ttf'),
    ]);

    // Fetch template PDFs (non-blocking - failures are OK)
    const templateResults = await Promise.allSettled(
      templatePaths.map(path => fetchFromStorage(path))
    );
    const templateBuffers = templateResults.map(r => 
      r.status === 'fulfilled' ? r.value : null
    );

    // Create the final PDF document
    const finalPdf = await PDFDocument.create();
    finalPdf.registerFontkit(fontkit);

    // Embed fonts (fallback to Helvetica if custom fonts not available)
    let boldFont: any;
    let regularFont: any;
    if (boldFontBytes && regularFontBytes) {
      try {
        boldFont = await finalPdf.embedFont(boldFontBytes);
        regularFont = await finalPdf.embedFont(regularFontBytes);
      } catch {
        boldFont = await finalPdf.embedFont(StandardFonts.HelveticaBold);
        regularFont = await finalPdf.embedFont(StandardFonts.Helvetica);
      }
    } else {
      boldFont = await finalPdf.embedFont(StandardFonts.HelveticaBold);
      regularFont = await finalPdf.embedFont(StandardFonts.Helvetica);
    }

    // 1. Try to add cover page from templates
    let hasCover = false;
    if (templateBuffers[0] && (templateBuffers[0] as ArrayBuffer).byteLength > 100) {
      try {
        const coverDoc = await PDFDocument.load(templateBuffers[0] as ArrayBuffer);
        const [coverPage] = await finalPdf.copyPages(coverDoc, [0]);
        finalPdf.addPage(coverPage);
        hasCover = true;
      } catch (e) {
        console.warn('Could not load cover PDF, generating fallback cover:', e);
      }
    }

    // Fallback cover page if no template cover
    if (!hasCover) {
      const coverPage = finalPdf.addPage();
      const { width: cw, height: ch } = coverPage.getSize();
      const maroon = rgb(0.6, 0, 0.15);

      // Background header block
      coverPage.drawRectangle({ x: 0, y: ch - 200, width: cw, height: 200, color: maroon });

      const brandName = category === 'energy' ? 'KAMAN ENERGY' : 'KAMAN NEST';
      const brandW = boldFont.widthOfTextAtSize(brandName, 36);
      coverPage.drawText(brandName, {
        x: (cw - brandW) / 2, y: ch - 100,
        font: boldFont, size: 36, color: rgb(1, 1, 1),
      });

      const subText = templateName || 'Oferta handlowa';
      const subW = regularFont.widthOfTextAtSize(subText, 16);
      coverPage.drawText(subText, {
        x: (cw - subW) / 2, y: ch - 140,
        font: regularFont, size: 16, color: rgb(1, 1, 1),
      });

      // Offer number and date centered
      const offerText = `Oferta nr: ${offerNumber}`;
      const dateText = `Data: ${date}`;
      const offerW = regularFont.widthOfTextAtSize(offerText, 14);
      const dateW = regularFont.widthOfTextAtSize(dateText, 14);
      coverPage.drawText(offerText, {
        x: (cw - offerW) / 2, y: ch / 2 + 20,
        font: regularFont, size: 14, color: rgb(0.2, 0.2, 0.2),
      });
      coverPage.drawText(dateText, {
        x: (cw - dateW) / 2, y: ch / 2 - 10,
        font: regularFont, size: 14, color: rgb(0.2, 0.2, 0.2),
      });

      // Client info
      if (clientName) {
        const clientText = `Dla: ${clientName}`;
        const clientW = boldFont.widthOfTextAtSize(clientText, 16);
        coverPage.drawText(clientText, {
          x: (cw - clientW) / 2, y: ch / 2 - 60,
          font: boldFont, size: 16, color: maroon,
        });
      }
    }

    // 2. Generate dynamic offer page
    const drawOfferPage = (startItemIdx: number, maxItems: number): number => {
      const dynamicPage = finalPdf.addPage();
      const { width: pageWidth, height: pageHeight } = dynamicPage.getSize();
      let currentY = pageHeight - 30;
      const maroonColor = rgb(0.6, 0, 0.15);
      const marginX = 40;
      const columnWidth = (pageWidth - marginX * 2 - 14) / 2;

      // Only draw header info on first data page
      if (startItemIdx === 0) {
        const labelFontSize = 9;
        const valueFontSize = 7.8;
        const labelSpacing = 8.6;
        const valueLineHeight = 9;

        const leftEntries = [
          { label: 'Oferta dla', value: clientName || '---' },
          { label: 'Adres inwestycji', value: investmentAddress || '---' },
          { label: 'Ważność oferty', value: `${validityDays} dni` },
        ];
        const rightEntries = [
          { label: 'Ofertę sporządził', value: advisorName || '---' },
          { label: 'Nr oferty', value: offerNumber || '---' },
          { label: 'Data', value: date || '---' },
        ];

        let leftY = currentY;
        for (const entry of leftEntries) {
          dynamicPage.drawText(entry.label, { x: marginX, y: leftY, font: boldFont, size: labelFontSize, color: maroonColor });
          leftY -= labelSpacing;
          const lines = wrapText(entry.value, regularFont, valueFontSize, columnWidth - 4);
          for (const line of lines) {
            dynamicPage.drawText(line, { x: marginX, y: leftY, font: regularFont, size: valueFontSize, color: rgb(0.22, 0.22, 0.22) });
            leftY -= valueLineHeight;
          }
          leftY -= 6;
        }

        const rightX = marginX + columnWidth + 14;
        let rightY = currentY;
        for (const entry of rightEntries) {
          dynamicPage.drawText(entry.label, { x: rightX, y: rightY, font: boldFont, size: labelFontSize, color: maroonColor });
          rightY -= labelSpacing;
          const lines = wrapText(entry.value, regularFont, valueFontSize, columnWidth - 4);
          for (const line of lines) {
            dynamicPage.drawText(line, { x: rightX, y: rightY, font: regularFont, size: valueFontSize, color: rgb(0.22, 0.22, 0.22) });
            rightY -= valueLineHeight;
          }
          rightY -= 6;
        }

        const separatorX = marginX + columnWidth + 7;
        dynamicPage.drawLine({
          start: { x: separatorX, y: currentY + 8 },
          end: { x: separatorX, y: Math.min(leftY, rightY) - 6 },
          thickness: 0.6, color: rgb(0.82, 0.82, 0.82),
        });

        currentY = Math.min(leftY, rightY) - 8;
      }

      // Draw table
      const colWidths = [30, 160, 250, 35, 35];
      const tableWidth = colWidths.reduce((a, b) => a + b, 0);
      const tableStartX = (pageWidth - tableWidth) / 2;
      const headerHeight = 22;
      const headerFontSize = 9.5;
      const contentFontSize = 8.5;
      const descFontSize = 7.5;
      const rowHeight = 18;

      const headerY = currentY - headerHeight;
      dynamicPage.drawRectangle({ x: tableStartX, y: headerY, width: tableWidth, height: headerHeight, color: maroonColor });

      const headers = ['Lp.', 'Nazwa towaru', 'Opis', 'J.m.', 'Ilość'];
      let colX = tableStartX;
      headers.forEach((h, i) => {
        const textW = boldFont.widthOfTextAtSize(h, headerFontSize);
        dynamicPage.drawText(h, {
          x: colX + (colWidths[i] - textW) / 2,
          y: headerY + (headerHeight - headerFontSize) / 2,
          font: boldFont, size: headerFontSize, color: rgb(1, 1, 1),
        });
        colX += colWidths[i];
      });

      currentY = headerY;
      let itemsDrawn = 0;

      for (let idx = startItemIdx; idx < items.length && idx < startItemIdx + maxItems; idx++) {
        const item = items[idx];
        currentY -= rowHeight;

        if (currentY < 60) break;

        if ((idx - startItemIdx) % 2 === 0) {
          dynamicPage.drawRectangle({
            x: tableStartX, y: currentY, width: tableWidth, height: rowHeight,
            color: rgb(0.98, 0.96, 0.96),
          });
        }

        const rowData = [String(item.lp), item.name, item.description, item.unit, String(item.qty)];
        let rx = tableStartX;
        rowData.forEach((cell, ci) => {
          const fontSize = ci === 2 ? descFontSize : contentFontSize;
          const font = ci <= 1 ? boldFont : regularFont;
          const color = ci === 2 ? rgb(0.44, 0.44, 0.44) : rgb(0.1, 0.1, 0.1);
          const maxW = colWidths[ci] - 8;
          const text = (cell || '').substring(0, Math.floor(maxW / (fontSize * 0.45)));

          dynamicPage.drawText(text, {
            x: rx + 4,
            y: currentY + (rowHeight - fontSize) / 2,
            font, size: fontSize, color,
          });
          rx += colWidths[ci];
        });

        dynamicPage.drawLine({
          start: { x: tableStartX, y: currentY },
          end: { x: tableStartX + tableWidth, y: currentY },
          thickness: 0.5, color: rgb(0.8, 0.8, 0.8),
        });

        itemsDrawn++;
      }

      // Table vertical borders
      let bx = tableStartX;
      for (let i = 0; i <= colWidths.length; i++) {
        dynamicPage.drawLine({
          start: { x: bx, y: currentY },
          end: { x: bx, y: headerY + headerHeight },
          thickness: 0.5, color: rgb(0.8, 0.8, 0.8),
        });
        if (i < colWidths.length) bx += colWidths[i];
      }

      // Price block (only on last page of items)
      if (startItemIdx + itemsDrawn >= items.length && includePrice && finalPrice) {
        currentY -= 20;
        const priceSuffix = showPriceNet ? 'PLN netto' : 'PLN brutto';
        const priceString = `Cena końcowa: ${finalPrice.toLocaleString('pl-PL')} ${priceSuffix}`;
        const priceFontSize = 15;
        const priceTextWidth = boldFont.widthOfTextAtSize(priceString, priceFontSize);
        dynamicPage.drawText(priceString, {
          x: (pageWidth - priceTextWidth) / 2,
          y: currentY,
          size: priceFontSize,
          font: boldFont,
          color: rgb(0.7, 0, 0.16),
        });
      }

      return startItemIdx + itemsDrawn;
    };

    // Draw all items with pagination
    let drawn = 0;
    while (drawn < items.length) {
      const maxPerPage = drawn === 0 ? 25 : 35;
      const newDrawn = drawOfferPage(drawn, maxPerPage);
      if (newDrawn === drawn) break; // safety
      drawn = newDrawn;
    }

    // If no items, still draw the info page
    if (items.length === 0) {
      drawOfferPage(0, 0);
    }

    // 3. Optional items page
    if (optionalItems.length > 0) {
      const extrasPage = finalPdf.addPage();
      const { width: epWidth, height: epHeight } = extrasPage.getSize();
      let ey = epHeight - 40;
      const maroonColor = rgb(0.6, 0, 0.15);
      const headerHeight = 22;
      const headerFontSize = 9.5;
      const contentFontSize = 8.5;
      const descFontSize = 7.5;

      extrasPage.drawText('WYPOSAŻENIE UZUPEŁNIAJĄCE (OPCJONALNIE)', {
        x: 40, y: ey, font: boldFont, size: 12, color: maroonColor
      });
      ey -= 30;

      const extColWidths = [30, 160, 200, 35, 80];
      const extTableWidth = extColWidths.reduce((a, b) => a + b, 0);
      const extTableStartX = (epWidth - extTableWidth) / 2;
      const extHeaderY = ey - headerHeight;

      extrasPage.drawRectangle({ x: extTableStartX, y: extHeaderY, width: extTableWidth, height: headerHeight, color: maroonColor });

      const extHeaders = ['Lp.', 'Nazwa towaru', 'Opis', 'J.m.', 'Cena'];
      let ecx = extTableStartX;
      extHeaders.forEach((h, i) => {
        const tw = boldFont.widthOfTextAtSize(h, headerFontSize);
        extrasPage.drawText(h, {
          x: ecx + (extColWidths[i] - tw) / 2,
          y: extHeaderY + (headerHeight - headerFontSize) / 2,
          font: boldFont, size: headerFontSize, color: rgb(1, 1, 1),
        });
        ecx += extColWidths[i];
      });

      ey = extHeaderY;

      optionalItems.forEach((opt, idx) => {
        const rowHeight = 18;
        ey -= rowHeight;

        if (idx % 2 === 0) {
          extrasPage.drawRectangle({
            x: extTableStartX, y: ey, width: extTableWidth, height: rowHeight,
            color: rgb(0.98, 0.96, 0.96),
          });
        }

        const rowData = [String(idx + 1), opt.name, opt.description, opt.unit, `${opt.price.toLocaleString('pl-PL')} zł`];
        let erx = extTableStartX;
        rowData.forEach((cell, ci) => {
          const fontSize = ci === 2 ? descFontSize : contentFontSize;
          const font = ci <= 1 ? boldFont : regularFont;
          extrasPage.drawText((cell || '').substring(0, 40), {
            x: erx + 4,
            y: ey + (rowHeight - fontSize) / 2,
            font, size: fontSize, color: rgb(0.1, 0.1, 0.1),
          });
          erx += extColWidths[ci];
        });

        extrasPage.drawLine({
          start: { x: extTableStartX, y: ey },
          end: { x: extTableStartX + extTableWidth, y: ey },
          thickness: 0.5, color: rgb(0.8, 0.8, 0.8),
        });
      });

      ey -= 15;
      extrasPage.drawText('UWAGI: OPCJE DODATKOWE NIE SĄ WYMAGANE PRZEZ PRODUCENTÓW* DO PRACY INSTALACJI', {
        x: 40, y: ey, font: regularFont, size: 7, color: rgb(0.63, 0.63, 0.63),
      });
    }

    // 4. Append remaining template PDFs (skip cover at index 0)
    for (let i = 1; i < templateBuffers.length; i++) {
      const buf = templateBuffers[i];
      if (buf && (buf as ArrayBuffer).byteLength > 100) {
        try {
          const templateDoc = await PDFDocument.load(buf as ArrayBuffer);
          for (const pageIndex of templateDoc.getPageIndices()) {
            const [copiedPage] = await finalPdf.copyPages(templateDoc, [pageIndex]);
            finalPdf.addPage(copiedPage);
          }
        } catch (e) {
          console.warn(`Skipping template PDF at index ${i}:`, e);
        }
      }
    }

    // 5. Contact page footer
    const contactPage = finalPdf.addPage();
    const { width: cpw, height: cph } = contactPage.getSize();
    const maroon = rgb(0.6, 0, 0.15);
    
    contactPage.drawRectangle({ x: 0, y: cph - 80, width: cpw, height: 80, color: maroon });
    const contactTitle = 'KONTAKT';
    const ctw = boldFont.widthOfTextAtSize(contactTitle, 24);
    contactPage.drawText(contactTitle, {
      x: (cpw - ctw) / 2, y: cph - 55,
      font: boldFont, size: 24, color: rgb(1, 1, 1),
    });

    const contactLines = [
      { label: 'KAMAN ' + (category === 'energy' ? 'ENERGY' : 'NEST'), size: 18 },
      { label: 'WWW.KAMAN.EU', size: 14 },
      { label: 'BIURO@KAMAN.EU', size: 14 },
      { label: '733 803 033', size: 14 },
    ];
    let cy = cph / 2 + 40;
    for (const cl of contactLines) {
      const w = boldFont.widthOfTextAtSize(cl.label, cl.size);
      contactPage.drawText(cl.label, {
        x: (cpw - w) / 2, y: cy,
        font: boldFont, size: cl.size, color: maroon,
      });
      cy -= cl.size + 12;
    }

    // Save and return
    const pdfBytes = await finalPdf.save();
    return new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
  } catch (error) {
    console.error('Błąd podczas generowania PDF:', error);
    return null;
  }
}
