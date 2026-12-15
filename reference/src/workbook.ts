import {zipTables} from "./zip.ts";

// SpreadsheetML, with shared strings so 149,394 market rows reuse the same labels.
// Text cells are never interpreted as Excel formulas, including numeric product codes.
export type Sheet = {
  name: string; columns: string[]; widths: number[]; rows: Iterable<(string|number)[]>; note?:string;
  height: number; freeze: number; accent: number;
};
const base="http://schemas.openxmlformats.org/";
const ns=base+"spreadsheetml/2006/main", rel=base+"officeDocument/2006/relationships";
const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const escapeXml=(s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const col=(i:number)=>String.fromCharCode(65+i);
function relationships(items:string[][]) {
  return xml+'<Relationships xmlns="'+base+'package/2006/relationships">'+items.map(([type,path],i)=>
    '<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/'+type+'" Target="'+path+'"/>').join("")+'</Relationships>';
}
function styles() {
  const fills=["162C36","086C60","F1F6F3"];
  const xfs=[0,2,3,4].map((fill,i)=>'<xf numFmtId="0" fontId="'+(i===1||i===2?1:0)+'" fillId="'+fill+'" borderId="0" xfId="0" applyAlignment="1" applyFont="1" applyFill="1"><alignment vertical="center" horizontal="left" wrapText="1" indent="1"/></xf>');
  // Display millions to two decimals, keeping small opportunities visible down to one pound.
  for(const fill of [0,4]) xfs.push('<xf numFmtId="164" fontId="0" fillId="'+fill+'" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1" applyFill="1"><alignment vertical="center" horizontal="right" indent="1"/></xf>');
  return xml+'<styleSheet xmlns="'+ns+'"><numFmts count="1"><numFmt numFmtId="164" formatCode="[&gt;=0.01]#,##0.00;[&gt;0]0.00####;0.00"/></numFmts><fonts count="2"><font><sz val="11"/><color rgb="FF162C36"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>'+
    '<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+
    fills.map(c=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+c+'"/><bgColor indexed="64"/></patternFill></fill>').join("")+
    '</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
    '<cellXfs count="6">'+xfs.join("")+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
}
export async function writeWorkbook(sheets:Sheet[]) {
  const files:Record<string,string>={};
  const strings=new Map<string,number>();
  let count=0;
  function stringIndex(s:string) {
    count++;
    const prior=strings.get(s);
    if(prior!==undefined) return prior;
    const next=strings.size;
    strings.set(s,next);
    return next;
  }
  const types=[["workbook","sheet.main"],["styles","styles"],["sharedStrings","sharedStrings"]];
  const links=[["styles","styles.xml"],["sharedStrings","sharedStrings.xml"]];
  const names:string[]=[];
  for(const [index,sheet] of sheets.entries()) {
    const number=index+1, path="worksheets/sheet"+number;
    types.push([path,"worksheet"]);
    links.push(["worksheet",path+".xml"]);
    names.push('<sheet name="'+escapeXml(sheet.name)+'" sheetId="'+number+'" r:id="rId'+links.length+'"/>');
    const grid:string[]=[];
    let n=0;
    const header=sheet.note?2:1;
    const last=col(sheet.columns.length-1);
    function row(values:(string|number)[]) {
      n++;
      let line='<row r="'+n+'" ht="'+(n<header?28:n===header?40:sheet.height)+'" customHeight="1">';
      for(const [i,text] of values.entries()) {
        const shaded=(n-header)%2===0;
        if(typeof text==="number") {
          if(!Number.isFinite(text)) throw Error("Invalid monetary value");
          line+='<c r="'+col(i)+n+'" s="'+(shaded?5:4)+'" t="n"><v>'+text+'</v></c>';
          continue;
        }
        const style = n<header ? 3 : n===header ? (i<sheet.accent?1:2) : (shaded?3:0);
        line+='<c r="'+col(i)+n+'" s="'+style+'" t="s"><v>'+stringIndex(text)+'</v></c>';
      }
      grid.push(line+'</row>');
    }
    if(sheet.note) row([sheet.note]);
    row(sheet.columns);
    for(const values of sheet.rows) {
      row(values);
      if(n%10000===0) await new Promise(resolve=>setTimeout(resolve,0));
    }
    const ref="A1:"+last+n;
    const filter="A"+header+":"+last+n;
    const note=sheet.note?'<mergeCells count="1"><mergeCell ref="A1:'+last+'1"/></mergeCells>':"";
    const freeze=sheet.freeze?'xSplit="'+sheet.freeze+'" ':'';
    const pane=sheet.freeze?"bottomRight":"bottomLeft";
    const widths=sheet.widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join("");
    files["xl/"+path+".xml"]=xml+'<worksheet xmlns="'+ns+'"><dimension ref="'+ref+'"/><sheetViews><sheetView workbookViewId="0" zoomScale="85" showGridLines="0">'+
      '<pane '+freeze+'ySplit="'+header+'" topLeftCell="'+col(sheet.freeze)+(header+1)+'" activePane="'+pane+'" state="frozen"/></sheetView></sheetViews>'+
      '<cols>'+widths+'</cols><sheetData>'+grid.join("")+'</sheetData><autoFilter ref="'+filter+'"/>'+note+'</worksheet>';
  }
  files["[Content_Types].xml"]=xml+'<Types xmlns="'+base+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+
    types.map(([file,type])=>'<Override PartName="/xl/'+file+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+type+'+xml"/>').join("")+'</Types>';
  files["_rels/.rels"]=relationships([["officeDocument","xl/workbook.xml"]]);
  files["xl/_rels/workbook.xml.rels"]=relationships(links);
  files["xl/workbook.xml"]=xml+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+names.join("")+'</sheets></workbook>';
  files["xl/styles.xml"]=styles();
  files["xl/sharedStrings.xml"]=xml+'<sst xmlns="'+ns+'" count="'+count+'" uniqueCount="'+strings.size+'">'+
    Array.from(strings.keys(),s=>'<si><t>'+escapeXml(s)+'</t></si>').join("")+'</sst>';
  const zip=await zipTables(files);
  return new Blob([zip],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}

