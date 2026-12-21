// The live record. Once a day, after the close: for every scoreboard market, write the close and every strategy's
// position at that close, chained by fingerprint so a quiet edit shows. Append only; never rewrites a day.
// Run: node tools/record_day.js            (writes data/record.json)
const fs=require("fs"),path=require("path"),vm=require("vm"),crypto=require("crypto");
const HERE=path.join(__dirname,"..");
const ctx={};vm.runInNewContext(fs.readFileSync(path.join(HERE,"assets/engine.js"),"utf8"),ctx);const E=ctx.E;
const MK=["BTC-USD","ETH-USD","BNB-USD","XRP-USD","SOL-USD","TRX-USD","DOGE-USD","ADA-USD","LINK-USD","AAPL","NVDA","MSFT","GOOGL","AMZN","META","TSLA","SPY","QQQ","VTI","DIA","IWM","VXUS","XLF","XLV","SMH","ARKK","BND","VNQ","USO","XLK","XLE","TLT","SCHD","VGK","EWJ","INDA","MCHI","EEM","GLD","SLV","TQQQ","SOXL","IBIT"];
// 2026-11-12: PETR4.SA, BOVA11.SA and BRL=X left the scoreboard (Brazil gets its own site). Their rows already in the record stay; no new days are added for them.
const OUT=path.join(HERE,"data/record.json");
const sha=s=>crypto.createHash("sha256").update(s).digest("hex");
const catKey=c=>c.k+":"+JSON.stringify(c.p);
const catFp=sha(E.CAT.map(catKey).join("\n")).slice(0,16);
async function series(sym){
  const u="https://query1.finance.yahoo.com/v8/finance/chart/"+encodeURIComponent(sym)+"?range=10y&interval=1d&events=div%2Csplit";
  let r=null;for(let a=0;a<5;a++){try{r=await fetch(u,{headers:{"user-agent":"Mozilla/5.0 (compatible; Prova/1.0)","accept":"application/json"}});if(r.ok)break}catch(e){r=null}await new Promise(z=>setTimeout(z,2500*(a+1)))}
  if(!r||!r.ok)throw new Error("price "+(r?r.status:"unreachable"));
  const res=(await r.json()).chart.result[0],ac=res.indicators.adjclose&&res.indicators.adjclose[0].adjclose,cl=ac||res.indicators.quote[0].close,vo=res.indicators.quote[0].volume||[],qq=res.indicators.quote[0],m={},mv={},mo={},mh={},ml={};
  res.timestamp.forEach((t,i)=>{const v=cl[i];if(v==null||!(v>0))return;const k=new Date(t*1000).toISOString().slice(0,10);m[k]=v;mv[k]=vo[i]||0;const rc=qq.close[i],fa=rc>0?v/rc:1;mo[k]=qq.open[i]>0?qq.open[i]*fa:v;mh[k]=qq.high[i]>0?qq.high[i]*fa:v;ml[k]=qq.low[i]>0?qq.low[i]*fa:v});
  const today=new Date().toISOString().slice(0,10);delete m[today]; // a bar dated today is still open; only closed days go in the record
  const d=Object.keys(m).sort(),p=d.map(x=>+m[x].toFixed(4));p.v=d.map(x=>mv[x]);try{const ff=path.join(HERE,"data/flow/"+sym+".json");if(fs.existsSync(ff))E.attachFlow(p,d,JSON.parse(fs.readFileSync(ff,"utf8")))}catch(e){}/* currency pairs keep closes only: the feed's highs, lows and opens do not line up with its closes there (checked 2026-11-16) */if(!/=X$/.test(sym)){p.o=d.map(x=>+mo[x].toFixed(4));p.h=d.map(x=>+mh[x].toFixed(4));p.l=d.map(x=>+ml[x].toFixed(4));}return{d:d,p:p}}
