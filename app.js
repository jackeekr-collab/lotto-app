{
const $=i=>document.getElementById(i);
const LS={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const col=x=>'c'+Math.min(5,Math.ceil(x/10));
const ball=(x,cls='')=>`<span class="ball ${col(x)} ${cls}">${x}</span>`;
const base=(window.BASE_DRAWS||'').trim().split(';').filter(Boolean).map((s,i)=>{const a=s.split(',').map(Number);return{n:i+1,nums:a.slice(0,6).sort((p,q)=>p-q),b:a[6]}});
const baseLast=base.length;
let extra=LS.get('lotto-extra',[]);
let manual=LS.get('lotto-manual',{});
let my=LS.get('lotto-my',[]);
const PRIZE={1:'1등',2:'2등',3:'3등',4:'4등 (5만원)',5:'5등 (5천원)'};
let draws=[],P={},B={},N=0,pastSet=new Set();
let seed=Date.now(),s0=seed,lastGames=[];
const KEND=[4,5,5,5,5,5,4,4,4,4];

function valid(d){const s=new Set(d.nums);return d.nums.length===6&&s.size===6&&d.nums.every(x=>Number.isInteger(x)&&x>=1&&x<=45)&&Number.isInteger(d.b)&&d.b>=1&&d.b<=45&&!s.has(d.b)}
function build(){if(typeof Z!=='undefined'){Z.trend=null;Z.candle=null}
  const m=new Map(base.map(d=>[d.n,d]));
  for(const d of extra)m.set(d.n,{n:d.n,nums:[...d.nums].sort((a,b)=>a-b),b:d.b});
  draws=[];for(let n=1;m.has(n);n++)draws.push(m.get(n));
  N=draws.length;P={};B={};pastSet=new Set();
  for(const d of draws){P[d.n]=d.nums;B[d.n]=d.b;pastSet.add(d.nums.join(','))}
}
// per-draw count of each end digit (bonus excluded)
function endCounts(D=draws){return D.map(d=>{const c=Array(10).fill(0);for(const x of d.nums)c[x%10]++;return c})}
const sma=(arr,k)=>arr.map((_,i)=>{if(i<k-1)return null;let s=0;for(let j=i-k+1;j<=i;j++){if(arr[j]==null)return null;s+=arr[j]}return s/k});
const rollSum=(c,w)=>c.map((_,i)=>{if(i<w-1)return null;let s=0;for(let j=i-w+1;j<=i;j++)s+=c[j];return s});

/* ---------------- 추천번호 ---------------- */
const RULES=[
 {id:'bonus6',name:'전 6회 보너스번호',f:n=>[1,2,3,4,5,6].map(k=>B[n-k])},
 {id:'imje',name:'임의제외 (15개 위치 참조)',f:n=>{const p=(k,i)=>P[n-k][i-1],b=k=>B[n-k];return[p(20,1),p(17,5),p(15,3),p(10,2),p(18,6),b(7),p(18,4)+1,p(14,2)+3,b(16),p(4,6),b(11)+1,p(3,6),p(6,1),p(11,2),p(9,4)].filter(x=>x>=1&&x<=45)}},
 {id:'carry',name:'전회 당첨번호 (이월수)',f:n=>P[n-1]},
 {id:'end',name:'끝수 제외 (3회 전 보너스 끝수)',f:n=>{const e=B[n-3]%10;const r=[];for(let x=1;x<=45;x++)if(x%10===e)r.push(x);return r}},
 {id:'f41',name:'41~45번',f:()=>[41,42,43,44,45]},
];
let ruleOn=LS.get('lotto-rules',{bonus6:1,imje:1,carry:1,end:1,f41:1});
// 내가 만든 제외 규칙
let myRules=LS.get('lotto-myrules',[]);
const MYT={
 pos:{label:'N회 전 k번째 번호 ± d',f:(r,n)=>{const k=+r.k,a=k===7?B[n-r.N]:(P[n-r.N]||[])[k-1];if(a==null)return[];return[a+(+r.d||0)]},name:r=>`${r.N}회 전 ${+r.k===7?'보너스':r.k+'번째 번호'}${+r.d?(r.d>0?' +':' ')+r.d:''}`},
 draw:{label:'N회 전 당첨번호 전체',f:(r,n)=>[...(P[n-r.N]||[]),...(r.b&&B[n-r.N]?[B[n-r.N]]:[])],name:r=>`${r.N}회 전 당첨번호${r.b?'+보너스':''}`},
 bend:{label:'N회 전 보너스 끝수',f:(r,n)=>{const b=B[n-r.N];if(b==null)return[];const e=b%10,o=[];for(let x=1;x<=45;x++)if(x%10===e)o.push(x);return o},name:r=>`${r.N}회 전 보너스 끝수`},
 streak:{label:'최근 N회 연속 나온 번호',f:(r,n)=>{const o=[];for(let x=1;x<=45;x++){let ok=true;for(let k=1;k<=r.N;k++){const d=P[n-k];if(!d||!d.includes(x)){ok=false;break}}if(ok)o.push(x)}return o},name:r=>`최근 ${r.N}회 연속 나온 번호`},
 list:{label:'번호 직접 입력',f:r=>r.list||[],name:r=>`직접 입력 ${(r.list||[]).join(',')}`},
};
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const allRules=()=>RULES.concat(myRules.map(r=>({id:r.id,name:r.name||MYT[r.t].name(r),my:1,f:n=>MYT[r.t].f(r,n).filter(x=>x>=1&&x<=45)})));
const num=id=>{const v=parseFloat($(id).value);return isNaN(v)?0:v};
const SET_IDS=['k','win','wh','wb','wc','we','omin','omax','smin','smax','cmax','zmin','emax','ov','cnt','mode','av31','avap','avpast','pastk','ptop','ptab','avlo','lok','pon','pn','pwg','pwb','pbmax','scmin','pbase','ptn','ptacc','ptsort','pmon','pmk','pmw','dmode','wp1','wp2','wp3','wp4','wp5','wp6','trwin','trrange','trsize','cend','cunit','crange','ston','stn','stm','stt'];
function loadSettings(){const s=LS.get('lotto-settings',{});for(const id of SET_IDS)if(id in s&&$(id)){const e=$(id);if(e.type==='checkbox')e.checked=s[id];else e.value=s[id]}}
function saveSettings(){const s={};for(const id of SET_IDS){const e=$(id);if(e)s[id]=e.type==='checkbox'?e.checked:e.value}LS.set('lotto-settings',s)}

function scores(n){
  const all=Array(46).fill(0),last=Array(46).fill(0),rec=Array(46).fill(0),cur=Array(46).fill(0);
  const w=Math.max(1,Math.round(num('win')));
  const blk=Math.floor((n-1)/100),inblk=(n-1)-blk*100;
  for(let m=1;m<n;m++)for(const x of P[m]){all[x]++;last[x]=m;if(m>=n-w)rec[x]++;if(m>blk*100)cur[x]++}
  // 끝수 추세: 최근 3회 누적의 5이평 vs 9이평
  const ec=endCounts(),up=Array(10).fill(0);
  for(let e=0;e<10;e++){const v=rollSum(ec.map(c=>c[e]),3),a=sma(v,5),b=sma(v,9),i=v.length-1;up[e]=a[i]==null?0:a[i]>b[i]?1:a[i]<b[i]?-1:0}
  const raw=[];for(let x=1;x<=45;x++)raw[x]={all:all[x],rec:rec[x],gap:n-last[x],def:all[x]/(n-1)*inblk-cur[x],up:up[x%10]};
  const z=key=>{const v=[];for(let x=1;x<=45;x++)v.push(raw[x][key]);const mu=v.reduce((a,b)=>a+b)/45;const sd=Math.sqrt(v.reduce((a,b)=>a+(b-mu)**2,0)/45)||1;return v.map(t=>(t-mu)/sd)};
  const zh=z('rec'),zb=z('def'),zc=z('gap'),ze=z('up'),wh=num('wh'),wb=num('wb'),wc=num('wc'),we=num('we');
  const pt=partsOf(all,$('dmode').value).part,wp=[1,2,3,4,5,6].map(i=>num('wp'+i));
  let mb=Array(6).fill(0);
  if($('pmon').checked){const T=partTrack(baseIdx(n-1),n-1,$('dmode').value),ms=Math.max(1,Math.round(num('pmk'))),mw=num('pmw');if(T)for(let p=0;p<6;p++)if(T.k[p]&&T.streak[p]>=ms)mb[p]=mw;
    for(let x=1;x<=45;x++)raw[x].mpart=T?T.part[x]:-1}
  for(let x=1;x<=45;x++){raw[x].part=pt[x];raw[x].s=wh*zh[x-1]+wb*zb[x-1]+wc*zc[x-1]+we*ze[x-1]+wp[pt[x]]+(raw[x].mpart>=0&&raw[x].mpart!=null?mb[raw[x].mpart]:0)}
  return raw;
}
function rng(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}

let state={};
function compute(){
  const n=N+1,ex={};
  const AR=allRules();
  for(const r of AR){r.list=[...new Set(r.f(n))].sort((a,b)=>a-b);if(ruleOn[r.id])for(const x of r.list)(ex[x]=ex[x]||[]).push(r.name)}
  const sc=scores(n),fixed=[],mex=new Set();
  for(let x=1;x<=45;x++){if(manual[x]==='fix')fixed.push(x);if(manual[x]==='ex')mex.add(x)}
  const cands=[];for(let x=1;x<=45;x++)if(!ex[x]&&!mex.has(x)&&manual[x]!=='fix')cands.push(x);
  cands.sort((a,b)=>sc[b].s-sc[a].s);
  const rank={};cands.forEach((x,i)=>rank[x]=i+1);
  const K=Math.max(6,Math.min(25,Math.round(num('k'))));
  const fx=fixed.slice(0,6);
  state={n,ex,sc,rules:AR,fixed:fx,mex,rank,pool:cands.slice(0,Math.max(0,K-fx.length))};
}
function ok(c,o){
  // 걸린 조건을 비트로 모두 표시 (0이면 통과)
  let odd=0,sum=0,cons=0,m=0;const z=new Set(),ends={};
  for(let i=0;i<6;i++){const x=c[i];odd+=x&1;sum+=x;z.add(Math.min(4,Math.floor((x-1)/10)));ends[x%10]=(ends[x%10]||0)+1;if(i&&x-c[i-1]===1)cons++}
  if(odd<o.omin||odd>o.omax)m|=1;
  if(sum<o.smin||sum>o.smax)m|=2;
  if(cons>o.cmax)m|=4;
  if(z.size<o.zmin)m|=8;
  for(const k in ends)if(ends[k]>o.emax){m|=16;break}
  if(o.av31&&c[5]<=31)m|=32;
  if(o.avap){const d=c[1]-c[0];let ap=true;for(let i=2;i<6;i++)if(c[i]-c[i-1]!==d){ap=false;break}if(ap)m|=64}
  if(o.avlo){let f=false;for(let i=0;i<6&&!f;i++)for(let j=i+1;j<6;j++)if(o.pc[c[i]*46+c[j]]<=o.lok){f=true;break}if(f)m|=128}
  if(o.avpast){const ks=subsets(c,o.pastk);for(const s of ks)if(o.pset.has(s)){m|=256;break}}
  return m;
}
const DIAG=[['홀짝 개수','cond','omin'],['번호 합계','cond','smin'],['연속 번호','cond','cmax'],['번호대 수','cond','zmin'],['같은 끝수','cond','emax'],['생일 번호(31 이하만)','cond','av31'],['등차수열','cond','avap'],['안짝꿍 쌍 빼기','mate','avlo'],['역대 1등과 겹침','cond','avpast'],['안짝꿍 최대 쌍 수','mate','pbmax'],['조합 최소 점수','cond','scmin']];
// 번호 묶음을 비트 합으로 표현 (2^45 < 2^53)
const BIT=[];for(let x=0;x<=45;x++)BIT[x]=2**x;
function subsets(c,k){const out=[];(function r(st,acc,d){if(d===k){out.push(acc);return}for(let i=st;i<=c.length-(k-d);i++)r(i+1,acc+BIT[c[i]],d+1)})(0,0,0);return out}
let psCache={};
function pastSubsets(k){const key=k+':'+N;if(psCache.key!==key){const s=new Set();for(const d of draws)for(const v of subsets(d.nums,k))s.add(v);psCache={key,s}}return psCache.s}
function generate(){
  const {sc,fixed,pool}=state;
  const o={omin:num('omin'),omax:num('omax'),smin:num('smin'),smax:num('smax'),cmax:num('cmax'),zmin:num('zmin'),emax:num('emax'),av31:$('av31').checked,avap:$('avap').checked,avpast:$('avpast').checked,pastk:Math.max(3,Math.min(6,Math.round(num('pastk'))||5)),pset:null,avlo:$('avlo').checked,lok:num('lok'),pc:null};
  if(o.avpast)o.pset=pastSubsets(o.pastk);
  if(o.avlo)o.pc=pairCounts(draws);
  // 짝꿍/안짝꿍 관계: 각 번호의 동반 상위·하위 N위
  const pn=Math.max(1,Math.min(20,Math.round(num('pn'))||5)),wg=$('pon').checked?num('pwg'):0,wbd=$('pon').checked?num('pwb'):0;
  const PC=pairCounts(draws),REL=new Int8Array(46*46);
  for(let i=1;i<=45;i++){const o2=[];for(let j=1;j<=45;j++)if(j!==i)o2.push(j);o2.sort((p,q)=>PC[i*46+q]-PC[i*46+p]||p-q);
    o2.slice(0,pn).forEach(j=>{REL[i*46+j]=1;REL[j*46+i]=1});o2.slice(-pn).forEach(j=>{if(REL[i*46+j]!==1){REL[i*46+j]=-1;REL[j*46+i]=-1}})}
  const fset=new Set(fixed),pbmax=$('pon').checked?Math.max(0,Math.round(num('pbmax'))):99;
  const rel=c=>{let g=0,b=0,bf=0;const gp=[],bp=[];for(let i=0;i<6;i++)for(let j=i+1;j<6;j++){const r=REL[c[i]*46+c[j]];if(r>0){g++;gp.push(c[i]+'·'+c[j])}else if(r<0){b++;bp.push(c[i]+'·'+c[j]);if(!(fset.has(c[i])&&fset.has(c[j])))bf++}}return{g,b,bf,gp,bp}};
  const need=6-fixed.length,cnt=Math.max(1,Math.min(30,Math.round(num('cnt')))),ov=num('ov'),mix=$('mode').value==='mix';
  const scv=$('scmin').value.trim(),scmin=scv===''||isNaN(parseFloat(scv))?null:parseFloat(scv);let below=0;const dg={tot:0,fail:Array(11).fill(0),only:Array(11).fill(0),best:-Infinity,need,pool:pool.length};
  const combos=[],pick=[];
  (function rec(st){
    if(pick.length===need){const c=[...fixed,...pick].sort((a,b)=>a-b);let m=ok(c,o),s=0;for(const x of c)s+=sc[x].s;const r=rel(c);if(r.bf>pbmax)m|=512;s+=wg*r.g-wbd*r.b;if(scmin!=null&&s<scmin)m|=1024;
      dg.tot++;if(!(m&~1024)&&s>dg.best)dg.best=s;
      if(!m)combos.push({c,s,r});else{if(m===1024)below++;for(let b=0;b<11;b++)if(m>>b&1){dg.fail[b]++;if(m===1<<b)dg.only[b]++}}
      return}
    for(let i=st;i<=pool.length-(need-pick.length);i++){pick.push(pool[i]);rec(i+1);pick.pop()}
  })(0);
  s0=seed;
  // 점수 상위 쪽에서만 섞어 고르고, 점수가 음수인 조합은 맨 뒤로
  combos.sort((a,b)=>b.s-a.s);
  const top=Math.max(cnt*15,Math.ceil(combos.length*0.2));
  combos.forEach((g,i)=>{g.k=(mix?g.s-0.6*Math.log(-Math.log(rng()+1e-12)):g.s)-(i>=top?1000:0)-(g.s<0?2000:0)});
  combos.sort((a,b)=>b.k-a.k);
  // 겹침은 고정수를 빼고 셈
  const ovf=Math.min(ov,Math.max(0,need-1)),out=[];
  for(const g of combos){if(out.length>=cnt)break;if(out.every(p=>p.c.filter(x=>!fset.has(x)&&g.c.includes(x)).length<=ovf))out.push(g)}
  dg.pass=combos.length;
  return {out,total:combos.length,neg:out.filter(g=>g.s<0).length,below,scmin,dg};
}
function diagHtml(dg,got){
  const want=Math.max(1,Math.min(30,Math.round(num('cnt'))));
  if(dg.pool<dg.need)return `<b>왜 ${got}개뿐인가요?</b><p>후보 번호가 ${dg.pool}개라 6개 조합을 만들 수 없습니다. 3단계에서 후보 개수를 늘리거나 2단계 제외수를 줄여 보세요.</p>`;
  const rows=DIAG.map((d,b)=>({d,b,f:dg.fail[b],o:dg.only[b]})).filter(x=>x.o>0).sort((a,b)=>b.o-a.o||b.f-a.f);
  const lnk=d=>`<a href="#${d[1]}">${d[1]==='mate'?'4단계':'5단계'} ${d[0]}</a>`;
  let h=`<b>${got?`왜 ${got}개뿐인가요?`:'왜 하나도 없나요?'}</b><p>후보로 만들 수 있는 조합 ${dg.tot.toLocaleString()}개 중 조건을 모두 통과한 조합은 ${dg.pass.toLocaleString()}개입니다.</p>`;
  if(rows.length)h+=`<table class="dtab"><tr><th>조건</th><th>이것만 풀면 살아나는 조합</th><th>이 조건에 걸린 전체</th></tr>`+rows.map(x=>`<tr><td>${lnk(x.d)}</td><td>${x.o.toLocaleString()}</td><td>${x.f.toLocaleString()}</td></tr>`).join('')+`</table>`;
  const tips=[];
  if(dg.best>-Infinity&&dg.fail[10])tips.push(`최소 점수를 빼면 다른 조건을 통과한 조합 중 가장 높은 점수는 <b>${dg.best.toFixed(1)}점</b>입니다. 점수는 설정(가중치, 고정수, 짝꿍 가감점)에 따라 크게 달라지니 최소 점수는 이보다 낮게 두거나 비워 두세요.`);
  const top=rows[0];if(top&&top.b!==10&&top.o>0)tips.push(`가장 많이 걸러 낸 조건은 ${lnk(top.d)}입니다. 이 조건을 조금 풀면 ${top.o.toLocaleString()}개가 더 살아납니다.`);
  if(dg.pass>got)tips.push(`조건을 통과한 조합은 ${dg.pass.toLocaleString()}개인데 서로 번호가 많이 겹쳐 ${got}개만 골랐습니다. 5단계의 <a href="#cond">겹치는 번호 최대</a>를 늘리면 더 나옵니다.`);
  if(dg.pass===0&&!tips.length)tips.push('3단계에서 후보 개수를 늘려 보세요.');
  return h+tips.map(t=>`<p>${t}</p>`).join('');
}
function renderPick(){
  compute();
  {const dm=$('dmode').value;document.querySelectorAll('#pmodebtn .subtab').forEach(b=>{const on=b.dataset.m===dm;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)});
   const cnt=Array(46).fill(0);for(const d of draws)for(const x of d.nums)cnt[x]++;const{part}=partsOf(cnt,dm);
   for(let p=0;p<6;p++){const xs=[];for(let x=1;x<=45;x++)if(part[x]===p)xs.push(x);$('wpl'+(p+1)).innerHTML=xs.length?xs.map(x=>ball(x)).join(''):'<small>번호 없음</small>'}}
  const {n,ex,sc,fixed,mex,rank,pool}=state,nex=Object.keys(ex).length;
  $('gtitle').textContent=`${n}회 추천 조합`;
  $('rules').innerHTML=(state.rules||RULES).map(r=>`<div class="rule${r.my?' my':''}"><input type="checkbox" id="r_${r.id}" data-r="${r.id}" ${ruleOn[r.id]?'checked':''}><label for="r_${r.id}">${esc(r.name)} · ${r.list.length}개${r.my?' <span class="mytag">내 규칙</span>':''}</label>${r.my?`<button class="rdel" data-del="${r.id}" aria-label="${esc(r.name)} 삭제">삭제</button>`:''}<div class="nums">${r.list.join(' ')||'해당 번호 없음'}</div></div>`).join('');
  {const left=[];for(let x=1;x<=45;x++)if(!ex[x]&&!mex.has(x))left.push(x);$('exleft').innerHTML=left.map(x=>ball(x)).join('');$('exleftn').textContent=`${left.length}개가 남았습니다. 다음 단계에서 이 번호들에 점수를 매깁니다.`}
  $('gsetsum').textContent=`제외수 ${nex}개 · 후보 상위 ${pool.length+fixed.length}개`+(fixed.length?` (고정 ${fixed.join(', ')})`:'')+` · 짝꿍 반영 ${$('pon').checked?'켜짐':'꺼짐'} · 파트 기준 ${$('dmode').value==='q'?'7~8개씩':'σ 구간'} · 최소 점수 ${$('scmin').value||'없음'}`;
  $('exsum').textContent=`겹치는 번호를 빼면 제외수 ${nex}개, 남은 후보 ${45-nex}개입니다.`+(mex.size?` 내가 제외한 번호 ${mex.size}개는 따로 뺍니다.`:'');
  const inPool=new Set([...pool,...fixed]);let g='';
  for(let x=1;x<=45;x++){
    const m=manual[x];let cls='cell',lab='';
    if(m==='fix'){cls+=' fx';lab='고정'}else if(m==='ex'){cls+=' mx';lab='내 제외'}else if(ex[x]){cls+=' ex';lab='제외'}else{lab=rank[x]+'위';if(inPool.has(x))cls+=' pool'}
    const tip=ex[x]?ex[x].join(', '):`점수 ${sc[x].s.toFixed(2)} · 최근 ${sc[x].rec}회 · ${sc[x].gap}회째 미출`;
    g+=`<button type="button" class="${cls}" data-x="${x}" title="${tip}">${ball(x)}<small>${lab}</small></button>`;
  }
  $('grid').innerHTML=g;
  const {out,total,neg,below,scmin,dg}=generate();lastGames=out;const fs=new Set(fixed);
  $('games').innerHTML=out.map((gm,i)=>{const c=gm.c,odd=c.filter(x=>x&1).length,sum=c.reduce((a,b)=>a+b),cons=c.filter((x,j)=>j&&x-c[j-1]===1).length;
    return `<li><span class="gl">${String.fromCharCode(65+i)}</span><div><div class="balls">${c.map(x=>ball(x,fs.has(x)?'fix':'')).join('')}</div><div class="meta">홀짝 <b>${odd}:${6-odd}</b> · 합계 <b>${sum}</b> · 연속 <b>${cons}</b> · <span title="${gm.r.gp.join(', ')}">짝꿍 <b class="up">${gm.r.g}쌍</b></span> · <span title="${gm.r.bp.join(', ')}">안짝꿍 <b class="dn">${gm.r.b}쌍</b></span> · 점수 <b>${gm.s.toFixed(1)}</b></div></div><div class="gbtns"><button type="button" class="gcp" data-cp="${i}" aria-label="${String.fromCharCode(65+i)} 조합 복사">복사</button><button type="button" class="gcp${mySaved(state.n,c)?' done':''}" data-sv="${i}" aria-label="${String.fromCharCode(65+i)} 조합 담기">${mySaved(state.n,c)?'담김 ✓':'담기'}</button></div></li>`}).join('')||`<li style="display:block"><div class="empty">조건을 모두 만족하는 조합이 없습니다. 후보 개수를 늘리거나 조건을 완화해 보세요.</div></li>`;
  $('gmsg').textContent=(scmin!=null?`최소 점수 ${scmin} 적용. `:'')+(out.length?`후보 ${pool.length+fixed.length}개로 만든 조합 중 조건을 모두 통과한 ${total.toLocaleString()}개에서 골랐습니다.`+(neg?` 그중 ${neg}개는 점수가 음수입니다.`:''):'조건을 모두 통과한 조합이 없습니다.');
  $('gdiag').innerHTML=out.length<num('cnt')?diagHtml(dg,out.length):'';
}

/* ---------------- 차트 공통 ---------------- */
const tip=$('tip');tip.style.position='fixed';
function showTip(ev,t){tip.textContent=t;tip.hidden=false;const w=tip.offsetWidth;tip.style.left=Math.max(4,Math.min(ev.clientX+12,innerWidth-w-8))+'px';tip.style.top=Math.max(4,ev.clientY-44)+'px'}
const hideTip=()=>{tip.hidden=true};
function ticks(lo,hi,n){const r=hi-lo||1,raw=r/n,p=10**Math.floor(Math.log10(raw)),st=[1,2,5,10].map(k=>k*p).find(s=>s>=raw);const out=[];for(let v=Math.ceil(lo/st)*st;v<=hi+1e-9;v+=st)out.push(+v.toFixed(6));return{st,out,lo:Math.floor(lo/st)*st,hi:Math.ceil(hi/st)*st}}
const path=(pts)=>{let d='',pen=false;for(const p of pts){if(p==null||p[1]==null||isNaN(p[1])){pen=false;continue}d+=(pen?'L':'M')+p[0].toFixed(1)+','+p[1].toFixed(1);pen=true}return d};
const f2=v=>(v>=0?'+':'')+v.toFixed(2);

/* ---------------- 기준 회차(과거 시점) ---------------- */
let ASOF=null,CD=[];
function setCD(){if(ASOF!=null&&(ASOF<30||ASOF>=draws.length))ASOF=null;CD=ASOF==null?draws:draws.slice(0,ASOF);
  document.querySelectorAll('.asof').forEach(i=>{if(document.activeElement!==i)i.value=ASOF==null?'':ASOF;i.placeholder=draws.length+' (최신)'});
  const nx=ASOF==null?null:draws[ASOF];
  document.querySelectorAll('.nextres').forEach(el=>{
    if(!nx){el.innerHTML=`<span class="note">최신 회차(${draws.length}회)까지 보고 있습니다. 기준 회차를 넣으면 그 회차까지만 보고, 다음 회 결과를 여기 보여 줍니다.</span>`;return}
    const c=Array(10).fill(0);for(const x of nx.nums)c[x%10]++;
    el.innerHTML=`<b>${ASOF}회 기준</b> · 다음 ${nx.n}회 결과 ${nx.nums.map(x=>ball(x)).join('')}<span class="plus">+</span>${ball(nx.b)}<span class="note">끝수별: ${c.map((v,k)=>v?`${k}끝 ${v}개`:'').filter(Boolean).join(', ')}</span>`})}
function setAsof(v){ASOF=v;Z.trend=null;Z.candle=null;render()}
document.querySelectorAll('.asofbar').forEach(b=>{
  b.addEventListener('input',e=>{if(!e.target.classList.contains('asof'))return;const v=parseInt(e.target.value,10);if(e.target.value==='')setAsof(null);else if(v>=30&&v<draws.length)setAsof(v)});
  b.addEventListener('click',e=>{const t=e.target.closest('[data-as]');if(!t)return;const cur=ASOF??draws.length,d=t.dataset.as;
    if(d==='latest')setAsof(null);else{const v=cur+(+d);setAsof(v>=draws.length?null:Math.max(30,v))}})});

/* ---------------- 이평선 목록 · 확대/축소 ---------------- */
const PAL={trend:['#d64545','#2f6fd6','#e89a2c','#2a9d8f','#8a63c7','#c2185b','#6d4c41','#0097a7'],candle:['#e89a2c','#2a9d8f','#8a63c7','#c2185b','#6d4c41','#0097a7','#7cb342','#5d4037']};
const MA={trend:LS.get('lotto-ma-trend',[5,9]),candle:LS.get('lotto-ma-candle',[5,20,60])};
const maColor=(k,i)=>PAL[k][i%PAL[k].length];
function renderMaList(k){
  const box=document.querySelector(`.malist[data-k="${k}"]`);
  box.innerHTML=`<b>이평선</b>`+MA[k].map((p,i)=>`<span class="chip" style="--c:${maColor(k,i)}"><i></i>${p}이평<button type="button" data-del="${i}" aria-label="${p}이평 빼기">×</button></span>`).join('')+
    `<input type="number" min="2" max="500" placeholder="기간" aria-label="추가할 이평 기간" id="manew-${k}"><button type="button" data-add="1">이평선 추가</button>`;
}
document.querySelectorAll('.malist').forEach(box=>{const k=box.dataset.k;
  box.addEventListener('click',e=>{const d=e.target.closest('[data-del]'),a=e.target.closest('[data-add]');
    if(d){MA[k].splice(+d.dataset.del,1)}else if(a){const v=parseInt($('manew-'+k).value,10);if(!(v>=2&&v<=500)||MA[k].includes(v))return;MA[k].push(v)}else return;
    LS.set('lotto-ma-'+k,MA[k]);renderMaList(k);render()});
  box.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();box.querySelector('[data-add]').click()}});
});
// 보이는 구간: {span, end} (회차 인덱스)
const Z={trend:null,candle:null};
const zMin=k=>k==='candle'?Math.max(10,clampInt('cunit',1,100,5)*3):10;
function clampInt(id,lo,hi,d){const v=parseInt($(id).value,10);return isNaN(v)?d:Math.max(lo,Math.min(hi,v))}
function zwin(k){const n=CD.length;let z=Z[k];
  if(!z)z=Z[k]={span:k==='trend'?clampInt('trrange',10,n,110):clampInt('crange',10,n,300),end:n-1};
  z.span=Math.max(Math.min(zMin(k),n),Math.min(n,z.span));z.end=Math.max(z.span-1,Math.min(n-1,z.end));
  const end=Math.round(z.end),span=Math.round(z.span);return{start:end-span+1,end,span}}
