/* Provalgo engine. Rules are state machines on daily closes. The position held at close i earns close i to i+1, so nothing looks ahead. Costs hit every switch. */
(function(root){
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function refVal(p,i,ref,m){if(i<m)return null;var s=0,hi=-1e18,lo=1e18;for(var j=i-m;j<i;j++){var v=p[j];s+=v;if(v>hi)hi=v;if(v<lo)lo=v}return ref==="avg"?s/m:(ref==="high"?hi:lo)}
function smaArr(p,N){var n=p.length,o=new Array(n).fill(null),s=0;for(var i=0;i<n;i++){s+=p[i];if(i>=N)s-=p[i-N];if(i>=N-1)o[i]=s/N}return o}
function rsiArr(p,N){var n=p.length,o=new Array(n).fill(null),g=0,l=0;for(var i=1;i<=N&&i<n;i++){var d=p[i]-p[i-1];if(d>0)g+=d;else l-=d}g/=N;l/=N;if(n>N)o[N]=l===0?100:100-100/(1+g/l);for(var j=N+1;j<n;j++){var dd=p[j]-p[j-1],up=dd>0?dd:0,dn=dd<0?-dd:0;g=(g*(N-1)+up)/N;l=(l*(N-1)+dn)/N;o[j]=l===0?100:100-100/(1+g/l)}return o}
function volArr(p,N){var n=p.length,o=new Array(n).fill(null),r=[0];for(var i=1;i<n;i++)r.push(p[i]/p[i-1]-1);for(var k=N;k<n;k++){var s=0,q=0;for(var j=k-N+1;j<=k;j++){s+=r[j];q+=r[j]*r[j]}var m=s/N;o[k]=Math.sqrt(Math.max(0,q/N-m*m))}return o}
/* one condition: {s:avg|high|low|rsi|chg, c:above|below, n, v} */
function evalCond(c,p,i,ctx){
  if(c.s==="rsi"){if(!ctx.rsi)ctx.rsi=rsiArr(p,14);var r=ctx.rsi[i];if(r===null||r===undefined)return false;return c.c==="above"?r>c.v:r<c.v}
  if(c.s==="chg"){if(i<c.n)return false;var ch=(p[i]/p[i-c.n]-1)*100;return c.c==="above"?ch>c.v:ch<c.v}
  var rf=refVal(p,i,c.s,c.n);if(rf===null)return false;return c.c==="above"?p[i]>rf:p[i]<rf}
function posCond(p,b,s){var n=p.length,pos=new Array(n).fill(0),on=0,ctx={};for(var i=0;i<n-1;i++){if(on===0){if(evalCond(b,p,i,ctx))on=1}else{if(evalCond(s,p,i,ctx))on=0}pos[i]=on}return pos}
function posAddon(p,ma,add){var n=p.length,pos=new Array(n).fill(0),on=0,entry=0,sm=smaArr(p,ma);
  for(var i=0;i<n-1;i++){var m=sm[i];if(m==null){pos[i]=0;continue}
    if(on===0){if(p[i]>m){on=0.5;entry=p[i]}}else{if(p[i]<m*(1-add))on=0;else if(on===0.5&&p[i]<=entry*(1-add))on=1}pos[i]=on}return pos}
function posDip(p,drop,hold){var n=p.length,pos=new Array(n).fill(0),i=30;while(i<n-1){var mx=0;for(var j=i-30;j<i;j++)if(p[j]>mx)mx=p[j];if(p[i]<=mx*(1-drop)){for(var k=i;k<Math.min(i+hold,n-1);k++)pos[k]=1;i+=hold+1}else i++}return pos}
function posCross(p,a,b){var x=smaArr(p,a),y=smaArr(p,b),n=p.length,pos=new Array(n).fill(0);for(var i=0;i<n-1;i++)if(x[i]!==null&&y[i]!==null&&x[i]>y[i])pos[i]=1;return pos}
function posMeanRev(p,dv,N0){var n=p.length,pos=new Array(n).fill(0),on=0,a=smaArr(p,N0||30);for(var i=0;i<n-1;i++){if(a[i]!==null){if(on===0&&p[i]<a[i]*(1-dv/100))on=1;else if(on===1&&p[i]>a[i])on=0}pos[i]=on}return pos}
function posCalm(p,vol){var v=volArr(p,20),n=p.length,pos=new Array(n).fill(0);for(var i=0;i<n-1;i++)if(v[i]!==null&&v[i]*100<vol)pos[i]=1;return pos}
function posSeason(d){var n=d.length,pos=new Array(n).fill(0);for(var i=0;i<n-1;i++){var m=+d[i].slice(5,7);if(m>=11||m<=4)pos[i]=1}return pos}
function posTurn(d){var n=d.length,pos=new Array(n).fill(0);for(var i=0;i<n-1;i++){var dd=+d[i].slice(8,10);if(dd>=28||dd<=3)pos[i]=1}return pos}
/* list A, 2026-11-16: five kinds on closing prices only. pos[i]=1 means held from the close of day i to the next close, as everywhere else. */
function posDown(p,N,F){var L=p.length,pos=new Array(L).fill(0),a=F?smaArr(p,F):null,on=0;for(var i=N;i<L-1;i++){if(on){if(p[i]>p[i-1])on=0}else{var ok=true;for(var j=0;j<N;j++)if(!(p[i-j]<p[i-j-1])){ok=false;break}if(ok&&(!a||(a[i]!==null&&p[i]>a[i])))on=1}pos[i]=on}return pos}
/* day of the week: W lists the weekdays held (1 Monday to 7 Sunday). A session is held by being in at the close before it, so day i looks at the weekday of day i+1. */
function posDow(d,W){var L=d.length,pos=new Array(L).fill(0);for(var i=0;i<L-1;i++){var g=new Date(String(d[i+1]).slice(0,10)+"T00:00:00Z").getUTCDay()||7;if(W.indexOf(String(g))>=0)pos[i]=1}return pos}
function posCal(d,M){var L=d.length,pos=new Array(L).fill(0);for(var i=0;i<L-1;i++){var m=+d[i].slice(5,7),dd=+d[i].slice(8,10);if(M==="sep"?m!==9:(M==="yearend"?((m===12&&dd>=20)||(m===1&&dd<=5)):dd<=15))pos[i]=1}return pos}
/* swing points: a close higher (lower) than the N closes on each side, known N days later. In on a close above the last swing high, out on a close below the last swing low. */
function posSwing(p,N){var L=p.length,pos=new Array(L).fill(0),hi=null,lo=null,on=0;for(var i=2*N;i<L-1;i++){var c=i-N,ph=true,pl=true;for(var j=c-N;j<=c+N;j++){if(j===c)continue;if(p[j]>=p[c])ph=false;if(p[j]<=p[c])pl=false}if(ph)hi=p[c];if(pl)lo=p[c];if(on){if(lo!==null&&p[i]<lo)on=0}else if(hi!==null&&p[i]>hi)on=1;pos[i]=on}return pos}
/* a vote of five common signals: price over the 50-day, price over the 200-day, 50 over 200, RSI(14) over 50, MACD over its signal. Held while at least K agree. */
/* Trend vote, 2026-12-08: held while at least 2 of 3 agree: close above its close 21, 63 and 252 trading days ago (1, 3, 12 months). Tested out of sample on 64 markets before adding. */
function posEns(p){var L=p.length,pos=new Array(L).fill(0);for(var i=252;i<L-1;i++){var v=(p[i]>p[i-21]?1:0)+(p[i]>p[i-63]?1:0)+(p[i]>p[i-252]?1:0);if(v>=2)pos[i]=1}return pos}
function posVote(p,K){var L=p.length,pos=new Array(L).fill(0),a=smaArr(p,50),b=smaArr(p,200),r=rsiArr(p,14),m=posMacd(p,12,26,9);for(var i=200;i<L-1;i++){if(a[i]===null||b[i]===null||r[i]===null||r[i]===undefined)continue;var v=(p[i]>a[i]?1:0)+(p[i]>b[i]?1:0)+(a[i]>b[i]?1:0)+(r[i]>50?1:0)+(m[i]>0?1:0);if(v>=K)pos[i]=1}return pos}
/* list B, 2026-11-16: seven kinds that read the day's high, low and open. hlOf() falls back to closes when a feed has no highs and lows; the gap rule needs real opens and stays out without them. */
function posIbs(p,lo,hi,F){var L=p.length,pos=new Array(L).fill(0),H=hlOf(p),a=F?smaArr(p,F):null,on=0;for(var i=1;i<L-1;i++){var r=H.h[i]-H.l[i],b=r>0?(p[i]-H.l[i])/r:0.5;if(on){if(b>hi)on=0}else if(b<lo&&(!a||(a[i]!==null&&p[i]>a[i])))on=1;pos[i]=on}return pos}
function posInOut(p,Hd,out){var L=p.length,pos=new Array(L).fill(0),H=hlOf(p),t0=-1;for(var i=1;i<L-1;i++){if(t0>=0&&i-t0>=Hd)t0=-1;if(t0<0){var ins=H.h[i]<=H.h[i-1]&&H.l[i]>=H.l[i-1]&&(H.h[i]<H.h[i-1]||H.l[i]>H.l[i-1]),ots=H.h[i]>H.h[i-1]&&H.l[i]<H.l[i-1]&&p[i]>p[i-1];if(out?ots:ins)t0=i}pos[i]=t0>=0?1:0}return pos}
/* quiet-range day: the narrowest range of the last N days arms the rule for three days; in on a close above that day's high, out on a close below its low or after X days */
function posNr(p,N,X){var L=p.length,pos=new Array(L).fill(0),H=hlOf(p),on=0,arm=-1,hi=0,lo=0,t0=0;for(var i=N;i<L-1;i++){if(on){if(p[i]<lo||i-t0>=X)on=0}else{if(arm>=0&&i-arm<=3&&p[i]>hi){on=1;t0=i;arm=-1}else{if(arm>=0&&i-arm>3)arm=-1;var r=H.h[i]-H.l[i],nar=true;for(var j=1;j<N;j++)if(H.h[i-j]-H.l[i-j]<=r){nar=false;break}if(nar){arm=i;hi=H.h[i];lo=H.l[i]}}}pos[i]=on}return pos}
/* stop-and-reverse (parabolic), long side only: held while the trailing level sits under the price */
function posSar(p,A,M){var L=p.length,pos=new Array(L).fill(0),H=hlOf(p);if(L<4)return pos;var up=p[1]>p[0],ep=up?H.h[1]:H.l[1],sar=up?H.l[0]:H.h[0],af=A;for(var i=2;i<L-1;i++){sar=sar+af*(ep-sar);if(up){sar=Math.min(sar,H.l[i-1],H.l[i-2]);if(H.l[i]<sar){up=false;sar=ep;ep=H.l[i];af=A}else if(H.h[i]>ep){ep=H.h[i];af=Math.min(M,af+A)}}else{sar=Math.max(sar,H.h[i-1],H.h[i-2]);if(H.h[i]>sar){up=true;sar=ep;ep=H.h[i];af=A}else if(H.l[i]<ep){ep=H.l[i];af=Math.min(M,af+A)}}pos[i]=up?1:0}return pos}
function posAdxT(p,N,mn,ma){var L=p.length,pos=new Array(L).fill(0),x=adxArr(p,N),a=smaArr(p,ma);for(var i=0;i<L-1;i++)if(x[i]!=null&&a[i]!==null&&x[i]>=mn&&p[i]>a[i])pos[i]=1;return pos}
function posGap(p,pc,Hd,up){var L=p.length,pos=new Array(L).fill(0),o=p.o&&p.o.length===L?p.o:null,t0=-1;if(!o)return pos;for(var i=1;i<L-1;i++){if(t0>=0&&i-t0>=Hd)t0=-1;if(t0<0){var g=o[i]/p[i-1]-1;if(up?g>=pc/100:g<=-pc/100)t0=i}pos[i]=t0>=0?1:0}return pos}
var DOWN={"234567":"Skip Mondays","1":"Mondays only","45":"Thursdays and Fridays only","23":"Tuesdays and Wednesdays only"},CALN={sep:"Skip September",yearend:"Year-end stretch, Dec 20 to Jan 5",half1:"First half of the month"};
function sim(p,pos,cost,from){var n=p.length,eq=[1],e=1,prev=0,entry=-1,e0=1,trades=[];
  for(var i=from;i<n-1;i++){
    if(pos[i]!==prev){if(prev===0)e0=e;e*=(1-cost);if(pos[i]>0&&prev===0)entry=i;else if(pos[i]===0)trades.push({a:entry,b:i,r:e/e0-1});prev=pos[i]}
    if(pos[i]>0)e*=1+pos[i]*(p[i+1]/p[i]-1);
    eq.push(e)}
  return {eq:eq,trades:trades,open:prev>0?entry:-1}}
/* sim for display (MO 2026-12-19): a sell on the last close is a closed trade, not an open one. The position at the last close is read the way
   the call is (shared.js callOf): on the prices with the last one repeated, because on the plain series many rules leave the last slot at 0
   (in 40,277 of 130,944 strategy charts on 2026-12-19). Scores keep using sim(). */
/* prices with the last one repeated, highs and lows kept: the way every call is read (MO 2026-12-19 sitewide check: pages that dropped the highs and lows called range rules wrong) */
function extP(p){var z=p.length-1,pe=p.concat([p[z]]);for(var key in p)if(isNaN(+key)&&Array.isArray(p[key])&&p[key].length===p.length)pe[key]=p[key].concat([p[key][z]]);return pe}
function simC(p,pos,cost,from,m,d){var s=sim(p,pos,cost,from),z=p.length-1,k=s.open;if(!m||!d)return s;
  var pe=p.concat([p[z]]);for(var key in p)if(isNaN(+key)&&Array.isArray(p[key])&&p[key].length===p.length)pe[key]=p[key].concat([p[key][z]]);
  var q=positions(m,pe,d.concat([d[z]]));if(k>=0&&!(q[z]>0)){s.trades.push({a:k,b:z,r:p[z]/p[k]*(1-cost)*(1-cost)-1});s.open=-1}else if(k<0&&q[z]>0&&z>=from)s.open=z;/* a buy on the last close shows as a trade opened that day */return s}
function randPos(n,from,pOn,pOff,rnd){var pos=new Array(n).fill(0),on=0;for(var i=from;i<n-1;i++){if(on===0){if(rnd()<pOn)on=1}else{if(rnd()<pOff)on=0}pos[i]=on}return pos}
function luckBand(p,pos,cost,from,runs){
  var n=p.length,entries=0,inD=0,outD=0,prev=0;
  for(var i=from;i<n-1;i++){if(pos[i]>0){inD++;if(prev===0)entries++}else outD++;prev=pos[i]}
  var pOn=entries/Math.max(1,outD),pOff=entries/Math.max(1,inD);
  var rnd=mulberry(12345),all=[];
  for(var k=0;k<runs;k++)all.push(sim(p,randPos(n,from,pOn,pOff,rnd),cost,from).eq);
  var len=all[0].length,lo=[],hi=[];
  for(var d=0;d<len;d++){var col=[];for(var k2=0;k2<runs;k2++)col.push(all[k2][d]);col.sort(function(a,b){return a-b});
    lo.push(col[Math.floor(runs*LUCK.lo)]);hi.push(col[Math.floor(runs*LUCK.hi)])}
  return {lo:lo,hi:hi}}
var MINT=30; /* no longer a verdict cutoff; kept as the fast-path hint in result.js */
/* random-timing range: the middle 90 of 100 random runs with the same expected trade count and time in market (MO's pick, 2026-11-06). */
var LUCK={lo:0.05,hi:0.95};
/* Verdict, random-timing range first: inside it = Neutral ("luck"). Outside it: above holding and cash = Profit, below holding = Loss, otherwise Neutral. "early" is kept only as an alias for old saved results. */
function score(M,H,lo,hi,nTrades,cash){
  if(M>=lo&&M<=hi)return "luck";
  var floor=Math.max(H,cash==null?-1e9:cash);
  if(M>floor)return "work";
  if(M<H)return "no";
  return "luck"}
/* cash line: rows of {d,r}. daily=true means r is a daily percent (CDI). Otherwise r is an annual percent (US 3-month rate). Returns cumulative cash return per day from index "from". */
function cashCum(cs,dates,from,daily){
  var out=[0],acc=1,j=0;
  while(j<cs.d.length&&cs.d[j]<=dates[from])j++;
  var rate=j>0?cs.r[j-1]:cs.r[0];
  for(var i=from+1;i<dates.length;i++){
    var gap=(Date.parse(dates[i])-Date.parse(dates[i-1]))/864e5;
    if(daily){while(j<cs.d.length&&cs.d[j]<=dates[i]){acc*=1+cs.r[j]/100;j++}}
    else{while(j<cs.d.length&&cs.d[j]<=dates[i]){rate=cs.r[j];j++}acc*=1+rate/100*gap/360}
    out.push(acc-1)}
  return out}
function monthsBack(dates,m){var last=dates[dates.length-1],d=new Date(last+"T00:00:00Z");d.setUTCMonth(d.getUTCMonth()-m);var t=d.toISOString().slice(0,10);for(var i=0;i<dates.length;i++)if(dates[i]>=t)return i;return 0}
/* the shelf: 11 known rules. par = the choices a person can make. */
var N1=function(v){return v+" days"},PC=function(v){return v+"%"};
var SHELF=[
 {k:"trend",n:"Follow the trend",d:"Hold while the price is above its recent average.",def:{ma:50},par:[{key:"ma",lab:"Average",vals:[20,50,100,200],f:N1}],
  why:"Rising prices tend to keep rising for a while. Price above the average means rising, so the rule holds. Price below means falling, so it sits in cash. A short average trades often. A long one trades rarely."},
 {k:"golden",n:"Golden cross",d:"Hold when the 50-day average is above the 200-day average.",def:{},par:[],
  why:"When the average of the last 50 days climbs above the average of the last 200, many traders read it as a new uptrend. The rule holds while that is true. It trades rarely and reacts slowly."},
 {k:"fast",n:"Fast cross",d:"Hold when the 20-day average is above the 50-day average.",def:{},par:[],
  why:"The quicker cousin of the golden cross. It reacts sooner and trades more, which means more costs and more false alarms."},
 {k:"breakout",n:"Breakout",d:"Buy a new high. Sell a new low.",def:{bk:55,bx:20},par:[{key:"bk",lab:"Buy high",vals:[20,55,100],f:N1},{key:"bx",lab:"Sell low",vals:[10,20,50],f:N1}],
  why:"A price that pushes past its recent high may keep going. The rule buys that break and sells when the price drops below a recent low. Known from the Turtle traders of the 1980s."},
 {k:"momentum",n:"Momentum",d:"Hold while the price is up over the last few months.",def:{mn:90},par:[{key:"mn",lab:"Look back",vals:[30,90,180],f:N1}],
  why:"Things that went up lately often keep going up for a while. The rule holds while the price is higher than it was N days ago, and sits in cash when it is lower."},
 {k:"dip",n:"Buy the dip",d:"Buy after a sharp drop. Sell a few days later.",def:{drop:10,hold:10},par:[{key:"drop",lab:"Drop",vals:[5,10,15],f:PC},{key:"hold",lab:"Hold",vals:[5,10,20],f:N1}],
  why:"After a sharp drop, prices often bounce. The rule buys the drop, then sells after a fixed number of days, win or lose. A bigger drop means fewer, rarer trades."},
 {k:"rsi",n:"Oversold bounce",d:"Buy when a strength gauge (RSI) reads low. Sell when it recovers.",def:{lo:30},par:[{key:"lo",lab:"Buy under",vals:[25,30,35],f:function(v){return "RSI "+v}}],
  why:"RSI is a gauge from 0 to 100 of how hard a price has fallen or risen lately. A low reading looks worn out, so the rule buys. At 50 it sells. It trades often in choppy markets."},
 {k:"meanrev",n:"Snap back",d:"Buy when the price sits far under its 30-day average. Sell at the average.",def:{dv:10},par:[{key:"dv",lab:"Below avg",vals:[5,10,15],f:PC}],
  why:"A price that stretches far under its recent average often drifts back. The rule buys the stretch and sells when the price is back at the average. In a long slide it keeps buying too early."},
 {k:"calm",n:"Only when calm",d:"Hold only while daily moves are small. Sit out the wild stretches.",def:{vol:2},par:[{key:"vol",lab:"Daily swing under",vals:[1,2,3],f:PC}],
  why:"Wild stretches often come with big losses. The rule measures how much the price moved per day over the last 20 days and holds only when that stays under your limit."},
 {k:"season",n:"Sell in May",d:"Hold November through April. Sit in cash the rest of the year.",def:{},par:[],
  why:"A famous calendar saying: stocks do better from November to April. The rule holds only in those months. It trades about twice a year, so proof is slow."},
 {k:"turnmonth",n:"Turn of the month",d:"Hold from the 28th through the 3rd. Cash the rest.",def:{},par:[],
  why:"Paychecks and fund deposits land around month end. Some studies found prices rise a bit then. The rule holds only those days, so it trades about once a month and costs add up."},
 {k:"custom",n:"Build your own",d:"Pick a buy signal and a sell signal. Five signals to choose from.",own:true,def:{b:{s:"avg",c:"above",n:50,v:30},s:{s:"avg",c:"below",n:50,v:70}},par:[],
  why:"Pick when to buy and when to sell. Anything you build gets the same lock and the same score as the shelf."}];
var SIG={avg:"average",high:"highest close",low:"lowest close",rsi:"strength gauge (RSI)",chg:"change"};
function condText(c){
  if(c.s==="rsi")return "the 14-day strength gauge (RSI) is "+c.c+" "+c.v;
  if(c.s==="chg")return "its change over the last "+c.n+" days is "+c.c+" "+c.v+"%";
  return "it closes "+c.c+" its "+(c.s==="avg"?c.n+"-day average":(c.s==="high"?"highest close":"lowest close")+" of the last "+c.n+" days")}
function shelfOf(k){for(var i=0;i<SHELF.length;i++)if(SHELF[i].k===k)return SHELF[i];return SHELF[0]}
function ruleText(m){var c=m.p,nm=m.name||m.sym,k=m.kind,tail=" Cost "+(m.cost*100).toFixed(2)+"% each way.";
  if(k==="sqz")return "Wait until "+nm+"'s "+c.n+"-day bands ("+c.kb+" standard deviations) are the narrowest they have been in six months. Buy when it then closes above the middle of that range. Sell when it closes back below the middle."+tail;
  if(k==="wt")return "Buy "+nm+" when its WaveTrend fast wave ("+c.a+"/"+c.b+") crosses above the slow wave"+(c.os!=null?" from below "+c.os:"")+". Sell when the fast wave falls back below."+tail;
  if(k==="wtrend")return "At each week's last close: buy "+nm+" when it is above its "+c.w+"-week average, sell when it is below. Nothing changes between week ends."+tail;
  if(k==="wcross")return "At each week's last close: buy "+nm+" when its "+c.a+"-week average is above its "+c.b+"-week average, sell when it is below."+tail;
  if(k==="mtrend")return "At each month's last close: buy "+nm+" when it is above its "+c.m+"-month average, sell when it is below. Nothing changes between month ends."+tail;
  if(k==="mmom")return "At each month's last close: buy "+nm+" when it is higher than "+c.m+" months ago, sell when it is lower."+tail;
  if(k==="rsb")return "Buy "+nm+" when its "+c.n+"-day gain beats the benchmark's (stocks: the S&P 500 fund; coins: Bitcoin). Sell when it falls behind."+tail;
  if(k==="dualm")return "Buy "+nm+" when its "+c.n+"-day gain beats the benchmark's (stocks: the S&P 500 fund; coins: Bitcoin) and is above zero. Sell when either stops being true."+tail;
  if(k==="downdays")return "Buy "+nm+" after "+c.n+" lower closes in a row"+(c.f?", but only while it is above its "+c.f+"-day average":"")+". Sell at the first higher close."+tail;
  if(k==="dow")return (c.w==="234567"?"Hold "+nm+" every day except Mondays: step out before each Monday and back in at Monday's close.":"Hold "+nm+" only through "+({"1":"Monday","45":"Thursday and Friday","23":"Tuesday and Wednesday"}[c.w]||"the chosen")+" sessions. Sit in cash the other days.")+tail;
  if(k==="cal")return (c.m==="sep"?"Hold "+nm+" all year except September.":(c.m==="yearend"?"Hold "+nm+" from December 20 through January 5. Sit in cash the rest of the year.":"Hold "+nm+" from the 1st through the 15th of each month. Sit in cash the rest of the month."))+tail;
  if(k==="swing")return "Buy "+nm+" when it closes above its last swing high, a close higher than the "+c.n+" closes before and after it. Sell when it closes below its last swing low."+tail;
  if(k==="ens")return "Hold "+nm+" while at least 2 of 3 trend checks agree: it closes higher than it did 1 month ago, 3 months ago and 12 months ago (21, 63 and 252 trading days). Sit in cash otherwise."+tail;
  if(k==="vote")return "Hold "+nm+" while at least "+c.k+" of 5 common signals agree: price above its 50-day average, price above its 200-day average, the 50-day above the 200-day, RSI above 50, and MACD above its signal line. Sit in cash otherwise."+tail;
  if(k==="ibs")return "Buy "+nm+" when it closes in the bottom "+Math.round(c.lo*100)+"% of the day's range (low to high)"+(c.f?", but only while it is above its "+c.f+"-day average":"")+". Sell when it closes above "+Math.round(c.hi*100)+"% of the day's range."+tail;
  if(k==="inside")return "Buy "+nm+" at the close of an inside day, a day whose whole range fits inside the day before. Sell "+c.h+" days later."+tail;
  if(k==="outside")return "Buy "+nm+" at the close of an outside day that closes higher: its range swallows the day before. Sell "+c.h+" days later."+tail;
  if(k==="nr7")return "Wait for "+nm+" to have its narrowest day (low to high) in "+c.n+" days. Buy if it closes above that day's high within three days. Sell when it closes below that day's low, or after "+c.x+" days."+tail;
  if(k==="psar")return "Hold "+nm+" while its stop-and-reverse level (a trailing level that speeds up as the move runs, step "+c.a+", top speed "+c.m+") is under the price. Sit in cash when the price falls through it."+tail;
  if(k==="adxt")return "Hold "+nm+" while its trend-strength gauge (ADX, "+c.n+"-day) is at "+c.mn+" or more and the price is above its "+c.ma+"-day average. Sit in cash otherwise."+tail;
  if(k==="gap")return "Buy "+nm+" at the close of a day that opened "+c.pc+"% or more "+(c.up?"above":"below")+" the previous close. Sell "+c.h+" days later. Needs opening prices; markets that trade around the clock rarely gap."+tail;
  if(k==="grid")return "Split the money into "+c.k+" equal parts. Each day, see where "+nm+" closed between its lowest and highest close of the last "+c.n+" days, and hold more parts the nearer it is to the low: all "+c.k+" at the low, none at the high. This is the grid rule that trading robots sell."+tail;
  if(k==="flow")return "Buy "+nm+" when, over the last "+c.n+" days, the price rose, buyers outweighed sellers (buy volume minus sell volume above zero), open interest rose, and today's volume is above its 20-day average. Sell when the price or the buying turns down over "+c.n+" days. Open interest and buy and sell volume come from Binance's public futures archive (from late 2020); markets without them sit this one out."+tail;
  if(k==="rf")return "Buy "+nm+" when it closes above its range filter and the filter is rising. The filter is a line that moves only when the close travels more than "+c.m+" times its average daily move of the last "+c.n+" days, so small swings do not move it. Sell when it closes below the filter and the filter is falling."+tail;   if(k==="sweep")return "Buy "+nm+" when it dips below its lowest low of the last "+c.n+" days and closes back above it, the mark a stop hunt leaves. Sell when it closes below that day's low, or after "+c.h+" days."+tail;
if(k==="dontrail")return "Buy "+nm+" when it closes above its highest close of the last "+c.n+" days. Then follow it with a trailing stop "+c.k+" average daily ranges below the highest close since you bought; sell when it closes under that stop."+tail;
  if(k==="obv")return "Buy "+nm+" when its on-balance volume (volume added on up days, taken away on down days) is above its "+c.n+"-day average. Sell when it falls below. Needs volume in the price feed."+tail;
  if(k==="vbo")return "Buy "+nm+" when it closes above its highest close of the last "+c.n+" days on at least "+c.x+" times its usual volume. Sell when it closes below its "+c.n+"-day low. Needs volume in the price feed."+tail;
  if(k==="cross")return "Buy "+nm+" when its "+c.a+"-day average moves above its "+c.b+"-day average. Sell when it falls back below."+tail;
  if(k==="ema")return "Buy "+nm+" when its "+c.a+"-day weighted average (it counts recent days more) moves above its "+c.b+"-day weighted average. Sell when it falls back below."+tail;
  if(k==="macd")return "Buy "+nm+" when its MACD line (the "+c.f+"-day weighted average minus the "+c.s+"-day one) rises above its own "+c.g+"-day average. Sell when it falls back below."+tail;
  if(k==="bbr")return "Buy "+nm+" when it closes more than "+c.k+" standard deviations (a measure of normal swing) below its "+c.n+"-day average. Sell when it closes back above the average."+tail;
  if(k==="bbk")return "Buy "+nm+" when it closes more than "+c.k+" standard deviations (a measure of normal swing) above its "+c.n+"-day average. Sell when it closes back below the average."+tail;
  if(k==="near")return "Hold "+nm+" while it closes within "+c.pc+"% of its highest close of the last "+c.n+" days. Sit in cash otherwise."+tail;
  if(k==="tmom")return "Hold "+nm+" while it closes above its "+c.a+"-day average and higher than it was "+c.b+" days ago. Sit in cash otherwise."+tail;
  if(k==="trend")return "Buy "+nm+" when it closes above its "+c.ma+"-day average. Sell when it closes below."+tail;
  if(k==="addon")return "Buy a first hand of "+nm+" (half the money) when it closes above its "+c.ma+"-day average. If it then closes "+c.add+"% or more below that buy price, buy a second equal hand (the rest of the money). The stop is distant: sell everything only when it closes "+c.add+"% below the average."+tail;
  if(k==="golden")return "Buy "+nm+" when its 50-day average moves above its 200-day average. Sell when it falls back below."+tail;
  if(k==="fast")return "Buy "+nm+" when its 20-day average moves above its 50-day average. Sell when it falls back below."+tail;
  if(k==="breakout")return "Buy "+nm+" when it closes above its highest close of the last "+c.bk+" days. Sell when it closes below its lowest close of the last "+c.bx+" days."+tail;
  if(k==="momentum")return "Buy "+nm+" when it closes higher than it did "+c.mn+" days ago. Sell when it closes lower."+tail;
  if(k==="dip")return "Buy "+nm+" when it closes "+c.drop+"% or more below its 30-day high. Sell "+c.hold+" days later."+tail;
  if(k==="rsi")return "Buy "+nm+" when its 14-day strength gauge (RSI) drops below "+c.lo+". Sell when the gauge rises above "+(c.rx||50)+"."+tail;
  if(k==="meanrev")return "Buy "+nm+" when it closes "+c.dv+"% or more below its "+(c.n||30)+"-day average. Sell when it closes back above the average."+tail;
  if(k==="calm")return "Hold "+nm+" while its daily moves over the last 20 days average under "+c.vol+"%. Sit in cash otherwise."+tail;
  if(k==="season")return "Hold "+nm+" from November through April. Sit in cash from May through October."+tail;
  if(k==="turnmonth")return "Hold "+nm+" from the 28th of each month through the 3rd. Sit in cash the rest of the month."+tail;
  if(k==="hma")return "Hold "+nm+" while its "+c.n+"-day Hull average (a fast, smooth average) is rising. Sit in cash when it turns down."+tail;
  if(k==="sup")return "Hold "+nm+" while the trend is up. The trend turns down when the price closes below a floor set "+c.m+" times the "+c.n+"-day average daily move under the price, and back up when it closes above a ceiling set the same way. Uses daily closes only."+tail;
  if(k==="ichi")return "Hold "+nm+" while its price closes above the cloud (the band set by the "+c.t+", "+c.k+" and "+c.s+"-day middle prices, drawn "+c.k+" days ahead). Sit in cash otherwise. Uses daily closes only."+tail;
  if(k==="ichx")return "Hold "+nm+" while the "+c.t+"-day middle price is above the "+c.k+"-day middle price and the price is above the "+c.k+"-day one. Sit in cash otherwise. Uses daily closes only."+tail;
  if(k==="sto")return "Buy "+nm+" when its price sits in the bottom "+c.lo+"% of the last "+c.n+" days' range. Sell when it climbs into the top "+(100-c.hi)+"%."+tail;
  if(k==="cct")return "Buy "+nm+" when its "+c.n+"-day channel index (how far the price is from its average, in typical swings) rises above "+c.a+". Sell when it falls below "+c.b+"."+tail;
  if(k==="ccr")return "Buy "+nm+" when its "+c.n+"-day channel index (how far the price is from its average, in typical swings) falls below "+c.a+". Sell when it recovers above "+c.b+"."+tail;
  if(k==="kel")return "Buy "+nm+" when it closes more than "+c.m+" times the "+c.n+"-day average daily move above its "+c.n+"-day weighted average. Sell when it closes back below that average."+tail;
  if(k==="aro")return "Buy "+nm+" when its highest close in the last "+c.n+" days is recent (at least 70% fresh) and fresher than its lowest. Sell when the lowest close becomes fresher."+tail;
  if(k==="trx")return "Hold "+nm+" while its "+c.n+"-day triple-smoothed average is rising. Sit in cash when it turns down."+tail;
  if(k==="rs2")return "Buy "+nm+" when its 2-day RSI drops under "+c.lo+" while the price is above its "+c.t+"-day average. Sell when the 2-day RSI rises above 70."+tail;
  if(k==="dem")return "Hold "+nm+" while its price is above its "+c.n+"-day double weighted average (a fast average). Sit in cash below it."+tail;
  if(k==="tem")return "Hold "+nm+" while its price is above its "+c.n+"-day triple weighted average (a faster average). Sit in cash below it."+tail;
  if(k==="kam")return "Hold "+nm+" while its price is above its "+c.n+"-day adaptive average (it speeds up in strong trends and slows in choppy ones). Sit in cash below it."+tail;
  if(k==="slp")return "Hold "+nm+" while the straight line fitted to its last "+c.n+" closes slopes up. Sit in cash when it slopes down."+tail;
  if(k==="trl")return "Buy "+nm+" when it closes at a new "+c.n+"-day high. Sell when it closes more than "+c.m+" times the "+c.n+"-day average daily move below its highest close since the buy."+tail;
  if(k==="rib")return "Hold "+nm+" while its "+c.a+"-day average is above its "+c.b+"-day average, which is above its "+c.c+"-day average. Sit in cash otherwise."+tail;
  if(k==="rst")return "Buy "+nm+" when its "+c.n+"-day RSI rises above "+c.hi+". Sell when it falls below "+c.lo+"."+tail;
  if(k==="mtfh")return "Full strategy on 1-hour closes: buy "+nm+" when the daily, 4-hour and 1-hour trends agree (20 over 50 over 200), RSI over 50, ADX over 20, volume 1.2x normal and the candle shows buying, on a close above the 20 or a swept low; 2.5 ATR stop, 3 ATR trail, out on a 1-hour or 4-hour close under the 50. 0.5% risk per trade."+tail;
  if(k==="mtf")return "Buy "+nm+" when its "+c.a+"-day weighted average is above its "+c.b+"-day, the "+c.b+"-day is above its "+c.c+"-day, the price closes above the "+c.a+"-day, and the 14-day RSI is above "+c.r+". Sell when it closes below the "+c.b+"-day average or the "+c.b+"-day falls under the "+c.c+"-day. Daily closes only: the 1-hour and 4-hour layers and the risk sizing of the original script are not in this test; its ADX, volume and ATR parts can be turned on as switches."+tail;
  return "Buy "+nm+" when "+condText(c.b)+". Sell when "+condText(c.s)+"."+tail}
/* ---- List v3 additions (2026-11-06): squeeze, WaveTrend, weekly and monthly closes, relative strength, breakout with a trailing exit, volume. Closes only unless the series carries volume (p.v) or a benchmark (p.bench). ---- */
function wkKey(ds){var t=Date.UTC(+ds.slice(0,4),+ds.slice(5,7)-1,+ds.slice(8,10)),day=(new Date(t).getUTCDay()+6)%7;return t-day*86400000}
function moKey(ds){return ds.slice(0,7)}
/* decide at the last close of each week or month, hold that decision through the next period */
function posPeriod(p,d,keyf,decide){var n=p.length,pos=new Array(n).fill(0),on=0,W=[];
  for(var i=0;i<n;i++){var last=(i===n-1)||keyf(d[i+1])!==keyf(d[i]);if(last){W.push(p[i]);on=decide(W)?1:0}if(i<n-1)pos[i]=on}return pos}
function smaLast(W,N){if(W.length<N)return null;var s=0;for(var j=W.length-N;j<W.length;j++)s+=W[j];return s/N}
function posWTrend(p,d,N){return posPeriod(p,d,wkKey,function(W){var m=smaLast(W,N);return m!==null&&W[W.length-1]>m})}
function posWCross(p,d,a,b){return posPeriod(p,d,wkKey,function(W){var x=smaLast(W,a),y=smaLast(W,b);return x!==null&&y!==null&&x>y})}
function posMTrend(p,d,N){return posPeriod(p,d,moKey,function(W){var m=smaLast(W,N);return m!==null&&W[W.length-1]>m})}
function posMMom(p,d,N){return posPeriod(p,d,moKey,function(W){return W.length>N&&W[W.length-1]>W[W.length-1-N]})}
/* squeeze (closes only): the bands are the narrowest they have been in six months, so the market is coiled; hold once price pushes up out of the coil, leave when the push fades */
function posSqueeze(p,n,kb){var L=p.length,pos=new Array(L).fill(0),sm=smaArr(p,n),bw=new Array(L).fill(null),on=0,sq=false,LB=120;
  for(var i=n-1;i<L;i++){var s=0,q=0;for(var j=i-n+1;j<=i;j++){s+=p[j];q+=p[j]*p[j]}var m=s/n;bw[i]=2*kb*Math.sqrt(Math.max(0,q/n-m*m))/m}
  for(var t=n-1+LB;t<L-1;t++){var mn=1e18;for(var u=t-LB;u<t;u++)if(bw[u]!==null&&bw[u]<mn)mn=bw[u];var inside=bw[t]<=mn*1.1;
    var hi=-1e18,lo=1e18;for(var j2=t-n+1;j2<=t;j2++){if(p[j2]>hi)hi=p[j2];if(p[j2]<lo)lo=p[j2]}var mom=p[t]-((hi+lo)/2+sm[t])/2;
    if(on===0){if(sq&&!inside&&mom>0)on=1}else{if(mom<0)on=0}sq=inside;pos[t]=on}return pos}
/* WaveTrend (LazyBear): hold while the fast wave is above the slow wave */
function posWaveTrend(p,n1,n2,os){var L=p.length,esa=emaArr(p,n1),dd=[],ci=[];for(var i=0;i<L;i++)dd.push(esa[i]==null?0:Math.abs(p[i]-esa[i]));var de=emaArr(dd,n1);
  for(var k=0;k<L;k++)ci.push(esa[k]==null||!de[k]?0:(p[k]-esa[k])/(0.015*de[k]));var w1=emaArr(ci,n2),w2=smaArr(w1.map(function(v){return v==null?0:v}),4),pos=new Array(L).fill(0),on=0;
  for(var q=n1+n2;q<L-1;q++){if(on===0){if(w1[q]>w2[q]&&w1[q-1]<=w2[q-1]&&(os==null||w1[q-1]<os))on=1}else{if(w1[q]<w2[q])on=0}pos[q]=on}return pos}
/* relative strength against the benchmark carried on the series (p.bench): hold when this market's N-day gain beats the benchmark's; dual momentum also wants the gain above zero */
function posRelStr(p,N,dual){var b=p.bench,L=p.length,pos=new Array(L).fill(0),on=0;if(!b)return pos;
  for(var i=N;i<L-1;i++){if(b[i]==null||b[i-N]==null)continue;var r=p[i]/p[i-N]-1,rb=b[i]/b[i-N]-1;var ok=r>rb&&(!dual||r>0);if(on===0){if(ok)on=1}else{if(!ok)on=0}pos[i]=on}return pos}
/* breakout with a trailing exit: in on a new N-day high, out when the close falls k ranges below the highest close since entry */
function posDonTrail(p,N,k){var L=p.length,pos=new Array(L).fill(0),on=0,peak=0;
  for(var i=N;i<L-1;i++){var hi=-1e18,r=0;for(var j=i-N;j<i;j++){if(p[j]>hi)hi=p[j];r+=Math.abs(p[j+1]-p[j])}var atr=r/N;
    if(on===0){if(p[i]>hi){on=1;peak=p[i]}}else{if(p[i]>peak)peak=p[i];if(p[i]<peak-k*atr)on=0}pos[i]=on}return pos}
/* liquidity sweep (Roger, note 16): price dips under the prior N-day low and closes back above it; out on a close under that day's low or after H days. Without daily lows it reads closes: a close under the prior low, then a close back above it. */
function posSweep(p,N,H){var L=p.length,pos=new Array(L).fill(0),lo=p.l&&p.l.length===L?p.l:null,on=0,stp=0,t0=0;
  for(var i=N+1;i<L-1;i++){if(on){if(p[i]<stp||i-t0>=H)on=0}
    else{var mn=1e18,j;if(lo){for(j=i-N;j<i;j++)if(lo[j]<mn)mn=lo[j];if(lo[i]<mn&&p[i]>mn){on=1;stp=lo[i];t0=i}}
      else{for(j=i-1-N;j<i-1;j++)if(p[j]<mn)mn=p[j];if(p[i-1]<mn&&p[i]>mn){on=1;stp=p[i-1];t0=i}}}
    pos[i]=on}return pos}
/* price, buying and open interest together (Roger note 31, 2026-11-27): needs p.oi (open interest) and p.cv (buy minus sell volume) from the exchange archive; without them it sits out */
/* grid: the money is split into K equal parts; the nearer the close sits to the low of its N-day range, the more parts are held (all at the low, none at the high). The test charges the full cost on every step, which is a little more than a real grid pays. */
function posGrid(p,N,K){var L=p.length,pos=new Array(L).fill(0);for(var i=N;i<L-1;i++){var lo=1e18,hi=-1e18;for(var j=i-N+1;j<=i;j++){if(p[j]<lo)lo=p[j];if(p[j]>hi)hi=p[j]}var r=hi-lo,b=r>0?(p[i]-lo)/r:0.5;pos[i]=Math.round((1-b)*K)/K}return pos}
function posFlow(p,N){var L=p.length,pos=new Array(L).fill(0),oi=p.oi,cv=p.cv,v=p.v;if(!oi||!cv||oi.length!==L||cv.length!==L)return pos;var vm=v&&v.length===L?smaArr(v,20):null,on=0;
  for(var i=N;i<L-1;i++){var s=0,ok=oi[i]!=null&&oi[i-N]!=null;for(var j=i-N+1;j<=i&&ok;j++){if(cv[j]==null)ok=false;else s+=cv[j]}
    if(!ok){pos[i]=on;continue}var up=p[i]>p[i-N],buy=s>0,mon=oi[i]>oi[i-N],vol=!vm||!(vm[i]>0)||v[i]>vm[i];
    if(!on&&up&&buy&&mon&&vol)on=1;else if(on&&(!up||!buy))on=0;pos[i]=on}return pos}
/* lay a flow file {d,oi,cv} onto a price series by date; days it does not cover stay empty */
function attachFlow(p,d,f){if(!f||!f.d||!p)return p;var m={},i;for(i=0;i<f.d.length;i++)m[f.d[i]]=i;p.oi=d.map(function(x){var j=m[x];return j==null?null:f.oi[j]});p.cv=d.map(function(x){var j=m[x];return j==null?null:f.cv[j]});return p}
/* volume rules need p.v; without it they sit out */
function obvArr(p,v){var o=[0];for(var i=1;i<p.length;i++)o.push(o[i-1]+(p[i]>p[i-1]?v[i]:(p[i]<p[i-1]?-v[i]:0)));return o}
function posObv(p,N){var v=p.v,L=p.length,pos=new Array(L).fill(0);if(!v||v.length!==L)return pos;var o=obvArr(p,v),m=smaArr(o,N),on=0;for(var i=N;i<L-1;i++){if(on===0){if(o[i]>m[i])on=1}else{if(o[i]<m[i])on=0}pos[i]=on}return pos}
function posVolBreak(p,N,x){var v=p.v,L=p.length,pos=new Array(L).fill(0);if(!v||v.length!==L)return pos;var vm=smaArr(v,N),on=0;
  for(var i=N;i<L-1;i++){var hi=-1e18,lo=1e18;for(var j=i-N;j<i;j++){if(p[j]>hi)hi=p[j];if(p[j]<lo)lo=p[j]}if(on===0){if(p[i]>hi&&v[i]>x*vm[i])on=1}else{if(p[i]<lo)on=0}pos[i]=on}return pos}
/* ---- end of List v3 additions ---- */
/* ---- switches: three gates laid over any rule. All off, or no m.sw, returns the rule's own positions untouched. ---- */
var SW_DEF={adx:{n:14,min:20},vol:{n:20,x:1.5},atr:{n:14,m:2},reg:{n:200},tim:{d:30}};
function hlOf(p){var n=p.length,h=p.h&&p.h.length===n?p.h:null,l=p.l&&p.l.length===n?p.l:null;if(h&&l)return {h:h,l:l,real:true};h=new Array(n);l=new Array(n);for(var i=0;i<n;i++){h[i]=i?Math.max(p[i],p[i-1]):p[i];l[i]=i?Math.min(p[i],p[i-1]):p[i]}return {h:h,l:l,real:false}}
function trArr(p,h,l){var n=p.length,o=new Array(n).fill(null);for(var i=1;i<n;i++)o[i]=Math.max(h[i]-l[i],Math.abs(h[i]-p[i-1]),Math.abs(l[i]-p[i-1]));return o}
function wilder(a,N,st){var n=a.length,o=new Array(n).fill(null),s=0,c=0,prev=null;for(var i=st;i<n;i++){if(a[i]===null)continue;if(prev===null){s+=a[i];c++;if(c===N){prev=s/N;o[i]=prev}}else{prev=(prev*(N-1)+a[i])/N;o[i]=prev}}return o}
function atrTrue(p,N){var q=hlOf(p);return wilder(trArr(p,q.h,q.l),N,1)}
function adxArr(p,N){var q=hlOf(p),h=q.h,l=q.l,n=p.length,pd=new Array(n).fill(null),md=new Array(n).fill(null),tr=trArr(p,h,l),i;
  for(i=1;i<n;i++){var up=h[i]-h[i-1],dn=l[i-1]-l[i];pd[i]=(up>dn&&up>0)?up:0;md[i]=(dn>up&&dn>0)?dn:0}
  var sT=wilder(tr,N,1),sP=wilder(pd,N,1),sM=wilder(md,N,1),dx=new Array(n).fill(null);
  for(i=0;i<n;i++){if(sT[i]===null||!sT[i])continue;var dp=100*sP[i]/sT[i],dm=100*sM[i]/sT[i],s=dp+dm;dx[i]=s?100*Math.abs(dp-dm)/s:0}
  return wilder(dx,N,0)}
function swOn(sw){return !!(sw&&(sw.adx||sw.vol||sw.atr||sw.reg||sw.tim))}
function swInfo(p){return {vol:!!(p.v&&p.v.length===p.length),hl:hlOf(p).real}}
function applySwitches(pos,p,sw){
  if(!swOn(sw))return pos;
  var n=p.length,out=new Array(n).fill(0),adx=sw.adx?adxArr(p,SW_DEF.adx.n):null,vm=sw.vol&&p.v&&p.v.length===n?smaArr(p.v,SW_DEF.vol.n):null,atr=sw.atr?atrTrue(p,SW_DEF.atr.n):null,reg=sw.reg?smaArr(p,SW_DEF.reg.n):null,timD=sw.tim?(sw.tim===true?SW_DEF.tim.d:+sw.tim):0;
  var adxMin=sw.adx===true?SW_DEF.adx.min:+sw.adx,volX=sw.vol===true?SW_DEF.vol.x:+sw.vol,atrM=sw.atr===true?SW_DEF.atr.m:+sw.atr;
  var on=0,stopped=false,hi=0,held=0;
  for(var i=0;i<n-1;i++){
    if(on===0){
      if(pos[i]===1){
        if(!stopped){var ok=true;
          if(adx&&(adx[i]===null||adx[i]<adxMin))ok=false;
          if(vm&&(vm[i]===null||!(p.v[i]>volX*vm[i])))ok=false;
          if(reg&&(reg[i]===null||!(p[i]>reg[i])))ok=false;
          if(ok){on=1;hi=p[i];held=0}}
      }else stopped=false;
    }else{
      if(pos[i]!==1)on=0;
      else{held++;if(atr){if(p[i]>hi)hi=p[i];if(atr[i]!==null&&p[i]<hi-atrM*atr[i]){on=0;stopped=true}}
        if(on&&timD&&held>=timD){on=0;stopped=true}}
    }
    out[i]=on}
  return out}
function swText(sw){if(!swOn(sw))return "";var t=[];if(sw.adx)t.push("ADX "+SW_DEF.adx.n+" at or above "+(sw.adx===true?SW_DEF.adx.min:sw.adx)+" to enter");if(sw.vol)t.push("volume above "+(sw.vol===true?SW_DEF.vol.x:sw.vol)+" times its "+SW_DEF.vol.n+"-day average to enter");if(sw.atr)t.push("exit when the close falls "+(sw.atr===true?SW_DEF.atr.m:sw.atr)+" ATR("+SW_DEF.atr.n+") below the highest close since entry");if(sw.reg)t.push("enter only when the close is above its "+SW_DEF.reg.n+"-day average");if(sw.tim)t.push("exit after "+(sw.tim===true?SW_DEF.tim.d:sw.tim)+" days in a trade");return t.join("; ")}
/* ---- Deflated Sharpe Ratio (Bailey and Lopez de Prado 2014): did the best of N tries beat what the best of N random tries would show?
   srStats(eq): daily Sharpe, skew, kurtosis and length from a live equity curve. sr0(srs,N): the Sharpe the best of N unskilled tries reaches, from the spread of all N.
   dsrProb(st,sr0): the chance the strategy's Sharpe is really above that bar. 0.95 or more = "held up after N tries". ---- */
function normCdf(x){var t=1/(1+0.2316419*Math.abs(x)),d=0.3989423*Math.exp(-x*x/2),p=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return x>0?1-p:p}
function normInv(p){if(p<=0)return -8;if(p>=1)return 8;var a=[-39.6968302866538,220.946098424521,-275.928510446969,138.357751867269,-30.6647980661472,2.50662827745924],b=[-54.4760987982241,161.585836858041,-155.698979859887,66.8013118877197,-13.2806815528857],c=[-0.00778489400243029,-0.322396458041136,-2.40075827716184,-2.54973253934373,4.37466414146497,2.93816398269878],d=[0.00778469570904146,0.32246712907004,2.445134137143,3.75440866190742],pl=0.02425,q,r;
  if(p<pl){q=Math.sqrt(-2*Math.log(p));return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1)}
  if(p<=1-pl){q=p-0.5;r=q*q;return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q/(((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1)}
  q=Math.sqrt(-2*Math.log(1-p));return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1)}
function srStats(eq){var r=[],i;for(i=1;i<eq.length;i++)r.push(eq[i]/eq[i-1]-1);var T=r.length;if(T<3)return {sr:0,g3:0,g4:3,T:T};var m=0;for(i=0;i<T;i++)m+=r[i];m/=T;var v=0,s3=0,s4=0;for(i=0;i<T;i++){var q=r[i]-m;v+=q*q;s3+=q*q*q;s4+=q*q*q*q}var sd=Math.sqrt(v/(T-1));if(!(sd>0))return {sr:0,g3:0,g4:3,T:T};return {sr:m/sd,g3:(s3/T)/Math.pow(sd,3),g4:(s4/T)/Math.pow(sd,4),T:T}}
function sr0(srs,N){var n=srs.length;if(n<2)return 0;var m=0,i;for(i=0;i<n;i++)m+=srs[i];m/=n;var v=0;for(i=0;i<n;i++)v+=(srs[i]-m)*(srs[i]-m);v/=(n-1);var g=0.5772156649,NN=N||n;return Math.sqrt(v)*((1-g)*normInv(1-1/NN)+g*normInv(1-1/(NN*Math.E)))}
function dsrProb(st,s0){var den=1-st.g3*st.sr+(st.g4-1)/4*st.sr*st.sr;if(!(den>0))den=1e-9;return normCdf((st.sr-s0)*Math.sqrt(Math.max(1,st.T-1))/Math.sqrt(den))}
/* luck flag: did this strategy's steadiness beat what the best of all N tries would show by chance? Scores every catalog rule on the same prices and window once (cached), then asks dsrProb. */
var DSRC={};
function dsrFlag(pPos,dPos,pSim,cost,st,K,m){var key=pSim.length+"|"+st+"|"+K+"|"+cost+"|"+pSim[pSim.length-1],c=DSRC[key];
  if(!c){var srs=[],i;for(i=0;i<CAT.length;i++){var cc=CAT[i],mm={kind:cc.k,p:cc.p,name:m.name,sym:m.sym},pos=posBase(mm,pPos,dPos),f=sim(pSim,pos,cost,st);srs.push(srStats(f.eq.slice(0,K+1)).sr)}
    c=DSRC[key]={s0:sr0(srs,CAT.length),N:CAT.length}}
  var pos2=positions(m,pPos,dPos),f2=sim(pSim,pos2,cost,st),stt=srStats(f2.eq.slice(0,K+1));
  return {p:dsrProb(stt,c.s0),N:c.N,held:dsrProb(stt,c.s0)>=0.95}}
function dsrText(fl){return fl.held?"Held up after "+fl.N+" tries":"Not proven after "+fl.N+" tries"}
function positions(m,p,d){var q=posBase(m,p,d);return m.sw?applySwitches(q,p,m.sw):q}
/* ---- Provalgo rules on the call (MO 2026-12-16). The score is judged on positions(), the strategy alone. The call a visitor sees is ruled():
   the same positions with three rules on top. Coins: size by swings, a 20% trailing exit, no OUT while Bitcoin holders are in loss.
   Stocks: size by swings, a 20% trailing exit, no OUT in a rebound month and the 5 after. Funds, currencies and futures: no rules (funds failed the two-halves test 2026-12-16: deeper worst drop in 2024-26; currencies and futures failed outright).
   RS is written by tools/edge_data.py on every deploy. Days before RS.start keep the strategy's own call, so no call is dated before the rules existed.
   Tests: claude/right-calls-tests-2026-12-15.md. The same rules in Python: tools/coin_rules.py. Gate: tools/check_rules.js. ---- */
/*RS-BEGIN*/var RS={"start":"2026-12-15","asof":"2026-12-20","loss":[["2012-01-03","2012-01-03"],["2012-02-14","2012-02-22"],["2012-02-25","2012-03-04"],["2012-03-07","2012-03-12"],["2012-03-19","2012-03-29"],["2012-04-01","2012-04-01"],["2012-04-07","2012-04-08"],["2014-10-04","2014-10-07"],["2014-10-29","2014-10-29"],["2014-10-31","2014-11-04"],["2014-12-17","2014-12-19"],["2014-12-21","2014-12-21"],["2014-12-24","2014-12-25"],["2014-12-27","2014-12-30"],["2015-01-01","2015-07-10"],["2015-07-15","2015-07-23"],["2015-07-31","2015-10-22"],["2018-11-19","2019-04-01"],["2020-03-12","2020-03-12"],["2020-03-14","2020-03-18"],["2022-06-13","2022-07-17"],["2022-07-25","2022-07-26"],["2022-08-19","2022-09-09"],["2022-09-13","2022-11-03"],["2022-11-06","2023-01-12"],["2026-12-04","2026-12-30"]],"thrust":["1975-01","1982-08","1984-08","2004-05","2009-03","2015-10","2019-01","2023-03","2023-11","2025-04"],"funds":["122630.KS","1306.T","1343.T","1482.T","1554.T","1557.T","1681.T","1699.T","2510.T","AAA.AX","ARKK","BND","BNDX","BOVA11.SA","BUFR","CMOD.L","DBC","DBMF","DIA","EEM","EFA","ERNS.L","EUNA.DE","EUNL.DE","EWG","EWJ","EWU","EWY","EWZ","EXSA.DE","EXXY.DE","FXI","GDX","GLD","GLTL.L","HUC.TO","HYG","IAF.AX","IBCI.DE","IEF","IGLT.L","IJH","ILB.AX","INDA","INXG.L","IQQ6.DE","IS04.DE","IS3N.DE","IVV.AX","IWDP.L","IWM","JEPI","JUNIORBEES.NS","KMLM","LIQUIDBEES.NS","LTGILTBEES.NS","MBB","MCHI","MON100.NS","MUB","NIFTYBEES.NS","QQQ","QUAL","QYLD","RSP","SCHD","SHY","SLV","SMH","SOXL","SOXS","SPY","SQQQ","SVXY","SXR8.DE","SXRM.DE","TIP","TLT","TQQQ","URA","USHY","USO","UVXY","VAF.AX","VAP.AX","VAS.AX","VBR","VCIT","VEA","VEVE.L","VFEM.L","VGB.AX","VGE.AX","VGK","VGS.AX","VIG","VMID.L","VNM","VNQ","VT","VTI","VTV","VUG","VUKE.L","VUSA.L","VXUS","VXX","VYM","XBB.TO","XEC.TO","XEF.TO","XEON.DE","XIC.TO","XLC","XLE","XLF","XLI","XLK","XLP","XLU","XLV","XLY","XRB.TO","XRE.TO","XUS.TO","XYLD","ZFL.TO","ZPRV.DE","ZST.TO"]};/*RS-END*/
var RULE_EXIT=0.20,RZC=[],RULE_FUND=/\b(funds?|notes?|etfs?|etns?|ishares|proshares|spdr|vanguard|invesco|direxion|wisdomtree|vaneck|grayscale|powershares|schwab .* (etf|index)|index fund)\b/i;/* a fund by its name, however the feed words it (MO 2026-12-17: SPYM is "...S&P 500 ETF" and was getting the stock rules) */
function ruleDay(x){if(typeof x==="number")return new Date(x<1e11?x*1000:x).toISOString().slice(0,10);return String(x).slice(0,10)}
function ruleGroup(m){var s=String(m&&m.sym||"");if(!s)return null;if(/-(USD|USDT|EUR|GBP|BRL|BTC)$/i.test(s))return "coin";if(/=X$|=F$/i.test(s))return null;if((RS.funds&&RS.funds.indexOf(s)>=0)||RULE_FUND.test(String(m.name||""))||/^(ETF|ETN|MUTUALFUND|INDEX)$/i.test(String(m.type||"")))return null;return "stock"}
function ruleNoOut(g,day){var i;if(g==="coin"){for(i=0;i<RS.loss.length;i++)if(day>=RS.loss[i][0]&&day<=RS.loss[i][1])return true;return false}
  var k=(+day.slice(0,4))*12+(+day.slice(5,7))-1;for(i=0;i<RS.thrust.length;i++){var t=(+RS.thrust[i].slice(0,4))*12+(+RS.thrust[i].slice(5,7))-1;if(k-t>=0&&k-t<=5)return true}return false}
/* share to hold while IN: the market's middle 30-day swing over the past year, over its 30-day swing now, never above 1 */
function ruleSizes(p){var n=p.length,key=n+"|"+p[0]+"|"+p[n-1]+"|"+p[n>>1],i,j;for(i=0;i<RZC.length;i++)if(RZC[i].k===key)return RZC[i].a;
  var r=new Array(n).fill(null),v=new Array(n).fill(null),a=new Array(n).fill(1);
  for(i=1;i<n;i++)r[i]=p[i]/p[i-1]-1;
  for(i=30;i<n;i++){var s=0,q=0;for(j=i-29;j<=i;j++)s+=r[j];var mu=s/30;for(j=i-29;j<=i;j++)q+=(r[j]-mu)*(r[j]-mu);v[i]=Math.sqrt(q/30)}
  for(i=0;i<n;i++){if(!v[i])continue;var past=[];for(j=Math.max(0,i-365);j<i;j++)if(v[j])past.push(v[j]);if(past.length<90)continue;past.sort(function(x,y){return x-y});var h=past.length,md=h%2?past[(h-1)/2]:(past[h/2-1]+past[h/2])/2;a[i]=Math.min(1,md/v[i])}
  RZC.push({k:key,a:a});if(RZC.length>8)RZC.shift();return a}
/* pos: the strategy's own positions. Returns the share held each day (0 to 1), with .why (in, out, exit, hold) and .own */
function applyRules(pos,p,d,g,sizes){var n=pos.length,sz=sizes||ruleSizes(p),out=new Array(n),why=new Array(n),inn=false,hi=0,stop=false,w=0,mo=null,i;
  for(i=0;i<n;i++){var own=pos[i]>0?pos[i]:0,on=own>0,y=on?"in":"out",day=ruleDay(d[i]),c=p[i];
    if(!on){inn=false;stop=false}else{if(c>0){if(!inn){inn=true;hi=c}if(c>hi)hi=c;if(c<=(1-RULE_EXIT)*hi)stop=true}if(stop){on=false;y="exit"}}
    if(!on&&ruleNoOut(g,day)){on=true;y="hold"}
    if(!on)w=0;else{var k=day.slice(0,7);if(!w||mo!==k){w=sz[i]>0?sz[i]:1;mo=k}}
    if(day<RS.start){out[i]=own;why[i]=own>0?"in":"out"}else{out[i]=on?w*(own>0&&own<1?own:1):0;why[i]=y}}
  out.why=why;out.own=pos;return out}
function ruled(m,p,d){var pos=positions(m,p,d),g=ruleGroup(m);if(!g||!d||!d.length)return pos;return applyRules(pos,p,d,g)}
/* Agree or wait (coins, MO 2026-12-18): the coin's call is the vote of the strategies that score Profit on it. IN when 60% of them are IN, OUT at 40% or under, else the last call stands; the three rules go on top. Tested: claude/agree-or-wait-site-coins-2026-12-18.md. Gate: tools/check_vote.js. */
var VOTE_IN=0.6,VOTE_OUT=0.4;
function agree(list,n){var out=new Array(n),cnt=new Array(n),W=list.length,st=0,i,j;for(i=0;i<n;i++){var c=0;for(j=0;j<W;j++)if(list[j][i]>0)c++;cnt[i]=c;if(W){var sh=c/W;if(sh>=VOTE_IN)st=1;else if(sh<=VOTE_OUT)st=0}out[i]=st}out.cnt=cnt;return out}
function voted(m,vs,p,d){var list=[],i;for(i=0;i<vs.length;i++){var c=CAT[vs[i]];if(c)list.push(positions({kind:c.k,p:c.p,name:m.name,sym:m.sym},p,d))}var pos=agree(list,p.length),g=ruleGroup(m),r=g&&d&&d.length?applyRules(pos,p,d,g):pos;r.cnt=pos.cnt;r.of=list.length;if(!r.own)r.own=pos;return r}
/* Days call (MO 2026-12-19): a trade of a few days, for stocks, funds and coins. Buy at the close of a day whose range is at least 1.5 times its 20-day average and that finishes in the bottom fifth of that range (coins: only above the 200-day average). Sell at the first close above the day before's high (was the 5-day average until 2026-12-19: claude/dws-optimize-days-2026-12-19.md), or after 10 trading days; no new buy until the day after a sale. p carries p.h and p.l (daily highs and lows). Returns {on, i (the buy day), held, thr (a close above this sells), trades [[buy, sell]...]}. Tested: claude/few-day-formula-test-2026-12-19.md. Gate: tools/check_days.js. */
var DAYS_LOW=0.2,DAYS_RANGE=1.5,DAYS_MAX=10;
function daysCall(p,d,coin){var n=p.length,h=p.h,l=p.l;if(!h||!l||h.length!==n||l.length!==n||n<230)return null;
  var rng=new Array(n),i,k;rng[0]=0;for(i=1;i<n;i++)rng[i]=(h[i]-l[i])/p[i-1];
  var ar=smaArr(rng,20),m5=smaArr(p,5),m200=smaArr(p,200),t=200,tr=[],open=null;
  while(t<n){var ok=h[t]>l[t]&&(p[t]-l[t])/(h[t]-l[t])<DAYS_LOW&&ar[t-1]!=null&&rng[t]>=DAYS_RANGE*ar[t-1]&&(!coin||(m200[t]!=null&&p[t]>m200[t]));
    if(!ok){t++;continue}var u=-1;for(k=t+1;k<n;k++){if(p[k]>h[k-1]||k-t>=DAYS_MAX){u=k;break}}/* exit: the first close above the day before's high (MO 2026-12-19, claude/dws-optimize-days-2026-12-19.md; was the 5-day average) */
    if(u<0){open=t;break}tr.push([t,u]);t=u+1}
  return{on:open!=null,i:open,held:open!=null?n-1-open:0,thr:h[n-1],trades:tr}}
function ruleTextSw(m){var t=ruleText(m);return m&&swOn(m.sw)?t+" Switches: "+swText(m.sw)+".":t}
function posBase(m,p,d){var c=m.p,k=m.kind;
  if(k==="cross")return posAvgX(p,smaArr(p,c.a),smaArr(p,c.b));if(k==="ema")return posAvgX(p,emaArr(p,c.a),emaArr(p,c.b));if(k==="macd")return posMacd(p,c.f,c.s,c.g);if(k==="bbr")return posBand(p,c.n,c.k,false);if(k==="bbk")return posBand(p,c.n,c.k,true);if(k==="near")return posNear(p,c.n,c.pc);if(k==="tmom")return posTM(p,c.a,c.b);
  
  if(k==="trend")return posCond(p,{s:"avg",c:"above",n:c.ma},{s:"avg",c:"below",n:c.ma});
  if(k==="addon")return posAddon(p,c.ma,c.add/100);
  if(k==="golden")return posCross(p,50,200);
  if(k==="fast")return posCross(p,20,50);
  if(k==="breakout")return posCond(p,{s:"high",c:"above",n:c.bk},{s:"low",c:"below",n:c.bx});
  if(k==="momentum")return posCond(p,{s:"chg",c:"above",n:c.mn,v:0},{s:"chg",c:"below",n:c.mn,v:0});
  if(k==="dip")return posDip(p,c.drop/100,c.hold);
  if(k==="rsi")return posCond(p,{s:"rsi",c:"below",v:c.lo},{s:"rsi",c:"above",v:c.rx||50});
  if(k==="meanrev")return posMeanRev(p,c.dv,c.n);
  if(k==="calm")return posCalm(p,c.vol);
  if(k==="season")return posSeason(d);
  if(k==="turnmonth")return posTurn(d);
  if(k==="hma")return posHma(p,c.n);if(k==="sup")return posSuper(p,c.n,c.m);if(k==="ichi")return posIchi(p,c.t,c.k,c.s,"cloud");if(k==="ichx")return posIchi(p,c.t,c.k,c.s||52,"lines");
  if(k==="sto")return posStoch(p,c.n,c.lo,c.hi);if(k==="cct")return posCci(p,c.n,c.a,c.b,false);if(k==="ccr")return posCci(p,c.n,c.a,c.b,true);if(k==="kel")return posKelt(p,c.n,c.m);if(k==="aro")return posAroon(p,c.n);
  if(k==="trx")return posTrix(p,c.n);if(k==="rs2")return posRsi2(p,c.lo,c.t);if(k==="dem")return posMaP(p,dema(p,c.n));if(k==="tem")return posMaP(p,tema(p,c.n));if(k==="kam")return posMaP(p,kamaArr(p,c.n));
  if(k==="slp")return posSlope(p,c.n);if(k==="trl")return posTrail(p,c.n,c.m);if(k==="rib")return posRibbon(p,c.a,c.b,c.c);if(k==="rst")return posRsiT(p,c.n,c.hi,c.lo);if(k==="mtf")return posMtf(p,c.a,c.b,c.c,c.r);
  if(k==="sqz")return posSqueeze(p,c.n,c.kb);if(k==="wt")return posWaveTrend(p,c.a,c.b,c.os);
  if(k==="wtrend")return posWTrend(p,d,c.w);if(k==="wcross")return posWCross(p,d,c.a,c.b);if(k==="mtrend")return posMTrend(p,d,c.m);if(k==="mmom")return posMMom(p,d,c.m);
  if(k==="rsb")return posRelStr(p,c.n,false);if(k==="dualm")return posRelStr(p,c.n,true);if(k==="dontrail")return posDonTrail(p,c.n,c.k);if(k==="sweep")return posSweep(p,c.n,c.h);if(k==="rf")return posRf(p,c.n,c.m);if(k==="flow")return posFlow(p,c.n);if(k==="grid")return posGrid(p,c.n,c.k);if(k==="downdays")return posDown(p,c.n,c.f);if(k==="dow")return posDow(d,c.w);if(k==="cal")return posCal(d,c.m);if(k==="swing")return posSwing(p,c.n);if(k==="ens")return posEns(p);if(k==="vote")return posVote(p,c.k);if(k==="ibs")return posIbs(p,c.lo,c.hi,c.f);if(k==="inside")return posInOut(p,c.h,false);if(k==="outside")return posInOut(p,c.h,true);if(k==="nr7")return posNr(p,c.n,c.x);if(k==="psar")return posSar(p,c.a,c.m);if(k==="adxt")return posAdxT(p,c.n,c.mn,c.ma);if(k==="gap")return posGap(p,c.pc,c.h,!!c.up);
  if(k==="obv")return posObv(p,c.n);if(k==="vbo")return posVolBreak(p,c.n,c.x);
  return posCond(p,c.b,c.s)}
var FAMINFO=[  {n:"Range filter",d:"Hold while the price is above a slow line that is rising.",why:"The line moves only when the price travels more than three times its usual daily move, so small wiggles do not flip the call. On coins with the Provalgo rules it beat the calls of the time in both halves of 2021 to 2026; on stocks and funds it did not."},
 {n:"Weighted cross",d:"Hold when a fast weighted average is above a slow one.",why:"Like the average cross, but recent days count more, so it reacts sooner. It trades a little more and gets fooled a little more."},
 {n:"MACD",d:"Hold when momentum is building.",why:"MACD is the gap between a fast and a slow weighted average. When that gap rises above its own recent average, momentum is building, so the rule holds. When it falls back, it sits in cash."},
 {n:"Bands bounce",d:"Buy far below the average. Sell back at the average.",why:"Bands mark how far a price normally swings around its average. A close well outside the band often snaps back. The rule buys that stretch and sells when the price returns to the average."},
 {n:"Bands breakout",d:"Buy far above the average. Sell back at the average.",why:"The other reading of the same bands: a close far above its normal swing can mean a strong move is starting. The rule buys it and sells when the price falls back to the average."},
 {n:"Near the high",d:"Hold while the price sits close to its recent high.",why:"Prices near a high often mean strength. The rule holds while the price stays within a set distance of its highest close, and sits in cash when it slips further away."},
 {n:"Trend plus momentum",d:"Hold when the price is above its average and rising.",why:"Two checks at once: above the average, and higher than it was some days ago. Both must agree, so it trades less and skips weak rallies."}];
var ENG_NEW_MARK=1;
function emaArr(p,N){var n=p.length,o=new Array(n).fill(null),k=2/(N+1),e=p[0];for(var i=0;i<n;i++){e=i===0?p[0]:p[i]*k+e*(1-k);if(i>=N-1)o[i]=e}return o}
function emaOf(a,N,st){var n=a.length,o=new Array(n).fill(null),k=2/(N+1),e=null;for(var i=st;i<n;i++){e=e===null?a[i]:a[i]*k+e*(1-k);o[i]=e}return o}
function posAvgX(p,x,y){var n=p.length,pos=new Array(n).fill(0);for(var i=0;i<n-1;i++)if(x[i]!==null&&y[i]!==null&&x[i]>y[i])pos[i]=1;return pos}
function posMacd(p,f,s,g){var a=emaArr(p,f),b=emaArr(p,s),n=p.length,m=new Array(n).fill(null);for(var i=s-1;i<n;i++)m[i]=a[i]-b[i];return posAvgX(p,m,emaOf(m,g,s-1))}
function posBand(p,N,K,brk){var n=p.length,pos=new Array(n).fill(0),on=0,a=smaArr(p,N);for(var i=N-1;i<n-1;i++){var s=0,mu=a[i];for(var j=i-N+1;j<=i;j++){var q=p[j]-mu;s+=q*q}var sd=Math.sqrt(s/N);
  if(brk){if(on===0&&p[i]>mu+K*sd)on=1;else if(on===1&&p[i]<mu)on=0}else{if(on===0&&p[i]<mu-K*sd)on=1;else if(on===1&&p[i]>mu)on=0}pos[i]=on}return pos}
function posNear(p,N,pc){var n=p.length,pos=new Array(n).fill(0);for(var i=N-1;i<n-1;i++){var hi=0;for(var j=i-N+1;j<=i;j++)if(p[j]>hi)hi=p[j];if(p[i]>=hi*(1-pc/100))pos[i]=1}return pos}
function posTM(p,a,b){var n=p.length,pos=new Array(n).fill(0),s=smaArr(p,a);for(var i=0;i<n-1;i++)if(s[i]!==null&&i>=b&&p[i]>s[i]&&p[i]>p[i-b])pos[i]=1;return pos}
function luckEnd(p,pos,cost,from,runs,fast){if(!fast)runs=Math.max(runs,500);var n=p.length,entries=0,inD=0,outD=0,prev=0;for(var i=from;i<n-1;i++){if(pos[i]===1){inD++;if(prev===0)entries++}else outD++;prev=pos[i]}var pOn=entries/Math.max(1,outD),pOff=entries/Math.max(1,inD),rnd=mulberry(12345),e=[];for(var k=0;k<runs;k++){var q=sim(p,randPos(n,from,pOn,pOff,rnd),cost,from).eq;e.push(q[q.length-1])}e.sort(function(a,b){return a-b});return {lo:e[Math.floor(runs*LUCK.lo)],hi:e[Math.floor(runs*LUCK.hi)]}}
function maxDD(eq){var pk=eq[0],dd=0;for(var i=0;i<eq.length;i++){if(eq[i]>pk)pk=eq[i];var d=eq[i]/pk-1;if(d<dd)dd=d}return dd}
function pf(tr){var w=0,l=0;tr.forEach(function(t){if(t.r>0)w+=t.r;else l-=t.r});return l>0?w/l:null}

/* ---- pool, third batch: popular chart-tool rules, written here from their public descriptions, on daily closes only ---- */
function emaFull(a,N){var n=a.length,o=new Array(n),k=2/(N+1),e=a[0];for(var i=0;i<n;i++){e=i===0?a[0]:a[i]*k+e*(1-k);o[i]=e}return o}
function wmaArr(a,N){var n=a.length,o=new Array(n).fill(null);for(var i=N-1;i<n;i++){var s=0,w=0,ok=true;for(var j=0;j<N;j++){var v=a[i-N+1+j];if(v===null){ok=false;break}s+=v*(j+1);w+=j+1}if(ok)o[i]=s/w}return o}
function hmaArr(p,N){var h=Math.max(1,Math.round(N/2)),q=Math.max(1,Math.round(Math.sqrt(N))),a=wmaArr(p,h),b=wmaArr(p,N),d=p.map(function(_,i){return a[i]===null||b[i]===null?null:2*a[i]-b[i]});return wmaArr(d,q)}
function atrArr(p,N){var n=p.length,o=new Array(n).fill(null),s=0;for(var i=1;i<n;i++){s+=Math.abs(p[i]-p[i-1]);if(i>N)s-=Math.abs(p[i-N]-p[i-N-1]);if(i>=N)o[i]=s/N}return o}
function hhll(p,i,N){var hi=-1e18,lo=1e18;for(var j=i-N+1;j<=i;j++){if(p[j]>hi)hi=p[j];if(p[j]<lo)lo=p[j]}return [hi,lo]}
function z(n){return new Array(n).fill(0)}
function posHma(p,N){var h=hmaArr(p,N),n=p.length,pos=z(n);for(var i=1;i<n-1;i++)if(h[i]!==null&&h[i-1]!==null&&h[i]>h[i-1])pos[i]=1;return pos}
function posSuper(p,N,mu){var a=atrArr(p,N),n=p.length,pos=z(n),up=null,dn=null,tr=0;for(var i=N;i<n-1;i++){var ub=p[i]+mu*a[i],lb=p[i]-mu*a[i];if(up===null){up=ub;dn=lb;tr=p[i]>p[i-1]?1:0}else{var pu=up,pd=dn;up=(ub<pu||p[i-1]>pu)?ub:pu;dn=(lb>pd||p[i-1]<pd)?lb:pd;if(tr===1&&p[i]<pd)tr=0;else if(tr===0&&p[i]>pu)tr=1}pos[i]=tr}return pos}
function posIchi(p,t,k,s,mode){var n=p.length,pos=z(n);function mid(i,N){var q=hhll(p,i,N);return (q[0]+q[1])/2}for(var i=s+k;i<n-1;i++){var j=i-k,sa=(mid(j,t)+mid(j,k))/2,sb=mid(j,s);if(mode==="cloud")pos[i]=p[i]>Math.max(sa,sb)?1:0;else{var tk=mid(i,t),kj=mid(i,k);pos[i]=(tk>kj&&p[i]>kj)?1:0}}return pos}
function posStoch(p,N,lo,hi){var n=p.length,pos=z(n),on=0;for(var i=N-1;i<n-1;i++){var q=hhll(p,i,N),kk=q[0]===q[1]?50:(p[i]-q[1])/(q[0]-q[1])*100;if(on===0&&kk<lo)on=1;else if(on===1&&kk>hi)on=0;pos[i]=on}return pos}
function cciAt(p,i,N){var s=0,j;for(j=i-N+1;j<=i;j++)s+=p[j];var m=s/N,d=0;for(j=i-N+1;j<=i;j++)d+=Math.abs(p[j]-m);d/=N;return d===0?0:(p[i]-m)/(0.015*d)}
function posCci(p,N,a,b,rev){var n=p.length,pos=z(n),on=0;for(var i=N-1;i<n-1;i++){var c=cciAt(p,i,N);if(rev){if(on===0&&c<a)on=1;else if(on===1&&c>b)on=0}else{if(on===0&&c>a)on=1;else if(on===1&&c<b)on=0}pos[i]=on}return pos}
function posKelt(p,N,mu){var em=emaFull(p,N),a=atrArr(p,N),n=p.length,pos=z(n),on=0;for(var i=N;i<n-1;i++){if(on===0&&p[i]>em[i]+mu*a[i])on=1;else if(on===1&&p[i]<em[i])on=0;pos[i]=on}return pos}
function posAroon(p,N){var n=p.length,pos=z(n),on=0;for(var i=N;i<n-1;i++){var hi=-1e18,lo=1e18,hd=0,ld=0;for(var j=i-N;j<=i;j++){if(p[j]>=hi){hi=p[j];hd=i-j}if(p[j]<=lo){lo=p[j];ld=i-j}}var u=100*(N-hd)/N,d=100*(N-ld)/N;if(on===0&&u>=70&&u>d)on=1;else if(on===1&&d>u)on=0;pos[i]=on}return pos}
function posTrix(p,N){var t=emaFull(emaFull(emaFull(p,N),N),N),n=p.length,pos=z(n);for(var i=3*N;i<n-1;i++)if(t[i]>t[i-1])pos[i]=1;return pos}
function posRsi2(p,lo,tn){var r=rsiArr(p,2),s=smaArr(p,tn),n=p.length,pos=z(n),on=0;for(var i=tn;i<n-1;i++){if(r[i]===null||s[i]===null){pos[i]=on;continue}if(on===0&&r[i]<lo&&p[i]>s[i])on=1;else if(on===1&&r[i]>70)on=0;pos[i]=on}return pos}
function posMaP(p,a){var n=p.length,pos=z(n);for(var i=0;i<n-1;i++)if(a[i]!==null&&a[i]!==undefined&&p[i]>a[i])pos[i]=1;return pos}
function dema(p,N){var a=emaFull(p,N),b=emaFull(a,N);return p.map(function(_,i){return i<2*N?null:2*a[i]-b[i]})}
function tema(p,N){var a=emaFull(p,N),b=emaFull(a,N),c=emaFull(b,N);return p.map(function(_,i){return i<3*N?null:3*a[i]-3*b[i]+c[i]})}
function kamaArr(p,N){var n=p.length,o=new Array(n).fill(null),k=null,f=2/3,sl=2/31;for(var i=N;i<n;i++){var ch=Math.abs(p[i]-p[i-N]),v=0;for(var j=i-N+1;j<=i;j++)v+=Math.abs(p[j]-p[j-1]);var er=v===0?0:ch/v,sc=Math.pow(er*(f-sl)+sl,2);k=k===null?p[i]:k+sc*(p[i]-k);o[i]=k}return o}
function posSlope(p,N){var n=p.length,pos=z(n),sx=0,sxx=0,j;for(j=0;j<N;j++){sx+=j;sxx+=j*j}var den=N*sxx-sx*sx;for(var i=N-1;i<n-1;i++){var sy=0,sxy=0;for(j=0;j<N;j++){var y=p[i-N+1+j];sy+=y;sxy+=j*y}if((N*sxy-sx*sy)/den>0)pos[i]=1}return pos}
function posTrail(p,N,mu){var a=atrArr(p,N),n=p.length,pos=z(n),on=0,pk=0;for(var i=N;i<n-1;i++){if(on===0){var q=hhll(p,i-1,N);if(p[i]>q[0]){on=1;pk=p[i]}}else{if(p[i]>pk)pk=p[i];if(p[i]<pk-mu*a[i])on=0}pos[i]=on}return pos}
function posRibbon(p,a,b,c){var x=smaArr(p,a),y=smaArr(p,b),w=smaArr(p,c),n=p.length,pos=z(n);for(var i=0;i<n-1;i++)if(x[i]!==null&&y[i]!==null&&w[i]!==null&&x[i]>y[i]&&y[i]>w[i])pos[i]=1;return pos}
function posMtf(p,a,b,c,r){var x=emaArr(p,a),y=emaArr(p,b),w=emaArr(p,c),rs=rsiArr(p,14),n=p.length,pos=z(n),on=0;for(var i=0;i<n-1;i++){if(x[i]===null||y[i]===null||w[i]===null||rs[i]===null)continue;if(on===0&&x[i]>y[i]&&y[i]>w[i]&&p[i]>x[i]&&rs[i]>r)on=1;else if(on===1&&(p[i]<y[i]||y[i]<w[i]))on=0;pos[i]=on}return pos}
/* Range filter (MO 2026-12-17; the leader line of TradingView's DIY Custom Strategy Builder [ZP]): a line that moves only when the close travels more than M times its smoothed average daily move over N days. IN on a close above a rising line, OUT on a close below a falling line, held in between. Same math as C:\MM\zp_checks.py zp(use=()). */ function posRf(p,N,M){var n=p.length,pos=z(n),i;if(n<3)return pos;function ef(a,m){var k=2/(m+1),o=[],e=a[0];for(var j=0;j<a.length;j++){e=e+k*(a[j]-e);o.push(e)}return o}var d=[0];for(i=1;i<n;i++)d.push(Math.abs(p[i]-p[i-1]));var r=ef(ef(d,N),2*N-1),f=p[0],pf,up=0,dn=0,on=0;for(i=1;i<n-1;i++){pf=f;var x=p[i],rr=r[i]*M;if(x>pf)f=(x-rr<pf)?pf:x-rr;else f=(x+rr>pf)?pf:x+rr;if(f>pf){up++;dn=0}else if(f<pf){dn++;up=0}if(x>f&&up>0)on=1;else if(x<f&&dn>0)on=0;pos[i]=on}return pos} function posRsiT(p,N,hi,lo){var r=rsiArr(p,N),n=p.length,pos=z(n),on=0;for(var i=0;i<n-1;i++){if(r[i]===null)continue;if(on===0&&r[i]>hi)on=1;else if(on===1&&r[i]<lo)on=0;pos[i]=on}return pos}
var FAM={trend:"Follow the trend",cross:"Average cross",ema:"Weighted average cross",macd:"MACD",breakout:"Breakout",momentum:"Momentum",dip:"Buy the dip",rsi:"Oversold bounce",meanrev:"Snap back",calm:"Only when calm",season:"Calendar",turnmonth:"Calendar",bbr:"Bands bounce",bbk:"Bands breakout",near:"Near the high",tmom:"Trend plus momentum"};
FAM.hma="Hull average";FAM.rf="Range filter";FAM.sup="Trend flip";FAM.ichi="Cloud";FAM.ichx="Cloud";FAM.sto="Range position";FAM.cct="Channel index";FAM.ccr="Channel index";FAM.kel="Channel breakout";FAM.aro="Trend age";FAM.trx="Triple smooth";FAM.rs2="Short-term RSI";FAM.dem="Fast average";FAM.tem="Fast average";FAM.kam="Adaptive average";FAM.slp="Straight-line slope";FAM.trl="Trailing stop";FAM.rib="Average ribbon";FAM.rst="RSI trend";FAM.mtf="Multi-timeframe, daily";FAM.mtfh="Full strategy test";FAM.addon="Add on a dip";FAM.sqz="Squeeze";FAM.wt="WaveTrend";FAM.wtrend="Weekly trend";FAM.wcross="Weekly cross";FAM.mtrend="Monthly trend";FAM.mmom="Monthly momentum";FAM.rsb="Relative strength";FAM.dualm="Dual momentum";FAM.dontrail="Breakout, trailing exit";FAM.obv="Volume flow";FAM.vbo="Volume breakout";FAM.sweep="Liquidity sweep";FAM.downdays="Down days";FAM.dow="Day of the week";FAM.cal="Calendar";FAM.swing="Swing-point break";FAM.vote="Most signals agree";FAM.ens="Trend vote";FAM.ibs="Close near the low";FAM.inside="Inside day";FAM.outside="Outside day";FAM.nr7="Quiet-range breakout";FAM.psar="Stop-and-reverse";FAM.adxt="Strong trend only";FAM.gap="Gap";FAM.flow="Flow and open interest";FAM.grid="Grid";
function nameOf(k,c){
 if(k==="sqz")return "Squeeze fires, "+c.n+"-day bands "+c.kb+"x at a six-month low";
 if(k==="wt")return "WaveTrend "+c.a+"/"+c.b+(c.os!=null?", from oversold":"");
 if(k==="wtrend")return "Weekly trend, "+c.w+"-week average";
 if(k==="wcross")return "Weekly cross, "+c.a+" over "+c.b+" weeks";
 if(k==="mtrend")return "Monthly trend, "+c.m+"-month average";
 if(k==="mmom")return "Monthly momentum, "+c.m+" months";
 if(k==="rsb")return "Relative strength, "+c.n+"-day, beats the benchmark";
 if(k==="dualm")return "Dual momentum, "+c.n+"-day, beats the benchmark and zero";
 if(k==="downdays")return "Down days, "+c.n+" in a row"+(c.f?", above the "+c.f+"-day average":"");if(k==="dow")return DOWN[c.w]||"Day of the week";if(k==="cal")return CALN[c.m]||"Calendar";if(k==="swing")return "Swing-point break, "+c.n+"-day swings";if(k==="ens")return "Trend vote, 1, 3 and 12 months";if(k==="vote")return c.k===5?"All 5 signals agree":"Most signals agree, "+c.k+" of 5";
  if(k==="ibs")return "Close near the low, buy under "+Math.round(c.lo*100)+"%, sell over "+Math.round(c.hi*100)+"%"+(c.f?", above the "+c.f+"-day average":"");if(k==="inside")return "Inside day, hold "+c.h+" days";if(k==="outside")return "Outside day up, hold "+c.h+" days";if(k==="nr7")return "Quiet-range breakout, narrowest of "+c.n+" days, out after "+c.x+" days";if(k==="psar")return "Stop-and-reverse, step "+c.a+", max "+c.m;if(k==="adxt")return "Strong trend only, ADX over "+c.mn+", above the "+c.ma+"-day average";if(k==="gap")return (c.up?"Gap up":"Gap down")+", "+c.pc+"% or more, hold "+c.h+" days";
  if(k==="flow")return "Price, buying and open interest, "+c.n+"-day";if(k==="grid")return "Grid, "+c.n+"-day range, "+c.k+" steps";
  if(k==="rf")return "Range filter, "+c.n+"-day, "+c.m+"x";  if(k==="sweep")return "Liquidity sweep, "+c.n+"-day low, out after "+c.h+" days";
if(k==="dontrail")return "Breakout, "+c.n+"-day high, trailing exit "+c.k+"x";
 if(k==="obv")return "Volume flow above its "+c.n+"-day average";
 if(k==="vbo")return "Volume breakout, "+c.n+"-day high on "+c.x+"x volume";
 if(k==="hma")return "Hull average rising, "+c.n+"-day";
 if(k==="sup")return "Trend flip (ATR bands), "+c.n+"-day, "+c.m+"x";
 if(k==="ichi")return "Cloud, price above, "+c.t+"/"+c.k+"/"+c.s;
 if(k==="ichx")return "Cloud lines, "+c.t+" over "+c.k;
 if(k==="sto")return "Range position, buy under "+c.lo+", sell over "+c.hi+", "+c.n+"-day";
 if(k==="cct")return "Channel index trend, "+c.n+"-day, in "+c.a+", out "+c.b;
 if(k==="ccr")return "Channel index bounce, "+c.n+"-day, in "+c.a+", out "+c.b;
 if(k==="kel")return "Channel breakout, "+c.n+"-day, "+c.m+"x";
 if(k==="aro")return "Trend age, "+c.n+"-day";
 if(k==="trx")return "Triple smooth rising, "+c.n+"-day";
 if(k==="rs2")return "Short-term RSI under "+c.lo+", trend "+c.t+"-day";
 if(k==="dem")return "Fast average (double), "+c.n+"-day";
 if(k==="tem")return "Fast average (triple), "+c.n+"-day";
 if(k==="kam")return "Adaptive average, "+c.n+"-day";
 if(k==="slp")return "Straight-line slope up, "+c.n+"-day";
 if(k==="trl")return "Trailing stop, "+c.n+"-day high, "+c.m+"x";
 if(k==="rib")return "Three averages in a row, "+c.a+"/"+c.b+"/"+c.c;
 if(k==="rst")return "RSI trend, "+c.n+"-day, in "+c.hi+", out "+c.lo;
 if(k==="mtfh")return "Full strategy test, from "+(c.from||"2020");
 if(k==="mtf")return "Multi-timeframe, daily, "+c.a+"/"+c.b+"/"+c.c+" with RSI over "+c.r;
 if(k==="trend")return "Follow the trend, "+c.ma+"-day";
 if(k==="addon")return "Add on a dip, "+c.ma+"-day trend, second hand "+c.add+"% down";
 if(k==="cross")return "Average cross, "+c.a+" over "+c.b;
 if(k==="ema")return "Weighted cross, "+c.a+" over "+c.b;
 if(k==="macd")return "MACD "+c.f+"/"+c.s+"/"+c.g;
 if(k==="breakout")return "Breakout, buy "+c.bk+"-day high, sell "+c.bx+"-day low";
 if(k==="momentum")return "Momentum, "+c.mn+"-day";
 if(k==="dip")return "Buy the dip, "+c.drop+"% drop, hold "+c.hold+" days";
 if(k==="rsi")return "Oversold bounce, buy RSI "+c.lo+", sell "+(c.rx||50);
 if(k==="meanrev")return "Snap back, "+c.dv+"% under "+(c.n||30)+"-day average";
 if(k==="calm")return "Only when calm, swings under "+c.vol+"%";
 if(k==="season")return "Sell in May";
 if(k==="turnmonth")return "Turn of the month";
 if(k==="bbr")return "Bands bounce, "+c.n+"-day, "+c.k+" deviations";
 if(k==="bbk")return "Bands breakout, "+c.n+"-day, "+c.k+" deviations";
 if(k==="near")return "Near the high, within "+c.pc+"% of "+c.n+"-day high";
 if(k==="tmom")return "Trend plus momentum, "+c.a+"-day average and "+c.b+"-day gain";
 if(k==="golden")return "Golden cross";if(k==="fast")return "Fast cross";
 return shelfOf(k).n}
function stratName(m){return nameOf(m.kind,m.p||{})}
var CAT=[];(function(){function add(k,p){CAT.push({k:k,p:p,n:nameOf(k,p),fam:FAM[k]})}
 [10,15,20,30,50,75,100,150,200,250].forEach(function(v){add("trend",{ma:v})});
 [[5,20],[10,30],[10,50],[20,50],[20,100],[20,200],[30,100],[50,100],[50,150],[50,200],[100,200]].forEach(function(x){add("cross",{a:x[0],b:x[1]})});
 [[5,20],[12,26],[10,50],[20,50],[20,100],[50,200]].forEach(function(x){add("ema",{a:x[0],b:x[1]})});
 [[12,26,9],[8,17,9],[5,35,5]].forEach(function(x){add("macd",{f:x[0],s:x[1],g:x[2]})});
 [[20,10],[20,20],[50,25],[55,10],[55,20],[100,20],[100,50],[150,50],[200,100]].forEach(function(x){add("breakout",{bk:x[0],bx:x[1]})});
 [10,20,30,60,90,120,180,250].forEach(function(v){add("momentum",{mn:v})});
 [[5,5],[5,10],[7,10],[8,15],[10,10],[10,20],[15,10],[15,20],[20,20],[20,30]].forEach(function(x){add("dip",{drop:x[0],hold:x[1]})});
 [[20,50],[25,50],[30,50],[35,50],[40,50],[30,60],[30,70],[35,65]].forEach(function(x){add("rsi",{lo:x[0],rx:x[1]})});
 [[10,3],[10,5],[20,5],[20,8],[20,10],[30,5],[30,10],[30,15],[50,10],[50,15]].forEach(function(x){add("meanrev",{n:x[0],dv:x[1]})});
 [1,1.5,2,3,4,5].forEach(function(v){add("calm",{vol:v})});
 add("season",{});add("turnmonth",{});
 [[10,1.5],[20,1.5],[20,2],[50,2]].forEach(function(x){add("bbr",{n:x[0],k:x[1]})});
 [[10,2],[20,1],[20,2],[50,2]].forEach(function(x){add("bbk",{n:x[0],k:x[1]})});
 [[250,5],[250,10],[250,20],[100,5],[100,10]].forEach(function(x){add("near",{n:x[0],pc:x[1]})});
 [[50,30],[100,90],[200,90],[200,180]].forEach(function(x){add("tmom",{a:x[0],b:x[1]})});
 /* pool, second batch: more settings of the same known rules */
 [5,7,12,25,40,60,80,120,175,300].forEach(function(v){add("trend",{ma:v})});
 [[5,10],[5,30],[10,20],[15,45],[20,60],[25,75],[30,200],[40,120],[100,250]].forEach(function(x){add("cross",{a:x[0],b:x[1]})});
 [[8,21],[9,21],[10,30],[15,45],[20,200],[30,90]].forEach(function(x){add("ema",{a:x[0],b:x[1]})});
 [[6,19,9],[10,26,9],[12,26,5],[16,36,9],[20,50,10]].forEach(function(x){add("macd",{f:x[0],s:x[1],g:x[2]})});
 [[15,7],[30,15],[40,20],[60,30],[75,25],[120,60]].forEach(function(x){add("breakout",{bk:x[0],bx:x[1]})});
 [15,40,45,75,150,200].forEach(function(v){add("momentum",{mn:v})});
 [[3,3],[3,7],[4,5],[6,7],[8,5],[12,15],[12,25],[18,20],[25,30],[30,30]].forEach(function(x){add("dip",{drop:x[0],hold:x[1]})});
 [[15,45],[25,60],[25,70],[28,55],[30,45],[35,55],[40,60],[20,40]].forEach(function(x){add("rsi",{lo:x[0],rx:x[1]})});
 [[5,2],[5,4],[10,2],[15,4],[15,8],[20,3],[40,8],[40,12],[60,10],[60,15]].forEach(function(x){add("meanrev",{n:x[0],dv:x[1]})});
 [1.25,1.75,2.5,3.5].forEach(function(v){add("calm",{vol:v})});
 [[15,1],[15,2],[30,1.5],[30,2],[50,1.5],[100,2]].forEach(function(x){add("bbr",{n:x[0],k:x[1]})});
 [[15,1.5],[30,1],[30,2],[100,2],[10,1],[50,1.5]].forEach(function(x){add("bbk",{n:x[0],k:x[1]})});
 [[50,5],[50,10],[120,5],[120,10],[200,5],[200,10]].forEach(function(x){add("near",{n:x[0],pc:x[1]})});
 [[20,10],[50,60],[50,90],[100,30],[100,60],[150,90],[200,60],[250,120]].forEach(function(x){add("tmom",{a:x[0],b:x[1]})});
 /* pool, third batch: popular chart-tool rules */
 [9,16,21,34,55,100,150,200].forEach(function(v){add("hma",{n:v})});
 [[7,3],[10,3],[14,3],[10,2],[20,3],[10,4],[14,2],[20,2],[30,3],[50,3]].forEach(function(x){add("sup",{n:x[0],m:x[1]})});
 [[9,26,52],[7,22,44],[20,60,120],[10,30,60]].forEach(function(x){add("ichi",{t:x[0],k:x[1],s:x[2]})});
 [[9,26,52],[7,22,44],[20,60,120],[5,15,30]].forEach(function(x){add("ichx",{t:x[0],k:x[1],s:x[2]})});
 [[14,20,80],[14,10,70],[21,20,80],[9,20,80],[14,25,60],[5,20,70]].forEach(function(x){add("sto",{n:x[0],lo:x[1],hi:x[2]})});
 [[20,100,0],[14,100,0],[20,50,-50],[30,100,0],[50,100,0]].forEach(function(x){add("cct",{n:x[0],a:x[1],b:x[2]})});
 [[20,-100,0],[14,-100,0],[20,-150,-50],[30,-100,0],[10,-100,0]].forEach(function(x){add("ccr",{n:x[0],a:x[1],b:x[2]})});
 [[20,1.5],[20,2],[10,1.5],[50,2],[20,1],[50,1]].forEach(function(x){add("kel",{n:x[0],m:x[1]})});
 [14,25,50,100].forEach(function(v){add("aro",{n:v})});
 [9,12,15,18,30].forEach(function(v){add("trx",{n:v})});
 [[5,200],[10,200],[15,200],[10,100],[10,50],[5,100]].forEach(function(x){add("rs2",{lo:x[0],t:x[1]})});
 [10,20,50,100,200].forEach(function(v){add("dem",{n:v})});
 [10,20,50,100,200].forEach(function(v){add("tem",{n:v})});
 [10,20,30,60].forEach(function(v){add("kam",{n:v})});
 [20,50,100,200,250].forEach(function(v){add("slp",{n:v})});
 [[20,2],[20,3],[50,3],[50,4],[100,3],[100,4],[20,4]].forEach(function(x){add("trl",{n:x[0],m:x[1]})});
 [[10,20,50],[5,10,20],[20,50,200],[8,21,55]].forEach(function(x){add("rib",{a:x[0],b:x[1],c:x[2]})});
 [[14,55,45],[21,55,45],[30,55,45],[50,55,45],[14,60,40],[30,60,40]].forEach(function(x){add("rst",{n:x[0],hi:x[1],lo:x[2]})});
 [[40,10],[40,20],[100,10],[100,20],[200,10],[200,20]].forEach(function(x){add("addon",{ma:x[0],add:x[1]})});
 /* List v3, 2026-11-06 */
 [[20,2],[20,1.5],[14,2]].forEach(function(x){add("sqz",{n:x[0],kb:x[1]})});
 add("wt",{a:10,b:21});add("wt",{a:10,b:21,os:-53});add("wt",{a:9,b:12});
 [10,20,30,40,52].forEach(function(w){add("wtrend",{w:w})});
 add("wcross",{a:10,b:40});add("wcross",{a:13,b:52});
 [10,6,12].forEach(function(m){add("mtrend",{m:m})});
 [12,6,3].forEach(function(m){add("mmom",{m:m})});
 [250,120].forEach(function(n){add("rsb",{n:n})});[250,120].forEach(function(n){add("dualm",{n:n})});
 [[20,3],[55,3],[20,2]].forEach(function(x){add("dontrail",{n:x[0],k:x[1]})});
 [20,50].forEach(function(n){add("obv",{n:n})});
 [[20,1.5],[55,1.5],[20,2]].forEach(function(x){add("vbo",{n:x[0],x:x[1]})});
[[20,10],[20,30],[50,10],[50,30]].forEach(function(x){add("sweep",{n:x[0],h:x[1]})});
 /* list A, 2026-11-16: appended, never inserted, so the record keeps its order */
 [[2,0],[3,0],[4,0],[3,200],[2,200]].forEach(function(x){add("downdays",{n:x[0],f:x[1]})});
 ["234567","1","45","23"].forEach(function(w){add("dow",{w:w})});
 ["sep","yearend","half1"].forEach(function(m){add("cal",{m:m})});
 [3,5,10].forEach(function(n){add("swing",{n:n})});
 [3,4,5].forEach(function(k){add("vote",{k:k})});add("ens",{m:2});
 /* list B, 2026-11-16: appended after list A */
 [[0.2,0.8,0],[0.1,0.9,0],[0.2,0.8,200],[0.1,0.5,0]].forEach(function(x){add("ibs",{lo:x[0],hi:x[1],f:x[2]})});
 [3,5].forEach(function(h){add("inside",{h:h})});add("outside",{h:5});
 [[7,5],[7,10],[4,5]].forEach(function(x){add("nr7",{n:x[0],x:x[1]})});
 [[0.02,0.2],[0.01,0.2],[0.02,0.1]].forEach(function(x){add("psar",{a:x[0],m:x[1]})});
 [[25,50],[25,200],[20,50]].forEach(function(x){add("adxt",{n:14,mn:x[0],ma:x[1]})});
 add("gap",{pc:1,h:3,up:0});add("gap",{pc:1,h:5,up:1});
 /* 2026-11-27, Roger note 31: price, volume, open interest and buying together (coins with an exchange archive) */
  [3,7,14].forEach(function(n){add("flow",{n:n})});
  /* 2026-12-04: the grid rule sold with trading robots */
  [30,60,120].forEach(function(n){add("grid",{n:n,k:4})});
})();
if(typeof document!=="undefined")document.addEventListener("DOMContentLoaded",function(){var n=CAT.length;[].forEach.call(document.querySelectorAll("[data-pool]"),function(e){e.textContent=n})});
/* Why each strategy is in the list (Popular: in the common chart-tool guides; Research: a published study; Classic: the textbook rule), its source, the date it was added, and the one classic setting people quote. Chosen by popularity and evidence, never by backtest rank. */
var META={
  grid:["Popular","Grid trading, the rule built into exchange trading robots (exchange and robot guides)",{n:60,k:4}],
 flow:["Popular","Price, volume, open interest and buy/sell flow read together (trader practice; Roger, 2026-11-27)",{n:7}],
 trend:["Classic","200-day moving average rule (Faber 2007; every broker guide)",{ma:200}],
 cross:["Classic","Golden cross, 50 over 200 (broker guides)",{a:50,b:200}],
 ema:["Popular","Weighted average cross 12/26 (chart-tool guides)",{a:12,b:26}],
 macd:["Popular","MACD 12/26/9 (Appel)",{f:12,s:26,g:9}],
 breakout:["Research","Turtle breakout, 20-day in, 10-day out (Donchian; Faith 2007)",{bk:20,bx:10}],
 momentum:["Research","Time-series momentum, 12 months (Moskowitz, Ooi, Pedersen 2012; AQR century of trend)",{mn:250}],
 dip:["Popular","Buy the dip, common retail rule",{drop:10,hold:10}],
 rsi:["Popular","RSI 14, oversold at 30 (Wilder 1978)",{lo:30,rx:50}],
 meanrev:["Research","Snap back to the average (short-term reversal studies)",{n:20,dv:5}],
 calm:["Research","Volatility-managed exposure (Moreira and Muir 2017)",{vol:2}],
 season:["Research","Sell in May (Bouman and Jacobsen 2002)",{}],
 turnmonth:["Research","Turn of the month (Ariel 1987)",{}],
 bbr:["Popular","Bollinger Bands 20, 2 bounce (Bollinger)",{n:20,k:2}],
 bbk:["Popular","Bollinger Bands 20, 2 breakout (Bollinger)",{n:20,k:2}],
 near:["Research","52-week high (George and Hwang 2004)",{n:250,pc:5}],
 tmom:["Research","Trend plus momentum filter (Antonacci 2014)",{a:200,b:90}],
 hma:["Popular","Hull moving average 55 (Hull 2005)",{n:55}],
 sup:["Popular","SuperTrend 10, 3 (Olivier Seban)",{n:10,m:3}],
 ichi:["Popular","Ichimoku cloud 9/26/52 (Hosoda)",{t:9,k:26,s:52}],
 ichx:["Popular","Ichimoku cross 9/26/52 (Hosoda)",{t:9,k:26,s:52}],
 sto:["Popular","Stochastic 14, 20/80 (Lane)",{n:14,lo:20,hi:80}],
 cct:["Popular","CCI 20 trend, +100 (Lambert 1980)",{n:20,a:100,b:0}],
 ccr:["Popular","CCI 20 bounce, -100 (Lambert 1980)",{n:20,a:-100,b:0}],
 kel:["Popular","Keltner Channel 20, 2 (Keltner; Chester)",{n:20,m:2}],
 aro:["Popular","Aroon 25 (Chande 1995)",{n:25}],
 trx:["Popular","TRIX 15 (Hutson 1983)",{n:15}],
 rs2:["Research","RSI(2) pullback above the 200-day (Connors)",{lo:10,t:200}],
 dem:["Popular","DEMA 20 (Mulloy 1994)",{n:20}],
 tem:["Popular","TEMA 20 (Mulloy 1994)",{n:20}],
 kam:["Popular","Adaptive average 10 (Kaufman 1995)",{n:10}],
 slp:["Popular","Straight-line slope 50 (chart-tool guides)",{n:50}],
 trl:["Popular","ATR trailing stop 20, 3 (chandelier exit; LeBeau)",{n:20,m:3}],
 rib:["Popular","Average ribbon 20/50/200 (chart-tool guides)",{a:20,b:50,c:200}],
 rst:["Popular","RSI 14 trend, 55/45 band (Cardwell)",{n:14,hi:55,lo:45}],
 addon:["Popular","Add on a dip, Thomas style (Roger, Nov 2026)",{ma:40,add:10}],
 sqz:["Popular","Squeeze momentum, bands 20/2 at a six-month low, then the push (Carter; LazyBear script; closes only)",{n:20,kb:2}],
 wt:["Popular","WaveTrend 10/21 (LazyBear script)",{a:10,b:21}],
 wtrend:["Classic","40-week average on weekly closes (the 200-day rule, weekly)",{w:40}],
 wcross:["Popular","Weekly 10 over 40 cross (the golden cross, weekly)",{a:10,b:40}],
 mtrend:["Research","10-month average on monthly closes (Faber 2007)",{m:10}],
 mmom:["Research","12-month momentum on monthly closes (Jegadeesh and Titman 1993; Moskowitz, Ooi, Pedersen 2012)",{m:12}],
 rsb:["Research","Relative strength against the benchmark, 12 months (Levy 1967)",{n:250}],
 dualm:["Research","Dual momentum, 12 months (Antonacci 2014)",{n:250}],
 dontrail:["Research","Donchian 20 in, ATR trailing exit 3x (Turtle rules; chandelier exit)",{n:20,k:3}],
 rf:["Popular","Range Filter, the leader line of the DIY Custom Strategy Builder [ZP] (a chart-tool community script)",{n:100,m:3}],  sweep:["Research","Stop-hunt reclaim of the prior low (liquidity sweep)",{n:20,h:10}],
 downdays:["Classic","Multiple days down (Connors and Alvarez 2009; a chart-tool built-in)",{n:3,f:200}],
 dow:["Research","Day-of-the-week effect (weekend effect studies)",{w:"234567"}],
 cal:["Research","Calendar effects: September, the year-end stretch, first half of the month",{m:"sep"}],
 swing:["Popular","Pivot reversal (a chart-tool built-in)",{n:5}],
 ens:["Popular","A vote of three trend checks: 1, 3 and 12 months. Built to cut the worst drop, not to beat holding",{m:2}],
 vote:["Popular","A vote of common signals, like the rating dial on chart pages",{k:4}],
 ibs:["Research","Internal bar strength: where the close sits in the day's range",{lo:0.2,hi:0.8,f:0}],
 inside:["Popular","Inside bar (a chart-tool built-in)",{h:3}],
 outside:["Popular","Outside bar (a chart-tool built-in)",{h:5}],
 nr7:["Classic","NR7, the narrowest range in seven days (Crabel 1990)",{n:7,x:5}],
 psar:["Classic","Parabolic stop-and-reverse 0.02 / 0.2 (Wilder 1978)",{a:0.02,m:0.2}],
 adxt:["Classic","ADX over 25 as a trend-strength filter (Wilder 1978)",{n:14,mn:25,ma:50}],
 gap:["Popular","Gap rules: fade a gap down, follow a gap up (a chart-tool built-in)",{pc:1,h:3,up:0}],
obv:["Popular","On-balance volume above its 20-day average (Granville 1963)",{n:20}],
 vbo:["Popular","Breakout on 1.5x volume (chart-tool guides)",{n:20,x:1.5}]};
var ADDED={addon:"2026-11-04",sqz:"2026-11-06",wt:"2026-11-06",wtrend:"2026-11-06",wcross:"2026-11-06",mtrend:"2026-11-06",mmom:"2026-11-06",rsb:"2026-11-06",dualm:"2026-11-06",dontrail:"2026-11-06",obv:"2026-11-06",vbo:"2026-11-06",sweep:"2026-11-09",rf:"2026-12-17",downdays:"2026-11-16",dow:"2026-11-16",cal:"2026-11-16",swing:"2026-11-16",vote:"2026-11-16",ibs:"2026-11-16",inside:"2026-11-16",outside:"2026-11-16",nr7:"2026-11-16",psar:"2026-11-16",adxt:"2026-11-16",gap:"2026-11-16",flow:"2026-11-27",grid:"2026-12-04",ens:"2026-12-08"};
CAT.push({k:"rf",p:{n:100,m:3},n:nameOf("rf",{n:100,m:3}),fam:FAM.rf}); CAT.forEach(function(c){var m=META[c.k]||["Popular","",null];c.why=m[0];c.src=m[1];c.added=ADDED[c.k]||"2026-11-03";c.classic=!!(m[2]&&JSON.stringify(m[2])===JSON.stringify(c.p))});
var LIST={v:8,date:"2026-12-17",n:CAT.length};
/* the benchmark a market is measured against for relative strength: stocks against the S&P 500 fund, coins against Bitcoin, Bitcoin itself against the S&P 500 fund */
function benchOf(sym){return /-(USD|USDT|EUR|GBP|BRL)$/i.test(sym)?(sym==="BTC-USD"?"SPY":"BTC-USD"):"SPY"}
/* align a benchmark series to the dates of this market, carrying the last known price forward */
function alignBench(d,bd,bp){var m={},i;for(i=0;i<bd.length;i++)m[bd[i]]=bp[i];var out=[],last=null,bi=0;for(i=0;i<d.length;i++){while(bi<bd.length&&bd[bi]<=d[i]){last=bp[bi];bi++}out.push(last)}return out}
root.E={attachFlow:attachFlow,LUCK:LUCK,dsrFlag:dsrFlag,dsrText:dsrText,srStats:srStats,sr0:sr0,dsrProb:dsrProb,normCdf:normCdf,SW_DEF:SW_DEF,swOn:swOn,swInfo:swInfo,swText:swText,applySwitches:applySwitches,posBase:posBase,adxArr:adxArr,atrTrue:atrTrue,FAMINFO:FAMINFO,META:META,LIST:LIST,benchOf:benchOf,alignBench:alignBench,luckEnd:luckEnd,CAT:CAT,stratName:stratName,maxDD:maxDD,pf:pf,SHELF:SHELF,SIG:SIG,shelfOf:shelfOf,ruleText:ruleTextSw,ruleTextBase:ruleText,condText:condText,positions:positions,ruled:ruled,agree:agree,voted:voted,days:daysCall,applyRules:applyRules,ruleGroup:ruleGroup,ruleSizes:ruleSizes,RS:RS,sim:sim,simC:simC,extP:extP,luckBand:luckBand,score:score,cashCum:cashCum,monthsBack:monthsBack,MINT:MINT,mulberry:mulberry,rsiArr:rsiArr,smaArr:smaArr}
})(typeof window!=="undefined"?window:globalThis);
