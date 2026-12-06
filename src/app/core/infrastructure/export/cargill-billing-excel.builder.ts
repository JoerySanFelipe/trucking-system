import * as ExcelJS from 'exceljs';
import { BillingBatch } from '../../models/billing.models';
import { Trip } from '../../models/trip.models';

export class CargillBillingExcelBuilder {
  /**
   * Generates a pixel-perfect Cargill Billing Summary Excel file (.xlsx)
   * matching Porbido Trucking's official submitted statement layout.
   */
  static async buildAndDownload(batch: BillingBatch, trips: Trip[], options?: { truckerName?: string; reviewerName?: string }): Promise<void> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Porbido Trucking TMS';
    workbook.lastModifiedBy = 'Porbido Accounting';
    workbook.created = new Date();
    workbook.modified = new Date();

    const sheet = workbook.addWorksheet('Billing Summary', {
      views: [{ showGridLines: true }]
    });

    // Column widths matching the Cargill spreadsheet layout
    sheet.columns = [
      { width: 3 },   // A: Left margin
      { width: 14 },  // B: Shipment Date
      { width: 20 },  // C: Reference Number (TLO/DR)
      { width: 14 },  // D: Truck Plate No.
      { width: 14 },  // E: Truck Type
      { width: 14 },  // F: Commodity
      { width: 24 },  // G: Ship From Company & Address
      { width: 24 },  // H: Ship To Company & Address
      { width: 16 },  // I: Truck Rate (PHP)
      { width: 14 },  // J: Weight
      { width: 14 },  // K: No. of Bags
      { width: 16 },  // L: Freight Charge
      { width: 24 },  // M: Remarks / Adjustments / Demurrage
      { width: 18 },  // N: Other charges (re-route)
      { width: 18 },  // O: Payable Amount (PHP)
      { width: 30 }   // P: Cargill Entity
    ];

    const truckerName = options?.truckerName || 'PORBIDO TRUCKING & HAULING SERVICE';
    const truckerAddress = 'ZONE 1 SAN VICENTE EAST URDANETA CITY';
    const customerName = batch.client || 'Cargill Philippines, Inc - Pulilan Plant';
    const customerAddress = batch.customerAddress || 'Bo. Dampol 1st, Pulilan, Bulacan';
    const customerTin = batch.customerTin || 'TIN No: 000-110-659-006';
    const billingDate = batch.creationDate || new Date().toISOString().split('T')[0];
    const billingSummaryNo = batch.billingNumber || '101';
    const termsOfPayment = batch.terms || '30 days';

    // ─────────────────────────────────────────────────────────────────────────
    // 🏢 HEADER SECTION
    // ─────────────────────────────────────────────────────────────────────────
    sheet.getCell('B2').value = truckerName;
    sheet.getCell('B2').font = { name: 'Arial', size: 12, bold: true };

    sheet.getCell('B3').value = truckerAddress;
    sheet.getCell('B3').font = { name: 'Arial', size: 10, bold: false };

    // Customer info block (Row 6)
    sheet.getCell('B6').value = 'CUSTOMER COMPANY NAME:\n(select from the drop-down list)';
    sheet.getCell('B6').font = { name: 'Arial', size: 9, bold: true };
    sheet.getCell('B6').alignment = { wrapText: true, vertical: 'top' };

    sheet.mergeCells('D6:G6');
    sheet.getCell('D6').value = `${customerName}\n ${customerAddress}\n ${customerTin}`;
    sheet.getCell('D6').font = { name: 'Arial', size: 9, bold: false };
    sheet.getCell('D6').alignment = { wrapText: true, vertical: 'top' };
    sheet.getRow(6).height = 42;

    // Billing Date & Metadata (Columns J to L)
    sheet.getCell('J6').value = 'BILLING DATE:';
    sheet.getCell('J6').font = { name: 'Arial', size: 9, bold: true };
    sheet.getCell('L6').value = billingDate;
    sheet.getCell('L6').font = { name: 'Arial', size: 9, bold: true };
    sheet.getCell('L6').alignment = { horizontal: 'left' };

    sheet.getCell('J7').value = 'SA/ BILLING SUMMARY NO.';
    sheet.getCell('J7').font = { name: 'Arial', size: 9, bold: true };
    sheet.getCell('L7').value = billingSummaryNo;
    sheet.getCell('L7').font = { name: 'Arial', size: 9, bold: true };
    sheet.getCell('L7').alignment = { horizontal: 'left' };

    sheet.getCell('J8').value = 'TERMS OF PAYMENT:';
    sheet.getCell('J8').font = { name: 'Arial', size: 9, bold: true };
    sheet.getCell('L8').value = termsOfPayment;
    sheet.getCell('L8').font = { name: 'Arial', size: 9, bold: true };
    sheet.getCell('L8').alignment = { horizontal: 'left' };

    // Section title
    sheet.getCell('B10').value = 'BILLING SUMMARY';
    sheet.getCell('B10').font = { name: 'Arial', size: 11, bold: true };