function zoomAt(k,f,frac){const w=zwin(k),z=Z[k];const anchor=w.start+frac*(w.span-1);z.span=z.span*f;z.span=Math.max(Math.min(zMin(k),CD.length),Math.min(CD.length,z.span));z.end=anchor-frac*(z.span-1)+(z.span-1);sched(k)}
function panBy(k,dfrac){const z=Z[k];zwin(k);z.end-=dfrac*z.span;sched(k)}
const pend={};
function sched(k){if(pend[k])return;pend[k]=requestAnimationFrame(()=>{pend[k]=0;if(view===k)(k==='trend'?renderTrend:drawCandle)()})}
document.querySelectorAll('.zbar').forEach(b=>b.addEventListener('click',e=>{const t=e.target.closest('[data-z]');if(!t)return;const k=b.dataset.k,z=t.dataset.z;
  if(z==='in')zoomAt(k,1/1.5,1);else if(z==='out')zoomAt(k,1.5,1);else{Z[k]=null;if(z==='all'){zwin(k);Z[k].span=CD.length}sched(k)}}));
// geo(): {l, w, W} plot left/width and total width in svg units
function attachZoom(svg,k,geo){
  if(svg._z)return;svg._z=1;
  const pts=new Map();let last=0,pinch=null;
  const frac=x=>{const r=svg.getBoundingClientRect(),g=geo();return Math.max(0,Math.min(1,((x-r.left)*g.W/r.width-g.l)/g.w))};
  svg.addEventListener('wheel',ev=>{ev.preventDefault();zoomAt(k,ev.deltaY>0?1.15:1/1.15,frac(ev.clientX))},{passive:false});
  svg.addEventListener('pointerdown',ev=>{try{svg.setPointerCapture(ev.pointerId)}catch(e){}pts.set(ev.pointerId,ev.clientX);last=ev.clientX;svg._x0=ev.clientX;svg._moved=false;
    if(pts.size===2){const[a,b]=[...pts.values()];const w=zwin(k);pinch={d:Math.abs(a-b)||1,w,f:frac((a+b)/2)}}});
  svg.addEventListener('pointermove',ev=>{if(!pts.has(ev.pointerId))return;pts.set(ev.pointerId,ev.clientX);if(Math.abs(ev.clientX-svg._x0)>6||pts.size>1)svg._moved=true;
    if(pts.size>=2&&pinch){const[a,b]=[...pts.values()],d=Math.abs(a-b)||1,z=Z[k];const anchor=pinch.w.start+pinch.f*(pinch.w.span-1);
      z.span=Math.max(Math.min(zMin(k),CD.length),Math.min(CD.length,pinch.w.span*pinch.d/d));z.end=anchor+(1-pinch.f)*(z.span-1);sched(k)}
    else{const r=svg.getBoundingClientRect(),g=geo();const dx=(ev.clientX-last)*g.W/r.width/g.w;last=ev.clientX;if(dx)panBy(k,dx)}});
  const up=ev=>{pts.delete(ev.pointerId);if(pts.size<2)pinch=null;if(pts.size)last=[...pts.values()][0]};
  svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',up);
}
function xTicks(start,end,W,l,r){const nx=Math.max(2,Math.floor((W-l-r)/80));const out=[];for(let k=0;k<=nx;k++)out.push(Math.round(start+(end-start)*k/nx));return out}

