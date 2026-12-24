(function(){
'use strict';
var LOGO = document.getElementById('logoSide').getAttribute('src');
var KEY = 'sa-mobile-exercises-v3', SNAPKEY = 'sa-mobile-exercises-v3-snap', SESSKEY = 'sa-mobile-exercises-v3-sess';
var $ = function(s, el){ return (el||document).querySelector(s); };
var esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };

/* ---------- storage ---------- */
var mem = {};
function lget(k){ try{ return localStorage.getItem(k); }catch(e){ return mem[k] == null ? null : mem[k]; } }
function lset(k, v){ try{ localStorage.setItem(k, v); }catch(e){ mem[k] = v; } }
function sget(k){ try{ return sessionStorage.getItem(k); }catch(e){ return mem['s' + k] == null ? null : mem['s' + k]; } }
function sset(k, v){ try{ if(v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); }catch(e){ mem['s' + k] = v; } }
var state, snaps = [];
function loadSnaps(){ try{ snaps = JSON.parse(lget(SNAPKEY) || '[]'); }catch(e){ snaps = []; } if(!Array.isArray(snaps)) snaps = []; }
function saveSnaps(){ while(snaps.length){ try{ localStorage.setItem(SNAPKEY, JSON.stringify(snaps)); return; }catch(e){ snaps.shift(); } } }
function takeSnap(label){ snaps.push({id:'s' + Date.now(), t:Date.now(), label:label, data:JSON.stringify(state)}); while(snaps.length > 8) snaps.shift(); saveSnaps(); }
function autoSnap(){
  if(!state.settings.autoBackup) return;
  var t = todayStr();
  if(snaps.some(function(s){ return s.label === 'Auto' && ymd(new Date(s.t)) === t; })) return;
  takeSnap('Auto');
}
function persist(){ lset(KEY, JSON.stringify(state)); autoSnap(); }

/* ---------- helpers ---------- */
function pad(n){ return (n < 10 ? '0' : '') + n; }
function ymd(d){ return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()); }
function todayStr(){ return ymd(new Date()); }
function nowTime(){ var d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function addDays(d, n){ var x = new Date(d); x.setDate(x.getDate() + n); return x; }
var MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
var WD = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function niceDate(s){ var p = s.split('-'); return parseInt(p[2],10) + ' ' + MON[parseInt(p[1],10)-1] + ' ' + p[0]; }
function wday(s){ return WD[new Date(s + 'T00:00:00').getDay()]; }
function stamp(t){ var d = new Date(t); return niceDate(ymd(d)) + ', ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function dayDiff(s){ return Math.round((new Date(s + 'T00:00:00') - new Date(todayStr() + 'T00:00:00')) / 864e5); }
function n2(n){ return Number(n||0).toLocaleString('en-US', {maximumFractionDigits:2}); }
function money(n){ return state.settings.currency + n2(n); }
function compact(n){ return n >= 1000 ? (n/1000).toFixed(n >= 10000 ? 0 : 1).replace('.0','') + 'k' : String(Math.round(n)); }
function r2(n){ return Math.round(n*100)/100; }
function digits(s){ return String(s||'').replace(/\D/g,''); }
function hsh(s){ var a = 5381, b = 52711; for(var i=0;i<s.length;i++){ var c = s.charCodeAt(i); a = ((a*33) ^ c) >>> 0; b = ((b*33) ^ c) >>> 0; } return a.toString(16) + b.toString(16); }
function getProd(id){ if(!id) return null; for(var i=0;i<state.products.length;i++) if(state.products[i].id===id) return state.products[i]; return null; }
function getInv(no){ for(var i=0;i<state.invoices.length;i++) if(state.invoices[i].no===no) return state.invoices[i]; return null; }
function getCust(id){ for(var i=0;i<state.customers.length;i++) if(state.customers[i].id===id) return state.customers[i]; return null; }
function getUser(id){ for(var i=0;i<state.users.length;i++) if(state.users[i].id===id) return state.users[i]; return null; }
function getPath(o, p){ return p.split('.').reduce(function(a,k){ return a[k]; }, o); }
function setPath(o, p, v){ var ks = p.split('.'); var last = ks.pop(); var t = ks.reduce(function(a,k){ return a[k]; }, o); t[last] = v; }
function nextId(prefix, arr){ var n = 1; arr.forEach(function(x){ var m = parseInt(String(x.id).replace(prefix,''),10); if(m >= n) n = m+1; }); return prefix + n; }
function nextCode(){ var pre = state.settings.codePrefix || 'P-', mx = 0; state.products.forEach(function(p){ var m = String(p.code || '').match(/(\d+)$/); if(m && String(p.code).indexOf(pre) === 0) mx = Math.max(mx, parseInt(m[1], 10)); }); return pre + code4(mx + 1); }
function getPkg(id){ for(var i = 0; i < state.packages.length; i++) if(state.packages[i].id === id) return state.packages[i]; return null; }
function invCost(inv){ return inv.items.reduce(function(a,it){ return a + it.qty*(it.buy||0); }, 0); }
function invGross(inv){ return inv.items.reduce(function(a,it){ return a + it.qty*it.price; }, 0); }
function invProfit(inv){ return r2(invGross(inv) - invCost(inv) - (inv.discount||0)); }
function minOf(p){ return p.minStock != null && p.minStock !== '' ? p.minStock : state.settings.lowStock; }
var toastTimer;
function toast(msg){ var t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function(){ t.hidden = true; }, 2400); }

/* ---------- users / session ---------- */
var me = null;
function isAdmin(){ return !!me && me.role === 'admin'; }
var ADMIN_VIEWS = ['home','sale','products','packages','transfers','returns','invoices','customers','reports','setup'];
var STAFF_VIEWS = ['home','sale','products','invoices','returns','customers'];
function allowed(v){ return (isAdmin() ? ADMIN_VIEWS : STAFF_VIEWS).indexOf(v) > -1; }

/* ---------- data ---------- */
function defaultSettings(){
  return {
    shopName:'SA Mobile Exercises', tagline:'Mobile & accessories', address:'Shop 12, Mobile Market, Dhaka', phone:'01700-000000', email:'',
    currency:'৳', logoOn:true,
    openingCash:0, invoicePrefix:'SA-', nextNo:1001, taxPct:0, footer:'Thank you for shopping with us!', terms:'Goods once sold are not returnable. Warranty as per product card.',
    payments:['Cash','bKash','Nagad','Card'],
    paper:'a4', copies:'both', signatures:true,
    lowStock:5, expiryDays:30, codePrefix:'P-', autoEntry:true, branches:['Uttara branch','Mirpur branch'], categories:['Charger','Cable','Earphone','Power bank','Cover & glass','Speaker','Memory','Others'],
    fields:{brand:true, sku:true, expiry:true},
    chartDays:7, autoBackup:true,
    show:{today:true, todayProfit:false, month:true, profit:false, due:true, stock:false, low:true, expiry:true, purchase:false, invoices:false, chart:true, top:true, recent:true, lowlist:true}
  };
}
function defaultUsers(){
  return [{id:'u1', name:'Admin', user:'admin', pass:hsh('1234'), role:'admin'}, {id:'u2', name:'Shop staff', user:'staff', pass:hsh('1111'), role:'staff'}];
}
function migrate(o){
  var d = defaultSettings(), s = o.settings || {};
  o.settings = Object.assign(d, s, {show:Object.assign({}, d.show, s.show), fields:Object.assign({}, d.fields, s.fields)});
  o.products = o.products || []; o.invoices = o.invoices || []; o.customers = o.customers || []; o.purchases = o.purchases || [];
  if(!o.users || !o.users.length) o.users = defaultUsers();
  var pre = o.settings.codePrefix || 'P-', mx = 0;
  o.products.forEach(function(p){ var m = String(p.code || '').match(/(\d+)$/); if(m && String(p.code).indexOf(pre) === 0) mx = Math.max(mx, parseInt(m[1], 10)); });
  o.products.forEach(function(p){ if(!p.code){ mx++; p.code = pre + code4(mx); } });
  if(!o.packages) o.packages = o.demo ? samplePackages(o.products) : [];
  if(!o.returns) o.returns = [];
  if(!o.expenses) o.expenses = [];
  if(!o.transfers) o.transfers = o.demo ? sampleTransfers(o.products) : [];
  return o;
}
function sampleTransfers(products){
  function it(name, qty){ var p = findProd(products, name); return p ? {pid:p.id, code:p.code, name:p.name, qty:qty, price:p.buy} : null; }
  var a = it('Type-C Cable 1m', 10), b = it('Wired Earphone', 12);
  var out = [];
  if(a) out.push({id:'x1', no:'CH-0001', type:'out', kind:'', party:'Uttara branch', date:ymd(addDays(new Date(), -3)), time:'11:20', items:[a], note:'', by:'Admin'});
  if(b) out.push({id:'x2', no:'RV-0001', type:'in', kind:'branch', party:'Mirpur branch', date:ymd(addDays(new Date(), -5)), time:'15:05', items:[b], note:'Returned extra stock', by:'Admin'});
  return out;
}
function code4(n){ var s = String(n); while(s.length < 4) s = '0' + s; return s; }
function findProd(list, name){ for(var i = 0; i < list.length; i++) if(list[i].name === name) return list[i]; return null; }
function samplePackages(products){
  function line(name, qty, blank){ var p = findProd(products, name); return p ? {pid:p.id, name:p.name, qty:qty, price:blank ? 0 : p.sell} : {pid:null, name:name, qty:qty, price:0}; }
  return [
    {id:'k1', name:'New phone starter pack', items:[line('Tempered Glass',1), line('Silicone Back Cover',1), line('20W Fast Charger',1), line('Type-C Cable 1m',1)]},
    {id:'k2', name:'Repair combo (fill prices at sale)', items:[{pid:null, name:'Screen replace service', qty:1, price:0}, line('Tempered Glass',1,true)]}
  ];
}
function seed(){
  var s = defaultSettings(), now = new Date();
  var P = [
    ['20W Fast Charger','Charger','Realme','RM-20W',380,550,18,null,null],
    ['65W GaN Charger','Charger','Anker','AN-65G',1450,1950,6,null,3],
    ['Type-C Cable 1m','Cable','Hoco','HC-C1',90,180,42,null,10],
    ['Lightning Cable 1m','Cable','Hoco','HC-L1',120,230,25,null,null],
    ['Wired Earphone','Earphone','Remax','RX-E5',110,220,30,null,null],
    ['Bluetooth Earbuds','Earphone','Lenovo','LN-HT38',650,990,14,200,null],
    ['10000mAh Power Bank','Power bank','Remax','RX-PB10',780,1150,9,25,null],
    ['20000mAh Power Bank','Power bank','Anker','AN-PB20',1650,2300,4,400,null],
    ['Silicone Back Cover','Cover & glass','Generic','CV-SIL',60,150,60,null,15],
    ['Tempered Glass','Cover & glass','Generic','TG-9H',35,120,3,-20,10],
    ['Mini Bluetooth Speaker','Speaker','JBL Go','JBL-GO3',1500,2200,7,null,null],
    ['64GB Memory Card','Memory','SanDisk','SD-64',480,690,15,500,null],
    ['OTG Adapter','Others','Generic','OT-01',40,90,22,null,null],
    ['Phone Holder Stand','Others','Generic','HD-02',110,220,0,null,3]
  ];
  var products = P.map(function(p,i){ return {id:'p'+(i+1), name:p[0], cat:p[1], brand:p[2], sku:p[3], buy:p[4], sell:p[5], stock:p[6], expiry:p[7] == null ? '' : ymd(addDays(now, p[7])), minStock:p[8]}; });
  var CU = [['Rahim','01711100001','Mirpur 10, Dhaka'],['Karim Store','01819200002','Gulshan 1, Dhaka'],['Nusrat','01912300003','Uttara, Dhaka'],['Sabbir','01611400004','Mohammadpur, Dhaka'],['Mitu','01511500005','Dhanmondi, Dhaka'],['Tanvir','01311600006','Badda, Dhaka'],['Jannat','01711700007','Banani, Dhaka']];
  var customers = CU.map(function(c,i){ return {id:'c'+(i+1), name:c[0], phone:c[1], address:c[2]}; });
  var seedv = 11; var rnd = function(){ seedv = (seedv*9301 + 49297) % 233280; return seedv/233280; };
  var invs = []; var N = 22;
  for(var i=0;i<N;i++){
    var off = Math.round(10 - i*10/(N-1));
    var d = addDays(now, -off);
    var items = []; var cnt = 1 + Math.floor(rnd()*3);
    for(var k=0;k<cnt;k++){
      var p = products[Math.floor(rnd()*products.length)];
      if(items.some(function(x){ return x.pid===p.id; })) continue;
      items.push({pid:p.id, name:p.name, qty:1+Math.floor(rnd()*2), price:p.sell, buy:p.buy});
    }
    var sub = items.reduce(function(a,it){ return a + it.qty*it.price; }, 0);
    var disc = rnd() < .3 ? [20,50,100][Math.floor(rnd()*3)] : 0;
    var total = sub - disc;
    var paid = rnd() < .18 ? Math.round(total*0.6/10)*10 : total;
    var ci = Math.floor(rnd()*(customers.length+3)); var c = customers[ci];
    invs.push({no:s.invoicePrefix + (1001+i), date:ymd(d), time:pad(10+Math.floor(rnd()*9)) + ':' + pad(Math.floor(rnd()*60)),
      customer:c ? c.name : '', phone:c ? c.phone : '', address:c ? c.address : '', items:items, discount:disc, taxPct:0, tax:0, total:total, paid:paid,
      method:s.payments[Math.floor(rnd()*s.payments.length)], note:'', by:'Admin'});
  }
  s.nextNo = 1001 + N;
  var sup = ['Dhaka Mobile Traders','Smart Import','Bashundhara Wholesale'], purchases = [];
  for(var j=0;j<10;j++){
    var pp = products[Math.floor(rnd()*products.length)];
    purchases.push({id:'u'+(j+1), date:ymd(addDays(now, -(11 - j))), pid:pp.id, name:pp.name, qty:10+Math.floor(rnd()*20), buy:pp.buy, supplier:sup[Math.floor(rnd()*sup.length)], kind:'purchase'});
  }
  return {demo:true, lastCopy:0, settings:s, users:defaultUsers(), products:products, customers:customers, invoices:invs, purchases:purchases};
}

/* ---------- icons / nav ---------- */
var IC = {
  home:'<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  sale:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h11L21 7H6"/>',
  box:'<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  doc:'<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8M9 17h8"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 4.5a3.5 3.5 0 0 1 0 7M22 21c0-3-1.5-4.8-4-5.5"/>',
  chart:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  pack:'<path d="M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7c-2 0-4-1-4-3s3-2 4 3zM12 7c2 0 4-1 4-3s-3-2-4 3z"/>',
  ret:'<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  xfer:'<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>',
  set:'<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  more:'<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'
};
var VIEWS = [
  {id:'home', label:'Dashboard', short:'Home', ic:'home'},
  {id:'sale', label:'New sale', short:'Sale', ic:'sale'},
  {id:'products', label:'Products', short:'Products', ic:'box'},
  {id:'packages', label:'Packages', short:'Packages', ic:'pack'},
  {id:'returns', label:'Return & exchange', short:'Returns', ic:'ret'},
  {id:'transfers', label:'Transfer & receive', short:'Transfer', ic:'xfer'},
  {id:'invoices', label:'Invoices', short:'Invoices', ic:'doc'},
  {id:'customers', label:'Customers', short:'Customers', ic:'users'},
  {id:'reports', label:'Reports', short:'Reports', ic:'chart'},
  {id:'setup', label:'Settings', short:'Settings', ic:'set'}
];
function linkHTML(v, short, close){
  return '<a href="#' + v.id + '" data-v="' + v.id + '"' + (close ? ' data-a="closeModal"' : '') + '><svg viewBox="0 0 24 24">' + IC[v.ic] + '</svg><span>' + (short ? v.short : v.label) + '</span></a>';
}
function navHTML(){ return VIEWS.filter(function(v){ return allowed(v.id); }).map(function(v){ return linkHTML(v, false); }).join(''); }
function tabHTML(){
  var main = ['home','sale','products','invoices'];
  return VIEWS.filter(function(v){ return main.indexOf(v.id) > -1 && allowed(v.id); }).map(function(v){ return linkHTML(v, true); }).join('') +
    '<button type="button" id="moreBtn" data-a="more"><svg viewBox="0 0 24 24">' + IC.more + '</svg><span>More</span></button>';
}
function meHTML(){
  return '<div><b>' + esc(me.name) + '</b><small>' + (me.role==='admin' ? 'Admin, full access' : 'Staff, sales only') + '</small></div><button class="btn sm" data-a="logout">Log out</button>';
}
function chrome(){
  var s = state.settings;
  document.querySelectorAll('.shopName').forEach(function(e){ e.textContent = s.shopName; });
  document.querySelectorAll('.tagline').forEach(function(e){ e.textContent = s.tagline; });
}

/* ---------- login ---------- */
function renderLogin(msg){
  var s = state.settings;
  if(document.body) document.body.classList.add('locked');
  var l = $('#login'); l.hidden = false;
  l.innerHTML = '<form class="card" id="lform" autocomplete="off"><img class="logo" alt="SA logo" src="' + LOGO + '"><h1>' + esc(s.shopName) + '</h1>' +
    '<label class="fld"><span>Username</span><input name="user" id="lu" autocapitalize="none" autocomplete="username" required></label>' +
    '<label class="fld"><span>Password</span><input name="pass" type="password" autocomplete="current-password" required></label>' +
    '<p class="err" id="lerr">' + esc(msg || '') + '</p><button class="btn pri full" type="submit">Sign in</button>' +
    '<div class="hint">Demo logins: <b>admin</b> / <b>1234</b> (full access) and <b>staff</b> / <b>1111</b> (sales only). The final software checks passwords on a server. Here it is only a screen lock.</div></form>';
}
function enter(){
  $('#login').hidden = true;
  if(document.body) document.body.classList.remove('locked');
  $('#nav').innerHTML = navHTML(); $('#tabbar').innerHTML = tabHTML(); $('#meBox').innerHTML = meHTML();
  chrome();
  if(!allowed((location.hash || '').replace('#',''))) location.hash = '#home';
  route();
  if(state.settings.autoEntry) showEntry();
}
function logout(){ me = null; sset(SESSKEY, null); closeModal(); location.hash = ''; renderLogin(); }

/* ---------- sale draft ---------- */
var draft, previewNo = null;
function newDraft(){ return {editing:null, items:[], customer:'', phone:'', address:'', cid:null, discount:0, discType:'amt', paid:null, method:state.settings.payments[0] || 'Cash', note:'', date:null, q:''}; }
function calc(d){
  var sub = d.items.reduce(function(a,it){ return a + it.qty*it.price; }, 0);
  var cost = d.items.reduce(function(a,it){ return a + it.qty*(it.buy||0); }, 0);
  var dv = Math.max(+d.discount||0, 0), disc = d.discType === 'pct' ? r2(sub * Math.min(dv, 100) / 100) : dv;
  disc = Math.min(disc, sub);
  var base = sub - disc;
  var tax = r2(base * (+state.settings.taxPct||0) / 100);
  var total = r2(base + tax);
  var paid = d.paid == null ? total : Math.max(0, +d.paid||0);
  return {sub:sub, cost:cost, disc:disc, tax:tax, total:total, paid:paid, due:r2(total - paid), profit:r2(base - cost)};
}
function avail(pid){
  if(!pid) return Infinity;
  var p = getProd(pid); if(!p) return 0;
  var back = 0;
  if(draft.editing){ var o = getInv(draft.editing); if(o) o.items.forEach(function(it){ if(it.pid===pid) back += it.qty; }); }
  return p.stock + back;
}

/* ---------- views ---------- */
var view = $('#view');
var current = 'home';
var pf = {q:'', cat:'', low:false};
var iFilter = {q:'', f:'all'};
var cq = '';
var rp = {tab:'daily', from:null, to:null, cat:'', sf:'all', days:null};

function route(){
  if(!me) return;
  var h = (location.hash || '').replace('#','');
  if(!VIEWS.some(function(v){ return v.id===h; }) || !allowed(h)) h = 'home';
  current = h;
  document.querySelectorAll('[data-v]').forEach(function(a){ a.classList.toggle('on', a.dataset.v === h); });
  var mb = $('#moreBtn'); if(mb) mb.classList.toggle('on', ['packages','transfers','returns','customers','reports','setup'].indexOf(h) > -1);
  var v = VIEWS.filter(function(x){ return x.id===h; })[0];
  $('#pageTitle').textContent = v.label;
  var acts = $('#pageActs'); acts.innerHTML = '';
  if(h==='home') acts.innerHTML = '<button class="btn" data-a="priceCheck">Price check</button><button class="btn pri" data-a="newEntry">+ New customer</button>';
  if(h==='products') acts.innerHTML = '<button class="btn" data-a="plPreview">Print preview</button>' + (isAdmin() ? '<button class="btn pri" data-a="addProduct">+ Add product</button>' : '');
  if(h==='packages') acts.innerHTML = '<button class="btn pri" data-a="addPkg">+ New package</button>';
  if(h==='returns') acts.innerHTML = '<button class="btn pri" data-a="rtNew">+ Return / Exchange</button>';
  if(h==='transfers') acts.innerHTML = '<button class="btn" data-a="xfIn">+ Receive goods</button><button class="btn pri" data-a="xfOut">+ Transfer out</button>';
  if(h==='invoices') acts.innerHTML = '<a class="btn pri" href="#sale" style="text-decoration:none;display:inline-flex;align-items:center">+ New sale</a>';
  if(h==='customers') acts.innerHTML = '<button class="btn pri" data-a="addCustomer">+ Add customer</button>';
  if(h==='sale') acts.innerHTML = draft.editing ? '<button class="btn" data-a="cancelEdit">Cancel edit</button>' : '<button class="btn" data-a="priceCheck">Price check</button><button class="btn" data-a="newEntry">+ New customer</button>';
  ({home:renderHome, sale:renderSale, products:renderProducts, packages:renderPackages, transfers:renderTransfers, returns:renderReturns, invoices:renderInvoices, customers:renderCustomers, reports:renderReports, setup:renderSetup})[h]();
  window.scrollTo(0,0);
}

/* dashboard */
function stats(){
  var o = stats0(), tdy = todayStr(), mon = tdy.slice(0,7);
  state.returns.forEach(function(x){ var g = rtGross(x), pr = rtProfit(x); if(x.date === tdy){ o.today += g; o.todayProfit += pr; } if(x.date.slice(0,7) === mon){ o.month += g; o.profit += pr; } });
  return o;
}
function stats0(){
  var s = state.settings, t = todayStr(), m = t.slice(0,7);
  var o = {today:0, todayProfit:0, cntToday:0, month:0, profit:0, due:0, stock:0, units:0, low:0, buyToday:0, expN:0, expired:0};
  state.invoices.forEach(function(inv){
    if(inv.date===t){ o.today += inv.total; o.cntToday++; o.todayProfit += invProfit(inv); }
    if(inv.date.slice(0,7)===m){ o.month += inv.total; o.profit += invProfit(inv); }
    o.due += Math.max(0, inv.total - inv.paid);
  });
  state.purchases.forEach(function(u){ if(u.date===t) o.buyToday += u.qty*u.buy; });
  state.products.forEach(function(p){
    o.stock += p.buy*p.stock; o.units += p.stock; if(p.stock <= minOf(p)) o.low++;
    if(p.expiry){ var l = dayDiff(p.expiry); if(l < 0){ o.expired++; o.expN++; } else if(l <= s.expiryDays) o.expN++; }
  });
  return o;
}
function chartSVG(days){
  var data = [], now = new Date();
  for(var i=days-1;i>=0;i--){
    var d = addDays(now, -i), k = ymd(d), tot = 0;
    state.invoices.forEach(function(inv){ if(inv.date===k) tot += inv.total; });
    data.push({k:k, d:d, v:tot});
  }
  var W = 600, H = 200, L = 40, B = 24, T = 20, R = 8;
  var max = Math.max.apply(null, data.map(function(x){ return x.v; })) || 1;
  var step = Math.pow(10, Math.floor(Math.log(max)/Math.LN10)); var top = Math.ceil(max/step)*step; if(top < max*1.05) top += step;
  var iw = W-L-R, ih = H-T-B, bw = iw/data.length;
  var out = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Sales for the last ' + days + ' days">';
  for(var g=0; g<=3; g++){
    var y = T + ih - ih*g/3;
    out += '<line class="g" x1="' + L + '" x2="' + (W-R) + '" y1="' + y + '" y2="' + y + '"/><text class="ax" x="' + (L-6) + '" y="' + (y+4) + '" text-anchor="end">' + compact(top*g/3) + '</text>';
  }
  data.forEach(function(x,i){
    var h = ih * x.v / top, bx = L + i*bw + bw*0.18, w = bw*0.64, by = T + ih - h;
    out += '<rect class="bar' + (i===data.length-1 ? ' now' : '') + '" x="' + bx + '" y="' + by + '" width="' + w + '" height="' + Math.max(h,0) + '" rx="3" fill="currentColor"><title>' + niceDate(x.k) + ': ' + money(x.v) + '</title></rect>';
    var every = days > 14 ? 5 : 1;
    if((data.length-1-i) % every === 0) out += '<text class="ax" x="' + (L + i*bw + bw/2) + '" y="' + (H-7) + '" text-anchor="middle">' + (days > 7 ? x.d.getDate() : WD[x.d.getDay()]) + '</text>';
    if(i===data.length-1 && x.v > 0) out += '<text class="val" x="' + (L + i*bw + bw/2) + '" y="' + (by-5) + '" text-anchor="middle">' + compact(x.v) + '</text>';
  });
  return out + '</svg>';
}
function invRow(inv, withActs){
  var due = Math.max(0, inv.total - inv.paid);
  var acts = '';
  if(withActs){
    acts = '<div class="acts2"><button class="btn sm" data-a="viewInv" data-no="' + esc(inv.no) + '">View / print</button>' +
      (isAdmin() ? '<button class="btn sm" data-a="editInv" data-no="' + esc(inv.no) + '">Edit</button><button class="btn sm bad" data-a="delInv" data-no="' + esc(inv.no) + '">Delete</button>' : '') + '</div>';
  }
  return '<div class="row"><div class="main1"><strong>' + esc(inv.no) + ' · ' + esc(inv.customer || 'Walk-in customer') + '</strong><span class="meta">' + niceDate(inv.date) + ' ' + esc(inv.time) + ' · ' + esc(inv.method) + ' · ' + inv.items.length + ' item' + (inv.items.length===1?'':'s') + '' + '</span></div>' +
    '<div class="end"><span class="amt num">' + money(inv.total) + '</span>' + (due > 0 ? '<span class="pill bad">Due ' + money(due) + '</span>' : '<span class="pill good">Paid</span>') + '</div>' + acts + '</div>';
}
function renderHome(){
  var s = state.settings, st = stats(), sh = s.show, adm = isAdmin();
  var cards = [
    {k:'today', l:'Today’s sales', v:money(st.today), s:st.cntToday + ' invoice' + (st.cntToday===1?'':'s') + ' today', hot:true},
    {k:'todayProfit', l:'Today’s profit', v:money(st.todayProfit), s:'Sold price minus buy price', adm:true},
    {k:'month', l:'This month', v:money(st.month), s:'Sales so far'},
    {k:'profit', l:'Profit this month', v:money(st.profit), s:'After discounts', adm:true},
    {k:'due', l:'Customer due', v:money(st.due), s:'Not yet collected'},
    {k:'stock', l:'Stock value', v:money(st.stock), s:st.units + ' units at buy price', adm:true},
    {k:'low', l:'Low stock items', v:String(st.low), s:'At or below minimum'},
    {k:'expiry', l:'Expired or expiring', v:String(st.expN), s:st.expired + ' already expired'},
    {k:'purchase', l:'Today’s purchase', v:money(st.buyToday), s:'Stock bought today', adm:true},
    {k:'invoices', l:'Total invoices', v:String(state.invoices.length), s:'All time'}
  ].filter(function(c){ return sh[c.k] && (!c.adm || adm); });
  var html = '';
  if(state.demo && adm) html += '<div class="notice"><p><b>Demo data.</b> The products, customers and invoices here are examples. Clear them to start with your real shop.</p><button class="btn sm" data-a="clearAll">Clear demo data</button></div>';
  if(adm && st.expired > 0) html += '<div class="notice warn"><p><b>' + st.expired + ' product' + (st.expired===1?' has':'s have') + ' expired.</b> Check the expiry report.</p><button class="btn sm" data-a="goExpiry">Open report</button></div>';
  var last = snaps.length ? snaps[snaps.length-1].t : 0; if(state.lastCopy > last) last = state.lastCopy;
  html += '<p class="meta" style="margin:0 0 12px">' + esc(s.shopName) + ' · ' + niceDate(todayStr()) + (adm ? ' · Last backup: ' + (last ? stamp(last) : 'never') + ' <button class="btn sm" data-a="snapNow">Back up now</button>' : '') + '</p>';
  if(cards.length) html += '<div class="grid cards">' + cards.map(function(c){ return '<div class="card stat' + (c.hot?' hot':'') + '"><div class="l">' + c.l + '</div><div class="v num">' + c.v + '</div><div class="s">' + c.s + '</div></div>'; }).join('') + '</div>';
  if(sh.chart) html += '<div class="card" style="margin-top:12px"><h2>Sales, last ' + s.chartDays + ' days</h2>' + chartSVG(s.chartDays) + '</div>';
  var cols = '';
  if(sh.recent){
    var rec = state.invoices.slice().sort(function(a,b){ return (b.date+b.time).localeCompare(a.date+a.time); }).slice(0,6);
    cols += '<div class="card"><h2>Recent invoices</h2><div class="list">' + (rec.map(function(i){ return invRow(i,false); }).join('') || '<div class="empty">No invoices yet.</div>') + '</div></div>';
  }
  var side = '';
  if(sh.top){
    var since = ymd(addDays(new Date(), -30)), agg = {};
    state.invoices.forEach(function(inv){ if(inv.date >= since) inv.items.forEach(function(it){ agg[it.name] = (agg[it.name]||0) + it.qty; }); });
    var arr = Object.keys(agg).map(function(k){ return [k, agg[k]]; }).sort(function(a,b){ return b[1]-a[1]; }).slice(0,5);
    var mx = arr.length ? arr[0][1] : 1;
    side += '<div class="card"><h2>Top selling, 30 days</h2>' + (arr.map(function(a){ return '<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:8px"><span>' + esc(a[0]) + '</span><b class="num">' + a[1] + ' pcs</b></div><div class="hbar"><i style="width:' + (a[1]/mx*100) + '%"></i></div></div>'; }).join('') || '<div class="empty">No sales yet.</div>') + '</div>';
  }
  if(sh.lowlist){
    var low = state.products.filter(function(p){ return p.stock <= minOf(p); }).sort(function(a,b){ return a.stock-b.stock; }).slice(0,6);
    side += '<div class="card"><h2>Needs restock</h2><div class="list">' + (low.map(function(p){ return '<div class="row"><div class="main1"><strong>' + esc(p.name) + '</strong><span class="meta">' + esc(p.cat) + '</span></div><div class="end">' + stockPill(p) + '</div></div>'; }).join('') || '<div class="empty">Everything is stocked.</div>') + '</div></div>';
  }
  if(cols || side) html += '<div class="grid two" style="margin-top:12px"><div class="grid" style="align-content:start">' + cols + '</div><div class="grid" style="align-content:start">' + side + '</div></div>';
  if(!cards.length && !sh.chart && !cols && !side) html += '<div class="card empty">Everything on the dashboard is switched off. Turn items on in Settings.</div>';
  view.innerHTML = html;
}
function stockPill(p){
  if(p.stock <= 0) return '<span class="pill bad">Out of stock</span>';
  if(p.stock <= minOf(p)) return '<span class="pill warn">' + p.stock + ' left</span>';
  return '<span class="pill good">' + p.stock + ' in stock</span>';
}
function expPill(p){
  if(!p.expiry || !state.settings.fields.expiry) return '';
  var l = dayDiff(p.expiry);
  if(l < 0) return '<span class="pill bad">Expired ' + (-l) + 'd ago</span>';
  if(l <= state.settings.expiryDays) return '<span class="pill warn">Expires in ' + l + 'd</span>';
  return '<span class="meta">Exp ' + niceDate(p.expiry) + '</span>';
}

/* products */
function renderProducts(){
  var s = state.settings;
  view.innerHTML = '<div class="toolbar"><input id="pq" type="search" placeholder="Search name, ID, brand or SKU" value="' + esc(pf.q) + '"><select id="pcat"><option value="">All categories</option>' +
    s.categories.map(function(c){ return '<option' + (pf.cat===c?' selected':'') + '>' + esc(c) + '</option>'; }).join('') + '</select><button class="chip' + (pf.low?' on':'') + '" data-a="toggleLow">Low stock</button></div><div class="card"><div class="list" id="plist"></div></div>';
  fillProducts();
}
function fillProducts(){
  var q = pf.q.toLowerCase(), adm = isAdmin(), f = state.settings.fields;
  var list = state.products.filter(function(p){
    return (!q || (p.name + ' ' + p.brand + ' ' + p.sku + ' ' + p.code).toLowerCase().indexOf(q) > -1) && (!pf.cat || p.cat===pf.cat) && (!pf.low || p.stock <= minOf(p));
  });
  $('#plist').innerHTML = list.map(function(p){
    var meta = [p.code, f.brand && p.brand, p.cat, f.sku && p.sku].filter(Boolean).map(esc).join(' · ');
    var price = '';
    return '<div class="row"><div class="main1"><strong>' + esc(p.name) + '</strong><span class="meta">' + meta + '</span>' + price + '</div>' +
      '<div class="end"><div style="text-align:right"><div class="amt num">' + money(p.sell) + '</div>' + expPill(p) + '</div>' + stockPill(p) + '</div>' +
      (adm ? '<div class="acts2"><button class="btn sm" data-a="editProduct" data-id="' + p.id + '">Edit</button><button class="btn sm" data-a="addStock" data-id="' + p.id + '">+ Add stock</button><button class="btn sm bad" data-a="delProduct" data-id="' + p.id + '">Delete</button></div>' : '') + '</div>';
  }).join('') || '<div class="empty">No products match.' + (adm ? ' Use “Add product” to create one.' : '') + '</div>';
}
function productModal(id, quick){
  var s = state.settings, p = id ? getProd(id) : {code:nextCode(), name:'', cat:s.categories[0]||'', brand:'', sku:'', buy:'', sell:'', stock:'', minStock:'', expiry:''};
  var cats = s.categories.slice(); if(p.cat && cats.indexOf(p.cat) < 0) cats.push(p.cat);
  modal('<h2>' + (id ? 'Edit product' : (quick ? 'New item' : 'Add product')) + '</h2><form id="pform" data-id="' + (id||'') + '" data-quick="' + (quick ? '1' : '') + '"><div class="form">' +
    '<label class="fld wide"><span>Product name</span><input name="name" required value="' + esc(p.name) + '" placeholder="e.g. 20W Fast Charger"></label>' +
    '<label class="fld"><span>Product ID</span><input name="code" required value="' + esc(p.code) + '"></label>' +
    '<label class="fld"><span>Category</span><select name="cat">' + cats.map(function(c){ return '<option' + (c===p.cat?' selected':'') + '>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
    (s.fields.brand ? '<label class="fld"><span>Brand</span><input name="brand" value="' + esc(p.brand) + '"></label>' : '') +
    (s.fields.sku ? '<label class="fld"><span>SKU / barcode</span><input name="sku" value="' + esc(p.sku) + '"></label>' : '') +
    '<label class="fld"><span>Buy price, net (' + esc(s.currency) + ')</span><input name="buy" type="number" min="0" step="any" inputmode="decimal" required value="' + esc(p.buy) + '"></label>' +
    '<label class="fld"><span>Sold price (' + esc(s.currency) + ')</span><input name="sell" type="number" min="0" step="any" inputmode="decimal" required value="' + esc(p.sell) + '"></label>' +
    '<label class="fld"><span>Stock quantity</span><input name="stock" type="number" min="0" step="1" inputmode="numeric" required value="' + esc(p.stock) + '">' + (id ? '<small>To record a new purchase use “Add stock”.</small>' : '') + '</label>' +
    '<label class="fld"><span>Minimum stock alert</span><input name="minStock" type="number" min="0" step="1" inputmode="numeric" value="' + esc(p.minStock == null ? '' : p.minStock) + '" placeholder="' + s.lowStock + ' (shop default)"></label>' +
    (s.fields.expiry ? '<label class="fld"><span>Expiry date (optional)</span><input name="expiry" type="date" value="' + esc(p.expiry || '') + '"></label>' : '') +
    '</div><div class="foot"><button type="button" class="btn" data-a="closeModal">Cancel</button><button class="btn pri" type="submit">' + (id ? 'Save changes' : (quick ? 'Save and add to bill' : 'Add product')) + '</button></div></form>');
}
function stockModal(id){
  var p = getProd(id), s = state.settings;
  modal('<h2>Add stock: ' + esc(p.name) + '</h2><p class="meta" style="margin-top:0">Now in stock: ' + p.stock + '. Buy price now: ' + money(p.buy) + '.</p><form id="sform" data-id="' + id + '"><div class="form">' +
    '<label class="fld"><span>Quantity bought</span><input name="qty" type="number" min="1" step="1" inputmode="numeric" required></label>' +
    '<label class="fld"><span>Buy price, net (' + esc(s.currency) + ')</span><input name="buy" type="number" min="0" step="any" inputmode="decimal" required value="' + p.buy + '"></label>' +
    '<label class="fld"><span>Supplier (optional)</span><input name="supplier"></label>' +
    '<label class="fld"><span>Purchase date</span><input name="date" type="date" value="' + todayStr() + '"></label>' +
    (s.fields.expiry ? '<label class="fld"><span>Expiry date (optional)</span><input name="expiry" type="date" value="' + esc(p.expiry || '') + '"></label>' : '') +
    '<label class="tog wide"><span>Use this as the product’s buy price</span><input type="checkbox" name="setbuy" checked></label>' +
    '</div><div class="foot"><button type="button" class="btn" data-a="closeModal">Cancel</button><button class="btn pri" type="submit">Add to stock</button></div></form>');
}
function addPurchase(p, qty, buy, supplier, date, kind){
  state.purchases.push({id:nextId('u', state.purchases), date:date, pid:p.id, name:p.name, qty:qty, buy:buy, supplier:supplier || '', kind:kind});
}

/* product list print */
var plo = {cat:'', stock:true, brand:true, buy:false};
function plRows(){ return state.products.filter(function(p){ return !plo.cat || p.cat === plo.cat; }).sort(function(a,b){ return String(a.code).localeCompare(String(b.code)); }); }
function plPreview(){
  var adm = isAdmin(), s = state.settings; if(!adm) plo.buy = false;
  var rows = plRows();
  var head = '<th>ID</th><th>Product</th>' + (plo.brand ? '<th>Brand</th>' : '') + '<th>Category</th><th class="r">Price</th>' + (plo.stock ? '<th class="r">Stock</th>' : '') + (plo.buy ? '<th class="r">Buy price</th>' : '');
  var body = rows.map(function(p){ return '<tr><td>' + esc(p.code) + '</td><td>' + esc(p.name) + '</td>' + (plo.brand ? '<td>' + esc(p.brand) + '</td>' : '') + '<td>' + esc(p.cat) + '</td><td class="r">' + n2(p.sell) + '</td>' + (plo.stock ? '<td class="r">' + p.stock + '</td>' : '') + (plo.buy ? '<td class="r">' + n2(p.buy) + '</td>' : '') + '</tr>'; }).join('');
  var paper = '<div class="paper a4"><div class="ph">' + (s.logoOn ? '<img src="' + LOGO + '" alt="">' : '') + '<div><h3>' + esc(s.shopName) + '</h3><small>Product list · ' + niceDate(todayStr()) + (plo.cat ? ' · ' + esc(plo.cat) : '') + '</small><small>' + rows.length + ' products · prices in ' + esc(s.currency) + '</small></div></div><table><thead><tr>' + head + '</tr></thead><tbody>' + (body || '<tr><td colspan="6">No products.</td></tr>') + '</tbody></table></div>';
  function cb(k, label){ return '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-pl="' + k + '"' + (plo[k] ? ' checked' : '') + '> ' + label + '</label>'; }
  modal('<h2>Product list</h2><div class="pvbar"><label class="fld"><span>Category</span><select data-pl="cat"><option value="">All categories</option>' + s.categories.map(function(c){ return '<option' + (plo.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
    '<div class="fld"><span>Columns</span><div style="display:flex;gap:14px;flex-wrap:wrap;padding:8px 0">' + cb('brand', 'Brand') + cb('stock', 'Stock') + (adm ? cb('buy', 'Buy price') : '') + '</div></div></div>' +
    '<div class="pvnote">This is the print preview. In the final software this list prints or saves as a PDF from here. This demo cannot open the print dialog.</div>' +
    '<div class="pvbox print-area" id="pvbox">' + paper + '</div><div class="foot"><button class="btn" data-a="plCopy">Copy list</button><button class="btn pri" data-a="closeModal">Close</button></div>', true, 'plist');
}

/* customers */
function custInvoices(c){ return state.invoices.filter(function(i){ return digits(i.phone) === c.phone; }); }
function custStats(c){
  var a = custInvoices(c), tot = 0, due = 0, last = null;
  a.forEach(function(i){ tot += i.total; due += Math.max(0, i.total - i.paid); if(!last || (i.date+i.time+i.no) > (last.date+last.time+last.no)) last = i; });
  return {n:a.length, total:tot, due:due, last:last, list:a};
}
function renderCustomers(){
  view.innerHTML = '<div class="toolbar"><input id="cq" type="search" placeholder="Search by name or phone number" value="' + esc(cq) + '" inputmode="search"></div><div class="card"><div class="list" id="clist"></div></div>';
  fillCustomers();
}
function fillCustomers(){
  var q = cq.trim().toLowerCase(), qd = digits(cq);
  var list = state.customers.filter(function(c){ return !q || c.name.toLowerCase().indexOf(q) > -1 || (qd && c.phone.indexOf(qd) > -1); }).sort(function(a,b){ return a.name.localeCompare(b.name); });
  $('#clist').innerHTML = list.map(function(c){
    var st = custStats(c);
    return '<div class="row"><div class="main1"><strong>' + esc(c.name) + '</strong><span class="meta">' + esc(c.phone) + (c.address ? ' · ' + esc(c.address) : '') + '</span></div>' +
      '<div class="end"><span class="meta num">' + st.n + ' bill' + (st.n===1?'':'s') + ' · ' + money(st.total) + '</span>' + (st.due > 0 ? '<span class="pill bad">Due ' + money(st.due) + '</span>' : '<span class="pill good">No due</span>') + '</div>' +
      '<div class="acts2"><button class="btn sm" data-a="custHist" data-id="' + c.id + '">History</button><button class="btn sm" data-a="newSaleFor" data-id="' + c.id + '">New sale</button></div></div>';
  }).join('') || '<div class="empty">No customer found. A customer is saved automatically when you make a sale with a phone number.</div>';
}
function histModal(id){
  var c = getCust(id), st = custStats(c);
  var list = st.list.slice().sort(function(a,b){ return (b.date+b.time+b.no).localeCompare(a.date+a.time+a.no); });
  modal('<h2>' + esc(c.name) + '</h2><p class="meta" style="margin-top:0">' + esc(c.phone) + (c.address ? ' · ' + esc(c.address) : '') + '</p>' +
    '<div class="sumgrid"><div><small>Bills</small><b>' + st.n + '</b></div><div><small>Total bought</small><b>' + money(st.total) + '</b></div><div><small>Due</small><b>' + money(st.due) + '</b></div></div>' +
    '<div class="list">' + (list.map(function(i){ return invRow(i, true); }).join('') || '<div class="empty">No bills yet.</div>') + '</div>' +
    '<div class="foot"><button class="btn" data-a="editCust" data-id="' + id + '">Edit customer</button>' + (isAdmin() ? '<button class="btn bad" data-a="delCust" data-id="' + id + '">Delete</button>' : '') + '<button class="btn pri" data-a="newSaleFor" data-id="' + id + '">New sale</button></div>', true);
}
function custModal(id){
  var c = id ? getCust(id) : {name:'', phone:'', address:''};
  modal('<h2>' + (id ? 'Edit customer' : 'Add customer') + '</h2><form id="cform" data-id="' + (id||'') + '"><div class="form">' +
    '<label class="fld"><span>Phone number</span><input name="phone" type="tel" inputmode="tel" required value="' + esc(c.phone) + '"></label>' +
    '<label class="fld"><span>Name</span><input name="name" required value="' + esc(c.name) + '"></label>' +
    '<label class="fld wide"><span>Address (optional)</span><input name="address" value="' + esc(c.address) + '"></label></div>' +
    '<div class="foot"><button type="button" class="btn" data-a="closeModal">Cancel</button><button class="btn pri" type="submit">Save</button></div></form>');
}

/* sale */
function renderSale(){
  var s = state.settings, d = draft, adm = isAdmin();
  var invDate = d.date || todayStr();
  view.innerHTML = (d.editing ? '<div class="notice"><p>Editing invoice <b>' + esc(d.editing) + '</b>. Stock is adjusted when you save.</p></div>' : '') +
    '<div class="grid two">' +
    '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px"><h2 style="margin:0">Add products</h2><div style="display:flex;gap:6px;flex-wrap:wrap">' + (adm ? '<button class="btn sm" data-a="quickItem">+ New item</button>' : '') + '<button class="btn sm" data-a="customLine">+ Custom line</button></div></div>' +
    pkChips() + '<input id="sq" type="search" placeholder="Search name, product ID, brand or SKU" value="' + esc(d.q) + '"><div class="pick" id="picker"></div></div>' +
    '<div class="card"><h2>' + (d.editing ? 'Invoice ' + esc(d.editing) : 'New invoice') + '</h2>' +
    '<div class="form"><label class="fld"><span>Customer phone</span><input data-d="phone" type="tel" inputmode="tel" value="' + esc(d.phone) + '" placeholder="01XXXXXXXXX"></label>' +
    '<label class="fld"><span>Customer name</span><input data-d="customer" value="' + esc(d.customer) + '" placeholder="Walk-in customer"></label>' +
    '<label class="fld"><span>Address (optional)</span><input data-d="address" value="' + esc(d.address) + '"></label>' +
    '<label class="fld"><span>Date</span><input data-d="date" type="date" value="' + invDate + '"></label></div>' +
    '<div id="sgBox"></div><div id="cinfo"></div>' +
    '<div id="cartItems" style="margin-top:6px"></div>' +
    '<dl class="tot" id="totals"></dl>' +
    '<div class="form" style="margin-top:12px"><label class="fld"><span>Payment method</span><select data-d="method">' + s.payments.map(function(m){ return '<option' + (m===d.method?' selected':'') + '>' + esc(m) + '</option>'; }).join('') + '</select></label>' +
    '<label class="fld"><span>Note (optional)</span><input data-d="note" value="' + esc(d.note) + '"></label></div>' +
    '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px;flex-wrap:wrap"><button class="btn" data-a="clearCart">Clear</button><button class="btn pri" data-a="saveInvoice">' + (d.editing ? 'Update invoice' : 'Save invoice') + '</button></div></div></div>';
  renderPicker(); renderCart(); renderCust();
}
function renderPicker(){
  var q = draft.q.toLowerCase();
  var list = state.products.filter(function(p){ return !q || (p.name + ' ' + p.brand + ' ' + p.sku + ' ' + p.cat + ' ' + p.code).toLowerCase().indexOf(q) > -1; }).slice(0, 10);
  $('#picker').innerHTML = list.map(function(p){
    var a = avail(p.id);
    return '<button data-a="addItem" data-id="' + p.id + '"' + (a<=0?' disabled':'') + '><span><b>' + esc(p.name) + '</b><br><span class="meta">' + esc(p.code) + ' · ' + esc(p.cat) + (p.brand ? ' · ' + esc(p.brand) : '') + ' · ' + (a<=0 ? 'out of stock' : a + ' in stock') + '</span></span><b class="num">' + money(p.sell) + '</b></button>';
  }).join('') || '<div class="empty">No product found. Use “New item” to add it.</div>';
}
function renderCart(){
  var d = draft, adm = isAdmin();
  $('#cartItems').innerHTML = d.items.map(function(it,i){
    return '<div class="cart"><div class="nm">' + esc(it.name) + (it.pid ? '' : ' <span class="pill">custom</span>') + '</div><div class="amt num" id="lt' + i + '" style="font-weight:700">' + money(it.qty*it.price) + '</div>' +
      '<div class="ctrl"><div class="step"><button data-a="qtyMinus" data-i="' + i + '" aria-label="Less">−</button><input data-c="qty" data-i="' + i + '" type="number" min="1" inputmode="numeric" value="' + it.qty + '"><button data-a="qtyPlus" data-i="' + i + '" aria-label="More">+</button></div>' +
      '<label class="fld" style="flex-direction:row;align-items:center;gap:6px"><span>Sold price</span><input class="pr' + (it.needPrice && !it.price ? ' need' : '') + '" data-c="price" data-i="' + i + '" type="number" min="0" step="any" inputmode="decimal" placeholder="price" value="' + (it.needPrice && !it.price ? '' : it.price) + '"' + (adm || it.needPrice ? '' : ' disabled') + '></label>' +
      '<button class="btn sm bad" data-a="rmItem" data-i="' + i + '">Remove</button></div>' +
      '</div>';
  }).join('') || '<div class="empty">Cart is empty. Tap a product on the left to add it.</div>';
  renderTotals();
}
function renderTotals(){
  var d = draft, c = calc(d), s = state.settings;
  $('#totals').innerHTML = '<dt>Subtotal</dt><dd class="num">' + money(c.sub) + '</dd>' +
    '<dt>Discount</dt><dd style="display:flex;gap:6px;justify-content:flex-end;align-items:center"><input data-d="discount" type="number" min="0" step="any" inputmode="decimal" value="' + (d.discount||'') + '" placeholder="0" style="width:90px"><select data-d="discType" aria-label="Discount type" style="width:76px"><option value="amt"' + (d.discType === 'pct' ? '' : ' selected') + '>' + esc(s.currency) + '</option><option value="pct"' + (d.discType === 'pct' ? ' selected' : '') + '>%</option></select></dd>' +
    (d.discType === 'pct' ? '<dt>Discount amount</dt><dd class="num" id="dscAmt">' + money(c.disc) + '</dd>' : '') +
    (s.taxPct > 0 ? '<dt>VAT ' + s.taxPct + '%</dt><dd class="num">' + money(c.tax) + '</dd>' : '') +
    '<dt class="big" style="color:var(--ink)">Total</dt><dd class="big num" id="gt">' + money(c.total) + '</dd>' +
    '<dt>Paid now</dt><dd><input data-d="paid" type="number" min="0" step="any" inputmode="decimal" value="' + (d.paid==null ? c.total : d.paid) + '"></dd>' +
    '<dt>Due</dt><dd class="num" id="dueV" style="color:' + (c.due>0?'var(--bad)':'var(--good)') + '">' + money(c.due) + '</dd>' +
    '';
}
function refreshTotalsText(){
  var c = calc(draft), g = $('#gt'), du = $('#dueV'); if(!g) return;
  g.textContent = money(c.total); du.textContent = money(c.due); du.style.color = c.due>0 ? 'var(--bad)' : 'var(--good)';
  var paid = document.querySelector('[data-d="paid"]'); if(paid && draft.paid==null) paid.value = c.total;
  var tt = document.querySelectorAll('#totals dd.num'); if(tt[0]) tt[0].textContent = money(c.sub);
  var da = $('#dscAmt'); if(da) da.textContent = money(c.disc);
}
/* customer lookup on the sale screen */
function custMatches(){
  if(draft.cid) return [];
  var p = digits(draft.phone), nm = draft.customer.trim().toLowerCase();
  return state.customers.filter(function(c){ return (p.length >= 3 && c.phone.indexOf(p) > -1) || (nm.length >= 2 && c.name.toLowerCase().indexOf(nm) > -1); }).slice(0, 5);
}
function setField(k, v){ var el = document.querySelector('[data-d="' + k + '"]'); if(el) el.value = v; }
function pickCustomer(id){
  var c = getCust(id); if(!c) return;
  draft.cid = id; draft.customer = c.name; draft.phone = c.phone; draft.address = c.address || '';
  setField('customer', c.name); setField('phone', c.phone); setField('address', draft.address);
  renderCust();
}
function updateCust(){
  var p = digits(draft.phone);
  if(p.length >= 10){ var ex = state.customers.filter(function(c){ return c.phone === p; })[0]; if(ex && draft.cid !== ex.id){ pickCustomer(ex.id); return; } }
  if(draft.cid){ var c = getCust(draft.cid); if(!c || digits(draft.phone) !== c.phone) draft.cid = null; }
  renderCust();
}
function renderCust(){
  var box = $('#sgBox'), info = $('#cinfo'); if(!box || !info) return;
  if(draft.cid){
    var c = getCust(draft.cid);
    if(c){
      var st = custStats(c);
      box.innerHTML = '';
      info.innerHTML = '<div class="cinfo"><div class="hd"><div><b>' + esc(c.name) + '</b><br><span class="meta">' + esc(c.phone) + (c.address ? ' · ' + esc(c.address) : '') + '</span></div>' +
        '<div style="text-align:right"><span class="meta num">' + st.n + ' bill' + (st.n===1?'':'s') + ' · ' + money(st.total) + ' bought</span><br>' + (st.due > 0 ? '<span class="pill bad">Previous due ' + money(st.due) + '</span>' : '<span class="pill good">No previous due</span>') + '</div></div>' +
        '<div class="bt">' + (st.last ? '<button class="btn sm" data-a="repeatLast">Repeat last order</button>' : '') + '<button class="btn sm" data-a="custHist" data-id="' + c.id + '">History</button><button class="btn sm" data-a="unpick">Change customer</button></div></div>';
      return;
    }
    draft.cid = null;
  }
  info.innerHTML = '';
  var m = custMatches();
  box.innerHTML = m.length ? '<div class="sgl"><div class="hd">Known customers. Tap one to fill everything.</div>' + m.map(function(c){ return '<button data-a="pickCust" data-id="' + c.id + '"><span><b>' + esc(c.name) + '</b><br><span class="meta">' + esc(c.phone) + '</span></span><span class="meta">' + custStats(c).n + ' bills</span></button>'; }).join('') + '</div>' : '';
}
function saveInvoice(){
  var d = draft;
  if(!d.items.length){ toast('Add at least one product'); return; }
  var miss = d.items.filter(function(it){ return it.needPrice && !(it.price > 0); })[0];
  if(miss){ toast('Enter the price for ' + miss.name); return; }
  var c = calc(d), old = d.editing ? getInv(d.editing) : null, s = state.settings;
  if(old) old.items.forEach(function(it){ var p = getProd(it.pid); if(p) p.stock += it.qty; });
  d.items.forEach(function(it){ var p = getProd(it.pid); if(p) p.stock = Math.max(0, p.stock - it.qty); });
  var ph = digits(d.phone), cust = ph ? state.customers.filter(function(x){ return x.phone === ph; })[0] : null;
  var name = d.customer.trim() || (cust ? cust.name : '');
  if(ph){
    if(cust){ if(d.customer.trim()) cust.name = d.customer.trim(); if(d.address.trim()) cust.address = d.address.trim(); }
    else { cust = {id:nextId('c', state.customers), name:name || ph, phone:ph, address:d.address.trim()}; state.customers.push(cust); }
  }
  var inv = {
    no: old ? old.no : null, date: d.date || (old ? old.date : todayStr()), time: old ? old.time : nowTime(),
    customer: name, phone: ph, address: d.address.trim(),
    items: d.items.map(function(it){ return {pid:it.pid, name:it.name, qty:it.qty, price:it.price, buy:it.buy||0}; }),
    discount: c.disc, discPct: d.discType === 'pct' ? Math.min(+d.discount || 0, 100) : 0, taxPct: s.taxPct, tax: c.tax, total: c.total, paid: c.paid, method: d.method, note: d.note.trim(), by: old ? old.by : me.name
  };
  if(old){ state.invoices[state.invoices.indexOf(old)] = inv; }
  else {
    var no; do { no = s.invoicePrefix + s.nextNo; s.nextNo++; } while(getInv(no));
    inv.no = no; state.invoices.push(inv);
  }
  persist(); draft = newDraft();
  entryPending = !old;
  toast(old ? 'Invoice updated' : 'Invoice saved');
  location.hash = '#invoices';
  previewInvoice(inv.no);
}

/* invoices */
function renderInvoices(){
  view.innerHTML = '<div class="toolbar"><input id="iq" type="search" placeholder="Find by invoice number, name or phone" value="' + esc(iFilter.q) + '" inputmode="search">' +
    ['all:All','today:Today','month:This month','due:Due only'].map(function(x){ var p = x.split(':'); return '<button class="chip' + (iFilter.f===p[0]?' on':'') + '" data-a="invFilter" data-f="' + p[0] + '">' + p[1] + '</button>'; }).join('') +
    '</div><div class="card"><div class="list" id="ilist"></div></div>';
  fillInvoices();
}
function fillInvoices(){
  var q = iFilter.q.trim().toLowerCase(), t = todayStr();
  var list = state.invoices.filter(function(i){
    if(iFilter.f==='today' && i.date!==t) return false;
    if(iFilter.f==='month' && i.date.slice(0,7)!==t.slice(0,7)) return false;
    if(iFilter.f==='due' && i.total - i.paid <= 0) return false;
    return !q || (i.no + ' ' + i.customer + ' ' + i.phone).toLowerCase().indexOf(q) > -1;
  }).sort(function(a,b){ return (b.date+b.time+b.no).localeCompare(a.date+a.time+a.no); });
  $('#ilist').innerHTML = list.map(function(i){ return invRow(i,true); }).join('') || '<div class="empty">No invoice found.</div>';
}
function paperDoc(inv, label){
  var s = state.settings, due = Math.max(0, inv.total - inv.paid), p80 = s.paper==='p80';
  var rows = inv.items.map(function(it,i){ return '<tr><td>' + (i+1) + '</td><td>' + esc(it.name) + '</td><td class="r">' + it.qty + '</td><td class="r">' + n2(it.price) + '</td><td class="r">' + n2(it.qty*it.price) + '</td></tr>'; }).join('');
  return '<div class="paper ' + (p80?'p80':'a4') + '"><span class="tag">' + label + '</span>' +
    '<div class="ph">' + (s.logoOn ? '<img src="' + LOGO + '" alt="">' : '') + '<div><h3>' + esc(s.shopName) + '</h3><small>' + esc(s.address) + '</small><small>' + esc(s.phone) + (s.email ? ' · ' + esc(s.email) : '') + '</small></div></div>' +
    '<div class="ib"><div><b>Invoice ' + esc(inv.no) + '</b><br>' + niceDate(inv.date) + ', ' + esc(inv.time) + (inv.by ? '<br>Served by ' + esc(inv.by) : '') + '</div><div>' + esc(inv.customer || 'Walk-in customer') + (inv.phone ? '<br>' + esc(inv.phone) : '') + (inv.address ? '<br>' + esc(inv.address) : '') + '</div></div>' +
    '<table><thead><tr><th>#</th><th>Item</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Total</th></tr></thead><tbody>' + rows + '</tbody></table>' +
    '<div class="sum"><div><span>Subtotal</span><span>' + money(invGross(inv)) + '</span></div>' +
    (inv.discount ? '<div><span>Discount' + (inv.discPct ? ' (' + inv.discPct + '%)' : '') + '</span><span>− ' + money(inv.discount) + '</span></div>' : '') +
    (inv.tax ? '<div><span>VAT ' + inv.taxPct + '%</span><span>' + money(inv.tax) + '</span></div>' : '') +
    '<div class="gt"><span>Total</span><span>' + money(inv.total) + '</span></div>' +
    '<div><span>Paid (' + esc(inv.method) + ')</span><span>' + money(inv.paid) + '</span></div>' +
    (due > 0 ? '<div><b>Due</b><b>' + money(due) + '</b></div>' : '') + '</div>' +
    '<span class="stamp ' + (due>0?'due':'paid') + '">' + (due>0?'DUE':'PAID') + '</span>' +
    (inv.note ? '<div style="margin-top:8px">Note: ' + esc(inv.note) + '</div>' : '') +
    (s.signatures && !p80 ? '<div class="sig"><span>Customer signature</span><span>Authorised signature</span></div>' : '') +
    (s.terms ? '<div class="ft" style="font-size:11px">' + esc(s.terms) + '</div>' : '') +
    (s.footer ? '<div class="ft"><b>' + esc(s.footer) + '</b></div>' : '') + '</div>';
}
function previewInvoice(no){
  var inv = getInv(no); if(!inv) return;
  previewNo = no;
  var s = state.settings;
  var docs = (s.copies==='customer' || s.copies==='both' ? paperDoc(inv,'Customer copy') : '') + (s.copies==='shop' || s.copies==='both' ? paperDoc(inv,'Shop copy') : '');
  var cost = '';
  modal('<h2>Invoice ' + esc(inv.no) + '</h2><div class="pvbar">' +
    '<label class="fld"><span>Copies</span><select data-p="copies">' + [['both','Customer + shop copy'],['customer','Customer copy only'],['shop','Shop copy only']].map(function(o){ return '<option value="' + o[0] + '"' + (s.copies===o[0]?' selected':'') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
    '<label class="fld"><span>Paper</span><select data-p="paper"><option value="a4"' + (s.paper==='a4'?' selected':'') + '>A4 / Letter</option><option value="p80"' + (s.paper==='p80'?' selected':'') + '>80mm receipt</option></select></label></div>' +
    '<div class="pvnote">This is the print preview. The Print button works in the final software; this demo cannot open the print dialog.</div>' +
    '<div class="pvbox print-area" id="pvbox">' + docs + '</div>' + cost +
    '<div class="foot">' + (isAdmin() ? '<button class="btn" data-a="editInv" data-no="' + esc(inv.no) + '">Edit invoice</button>' : '') + '<button class="btn" data-a="rtFromInv" data-no="' + esc(inv.no) + '">Return / exchange</button>' + '<button class="btn pri" data-a="closeModal">Close</button></div>', true, 'preview');
}

/* reports */
function renderReports(){
  if(!rp.from){ var t = todayStr(); rp.from = t.slice(0,8) + '01'; rp.to = t; }
  if(!rp.days) rp.days = state.settings.expiryDays;
  view.innerHTML = '<div class="toolbar" style="gap:6px">' + [['daily','Daily buy & sell'],['profit','Profit & cost'],['cash','Cash & money'],['stock','Stock'],['expiry','Expiry'],['short','Shortage']].map(function(x){ return '<button class="chip' + (rp.tab===x[0]?' on':'') + '" data-a="rpTab" data-t="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
    '<button class="btn" data-a="rpPrint" style="margin-left:auto">Print preview</button><button class="btn" data-a="rpCopy">Copy report</button></div><div id="rbody"></div>';
  fillReport();
}
function fillReport(){ var b = $('#rbody'); if(b) b.innerHTML = ({daily:rDaily, profit:rProfit, cash:rCash, stock:rStock, expiry:rExpiry, short:rShort})[rp.tab](); }
function dailyRows(from, to){
  var map = {};
  function row(d){ return map[d] || (map[d] = {date:d, bills:0, gross:0, sold:0, cost:0, disc:0, paid:0, due:0, bought:0, profit:0}); }
  state.invoices.forEach(function(inv){
    if(inv.date < from || inv.date > to) return;
    var r = row(inv.date); r.bills++; r.gross += invGross(inv); r.sold += inv.total; r.cost += invCost(inv); r.disc += inv.discount||0; r.paid += inv.paid; r.due += Math.max(0, inv.total - inv.paid);
  });
  state.returns.forEach(function(x){ if(x.date < from || x.date > to) return; var r = row(x.date), g = rtGross(x); r.gross += g; r.sold += g; r.cost += rtCost(x); r.paid += rtCash(x); });
  state.purchases.forEach(function(u){ if(u.date < from || u.date > to) return; row(u.date).bought += u.qty*u.buy; });
  return Object.keys(map).map(function(k){ var r = map[k]; r.profit = r2(r.gross - r.cost - r.disc); return r; }).sort(function(a,b){ return b.date.localeCompare(a.date); });
}
function rDaily(){
  var rows = dailyRows(rp.from, rp.to), T = {bills:0, sold:0, cost:0, disc:0, paid:0, due:0, bought:0, profit:0};
  rows.forEach(function(r){ for(var k in T) T[k] += r[k]; });
  var h = '<div class="form" style="margin-bottom:10px"><label class="fld"><span>From</span><input type="date" data-r="from" value="' + rp.from + '"></label><label class="fld"><span>To</span><input type="date" data-r="to" value="' + rp.to + '"></label></div>' +
    '<div class="toolbar" style="gap:6px">' + [['today','Today'],['yest','Yesterday'],['week','Last 7 days'],['month','This month']].map(function(x){ return '<button class="chip" data-a="rpQuick" data-q="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
    '<div class="sumgrid"><div><small>Sold (sell)</small><b>' + money(T.sold) + '</b></div><div><small>Purchased (buy)</small><b>' + money(T.bought) + '</b></div><div><small>Profit on sales</small><b>' + money(T.profit) + '</b></div><div><small>Collected</small><b>' + money(T.paid) + '</b></div><div><small>Due given</small><b>' + money(T.due) + '</b></div><div><small>Discount</small><b>' + money(T.disc) + '</b></div></div>';
  h += '<div class="tblw"><table class="tbl"><thead><tr><th>Date</th><th class="r">Bills</th><th class="r">Sold</th><th class="r">Bought</th><th class="r">Profit</th><th class="r">Due</th></tr></thead><tbody>' +
    (rows.map(function(r){ return '<tr class="click" data-a="dayDetail" data-d="' + r.date + '"><td>' + niceDate(r.date) + '<span class="sub">' + wday(r.date) + ', tap for details</span></td><td class="r num">' + r.bills + '</td><td class="r num">' + n2(r.sold) + '</td><td class="r num">' + n2(r.bought) + '</td><td class="r num">' + n2(r.profit) + '</td><td class="r num">' + n2(r.due) + '</td></tr>'; }).join('') || '<tr><td colspan="6" class="empty">No sales or purchases in this period.</td></tr>') +
    '</tbody><tfoot><tr><td>Total</td><td class="r num">' + T.bills + '</td><td class="r num">' + n2(T.sold) + '</td><td class="r num">' + n2(T.bought) + '</td><td class="r num">' + n2(T.profit) + '</td><td class="r num">' + n2(T.due) + '</td></tr></tfoot></table></div>';
  return h + rtReportBox(rp.from, rp.to);
}
function dayModal(d){
  var items = {}, bills = 0, T = {gross:0, sold:0, cost:0, disc:0, paid:0, due:0, bought:0};
  state.invoices.forEach(function(inv){
    if(inv.date !== d) return;
    bills++; T.gross += invGross(inv); T.sold += inv.total; T.cost += invCost(inv); T.disc += inv.discount||0; T.paid += inv.paid; T.due += Math.max(0, inv.total - inv.paid);
    inv.items.forEach(function(it){ var a = items[it.name] || (items[it.name] = {qty:0, sell:0, cost:0}); a.qty += it.qty; a.sell += it.qty*it.price; a.cost += it.qty*(it.buy||0); });
  });
  state.returns.forEach(function(x){ if(x.date !== d) return; var g = rtGross(x); T.gross += g; T.sold += g; T.cost += rtCost(x); T.paid += rtCash(x); });
  var pur = state.purchases.filter(function(u){ return u.date === d; });
  pur.forEach(function(u){ T.bought += u.qty*u.buy; });
  var profit = r2(T.gross - T.cost - T.disc);
  var names = Object.keys(items).sort();
  modal('<h2>' + niceDate(d) + ' (' + wday(d) + ')</h2>' +
    '<div class="sumgrid"><div><small>Sold (sell)</small><b>' + money(T.sold) + '</b></div><div><small>Buy cost of items sold</small><b>' + money(T.cost) + '</b></div><div><small>Profit</small><b>' + money(profit) + '</b></div><div><small>Stock purchased (buy)</small><b>' + money(T.bought) + '</b></div><div><small>Collected</small><b>' + money(T.paid) + '</b></div><div><small>Collected minus purchase</small><b>' + money(T.paid - T.bought) + '</b></div></div>' +
    '<h3>Items sold (' + bills + ' bill' + (bills===1?'':'s') + ')</h3><div class="tblw"><table class="tbl" style="min-width:440px"><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Buy</th><th class="r">Sold</th><th class="r">Profit</th></tr></thead><tbody>' +
    (names.map(function(n){ var a = items[n]; return '<tr><td>' + esc(n) + '</td><td class="r num">' + a.qty + '</td><td class="r num">' + n2(a.cost) + '</td><td class="r num">' + n2(a.sell) + '</td><td class="r num">' + n2(a.sell - a.cost) + '</td></tr>'; }).join('') || '<tr><td colspan="5" class="empty">No sales.</td></tr>') + '</tbody></table></div>' +
    rtReportBox(d, d) +
    '<h3 style="margin-top:14px">Stock purchased</h3><div class="tblw"><table class="tbl" style="min-width:440px"><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Buy price</th><th class="r">Amount</th></tr></thead><tbody>' +
    (pur.map(function(u){ return '<tr><td>' + esc(u.name) + (u.supplier ? '<span class="sub">' + esc(u.supplier) + '</span>' : '') + '</td><td class="r num">' + u.qty + '</td><td class="r num">' + n2(u.buy) + '</td><td class="r num">' + n2(u.qty*u.buy) + '</td></tr>'; }).join('') || '<tr><td colspan="4" class="empty">No purchases.</td></tr>') + '</tbody></table></div>' +
    '<div class="foot"><button class="btn pri" data-a="closeModal">Close</button></div>', true);
}
function rpRange(){
  return '<div class="form" style="margin-bottom:10px"><label class="fld"><span>From</span><input type="date" data-r="from" value="' + rp.from + '"></label><label class="fld"><span>To</span><input type="date" data-r="to" value="' + rp.to + '"></label></div>' +
    '<div class="toolbar" style="gap:6px">' + [['today','Today'],['yest','Yesterday'],['week','Last 7 days'],['month','This month']].map(function(x){ return '<button class="chip" data-a="rpQuick" data-q="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
}
function rProfit(){
  var list = state.invoices.filter(function(i){ return i.date >= rp.from && i.date <= rp.to; }).sort(function(a,b){ return (b.date+b.time+b.no).localeCompare(a.date+a.time+a.no); });
  var T = {sold:0, cost:0, disc:0, profit:0}, byp = {};
  list.forEach(function(inv){
    T.sold += inv.total; T.cost += invCost(inv); T.disc += inv.discount || 0; T.profit += invProfit(inv);
    inv.items.forEach(function(it){ var a = byp[it.name] || (byp[it.name] = {qty:0, sell:0, cost:0}); a.qty += it.qty; a.sell += it.qty * it.price; a.cost += it.qty * (it.buy || 0); });
  });
  state.returns.forEach(function(x){
    if(x.date < rp.from || x.date > rp.to) return;
    var g = rtGross(x), c = rtCost(x); T.sold += g; T.cost += c; T.profit += g - c;
    (x.ret || []).forEach(function(it){ var a = byp[it.name] || (byp[it.name] = {qty:0, sell:0, cost:0}); a.qty -= it.qty; a.sell -= it.qty * it.price; if(it.restock) a.cost -= it.qty * (it.buy || 0); });
    (x.take || []).forEach(function(it){ var a = byp[it.name] || (byp[it.name] = {qty:0, sell:0, cost:0}); a.qty += it.qty; a.sell += it.qty * it.price; a.cost += it.qty * (it.buy || 0); });
  });
  var names = Object.keys(byp).sort(function(a, b){ return (byp[b].sell - byp[b].cost) - (byp[a].sell - byp[a].cost); });
  return rpRange() +
    '<div class="sumgrid"><div><small>Sold, after discount</small><b>' + money(T.sold) + '</b></div><div><small>Buy cost of items sold</small><b>' + money(T.cost) + '</b></div><div><small>Discount given</small><b>' + money(T.disc) + '</b></div><div><small>Profit</small><b>' + money(T.profit) + '</b></div></div>' +
    '<h3>By product</h3><div class="tblw"><table class="tbl"><thead><tr><th>Product</th><th class="r">Qty</th><th class="r">Buy cost</th><th class="r">Sold</th><th class="r">Profit</th><th class="r">Margin</th></tr></thead><tbody>' +
    (names.map(function(n){ var a = byp[n], pr = a.sell - a.cost; return '<tr><td>' + esc(n) + '</td><td class="r num">' + a.qty + '</td><td class="r num">' + n2(a.cost) + '</td><td class="r num">' + n2(a.sell) + '</td><td class="r num">' + n2(pr) + '</td><td class="r num">' + (a.sell ? Math.round(pr / a.sell * 100) : 0) + '%</td></tr>'; }).join('') || '<tr><td colspan="6" class="empty">No sales in this period.</td></tr>') +
    '</tbody></table></div>' +
    '<h3 style="margin-top:14px">By invoice <span class="meta">(tap a row for the lines)</span></h3><div class="tblw"><table class="tbl"><thead><tr><th>Invoice</th><th class="r">Sold</th><th class="r">Buy cost</th><th class="r">Profit</th></tr></thead><tbody>' +
    (list.map(function(i){ return '<tr class="click" data-a="invCostView" data-no="' + esc(i.no) + '"><td>' + esc(i.no) + '<span class="sub">' + niceDate(i.date) + ' · ' + esc(i.customer || 'Walk-in customer') + '</span></td><td class="r num">' + n2(i.total) + '</td><td class="r num">' + n2(invCost(i)) + '</td><td class="r num">' + n2(invProfit(i)) + '</td></tr>'; }).join('') || '<tr><td colspan="4" class="empty">No invoices in this period.</td></tr>') +
    '</tbody><tfoot><tr><td>Total</td><td class="r num">' + n2(T.sold) + '</td><td class="r num">' + n2(T.cost) + '</td><td class="r num">' + n2(T.profit) + '</td></tr></tfoot></table></div>' + rtReportBox(rp.from, rp.to);
}
function rStock(){
  var list = state.products.filter(function(p){
    if(rp.cat && p.cat !== rp.cat) return false;
    if(rp.sf==='in') return p.stock > 0;
    if(rp.sf==='low') return p.stock > 0 && p.stock <= minOf(p);
    if(rp.sf==='out') return p.stock <= 0;
    return true;
  }).sort(function(a,b){ return a.name.localeCompare(b.name); });
  var u = 0, cv = 0, sv = 0;
  list.forEach(function(p){ u += p.stock; cv += p.stock*p.buy; sv += p.stock*p.sell; });
  return '<div class="toolbar"><select data-r="cat"><option value="">All categories</option>' + state.settings.categories.map(function(c){ return '<option' + (rp.cat===c?' selected':'') + '>' + esc(c) + '</option>'; }).join('') + '</select>' +
    [['all','All'],['in','In stock'],['low','Low'],['out','Out']].map(function(x){ return '<button class="chip' + (rp.sf===x[0]?' on':'') + '" data-a="rpSf" data-f="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
    '<div class="sumgrid"><div><small>Products</small><b>' + list.length + '</b></div><div><small>Units</small><b>' + u + '</b></div><div><small>Stock at buy price</small><b>' + money(cv) + '</b></div><div><small>Stock at sold price</small><b>' + money(sv) + '</b></div><div><small>Expected profit</small><b>' + money(sv - cv) + '</b></div></div>' +
    '<div class="tblw"><table class="tbl"><thead><tr><th>Product</th><th class="r">Qty</th><th class="r">Buy</th><th class="r">Sold</th><th class="r">Stock cost</th><th class="r">Stock sell</th></tr></thead><tbody>' +
    (list.map(function(p){ return '<tr><td>' + esc(p.name) + '<span class="sub">' + esc(p.code) + ' · ' + esc(p.cat) + '</span></td><td class="r num">' + p.stock + '</td><td class="r num">' + n2(p.buy) + '</td><td class="r num">' + n2(p.sell) + '</td><td class="r num">' + n2(p.stock*p.buy) + '</td><td class="r num">' + n2(p.stock*p.sell) + '</td></tr>'; }).join('') || '<tr><td colspan="6" class="empty">No product matches.</td></tr>') +
    '</tbody><tfoot><tr><td>Total</td><td class="r num">' + u + '</td><td></td><td></td><td class="r num">' + n2(cv) + '</td><td class="r num">' + n2(sv) + '</td></tr></tfoot></table></div>';
}
function rExpiry(){
  var withExp = state.products.filter(function(p){ return p.expiry; });
  var rows = withExp.map(function(p){ return {p:p, left:dayDiff(p.expiry)}; }).filter(function(r){ return r.left <= rp.days; }).sort(function(a,b){ return a.left - b.left; });
  var eN = 0, eC = 0, sN = 0, sC = 0;
  rows.forEach(function(r){ if(r.left < 0){ eN++; eC += r.p.stock*r.p.buy; } else { sN++; sC += r.p.stock*r.p.buy; } });
  return '<div class="toolbar"><select data-r="days">' + [7,15,30,60,90].map(function(d){ return '<option value="' + d + '"' + (+rp.days===d?' selected':'') + '>Expiring within ' + d + ' days</option>'; }).join('') + '</select></div>' +
    '<div class="sumgrid"><div><small>Already expired</small><b>' + eN + ' items</b></div><div><small>Stock cost lost</small><b>' + money(eC) + '</b></div><div><small>Expiring soon</small><b>' + sN + ' items</b></div><div><small>Stock cost at risk</small><b>' + money(sC) + '</b></div></div>' +
    '<div class="tblw"><table class="tbl"><thead><tr><th>Product</th><th>Expiry</th><th>Status</th><th class="r">Qty</th><th class="r">Stock cost</th></tr></thead><tbody>' +
    (rows.map(function(r){ var p = r.p; return '<tr><td>' + esc(p.name) + '<span class="sub">' + esc(p.cat) + '</span></td><td>' + niceDate(p.expiry) + '</td><td>' + (r.left < 0 ? '<span class="pill bad">Expired ' + (-r.left) + 'd ago</span>' : '<span class="pill warn">' + r.left + ' days left</span>') + '</td><td class="r num">' + p.stock + '</td><td class="r num">' + n2(p.stock*p.buy) + '</td></tr>'; }).join('') || '<tr><td colspan="5" class="empty">Nothing expired or expiring in this period.</td></tr>') +
    '</tbody></table></div><p class="meta">' + (state.products.length - withExp.length) + ' product' + (state.products.length - withExp.length === 1 ? ' has' : 's have') + ' no expiry date. Add one with Edit on the product.</p>';
}
function rShort(){
  var rows = state.products.filter(function(p){ return p.stock <= minOf(p); }).map(function(p){ var m = minOf(p); return {p:p, min:m, order:Math.max(m*2 - p.stock, 1)}; }).sort(function(a,b){ return a.p.stock - b.p.stock; });
  var est = 0; rows.forEach(function(r){ est += r.order*r.p.buy; });
  return '<div class="sumgrid"><div><small>Products short</small><b>' + rows.length + '</b></div><div><small>Estimated purchase cost</small><b>' + money(est) + '</b></div></div>' +
    '<div class="tblw"><table class="tbl"><thead><tr><th>Product</th><th class="r">In stock</th><th class="r">Minimum</th><th class="r">Order qty</th><th class="r">Buy price</th><th class="r">Est. cost</th></tr></thead><tbody>' +
    (rows.map(function(r){ return '<tr><td>' + esc(r.p.name) + '<span class="sub">' + esc(r.p.cat) + '</span></td><td class="r num">' + (r.p.stock <= 0 ? '<span class="pill bad">0</span>' : r.p.stock) + '</td><td class="r num">' + r.min + '</td><td class="r num"><b>' + r.order + '</b></td><td class="r num">' + n2(r.p.buy) + '</td><td class="r num">' + n2(r.order*r.p.buy) + '</td></tr>'; }).join('') || '<tr><td colspan="6" class="empty">No product is short right now.</td></tr>') +
    '</tbody><tfoot><tr><td colspan="5">Estimated total</td><td class="r num">' + n2(est) + '</td></tr></tfoot></table></div><p class="meta">Order qty brings the stock up to twice the minimum. Set a minimum on each product, or a shop default in Settings.</p>';
}

/* packages */
var pk = null;
function pkChips(){
  if(!state.packages.length) return '';
  return '<div class="meta" style="margin:0 0 6px;font-weight:600">Packages: tap one to add all its items</div><div class="pkrow">' +
    state.packages.map(function(k){ return '<button class="chip" data-a="usePkg" data-id="' + k.id + '">' + esc(k.name) + ' <span class="meta">(' + k.items.length + ')</span></button>'; }).join('') + '</div>';
}
function renderPackages(){
  view.innerHTML = '<p class="meta" style="margin-top:0">Save a set of items under one name in advance. When a customer comes, tap the package on the sale screen and fill in only the prices.</p><div class="card"><div class="list" id="pklist"></div></div>';
  fillPackages();
}
function fillPackages(){
  $('#pklist').innerHTML = state.packages.map(function(k){
    return '<div class="row"><div class="main1"><strong>' + esc(k.name) + '</strong><span class="meta">' + k.items.map(function(i){ return esc(i.name) + (i.qty > 1 ? ' x' + i.qty : '') + (i.price ? '' : ' (price at sale)'); }).join(', ') + '</span></div>' +
      '<div class="end"><span class="pill">' + k.items.length + ' item' + (k.items.length === 1 ? '' : 's') + '</span></div>' +
      '<div class="acts2"><button class="btn sm pri" data-a="usePkgGo" data-id="' + k.id + '">Use in sale</button><button class="btn sm" data-a="editPkg" data-id="' + k.id + '">Edit</button><button class="btn sm bad" data-a="delPkg" data-id="' + k.id + '">Delete</button></div></div>';
  }).join('') || '<div class="empty">No package yet. Use “New package”.</div>';
}
function pkModal(id){
  var k = id ? getPkg(id) : {name:'', items:[]};
  pk = {id:id || null, name:k.name, items:k.items.map(function(i){ return {pid:i.pid, name:i.name, qty:i.qty, price:i.price || 0}; })};
  renderPk();
}
function renderPk(){
  var opts = state.products.slice().sort(function(a,b){ return a.name.localeCompare(b.name); }).map(function(p){ return '<option value="' + p.id + '">' + esc(p.code + ' · ' + p.name) + '</option>'; }).join('');
  modal('<h2>' + (pk.id ? 'Edit package' : 'New package') + '</h2><label class="fld"><span>Package name</span><input data-k="name" value="' + esc(pk.name) + '" placeholder="e.g. New phone starter pack"></label>' +
    '<h3 style="margin-top:14px">Items in this package</h3>' +
    (pk.items.map(function(it,i){
      return '<div class="cart"><div class="nm">' + esc(it.name) + (it.pid ? '' : ' <span class="pill">name only</span>') + '</div><button class="btn sm bad" data-a="pkRm" data-i="' + i + '">Remove</button>' +
        '<div class="ctrl"><label class="fld" style="flex-direction:row;align-items:center;gap:6px"><span>Qty</span><input style="width:70px" data-k="qty" data-i="' + i + '" type="number" min="1" value="' + it.qty + '"></label>' +
        '<label class="fld" style="flex-direction:row;align-items:center;gap:6px"><span>Default price</span><input style="width:120px" data-k="price" data-i="' + i + '" type="number" min="0" step="any" value="' + (it.price || '') + '" placeholder="fill at sale"></label></div></div>';
    }).join('') || '<div class="empty">No items yet. Add some below.</div>') +
    '<div class="form" style="margin-top:12px"><div class="fld"><span>Add a product from your list</span><div style="display:flex;gap:8px"><select id="pkSel"><option value="">Choose product</option>' + opts + '</select><button class="btn" data-a="pkAddProd">Add</button></div></div>' +
    '<div class="fld"><span>Or type any item name</span><div style="display:flex;gap:8px"><input id="pkTxt" placeholder="e.g. Screen replace service"><button class="btn" data-a="pkAddTxt">Add</button></div></div></div>' +
    '<p class="meta">Leave the default price empty when the price changes each time. You fill it in when the customer comes.</p>' +
    '<div class="foot"><button class="btn" data-a="closeModal">Cancel</button><button class="btn pri" data-a="pkSave">Save package</button></div>', true, 'pkg');
}
function addPackageToDraft(id){
  var k = getPkg(id); if(!k) return;
  var skipped = [], need = 0;
  k.items.forEach(function(it){
    if(it.pid){
      var p = getProd(it.pid); if(!p){ skipped.push(it.name); return; }
      var ex = null; draft.items.forEach(function(x){ if(x.pid === p.id) ex = x; });
      var room = avail(p.id) - (ex ? ex.qty : 0);
      if(room <= 0){ skipped.push(p.name); return; }
      var q = Math.min(it.qty, room);
      if(ex) ex.qty += q; else { draft.items.push({pid:p.id, name:p.name, qty:q, price:it.price || 0, buy:p.buy, needPrice:!it.price}); if(!it.price) need++; }
    } else { draft.items.push({pid:null, name:it.name, qty:it.qty, price:it.price || 0, buy:0, needPrice:!it.price}); if(!it.price) need++; }
  });
  toast(k.name + ' added' + (need ? '. Fill in the price for ' + need + ' item' + (need === 1 ? '' : 's') : '') + (skipped.length ? '. Out of stock: ' + skipped.join(', ') : ''));
}

/* settings */
function fld(key, label, type, hint){
  var v = getPath(state.settings, key);
  if(type==='area') return '<label class="fld wide"><span>' + label + '</span><textarea data-set="' + key + '">' + esc(v) + '</textarea></label>';
  return '<label class="fld"><span>' + label + '</span><input data-set="' + key + '" type="' + (type||'text') + '"' + (type==='number' ? ' min="0" step="any" inputmode="decimal"' : '') + ' value="' + esc(v) + '">' + (hint ? '<small>' + hint + '</small>' : '') + '</label>';
}
function tog(key, label){ return '<label class="tog"><span>' + label + '</span><input type="checkbox" data-set="' + key + '"' + (getPath(state.settings, key) ? ' checked' : '') + '></label>'; }
function sel(key, label, opts){
  var v = String(getPath(state.settings, key));
  return '<label class="fld"><span>' + label + '</span><select data-set="' + key + '">' + opts.map(function(o){ return '<option value="' + o[0] + '"' + (String(o[0])===v?' selected':'') + '>' + o[1] + '</option>'; }).join('') + '</select></label>';
}
var LE_LABEL = {payments:'Payment methods', categories:'Categories', branches:'Branches and suppliers'};
function listEd(key){
  var arr = state.settings[key];
  return '<div id="le-' + key + '"><h3>' + LE_LABEL[key] + '</h3>' + arr.map(function(c,i){
    return '<div style="display:flex;gap:8px;margin-bottom:8px"><input data-le="' + key + '" data-i="' + i + '" value="' + esc(c) + '" aria-label="' + esc(c) + '"><button class="btn bad" data-a="leDel" data-k="' + key + '" data-i="' + i + '" aria-label="Remove ' + esc(c) + '">×</button></div>';
  }).join('') + '<div style="display:flex;gap:8px"><input id="leNew-' + key + '" placeholder="Add new"><button class="btn" data-a="leAdd" data-k="' + key + '">Add</button></div></div>';
}
function snapList(){
  return snaps.slice().reverse().map(function(s){
    var n = '';
    try{ var o = JSON.parse(s.data); n = o.invoices.length + ' invoices, ' + o.products.length + ' products'; }catch(e){}
    return '<div class="row"><div class="main1"><strong>' + esc(s.label) + ' backup</strong><span class="meta">' + stamp(s.t) + ' · ' + n + '</span></div><div class="end"><button class="btn sm" data-a="snapRestore" data-id="' + s.id + '">Restore</button><button class="btn sm bad" data-a="snapDel" data-id="' + s.id + '" aria-label="Delete backup">×</button></div></div>';
  }).join('') || '<div class="empty">No backup yet. Press “Back up now”.</div>';
}
function userList(){
  return state.users.map(function(u){
    return '<div class="row"><div class="main1"><strong>' + esc(u.name) + (me && u.id===me.id ? ' (you)' : '') + '</strong><span class="meta">Username: ' + esc(u.user) + ' · ' + (u.role==='admin' ? 'Admin' : 'Staff') + '</span></div><div class="end"><button class="btn sm" data-a="editUser" data-id="' + u.id + '">Edit</button>' + (me && u.id !== me.id ? '<button class="btn sm bad" data-a="delUser" data-id="' + u.id + '">Delete</button>' : '') + '</div></div>';
  }).join('');
}
function renderSetup(){
  view.innerHTML = '<div class="grid" style="max-width:820px">' +
    '<div class="card"><h2>Shop details</h2><div class="form">' + fld('shopName','Shop name') + fld('tagline','Tagline') + fld('address','Address') + fld('phone','Phone') + fld('email','Email (optional)','email') + fld('currency','Currency symbol') + fld('openingCash','Cash in hand when you started','number','Used in the Cash & money report') + '</div>' + tog('logoOn','Show logo on invoices') + '</div>' +
    '<div class="card"><h2>Users and login</h2><p class="meta" style="margin-top:0">Admin sees everything. Staff can sell, look up customers and view invoices, but cannot see buy prices or profit, and cannot edit or delete.</p><div class="list" id="userList">' + userList() + '</div><div style="margin-top:12px"><button class="btn" data-a="addUser">+ Add user</button></div></div>' +
    '<div class="card"><h2>Invoice</h2><div class="form">' + fld('invoicePrefix','Invoice prefix','text','Example: SA-') + fld('nextNo','Next invoice number','number','Used for the next sale you save') + fld('taxPct','VAT / tax %','number','0 turns tax off') + fld('footer','Footer message') + fld('terms','Terms printed on invoice','area') + '</div>' + tog('autoEntry','Show the new customer entry when the software opens and after each bill') + '<div style="margin-top:14px">' + listEd('payments') + '</div></div>' +
    '<div class="card"><h2>Print</h2><div class="form">' + sel('paper','Paper size',[['a4','A4 / Letter'],['p80','80mm receipt']]) + sel('copies','Copies per invoice',[['both','Customer + shop copy'],['customer','Customer copy only'],['shop','Shop copy only']]) + '</div>' + tog('signatures','Show signature lines (A4 only)') + '</div>' +
    '<div class="card"><h2>Dashboard</h2><h3>Cards</h3>' + tog('show.today','Today’s sales') + tog('show.todayProfit','Today’s profit') + tog('show.month','This month') + tog('show.profit','Profit this month') + tog('show.due','Customer due') + tog('show.stock','Stock value') + tog('show.low','Low stock items') + tog('show.expiry','Expired or expiring') + tog('show.purchase','Today’s purchase') + tog('show.invoices','Total invoices') +
    '<h3 style="margin-top:12px">Sections</h3>' + tog('show.chart','Sales chart') + tog('show.recent','Recent invoices') + tog('show.top','Top selling products') + tog('show.lowlist','Needs restock list') +
    '<div class="form" style="margin-top:12px">' + sel('chartDays','Chart range',[['7','Last 7 days'],['14','Last 14 days'],['30','Last 30 days']]) + '</div></div>' +
    '<div class="card"><h2>Product entry</h2><div class="form">' + fld('lowStock','Shop default minimum stock','number','Used when a product has no minimum of its own') + fld('expiryDays','Expiry warning, days before','number') + fld('codePrefix','Product ID prefix','text','New products get IDs like P-0001') + '</div>' + tog('fields.brand','Brand field') + tog('fields.sku','SKU / barcode field') + tog('fields.expiry','Expiry date field') + '<div style="margin-top:14px">' + listEd('categories') + '</div></div>' +
    '<div class="card"><h2>Transfers</h2><p class="meta" style="margin-top:0">These names show as suggestions when you transfer out or receive goods.</p>' + listEd('branches') + '</div>' +
    '<div class="card"><h2>Backup</h2><p class="meta" style="margin-top:0">A copy of all data is kept in this browser. Keep a copy outside the browser too.</p>' + tog('autoBackup','Automatic backup once a day') +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0"><button class="btn pri" data-a="snapNow">Back up now</button><button class="btn" data-a="backup">Copy backup text</button><button class="btn" data-a="restore">Restore from text box</button></div>' +
    '<div class="list" id="snapList">' + snapList() + '</div><textarea id="bk" style="margin-top:12px" placeholder="Backup text appears here. Paste a backup here and press Restore from text box."></textarea></div>' +
    '<div class="card"><h2>Data</h2><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-a="resetDemo">Reload demo data</button><button class="btn bad" data-a="clearAll">Clear everything</button></div></div></div>';
}

/* ---------- modal ---------- */
var modalKind = null, entryPending = false;
function modal(html, wide, kind){
  modalKind = kind || null;
  $('#modalRoot').innerHTML = '<div class="ov" data-a="ovClose"><div class="dlg' + (wide ? ' wide' : '') + '" role="dialog" aria-modal="true">' + html + '</div></div>';
}
function closeModal(){
  var k = modalKind; modalKind = null;
  $('#modalRoot').innerHTML = '';
  if(k === 'preview' && entryPending){ entryPending = false; if(me && state.settings.autoEntry) setTimeout(showEntry, 0); }
}
function confirmBox(msg, label, fn){
  modal('<h2>Please confirm</h2><p style="margin:0">' + msg + '</p><div class="foot"><button class="btn" data-a="closeModal">Cancel</button><button class="btn pri" id="cfOk">' + label + '</button></div>');
  $('#cfOk').onclick = function(){ closeModal(); fn(); };
}
function userModal(id){
  var u = id ? getUser(id) : {name:'', user:'', role:'staff'};
  modal('<h2>' + (id ? 'Edit user' : 'Add user') + '</h2><form id="uform" data-id="' + (id||'') + '" autocomplete="off"><div class="form">' +
    '<label class="fld"><span>Name</span><input name="name" required value="' + esc(u.name) + '"></label>' +
    '<label class="fld"><span>Username</span><input name="user" required autocapitalize="none" value="' + esc(u.user) + '"></label>' +
    '<label class="fld"><span>Role</span><select name="role"><option value="staff"' + (u.role==='staff'?' selected':'') + '>Staff (sales only)</option><option value="admin"' + (u.role==='admin'?' selected':'') + '>Admin (full access)</option></select></label>' +
    '<label class="fld"><span>' + (id ? 'New password (leave empty to keep)' : 'Password') + '</span><input name="pass" type="password" autocomplete="new-password"' + (id ? '' : ' required') + '><small>At least 4 characters</small></label></div>' +
    '<div class="foot"><button type="button" class="btn" data-a="closeModal">Cancel</button><button class="btn pri" type="submit">Save user</button></div></form>');
}
function applyState(o, label){
  takeSnap(label);
  state = migrate(o); persist(); draft = newDraft();
  if(me){ var u = getUser(me.id); if(!u){ logout(); return; } me = u; }
  chrome(); $('#nav').innerHTML = navHTML(); $('#tabbar').innerHTML = tabHTML(); $('#meBox').innerHTML = meHTML(); route();
}

/* stock transfer and receive */
var xf = null, xft = 'all', previewXf = null, tco = {copies:'both', price:true};
function getTr(id){ for(var i = 0; i < state.transfers.length; i++) if(state.transfers[i].id === id) return state.transfers[i]; return null; }
function nextTrNo(type){
  var pre = type === 'out' ? 'CH-' : 'RV-', mx = 0;
  state.transfers.forEach(function(x){ if(x.no.indexOf(pre) === 0){ var m = parseInt(x.no.slice(pre.length), 10); if(m > mx) mx = m; } });
  return pre + code4(mx + 1);
}
function trQty(x){ return x.items.reduce(function(a,i){ return a + i.qty; }, 0); }
function trAmt(x){ return x.items.reduce(function(a,i){ return a + i.qty*(i.price||0); }, 0); }
function renderTransfers(){
  view.innerHTML = '<p class="meta" style="margin-top:0">Send goods to another shop or branch, or record goods you received. Stock goes out or comes in by itself, and you can print a challan copy.</p><div class="toolbar" style="gap:6px">' +
    [['all','All'],['out','Sent'],['in','Received']].map(function(x){ return '<button class="chip' + (xft === x[0] ? ' on' : '') + '" data-a="xfTab" data-t="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
    '</div><div class="card"><div class="list" id="xflist"></div></div>';
  fillTransfers();
}
function fillTransfers(){
  var list = state.transfers.filter(function(x){ return xft === 'all' || x.type === xft; }).sort(function(a,b){ return (b.date + b.time + b.no).localeCompare(a.date + a.time + a.no); });
  $('#xflist').innerHTML = list.map(function(x){
    var out = x.type === 'out';
    return '<div class="row"><div class="main1"><strong>' + esc(x.no) + ' · ' + (out ? 'To ' : 'From ') + esc(x.party) + '</strong><span class="meta">' + niceDate(x.date) + ' ' + esc(x.time) + ' · ' + x.items.length + ' product' + (x.items.length === 1 ? '' : 's') + ', ' + trQty(x) + ' pcs' + (x.kind === 'purchase' ? ' · Purchase' : '') + (x.note ? ' · ' + esc(x.note) : '') + '</span></div>' +
      '<div class="end">' + (out ? '<span class="pill warn">Sent</span>' : '<span class="pill good">Received</span>') + '</div>' +
      '<div class="acts2"><button class="btn sm" data-a="viewTr" data-id="' + x.id + '">' + (out ? 'Challan copy' : 'Received note') + '</button><button class="btn sm" data-a="editTr" data-id="' + x.id + '">Edit</button><button class="btn sm bad" data-a="delTr" data-id="' + x.id + '">Delete</button></div></div>';
  }).join('') || '<div class="empty">Nothing here yet. Use “Transfer out” or “Receive goods”.</div>';
}
function xfAvail(pid){
  var p = getProd(pid); if(!p) return 0;
  var back = 0;
  if(xf && xf.id && xf.type === 'out'){ var o = getTr(xf.id); if(o) o.items.forEach(function(i){ if(i.pid === pid) back += i.qty; }); }
  return p.stock + back;
}
function xfTotalText(){
  var q = 0, a = 0; xf.items.forEach(function(i){ q += i.qty; a += i.qty * (i.price || 0); });
  return 'Total ' + q + ' pcs · Amount ' + money(a);
}
function xfOpen(type, id){
  var x = id ? getTr(id) : null;
  xf = x ? {id:x.id, type:x.type, party:x.party, kind:x.kind || 'branch', date:x.date, note:x.note || '', items:x.items.map(function(i){ return {pid:i.pid, code:i.code, name:i.name, qty:i.qty, price:i.price}; })}
         : {id:null, type:type, party:'', kind:type === 'in' ? 'purchase' : '', date:todayStr(), note:'', items:[]};
  renderXf();
}
function renderXf(){
  var out = xf.type === 'out', s = state.settings, buy = !out && xf.kind === 'purchase';
  var names = {}; s.branches.concat(state.transfers.map(function(t){ return t.party; })).forEach(function(n){ if(n) names[n] = 1; });
  var plist = state.products.slice().sort(function(a,b){ return String(a.code).localeCompare(String(b.code)); }).map(function(p){ return '<option value="' + esc(p.code + ' · ' + p.name) + '"></option>'; }).join('');
  modal('<h2>' + (xf.id ? 'Edit ' : '') + (out ? 'Transfer out' : 'Receive goods') + '</h2>' +
    '<p class="meta" style="margin-top:0">' + (out ? 'The quantity is taken out of your stock when you save.' : 'The quantity is added to your stock when you save.') + '</p>' +
    '<div class="form"><label class="fld"><span>' + (out ? 'Send to (shop or branch)' : 'Received from') + '</span><input data-tr="party" list="xfParties" value="' + esc(xf.party) + '" placeholder="' + (out ? 'e.g. Uttara branch' : 'e.g. supplier or branch name') + '"></label>' +
    '<label class="fld"><span>Date</span><input data-tr="date" type="date" value="' + xf.date + '"></label>' +
    (out ? '' : '<label class="fld wide"><span>This is</span><select data-tr="kind"><option value="purchase"' + (xf.kind === 'purchase' ? ' selected' : '') + '>A purchase from a supplier (counts in the buy report)</option><option value="branch"' + (xf.kind === 'branch' ? ' selected' : '') + '>Goods from another branch (stock only)</option></select></label>') +
    '</div><datalist id="xfParties">' + Object.keys(names).map(function(n){ return '<option value="' + esc(n) + '"></option>'; }).join('') + '</datalist>' +
    '<h3 style="margin-top:14px">Products</h3>' +
    (xf.items.map(function(it,i){
      return '<div class="cart"><div class="nm">' + esc(it.name) + '<br><span class="meta">' + esc(it.code) + (out ? ' · in stock ' + xfAvail(it.pid) : '') + '</span></div><button class="btn sm bad" data-a="xfRm" data-i="' + i + '">Remove</button>' +
        '<div class="ctrl"><label class="fld" style="flex-direction:row;align-items:center;gap:6px"><span>Qty</span><input style="width:80px" data-tr="qty" data-i="' + i + '" type="number" min="1" step="1" inputmode="numeric" value="' + it.qty + '"></label>' +
        '<label class="fld" style="flex-direction:row;align-items:center;gap:6px"><span>' + (buy ? 'Buy price' : 'Price') + ' (' + esc(s.currency) + ')</span><input style="width:110px" data-tr="price" data-i="' + i + '" type="number" min="0" step="any" inputmode="decimal" value="' + (it.price || 0) + '"></label></div></div>';
    }).join('') || '<div class="empty">No product yet. Type a product ID below and press Add.</div>') +
    '<div class="fld" style="margin-top:12px"><span>Add product by ID or name</span><div style="display:flex;gap:8px"><input id="xfPick" list="xfList" placeholder="e.g. P-0003" autocomplete="off"><button class="btn" data-a="xfAdd">Add</button></div><datalist id="xfList">' + plist + '</datalist></div>' +
    '<div class="meta num" id="xfTot" style="margin-top:10px;font-weight:600">' + xfTotalText() + '</div>' +
    '<label class="fld" style="margin-top:12px"><span>Note (optional)</span><input data-tr="note" value="' + esc(xf.note) + '"></label>' +
    '<div class="foot"><button class="btn" data-a="closeModal">Cancel</button><button class="btn pri" data-a="xfSave">' + (out ? 'Save and make challan' : 'Save and add to stock') + '</button></div>', true, 'xf');
}
function xfFindProduct(v){
  v = String(v || '').trim(); if(!v) return null;
  var code = v.split(' · ')[0].trim().toLowerCase(), low = v.toLowerCase(), num = /^\d+$/.test(v) ? parseInt(v, 10) : null;
  var hit = state.products.filter(function(p){ return String(p.code).toLowerCase() === code || p.name.toLowerCase() === low || (num !== null && parseInt(String(p.code).replace(/\D/g,''), 10) === num); });
  return hit[0] || null;
}
function xfCanReverse(old, newItems){
  var bad = null;
  old.items.forEach(function(i){
    var p = getProd(i.pid); if(!p || bad) return;
    var nq = 0; newItems.forEach(function(n){ if(n.pid === i.pid) nq += n.qty; });
    if(p.stock - i.qty + nq < 0) bad = p;
  });
  return bad;
}
function xfReverse(x){
  x.items.forEach(function(i){ var p = getProd(i.pid); if(!p) return; p.stock += x.type === 'out' ? i.qty : -i.qty; });
  if(x.type === 'in') state.purchases = state.purchases.filter(function(u){ return u.ref !== x.no; });
}
function xfApply(x){
  x.items.forEach(function(i){
    var p = getProd(i.pid); if(!p) return;
    if(x.type === 'out') p.stock -= i.qty;
    else {
      p.stock += i.qty;
      if(x.kind === 'purchase'){ addPurchase(p, i.qty, i.price || 0, x.party, x.date, 'receive'); state.purchases[state.purchases.length - 1].ref = x.no; p.buy = i.price || 0; }
    }
  });
}
function xfSave(){
  var out = xf.type === 'out';
  if(!xf.party.trim()){ toast(out ? 'Enter the shop or branch name' : 'Enter who it came from'); return; }
  if(!xf.items.length){ toast('Add at least one product'); return; }
  if(xf.items.some(function(i){ return !(i.qty > 0); })){ toast('Every product needs a quantity'); return; }
  var old = xf.id ? getTr(xf.id) : null;
  if(out){
    var over = xf.items.filter(function(i){ return i.qty > xfAvail(i.pid); })[0];
    if(over){ toast('Only ' + xfAvail(over.pid) + ' of ' + over.name + ' in stock'); return; }
  } else if(old){
    var cant = xfCanReverse(old, xf.items);
    if(cant){ toast(cant.name + ' is already sold, so the stock cannot be lowered'); return; }
  }
  var rec = {id:old ? old.id : nextId('x', state.transfers), no:old ? old.no : nextTrNo(xf.type), type:xf.type, kind:out ? '' : xf.kind, party:xf.party.trim(), date:xf.date || todayStr(), time:old ? old.time : nowTime(),
    items:xf.items.map(function(i){ return {pid:i.pid, code:i.code, name:i.name, qty:i.qty, price:i.price || 0}; }), note:xf.note.trim(), by:old ? old.by : me.name};
  if(old){ xfReverse(old); state.transfers[state.transfers.indexOf(old)] = rec; } else state.transfers.push(rec);
  xfApply(rec);
  persist(); closeModal(); xf = null;
  if(current === 'transfers') fillTransfers();
  toast(out ? 'Saved. Stock taken out' : 'Saved. Stock added');
  previewTransfer(rec.id);
}
function paperChallan(x, label, showPrice){
  var s = state.settings, out = x.type === 'out', p80 = s.paper === 'p80';
  var rows = x.items.map(function(i, n){ return '<tr><td>' + (n + 1) + '</td><td>' + esc(i.code) + '</td><td>' + esc(i.name) + '</td><td class="r">' + i.qty + '</td>' + (showPrice ? '<td class="r">' + n2(i.price) + '</td><td class="r">' + n2(i.qty * i.price) + '</td>' : '') + '</tr>'; }).join('');
  return '<div class="paper ' + (p80 ? 'p80' : 'a4') + '"><span class="tag">' + label + '</span>' +
    '<div class="ph">' + (s.logoOn ? '<img src="' + LOGO + '" alt="">' : '') + '<div><h3>' + esc(s.shopName) + '</h3><small>' + esc(s.address) + '</small><small>' + esc(s.phone) + '</small></div></div>' +
    '<div style="font-weight:700;font-size:15px;letter-spacing:.04em;text-transform:uppercase;margin-bottom:8px">' + (out ? 'Delivery challan' : 'Goods received note') + '</div>' +
    '<div class="ib"><div><b>No. ' + esc(x.no) + '</b><br>' + niceDate(x.date) + ', ' + esc(x.time) + (x.by ? '<br>Prepared by ' + esc(x.by) : '') + '</div><div>' + (out ? 'To: ' : 'From: ') + '<b>' + esc(x.party) + '</b>' + (x.kind === 'purchase' ? '<br>Purchase' : '') + '</div></div>' +
    '<table><thead><tr><th>#</th><th>ID</th><th>Item</th><th class="r">Qty</th>' + (showPrice ? '<th class="r">Price</th><th class="r">Amount</th>' : '') + '</tr></thead><tbody>' + rows + '</tbody>' +
    '<tfoot><tr><td colspan="3">Total</td><td class="r">' + trQty(x) + '</td>' + (showPrice ? '<td></td><td class="r">' + n2(trAmt(x)) + '</td>' : '') + '</tr></tfoot></table>' +
    (x.note ? '<div style="margin-top:8px">Note: ' + esc(x.note) + '</div>' : '') +
    (p80 ? '' : '<div class="sig"><span>' + (out ? 'Sent by' : 'Received by') + '</span><span>' + (out ? 'Received by' : 'Sent by') + '</span></div>') + '</div>';
}
function previewTransfer(id){
  var x = getTr(id); if(!x) return;
  previewXf = id;
  var docs = (tco.copies === 'both' || tco.copies === 'first' ? paperChallan(x, 'Sender copy', tco.price) : '') + (tco.copies === 'both' || tco.copies === 'second' ? paperChallan(x, 'Receiver copy', tco.price) : '');
  modal('<h2>' + (x.type === 'out' ? 'Challan ' : 'Received note ') + esc(x.no) + '</h2><div class="pvbar">' +
    '<label class="fld"><span>Copies</span><select data-tc="copies">' + [['both','Sender + receiver copy'],['first','Sender copy only'],['second','Receiver copy only']].map(function(o){ return '<option value="' + o[0] + '"' + (tco.copies === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
    '<label class="fld"><span>Prices on copy</span><select data-tc="price"><option value="">No prices</option><option value="1"' + (tco.price ? ' selected' : '') + '>Show prices</option></select></label></div>' +
    '<div class="pvnote">This is the print preview. In the final software the challan prints or saves as a PDF from here. This demo cannot open the print dialog.</div>' +
    '<div class="pvbox print-area">' + docs + '</div><div class="foot"><button class="btn" data-a="editTr" data-id="' + x.id + '">Edit</button><button class="btn pri" data-a="closeModal">Close</button></div>', true, 'challan');
}

/* ---------- returns and exchanges ---------- */
var rt = null, rtf = 'all', rtq = '', previewRt = null, rco = {copies:'both'};
function getRt(id){ for(var i = 0; i < state.returns.length; i++) if(state.returns[i].id === id) return state.returns[i]; return null; }
function rtNoFrom(list){ var mx = 0; list.forEach(function(x){ var m = parseInt(String(x.no).replace(/\D/g, ''), 10); if(m > mx) mx = m; }); return 'RT-' + code4(mx + 1); }
function rtRetAmt(x){ return (x.ret || []).reduce(function(a, i){ return a + i.qty * i.price; }, 0); }
function rtTakeAmt(x){ return (x.take || []).reduce(function(a, i){ return a + i.qty * i.price; }, 0); }
function rtGross(x){ return r2(rtTakeAmt(x) - rtRetAmt(x)); }
function rtCost(x){
  var c = 0;
  (x.take || []).forEach(function(i){ c += i.qty * (i.buy || 0); });
  (x.ret || []).forEach(function(i){ if(i.restock) c -= i.qty * (i.buy || 0); });
  return r2(c);
}
function rtProfit(x){ return r2(rtGross(x) - rtCost(x)); }
function rtCash(x){ return typeof x.cash === 'number' ? x.cash : rtGross(x); }
function rtKey(i){ return i.pid || ('n:' + i.name); }
function rtDone(invNo, key, skipId){
  var q = 0;
  state.returns.forEach(function(x){ if(x.id === skipId || x.invNo !== invNo) return; (x.ret || []).forEach(function(i){ if(rtKey(i) === key) q += i.qty; }); });
  return q;
}
function rtDelta(x){
  var m = {};
  (x.ret || []).forEach(function(i){ if(i.pid && i.restock) m[i.pid] = (m[i.pid] || 0) + i.qty; });
  (x.take || []).forEach(function(i){ if(i.pid) m[i.pid] = (m[i.pid] || 0) - i.qty; });
  return m;
}
function rtShort(old, rec){
  var o = old ? rtDelta(old) : {}, n = rtDelta(rec), bad = null;
  Object.keys(n).concat(Object.keys(o)).forEach(function(pid){
    var p = getProd(pid); if(!p || bad) return;
    if(p.stock - (o[pid] || 0) + (n[pid] || 0) < 0) bad = p;
  });
  return bad;
}
function rtApply(x, sign){
  var m = rtDelta(x);
  Object.keys(m).forEach(function(pid){ var p = getProd(pid); if(p) p.stock = Math.max(0, p.stock + sign * m[pid]); });
}
function rtFindInv(v){
  v = String(v || '').trim().toLowerCase(); if(!v) return null;
  var hit = null;
  state.invoices.forEach(function(i){ if(!hit && String(i.no).toLowerCase() === v) hit = i; });
  if(!hit && /^\d+$/.test(v)) state.invoices.forEach(function(i){ if(!hit && String(i.no).replace(/\D/g, '') === v) hit = i; });
  return hit;
}
function rtLineMax(it){
  if(!rt.invNo) return Infinity;
  var inv = getInv(rt.invNo); if(!inv) return Infinity;
  var sold = null;
  inv.items.forEach(function(x){ if(rtKey(x) === rtKey(it)) sold = (sold || 0) + x.qty; });
  return sold === null ? Infinity : sold - rtDone(rt.invNo, rtKey(it), rt.id);
}
function rtOpen(type, id, invNo){
  var x = id ? getRt(id) : null, m = state.settings.payments[0] || 'Cash';
  rt = x ? {id:x.id, type:x.type, invNo:x.invNo || '', customer:x.customer || '', phone:x.phone || '', date:x.date, note:x.note || '', method:x.method || m, cash:x.cash,
            ret:x.ret.map(function(i){ return Object.assign({}, i); }), take:(x.take || []).map(function(i){ return Object.assign({}, i); })}
         : {id:null, type:type || 'return', invNo:'', customer:'', phone:'', date:todayStr(), note:'', method:m, cash:null, ret:[], take:[]};
  if(!x && invNo){ var inv = getInv(invNo); if(inv){ rt.invNo = inv.no; rt.customer = inv.customer || ''; rt.phone = inv.phone || ''; } }
  renderRt();
}
function rtTotText(){
  var r = rtRetAmt(rt), t = rt.type === 'exchange' ? rtTakeAmt(rt) : 0, n = r2(t - r);
  return 'Returned ' + money(r) + (rt.type === 'exchange' ? ' · New items ' + money(t) : '') + ' · ' + (n > 0 ? 'Customer pays ' + money(n) : n < 0 ? 'Refund to customer ' + money(-n) : (rt.type === 'exchange' ? 'Even exchange, nothing to pay' : 'Nothing to refund'));
}
function rtLine(it, i, list){
  var ret = list === 'ret', mx = ret ? rtLineMax(it) : Infinity;
  return '<div class="cart"><div class="nm">' + esc(it.name) + '<br><span class="meta">' + esc(it.code || '') + (mx !== Infinity ? ' · can return up to ' + mx : '') + '</span></div><button class="btn sm bad" data-a="rtRm" data-l="' + list + '" data-i="' + i + '">Remove</button>' +
    '<div class="ctrl"><label class="fld" style="flex-direction:row;align-items:center;gap:6px"><span>Qty</span><input style="width:80px" data-rt="qty" data-l="' + list + '" data-i="' + i + '" type="number" min="1" step="1" inputmode="numeric" value="' + it.qty + '"></label>' +
    '<label class="fld" style="flex-direction:row;align-items:center;gap:6px"><span>Price (' + esc(state.settings.currency) + ')</span><input style="width:110px" data-rt="price" data-l="' + list + '" data-i="' + i + '" type="number" min="0" step="any" inputmode="decimal" value="' + (it.price || 0) + '"></label>' +
    (ret && it.pid ? '<label class="fld" style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" data-rt="restock" data-i="' + i + '"' + (it.restock ? ' checked' : '') + '><span>Put back in stock</span></label>' : '') + '</div></div>';
}
function renderRt(){
  var ex = rt.type === 'exchange', s = state.settings, inv = rt.invNo ? getInv(rt.invNo) : null;
  var plist = state.products.slice().sort(function(a, b){ return String(a.code).localeCompare(String(b.code)); }).map(function(p){ return '<option value="' + esc(p.code + ' · ' + p.name) + '"></option>'; }).join('');
  var invItems = inv ? inv.items.map(function(it, i){
    var done = rtDone(inv.no, rtKey(it), rt.id), cur = 0; rt.ret.forEach(function(r){ if(rtKey(r) === rtKey(it)) cur += r.qty; });
    return '<div class="row"><div class="main1"><strong>' + esc(it.name) + '</strong><span class="meta">Sold ' + it.qty + ' at ' + n2(it.price) + (done ? ' · already returned ' + done : '') + '</span></div><div class="acts2"><button class="btn sm" data-a="rtAddInv" data-i="' + i + '">Return this</button></div></div>';
  }).join('') : '';
  modal('<h2>' + (rt.id ? 'Edit ' : '') + (ex ? 'Exchange' : 'Return') + '</h2>' +
    '<div class="toolbar" style="gap:6px"><button class="chip' + (ex ? '' : ' on') + '" data-a="rtType" data-t="return">Return (money back)</button><button class="chip' + (ex ? ' on' : '') + '" data-a="rtType" data-t="exchange">Exchange (take another product)</button></div>' +
    '<p class="meta" style="margin-top:0">' + (ex ? 'The returned item goes back into stock and the new item comes out of stock when you save.' : 'The returned item goes back into stock when you save, unless you untick it (for example a damaged piece).') + '</p>' +
    '<div class="form"><label class="fld"><span>Invoice number (optional)</span><div style="display:flex;gap:8px"><input data-rt="invNo" value="' + esc(rt.invNo) + '" placeholder="e.g. ' + esc(s.invoicePrefix) + '1001"><button class="btn" data-a="rtLoadInv">Find</button></div></label>' +
    '<label class="fld"><span>Date</span><input data-rt="date" type="date" value="' + rt.date + '"></label>' +
    '<label class="fld"><span>Customer name</span><input data-rt="customer" value="' + esc(rt.customer) + '"></label>' +
    '<label class="fld"><span>Phone</span><input data-rt="phone" type="tel" value="' + esc(rt.phone) + '"></label></div>' +
    '<h3 style="margin-top:14px">Item coming back</h3>' +
    (inv ? '<div class="list" style="margin-bottom:8px">' + invItems + '</div>' : '') +
    (rt.ret.map(function(it, i){ return rtLine(it, i, 'ret'); }).join('') || '<div class="empty">' + (inv ? 'Tap “Return this” above, or add by product ID below.' : 'Type a product ID below, or enter an invoice number above.') + '</div>') +
    '<div class="fld" style="margin-top:10px"><span>Add returned product by ID or name</span><div style="display:flex;gap:8px"><input id="rtPickR" list="rtList" placeholder="e.g. P-0003" autocomplete="off"><button class="btn" data-a="rtAddRet">Add</button></div></div>' +
    (ex ? '<h3 style="margin-top:14px">New item given</h3>' +
      (rt.take.map(function(it, i){ return rtLine(it, i, 'take'); }).join('') || '<div class="empty">Add the product the customer is taking.</div>') +
      '<div class="fld" style="margin-top:10px"><span>Add new product by ID or name</span><div style="display:flex;gap:8px"><input id="rtPickT" list="rtList" placeholder="e.g. P-0005" autocomplete="off"><button class="btn" data-a="rtAddTake">Add</button></div></div>' : '') +
    '<datalist id="rtList">' + plist + '</datalist>' +
    '<div class="meta num" id="rtTot" style="margin-top:12px;font-weight:600">' + rtTotText() + '</div>' +
    '<div class="form" style="margin-top:10px"><label class="fld"><span>Cash settled now (leave empty for the full amount)</span><input data-rt="cash" type="number" min="0" step="any" inputmode="decimal" value="' + (typeof rt.cash === 'number' ? Math.abs(rt.cash) : '') + '"></label>' +
    '<label class="fld"><span>Method</span><select data-rt="method">' + s.payments.map(function(p){ return '<option' + (rt.method === p ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select></label></div>' +
    '<label class="fld" style="margin-top:10px"><span>Reason / note (optional)</span><input data-rt="note" value="' + esc(rt.note) + '" placeholder="e.g. not working, wrong colour"></label>' +
    '<div class="foot"><button class="btn" data-a="closeModal">Cancel</button><button class="btn pri" data-a="rtSave">Save and print slip</button></div>', true, 'rt');
}
function rtAdd(list, p, price, buy, restock){
  var arr = rt[list], ex = null;
  arr.forEach(function(i){ if(p.pid ? i.pid === p.pid : i.name === p.name) ex = i; });
  if(ex) ex.qty++; else arr.push({pid:p.pid, code:p.code || '', name:p.name, qty:1, price:price, buy:buy || 0, restock:restock});
  var last = ex || arr[arr.length - 1];
  if(list === 'ret' && last.qty > rtLineMax(last)){ last.qty--; if(!ex) arr.pop(); toast('Already returned the full quantity'); return false; }
  var bad = rtShort(rt.id ? getRt(rt.id) : null, {ret:rt.ret, take:rt.type === 'exchange' ? rt.take : []});
  if(bad){ if(ex) ex.qty--; else arr.pop(); toast('No more stock for ' + bad.name); return false; }
  return true;
}
function rtSave(){
  var ex = rt.type === 'exchange';
  if(!rt.ret.length){ toast('Add the item coming back'); return; }
  if(ex && !rt.take.length){ toast('Add the new item given'); return; }
  if(rt.ret.concat(ex ? rt.take : []).some(function(i){ return !(i.qty > 0); })){ toast('Every item needs a quantity'); return; }
  var over = rt.ret.filter(function(i){ return i.qty > rtLineMax(i); })[0];
  if(over){ toast('Only ' + rtLineMax(over) + ' of ' + over.name + ' can be returned on this invoice'); return; }
  var old = rt.id ? getRt(rt.id) : null;
  var rec = {id:old ? old.id : nextId('r', state.returns), no:old ? old.no : rtNoFrom(state.returns), type:rt.type, invNo:rt.invNo, customer:rt.customer.trim(), phone:digits(rt.phone), date:rt.date || todayStr(), time:old ? old.time : nowTime(),
    ret:rt.ret.map(function(i){ return {pid:i.pid, code:i.code, name:i.name, qty:i.qty, price:i.price || 0, buy:i.buy || 0, restock:!!(i.pid && i.restock)}; }),
    take:ex ? rt.take.map(function(i){ return {pid:i.pid, code:i.code, name:i.name, qty:i.qty, price:i.price || 0, buy:i.buy || 0}; }) : [],
    method:rt.method, note:rt.note.trim(), by:old ? old.by : me.name};
  var net = rtGross(rec);
  rec.cash = typeof rt.cash === 'number' ? (net < 0 ? -1 : 1) * Math.abs(rt.cash) : net;
  var bad = rtShort(old, rec);
  if(bad){ toast(bad.name + ' is already sold, so the stock cannot be changed this way'); return; }
  if(old){ rtApply(old, -1); state.returns[state.returns.indexOf(old)] = rec; } else state.returns.push(rec);
  rtApply(rec, 1);
  persist(); closeModal(); rt = null;
  if(current === 'returns') fillReturns();
  toast('Saved. Stock updated');
  previewReturn(rec.id);
}
function renderReturns(){
  view.innerHTML = '<p class="meta" style="margin-top:0">When a customer brings a product back for a refund, or changes it for another product. Stock and reports update by themselves.</p>' +
    '<div class="toolbar"><input id="rtq" type="search" placeholder="Find by number, name, phone or invoice" value="' + esc(rtq) + '" inputmode="search">' +
    [['all','All'],['return','Returns'],['exchange','Exchanges']].map(function(x){ return '<button class="chip' + (rtf === x[0] ? ' on' : '') + '" data-a="rtTab" data-t="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
    '</div><div class="card"><div class="list" id="rtlist"></div></div>';
  fillReturns();
}
function fillReturns(){
  var q = rtq.trim().toLowerCase();
  var list = state.returns.filter(function(x){
    if(rtf !== 'all' && x.type !== rtf) return false;
    return !q || (x.no + ' ' + (x.customer || '') + ' ' + (x.phone || '') + ' ' + (x.invNo || '')).toLowerCase().indexOf(q) > -1;
  }).sort(function(a, b){ return (b.date + b.time + b.no).localeCompare(a.date + a.time + a.no); });
  $('#rtlist').innerHTML = list.map(function(x){
    var n = rtGross(x), ex = x.type === 'exchange';
    return '<div class="row"><div class="main1"><strong>' + esc(x.no) + ' · ' + esc(x.customer || 'Walk-in customer') + '</strong><span class="meta">' + niceDate(x.date) + ' ' + esc(x.time) + (x.invNo ? ' · Invoice ' + esc(x.invNo) : '') + ' · ' +
      x.ret.map(function(i){ return esc(i.name) + ' ×' + i.qty; }).join(', ') + (ex ? ' → ' + x.take.map(function(i){ return esc(i.name) + ' ×' + i.qty; }).join(', ') : '') + (x.note ? ' · ' + esc(x.note) : '') + '</span></div>' +
      '<div class="end">' + (ex ? '<span class="pill warn">Exchange</span>' : '<span class="pill bad">Return</span>') + '<span class="num">' + (n > 0 ? 'Paid ' + money(n) : n < 0 ? 'Refund ' + money(-n) : 'Even') + '</span></div>' +
      '<div class="acts2"><button class="btn sm" data-a="viewRt" data-id="' + x.id + '">Slip</button>' + (isAdmin() ? '<button class="btn sm" data-a="editRt" data-id="' + x.id + '">Edit</button><button class="btn sm bad" data-a="delRt" data-id="' + x.id + '">Delete</button>' : '') + '</div></div>';
  }).join('') || '<div class="empty">No return or exchange yet. Use the button at the top.</div>';
}
function rtReportBox(from, to){
  var list = state.returns.filter(function(x){ return x.date >= from && x.date <= to; }).sort(function(a, b){ return (b.date + b.time).localeCompare(a.date + a.time); });
  if(!list.length) return '';
  var net = 0; list.forEach(function(x){ net += rtGross(x); });
  return '<h3 style="margin-top:14px">Returns and exchanges <span class="meta">(net ' + money(net) + ', already counted above)</span></h3><div class="tblw"><table class="tbl" style="min-width:440px"><thead><tr><th>No.</th><th>Type</th><th class="r">Net</th></tr></thead><tbody>' +
    list.map(function(x){ return '<tr><td>' + esc(x.no) + '<span class="sub">' + niceDate(x.date) + ' · ' + esc(x.customer || 'Walk-in customer') + '</span></td><td>' + (x.type === 'exchange' ? 'Exchange' : 'Return') + '</td><td class="r num">' + n2(rtGross(x)) + '</td></tr>'; }).join('') +
    '</tbody></table></div>';
}
function paperReturn(x, label){
  var s = state.settings, ex = x.type === 'exchange', p80 = s.paper === 'p80', n = rtGross(x), cash = rtCash(x);
  function tbl(list){ return '<table><thead><tr><th>#</th><th>Item</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Total</th></tr></thead><tbody>' + list.map(function(i, k){ return '<tr><td>' + (k + 1) + '</td><td>' + esc(i.name) + '</td><td class="r">' + i.qty + '</td><td class="r">' + n2(i.price) + '</td><td class="r">' + n2(i.qty * i.price) + '</td></tr>'; }).join('') + '</tbody></table>'; }
  return '<div class="paper ' + (p80 ? 'p80' : 'a4') + '"><span class="tag">' + label + '</span>' +
    '<div class="ph">' + (s.logoOn ? '<img src="' + LOGO + '" alt="">' : '') + '<div><h3>' + esc(s.shopName) + '</h3><small>' + esc(s.address) + '</small><small>' + esc(s.phone) + '</small></div></div>' +
    '<div style="font-weight:700;font-size:15px;letter-spacing:.04em;text-transform:uppercase;margin-bottom:8px">' + (ex ? 'Exchange note' : 'Return note') + '</div>' +
    '<div class="ib"><div><b>No. ' + esc(x.no) + '</b><br>' + niceDate(x.date) + ', ' + esc(x.time) + (x.by ? '<br>Served by ' + esc(x.by) : '') + (x.invNo ? '<br>Invoice ' + esc(x.invNo) : '') + '</div><div>' + esc(x.customer || 'Walk-in customer') + (x.phone ? '<br>' + esc(x.phone) : '') + '</div></div>' +
    '<h4 style="margin:6px 0 2px">Item returned</h4>' + tbl(x.ret) + (ex ? '<h4 style="margin:10px 0 2px">New item given</h4>' + tbl(x.take) : '') +
    '<div class="sum"><div><span>Returned value</span><span>' + money(rtRetAmt(x)) + '</span></div>' + (ex ? '<div><span>New items value</span><span>' + money(rtTakeAmt(x)) + '</span></div>' : '') +
    '<div class="gt"><span>' + (n > 0 ? 'Customer pays' : n < 0 ? 'Refund to customer' : 'Balance') + '</span><span>' + money(Math.abs(n)) + '</span></div>' +
    '<div><span>' + (cash < 0 ? 'Refunded' : 'Received') + ' (' + esc(x.method || '') + ')</span><span>' + money(Math.abs(cash)) + '</span></div></div>' +
    (x.note ? '<div style="margin-top:8px">Reason: ' + esc(x.note) + '</div>' : '') +
    (p80 ? '' : '<div class="sig"><span>Customer signature</span><span>Authorised signature</span></div>') + '</div>';
}
function previewReturn(id){
  var x = getRt(id); if(!x) return;
  previewRt = id;
  var docs = (rco.copies === 'both' || rco.copies === 'customer' ? paperReturn(x, 'Customer copy') : '') + (rco.copies === 'both' || rco.copies === 'shop' ? paperReturn(x, 'Shop copy') : '');
  modal('<h2>' + (x.type === 'exchange' ? 'Exchange ' : 'Return ') + esc(x.no) + '</h2><div class="pvbar">' +
    '<label class="fld"><span>Copies</span><select data-rc="copies">' + [['both','Customer + shop copy'],['customer','Customer copy only'],['shop','Shop copy only']].map(function(o){ return '<option value="' + o[0] + '"' + (rco.copies === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label></div>' +
    '<div class="pvnote">Press Print. In the print window you can also choose Save as PDF.</div>' +
    '<div class="pvbox print-area">' + docs + '</div><div class="foot">' + (isAdmin() ? '<button class="btn" data-a="editRt" data-id="' + x.id + '">Edit</button>' : '') + '<button class="btn pri" data-a="doPrint">Print / Save PDF</button><button class="btn" data-a="closeModal">Close</button></div>', true, 'rtslip');
}

/* ---------- cash and money report, other expenses ---------- */
var EXP_CATS = ['Shop rent', 'Salary', 'Electricity / internet', 'Transport', 'Food / tea', 'Repair', 'Owner withdraw', 'Other'];
function isCashM(m){ return !m || m === (state.settings.payments[0] || 'Cash'); }
function cashCalc(from, to){
  var o = {sold:0, bought:0, coll:0, adj:0, exp:0, due:0, byM:{}}, cm = state.settings.payments[0] || 'Cash';
  function mm(k){ k = k || cm; return o.byM[k] || (o.byM[k] = {coll:0, adj:0, exp:0}); }
  state.invoices.forEach(function(inv){ if(inv.date < from || inv.date > to) return; o.sold += inv.total; o.coll += inv.paid; o.due += Math.max(0, inv.total - inv.paid); mm(inv.method).coll += inv.paid; });
  state.returns.forEach(function(x){ if(x.date < from || x.date > to) return; var c = rtCash(x); o.sold += rtGross(x); o.adj += c; mm(x.method).adj += c; });
  state.purchases.forEach(function(u){ if(u.date < from || u.date > to || u.kind === 'opening') return; o.bought += u.qty * u.buy; });
  state.expenses.forEach(function(e){ if(e.date < from || e.date > to) return; o.exp += e.amount; mm(e.method).exp += e.amount; });
  return o;
}
function cashNow(){
  var a = cashCalc('0000-00-00', '9999-12-31'), cash = +state.settings.openingCash || 0;
  Object.keys(a.byM).forEach(function(k){ if(isCashM(k)){ var b = a.byM[k]; cash += b.coll + b.adj - b.exp; } });
  return r2(cash - a.bought);
}
function rCash(){
  var a = cashCalc(rp.from, rp.to), cm = state.settings.payments[0] || 'Cash', cashNet = 0, others = 0;
  var net = a.coll + a.adj - a.bought - a.exp;
  var list = state.expenses.filter(function(e){ return e.date >= rp.from && e.date <= rp.to; }).sort(function(x, y){ return (y.date + y.time).localeCompare(x.date + x.time); });
  var methods = Object.keys(a.byM); if(methods.indexOf(cm) < 0) methods.unshift(cm);
  return rpRange() +
    '<div class="sumgrid"><div><small>Cash in hand now</small><b>' + money(cashNow()) + '</b></div><div><small>Money collected</small><b>' + money(a.coll) + '</b></div><div><small>Product bought (buy)</small><b>' + money(a.bought) + '</b></div><div><small>Other expenses</small><b>' + money(a.exp) + '</b></div></div>' +
    '<div class="tblw"><table class="tbl"><thead><tr><th>Money report</th><th class="r">Amount</th></tr></thead><tbody>' +
    '<tr><td>Product sold (sell, after discount and returns)</td><td class="r num">' + n2(a.sold) + '</td></tr>' +
    '<tr><td>Money collected from customers<span class="sub">Due not collected: ' + n2(a.due) + '</span></td><td class="r num">' + n2(a.coll) + '</td></tr>' +
    '<tr><td>Adjustment, return and exchange cash<span class="sub">Minus means money given back</span></td><td class="r num">' + n2(a.adj) + '</td></tr>' +
    '<tr><td>Product bought (buy price)<span class="sub">Counted as paid in cash</span></td><td class="r num">− ' + n2(a.bought) + '</td></tr>' +
    '<tr><td>Other expenses</td><td class="r num">− ' + n2(a.exp) + '</td></tr>' +
    '</tbody><tfoot><tr><td>Money in or out in this period</td><td class="r num">' + n2(net) + '</td></tr><tr><td>Cash in hand now, all time (opening ' + n2(+state.settings.openingCash || 0) + ' included)</td><td class="r num">' + n2(cashNow()) + '</td></tr></tfoot></table></div>' +
    '<h3 style="margin-top:14px">By payment method</h3><div class="tblw"><table class="tbl"><thead><tr><th>Method</th><th class="r">Collected</th><th class="r">Adjust</th><th class="r">Expenses</th><th class="r">Net</th></tr></thead><tbody>' +
    methods.map(function(k){ var b = a.byM[k] || {coll:0, adj:0, exp:0}; return '<tr><td>' + esc(k) + (k === cm ? '<span class="sub">Counted as cash in hand</span>' : '') + '</td><td class="r num">' + n2(b.coll) + '</td><td class="r num">' + n2(b.adj) + '</td><td class="r num">' + n2(b.exp) + '</td><td class="r num">' + n2(b.coll + b.adj - b.exp) + '</td></tr>'; }).join('') +
    '</tbody></table></div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin:14px 0 6px;gap:8px;flex-wrap:wrap"><h3 style="margin:0">Other expenses</h3><button class="btn pri sm" data-a="expAdd">+ Add expense</button></div>' +
    '<div class="tblw"><table class="tbl" style="min-width:440px"><thead><tr><th>Expense</th><th class="r">Amount</th><th></th></tr></thead><tbody>' +
    (list.map(function(e){ return '<tr><td>' + esc(e.title || e.cat) + '<span class="sub">' + niceDate(e.date) + ' · ' + esc(e.cat) + ' · ' + esc(e.method || cm) + (e.note ? ' · ' + esc(e.note) : '') + '</span></td><td class="r num">' + n2(e.amount) + '</td><td class="r" style="white-space:nowrap"><button class="btn sm" data-a="expEdit" data-id="' + e.id + '">Edit</button> <button class="btn sm bad" data-a="expDel" data-id="' + e.id + '">Delete</button></td></tr>'; }).join('') || '<tr><td colspan="3" class="empty">No expense in this period. Use “Add expense” for rent, salary, tea, transport and so on.</td></tr>') +
    '</tbody></table></div>';
}
function expOpen(id){
  var e = id ? state.expenses.filter(function(x){ return x.id === id; })[0] : null, s = state.settings;
  modal('<h2>' + (e ? 'Edit expense' : 'Add expense') + '</h2><form id="expform" data-id="' + (e ? e.id : '') + '"><div class="form">' +
    '<label class="fld"><span>Date</span><input name="date" type="date" required value="' + (e ? e.date : todayStr()) + '"></label>' +
    '<label class="fld"><span>Type</span><select name="cat">' + EXP_CATS.map(function(c){ return '<option' + (e && e.cat === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></label>' +
    '<label class="fld wide"><span>What for (optional)</span><input name="title" value="' + esc(e ? e.title : '') + '" placeholder="e.g. December shop rent"></label>' +
    '<label class="fld"><span>Amount (' + esc(s.currency) + ')</span><input name="amount" type="number" min="0.01" step="any" inputmode="decimal" required value="' + (e ? e.amount : '') + '"></label>' +
    '<label class="fld"><span>Paid by</span><select name="method">' + s.payments.map(function(p){ return '<option' + (e && e.method === p ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select></label>' +
    '<label class="fld wide"><span>Note (optional)</span><input name="note" value="' + esc(e ? e.note : '') + '"></label></div>' +
    '<div class="foot"><button type="button" class="btn" data-a="closeModal">Cancel</button><button class="btn pri" type="submit">Save</button></div></form>');
}

/* price check */
function lkFind(q){
  q = String(q || '').trim().toLowerCase(); if(!q) return null;
  var num = /^\d+$/.test(q) ? parseInt(q, 10) : null, exact = [], part = [];
  state.products.forEach(function(p){
    var c = String(p.code).toLowerCase(), cn = parseInt(c.replace(/\D/g, ''), 10);
    if(c === q || (num !== null && cn === num)) exact.push(p);
    else if((c + ' ' + p.name + ' ' + p.brand + ' ' + p.sku).toLowerCase().indexOf(q) > -1) part.push(p);
  });
  return exact.concat(part).slice(0, 8);
}
function lkRender(q){
  var box = $('#lkRes'); if(!box) return;
  var r = lkFind(q);
  if(r === null){ box.innerHTML = '<div class="empty">Type a product ID to see its price.</div>'; return; }
  var exactCode = String(q).trim().toLowerCase();
  box.innerHTML = r.map(function(p, i){
    var first = i === 0 && (String(p.code).toLowerCase() === exactCode || (/^\d+$/.test(exactCode) && parseInt(String(p.code).replace(/\D/g, ''), 10) === parseInt(exactCode, 10)));
    return '<div class="lkrow' + (first ? ' first' : '') + '"><div class="lkn"><b>' + esc(p.name) + '</b><span class="meta">' + esc(p.code) + (p.brand ? ' · ' + esc(p.brand) : '') + ' · ' + esc(p.cat) + '</span></div><div class="lkr"><div class="lkp num">' + money(p.sell) + '</div>' + (p.stock <= 0 ? '<span class="pill bad">Out of stock</span>' : '<span class="pill good">In stock</span>') + '</div></div>';
  }).join('') || '<div class="empty">No product found with this ID.</div>';
}

/* new customer entry */
var ent = {phone:'', name:'', address:'', cid:null};
function showEntry(focus){
  if(!me || !allowed('sale')) return;
  ent = {phone:'', name:'', address:'', cid:null};
  modal('<div class="duo"><div><h2>New customer</h2><p class="meta" style="margin-top:0">Type the phone number. If this customer bought before, the name and details fill in by themselves.</p>' +
    '<div class="form" style="grid-template-columns:minmax(0,1fr)"><label class="fld"><span>Phone number</span><input data-e="phone" type="tel" inputmode="tel" placeholder="01XXXXXXXXX"></label>' +
    '<label class="fld"><span>Customer name</span><input data-e="name" placeholder="Walk-in customer"></label>' +
    '<label class="fld"><span>Address (optional)</span><input data-e="address"></label></div>' +
    '<div id="eBox"></div>' +
    '<div class="foot" style="justify-content:flex-start"><button class="btn" data-a="closeModal">Close</button><button class="btn" data-a="entryWalkin">Walk-in</button><button class="btn pri" data-a="entryStart">Start bill</button></div></div>' +
    '<div class="lk"><h2>Price check</h2><p class="meta" style="margin-top:0">Type a product ID to see the price. Anyone covering the shop can use this.</p>' +
    '<input data-lk="q" id="lkIn" type="search" placeholder="Product ID, e.g. P-0003" autocomplete="off"><div id="lkRes" style="margin-top:8px"></div></div></div>', true, 'entry');
  lkRender('');
  setTimeout(function(){ var el = document.querySelector(focus === 'lk' ? '#lkIn' : '[data-e="phone"]'); if(el && el.focus) el.focus(); }, 60);
}
function entPick(id){
  var c = getCust(id); if(!c) return;
  ent.cid = id; ent.phone = c.phone; ent.name = c.name; ent.address = c.address || '';
  ['phone','name','address'].forEach(function(k){ var el = document.querySelector('[data-e="' + k + '"]'); if(el) el.value = ent[k]; });
  renderEnt();
}
function entUpdate(){
  var p = digits(ent.phone);
  if(p.length >= 10){ var ex = state.customers.filter(function(c){ return c.phone === p; })[0]; if(ex && ent.cid !== ex.id){ entPick(ex.id); return; } }
  if(ent.cid){ var c = getCust(ent.cid); if(!c || digits(ent.phone) !== c.phone) ent.cid = null; }
  renderEnt();
}
function renderEnt(){
  var box = $('#eBox'); if(!box) return;
  if(ent.cid){
    var c = getCust(ent.cid);
    if(c){
      var st = custStats(c);
      box.innerHTML = '<div class="cinfo"><div class="hd"><div><b>' + esc(c.name) + '</b><br><span class="meta">' + esc(c.phone) + (c.address ? ' · ' + esc(c.address) : '') + '</span></div><div style="text-align:right"><span class="meta num">' + st.n + ' bill' + (st.n === 1 ? '' : 's') + ' · ' + money(st.total) + ' bought</span><br>' + (st.due > 0 ? '<span class="pill bad">Previous due ' + money(st.due) + '</span>' : '<span class="pill good">No previous due</span>') + '</div></div></div>';
      return;
    }
    ent.cid = null;
  }
  var p = digits(ent.phone), nm = ent.name.trim().toLowerCase();
  var m = state.customers.filter(function(c){ return (p.length >= 3 && c.phone.indexOf(p) > -1) || (nm.length >= 2 && c.name.toLowerCase().indexOf(nm) > -1); }).slice(0, 5);
  box.innerHTML = m.length ? '<div class="sgl"><div class="hd">Known customers. Tap one to fill everything.</div>' + m.map(function(c){ return '<button data-a="entPick" data-id="' + c.id + '"><span><b>' + esc(c.name) + '</b><br><span class="meta">' + esc(c.phone) + '</span></span><span class="meta">' + custStats(c).n + ' bills</span></button>'; }).join('') + '</div>'
    : (p.length >= 10 ? '<div class="cinfo"><span>New customer. The details are saved when you save the bill.</span></div>' : '');
}
function startBill(walkin){
  draft = newDraft();
  if(!walkin){
    var p = digits(ent.phone), c = ent.cid ? getCust(ent.cid) : (p ? state.customers.filter(function(x){ return x.phone === p; })[0] : null);
    draft.phone = ent.phone; draft.customer = ent.name; draft.address = ent.address; draft.cid = c ? c.id : null;
  }
  entryPending = false; closeModal();
  if(location.hash === '#sale') route(); else location.hash = '#sale';
}

/* ---------- events ---------- */
var H = {
  closeModal: closeModal,
  ovClose: function(a, e){ if(e.target === a) closeModal(); },
  newEntry: function(){
    if(draft && draft.items.length) confirmBox('The current bill has items. Start a new customer and clear it?', 'Start new', function(){ draft = newDraft(); showEntry(); });
    else showEntry();
  },
  entPick: function(a){ entPick(a.dataset.id); },
  entryStart: function(){ startBill(false); },
  entryWalkin: function(){ startBill(true); },
  addPkg: function(){ pkModal(null); },
  editPkg: function(a){ pkModal(a.dataset.id); },
  delPkg: function(a){
    var k = getPkg(a.dataset.id);
    confirmBox('Delete package <b>' + esc(k.name) + '</b>?', 'Delete', function(){ state.packages = state.packages.filter(function(x){ return x !== k; }); persist(); fillPackages(); toast('Package deleted'); });
  },
  usePkg: function(a){ addPackageToDraft(a.dataset.id); if(current === 'sale'){ renderPicker(); renderCart(); } },
  usePkgGo: function(a){ addPackageToDraft(a.dataset.id); if(location.hash === '#sale') route(); else location.hash = '#sale'; },
  pkAddProd: function(){
    var v = $('#pkSel').value; if(!v){ toast('Choose a product first'); return; }
    var p = getProd(v), ex = null; pk.items.forEach(function(x){ if(x.pid === v) ex = x; });
    if(ex) ex.qty++; else pk.items.push({pid:p.id, name:p.name, qty:1, price:p.sell});
    renderPk();
  },
  pkAddTxt: function(){
    var v = $('#pkTxt').value.trim(); if(!v){ toast('Type an item name first'); return; }
    pk.items.push({pid:null, name:v, qty:1, price:0}); renderPk();
  },
  pkRm: function(a){ pk.items.splice(+a.dataset.i, 1); renderPk(); },
  pkSave: function(){
    var name = pk.name.trim();
    if(!name){ toast('Give the package a name'); return; }
    if(!pk.items.length){ toast('Add at least one item'); return; }
    if(state.packages.some(function(x){ return x.name.toLowerCase() === name.toLowerCase() && x.id !== pk.id; })){ toast('A package with this name exists'); return; }
    var items = pk.items.map(function(i){ return {pid:i.pid, name:i.name, qty:i.qty, price:i.price || 0}; });
    if(pk.id){ var k = getPkg(pk.id); k.name = name; k.items = items; } else state.packages.push({id:nextId('k', state.packages), name:name, items:items});
    persist(); closeModal(); pk = null; if(current === 'packages') fillPackages(); toast('Package saved');
  },
  invCostView: function(a){
    if(!isAdmin()) return;
    var inv = getInv(a.dataset.no); if(!inv) return;
    modal('<h2>' + esc(inv.no) + ': cost and profit</h2><p class="meta" style="margin-top:0">' + niceDate(inv.date) + ' · ' + esc(inv.customer || 'Walk-in customer') + '</p><div class="tblw"><table class="tbl" style="min-width:420px"><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Buy</th><th class="r">Sold</th><th class="r">Profit</th></tr></thead><tbody>' +
      inv.items.map(function(it){ return '<tr><td>' + esc(it.name) + '</td><td class="r num">' + it.qty + '</td><td class="r num">' + n2(it.buy || 0) + '</td><td class="r num">' + n2(it.price) + '</td><td class="r num">' + n2((it.price - (it.buy || 0)) * it.qty) + '</td></tr>'; }).join('') +
      '</tbody></table></div><div class="sumgrid"><div><small>Total buy cost</small><b>' + money(invCost(inv)) + '</b></div><div><small>Discount given</small><b>' + money(inv.discount || 0) + '</b></div><div><small>Profit</small><b>' + money(invProfit(inv)) + '</b></div></div><div class="foot"><button class="btn pri" data-a="closeModal">Close</button></div>', true);
  },
  priceCheck: function(){ showEntry('lk'); },
  xfOut: function(){ xfOpen('out', null); },
  xfIn: function(){ xfOpen('in', null); },
  xfTab: function(a){ xft = a.dataset.t; renderTransfers(); },
  viewRt: function(a){ previewReturn(a.dataset.id); },
  editRt: function(a){ if(isAdmin()) rtOpen(null, a.dataset.id); },
  delRt: function(a){
    if(!isAdmin()) return;
    var x = getRt(a.dataset.id); if(!x) return;
    var bad = rtShort(x, {ret:[], take:[]});
    if(bad){ toast(bad.name + ' is already sold, so this cannot be deleted'); return; }
    confirmBox('Delete <b>' + esc(x.no) + '</b>? The stock goes back the way it was before.', 'Delete', function(){
      rtApply(x, -1); state.returns = state.returns.filter(function(t){ return t !== x; }); persist(); if(current === 'returns') fillReturns(); closeModal(); toast('Deleted. Stock updated');
    });
  },
  rtNew: function(){ rtOpen('return'); },
  expAdd: function(){ if(isAdmin()) expOpen(null); },
  expEdit: function(a){ if(isAdmin()) expOpen(a.dataset.id); },
  expDel: function(a){
    if(!isAdmin()) return;
    var e = state.expenses.filter(function(x){ return x.id === a.dataset.id; })[0]; if(!e) return;
    confirmBox('Delete the expense <b>' + esc(e.title || e.cat) + '</b> (' + money(e.amount) + ')?', 'Delete', function(){ state.expenses = state.expenses.filter(function(x){ return x !== e; }); persist(); if(current === 'reports') fillReport(); toast('Expense deleted'); });
  },
  rtFromInv: function(a){ closeModal(); rtOpen('return', null, a.dataset.no); },
  rtTab: function(a){ rtf = a.dataset.t; renderReturns(); },
  rtType: function(a){ rt.type = a.dataset.t; if(rt.type === 'return') rt.take = []; renderRt(); },
  rtLoadInv: function(){
    var inv = rtFindInv(rt.invNo);
    if(!inv){ toast('No invoice with this number'); return; }
    rt.invNo = inv.no; if(!rt.customer) rt.customer = inv.customer || ''; if(!rt.phone) rt.phone = inv.phone || '';
    renderRt();
  },
  rtAddInv: function(a){
    var inv = getInv(rt.invNo); if(!inv) return;
    var it = inv.items[+a.dataset.i], pr = getProd(it.pid);
    if(rtAdd('ret', {pid:it.pid, code:pr ? pr.code : '', name:it.name}, it.price, it.buy || (pr ? pr.buy : 0), !!it.pid)) renderRt();
  },
  rtAddRet: function(){
    var p = xfFindProduct($('#rtPickR').value);
    if(!p){ toast('No product with this ID or name'); return; }
    if(rtAdd('ret', {pid:p.id, code:p.code, name:p.name}, p.sell, p.buy, true)) renderRt();
  },
  rtAddTake: function(){
    var p = xfFindProduct($('#rtPickT').value);
    if(!p){ toast('No product with this ID or name'); return; }
    if(rtAdd('take', {pid:p.id, code:p.code, name:p.name}, p.sell, p.buy, false)) renderRt();
  },
  rtRm: function(a){ rt[a.dataset.l].splice(+a.dataset.i, 1); renderRt(); },
  rtSave: rtSave,
  viewTr: function(a){ previewTransfer(a.dataset.id); },
  editTr: function(a){ xfOpen(null, a.dataset.id); },
  delTr: function(a){
    var x = getTr(a.dataset.id);
    if(x.type === 'in'){ var cant = xfCanReverse(x, []); if(cant){ toast(cant.name + ' is already sold, so this cannot be deleted'); return; } }
    confirmBox('Delete <b>' + esc(x.no) + '</b>? ' + (x.type === 'out' ? 'The sent items come back into your stock.' : 'The received items are taken out of your stock again.'), 'Delete', function(){
      xfReverse(x); state.transfers = state.transfers.filter(function(t){ return t !== x; }); persist(); if(current === 'transfers') fillTransfers(); toast('Deleted. Stock updated');
    });
  },
  xfAdd: function(){
    var inp = $('#xfPick'), p = xfFindProduct(inp.value);
    if(!p){ toast('No product with this ID or name'); return; }
    var ex = null; xf.items.forEach(function(i){ if(i.pid === p.id) ex = i; });
    if(xf.type === 'out' && xfAvail(p.id) < (ex ? ex.qty : 0) + 1){ toast('No more stock for ' + p.name); return; }
    if(ex) ex.qty++; else xf.items.push({pid:p.id, code:p.code, name:p.name, qty:1, price:p.buy});
    renderXf();
  },
  xfRm: function(a){ xf.items.splice(+a.dataset.i, 1); renderXf(); },
  xfSave: xfSave,
  plPreview: plPreview,
  plCopy: function(){
    var txt = plRows().map(function(p){ return [p.code, p.name, p.cat, p.sell, p.stock].join('\t'); }).join('\n');
    try{ navigator.clipboard.writeText('ID\tProduct\tCategory\tPrice\tStock\n' + txt).then(function(){ toast('List copied'); }, function(){ toast('Could not copy here'); }); }catch(e){ toast('Could not copy here'); }
  },
  rpPrint: function(){
    var tb = $('#rbody table'); if(!tb) return;
    var html = tb.outerHTML.replace(/ class="tbl"/g, '').replace(/ class="click" data-a="dayDetail" data-d="[^"]*"/g, '').replace(/ class="click" data-a="invCostView" data-no="[^"]*"/g, '').replace(/ class="pill[^"]*"/g, ' style="font-weight:700"').replace(/ style="min-width:\d+px"/g, '');
    var s = state.settings, title = ({daily:'Daily buy and sell report', profit:'Profit and cost report', cash:'Cash and money report', stock:'Stock report', expiry:'Expiry report', short:'Shortage report'})[rp.tab];
    var sub = (rp.tab === 'daily' || rp.tab === 'profit' || rp.tab === 'cash') ? niceDate(rp.from) + ' to ' + niceDate(rp.to) : niceDate(todayStr());
    modal('<h2>' + title + '</h2><div class="pvnote">This is the print preview. In the final software this report prints or saves as a PDF from here. This demo cannot open the print dialog.</div>' +
      '<div class="pvbox print-area"><div class="paper a4"><div class="ph">' + (s.logoOn ? '<img src="' + LOGO + '" alt="">' : '') + '<div><h3>' + esc(s.shopName) + '</h3><small>' + title + '</small><small>' + sub + '</small></div></div>' + html + '</div></div><div class="foot"><button class="btn pri" data-a="closeModal">Close</button></div>', true, 'rprint');
  },
  more: function(){
    modal('<h2>More</h2><div class="nav">' + VIEWS.filter(function(v){ return ['packages','transfers','returns','customers','reports','setup'].indexOf(v.id) > -1 && allowed(v.id); }).map(function(v){ return linkHTML(v, false, true); }).join('') + '</div>' +
      '<div class="mebox" style="margin-top:14px">' + meHTML() + '</div>');
  },
  logout: logout,
  addProduct: function(){ if(isAdmin()) productModal(null); },
  editProduct: function(a){ if(isAdmin()) productModal(a.dataset.id); },
  addStock: function(a){ if(isAdmin()) stockModal(a.dataset.id); },
  delProduct: function(a){
    if(!isAdmin()) return;
    var p = getProd(a.dataset.id);
    confirmBox('Delete <b>' + esc(p.name) + '</b>? Old invoices keep their lines.', 'Delete', function(){
      state.products = state.products.filter(function(x){ return x.id !== p.id; }); persist(); fillProducts(); toast('Product deleted');
    });
  },
  toggleLow: function(a){ pf.low = !pf.low; a.classList.toggle('on', pf.low); fillProducts(); },
  quickItem: function(){ productModal(null, true); },
  customLine: function(){
    modal('<h2>Custom line</h2><p class="meta" style="margin-top:0">For services like repair or setup. It does not change stock.</p><form id="lform2"><div class="form">' +
      '<label class="fld wide"><span>Description</span><input name="name" required placeholder="e.g. Screen guard fitting"></label>' +
      '<label class="fld"><span>Quantity</span><input name="qty" type="number" min="1" step="1" value="1" required></label>' +
      '<label class="fld"><span>Sold price (' + esc(state.settings.currency) + ')</span><input name="price" type="number" min="0" step="any" inputmode="decimal" required></label>' +
      (isAdmin() ? '<label class="fld"><span>Your cost, if any</span><input name="buy" type="number" min="0" step="any" inputmode="decimal" value="0"></label>' : '') +
      '</div><div class="foot"><button type="button" class="btn" data-a="closeModal">Cancel</button><button class="btn pri" type="submit">Add to bill</button></div></form>');
  },
  addItem: function(a){
    var p = getProd(a.dataset.id), ex = null;
    draft.items.forEach(function(it){ if(it.pid===p.id) ex = it; });
    if(avail(p.id) <= (ex ? ex.qty : 0)){ toast('No more stock for ' + p.name); return; }
    if(ex) ex.qty++; else draft.items.push({pid:p.id, name:p.name, qty:1, price:p.sell, buy:p.buy});
    renderCart();
  },
  qtyPlus: function(a){ var it = draft.items[+a.dataset.i]; var av = avail(it.pid); if(it.qty + 1 > av){ toast('Only ' + av + ' in stock'); return; } it.qty++; renderCart(); },
  qtyMinus: function(a){ var it = draft.items[+a.dataset.i]; if(it.qty > 1) it.qty--; renderCart(); },
  rmItem: function(a){ draft.items.splice(+a.dataset.i, 1); renderCart(); },
  clearCart: function(){ var e = draft.editing; draft = newDraft(); draft.editing = e; renderSale(); },
  cancelEdit: function(){ draft = newDraft(); location.hash = '#invoices'; },
  saveInvoice: saveInvoice,
  pickCust: function(a){ pickCustomer(a.dataset.id); },
  unpick: function(){ draft.cid = null; renderCust(); },
  repeatLast: function(){
    var c = getCust(draft.cid); if(!c) return;
    var last = custStats(c).last; if(!last) return;
    var added = 0;
    last.items.forEach(function(it){
      var ex = null; draft.items.forEach(function(x){ if(x.pid === it.pid && it.pid) ex = x; });
      if(it.pid){
        var p = getProd(it.pid); if(!p) return;
        var room = avail(it.pid) - (ex ? ex.qty : 0); if(room <= 0) return;
        var q = Math.min(it.qty, room);
        if(ex) ex.qty += q; else draft.items.push({pid:p.id, name:p.name, qty:q, price:p.sell, buy:p.buy});
        added++;
      } else { draft.items.push({pid:null, name:it.name, qty:it.qty, price:it.price, buy:it.buy||0}); added++; }
    });
    renderPicker(); renderCart(); toast(added ? 'Added items from ' + last.no : 'Items are out of stock');
  },
  custHist: function(a){ histModal(a.dataset.id); },
  newSaleFor: function(a){
    closeModal(); draft = newDraft(); location.hash = '#sale';
    var go = function(){ pickCustomer(a.dataset.id); };
    if(current === 'sale') { renderSale(); go(); } else { window.__afterRoute = go; }
  },
  addCustomer: function(){ custModal(null); },
  editCust: function(a){ custModal(a.dataset.id); },
  delCust: function(a){
    var c = getCust(a.dataset.id);
    confirmBox('Delete customer <b>' + esc(c.name) + '</b>? Their old invoices stay.', 'Delete', function(){ state.customers = state.customers.filter(function(x){ return x !== c; }); persist(); if(current==='customers') fillCustomers(); toast('Customer deleted'); });
  },
  viewInv: function(a){ previewInvoice(a.dataset.no); },
  editInv: function(a){
    if(!isAdmin()) return;
    var inv = getInv(a.dataset.no); entryPending = false; closeModal();
    var c = inv.phone ? state.customers.filter(function(x){ return x.phone === digits(inv.phone); })[0] : null;
    draft = {editing:inv.no, items:inv.items.map(function(it){ return {pid:it.pid, name:it.name, qty:it.qty, price:it.price, buy:it.buy||0}; }), customer:inv.customer, phone:inv.phone, address:inv.address||'', cid:c ? c.id : null, discType:inv.discPct ? 'pct' : 'amt', discount:inv.discPct || inv.discount, paid:inv.paid, method:inv.method, note:inv.note, date:inv.date, q:''};
    if(location.hash === '#sale') route(); else location.hash = '#sale';
  },
  delInv: function(a){
    if(!isAdmin()) return;
    var inv = getInv(a.dataset.no);
    confirmBox('Delete invoice <b>' + esc(inv.no) + '</b>? The sold items go back into stock.', 'Delete invoice', function(){
      inv.items.forEach(function(it){ var p = getProd(it.pid); if(p) p.stock += it.qty; });
      state.invoices = state.invoices.filter(function(x){ return x !== inv; }); persist();
      if(current==='invoices') fillInvoices(); toast('Invoice deleted');
    });
  },
  invFilter: function(a){ iFilter.f = a.dataset.f; renderInvoices(); },
  goExpiry: function(){ rp.tab = 'expiry'; if(location.hash === '#reports') route(); else location.hash = '#reports'; },
  rpTab: function(a){ rp.tab = a.dataset.t; renderReports(); },
  rpSf: function(a){ rp.sf = a.dataset.f; fillReport(); document.querySelectorAll('[data-a="rpSf"]').forEach(function(b){ b.classList.toggle('on', b.dataset.f === rp.sf); }); },
  rpQuick: function(a){
    var t = todayStr(), q = a.dataset.q;
    if(q==='today'){ rp.from = t; rp.to = t; }
    if(q==='yest'){ var y = ymd(addDays(new Date(), -1)); rp.from = y; rp.to = y; }
    if(q==='week'){ rp.from = ymd(addDays(new Date(), -6)); rp.to = t; }
    if(q==='month'){ rp.from = t.slice(0,8) + '01'; rp.to = t; }
    fillReport();
  },
  dayDetail: function(a){ dayModal(a.dataset.d); },
  rpCopy: function(){
    var lines = []; document.querySelectorAll('#rbody tr').forEach(function(tr){ var c = []; tr.querySelectorAll('th,td').forEach(function(x){ c.push(x.textContent.replace(/\s+/g,' ').trim()); }); if(c.length) lines.push(c.join(' | ')); });
    var txt = state.settings.shopName + ' - ' + ({daily:'Daily buy and sell', profit:'Profit and cost', cash:'Cash and money', stock:'Stock', expiry:'Expiry', short:'Shortage'})[rp.tab] + ' report\n' + lines.join('\n');
    try{ navigator.clipboard.writeText(txt).then(function(){ toast('Report copied'); }, function(){ toast('Could not copy here'); }); }catch(e){ toast('Could not copy here'); }
  },
  leDel: function(a){
    var k = a.dataset.k, i = +a.dataset.i, arr = state.settings[k];
    if(arr.length <= 1){ toast('Keep at least one'); return; }
    if(k==='categories' && state.products.some(function(p){ return p.cat===arr[i]; })){ toast('Some products use this category'); return; }
    arr.splice(i,1); persist(); redrawList(k);
  },
  leAdd: function(a){
    var k = a.dataset.k, inp = $('#leNew-' + k), v = inp.value.trim();
    if(!v) return; if(state.settings[k].indexOf(v) > -1){ toast('Already in the list'); return; }
    state.settings[k].push(v); persist(); redrawList(k); toast('Added');
  },
  addUser: function(){ userModal(null); },
  editUser: function(a){ userModal(a.dataset.id); },
  delUser: function(a){
    var u = getUser(a.dataset.id);
    if(u.role==='admin' && state.users.filter(function(x){ return x.role==='admin'; }).length < 2){ toast('Keep at least one admin'); return; }
    confirmBox('Delete user <b>' + esc(u.name) + '</b>?', 'Delete', function(){ state.users = state.users.filter(function(x){ return x !== u; }); persist(); $('#userList').innerHTML = userList(); toast('User deleted'); });
  },
  snapNow: function(){ takeSnap('Manual'); toast('Backup saved'); if(current==='setup'){ $('#snapList').innerHTML = snapList(); } else if(current==='home') renderHome(); },
  snapRestore: function(a){
    var s = snaps.filter(function(x){ return x.id === a.dataset.id; })[0]; if(!s) return;
    confirmBox('Replace all current data with the backup from <b>' + stamp(s.t) + '</b>? A backup of the current data is saved first.', 'Restore', function(){
      var o; try{ o = JSON.parse(s.data); }catch(e){ toast('This backup is damaged'); return; }
      applyState(o, 'Before restore'); toast('Backup restored');
    });
  },
  snapDel: function(a){ snaps = snaps.filter(function(x){ return x.id !== a.dataset.id; }); saveSnaps(); $('#snapList').innerHTML = snapList(); },
  backup: function(){
    var t = JSON.stringify(state), box = $('#bk'); box.value = t; box.select(); state.lastCopy = Date.now(); persist();
    try{ navigator.clipboard.writeText(t).then(function(){ toast('Backup copied'); }, function(){ toast('Select the text and copy it'); }); }catch(e){ toast('Select the text and copy it'); }
  },
  restore: function(){
    var box = $('#bk');
    try{ var o = JSON.parse(box.value); if(!o.settings || !o.products || !o.invoices) throw 0; confirmBox('Replace all current data with the pasted backup? A backup of the current data is saved first.', 'Restore', function(){ applyState(o, 'Before restore'); toast('Backup restored'); }); }
    catch(e){ toast('That text is not a valid backup'); }
  },
  resetDemo: function(){ confirmBox('Replace everything with the demo data? A backup of the current data is saved first.', 'Reload demo', function(){ applyState(seed(), 'Before demo reload'); toast('Demo data loaded'); }); },
  clearAll: function(){
    confirmBox('Delete all products, packages, customers and invoices? Settings and users stay. A backup is saved first.', 'Clear all', function(){
      takeSnap('Before clear');
      state.products = []; state.invoices = []; state.customers = []; state.purchases = []; state.packages = []; state.transfers = []; state.returns = []; state.expenses = []; state.demo = false; state.settings.nextNo = 1001; persist(); draft = newDraft(); route(); toast('All cleared. Add your first product.');
    });
  }
};
function redrawList(k){ var el = $('#le-' + k); var tmp = document.createElement('div'); tmp.innerHTML = listEd(k); el.innerHTML = tmp.firstChild.innerHTML; }

document.addEventListener('click', function(e){
  var a = e.target.closest('[data-a]'); if(!a) return;
  var fn = H[a.dataset.a]; if(fn) fn(a, e);
});
document.addEventListener('input', function(e){
  var t = e.target;
  if(t.id==='pq'){ pf.q = t.value; fillProducts(); }
  else if(t.id==='iq'){ iFilter.q = t.value; fillInvoices(); }
  else if(t.id==='cq'){ cq = t.value; fillCustomers(); }
  else if(t.id==='sq'){ draft.q = t.value; renderPicker(); }
  else if(t.dataset.e){ ent[t.dataset.e] = t.value; entUpdate(); }
  else if(t.dataset.lk){ lkRender(t.value); }
  else if(t.id==='rtq'){ rtq = t.value; fillReturns(); }
  else if(t.dataset.rt && rt){
    var rk = t.dataset.rt;
    if(rk === 'invNo') rt.invNo = t.value;
    else if(rk === 'date') rt.date = t.value;
    else if(rk === 'customer') rt.customer = t.value;
    else if(rk === 'phone') rt.phone = t.value;
    else if(rk === 'note') rt.note = t.value;
    else if(rk === 'method') rt.method = t.value;
    else if(rk === 'cash') rt.cash = t.value === '' ? null : Math.max(0, parseFloat(t.value) || 0);
    else if(rk === 'qty') rt[t.dataset.l][+t.dataset.i].qty = Math.max(0, Math.floor(parseFloat(t.value) || 0));
    else if(rk === 'price') rt[t.dataset.l][+t.dataset.i].price = Math.max(0, parseFloat(t.value) || 0);
    else if(rk === 'restock') rt.ret[+t.dataset.i].restock = !!t.checked;
    var rte = $('#rtTot'); if(rte) rte.textContent = rtTotText();
  }
  else if(t.dataset.tr && xf){
    var xk = t.dataset.tr;
    if(xk === 'party') xf.party = t.value;
    else if(xk === 'date') xf.date = t.value;
    else if(xk === 'note') xf.note = t.value;
    else if(xk === 'kind'){ xf.kind = t.value; renderXf(); }
    else if(xk === 'qty') xf.items[+t.dataset.i].qty = Math.max(0, Math.floor(parseFloat(t.value) || 0));
    else if(xk === 'price') xf.items[+t.dataset.i].price = Math.max(0, parseFloat(t.value) || 0);
    var te = $('#xfTot'); if(te) te.textContent = xfTotalText();
  }
  else if(t.dataset.k && pk){
    var kk = t.dataset.k;
    if(kk === 'name') pk.name = t.value;
    else if(kk === 'qty') pk.items[+t.dataset.i].qty = Math.max(1, Math.floor(parseFloat(t.value) || 1));
    else if(kk === 'price') pk.items[+t.dataset.i].price = Math.max(0, parseFloat(t.value) || 0);
  }
  else if(t.dataset.c){
    var it = draft.items[+t.dataset.i], v = parseFloat(t.value) || 0;
    if(t.dataset.c==='qty'){ it.qty = Math.max(1, Math.floor(v)); } else { it.price = Math.max(0, v); }
    if(t.dataset.c==='price' && t.classList) t.classList.toggle('need', !!it.needPrice && !it.price);
    var lt = $('#lt' + t.dataset.i); if(lt) lt.textContent = money(it.qty*it.price);
    var pfe = $('#pf' + t.dataset.i); if(pfe) pfe.textContent = money((it.price-(it.buy||0))*it.qty);
    refreshTotalsText();
  }
  else if(t.dataset.d){
    var k = t.dataset.d;
    if(k==='discount'){ draft.discount = parseFloat(t.value) || 0; refreshTotalsText(); }
    else if(k==='paid'){ draft.paid = t.value === '' ? null : parseFloat(t.value) || 0; var c = calc(draft), du = $('#dueV'); du.textContent = money(c.due); du.style.color = c.due>0 ? 'var(--bad)' : 'var(--good)'; }
    else { draft[k] = t.value; if(k==='phone' || k==='customer') updateCust(); }
  }
});
document.addEventListener('keydown', function(e){
  if(e.key==='Escape' && $('#modalRoot').firstChild) closeModal();
  if(e.key==='Enter' && e.target.id==='iq'){ var q = iFilter.q.trim().toLowerCase(); var m = state.invoices.filter(function(i){ return i.no.toLowerCase()===q || i.no.toLowerCase().replace(/\D/g,'')===q; })[0]; if(m) previewInvoice(m.no); }
});
document.addEventListener('change', function(e){
  var t = e.target;
  if(t.id==='pcat'){ pf.cat = t.value; fillProducts(); }
  else if(t.dataset.c==='qty'){ var it = draft.items[+t.dataset.i], mx = avail(it.pid); if(it.qty > mx){ it.qty = Math.max(1, mx); toast('Only ' + mx + ' in stock'); } renderCart(); }
  else if(t.dataset.set){
    var key = t.dataset.set, v = t.type==='checkbox' ? t.checked : t.value;
    if(t.type==='number') v = parseFloat(v) || 0;
    if(key==='chartDays') v = parseInt(v,10);
    setPath(state.settings, key, v); persist(); chrome(); toast('Saved');
  }
  else if(t.dataset.le){
    var k = t.dataset.le, i = +t.dataset.i, old = state.settings[k][i], nv = t.value.trim();
    if(!nv){ t.value = old; return; }
    if(k==='categories') state.products.forEach(function(p){ if(p.cat===old) p.cat = nv; });
    state.settings[k][i] = nv; persist(); toast('Saved');
  }
  else if(t.dataset.rc){ rco[t.dataset.rc] = t.value; if(previewRt) previewReturn(previewRt); }
  else if(t.dataset.tc){ tco[t.dataset.tc] = t.dataset.tc === 'price' ? !!t.value : t.value; if(previewXf) previewTransfer(previewXf); }
  else if(t.dataset.pl){ var plk = t.dataset.pl; plo[plk] = t.type === 'checkbox' ? t.checked : t.value; plPreview(); }
  else if(t.dataset.p){ state.settings[t.dataset.p] = t.value; persist(); if(previewNo) previewInvoice(previewNo); }
  else if(t.dataset.r){
    var rk = t.dataset.r;
    if(rk==='from' || rk==='to'){ rp[rk] = t.value || rp[rk]; if(rp.from > rp.to){ var x = rp.from; rp.from = rp.to; rp.to = x; } }
    else rp[rk] = t.value;
    fillReport();
  }
  else if(t.dataset.d==='discType'){ draft.discType = t.value; if(t.value === 'pct' && (+draft.discount || 0) > 100) draft.discount = 100; renderTotals(); }
  else if(t.dataset.d==='method' || t.dataset.d==='date'){ draft[t.dataset.d] = t.value; }
});
document.addEventListener('submit', function(e){
  var f = e.target;
  if(f.id==='lform'){
    e.preventDefault();
    var fd0 = new FormData(f), un = String(fd0.get('user')||'').trim().toLowerCase(), pw = String(fd0.get('pass')||'');
    var u = state.users.filter(function(x){ return x.user.toLowerCase() === un && x.pass === hsh(pw); })[0];
    if(!u){ $('#lerr').textContent = 'Wrong username or password.'; return; }
    me = u; sset(SESSKEY, u.id); draft = newDraft(); enter(); return;
  }
  if(f.id==='expform'){
    e.preventDefault();
    if(!isAdmin()) return;
    var fx = new FormData(f), eid = f.dataset.id, amt = parseFloat(fx.get('amount')) || 0;
    if(!(amt > 0)){ toast('Enter the amount'); return; }
    var old = eid ? state.expenses.filter(function(x){ return x.id === eid; })[0] : null;
    var rec = {id:old ? old.id : nextId('e', state.expenses), date:String(fx.get('date') || todayStr()), time:old ? old.time : nowTime(), cat:String(fx.get('cat') || 'Other'), title:String(fx.get('title') || '').trim(), amount:amt, method:String(fx.get('method') || ''), note:String(fx.get('note') || '').trim(), by:old ? old.by : me.name};
    if(old) state.expenses[state.expenses.indexOf(old)] = rec; else state.expenses.push(rec);
    persist(); closeModal(); if(current === 'reports') fillReport(); toast('Expense saved'); return;
  }
  if(f.id==='lform2'){
    e.preventDefault();
    var fl = new FormData(f);
    draft.items.push({pid:null, name:String(fl.get('name')||'').trim(), qty:Math.max(1, parseInt(fl.get('qty'),10)||1), price:Math.max(0, parseFloat(fl.get('price'))||0), buy:fl.has('buy') ? Math.max(0, parseFloat(fl.get('buy'))||0) : 0});
    closeModal(); if(current==='sale') renderCart(); toast('Line added'); return;
  }
  if(f.id==='uform'){
    e.preventDefault();
    var fu = new FormData(f), id = f.dataset.id;
    var rec = {name:String(fu.get('name')||'').trim(), user:String(fu.get('user')||'').trim().toLowerCase(), role:fu.get('role')}, pass = String(fu.get('pass')||'');
    if(!rec.name || !rec.user){ toast('Enter a name and username'); return; }
    if(state.users.some(function(x){ return x.user === rec.user && x.id !== id; })){ toast('That username is taken'); return; }
    if(pass && pass.length < 4){ toast('Password needs 4 or more characters'); return; }
    if(id){
      var cu = getUser(id);
      if(cu.role==='admin' && rec.role!=='admin' && state.users.filter(function(x){ return x.role==='admin'; }).length < 2){ toast('Keep at least one admin'); return; }
      cu.name = rec.name; cu.user = rec.user; cu.role = rec.role; if(pass) cu.pass = hsh(pass);
      if(me && me.id === id){ me = cu; $('#meBox').innerHTML = meHTML(); }
    } else { state.users.push({id:nextId('u', state.users), name:rec.name, user:rec.user, role:rec.role, pass:hsh(pass)}); }
    persist(); closeModal(); if(current==='setup') $('#userList').innerHTML = userList(); toast('User saved'); return;
  }
  if(f.id==='cform'){
    e.preventDefault();
    var fc = new FormData(f), cid = f.dataset.id, ph = digits(fc.get('phone')), nm = String(fc.get('name')||'').trim();
    if(ph.length < 6 || !nm){ toast('Enter a name and a phone number'); return; }
    if(state.customers.some(function(x){ return x.phone === ph && x.id !== cid; })){ toast('A customer with this phone already exists'); return; }
    if(cid){ var cc = getCust(cid); var oldPh = cc.phone; cc.name = nm; cc.phone = ph; cc.address = String(fc.get('address')||'').trim(); state.invoices.forEach(function(i){ if(digits(i.phone) === oldPh){ i.phone = ph; i.customer = nm; i.address = cc.address; } }); }
    else state.customers.push({id:nextId('c', state.customers), name:nm, phone:ph, address:String(fc.get('address')||'').trim()});
    persist(); closeModal(); if(current==='customers') fillCustomers(); toast('Customer saved'); return;
  }
  if(f.id==='sform'){
    e.preventDefault();
    var fs = new FormData(f), p = getProd(f.dataset.id);
    var qty = parseInt(fs.get('qty'),10) || 0, buy = parseFloat(fs.get('buy')) || 0;
    if(qty < 1){ toast('Enter a quantity'); return; }
    addPurchase(p, qty, buy, String(fs.get('supplier')||'').trim(), fs.get('date') || todayStr(), 'purchase');
    p.stock += qty; if(fs.get('setbuy')) p.buy = buy; if(fs.get('expiry')) p.expiry = fs.get('expiry');
    persist(); closeModal(); if(current==='products') fillProducts(); toast(qty + ' added to stock');
    return;
  }
  if(f.id !== 'pform') return;
  e.preventDefault();
  var fd = new FormData(f), pid = f.dataset.id, quick = f.dataset.quick === '1';
  var minRaw = fd.get('minStock');
  var prec = {code:String(fd.get('code')||'').trim(), name:(fd.get('name')||'').trim(), cat:fd.get('cat'), brand:(fd.get('brand')||'').trim(), sku:(fd.get('sku')||'').trim(), buy:parseFloat(fd.get('buy'))||0, sell:parseFloat(fd.get('sell'))||0, stock:Math.max(0,parseInt(fd.get('stock'),10)||0), minStock:(minRaw === null || minRaw === '') ? null : Math.max(0, parseInt(minRaw,10)||0), expiry:fd.get('expiry') || ''};
  if(!prec.name){ toast('Enter a product name'); return; }
  if(!prec.code) prec.code = nextCode();
  if(state.products.some(function(x){ return x.id !== pid && String(x.code).toLowerCase() === prec.code.toLowerCase(); })){ toast('That product ID is already used'); return; }
  var np;
  if(pid){
    np = getProd(pid); ['code','name','cat','buy','sell','stock','minStock'].forEach(function(k){ np[k] = prec[k]; });
    if(fd.has('brand')) np.brand = prec.brand; if(fd.has('sku')) np.sku = prec.sku; if(fd.has('expiry')) np.expiry = prec.expiry;
  } else {
    prec.id = nextId('p', state.products); state.products.push(prec); np = prec;
    if(prec.stock > 0) addPurchase(np, prec.stock, prec.buy, 'Opening stock', todayStr(), 'opening');
  }
  persist(); closeModal();
  if(quick && !pid){
    if(np.stock >= 1){ draft.items.push({pid:np.id, name:np.name, qty:1, price:np.sell, buy:np.buy}); toast('Item saved and added to the bill'); }
    else toast('Item saved. Stock is 0, so add stock before selling it.');
    if(current==='sale'){ renderPicker(); renderCart(); }
    return;
  }
  if(current==='products') fillProducts(); toast(pid ? 'Product updated' : 'Product added');
});
window.addEventListener('hashchange', function(){ route(); if(window.__afterRoute){ var f = window.__afterRoute; window.__afterRoute = null; f(); } });

/* ---------- boot ---------- */
(function(){
  var saved = null; try{ saved = JSON.parse(lget(KEY) || 'null'); }catch(e){}
  state = migrate(saved && saved.settings ? saved : seed());
  loadSnaps(); persist();
  draft = newDraft();
  var sid = sget(SESSKEY), u = sid ? getUser(sid) : null;
  if(u){ me = u; enter(); } else renderLogin();
})();
})();
