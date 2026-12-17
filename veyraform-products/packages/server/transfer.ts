import ExcelJS from 'exceljs';
import { parse } from 'csv-parse/sync';
import PDFDocument from 'pdfkit';
import type { ResourceDefinition, EntityRecord } from '../shared/types.js';
import { AppError } from './contracts.js';
function safeCell(value: any): string | number | boolean {
  if(typeof value==='number' || typeof value==='boolean') return value;
  const text=typeof value==='object' ? JSON.stringify(value) : String(value ?? '');
  return /^[=+@\-\t\r]/.test(text) ? `'${text}` : text;
}
export async function exportData(def: ResourceDefinition, rows: EntityRecord[], format: string) {
  const keys=['id',...def.fields.map(f=>f.key)];
  if(format==='xlsx') {
    const book=new ExcelJS.Workbook(), sheet=book.addWorksheet(def.label.slice(0,31));
    sheet.columns=keys.map(key=>({header:key,key,width:24}));
    for(const row of rows) sheet.addRow(Object.fromEntries(keys.map(key=>[key,safeCell(key==='id'?row.id:row.data[key])])));
    sheet.getRow(1).font={bold:true}; sheet.views=[{state:'frozen',ySplit:1}];
    return Buffer.from(await book.xlsx.writeBuffer());
  }
  const escape=(v:any)=>`"${String(safeCell(v)).replaceAll('"','""')}"`;
  return Buffer.from([keys.map(escape).join(','),...rows.map(row=>keys.map(k=>escape(k==='id'?row.id:row.data[k])).join(','))].join('\r\n'));
}
export async function parseImport(buffer: Buffer, filename: string, def: ResourceDefinition): Promise<Record<string,any>[]> {
  let rows: Record<string,any>[]=[];
  if(filename.toLowerCase().endsWith('.xlsx')) {
    // Avoid XLSX ZIP bombs before decompression; XLSX's uncompressed-size fields appear in central directory entries.
    let expanded=0;
    for(let i=0;i<buffer.length-46;i++) if(buffer.readUInt32LE(i)===0x02014b50) expanded+=buffer.readUInt32LE(i+24);
    if(expanded>30*1024*1024) throw new AppError(413,'Expanded spreadsheet exceeds 30 MB.');
    const book=new ExcelJS.Workbook(); await book.xlsx.load(buffer as any);
    const sheet=book.worksheets[0]; if(!sheet) return [];
    if(sheet.rowCount>5001) throw new AppError(413,'Import up to 5,000 rows per file.');
    const headers=(sheet.getRow(1).values as any[]).slice(1).map(String);
    sheet.eachRow((row,n)=>{if(n>1) rows.push(Object.fromEntries(headers.map((h,i)=>[h,row.getCell(i+1).text])));});
  } else if(filename.toLowerCase().endsWith('.csv')) rows=parse(buffer,{columns:true,skip_empty_lines:true,bom:true,max_record_size:65536});
  else throw new AppError(400,'Upload a .csv or .xlsx file.');
  if(rows.length>5000) throw new AppError(413,'Import up to 5,000 rows per file.');
  return rows.map(row=>Object.fromEntries(def.fields.filter(f=>!f.readOnly && row[f.key]!==undefined && row[f.key]!=='').map(field=>{
    let value=row[field.key];
    if(field.type==='number'||field.type==='money') value=Number(value);
    else if(field.type==='checkbox') value=value===true || value==='true';
    else if(field.type==='json') {try{value=JSON.parse(value);}catch{throw new AppError(400,`Invalid JSON in ${field.key}.`);}}
    return [field.key,value];
  })));
}
export function makePdf(title: string, def: ResourceDefinition, row: EntityRecord): Promise<Buffer> {
  return new Promise((resolve,reject)=>{
    const doc=new PDFDocument({margin:48,size:'A4'}), chunks: Buffer[]=[];
    doc.on('data',chunk=>chunks.push(chunk)); doc.on('end',()=>resolve(Buffer.concat(chunks))); doc.on('error',reject);
    doc.fontSize(10).fillColor('#3158d5').text('VEYRAFORM'); doc.moveDown();
    doc.fontSize(22).fillColor('#111827').text(title); doc.moveDown();
    doc.fontSize(9).fillColor('#6b7280').text(`Record ${row.id} | version ${row.version}`); doc.moveDown(2);
    for(const field of def.fields) {
      const value=row.data[field.key]; if(value==null) continue;
      doc.fontSize(10).fillColor('#6b7280').text(field.label); doc.fontSize(11).fillColor('#111827').text(typeof value==='object'?JSON.stringify(value,null,2):String(value)); doc.moveDown();
    }
    doc.fontSize(8).fillColor('#6b7280').text('Generated from stored records. Monetary figures are in minor units unless the field states otherwise.');
    doc.end();
  });
}