/* ---------------- 끝수 이평 크로스 ---------------- */
let focusEnd=null;
function renderTrend(){
  const win=clampInt('trwin',1,100,3),cols=focusEnd!=null?1:+$('trsize').value,mas=MA.trend,S=mas[0],L=mas[1];
  $('trends').style.setProperty('--cols',cols);
  $('trlegend').innerHTML=`<span><span class="sw" style="background:var(--mute)"></span>${win===1?'회차별 출현 수':win+'회 누적 출현 수'}(점선)</span>`+mas.map((p,i)=>`<span><span class="sw" style="background:${maColor('trend',i)}"></span>${p}이평</span>`).join('')+(mas.length>=2?`<span>▲ 골든크로스 · ▼ 데드크로스 (${S}·${L}이평)</span>`:'');
  const ec=endCounts(CD),n=CD.length,{start,end}=zwin('trend');
  const box=$('trends');
  if(box.children.length!==10)box.innerHTML=Array.from({length:10},(_,e)=>`<div class="tcard" data-e="${e}"><div class="h"><b></b><span></span><button type="button" class="big" data-big="${e}">크게 보기</button></div><svg class="zoomable"></svg></div>`).join('');
  [...box.children].forEach((c,e)=>{c.hidden=focusEnd!=null&&focusEnd!==e;c.querySelector('.big').textContent=focusEnd===e?'10개 모두 보기':'크게 보기'});
  const H=focusEnd!=null?Math.max(360,Math.min(560,Math.round(innerHeight*0.6))):cols===1?320:cols===2?240:170,m={l:28,r:10,t:12,b:22};
  [...box.children].forEach((card,e)=>{
    if(card.hidden)return;
    const v=rollSum(ec.map(c=>c[e]),win),lines=mas.map(p=>sma(v,p)),a=lines[0]||[],b=lines[1]||[];
    const cross=i=>{if(mas.length<2||i<1)return null;const a0=a[i-1],b0=b[i-1],a1=a[i],b1=b[i];if([a0,b0,a1,b1].some(x=>x==null))return null;return a0<=b0&&a1>b1?'g':a0>=b0&&a1<b1?'d':null};
    let lastC=null;for(let i=n-1;i>0&&!lastC;i--){const t=cross(i);if(t)lastC={i,t}}
    card.querySelector('b').textContent=`${e}끝 (${Array.from({length:45},(_,i)=>i+1).filter(x=>x%10===e).join('·')})`;
    const st=card.querySelector('span');
    if(mas.length>=2){const aN=a[n-1],bN=b[n-1];st.className=aN>bN?'g':aN<bN?'d':'';
      st.textContent=(aN>bN?`${S}이평 > ${L}이평`:aN<bN?`${S}이평 < ${L}이평`:'두 이평 같음')+(lastC?` · 마지막 ${lastC.t==='g'?'골든':'데드'}크로스 ${CD[lastC.i].n}회`:'')}
    else{st.className='';st.textContent=''}
    const svg=card.querySelector('svg'),W=Math.max(svg.clientWidth||card.clientWidth-20,240);
    let ymax=1;for(let i=start;i<=end;i++){if(v[i]>ymax)ymax=v[i];for(const Ln of lines)if(Ln[i]>ymax)ymax=Ln[i]}
    const T=ticks(0,ymax,cols===1?5:3),X=i=>m.l+(i-start)/Math.max(1,end-start)*(W-m.l-m.r),Y=t=>H-m.b-(t/T.hi)*(H-m.t-m.b);
    let s=T.out.map(t=>`<line class="gridl" x1="${m.l}" x2="${W-m.r}" y1="${Y(t)}" y2="${Y(t)}"/><text x="${m.l-4}" y="${Y(t)+4}" text-anchor="end">${t}</text>`).join('');
    const xt=xTicks(start,end,W,m.l,m.r);xt.forEach((i,k)=>{s+=`<text x="${X(i)}" y="${H-4}" text-anchor="${k===0?'start':k===xt.length-1?'end':'middle'}">${CD[i].n}회</text>`});
    const idx=[];for(let i=start;i<=end;i++)idx.push(i);
    s+=`<path d="${path(idx.map(i=>[X(i),v[i]==null?null:Y(v[i])]))}" fill="none" stroke="var(--mute)" stroke-width="1" stroke-dasharray="3 3"/>`;
    if(end-start<=220)s+=idx.filter(i=>v[i]!=null).map(i=>`<circle cx="${X(i).toFixed(1)}" cy="${Y(v[i]).toFixed(1)}" r="${cols===1?2.4:1.8}" fill="var(--mute)"/>`).join('');
    lines.forEach((Ln,j)=>{s+=`<path d="${path(idx.map(i=>[X(i),Ln[i]==null?null:Y(Ln[i])]))}" fill="none" stroke="${maColor('trend',j)}" stroke-width="${j<2?2:1.5}"/>`});
    for(const i of idx){const t=cross(i);if(t)s+=`<text x="${X(i)}" y="${t==='g'?Y(a[i])-6:Y(a[i])+13}" text-anchor="middle" style="fill:${maColor('trend',t==='g'?0:1)};font-size:${cols===1?13:11}px">${t==='g'?'▲':'▼'}</text>`}
    s+=`<line class="hair" y1="${m.t}" y2="${H-m.b}" stroke="var(--ink)" opacity="0"/>`;
    svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('height',H);svg.innerHTML=s;
    const hair=svg.querySelector('.hair');
    attachZoom(svg,'trend',()=>({l:m.l,w:W-m.l-m.r,W}));
    svg.onpointermove=ev=>{if(ev.buttons)return hideTip();const r=svg.getBoundingClientRect(),px=(ev.clientX-r.left)*W/r.width;const i=Math.max(start,Math.min(end,Math.round(start+(px-m.l)/(W-m.l-m.r)*(end-start))));
      hair.setAttribute('x1',X(i));hair.setAttribute('x2',X(i));hair.setAttribute('opacity',.4);const t=cross(i);
      showTip(ev,`${CD[i].n}회 · ${win===1?'출현':win+'회 누적'} ${v[i]??'—'}`+mas.map((p,j)=>` · ${p}이평 ${lines[j][i]==null?'—':lines[j][i].toFixed(2)}`).join('')+(t?(t==='g'?' · 골든크로스':' · 데드크로스'):''))};
    svg.onpointerleave=()=>{hideTip();hair.setAttribute('opacity',0)};
  });
}