    // ─────────────────────────────────────────────────────────────────────────
    // 📊 TABLE HEADERS (Row 12 & 13)
    // ─────────────────────────────────────────────────────────────────────────
    sheet.getRow(12).height = 28;
    sheet.getRow(13).height = 20;

    const thinBorder: Partial<ExcelJS.Borders> = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' }
    };

    // Row 12 Main headers
    sheet.getCell('B12').value = 'Shipment Date';
    sheet.getCell('C12').value = 'Shipment Reference Number \n(TLO - for CAN, DR for GOSCA)';
    sheet.getCell('D12').value = 'Truck Plate No.';
    sheet.getCell('E12').value = 'TRUCK TYPE';
    sheet.getCell('F12').value = 'COMMODITY';
    sheet.getCell('G12').value = 'Location';
    sheet.getCell('I12').value = 'Truck Rate (PHP)';
    sheet.getCell('J12').value = 'WEIGHT';
    sheet.getCell('K12').value = 'NO. OF BAGS';
    sheet.getCell('L12').value = 'Freight Charge';
    sheet.getCell('M12').value = 'Remarks / Adjustments';
    sheet.getCell('N12').value = 'other charges (re-route)';
    sheet.getCell('O12').value = 'Payable Amount (PHP)';
    sheet.getCell('P12').value = 'Cargill Entity';

    // Merge Location across G12:H12
    sheet.mergeCells('G12:H12');
    sheet.getCell('G13').value = 'Ship From Company & Address';
    sheet.getCell('H13').value = 'Ship To Company & Address';

    // Format all header cells
    ['B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P'].forEach(col => {
      const cell12 = sheet.getCell(`${col}12`);
      cell12.font = { name: 'Arial', size: 8.5, bold: true };
      cell12.alignment = { wrapText: true, horizontal: 'center', vertical: 'middle' };
      cell12.border = thinBorder;
      cell12.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF2F2F2' }
      };

      const cell13 = sheet.getCell(`${col}13`);
      cell13.font = { name: 'Arial', size: 8, bold: true };
      cell13.alignment = { wrapText: true, horizontal: 'center', vertical: 'middle' };
      cell13.border = thinBorder;
      cell13.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF9F9F9' }
      };
    });

    // ─────────────────────────────────────────────────────────────────────────
    // 🚚 DATA ROWS
    // ─────────────────────────────────────────────────────────────────────────
    let currentRow = 14;
    let totalWeight = 0;
    let totalBags = 0;
    let totalFreight = 0;
    let totalReroute = 0;
    let totalPayable = 0;

    trips.forEach(trip => {
      const row = sheet.getRow(currentRow);
      row.height = 20;

      const dateStr = trip.deliveredDate || trip.deliveredAt || trip.dispatchedDate || trip.dispatchedAt || '';
      const cleanDate = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
      const tloStr = String(trip.tloNumber || '');
      const plate = trip.plateNumber || trip.truck?.plateNumber || '';
      const truckType = trip.truckType || '10W';
      const commodity = trip.commodity || trip.cargo?.commodity || 'RM';
      const origin = trip.origin || trip.route?.origin || trip.originFrom || '';
      const dest = trip.destination || trip.route?.destination || trip.destinationTo || '';
      const rate = Number(trip.baseRate ?? trip.pricing?.truckRate ?? trip.truckRate ?? 0);
      const weight = Number(trip.tonnage ?? trip.cargo?.tonnage ?? trip.weightTons ?? 0);
      const bags = Number(trip.bagCount ?? trip.cargo?.bagCount ?? 0);
      const freight = Number(trip.totalFreightCharge ?? trip.freightRevenue ?? 0);
      const reroute = trip.rerouteFeeApplied 
        ? 3600 
        : Number(trip.rerouteFee ?? trip.pricing?.rerouteFee ?? 0);
      const extra = Number(trip.extraFees ?? trip.pricing?.extraFees ?? 0);
      const payable = freight + reroute + extra;
      const cargillEntity = customerName;

      totalWeight += weight;
      totalBags += bags;
      totalFreight += freight;
      totalReroute += reroute;
      totalPayable += payable;

      sheet.getCell(`B${currentRow}`).value = cleanDate;
      sheet.getCell(`C${currentRow}`).value = tloStr;
      sheet.getCell(`D${currentRow}`).value = plate;
      sheet.getCell(`E${currentRow}`).value = truckType;
      sheet.getCell(`F${currentRow}`).value = commodity;
      sheet.getCell(`G${currentRow}`).value = origin;
      sheet.getCell(`H${currentRow}`).value = dest;
      
      sheet.getCell(`I${currentRow}`).value = rate;
      sheet.getCell(`I${currentRow}`).numFmt = '#,##0.00';
      
      sheet.getCell(`J${currentRow}`).value = weight;
      sheet.getCell(`J${currentRow}`).numFmt = '#,##0.00';
      
      sheet.getCell(`K${currentRow}`).value = bags > 0 ? bags : '';
      sheet.getCell(`K${currentRow}`).numFmt = '#,##0';
      
      sheet.getCell(`L${currentRow}`).value = freight;
      sheet.getCell(`L${currentRow}`).numFmt = '#,##0.00';
      
      sheet.getCell(`M${currentRow}`).value = (trip as any).remarks || trip.notes || (extra > 0 ? `Extra ₱${extra}` : '');
      
      sheet.getCell(`N${currentRow}`).value = reroute > 0 ? reroute : '';
      sheet.getCell(`N${currentRow}`).numFmt = '#,##0.00';
      
      sheet.getCell(`O${currentRow}`).value = payable;
      sheet.getCell(`O${currentRow}`).numFmt = '#,##0.00';
      
      sheet.getCell(`P${currentRow}`).value = cargillEntity;

      // Styling for data cells
      ['B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P'].forEach(col => {
        const cell = sheet.getCell(`${col}${currentRow}`);
        cell.font = { name: 'Arial', size: 8.5 };
        cell.border = thinBorder;
        if (['B', 'C', 'D', 'E', 'F'].includes(col)) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        } else if (['I', 'J', 'K', 'L', 'N', 'O'].includes(col)) {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
        } else {
          cell.alignment = { horizontal: 'left', vertical: 'middle' };
        }
      });

      currentRow++;
    });

    // ─────────────────────────────────────────────────────────────────────────
    // 📈 TOTAL ROW
    // ─────────────────────────────────────────────────────────────────────────
    const totalRow = sheet.getRow(currentRow);
    totalRow.height = 22;

    sheet.getCell(`B${currentRow}`).value = 'TOTAL';
    sheet.getCell(`B${currentRow}`).font = { name: 'Arial', size: 9, bold: true };
    sheet.getCell(`B${currentRow}`).alignment = { horizontal: 'center', vertical: 'middle' };

    sheet.getCell(`J${currentRow}`).value = totalWeight;
    sheet.getCell(`J${currentRow}`).numFmt = '#,##0.00';
    sheet.getCell(`J${currentRow}`).font = { name: 'Arial', size: 9, bold: true };

    sheet.getCell(`K${currentRow}`).value = totalBags > 0 ? totalBags : '';
    sheet.getCell(`K${currentRow}`).numFmt = '#,##0';
    sheet.getCell(`K${currentRow}`).font = { name: 'Arial', size: 9, bold: true };

    sheet.getCell(`L${currentRow}`).value = totalFreight;
    sheet.getCell(`L${currentRow}`).numFmt = '#,##0.00';
    sheet.getCell(`L${currentRow}`).font = { name: 'Arial', size: 9, bold: true };

    sheet.getCell(`N${currentRow}`).value = totalReroute;
    sheet.getCell(`N${currentRow}`).numFmt = '#,##0.00';
    sheet.getCell(`N${currentRow}`).font = { name: 'Arial', size: 9, bold: true };

    sheet.getCell(`O${currentRow}`).value = totalPayable;
    sheet.getCell(`O${currentRow}`).numFmt = '#,##0.00';
    sheet.getCell(`O${currentRow}`).font = { name: 'Arial', size: 9, bold: true };

    ['B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P'].forEach(col => {
      const cell = sheet.getCell(`${col}${currentRow}`);
      cell.border = {
        top: { style: 'thin' },
        bottom: { style: 'double' },
        left: { style: 'thin' },
        right: { style: 'thin' }
      };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF2F2F2' }
      };
    });

    // ─────────────────────────────────────────────────────────────────────────
    // ✍️ SIGNATURE BLOCK
    // ─────────────────────────────────────────────────────────────────────────
    const sigRow1 = currentRow + 2;
    sheet.getCell(`B${sigRow1}`).value = 'SUBMITTED BY (TRUCKER):';
    sheet.getCell(`B${sigRow1}`).font = { name: 'Arial', size: 9, bold: true };

    sheet.getCell(`G${sigRow1}`).value = 'REVIEWED BY (CTL):';
    sheet.getCell(`G${sigRow1}`).font = { name: 'Arial', size: 9, bold: true };

    const sigRow2 = sigRow1 + 3;
    sheet.getCell(`B${sigRow2}`).value = '___________________________________________________________';
    sheet.getCell(`B${sigRow2}`).font = { name: 'Arial', size: 8, color: { argb: 'FF888888' } };

    sheet.getCell(`G${sigRow2}`).value = '___________________________________________________________';
    sheet.getCell(`G${sigRow2}`).font = { name: 'Arial', size: 8, color: { argb: 'FF888888' } };

    // ─────────────────────────────────────────────────────────────────────────
    // 💾 BROWSER DOWNLOAD DISPATCH
    // ─────────────────────────────────────────────────────────────────────────
    const buffer = await workbook.xlsx.writeBuffer();
    const fileName = `Billing_Summary_${billingSummaryNo.replace(/[^a-zA-Z0-9_-]/g, '_')}_${billingDate}.xlsx`;

    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }
}

