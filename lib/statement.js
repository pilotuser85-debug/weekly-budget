/* Reads bank statement text and picks out the bills. Runs on this device only. */
(function(root){
const MONEY=/^\(?[-+]?\$?[-+]?(\d{1,3}(,\d{3})+|\d+)?\.\d{2}\)?-?$/;
const MONTHS=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const amtOf=t=>{const neg=/-|^\(/.test(t),n=parseFloat(t.replace(/[^\d.]/g,''))||0;return{n,neg}};

/* items: [{s,x,w,y,page}] -> lines of words in reading order */
function toLines(items){
 const pages={};items.forEach(i=>{if(i.s.trim())(pages[i.page]=pages[i.page]||[]).push(i)});
 const lines=[];
 Object.keys(pages).map(Number).sort((a,b)=>a-b).forEach(p=>{
  const its=pages[p].sort((a,b)=>b.y-a.y||a.x-b.x);let cur=null;
  its.forEach(i=>{if(!cur||Math.abs(cur.y-i.y)>3){cur={y:i.y,page:p,w:[]};lines.push(cur)}
   /* split "12/03 ACH DEBIT" style runs into words, keeping positions */
   const per=i.s.length?(i.w||0)/i.s.length:0;const re=/\S+/g;let m;
   while((m=re.exec(i.s)))cur.w.push({s:m[0],x:i.x+m.index*per,r:i.x+(m.index+m[0].length)*per})});
 });
 lines.forEach(l=>{l.w.sort((a,b)=>a.x-b.x);
  const w=[];l.w.forEach(t=>{const p=w[w.length-1];if(p&&(p.s==='$'||p.s==='-'||p.s==='-$')&&/^[$\d(.]/.test(t.s)){p.s+=t.s;p.r=t.r}else w.push({...t})});l.w=w;
  l.text=w.map(t=>t.s).join(' ')});
 return lines;
}

function period(lines){
 const all=lines.map(l=>l.text).join('\n');let end=null;
 const found=[];let m;
 let re=/\b(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\b/g;
 while((m=re.exec(all))){const y=+m[3]<100?2000+ +m[3]:+m[3];if(+m[1]>=1&&+m[1]<=12&&y>=2000&&y<2100)found.push(new Date(y,m[1]-1,+m[2]))}
 re=/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2}), (\d{4})\b/gi;
 while((m=re.exec(all)))found.push(new Date(+m[3],MONTHS.indexOf(m[1].toLowerCase()),+m[2]));
 found.forEach(d=>{if(!end||d>end)end=d});
 return end;
}

function lineDate(l,end){
 const a=l.w[0]&&l.w[0].s;if(!a)return null;let mo,day,yr=null,used=1,m;
 if((m=a.match(/^(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{4}|\d{2}))?\*?$/))){mo=+m[1]-1;day=+m[2];if(m[3])yr=+m[3]<100?2000+ +m[3]:+m[3]}
 else{const k=MONTHS.indexOf(a.slice(0,3).toLowerCase()),b=l.w[1]&&l.w[1].s.replace(/,$/,'');
  if(k<0||!/^[A-Za-z]{3,9}\.?$/.test(a)||!/^\d{1,2}$/.test(b||''))return null;mo=k;day=+b;used=2;
  if(l.w[2]&&/^20\d\d$/.test(l.w[2].s)){yr=+l.w[2].s;used=3}}
 if(mo<0||mo>11||day<1||day>31)return null;
 if(yr===null){const e=end||new Date();yr=e.getFullYear();if(new Date(yr,mo,day)-e>45*864e5)yr--}
 return{d:new Date(yr,mo,day),used};
}

const SEC_IN=/^(deposits\b|deposits and|other additions|electronic deposits|credits\b|additions)/i;
const SEC_OUT=/^(withdrawals|atm and debit|other subtractions|electronic withdrawals|checks\b|checks paid|service fees|fees\b|debits\b|subtractions|card purchases|payments and)/i;
const STOP=/^(page \d|total |subtotal|beginning balance|ending balance|daily (ledger )?balance|continued|date\s+(description|amount)|important information|customer service|how to )/i;

function transactions(lines){
 const end=period(lines),tx=[];let cols=null,section=null,last=null,prevBal=null,gap=0;
 for(let i=0;i<lines.length;i++){
  const l=lines[i],t=l.text,low=t.toLowerCase();
  const deb=l.w.find(w=>/^(debits?|withdrawals?|subtractions)$/i.test(w.s)),cre=l.w.find(w=>/^(credits?|deposits?|additions)$/i.test(w.s));
  if(deb&&cre&&/date|description|balance/i.test(low)){const bal=l.w.find(w=>/^balance$/i.test(w.s));cols={debit:deb.r,credit:cre.r,balance:bal?bal.r:null};section=null;last=null;continue}
  const beg=low.match(/^(beginning|previous) balance.*?\$?([\d,]+\.\d{2})/);if(beg)prevBal=parseFloat(beg[2].replace(/,/g,''));
  const dt=lineDate(l,end);
  if(!dt){
   if(t.length<60&&!l.w.some(w=>MONEY.test(w.s))){if(SEC_IN.test(t)){section='in';last=null;continue}if(SEC_OUT.test(t)){section='out';last=null;continue}if(/balance|summary/i.test(t)){section=null;last=null;continue}}
   if(STOP.test(t)){last=null;continue}
   if(last&&gap<3&&!l.w.some(w=>MONEY.test(w.s))&&t.length<90){last.desc+=' '+t;gap++}else last=null;
   continue}
  let words=l.w.slice(dt.used);
  if(words[0]&&/^\d{1,2}[\/-]\d{1,2}([\/-]\d{2,4})?$/.test(words[0].s))words=words.slice(1); /* posted date */
  const money=words.filter(w=>MONEY.test(w.s)),desc=words.filter(w=>!MONEY.test(w.s)&&w.s!=='$'&&w.s!=='0'&&w.s!=='-').map(w=>w.s).join(' ');
  if(!desc&&money.length)continue; /* daily balance tables */
  if(!money.length){
   /* amounts may sit on the next line */
   const n=lines[i+1];if(n&&!lineDate(n,end)&&n.w.some(w=>MONEY.test(w.s))&&!STOP.test(n.text)){lines[i+1]={...n,w:l.w.concat(n.w),text:t+' '+n.text};continue}
   last=null;continue}
  if(/(beginning|ending|opening|closing|previous|new) balance/i.test(desc)){const v=amtOf(money[money.length-1].s);if(/beginning|opening|previous/i.test(desc))prevBal=v.neg?-v.n:v.n;last=null;continue}
  let amt=null,dir=null,bal=null;
  if(cols){
   const near=w=>{const c=[['debit',Math.abs(w.r-cols.debit)],['credit',Math.abs(w.r-cols.credit)]];if(cols.balance!==null)c.push(['balance',Math.abs(w.r-cols.balance)]);return c.sort((a,b)=>a[1]-b[1])[0][0]};
   money.forEach(w=>{const k=near(w),v=amtOf(w.s);if(k==='balance')bal=v.neg?-v.n:v.n;else if(v.n&&amt===null){amt=v.n;dir=k==='debit'?'out':'in'}});
  }
  if(amt===null){
   const nz=money.filter(w=>amtOf(w.s).n);if(!nz.length){last=null;continue}
   const first=nz[0],v=amtOf(first.s);amt=v.n;
   if(nz.length>1){const b=amtOf(nz[nz.length-1].s);bal=b.neg?-b.n:b.n}
   if(v.neg)dir='out';
   else if(bal!==null&&prevBal!==null&&Math.abs(Math.abs(bal-prevBal)-amt)<.011)dir=bal<prevBal?'out':'in';
   else if(section)dir=section;
   else dir=/\b(deposit|direct dep|payroll|credit|refund|interest paid|interest earned|transfer from|payment from|received|reversal)\b/i.test(desc)&&!/card|debit|payment to/i.test(desc)?'in':'out';
  }
  if(bal!==null)prevBal=bal;
  last={date:dt.d,desc,amount:Math.round(amt*100)/100,dir};tx.push(last);gap=0;
 }
 return tx;
}

/* ---------- CSV exports from a bank's website ---------- */
function csvRows(text){
 text=text.replace(/^\uFEFF/,'');
 const head=text.split(/\r?\n/).slice(0,15).join('\n');
 const delim=[',',';','\t'].map(d=>[d,head.split(d).length]).sort((a,b)=>b[1]-a[1])[0][0];
 const rows=[];let row=[],f='',q=false;
 for(let i=0;i<text.length;i++){const c=text[i];
  if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
  else if(c==='"'&&!f.trim()){q=true;f=''}
  else if(c===delim){row.push(f.trim());f=''}
  else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(f.trim());f='';rows.push(row);row=[]}
  else f+=c}
 if(f||row.length){row.push(f.trim());rows.push(row)}
 return rows.filter(r=>r.some(x=>x));
}
function csvDate(v){
 let m,y,mo,d;v=String(v||'').trim();
 if((m=v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))){y=+m[1];mo=+m[2];d=+m[3]}
 else if((m=v.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4}|\d{2})(\s|$)/))){mo=+m[1];d=+m[2];y=+m[3]<100?2000+ +m[3]:+m[3]}
 else return null;
 return mo>=1&&mo<=12&&d>=1&&d<=31?new Date(y,mo-1,d):null;
}
function csvNum(v){
 const t=String(v||'').replace(/[$\s,]/g,'');
 if(!/^[-+(]*\d*\.?\d+\)?-?$/.test(t))return null;
 const n=parseFloat(t.replace(/[^\d.]/g,''));return /-|^\(/.test(t)?-n:n;
}
function fromCSV(text){
 const rows=csvRows(text);let h=-1,col={};
 const pick=(r,list)=>{for(const re of list){const i=r.findIndex(x=>re.test(x));if(i>=0)return i}return -1};
 for(let i=0;i<Math.min(rows.length,30);i++){
  const r=rows[i].map(x=>x.toLowerCase());
  const c={date:pick(r,[/^(transaction|trans\.?) date$/,/^date$/,/^post(ed|ing)? date$/,/date/]),
   desc:pick(r,[/^description$/,/^payee/,/^merchant/,/^name$/,/description|payee|merchant/,/^memo$/]),
   amt:pick(r,[/^amount/,/^transaction amount/,/amount/]),
   debit:pick(r,[/^debits?\b/,/^withdrawals?\b/]),credit:pick(r,[/^credits?\b/,/^deposits?\b/]),
   type:pick(r,[/^transaction type$/,/^details$/,/^type$/,/^credit ?\/ ?debit/]),status:pick(r,[/^status$/])};
  if(c.date>=0&&c.desc>=0&&(c.amt>=0||c.debit>=0)){h=i;col=c;break}
 }
 if(h<0){ /* no column names: work them out from what is in the columns */
  const r=rows.find(r=>r.some(x=>csvDate(x))&&r.some(x=>csvNum(x)!==null));if(!r)return[];
  const date=r.findIndex(x=>csvDate(x)),amt=r.findIndex((x,i)=>i!==date&&csvNum(x)!==null);
  let desc=-1,len=0;r.forEach((x,i)=>{if(i!==date&&i!==amt&&csvNum(x)===null&&!csvDate(x)&&x.length>len){desc=i;len=x.length}});
  if(desc<0)return[];col={date,desc,amt,debit:-1,credit:-1,type:-1,status:-1};
 }
 const list=[];
 rows.slice(h+1).forEach(r=>{
  /* a file re-saved by a spreadsheet can split words into extra cells and push amounts to the right;
     the amount still sits just before Posted or Pending */
  if(col.status>=0&&col.debit<0){let k=r.length-1;while(k>0&&!/^(posted|pending)$/i.test(r[k]))k--;
   if(k>0&&csvNum(r[k-1])!==null){r=r.slice();const a=r[k-1],st=r[k];r[col.amt]=a;r[col.status]=st}}
  const date=csvDate(r[col.date]),desc=(r[col.desc]||'').replace(/\s+/g,' ').trim();
  if(!date||!desc||/(beginning|ending|opening|closing) balance/i.test(desc))return;
  if(col.status>=0&&/scheduled|cancel/i.test(r[col.status]||''))return;
  let v=null,dir=null;
  if(col.debit>=0){const d=csvNum(r[col.debit]),c=col.credit>=0?csvNum(r[col.credit]):null;if(d){v=Math.abs(d);dir='out'}else if(c){v=Math.abs(c);dir='in'}}
  if(v===null&&col.amt>=0){const a=csvNum(r[col.amt]);if(!a)return;v=Math.abs(a);
   const type=col.type>=0?(r[col.type]||''):'';
   if(/debit|withdraw/i.test(type))dir='out';else if(/credit|deposit/i.test(type))dir='in';
   list.push({date,desc,amount:Math.round(v*100)/100,dir,neg:a<0});return}
  if(v!==null)list.push({date,desc,amount:Math.round(v*100)/100,dir});
 });
 /* signed amounts: banks show money out as negative, some card exports show purchases as positive */
 const anyNeg=list.some(t=>t.neg),negs=list.filter(t=>t.neg),cardStyle=negs.length&&negs.length<list.length/2&&negs.every(t=>/payment|thank you|autopay|credit|refund|return/i.test(t.desc))&&negs.some(t=>/thank you|payment received|autopay payment/i.test(t.desc));
 list.forEach(t=>{if(!t.dir){if(anyNeg)t.dir=(cardStyle?!t.neg:t.neg)?'out':'in';
   else t.dir=/\b(deposit|payroll|direct dep|refund|interest (paid|earned)|transfer from)\b/i.test(t.desc)?'in':'out'}delete t.neg});
 return list;
}

/* ---------- which of these are bills ---------- */
const KINDS=[
 ['Housing',/\b(rent|mortgage|mtg|hoa|apartments?|property (mgmt|management|tax)|leasing|home loan|lakeview|rocket mortgage|mr\.? cooper|pennymac|newrez|shellpoint)\b/i],
 ['Utilities',/\b(electric|energy|power|oncor|txu|reliant|utilit|water|sewer|sewage|trash|waste (mgmt|management|connections)|sanitation|natural gas|atmos|gas co|city of|verizon|vzw|at ?& ?t|att\b|t-?mobile|cricket|spectrum|charter|comcast|xfinity|internet|wireless|broadband|directv|dish network|starlink)/i],
 ['Insurance',/\b(insurance|insur|geico|progressive|state farm|allstate|liberty mutual|usaa p ?& ?c|p ?& ?c (auto|prem)|life ins|metlife|aflac|premium)\b/i],
 ['Vehicle',/\b(auto loan|car loan|car payment|auto finance|toyota fin|ford credit|gm financial|ally auto|honda fin|nissan motor|chrysler capital|santander consumer|toll)\b/i],
 ['Debt',/\b(loan|lending|finance|affirm|klarna|afterpay|zip pay|avant|mariner|reprise|one ?main|upstart|sofi|card (payment|pmt|pymt|autopay)|crd|credit ?card|cardmember|capital one|credit one|discover|amex|american express|mission lane|merrick|care ?credit|synchrony|syncb|barclay|comenity|best buy|citi card|chase card|jb ?llc|teeth|dental)\b/i],
 ['Subscriptions',/\b(netflix|hulu|spotify|disney|hbo|max\.com|paramount|peacock|youtube|apple\.com\/bill|apple\.com bill|google (one|storage|\*)|amazon prime|prime video|audible|sirius|xbox|playstation|nintendo|adobe|microsoft|dropbox|icloud|patreon|membership|subscription|gym|fitness|planet fit)\b/i]];
const BILLISH=/\b(bill ?pay|autopay|auto ?pay|auto ?pmt|recurring|epay|e-pay|online pmt|web pmt|pmt|pymt|payments?|ach debit|ppd|installment|dues)\b/i;
const NEVER=/\b(atm|cash withdrawal|withdrawal fee|overdraft|nsf fee|transfer (to|from)|online transfer|funds transfer|xfer|mobile deposit|wire (in|out))\b|usaa funds|to (savings|checking)\b/i;
const SHOPPING=/\b(walmart|wal-mart|wm supercenter|heb|h-e-b|kroger|aldi|costco|sam'?s ?club|target|dollar (general|tree)|family dollar|tractor supply|home depot|lowe'?s|amazon(?! prime)|amzn mktp|ebay|temu|mcdonald|whataburger|sonic|chick-?fil|taco|burger|pizza|starbucks|subway|restaurant|grill|cafe|coffee|donut|shell|exxon|chevron|valero|murphy|love'?s|pilot|flying j|ta travel|buc-?ee|7-eleven|circle k|quiktrip|fuel|gas station|walgreens|cvs|pharmacy|zelle|venmo|cash ?app|paypal \*?inst)/i;
const P2P=/\b(zelle|venmo|cash ?app)\b/i;

function cleanName(desc){
 let s=' '+desc+' ';
 s=s.replace(/\b(ach|pos|ppd|ccd|web|tel)\b/gi,' ')
  .replace(/\b(debit|credit)? ?(card )?(purchase|debit)\b/gi,' ')
  .replace(/\b(checkcard|check ?card|recurring|online|electronic|bill ?pay(ment)?|autopay|auto ?pay|auto ?pmt|e-?pay|des|indn|co id|id|trace|ref|conf(irmation)?)\b:?/gi,' ')
  .replace(/\b(payments?|pmt|pymt|withdrawal)\b/gi,' ')
  .replace(/\b\d{1,2}[\/-]\d{1,2}([\/-]\d{2,4})?\b/g,' ')
  .replace(/[#*x]{2,}\S*/gi,' ').replace(/[*#]/g,' ')
  .replace(/\b[A-Z0-9]*\d{3,}[A-Z0-9]*\b/gi,' ')
  .replace(/\b\d{3}-\d{3}-\d{4}\b/g,' ')
  .replace(/\s(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|US|USA)\s*$/,' ')
  .replace(/[:;,|\-]+(\s|$)/g,' ').replace(/\s+/g,' ').trim();
 s=s.split(' ').slice(0,4).join(' ');
 if(!s)s=desc.split(' ').slice(0,4).join(' ');
 if(s===s.toUpperCase())s=s.toLowerCase().replace(/(^|[\s.\/(])[a-z]/g,c=>c.toUpperCase()).replace(/\b(Usaa|Llc|Hoa|Txu|Jb)\b/g,c=>c.toUpperCase());
 return s;
}
const keyOf=n=>n.toLowerCase().replace(/[^a-z ]/g,' ').split(/\s+/).filter(Boolean).slice(0,2).join(' ')||n.toLowerCase();
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
function addMonths(d,n,day){const x=new Date(d.getFullYear(),d.getMonth()+n,1);x.setDate(Math.min(day,new Date(x.getFullYear(),x.getMonth()+1,0).getDate()));return x}
function nextDue(last,freq,now){
 let d=last,k=0;
 do{k++;d=freq==='weekly'?new Date(last.getFullYear(),last.getMonth(),last.getDate()+7*k):freq==='biweekly'?new Date(last.getFullYear(),last.getMonth(),last.getDate()+14*k):freq==='yearly'?addMonths(last,12*k,last.getDate()):addMonths(last,k,last.getDate())}while(d<now&&k<600);
 return d;
}

/* tx -> [{name,amount,date,freq,cat,bill,seen:[..]}] one row per bill */
function findBills(tx,now){
 const seenTx=new Set(),out=tx.filter(t=>t.dir==='out').filter(t=>{const k=iso(t.date)+'|'+t.amount+'|'+t.desc;if(seenTx.has(k))return false;seenTx.add(k);return true});
 const groups={};out.forEach(t=>{if(NEVER.test(t.desc))return;const name=cleanName(t.desc),k=keyOf(name);(groups[k]=groups[k]||[]).push({...t,name})});
 const res=[];
 Object.values(groups).forEach(g=>{
  /* two different bills from one company (two loans) show up as different amounts in one month */
  const perMonth={};g.forEach(t=>{const m=iso(t.date).slice(0,7);(perMonth[m]=perMonth[m]||[]).push(t)});
  const busiest=Math.max(...Object.values(perMonth).map(a=>new Set(a.map(t=>t.amount)).size));
  let parts=[g];
  const text=g.map(t=>t.desc).join(' '),shop=SHOPPING.test(text);
  if(busiest>1&&!shop){parts=[];g.slice().sort((a,b)=>a.amount-b.amount).forEach(t=>{const p=parts[parts.length-1];if(p&&t.amount-p[p.length-1].amount<=Math.max(1,t.amount*.03))p.push(t);else parts.push([t])})}
  const lender=KINDS.find(k=>k[1].test(text));
  if(lender&&lender[0]==='Debt'){parts=parts.flatMap(p=>{
   const twice=p.some(a=>p.some(b=>a!==b&&iso(a.date).slice(0,7)===iso(b.date).slice(0,7)&&Math.abs(a.date-b.date)>=10*864e5));
   if(!twice)return[p];
   const early=p.filter(t=>t.date.getDate()<=15),late=p.filter(t=>t.date.getDate()>15);return early.length&&late.length?[early,late]:[p]})}
  parts.forEach(p=>{
   p.sort((a,b)=>a.date-b.date);const last=p[p.length-1];
   const kind=KINDS.find(k=>k[1].test(text));
   const yearly=/\bcounty\b.*\b(payment|tax)|\btax (office|assessor)|\bproperty tax/i.test(text)&&p.length<2;
   const months=new Set(p.map(t=>iso(t.date).slice(0,7))).size;
   const gaps=p.slice(1).map((t,i)=>Math.round((t.date-p[i].date)/864e5)).filter(x=>x>0).sort((a,b)=>a-b),gap=gaps[gaps.length>>1]||0;
   const amts=p.map(t=>t.amount),steady=Math.max(...amts)-Math.min(...amts)<=Math.max(2,last.amount*.3);
   let freq='monthly';if(p.length>=3&&gap>=6&&gap<=8)freq='weekly';else if(p.length>=3&&gap>=13&&gap<=15)freq='biweekly';else if(yearly||p.length>=2&&gap>=350)freq='yearly';
   const repeats=months>=2&&steady&&p.length<=months*(freq==='weekly'?5:freq==='biweekly'?3:1)+0;
   const bill=!P2P.test(text)&&(shop&&!(kind&&kind[0]==='Subscriptions')?false:!!kind||BILLISH.test(text)||repeats);
   res.push({name:last.name,desc:last.desc,amount:last.amount,date:iso(nextDue(last.date,freq,now)),freq,cat:yearly?'Housing':kind?kind[0]:'Bill',bill:bill||yearly,varies:amts.some(a=>Math.abs(a-last.amount)>.01),seen:p.map(t=>({date:iso(t.date),amount:t.amount}))});
  });
 });
 return res.sort((a,b)=>(b.bill-a.bill)||a.name.localeCompare(b.name));
}

/* does the app already have this? list: [{name,amount,day,weekly}] */
const COMMON=new Set(['bank','card','loan','payment','credit','debit','company','services','service','online','city','america','home','auto','insurance','pay','the','llc','inc']);
const words=n=>n.toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w.length>2&&!COMMON.has(w));
function already(row,list){
 const rw=words(row.name+' '+row.desc),day=+row.date.slice(8);
 let best=null,score=0;
 list.forEach(x=>{const nw=words(x.name),hit=nw.filter(w=>rw.includes(w)).length;
  const amt=x.amount&&Math.abs(x.amount-row.amount)<.011,near=x.day&&Math.min(Math.abs(x.day-day),31-Math.abs(x.day-day))<=4;
  const all=nw.length&&hit===nw.length;
  let s=0;if(hit&&amt)s=5;else if(all&&near)s=4;else if(amt&&near)s=3;else if(all)s=2;else if(hit&&near)s=1;
  if(s>score){score=s;best=x}});
 return best;
}

const api={fromCSV,toLines,transactions,findBills,already,cleanName};
if(typeof module!=='undefined')module.exports=api;else root.Statement=api;
})(this);