/* ---------------- 끝수 주식차트 ---------------- */
function endSeries(ec,e){const E=6*KEND[e]/45;let cum=0;return ec.map((c,i)=>{cum+=c[e]-E;return{n:CD[i].n,c:c[e],v:cum}})}
function drawCandle(){
  const e=+$('cend').value,unit=clampInt('cunit',1,100,5),E=6*KEND[e]/45;
  const ec=endCounts(CD),all=endSeries(ec,e),{start,end}=zwin('candle');
  const ma=k=>all.map((p,i)=>{if(i<k-1)return null;let s=0;for(let j=i-k+1;j<=i;j++)s+=all[j].v;return s/k});
  const lines=MA.candle.map((p,i)=>[ma(p),maColor('candle',i),p]);
  $('clegend').innerHTML=`<span><span class="sw" style="background:var(--up)"></span>양봉(기대보다 많이)</span><span><span class="sw" style="background:var(--dn)"></span>음봉(덜)</span>`+lines.map(L=>`<span><span class="sw" style="background:${L[1]}"></span>${L[2]}회 이평</span>`).join('')+`<span><span class="sw" style="background:var(--mute)"></span>거래량 기대선</span>`+($('ston').checked?`<span><span class="sw" style="background:var(--stk)"></span>%K</span><span><span class="sw" style="background:var(--std)"></span>%D(점선)</span>`:'');
  const first0=(end+1)%unit,allc=[];
  for(let i=first0;i+unit-1<=end;i+=unit){const open=i===0?0:all[i-1].v,seg=all.slice(i,i+unit),vals=[open,...seg.map(p=>p.v)];
    allc.push({from:seg[0].n,to:seg[seg.length-1].n,o:open,c:seg[seg.length-1].v,h:Math.max(...vals),l:Math.min(...vals),vol:seg.reduce((a,p)=>a+p.c,0),idx:i+unit-1,i0:i})}
  // 슬로우 스토캐스틱: fast %K(n) → slow %K = SMA(m) → slow %D = SMA(t)
  const stOn=$('ston').checked,sn=clampInt('stn',2,100,5),sm=clampInt('stm',1,50,3),stt=clampInt('stt',1,50,3);
  const fk=allc.map((c,j)=>{if(j<sn-1)return null;let hh=-1e9,ll=1e9;for(let q=j-sn+1;q<=j;q++){hh=Math.max(hh,allc[q].h);ll=Math.min(ll,allc[q].l)}return hh-ll>1e-9?(c.c-ll)/(hh-ll)*100:50});
  const sK=sma(fk,sm),sD=sma(sK,stt);allc.forEach((c,j)=>{c.k=sK[j];c.d=sD[j]});
  const cs=allc.filter(c=>c.i0>=start);
  const svg=$('cchart').querySelector('svg'),W=Math.max($('cchart').clientWidth,280),H0=Math.max(380,Math.min(560,Math.round(W*0.5))),stH=stOn?Math.round(H0*0.24):0,H=H0+(stOn?stH+28:0),m={l:40,r:10,t:8,b:22},volH=Math.round(H0*0.22),gap=14,stB=H-m.b,stT=stB-stH,volB=stOn?stT-28:H-m.b,priceB=volB-volH-gap;
  attachZoom(svg,'candle',()=>({l:m.l,w:W-m.l-m.r,W}));
  if(!cs.length){svg.setAttribute('viewBox',`0 0 ${W} 60`);svg.setAttribute('height',60);svg.innerHTML=`<text x="${W/2}" y="30" text-anchor="middle">보는 기간을 봉 단위보다 길게 해 주세요.</text>`;return}
  let lo=Math.min(...cs.map(c=>c.l)),hi=Math.max(...cs.map(c=>c.h));
  for(const L of lines)for(const c of cs){const v=L[0][c.idx];if(v!=null){lo=Math.min(lo,v);hi=Math.max(hi,v)}}
  const T=ticks(lo,hi,5),Y=v=>priceB-(v-T.lo)/(T.hi-T.lo||1)*(priceB-m.t);
  const vmax=Math.max(...cs.map(c=>c.vol),E*unit)*1.1,YV=v=>volB-v/vmax*volH,YS=v=>stB-v/100*stH;
  const step=(W-m.l-m.r)/cs.length,bw=Math.max(1,step*0.75),X=i=>m.l+i*step+(step-bw)/2,CX=i=>X(i)+bw/2;
  let s=T.out.map(t=>`<line class="gridl" x1="${m.l}" x2="${W-m.r}" y1="${Y(t)}" y2="${Y(t)}"/><text x="${m.l-4}" y="${Y(t)+4}" text-anchor="end">${+t.toFixed(2)}</text>`).join('');
  const VT=ticks(0,vmax,2);s+=VT.out.filter(t=>t<=vmax).map(t=>`<line class="gridl" x1="${m.l}" x2="${W-m.r}" y1="${YV(t)}" y2="${YV(t)}"/><text x="${m.l-4}" y="${YV(t)+4}" text-anchor="end">${t}</text>`).join('');
  if(T.lo<0&&T.hi>0)s+=`<line x1="${m.l}" x2="${W-m.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--mute)"/>`;
  const every=Math.ceil(cs.length/Math.max(1,Math.floor((W-m.l)/56)));
  if(stOn){s+=[0,20,50,80,100].map(t=>`<line class="gridl" x1="${m.l}" x2="${W-m.r}" y1="${YS(t)}" y2="${YS(t)}" ${t===20||t===80?'stroke-dasharray="4 3"':''}/><text x="${m.l-4}" y="${YS(t)+4}" text-anchor="end">${t}</text>`).join('');
    s+=`<text x="${m.l+4}" y="${stT-8}" style="font-size:12px">슬로우 스토캐스틱 ${sn}-${sm}-${stt}</text>`;
    s+=`<path d="${path(cs.map((c,i)=>[CX(i),c.k==null?null:YS(c.k)]))}" fill="none" stroke="var(--stk)" stroke-width="1.6"/><path d="${path(cs.map((c,i)=>[CX(i),c.d==null?null:YS(c.d)]))}" fill="none" stroke="var(--std)" stroke-width="1.6" stroke-dasharray="5 3"/>`}
  cs.forEach((c,i)=>{if((cs.length-1-i)%every===0)s+=`<text x="${CX(i)}" y="${H-6}" text-anchor="middle">${c.to}회</text>`;
    const k=c.c>=c.o?'var(--up)':'var(--dn)';
    s+=`<line x1="${CX(i)}" x2="${CX(i)}" y1="${Y(c.h)}" y2="${Y(c.l)}" stroke="${k}"/><rect x="${X(i)}" width="${bw}" y="${Y(Math.max(c.o,c.c))}" height="${Math.max(1,Math.abs(Y(c.o)-Y(c.c)))}" fill="${k}"/>`;
    s+=`<rect x="${X(i)}" width="${bw}" y="${YV(c.vol)}" height="${YV(0)-YV(c.vol)}" fill="${k}" opacity=".55"/>`});
  for(const L of lines)s+=`<path d="${path(cs.map((c,i)=>[CX(i),L[0][c.idx]==null?null:Y(L[0][c.idx])]))}" fill="none" stroke="${L[1]}" stroke-width="1.5"/>`;
  s+=`<line x1="${m.l}" x2="${W-m.r}" y1="${YV(E*unit)}" y2="${YV(E*unit)}" stroke="var(--mute)" stroke-dasharray="4 3" stroke-width="1.5"/>`;
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('height',H);svg.innerHTML=s;
  svg.onpointermove=ev=>{if(ev.buttons)return hideTip();const r=svg.getBoundingClientRect(),px=(ev.clientX-r.left)*W/r.width,i=Math.max(0,Math.min(cs.length-1,Math.floor((px-m.l)/step))),c=cs[i];
    showTip(ev,`${c.from===c.to?c.to+'회':c.from+'~'+c.to+'회'} · 시가 ${f2(c.o)} 종가 ${f2(c.c)} 고가 ${f2(c.h)} 저가 ${f2(c.l)} · 출현 ${c.vol}개 (기대 ${(E*unit).toFixed(2)})`+lines.map(L=>L[0][c.idx]==null?'':` · ${L[2]}이평 ${f2(L[0][c.idx])}`).join('')+(stOn&&c.k!=null?` · %K ${c.k.toFixed(0)}`+(c.d!=null?` %D ${c.d.toFixed(0)}`:''):''))};
  svg.onpointerleave=hideTip;
}
function renderCandle(){
  const e=+$('cend').value;drawCandle();
  const ec=endCounts(CD);
  // minis
  const ser=Array.from({length:10},(_,k)=>endSeries(ec,k));
  const mlo=Math.min(...ser.flat().map(p=>p.v)),mhi=Math.max(...ser.flat().map(p=>p.v));
  const mb=$('minis');
  if(mb.children.length!==10)mb.innerHTML=Array.from({length:10},(_,k)=>`<div class="mini" tabindex="0" role="button" data-e="${k}"><div class="h"><b>${k}끝</b><span></span></div><svg></svg></div>`).join('');
  [...mb.children].forEach((card,k)=>{const sv=card.querySelector('svg'),w=Math.max(sv.clientWidth||130,100),sr=ser[k];
    card.classList.toggle('on',k===e);card.querySelector('span').textContent='누적 '+(sr[sr.length-1].v>=0?'+':'')+sr[sr.length-1].v.toFixed(1);
    const y=v=>42-(v-mlo)/(mhi-mlo||1)*40,x=i=>i/(sr.length-1)*w;
    let d='';const st=Math.max(1,Math.floor(sr.length/200));for(let i=0;i<sr.length;i+=st)d+=(i?'L':'M')+x(i).toFixed(1)+','+y(sr[i].v).toFixed(1);
    sv.setAttribute('viewBox',`0 0 ${w} 44`);sv.setAttribute('height',44);
    sv.innerHTML=`<line x1="0" x2="${w}" y1="${y(0)}" y2="${y(0)}" stroke="var(--line)"/><path d="${d}" fill="none" stroke="${sr[sr.length-1].v>=0?'var(--up)':'var(--dn)'}" stroke-width="1.5"/>`});
  // table
  const n=CD.length;
  $('etable').innerHTML=Array.from({length:10},(_,k)=>{const Ek=6*KEND[k]/45,tot=ec.reduce((a,c)=>a+c[k],0),r20=ec.slice(-20).reduce((a,c)=>a+c[k],0);
    let gap=0;for(let i=n-1;i>=0&&!ec[i][k];i--)gap++;const exs=tot-Ek*n;
    return `<tr><td>${k}끝</td><td>${Array.from({length:45},(_,i)=>i+1).filter(x=>x%10===k).join('·')}</td><td>${tot}</td><td>${(Ek*n).toFixed(1)}</td><td class="${exs>=0?'pos':'neg'}">${f2(exs)}</td><td>${r20}</td><td>${(Ek*20).toFixed(1)}</td><td>${gap}</td></tr>`}).join('');
  applySort($('etable').closest('table'));
}