const BENCH={};async function withBench(s,sym){const bs=E.benchOf(sym);if(bs===sym)return s;try{if(!BENCH[bs])BENCH[bs]=await series(bs);s.p.bench=E.alignBench(s.d,BENCH[bs].d,BENCH[bs].p)}catch(e){console.log("no benchmark for",sym)}return s}
(async()=>{
  let rec={since:null,cat:catFp,pool:E.CAT.length,note:"One row per market per day. pos: one character per strategy in catalog order, 1 = holding, 0 = out, 5 = half in. h = sha256(previous h + '|' + date + sym + close + pos).",rows:[]};
  if(fs.existsSync(OUT)){rec=JSON.parse(fs.readFileSync(OUT,"utf8"));if(rec.cat!==catFp){console.log("catalog changed: "+rec.cat+" -> "+catFp+"; rows keep their own cat");}}
  rec.cat=catFp;rec.pool=E.CAT.length;
  const today=new Date().toISOString().slice(0,10);let added=0;
  /* a coin's Provalgo call is the vote of its Profit strategies (2026-12-18). The voters are renewed each night, so the vote cannot be rebuilt later from pos: the newest day's row keeps it. v: 1 = IN, 0 = OUT. vn: how many strategies voted. A row with v hashes as sha256(previous h + '|' + date + sym + close + pos + '|v' + v). */
  let LV={};try{const lr=await fetch((process.env.SITE_URL||"https://ledger-preview-gyj987.netlify.app")+"/data/leaders.json",{headers:{"user-agent":"Mozilla/5.0 (compatible; Prova/1.0)"}});if(lr.ok)LV=(await lr.json()).mk||{}}catch(e){console.log("no voters:",e.message)}
  rec.noteV="v (coins, the newest day of each run): the coin's Provalgo call, the vote of its Profit strategies with the Provalgo rules, 1 = IN, 0 = OUT; vn = how many voted. A row with v hashes as sha256(previous h + '|' + date + sym + close + pos + '|v' + v).";
  for(const sym of MK){
    let s;try{s=await withBench(await series(sym),sym)}catch(e){console.log("skip",sym,e.message);continue}
    const n=s.d.length,prev=rec.rows.filter(r=>r.sym===sym).slice(-1)[0];
    // every closed day after the last recorded one (Yahoo sometimes fills a day late, so a run can add two)
    const p2=s.p.concat([s.p[n-1]]),d2=s.d.concat([s.d[n-1]]);if(s.p.v)p2.v=s.p.v.concat([s.p.v[n-1]]);if(s.p.bench)p2.bench=s.p.bench.concat([s.p.bench[n-1]]);
    const PZ=E.CAT.map(c=>E.ruled({kind:c.k,p:c.p,name:sym,sym:sym},p2,d2));/* the recorded call carries the Provalgo rules from their start day (engine.js RS.start); earlier days are the strategy's own call */
    let VZ=null,VN=0;try{const x=LV[sym];if(x&&x.vs&&x.vs.length&&x.lv===E.LIST.v&&E.voted){VZ=E.voted({name:sym,sym:sym},x.vs,p2,d2);VN=x.vs.length}}catch(e){VZ=null}
    let ph=prev?prev.h:"",from=prev?s.d.indexOf(prev.d)+1:n-1;if(from<=0)from=n-1;
    for(let i=from;i<n;i++){
      let pos="";for(let k=0;k<PZ.length;k++){const v=PZ[k][i],o=PZ[k].own?PZ[k].own[i]:v;pos+=v>0?(o===0.5?"5":"1"):"0"/* a ruled call can be a part size; the record keeps IN or OUT */}
      const vt=(VZ&&i===n-1)?(VZ[i]>0?"1":"0"):"";const row={d:s.d[i],sym:sym,c:s.p[i],cat:catFp,pos:pos,h:sha(ph+"|"+s.d[i]+sym+s.p[i]+pos+(vt?"|v"+vt:""))};if(vt){row.v=vt;row.vn=VN}ph=row.h;
      rec.rows.push(row);added++;console.log("add",sym,s.d[i],s.p[i],"in:"+(pos.match(/1/g)||[]).length)}
    if(from>=n)console.log("have",sym,s.d[n-1]);
  }
  if(!rec.since&&rec.rows.length)rec.since=rec.rows.map(r=>r.d).sort()[0];
  rec.at=today;
  fs.writeFileSync(OUT,JSON.stringify(rec));console.log("wrote data/record.json rows",rec.rows.length,"added",added,"since",rec.since);
})();
