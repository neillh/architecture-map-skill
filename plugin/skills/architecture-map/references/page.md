# Page template

Copy this page, then replace the example content. The styles and the drawing code at the bottom can stay as they are; `ARROWS` and `FLOWS` are the only parts of the code to edit.

## What to change

| Part | How |
|---|---|
| Boxes | One `box` per platform, each with a short unique `id`. Order them within a column so that connected boxes sit level |
| Box styles | Add `main` for the one or two boxes at the heart of the system, `pending` for built but blocked, `planned` for not built |
| Inside a box | A name, an address in `code`, short facts, and if useful a `routes` list or an `inner` pair |
| Zones | Wrap boxes that share a host in a `zone` with a `name`. Leave it out where nothing is shared |
| `ARROWS` | From, to, label, and style. A webhook is its own arrow back |
| `FLOWS` | A key, the button text, then one entry per step. List the arrows the step travels along as `from>to`. For a step that stays inside a box, list the box id |
| Flow cards | One card per flow, with `data-flow` set to the same key. Its steps must match the entries in `FLOWS`, one for one, because the numbers on the map come from their order |
| Legend | Keep only the line styles the map uses |
| Accent colour | `--accent`, set three times: light, dark, and dark again for the theme switch. Pick a colour that reads clearly as text |
| Last line | Note the commit the map was drawn from, so an update knows where to start |

Escape `<`, `>` and `&` in any text taken from the project.

## Template