/* ---------------- 데이터 ---------------- */
function renderData(){
  $('addtitle').textContent=`새 회차 추가 (${N+1}회)`;
  $('recent').innerHTML=draws.slice(-10).reverse().map(d=>`<li><span class="n">${d.n}회</span>${d.nums.map(x=>ball(x)).join('')}<span class="plus">+</span>${ball(d.b)}</li>`).join('');
}

/* ---------------- 출현 분포 6파트 ---------------- */
const PNAME=['파트1 (가장 적게)','파트2','파트3','파트4','파트5','파트6 (가장 많이)'];
const PCOL=['#2f6fd6','#6f9be0','#a9bfe6','#f0b0a8','#e47a6e','#d64545'];
// cnt[1..45] → {part[1..45] (0~5), mu, sd, cuts}
function partsOf(cnt,mode){
  const v=[];for(let x=1;x<=45;x++)v.push(cnt[x]);
  const mu=v.reduce((a,b)=>a+b,0)/45,sd=Math.sqrt(v.reduce((a,b)=>a+(b-mu)**2,0)/45)||1,part=[];
  if(mode==='q'){const ord=Array.from({length:45},(_,i)=>i+1).sort((p,q)=>cnt[p]-cnt[q]||p-q);ord.forEach((x,r)=>part[x]=Math.min(5,Math.floor(r*6/45)));
    const cuts=[];for(let p=1;p<6;p++){const lo=Math.max(...ord.filter(x=>part[x]===p-1).map(x=>cnt[x])),hi=Math.min(...ord.filter(x=>part[x]===p).map(x=>cnt[x]));cuts.push((lo+hi)/2)}
    return{part,mu,sd,cuts}}
  const cuts=[-2,-1,0,1,2].map(k=>mu+k*sd);
  for(let x=1;x<=45;x++){const c=cnt[x];part[x]=c<cuts[0]?0:c<cuts[1]?1:c<cuts[2]?2:c<cuts[3]?3:c<cuts[4]?4:5}
  return{part,mu,sd,cuts};
}
// 분포 기준 회차(고정): 그 회차까지 누적으로 파트 소속을 정함. len = 쓸 수 있는 회차 수
function baseIdx(len){const v=parseInt($('pbase').value,10);return isNaN(v)?Math.max(30,len-30):Math.max(30,Math.min(len,v))}
// draws[0..base-1]로 파트를 정하고, base+1 ~ end 회차의 파트별 출현 수를 셈
function partTrack(base,end,mode){
  if(base>=end)return null;
  const cnt=Array(46).fill(0);for(let i=0;i<base;i++)for(const x of draws[i].nums)cnt[x]++;
  const{part}=partsOf(cnt,mode||$('dmode').value),k=Array(6).fill(0);for(let x=1;x<=45;x++)k[part[x]]++;
  const rows=[];for(let i=base;i<end;i++){const c=Array(6).fill(0);for(const x of draws[i].nums)c[part[x]]++;rows.push({n:draws[i].n,c})}
  const streak=Array(6).fill(0);for(let p=0;p<6;p++){for(let i=rows.length-1;i>=0&&rows[i].c[p]===0;i--)streak[p]++}
  return{part,k,rows,streak,base};
}
function renderTrack(){
  const end=CD.length,base=baseIdx(end),T=partTrack(base,end,distMode),rn=clampInt('ptn',5,200,20);
  $('pbase').placeholder=`${Math.max(30,end-30)} (자동)`;
  if(!T){$('ptsum').innerHTML='';$('pttab').innerHTML=`<tr><td colspan="8">분포 기준 회차를 ${end}회보다 앞으로 잡아 주세요.</td></tr>`;return}
  const nx=ASOF==null?null:draws[ASOF];
  const acc=clampInt('ptacc',1,50,1);
  // 누적 N회: 각 행 = 그 회차 포함 직전 N회 합 (파트 소속은 고정이라 기준 이전 회차도 같은 소속으로 셈)
  const one=i=>{const c=Array(6).fill(0);for(const x of draws[i].nums)c[T.part[x]]++;return c};
  if(acc>1)T.rows=T.rows.map((r,j)=>{const i=T.base+j,c=Array(6).fill(0);for(let q=Math.max(0,i-acc+1);q<=i;q++){const o=one(q);for(let p=0;p<6;p++)c[p]+=o[p]}return{n:r.n,c,raw:r.c}});
  const recent=T.rows.slice(-rn),ex=p=>T.k[p]*6/45;
  $('ptinfo').textContent=`파트 소속은 ${T.base}회까지 누적으로 고정했고, ${T.base+1}~${end}회(${T.rows.length}회)의 출현을 셉니다.`;
  $('ptsum').innerHTML=PNAME.map((nm,p)=>{const got=recent.reduce((a,r)=>a+(r.raw?r.raw[p]:r.c[p]),0),e=ex(p)*recent.length,st=T.streak[p],hot=st>=2&&ex(p)>=0.5;
    const nh=nx?(()=>{let c=0;for(const x of nx.nums)if(T.part[x]===p)c++;return c})():null;
    return `<div class="pcard${hot?' alert':''}" style="--pc:${PCOL[p]}"><div class="h"><b>${nm}</b><span>${T.k[p]}개 번호 · 회당 기대 ${ex(p).toFixed(2)}개</span></div>
    <div class="big2"><b>${st}</b>회 연속 미출현</div>
    ${acc>1?(()=>{const lr=T.rows[T.rows.length-1],v=lr.c[p],ea=ex(p)*acc;return `<div class="note">최근 ${acc}회 누적 ${v}개 / 기대 ${ea.toFixed(1)}개 (${v>=ea?'+':''}${(v-ea).toFixed(1)})</div>`})():`<div class="note">최근 ${recent.length}회 출현 ${got}개 / 기대 ${e.toFixed(1)}개 (${got>=e?'+':''}${(got-e).toFixed(1)})</div>`}
    ${nh!=null?`<div class="note">다음 ${nx.n}회: <b>${nh}개</b> 출현</div>`:''}</div>`}).join('');
  const ord=recent.slice().reverse();
  $('pthead').innerHTML=`<tr><th>${acc>1?`회차 (직전 ${acc}회 합)`:'회차'}</th>${PNAME.map((_,p)=>`<th>파트${p+1}<small>기대 ${(ex(p)*acc).toFixed(1)}</small></th>`).join('')}<th>당첨번호</th></tr>`;
  $('pttab').innerHTML=ord.map(r=>`<tr><td>${acc>1?`${Math.max(1,r.n-acc+1)}~${r.n}회`:r.n+'회'}</td>${r.c.map((v,p)=>{const e=ex(p)*acc;return `<td class="${v===0?(e>=0.5?'z0 strong':'z0'):''}" style="${v?`background:color-mix(in srgb,${PCOL[p]} ${Math.min(90,Math.round(v/Math.max(e,0.3)*35))}%,transparent)`:''}">${v}</td>`}).join('')}<td>${draws[r.n-1].nums.join(' ')}</td></tr>`).join('');
  applySort($('pttab').closest('table'));
}
let distMode=LS.get('lotto-distmode','z');
document.querySelectorAll('#v-dist .subtab').forEach(b=>b.addEventListener('click',()=>{distMode=b.dataset.m;LS.set('lotto-distmode',distMode);render()}));
function renderDist(){
  document.querySelectorAll('#v-dist .subtab').forEach(b=>{const on=b.dataset.m===distMode;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)});
  $('dmdesc').textContent=distMode==='z'?'평균과 표준편차로 -2σ, -1σ, 평균, +1σ, +2σ에서 잘라 6파트로 나눕니다. 가운데 파트에 번호가 몰리고 양 끝 파트는 번호가 적습니다.':'출현 횟수 순으로 줄 세워 7~8개씩 6파트로 나눕니다. 파트마다 번호 수가 비슷해서 파트끼리 비교하기 쉽습니다.';
  const mode=distMode,cnt=Array(46).fill(0);for(const d of CD)for(const x of d.nums)cnt[x]++;
  const{part,mu,sd,cuts}=partsOf(cnt,mode),nx=ASOF==null?null:draws[ASOF],nset=new Set(nx?nx.nums:[]);
  $('dsum').textContent=`${CD.length}회까지 번호당 평균 ${mu.toFixed(1)}회, 표준편차 ${sd.toFixed(1)}회 · 최소 ${Math.min(...cnt.slice(1))}회, 최대 ${Math.max(...cnt.slice(1))}회`;
  // 히스토그램 + 정규곡선
  const svg=$('dchart'),W=Math.max(svg.clientWidth||600,280),H=280,m={l:34,r:12,t:14,b:26};
  const lo=Math.min(...cnt.slice(1),mu-3*sd),hi=Math.max(...cnt.slice(1),mu+3*sd);
  const bw=Math.max(1,Math.round(sd/2)),b0=Math.floor(lo/bw)*bw,nb=Math.ceil((hi-b0+1)/bw);
  const bins=Array(nb).fill(0).map(()=>[]);for(let x=1;x<=45;x++)bins[Math.min(nb-1,Math.floor((cnt[x]-b0)/bw))].push(x);
  const pdf=t=>45*bw/(sd*Math.sqrt(2*Math.PI))*Math.exp(-(((t-mu)/sd)**2)/2);
  const ymax=Math.max(...bins.map(b=>b.length),pdf(mu))*1.15,X=t=>m.l+(t-b0)/(nb*bw)*(W-m.l-m.r),Y=v=>H-m.b-v/ymax*(H-m.t-m.b);
  const T=ticks(0,ymax,4);let s=T.out.filter(t=>t<=ymax).map(t=>`<line class="gridl" x1="${m.l}" x2="${W-m.r}" y1="${Y(t)}" y2="${Y(t)}"/><text x="${m.l-4}" y="${Y(t)+4}" text-anchor="end">${t}</text>`).join('');
  bins.forEach((b,i)=>{if(!b.length)return;const t0=b0+i*bw,pc=PCOL[part[b[0]]];
    s+=`<rect x="${X(t0)+1}" width="${Math.max(1,X(t0+bw)-X(t0)-2)}" y="${Y(b.length)}" height="${Y(0)-Y(b.length)}" fill="${pc}" opacity=".85"><title>${t0}~${t0+bw-1}회: ${b.join(', ')}</title></rect>`});
  const XT=ticks(b0,b0+nb*bw,Math.max(3,Math.floor(W/90)));s+=XT.out.map(t=>`<text x="${X(t)}" y="${H-6}" text-anchor="middle">${t}회</text>`).join('');
  let d='';for(let k=0;k<=120;k++){const t=b0+k/120*nb*bw;d+=(k?'L':'M')+X(t).toFixed(1)+','+Y(pdf(t)).toFixed(1)}
  s+=`<path d="${d}" fill="none" stroke="var(--ink)" stroke-width="1.8"/>`;
  cuts.forEach((c,i)=>{s+=`<line x1="${X(c)}" x2="${X(c)}" y1="${m.t}" y2="${H-m.b}" stroke="var(--ink)" stroke-dasharray="4 3" opacity=".6"/>`+(mode==='z'?`<text x="${X(c)}" y="${m.t-2}" text-anchor="middle">${['-2σ','-1σ','평균','+1σ','+2σ'][i]}</text>`:'')});
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('height',H);svg.innerHTML=s;
  // 파트별 번호
  $('dparts').innerHTML=PNAME.map((nm,p)=>{const xs=[];for(let x=1;x<=45;x++)if(part[x]===p)xs.push(x);xs.sort((a,b)=>cnt[b]-cnt[a]||a-b);
    const rng=xs.length?`${Math.min(...xs.map(x=>cnt[x]))}~${Math.max(...xs.map(x=>cnt[x]))}회`:'';
    const hit=xs.filter(x=>nset.has(x)).length;
    return `<div class="pcard" style="--pc:${PCOL[p]}"><div class="h"><b>${nm}</b><span>${xs.length}개 · ${rng}</span></div><div class="balls">${xs.map(x=>`<span class="pb${nset.has(x)?' hit':''}">${ball(x)}<small>${cnt[x]}</small></span>`).join('')||'<span class="note">해당 번호 없음</span>'}</div>${nx?`<div class="note">다음 ${nx.n}회 당첨번호 ${hit}개</div>`:''}</div>`}).join('');
  renderTrack();
}

