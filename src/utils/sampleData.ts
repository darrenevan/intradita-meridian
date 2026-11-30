import * as XLSX from 'xlsx';
import { ParsedSalesDataset, ParsedSheetRow, RawCellInfo } from '../types/sales';

interface SampleLineSpec {
  customerName: string;
  consigneeName: string;
  barcode: string;
  productName: string;
  skuPacking: string;
  unitPrice: number;
  destination: string;
  orders: Record<string, number>;
}

const SAMPLE_LINES: SampleLineSpec[] = [
  {
    customerName: 'Pacific Rim Trading',
    consigneeName: 'Pacific Rim West Warehouse',
    barcode: '89686611854',
    productName: 'Qtela Tempe Cabe Rawit',
    skuPacking: '30 packs x 55 g',
    unitPrice: 10,
    destination: 'Los Angeles, US',
    orders: {
      '2025-10': 240, '2025-11': 60, '2025-12': 150, '2026-01': 35,
      '2026-02': 50, '2026-04': 143, '2026-05': 115, '2026-07': 40,
    },
  },
  {
    customerName: 'Pacific Rim Trading',
    consigneeName: 'Pacific Rim West Warehouse',
    barcode: '89686611908',
    productName: 'Qtela Tempe Original',
    skuPacking: '30 packs x 55 g',
    unitPrice: 10,
    destination: 'Los Angeles, US',
    orders: {
      '2025-10': 240, '2025-11': 60, '2025-12': 150, '2026-01': 35,
      '2026-02': 50, '2026-04': 150, '2026-05': 115, '2026-07': 30,
    },
  },
  {
    customerName: 'Pacific Rim Trading',
    consigneeName: 'Pacific Rim West Warehouse',
    barcode: '8997035563414',
    productName: 'Pocari Ion Supply Drink Bottle',
    skuPacking: '24 bottles x 500 ml',
    unitPrice: 8.7,
    destination: 'Los Angeles, US',
    orders: {
      '2025-10': 1740, '2025-11': 2140, '2025-12': 1450,
      '2026-03': 272, '2026-04': 2035, '2026-05': 1885, '2026-07': 1500,
    },
  },
  {
    customerName: 'Pacific Rim Trading',
    consigneeName: 'Pacific Rim West Warehouse',
    barcode: '8997035563414',
    productName: 'Pocari Ion Supply Drink Bottle',
    skuPacking: '24 bottles x 500 ml',
    unitPrice: 8.7,
    destination: 'Oakland, US',
    orders: {
      '2026-04': 420, '2026-07': 360,
    },
  },
  {
    customerName: 'Pacific Rim Trading',
    consigneeName: 'Pacific Rim West Warehouse',
    barcode: '9556001288547',
    productName: 'Nescafe Coffee Ready to Drink Cappuccino',
    skuPacking: '24 cans x 220 ml',
    unitPrice: 8.15,
    destination: 'Los Angeles, US',
    orders: {
      '2025-10': 150, '2025-11': 100, '2026-02': 50,
      '2026-04': 100, '2026-07': 100, '2026-09': 110,
    },
  },
  {
    customerName: 'Pacific Rim Trading',
    consigneeName: 'Pacific Rim East Hub',
    barcode: '8999178650235',
    productName: 'Mr Hottest Tortilla Chili Balado',
    skuPacking: '16 packs x 140 g',
    unitPrice: 8.45,
    destination: 'Newark, US',
    orders: {
      '2025-11': 225, '2026-01': 180, '2026-02': 21, '2026-03': 9,
      '2026-04': 150, '2026-05': 150,
    },
  },
  {
    customerName: 'Pacific Rim Trading',
    consigneeName: 'Pacific Rim East Hub',
    barcode: '8992761111687',
    productName: 'A&W Soft Drink Sarsaparila',
    skuPacking: '24 cans x 250 ml',
    unitPrice: 6.75,
    destination: 'Newark, US',
    orders: {
      '2025-11': 50, '2025-12': 50, '2026-01': 100,
      '2026-04': 100, '2026-07': 196, '2026-09': 100,
    },
  },
  {
    customerName: 'Harbor Foods Distribution',
    consigneeName: 'Harbor Central DC',
    barcode: '89686598476',
    productName: 'Chitato Snack Spicy Chicken',
    skuPacking: '30 pcs x 65 g',
    unitPrice: 14.5,
    destination: 'Vancouver, CA',
    orders: {
      '2025-10': 30, '2025-11': 81, '2026-01': 30, '2026-02': 45,
      '2026-03': 35, '2026-04': 35, '2026-05': 45,
    },
  },
  {
    customerName: 'Harbor Foods Distribution',
    consigneeName: 'Harbor Central DC',
    barcode: '8997009510123',
    productName: 'You C 1.000 Healthy Drink Orange',
    skuPacking: '24 bottles x 500 ml',
    unitPrice: 8,
    destination: 'Vancouver, CA',
    orders: {
      '2026-01': 75, '2026-05': 10, '2026-07': 60, '2026-09': 200,
    },
  },
  {
    customerName: 'Harbor Foods Distribution',
    consigneeName: 'Harbor Central DC',
    barcode: '711844120013',
    productName: 'Abc Sauce Chili',
    skuPacking: '24 bottles x 335 ml',
    unitPrice: 22.75,
    destination: 'Vancouver, CA',
    orders: {
      '2026-01': 150, '2026-02': 150, '2026-04': 30,
    },
  },
  {
    customerName: 'Harbor Foods Distribution',
    consigneeName: 'Harbor Central DC',
    barcode: '8996001600849',
    productName: 'Nipis Madu (Beverage) Lime',
    skuPacking: '12 bottles x 330 ml',
    unitPrice: 2.35,
    destination: 'Vancouver, CA',
    orders: {
      '2025-11': 499, '2026-02': 350, '2026-04': 350, '2026-05': 500,
    },
  },
  {
    customerName: 'Metro Grocers Group',
    consigneeName: 'Metro North Depot',
    barcode: '8991002135376',
    productName: 'Kapal Api Instant Coffee Special Mix (Coffee+Sugar)',
    skuPacking: '12 strings x 10 pcs x 23 g',
    unitPrice: 12,
    destination: 'Sydney, AU',
    orders: {
      '2026-04': 150, '2026-07': 160, '2026-09': 150,
    },
  },
  {
    customerName: 'Metro Grocers Group',
    consigneeName: 'Metro North Depot',
    barcode: '9556001051509',
    productName: 'Milo Ready to Drink Can Original',
    skuPacking: '24 cans x 220 ml',
    unitPrice: 12.35,
    destination: 'Sydney, AU',
    orders: {
      '2025-10': 24, '2025-11': 150, '2026-03': 50, '2026-05': 30, '2026-09': 30,
    },
  },
  {
    customerName: 'Metro Grocers Group',
    consigneeName: 'Metro North Depot',
    barcode: '8994985000006',
    productName: 'Pokka Fruit Tea Jasmine',
    skuPacking: '24 bottles x 450 ml',
    unitPrice: 7,
    destination: 'Sydney, AU',
    orders: {
      '2025-10': 10, '2025-12': 10, '2026-01': 15, '2026-05': 20, '2026-07': 30,
    },
  },
  {
    customerName: 'Metro Grocers Group',
    consigneeName: 'Metro South Depot',
    barcode: '7622210462534',
    productName: 'Oreo Standing Pouch Strawberry',
    skuPacking: '24 pouches x 58.4 g',
    unitPrice: 9.55,
    destination: 'Melbourne, AU',
    orders: {
      '2025-11': 35, '2026-01': 30, '2026-07': 15, '2026-09': 20,
    },
  },
  {
    customerName: 'Metro Grocers Group',
    consigneeName: 'Metro South Depot',
    barcode: '53314502210',
    productName: 'Kusuka Cassava Chips Barbeque',
    skuPacking: '30 packs x 60 g',
    unitPrice: 8.1,
    destination: 'Melbourne, AU',
    orders: {
      '2026-02': 20, '2026-05': 30, '2026-07': 20,
    },
  },
  {
    customerName: 'Metro Grocers Group',
    consigneeName: 'Metro South Depot',
    barcode: '8997004302440',
    productName: 'Oishi Suky Suky Seaweed',
    skuPacking: '24 pcs x 60 g',
    unitPrice: 8.65,
    destination: 'Melbourne, AU',
    orders: {
      '2026-07': 25,
    },
  },
];