```html
<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Acme Bookings architecture</title>
<style>
:root{--bg:#f5f6f8;--fg:#1a2230;--muted:#5b6676;--line:#c7cfda;--panel:#fff;--zone:#ebeff4;--accent:#7a2e4a;--pending:#a45f00;--planned:#687384;--ok:#1e7a4c;color-scheme:light;
--sans:"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif;--mono:"IBM Plex Mono",ui-monospace,Menlo,Consolas,monospace}
@media(prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#11151b;--fg:#e5e9ef;--muted:#9aa4b2;--line:#364150;--panel:#19202a;--zone:#222b37;--accent:#e48bab;--pending:#f0b35a;--planned:#929cab;--ok:#6fd3a0;color-scheme:dark}}
:root[data-theme=dark]{--bg:#11151b;--fg:#e5e9ef;--muted:#9aa4b2;--line:#364150;--panel:#19202a;--zone:#222b37;--accent:#e48bab;--pending:#f0b35a;--planned:#929cab;--ok:#6fd3a0;color-scheme:dark}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;padding:28px 16px 56px;background:var(--bg);color:var(--fg);font:15px/1.55 var(--sans)}
main{max-width:1440px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr);gap:32px}
h1{font-size:clamp(26px,4vw,36px);line-height:1.15;margin:4px 0 8px}h2{font-size:19px;margin:0 0 12px}h3{font-size:15px;margin:0}p{margin:0}
code{font:.88em var(--mono);overflow-wrap:anywhere}.eyebrow,th{font:500 12px var(--mono);letter-spacing:.07em;text-transform:uppercase;color:var(--muted)}
.lede,.card p,.sub{color:var(--muted)}.lede{max-width:75ch}.sub{display:block;font-size:13px}
figure{margin:0;padding:16px;background:var(--panel);border:1px solid var(--line);border-radius:14px;display:grid;grid-template-columns:minmax(0,1fr);gap:16px}figcaption{color:var(--muted);font-size:14px}
.pills{display:flex;flex-wrap:wrap;gap:8px}.pills button{font:600 14px var(--sans);min-height:44px;padding:0 16px;border-radius:99px;border:1.5px solid var(--line);background:var(--panel);color:var(--fg);cursor:pointer}
.pills button[aria-pressed=true]{background:var(--fg);border-color:var(--fg);color:var(--panel)}:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.scroll{overflow-x:auto}
/* The map: columns of boxes. Arrows are drawn behind the boxes from their measured positions. */
.map{position:relative;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(190px,auto);justify-content:space-between;align-items:center;column-gap:130px;width:max-content;min-width:100%;padding:12px 8px 24px}
.col{display:grid;gap:40px}.zone{display:grid;gap:40px;padding:12px 18px 18px;background:var(--zone);border:1px solid var(--line);border-radius:12px}
.name{font:500 11px var(--mono);letter-spacing:.07em;text-transform:uppercase;color:var(--muted);margin-bottom:-28px}
.box{position:relative;z-index:2;max-width:330px;padding:12px 16px;background:var(--panel);border:1.3px solid var(--fg);border-radius:10px;font-size:12px;line-height:1.5;color:var(--muted)}
.box b{display:block;font-size:13.5px;color:var(--fg)}.box code{color:var(--fg);font-size:11.5px}.box.main{border:2.2px solid var(--accent)}.box.main>b{color:var(--accent)}
.box.pending{border:1.3px dashed var(--pending)}.box.planned{border:1.3px dotted var(--planned)}
.routes{display:grid;grid-template-columns:auto 1fr;gap:3px 14px;margin:8px 0 0}.routes dt{font:11.5px var(--mono);color:var(--fg)}.routes dd{margin:0}
.inner{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}.inner div{padding:8px 10px;background:var(--zone);border:1px solid var(--line);border-radius:8px}
.map svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.wires{z-index:1}.marks{z-index:3}
.wires path{fill:none;stroke:var(--muted);stroke-width:1.4}.wires .main{stroke:var(--accent);stroke-width:2}.wires .pending{stroke:var(--pending);stroke-dasharray:6 4}.wires .planned{stroke:var(--planned);stroke-dasharray:2 4}
.marks text{font:11px var(--sans);fill:var(--muted);text-anchor:middle;paint-order:stroke;stroke:var(--panel);stroke-width:7px;stroke-linejoin:round}.marks .main{fill:var(--accent);font-weight:600}
.marks circle{fill:var(--accent)}.marks .n{fill:var(--panel);stroke:none;font-weight:700}
.focus .box:not(.on),.focus .wires>path:not(.on),.focus .marks text:not(.on){opacity:.2}.focus .box.on{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}.focus .marks .on:not(.n){fill:var(--accent);font-weight:600}.focus .wires .on{stroke:var(--accent);stroke-width:2.4}
.legend{display:flex;flex-wrap:wrap;gap:8px 22px;font-size:13px;color:var(--muted)}.legend i{display:inline-block;width:28px;margin-right:8px;vertical-align:middle;border-top:2px solid var(--muted)}
.legend .main{border-top:3px solid var(--accent)}.legend .pending{border-top:2px dashed var(--pending)}.legend .planned{border-top:2px dotted var(--planned)}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:12px}.card{padding:14px 16px;background:var(--panel);border:1px solid var(--line);border-radius:12px;font-size:14px;overflow-wrap:anywhere}
.card ol{margin:10px 0 0;padding:0;list-style:none;counter-reset:s;display:grid;gap:10px}.card li{position:relative;padding-left:32px;counter-increment:s;color:var(--muted)}.card li b{display:block;color:var(--fg)}
.card li::before{content:counter(s);position:absolute;left:0;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:var(--zone);color:var(--fg);font-size:12px;font-weight:600}
.one .card{grid-column:1/-1}.one ol{grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))}.one li::before{background:var(--accent);color:var(--panel)}
.tablewrap{overflow-x:auto;background:var(--panel);border:1px solid var(--line);border-radius:12px}table{width:100%;min-width:720px;border-collapse:collapse;font-size:14px}th,td{text-align:left;vertical-align:top;padding:10px 14px;border-bottom:1px solid var(--line)}tr:last-child td{border:0}
.chip{font:500 11.5px var(--mono);padding:2px 8px;border:1px solid;border-radius:99px;white-space:nowrap;color:var(--muted)}.chip.live{color:var(--ok)}.chip.pending{color:var(--pending)}.chip.planned{color:var(--planned)}
.keys{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:7px}.keys li{display:flex;justify-content:space-between;gap:10px;padding:0}.keys li::before{content:none}
</style>
<main>
  <header>
    <p class="eyebrow">System map · Fictional example</p>
    <h1>Acme Bookings architecture</h1>
    <p class="lede">Every platform behind online bookings at Acme, an invented business: what it is called, where it runs, and how a booking and a payment travel between them.</p>
  </header>

  <figure>
    <div class="pills" role="group" aria-label="Highlight a flow on the map"></div>
    <div class="scroll" tabindex="0" role="region" aria-label="Architecture map">
      <div class="map">
        <svg class="wires" aria-hidden="true"></svg><svg class="marks" aria-hidden="true"></svg>
        <div class="col">
          <p class="name">People</p>
          <div class="box" id="customers"><b>Customers</b>phone or laptop<br>no account needed</div>
          <div class="box" id="staff"><b>Staff</b>admin app on phone</div>
        </div>
        <div class="col">
          <div class="zone"><p class="name">Web host</p>
            <div class="box" id="site"><b>Website</b><code>acme.example</code><br>marketing pages<br>booking widget</div>
          </div>
          <div class="box" id="repo"><b>GitHub</b><code>acme/bookings</code><br>test, then deploy</div>
        </div>
        <div class="col">
          <div class="zone"><p class="name">Cloudflare</p>
            <div class="box main" id="api"><b>booking-api Worker</b><code>book.acme.example</code>
              <dl class="routes"><dt>/book</dt><dd>hosted booking page</dd><dt>/v1</dt><dd>public booking API</dd><dt>/v1/webhook</dt><dd>payment events</dd><dt>/admin</dt><dd>admin app</dd><dt>every 15 min</dt><dd>holds, reminders</dd></dl>
              <div class="inner"><div><b>Durable Object</b><code>Calendar</code></div><div><b>D1 database</b><code>booking</code></div></div>
            </div>
            <div class="box" id="access"><b>Cloudflare Access</b>Google login, /admin only</div>
          </div>
        </div>
        <div class="col">
          <p class="name">Outside services</p>
          <div class="box" id="stripe"><b>Stripe</b>card and Apple Pay</div>
          <div class="box" id="captcha"><b>Turnstile</b>bot check</div>
          <div class="box" id="ses"><b>Amazon SES</b>confirmations, reminders</div>
          <div class="box pending" id="books"><b>Accounting</b>waiting for keys</div>
        </div>
      </div>
    </div>
    <div class="legend"><span><i class="main"></i>booking path</span><span><i></i>supporting</span><span><i class="pending"></i>built, needs setup</span></div>
    <figcaption>Everything customer-facing runs on one Worker. Only <code>/admin</code> sits behind the Google login.</figcaption>
  </figure>

  <section><h2>How requests travel</h2>
    <div class="cards" id="flows">
      <article class="card" data-flow="book"><h3>A customer books and pays</h3><ol>
        <li><b>Opens the website</b>No account needed.</li>
        <li><b>Widget loads the calendar</b>Free times come from <code>/v1</code>.</li>
        <li><b>Bot check</b>Before a place is held.</li>
        <li><b>Place held, checkout opens</b><code>Calendar</code> holds it for 30 minutes.</li>
        <li><b>Stripe confirms</b>A signed webhook marks the order paid.</li>
        <li><b>Confirmation email</b>Then a reminder the day before.</li></ol></article>
      <article class="card" data-flow="staff"><h3>Staff manage bookings</h3><ol>
        <li><b>Opens /admin</b>Access asks for a Google sign-in.</li>
        <li><b>Allowed accounts pass</b>The Worker checks again on every request.</li></ol></article>
      <article class="card" data-flow="deploy"><h3>A change goes live</h3><ol>
        <li><b>Push to main</b>Tests run, then the Worker is released.</li></ol></article>
    </div>
  </section>

  <section><h2>Platform inventory</h2>
    <div class="tablewrap"><table>
      <tr><th>Role</th><th>Name</th><th>Where it lives</th><th>Status</th></tr>
      <tr><td>Booking server</td><td><code>booking-api</code><span class="sub">book.acme.example</span><span class="sub"><code>wrangler.toml</code></span></td><td>Cloudflare Workers</td><td><span class="chip live">live</span></td></tr>
      <tr><td>Bookkeeping</td><td>Accounting sync<span class="sub"><code>src/invoices.ts</code></span></td><td>Outside service</td><td><span class="chip pending">needs setup</span></td></tr>
    </table></div>
  </section>

  <section><h2>Settings</h2>
    <div class="cards"><article class="card"><h3>booking-api</h3><ul class="keys"><li><code>PAYMENTS_MODE</code><span class="chip live">set</span></li><li><code>ACCOUNTING_CLIENT</code><span class="chip pending">needed</span></li></ul></article></div>
  </section>

  <section><h2>Worth checking</h2>
    <div class="cards"><article class="card"><h3>No staging copy</h3><p>One environment is defined, so migrations run on production first.</p><span class="sub"><code>wrangler.toml</code></span></article></div>
  </section>
</main>
<script>
{
// [from, to, label, style]  style: "", "main", "pending" or "planned"
const ARROWS=[
  ['customers','site','visits','main'],['site','api','loads /v1','main'],['customers','api','or books at /book','main'],
  ['api','stripe','checkout','main'],['stripe','api','webhook',''],['api','captcha','bot check',''],['api','ses','emails',''],
  ['api','books','invoices','pending'],['staff','access','Google sign-in',''],['access','api','lets /admin in',''],['repo','api','deploys','']];
// key: [button text, one entry per step: the arrows it travels as "from>to", or a box id if it stays inside one]
const FLOWS={
  book:['Book and pay',['customers>site'],['site>api'],['api>captcha'],['api>stripe'],['stripe>api'],['api>ses']],
  staff:['Staff sign-in',['staff>access'],['access>api']],
  deploy:['Deploy',['repo>api']]};

const map=document.querySelector('.map'),cols=[...map.querySelectorAll('.col')],wires=map.querySelector('.wires'),marks=map.querySelector('.marks');
const add=(p,n,a,t)=>{const e=document.createElementNS(wires.namespaceURI,n);for(const k in a)e.setAttribute(k,a[k]);if(t!=null)e.textContent=t;p.append(e);return e};
let now='';
function draw(){
  wires.replaceChildren();marks.replaceChildren();
  const defs=add(wires,'defs',{});
  for(const k of['muted','accent','pending','planned'])add(add(defs,'marker',{id:'h-'+k,viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:9,markerHeight:9,markerUnits:'userSpaceOnUse',orient:'auto'}),'path',{d:'M0 0L10 5L0 10z',style:'fill:var(--'+k+');stroke:none'});
  const o=map.getBoundingClientRect(),R={};
  for(const b of map.querySelectorAll('.box')){const r=b.getBoundingClientRect();R[b.id]={x:r.left-o.left,y:r.top-o.top,w:r.width,h:r.height,c:cols.indexOf(b.closest('.col'))}}
  // Choose sides, then share each side out so arrows never land on the same spot.
  const ends={},A=ARROWS.map(([f,t,label,style],n)=>{
    const a=R[f],b=R[t],d=Math.sign(b.c-a.c),near=!d&&!Object.values(R).some(q=>q.c===a.c&&q!==a&&q!==b&&q.y>Math.min(a.y,b.y)&&q.y<Math.max(a.y,b.y));
    const s=d>0?['r','l']:d<0?['l','r']:near?(b.y>a.y?['b','t']:['t','b']):['r','r'];
    const w={n,f,t,label,style,a,b,s};
    [[f,s[0],b],[t,s[1],a]].forEach(([id,side,q],i)=>(ends[id+side]??=[]).push({w,i,at:'lr'.includes(side)?q.y+q.h/2:q.x+q.w/2}));return w});
  for(const k in ends){const L=ends[k].sort((p,q)=>p.at-q.at||p.w.n-q.w.n||p.i-q.i),r=R[k.slice(0,-1)],side=k.at(-1);
    L.forEach((e,i)=>{const f=(i+1)/(L.length+1);e.w[e.i?'q':'p']=side==='r'?[r.x+r.w,r.y+r.h*f]:side==='l'?[r.x,r.y+r.h*f]:side==='t'?[r.x+r.w*f,r.y]:[r.x+r.w*f,r.y+r.h]})}
  const flow=FLOWS[now],step={};flow?.slice(1).forEach((s,i)=>s.forEach(v=>(step[v]??=[]).push(i+1)));
  const used=[];
  for(const w of A){
    const dir={r:[1,0],l:[-1,0],t:[0,-1],b:[0,1]},[p,q]=[w.p,w.q],[u,v]=w.s.map(s=>dir[s]),c=w.s[0]===w.s[1]?70:Math.max(16,Math.min(65,Math.hypot(q[0]-p[0],q[1]-p[1])*.45));
    const far=Math.abs(w.a.c-w.b.c)>1,no=step[w.f+'>'+w.t],on=no?' on':'';
    // A long arrow turns inside the first gap, runs level through a space between boxes, then turns in the last gap.
    let y=q[1];
    if(far){
      const mid=cols.slice(Math.min(w.a.c,w.b.c)+1,Math.max(w.a.c,w.b.c)).flatMap(c=>[...c.querySelectorAll(':scope>.zone,:scope>.box')]).map(e=>{const r=e.getBoundingClientRect();return[r.top-o.top,r.bottom-o.top]});
      const open=v=>v>8&&mid.every(([t,b])=>v<t-8||v>b+8);
      if(!open(y))y=mid.flatMap(([t,b])=>[t-20,b+20]).filter(open).sort((m,n)=>Math.abs(m-q[1])-Math.abs(n-q[1]))[0]??y;
    }
    const x1=p[0]+u[0]*65,x2=p[0]+u[0]*130,x3=q[0]-u[0]*130,x4=q[0]-u[0]*65;
    const d=(far?['M',p,'C',x1,p[1],x1,y,x2,y,'L',x3,y,'C',x4,y,x4,q[1],q]
      :['M',p,'C',p[0]+u[0]*c,p[1]+u[1]*c,q[0]+v[0]*c,q[1]+v[1]*c,q]).join(' ');
    const path=add(wires,'path',{class:w.style+on,d,'marker-end':'url(#h-'+(no||w.style==='main'?'accent':w.style||'muted')+')'}),len=path.getTotalLength(),wide=w.label.length*5.8;
    // Labels sit on their arrow, at the first spot clear of boxes and other labels.
    const spots=(far?[.3,.24,.36,.42]:[.5,.42,.58,.35,.65,.28,.72]).map(t=>path.getPointAtLength(len*t));
    const free=m=>!Object.values(R).some(r=>m.x+wide/2>r.x&&m.x-wide/2<r.x+r.w&&m.y+9>r.y&&m.y-9<r.y+r.h)&&!used.some(z=>Math.abs(z.x-m.x)<(z.w+wide)/2+4&&Math.abs(z.y-m.y)<15);
    const m=spots.find(free)||spots[0];used.push({x:m.x,y:m.y,w:wide});
    add(marks,'text',{x:m.x,y:m.y+4,class:w.style+on},w.label);
    if(no){const x=m.x-wide/2-15;add(marks,'circle',{cx:x,cy:m.y,r:10});add(marks,'text',{x,y:m.y+4,class:'n on'},no.join(','))}
  }
  map.classList.toggle('focus',!!flow);
  const ids=new Set(flow?.slice(1).flat().flatMap(v=>v.split('>')));
  map.querySelectorAll('.box').forEach(b=>b.classList.toggle('on',ids.has(b.id)));
}
const pills=document.querySelector('.pills'),flows=document.getElementById('flows');
function show(k,move){
  now=FLOWS[k]?k:'';draw();
  for(const b of pills.children)b.setAttribute('aria-pressed',b.dataset.k===now);
  for(const c of flows.children)c.hidden=!!now&&c.dataset.flow!==now;
  flows.classList.toggle('one',!!now);
  const on=map.querySelector('.box.on');if(move)map.parentElement.scrollTo({left:on?on.getBoundingClientRect().left-map.getBoundingClientRect().left-16:0});
}
for(const[k,t]of[['','Whole system'],...Object.entries(FLOWS).map(([k,f])=>[k,f[0]])]){const b=document.createElement('button');b.type='button';b.dataset.k=k;b.textContent=t;b.onclick=()=>show(k,true);pills.append(b)}
new ResizeObserver(draw).observe(map);document.fonts?.ready.then(draw);show('');
}
</script>
```