/* ---------------- 동반 출현 (짝꿍 · 안짝꿍) ---------------- */
function pairCounts(D){const pc=new Uint16Array(46*46);for(const d of D){const c=d.nums;for(let i=0;i<6;i++)for(let j=i+1;j<6;j++){pc[c[i]*46+c[j]]++;pc[c[j]*46+c[i]]++}}return pc}
let pairSel=LS.get('lotto-pairsel',11);
function renderPair(){
  const pc=pairCounts(CD),nx=ASOF==null?null:draws[ASOF],nset=new Set(nx?nx.nums:[]),topN=clampInt('ptop',3,44,10);
  let sum=0,mx=0,mn=1e9;for(let i=1;i<=45;i++)for(let j=i+1;j<=45;j++){const v=pc[i*46+j];sum+=v;mx=Math.max(mx,v);mn=Math.min(mn,v)}
  const mu=sum/990;
  $('psum').textContent=`${CD.length}회까지 두 번호가 같은 회차에 함께 나온 횟수: 평균 ${mu.toFixed(1)}회, 최소 ${mn}회, 최대 ${mx}회`;
  $('ppick').innerHTML=Array.from({length:45},(_,i)=>i+1).map(x=>`<button type="button" class="pbtn${x===pairSel?' on':''}" data-p="${x}" aria-pressed="${x===pairSel}">${ball(x)}</button>`).join('');
  const others=Array.from({length:45},(_,i)=>i+1).filter(x=>x!==pairSel).map(x=>({x,v:pc[pairSel*46+x]}));
  const hi=[...others].sort((a,b)=>b.v-a.v||a.x-b.x).slice(0,topN),lo=[...others].sort((a,b)=>a.v-b.v||a.x-b.x).slice(0,topN);
  const row=(o,k)=>`<li class="${nset.has(o.x)&&nset.has(pairSel)?'hit':''}"><span class="rk">${k+1}</span>${ball(o.x)}<span class="pbar"><i style="width:${(o.v/mx*100).toFixed(1)}%"></i></span><b>${o.v}회</b></li>`;
  $('phead').textContent=`${pairSel}번의 짝꿍과 안짝꿍`;
  $('phi').innerHTML=hi.map(row).join('');$('plo').innerHTML=lo.map(row).join('');
  $('pnote').textContent=nx?(nset.has(pairSel)?`다음 ${nx.n}회에 ${pairSel}번이 나왔고, 함께 나온 번호는 굵은 테두리로 표시했습니다.`:`다음 ${nx.n}회에는 ${pairSel}번이 나오지 않았습니다.`):'';
  // 전체 번호 짝꿍·안짝꿍 표
  const tn=clampInt('ptab',1,10,5),grp=(arr,cls)=>`<td class="${cls}" data-v="${arr[0].v}"><span class="pgrp">${arr.map(o=>`<span class="pcell" title="함께 ${o.v}회">${ball(o.x)}</span>`).join('')}</span></td>`;
  $('pallhead').innerHTML=`<tr><th>번호</th><th class="up">짝꿍 (함께 많이 나온 순)</th><th class="dn">안짝꿍 (함께 적게 나온 순)</th></tr>`;
  let rows='';for(let x=1;x<=45;x++){const o=[];for(let y=1;y<=45;y++)if(y!==x)o.push({x:y,v:pc[x*46+y]});
    const hi2=[...o].sort((a,b)=>b.v-a.v||a.x-b.x).slice(0,tn),lo2=[...o].sort((a,b)=>a.v-b.v||a.x-b.x).slice(0,tn);
    rows+=`<tr data-r="${x}" class="${x===pairSel?'sel':''}"><td data-v="${x}">${ball(x)}</td>${grp(hi2,'gup')}${grp(lo2,'gdn')}</tr>`}
  $('pall').innerHTML=rows;applySort($('pall').closest('table'));
}
$('pall').addEventListener('click',e=>{const tr=e.target.closest('tr[data-r]');if(!tr)return;const b=e.target.closest('.pcell');pairSel=b?+b.querySelector('.ball').textContent:+tr.dataset.r;LS.set('lotto-pairsel',pairSel);renderPair()});
$('ppick').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(!b)return;pairSel=+b.dataset.p;LS.set('lotto-pairsel',pairSel);renderPair()});

