"use client";

import * as React from "react";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { buildMonthStatement, buildYearSummary, monthLabel, type LedgerEntry } from "@/lib/finance-logic";
import type { FinanceBill, FinanceBudget, FinanceCategory, FinanceHolding, FinanceRecurring } from "@/types";

type ExportEntry = LedgerEntry & {
  notes?: string | null; occurred_at?: string | null; counterparty?: string | null;
  reason?: string | null; return_expected?: boolean; return_due_date?: string | null;
  returned_amount?: number | string | null; reference?: string | null; payment_method?: string | null;
};
type Sheet = { name: string; rows: Array<Array<string | number | null>> };

function xml(value: string): string {
  return value.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
}
function columnName(index: number): string {
  let result="", n=index+1;
  while(n>0){const r=(n-1)%26;result=String.fromCharCode(65+r)+result;n=Math.floor((n-1)/26);}
  return result;
}
function sheetXml(rows: Sheet["rows"]): string {
  const body=rows.map((row,ri)=>'<row r="'+(ri+1)+'">'+row.map((value,ci)=>{
    if(value===null||value===undefined||value==="")return "";
    const cell=columnName(ci)+(ri+1);
    if(typeof value==="number"&&Number.isFinite(value))return '<c r="'+cell+'"'+(ci===5&&ri>0?' s="'+(value>=0?1:2)+'"':'')+'><v>'+value+'</v></c>';
    return '<c r="'+cell+'" t="inlineStr"><is><t xml:space="preserve">'+xml(String(value))+'</t></is></c>';
  }).join("")+'</row>').join("");
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+body+"</sheetData></worksheet>";
}
function crc32(bytes: Uint8Array): number {
  let crc=0xffffffff;
  for(const byte of bytes){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  return (crc^0xffffffff)>>>0;
}
function zip(files: Array<{name:string;data:string}>): Uint8Array {
  const encoder=new TextEncoder(), local:Uint8Array[]=[], central:Uint8Array[]=[];
  let offset=0;
  const u16=(v:DataView,o:number,n:number)=>v.setUint16(o,n,true);
  const u32=(v:DataView,o:number,n:number)=>v.setUint32(o,n,true);
  for(const file of files){
    const name=encoder.encode(file.name), data=encoder.encode(file.data), crc=crc32(data);
    const head=new Uint8Array(30+name.length), hv=new DataView(head.buffer);
    u32(hv,0,0x04034b50);u16(hv,4,20);u16(hv,6,0x0800);u16(hv,8,0);u16(hv,10,0);u16(hv,12,0x21);
    u32(hv,14,crc);u32(hv,18,data.length);u32(hv,22,data.length);u16(hv,26,name.length);u16(hv,28,0);head.set(name,30);
    local.push(head,data);
    const dir=new Uint8Array(46+name.length),dv=new DataView(dir.buffer);
    u32(dv,0,0x02014b50);u16(dv,4,20);u16(dv,6,20);u16(dv,8,0x0800);u16(dv,10,0);u16(dv,12,0);u16(dv,14,0x21);
    u32(dv,16,crc);u32(dv,20,data.length);u32(dv,24,data.length);u16(dv,28,name.length);u16(dv,30,0);u16(dv,32,0);u16(dv,34,0);u16(dv,36,0);u32(dv,38,0);u32(dv,42,offset);dir.set(name,46);central.push(dir);
    offset+=head.length+data.length;
  }
  const centralSize=central.reduce((sum,part)=>sum+part.length,0);
  const end=new Uint8Array(22),ev=new DataView(end.buffer);
  u32(ev,0,0x06054b50);u16(ev,4,0);u16(ev,6,0);u16(ev,8,files.length);u16(ev,10,files.length);u32(ev,12,centralSize);u32(ev,16,offset);u16(ev,20,0);
  const all=[...local,...central,end],result=new Uint8Array(all.reduce((sum,part)=>sum+part.length,0));
  let cursor=0;for(const part of all){result.set(part,cursor);cursor+=part.length;}return result;
}
function downloadWorkbook(filename:string,sheets:Sheet[]):void {
  const count=sheets.length;
  const overrides=sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("");
  const names=sheets.map((s,i)=>'<sheet name="'+xml(s.name.slice(0,31))+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join("");
  const relations=sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join("");
  const files=[
    {name:"[Content_Types].xml",data:'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+overrides+'</Types>'},
    {name:"_rels/.rels",data:'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
    {name:"xl/workbook.xml",data:'<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+names+'</sheets></workbook>'},
    {name:"xl/_rels/workbook.xml.rels",data:'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+relations+'<Relationship Id="rId'+(count+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'},
    {name:"xl/styles.xml",data:'<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><sz val="11"/><name val="Calibri"/><color rgb="FF008A55"/></font><font><sz val="11"/><name val="Calibri"/><color rgb="FFD32F45"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf xfId="0"/><xf xfId="0" fontId="1"/><xf xfId="0" fontId="2"/></cellXfs></styleSheet>'},
    ...sheets.map((sheet,i)=>({name:"xl/worksheets/sheet"+(i+1)+".xml",data:sheetXml(sheet.rows)}))
  ];
  const blob=new Blob([zip(files).buffer as ArrayBuffer],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
}
function rowsFor(entries:ExportEntry[]):Array<Array<string|number|null>> {
  return [["Date","Time","Type","Category","Description","Amount (+/− INR)","Paid to / received from","Reason","Return expected","Return due date","Amount returned (INR)","Payment method","Reference","Notes"],
    ...entries.map(e=>[e.transaction_date,e.occurred_at??"",e.type,e.category?.name??"Uncategorized",e.description??"",(e.type==="income"?1:-1)*Number(e.amount),e.counterparty??"",e.reason??"",e.return_expected?"Yes":"No",e.return_due_date??"",Number(e.returned_amount)||0,e.payment_method??"",e.reference??"",e.notes??""])];
}
function safeFilename(value:string):string{return value.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"finance";}
function downloadText(filename:string,content:string,mime:string):void {
  const url=URL.createObjectURL(new Blob([content],{type:mime}));
  const anchor=document.createElement("a");anchor.href=url;anchor.download=filename;anchor.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function csvCell(value:string|number|null):string {
  const text=value===null?"":String(value);
  return /[",\r\n]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text;
}
type ExportFormat="xlsx"|"csv"|"txt";

export function FinanceExportButtons({entries,month,label="Finance",openingBalance=0}:{entries:LedgerEntry[];month:string;label?:string;openingBalance?:number;}) {
  const [scope,setScope]=React.useState<"month"|"year"|null>(null);
  const [format,setFormat]=React.useState<ExportFormat>("xlsx");
  function exportReport(period:"month"|"year",output:ExportFormat){
    const year=month.slice(0,4);
    const keys=period==="month"?[month]:Array.from({length:12},(_,i)=>`${year}-${String(i+1).padStart(2,"0")}`);
    const selected=entries.filter(e=>period==="month"?e.transaction_date.slice(0,7)===month:e.transaction_date.slice(0,4)===year) as ExportEntry[];
    const annual=period==="year"?buildYearSummary(entries,year,openingBalance):null;
    const summary=period==="month"?buildMonthStatement(entries,month,openingBalance):annual!;
    const filename=safeFilename(label)+"-"+(period==="month"?month:year);
    const summaryRows:Array<Array<string|number|null>>=period==="month"
      ?[[label+" · "+monthLabel(month)],["Income (+)",summary.income],["Expenses (−)",-summary.expense],["Net (+/−)",summary.net],["Opening balance",summary.openingBalance],["Closing balance",summary.closingBalance],["Transactions",summary.transactionCount]]
      :[[label+" · "+year],["Income (+)",summary.income],["Expenses (−)",-summary.expense],["Net (+/−)",summary.net],["Opening balance",summary.openingBalance],["Closing balance",summary.closingBalance],["Transactions",summary.transactionCount],[],["Month","Opening balance","Income (+)","Expenses (−)","Net (+/−)","Closing balance","Transactions"],...annual!.months.map(m=>{const s=buildMonthStatement(entries,m.month,openingBalance);return [m.label,s.openingBalance,m.income,-m.expense,m.net,s.closingBalance,m.transactionCount];})];
    if(output==="xlsx"){
      const sheets:Sheet[]=[{name:period==="month"?"Monthly summary":"Year overview",rows:summaryRows}];
      for(const key of keys){const s=buildMonthStatement(entries,key,openingBalance);const rows=rowsFor(entries.filter(e=>e.transaction_date.slice(0,7)===key) as ExportEntry[]);sheets.push({name:monthLabel(key),rows:[[label+" · "+monthLabel(key)],["Opening balance",s.openingBalance],["Income (+)",s.income],["Expenses (−)",-s.expense],["Net (+/−)",s.net],["Closing balance",s.closingBalance],["Transactions",s.transactionCount],[],...rows]});}
      downloadWorkbook(filename+".xlsx",sheets);
    }else{
      const render=(row:Array<string|number|null>)=>row.map(value=>output==="csv"?csvCell(value):String(value??"")).join(output==="csv"?",":"\t");
      const block=period==="month"?[...summaryRows.map(render),"",...rowsFor(selected).map(render)]:keys.flatMap(key=>{const s=buildMonthStatement(entries,key,openingBalance);return [monthLabel(key),`Opening balance\t${s.openingBalance}`,`Income (+)\t${s.income}`,`Expenses (−)\t${-s.expense}`,`Net (+/−)\t${s.net}`,`Closing balance\t${s.closingBalance}`,"",...rowsFor(entries.filter(e=>e.transaction_date.slice(0,7)===key) as ExportEntry[]).map(render),""];});
      const content=period==="month"?block.join("\r\n"):[...summaryRows.map(render),"",...block].join("\r\n");
      downloadText(filename+(output==="csv"?".csv":".txt"),content,output==="csv"?"text/csv;charset=utf-8":"text/plain;charset=utf-8");
    }
    setScope(null);
  }
  return <>
    <div className="flex flex-wrap items-center gap-1.5"><Button type="button" variant="outline" size="sm" onClick={()=>setScope("month")}><Download className="size-4"/>Export month</Button><Button type="button" variant="outline" size="sm" onClick={()=>setScope("year")}><Download className="size-4"/>Export year</Button></div>
    <Dialog open={scope!==null} onOpenChange={open=>!open&&setScope(null)}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Download {scope==="year"?"year":"month"} report</DialogTitle><DialogDescription>Choose a format. The report contains signed transactions, notes, due/return details and balances.</DialogDescription></DialogHeader>
      <div className="grid gap-2 sm:grid-cols-3">{(["xlsx","csv","txt"] as const).map(value=>{const Icon=value==="xlsx"?FileSpreadsheet:FileText;return <button key={value} type="button" onClick={()=>setFormat(value)} aria-pressed={format===value} className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-sm transition hover:bg-accent/50 ${format===value?"border-primary bg-primary/5 ring-1 ring-primary/30":""}`}><Icon className="size-5 text-primary"/>{value.toUpperCase()}</button>;})}</div>
      {scope==="year"?<p className="text-xs text-muted-foreground">Excel includes a year overview and a separate detailed sheet for every month.</p>:null}
      <div className="flex justify-end gap-2"><Button variant="ghost" onClick={()=>setScope(null)}>Cancel</Button><Button onClick={()=>scope&&exportReport(scope,format)}><Download/>Download {format.toUpperCase()}</Button></div>
    </DialogContent></Dialog>
  </>;
}
export function FinanceWorkspaceExportButton({month,transactions,categories,budgets,bills,recurring,holdings}:{
  month:string;transactions:LedgerEntry[];categories:FinanceCategory[];budgets:FinanceBudget[];
  bills:FinanceBill[];recurring:FinanceRecurring[];holdings:FinanceHolding[];
}) {
  const onDownload=()=>{
    const period=buildMonthStatement(transactions,month);
    downloadWorkbook("finance-workspace-"+month+".xlsx",[
      {name:"Year Summary",rows:[["Finance workspace · "+monthLabel(month)],["Income",period.income],["Expenses",period.expense],["Net",period.net],[],["Opening balance",period.openingBalance],["Closing balance",period.closingBalance],["Transactions",period.transactionCount]]},
      {name:"Transactions",rows:rowsFor(transactions as ExportEntry[])},
      {name:"Categories",rows:[["Name","Kind","Type","Color","Pinned","Notes"],...categories.map(c=>[c.name,c.kind??"",c.type,c.color??"",c.is_pinned?"Yes":"No",c.notes??""])]},
      {name:"Budgets",rows:[["Month","Amount","Currency","Category ID","Project ID"],...budgets.map(b=>[b.month,Number(b.amount),b.currency,b.category_id??"",b.project_id??""])]},
      {name:"Bills",rows:[["Name","Amount","Due day","Status","Active","Remind days before","Notes"],...bills.map(b=>[b.name,Number(b.amount),b.due_day,b.status,b.is_active?"Yes":"No",b.remind_days_before??"",b.notes??""])]},
      {name:"Recurring",rows:[["Name","Type","Amount","Next due","Repeat","Active","Reminder days","Notes"],...recurring.map(r=>[r.name,r.type,Number(r.amount),r.next_due_on,r.repeat_rule,r.is_active?"Yes":"No",r.remind_days_before??"",r.notes??""])]},
      {name:"Investments",rows:[["Symbol","Name","Quantity","Buy price","Current price","Currency","Acquired on","Notes"],...holdings.map(h=>[h.symbol,h.name??"",Number(h.quantity),Number(h.buy_price),h.current_price===null?"":Number(h.current_price),h.currency,h.acquired_on??"",h.notes??""])]}
    ]);
  };
  return <Button type="button" variant="outline" size="sm" onClick={onDownload}><Download className="size-4"/>All sections .xlsx</Button>;
}