const HEADER_ROW: unknown[] = [
  'Ref No',
  'Date of Transaction',
  'PO Number',
  'Customer Name',
  'Consignee Name',
  'SKU Barcode',
  'Product Name',
  'SKU Packing',
  'Qty Ordered',
  'Unit Price',
  'Currency',
  'Status',
  'Destination',
];

function formatDDMMYYYY(year: string, month: string, day: string): string {
  return `${day}/${month}/${year}`;
}

export function generateSampleRawAoA(): unknown[][] {
  const dataRows: Array<{ sortIso: string; row: unknown[] }> = [];
  let seq = 1001;

  SAMPLE_LINES.forEach((item) => {
    Object.entries(item.orders).forEach(([monthKey, totalMonthQty]) => {
      const [year, month] = monthKey.split('-');
      seq += 1;
      dataRows.push({
        sortIso: `${year}-${month}-14`,
        row: [
          `TXN-${seq}`,
          formatDDMMYYYY(year, month, '14'),
          `PO-${seq}`,
          item.customerName,
          item.consigneeName,
          item.barcode,
          item.productName,
          item.skuPacking,
          totalMonthQty,
          item.unitPrice,
          'USD',
          'Shipped',
          item.destination,
        ],
      });
    });
  });

  dataRows.sort((a, b) => a.sortIso.localeCompare(b.sortIso));
  const grandTotalQty = dataRows.reduce((acc, d) => acc + Number(d.row[8] ?? 0), 0);
  const grandTotalValue = Number(
    dataRows
      .reduce((acc, d) => acc + Number(d.row[8] ?? 0) * Number(d.row[9] ?? 0), 0)
      .toFixed(2)
  );
  const summaryFooterRow: unknown[] = [
    'TOTAL',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    grandTotalQty,
    grandTotalValue,
    '',
    '',
    '',
  ];
  return [HEADER_ROW, ...dataRows.map((d) => d.row), summaryFooterRow];
}

function toParsedSheetRows(aoa: unknown[][]): ParsedSheetRow[] {
  return aoa.map((row, idx) => ({
    excelRowNumber: idx + 1,
    isHidden: false,
    cells: row.map((v): RawCellInfo => ({
      v,
      w: String(v ?? ''),
      t: typeof v === 'number' ? 'n' : 's',
    })),
  }));
}

export function createSampleDataset(): ParsedSalesDataset {
  const aoa = generateSampleRawAoA();
  return {
    fileName: 'Transactions_Sample.xlsx',
    sheetNames: ['Transactions'],
    activeSheet: 'Transactions',
    sheets: {
      Transactions: {
        rows: toParsedSheetRows(aoa),
        date1904: false,
      },
    },
    isSample: true,
  };
}

export function downloadSampleExcelTemplate(): void {
  const aoa = generateSampleRawAoA();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 11 },
    { wch: 18 },
    { wch: 11 },
    { wch: 26 },
    { wch: 28 },
    { wch: 16 },
    { wch: 36 },
    { wch: 24 },
    { wch: 12 },
    { wch: 12 },
    { wch: 10 },
    { wch: 10 },
    { wch: 18 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Transactions');
  XLSX.writeFile(wb, 'Sales_Input_Template.xlsx');
}