/* ---------------- 표 열 제목 눌러 정렬 ---------------- */
const SORT={};
const cellNum=td=>{if(td.dataset.v!=null)return +td.dataset.v;const m=td.textContent.replace(/,/g,'').match(/-?\d+(\.\d+)?/g);return m?parseFloat(m[m.length-1]):-Infinity};
function applySort(tbl){const st=SORT[tbl.id],ths=tbl.tHead?.rows[0]?.cells;if(!ths)return;
  [...ths].forEach((th,i)=>{th.classList.add('sortable');th.dataset.ar=st&&st.col===i?(st.dir>0?'▲':'▼'):'';th.setAttribute('aria-sort',st&&st.col===i?(st.dir>0?'ascending':'descending'):'none')});
  if(!st)return;const tb=tbl.tBodies[0],rows=[...tb.rows];rows.sort((x,y)=>(cellNum(x.cells[st.col])-cellNum(y.cells[st.col]))*st.dir);rows.forEach(r=>tb.appendChild(r))}
document.addEventListener('click',e=>{const th=e.target.closest('th');if(!th)return;const tbl=th.closest('table.sortt');if(!tbl)return;const i=th.cellIndex,st=SORT[tbl.id];
  SORT[tbl.id]={col:i,dir:st&&st.col===i?-st.dir:(i===0?1:-1)};applySort(tbl)});

/* ---------------- 화면 전환 ---------------- */
const VIEWS=['trend','candle','dist','pair','ex','cand','mate','cond','pick','my','data'];
const ANV=['trend','candle','dist','pair'],PICKV=['ex','cand','mate','cond','pick'],STEPS=['trend','ex','cand','mate','cond','pick','my'];
let view='trend';
// 단계 이동 버튼
VIEWS.filter(v=>v!=='data').forEach(v=>{const si=ANV.includes(v)?0:STEPS.indexOf(v),el=$('v-'+v),nav=document.createElement('div');nav.className='stepnav';
  const names=['1 분석 및 참고','2 제외수','3 후보 점수','4 짝꿍','5 조합 조건','6 추천 조합','7 나의 선택'];
  nav.innerHTML=(si>0?`<a href="#${STEPS[si-1]}">◀ ${names[si-1]}</a>`:'')+(si<6?`<a class="next" href="#${STEPS[si+1]}">다음: ${names[si+1]} ▶</a>`:'');el.appendChild(nav)});
function render(){
  $('status').textContent=`${N}회까지 당첨번호 반영 · ${N+1}회 분석`+(N>baseLast?` (직접 추가 ${N-baseLast}회 포함)`:'');
  for(const v of VIEWS)$('v-'+v).hidden=v!==view;
  const an=ANV.includes(view);$('anav').hidden=!an;
  document.querySelectorAll('nav a').forEach(a=>{if(a.dataset.v===view||(an&&a.dataset.g==='an'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  document.querySelectorAll('#anav a').forEach(a=>{if(a.dataset.v===view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  if(view==='trend'||view==='candle'||view==='dist'||view==='pair')setCD();
  if(PICKV.includes(view))renderPick();else if(view==='trend')renderTrend();else if(view==='candle')renderCandle();else if(view==='dist')renderDist();else if(view==='pair')renderPair();else if(view==='my')renderMy();else renderData();
}
function route(){const h=location.hash.slice(1);view=VIEWS.includes(h)?h:'trend';render();scrollTo(0,0)}
addEventListener('hashchange',route);
let rw=0;const ro=new ResizeObserver(()=>{const w=document.body.clientWidth;if(w!==rw){rw=w;if(ANV.includes(view))render()}});ro.observe(document.body);

$('cend').innerHTML=Array.from({length:10},(_,k)=>`<option value="${k}">${k}끝 (${Array.from({length:45},(_,i)=>i+1).filter(x=>x%10===k).join('·')})</option>`).join('');
document.addEventListener('input',e=>{if(SET_IDS.includes(e.target.id)){if(e.target.id==='trrange')Z.trend=null;if(e.target.id==='crange'||e.target.id==='cunit')Z.candle=null;saveSettings();seed=s0;render()}});
document.addEventListener('change',e=>{const r=e.target.dataset?.r;if(r){ruleOn[r]=e.target.checked?1:0;LS.set('lotto-rules',ruleOn);seed=s0;render()}else if(SET_IDS.includes(e.target.id)&&e.target.tagName==='SELECT'){saveSettings();seed=s0;render()}});
$('grid').addEventListener('click',e=>{const b=e.target.closest('.cell');if(!b)return;const x=+b.dataset.x,m=manual[x];
  if(!m){if(Object.values(manual).filter(v=>v==='fix').length>=5)manual[x]='ex';else manual[x]='fix'}else if(m==='fix')manual[x]='ex';else delete manual[x];
  LS.set('lotto-manual',manual);seed=s0;render()});
$('minis').addEventListener('click',e=>{const c=e.target.closest('.mini');if(!c)return;$('cend').value=c.dataset.e;saveSettings();render()});
$('minis').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.target.closest('.mini')?.click()}});
$('trends').addEventListener('click',e=>{const b=e.target.closest('[data-big]');let k=null;
  if(b)k=+b.dataset.big;else{const sv=e.target.closest('svg');if(!sv||sv._moved)return;k=+sv.closest('.tcard').dataset.e}
  focusEnd=focusEnd===k?null:k;renderTrend();$('trends').scrollIntoView({block:'nearest'})});
document.querySelectorAll('#pmodebtn .subtab').forEach(b=>b.addEventListener('click',()=>{$('dmode').value=b.dataset.m;saveSettings();seed=s0;render()}));
$('clearman').onclick=()=>{manual={};LS.set('lotto-manual',manual);seed=s0;render()};
$('regen').onclick=()=>{seed=(Date.now()^Math.floor(Math.random()*1e9))>>>0;render()};
async function copyText(t){
  try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(t);return true}}catch(e){}
  try{const ta=document.createElement('textarea');ta.value=t;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;top:0;left:0;opacity:0;pointer-events:none';document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,t.length);const ok=document.execCommand('copy');ta.remove();return ok}catch(e){return false}
}
const gtxt=(g,i)=>String.fromCharCode(65+i)+' '+g.c.map(x=>String(x).padStart(2,'0')).join(' ');
function flash(btn,ok){const o=btn.dataset.lbl||(btn.dataset.lbl=btn.textContent);btn.textContent=ok?'복사됨 ✓':'복사 실패';btn.classList.toggle('done',ok);clearTimeout(btn._t);btn._t=setTimeout(()=>{btn.textContent=o;btn.classList.remove('done')},1800)}
$('copy').onclick=async()=>{if(!lastGames.length){flash($('copy'),false);return}
  const ok=await copyText(`${state.n}회 추천\n`+lastGames.map(gtxt).join('\n'));flash($('copy'),ok);
  if(!ok)$('gmsg').textContent='브라우저가 복사를 막았습니다. 번호를 마우스로 끌어 선택해 복사해 주세요.'};
$('games').addEventListener('click',e=>{const b=e.target.closest('[data-sv]');if(!b)return;const g=lastGames[+b.dataset.sv];if(!g)return;const on=myToggle(state.n,g.c,'추천');b.textContent=on?'담김 ✓':'담기';b.classList.toggle('done',on)});
$('games').addEventListener('click',async e=>{const b=e.target.closest('[data-cp]');if(!b)return;const i=+b.dataset.cp,g=lastGames[i];if(!g)return;flash(b,await copyText(gtxt(g,i)))});
const dmsg=(t,err)=>{$('dmsg').textContent=t;$('dmsg').className='msg'+(err?' err':'')};
function mergeDraws(list){
  let added=0,bad=0;const map=new Map(extra.map(d=>[d.n,d]));
  for(const d of list){if(!valid(d)){bad++;continue}const bd=base[d.n-1];if(bd&&bd.nums.join()===d.nums.join()&&bd.b===d.b)continue;const old=map.get(d.n);if(!old||old.nums.join()!==d.nums.join()||old.b!==d.b)added++;map.set(d.n,d)}
  extra=[...map.values()].sort((a,b)=>a.n-b.n);LS.set('lotto-extra',extra);
  build();seed=s0;render();
  const gap=extra.find(d=>d.n>N+1);
  return `${added}개 회차를 반영했습니다. 지금 ${N}회까지 사용합니다.`+(bad?` 잘못된 줄 ${bad}개는 건너뛰었습니다.`:'')+(gap?` ${N+1}회가 비어 있어 그 뒤 회차는 아직 쓰지 않습니다.`:'');
}
$('addbtn').onclick=()=>{const v=[1,2,3,4,5,6,7].map(i=>parseInt($('a'+i).value,10));const d={n:N+1,nums:v.slice(0,6).sort((a,b)=>a-b),b:v[6]};
  if(!valid(d)){dmsg('1~45 사이 서로 다른 번호 6개와 보너스 번호를 넣어 주세요.',true);return}
  dmsg(mergeDraws([d]));for(let i=1;i<=7;i++)$('a'+i).value=''};
function parseText(t){const out=[];for(const line of t.split(/\n+/)){const a=(line.match(/\d+/g)||[]).map(Number);if(a.length>=8)out.push({n:a[0],nums:a.slice(1,7).sort((x,y)=>x-y),b:a[7]})}return out}
$('pastebtn').onclick=()=>{const l=parseText($('paste').value);if(!l.length){dmsg('“회차 번호6개 보너스” 형식의 줄을 찾지 못했습니다.',true);return}dmsg(mergeDraws(l));$('paste').value=''};
$('undo').onclick=()=>{extra=[];LS.set('lotto-extra',extra);build();seed=s0;render();dmsg(`직접 추가한 회차를 지웠습니다. ${N}회까지 기본 데이터를 씁니다.`)};
function loadJS(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.appendChild(s)})}
async function loadXLSX(){if(window.XLSX)return;try{await loadJS('vendor/xlsx.full.min.js')}catch(e){try{await loadJS('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js')}catch(e2){throw new Error('엑셀 도구를 불러오지 못했습니다.')}}}
$('xfile').onchange=async e=>{const f=e.target.files[0];if(!f)return;dmsg('엑셀을 읽는 중…');
  try{await loadXLSX();const wb=XLSX.read(await f.arrayBuffer(),{type:'array'});
    const names=wb.SheetNames.includes('회차별당번')?['회차별당번']:wb.SheetNames;let best=[];
    for(const nm of names){const rows=XLSX.utils.sheet_to_json(wb.Sheets[nm],{header:1,raw:true}),l=[];
      for(const r of rows){const a=r.slice(0,8).map(Number);if(a.length===8&&a.every(Number.isInteger)&&a[0]>0){const d={n:a[0],nums:a.slice(1,7).sort((x,y)=>x-y),b:a[7]};if(valid(d))l.push(d)}}
      if(l.length>best.length)best=l}
    if(!best.length){dmsg('엑셀에서 “회차, 번호6개, 보너스” 줄을 찾지 못했습니다.',true);return}
    dmsg(`엑셀에서 ${best.length}개 회차를 읽었습니다. `+mergeDraws(best))}
  catch(err){dmsg(err.message||'엑셀을 읽지 못했습니다.',true)}finally{e.target.value=''}};

// 설치(PWA)
let deferred=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;$('install').hidden=false});
$('install').onclick=async()=>{if(!deferred)return;deferred.prompt();await deferred.userChoice.catch(()=>{});deferred=null;$('install').hidden=true};
if('serviceWorker' in navigator&&location.protocol==='https:'){
  // 새 버전이 올라오면 자동으로 받아서 한 번 새로고침
  const hadCtrl=!!navigator.serviceWorker.controller;let reloaded=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadCtrl&&!reloaded){reloaded=true;location.reload()}});
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{r.update();document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update()})}).catch(()=>{});
}

loadSettings();if(+$('crange').value===0)$('crange').value=300;renderMaList('trend');renderMaList('candle');build();route();

// 내 규칙 추가·삭제
(function(){
  const t=$('mrt');if(!t)return;
  const sync=()=>{const v=t.value;document.querySelectorAll('#mrform [data-for]').forEach(e=>{e.hidden=!e.dataset.for.split(' ').includes(v)})};
  t.addEventListener('change',e=>{e.stopPropagation();sync()});sync();
  $('mradd').onclick=()=>{
    const r={id:'u'+Date.now().toString(36),t:t.value};
    const iv=id=>Math.round(parseFloat($(id).value));
    if(r.t!=='list'){r.N=iv('mrn');if(!(r.N>=1&&r.N<=50)){$('mrmsg').textContent='N은 1~50 사이로 넣어 주세요.';return}}
    if(r.t==='pos'){r.k=iv('mrk');r.d=iv('mrd')||0;if(!(r.k>=1&&r.k<=7)){$('mrmsg').textContent='k는 1~6, 보너스는 7입니다.';return}}
    if(r.t==='draw')r.b=$('mrb').checked?1:0;
    if(r.t==='list'){r.list=[...new Set(($('mrl').value.match(/\d+/g)||[]).map(Number).filter(x=>x>=1&&x<=45))].sort((a,b)=>a-b);if(!r.list.length){$('mrmsg').textContent='1~45 번호를 쉼표로 넣어 주세요.';return}}
    const nm=$('mrname').value.trim();if(nm)r.name=nm.slice(0,40);
    myRules.push(r);LS.set('lotto-myrules',myRules);ruleOn[r.id]=1;LS.set('lotto-rules',ruleOn);
    $('mrname').value='';$('mrmsg').textContent=`‘${r.name||MYT[r.t].name(r)}’ 규칙을 추가했습니다.`;seed=s0;render()};
  $('rules').addEventListener('click',e=>{const b=e.target.closest('[data-del]');if(!b)return;const id=b.dataset.del;
    myRules=myRules.filter(r=>r.id!==id);delete ruleOn[id];LS.set('lotto-myrules',myRules);LS.set('lotto-rules',ruleOn);seed=s0;render()});
})();

/* ---------------- 7 나의 선택&조합 ---------------- */
function myKey(c){return[...c].sort((a,b)=>a-b).join(',')}
function mySaved(n,c){return my.some(e=>e.n===n&&myKey(e.nums)===myKey(c))}
function mySave(){LS.set('lotto-my',my)}
function myToggle(n,c,src){const k=myKey(c),i=my.findIndex(e=>e.n===n&&myKey(e.nums)===k);if(i>=0){my.splice(i,1);mySave();return false}
  my.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),n,nums:[...c].sort((a,b)=>a-b),src,t:Date.now(),...(P[n]?{seen:1}:{})});mySave();return true}
function grade(e){const w=P[e.n];if(!w)return null;const hit=e.nums.filter(x=>w.includes(x)),k=hit.length,bo=e.nums.includes(B[e.n]);
  const r=k===6?1:k===5&&bo?2:k===5?3:k===4?4:k===3?5:0;return{r,hit,bo}}
function myCheck(){ // 새로 발표된 회차 채점, 4등 이상이면 알림
  const wins=[];let ch=false;
  for(const e of my){if(e.seen||!P[e.n])continue;const g=grade(e);e.seen=1;ch=true;if(g.r&&g.r<=4)wins.push({e,g})}
  if(ch)mySave();
  if(!wins.length)return;
  const best=Math.min(...wins.map(w=>w.g.r)),msg=`${wins[0].e.n}회 ${PRIZE[best]} 당첨! 나의 선택에서 확인하세요.`;
  const bn=$('winbanner');bn.innerHTML=`🎉 ${msg} <a href="#my">보기</a> <button type="button" aria-label="닫기">✕</button>`;bn.hidden=false;
  bn.querySelector('button').onclick=()=>{bn.hidden=true};
  const vib=()=>{try{navigator.vibrate&&navigator.vibrate([400,150,400,150,600])}catch(e){}};vib();
  addEventListener('pointerdown',vib,{once:true}); // 브라우저가 첫 터치 뒤에만 진동을 허락하는 경우
  try{if('Notification'in window&&Notification.permission==='granted'&&navigator.serviceWorker)navigator.serviceWorker.ready.then(r=>r.showNotification('로레 당첨 알림',{body:msg,icon:'icon-192.png',vibrate:[400,150,400,150,600],tag:'win'+wins[0].e.n}))}catch(e){}
}
function renderMy(){
  const nx=N+1;$('mydraw').value=$('mydraw').value||nx;$('mydraw').max=nx+5;
  const by={};for(const e of my)(by[e.n]=by[e.n]||[]).push(e);
  const ns=Object.keys(by).map(Number).sort((a,b)=>b-a);
  let tot=0,won=0;
  $('mylist').innerHTML=ns.map(n=>{const w=P[n];
    const head=w?`<div class="mywin">당첨번호 ${w.map(x=>ball(x)).join('')} <span class="plus">+</span> ${ball(B[n])}</div>`:`<div class="note">${n===nx?'이번 주 토요일 추첨 후 자동으로 채점됩니다.':'아직 결과가 없습니다.'}</div>`;
    const rows=by[n].sort((a,b)=>a.t-b.t).map((e,i)=>{const g=w?grade(e):null;if(g){tot++;if(g.r)won++}
      const bl=e.nums.map(x=>ball(x,g&&g.hit.includes(x)?'hit':g?'miss':'')).join('');
      const rk=g?(g.r?`<b class="rk r${g.r}">${PRIZE[g.r]}</b>`:`<span class="note">${g.hit.length}개 일치</span>`):'';
      return `<li><span class="gl">${String.fromCharCode(65+i)}</span><div><div class="balls">${bl}</div><div class="meta">${e.src==='직접'?'직접 입력':'추천에서 담음'} ${rk}</div></div><button type="button" class="gcp" data-mydel="${e.id}" aria-label="삭제">삭제</button></li>`}).join('');
    return `<section class="mygrp"><h3>${n}회 <small>${by[n].length}게임</small></h3>${head}<ol class="games">${rows}</ol></section>`}).join('')||'<p class="note">아직 담은 번호가 없습니다. 6단계 추천 조합에서 ‘담기’를 누르거나 위에서 직접 입력해 보세요.</p>';
  $('mysum').textContent=tot?`채점된 ${tot}게임 중 ${won}게임 당첨`:'';
  const nb=$('mynotify');if(!('Notification'in window)){nb.hidden=true}else{nb.textContent=Notification.permission==='granted'?'알림 켜짐 ✓':'당첨 알림 허용';nb.disabled=Notification.permission==='granted'}
}
$('myadd').onclick=()=>{const xs=[...new Set(($('mynums').value.match(/\d+/g)||[]).map(Number))].filter(x=>x>=1&&x<=45),n=Math.round(+$('mydraw').value);
  if(xs.length!==6){$('mymsg').textContent='1~45 사이 서로 다른 번호 6개를 넣어 주세요.';return}
  if(!(n>=1)){$('mymsg').textContent='회차를 확인해 주세요.';return}
  if(mySaved(n,xs)){$('mymsg').textContent='이미 담긴 번호입니다.';return}
  myToggle(n,xs,'직접');$('mynums').value='';$('mymsg').textContent=`${n}회에 담았습니다.`;renderMy()};
$('mylist').addEventListener('click',e=>{const b=e.target.closest('[data-mydel]');if(!b)return;my=my.filter(x=>x.id!==b.dataset.mydel);mySave();renderMy()});
$('mynotify').onclick=async()=>{try{await Notification.requestPermission()}catch(e){}renderMy()};
myCheck();
}
