const ST=["Belum Dihubungi","Sudah Dihubungi","Tidak Bisa Dihubungi","Memikirkan (Manajemen)","Partner","Menolak","Not Fit for Now","Not Fit Ever","Tutup Permanen"],ST0=ST[0];
const RD={"Kota Yogyakarta":"kota","Sleman":"sleman","Bantul":"bantul","Kulon Progo":"kulonprogo","Gunungkidul":"gunungkidul"};
const API="/api",KEY="";
const IGNORE_REMIND=["Belum Dihubungi","Tidak Bisa Dihubungi","Partner","Menolak","Not Fit for Now","Not Fit Ever","Tutup Permanen"];
const COL={st:"status",p:"phone",wc:"wa_cs",wp:"wa_pic",g:"group",em:"email",ig:"instagram",fb:"facebook",nt:"note",lc:"last_contacted",sp:"steps"};

const DATA={on:null,fail:null,target:"Beri hasilnya sebagai baris CSV dengan kolom id,name,type,location,region,group,phone,wa_cs,wa_pic,management,score,status,note,instagram,facebook,email (status awal Belum Dihubungi) agar bisa ditempel ke Google Sheet.",
init(on,fail,onTpl){this.on=on;this.fail=fail;this.onTpl=onTpl;this.reload()},
async reload(){
  if(!API)return this.fail("Isi API dan KEY di awal script (lihat README).");
  try{
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    const r = await fetch(API+"?key="+encodeURIComponent(KEY), { signal: controller.signal });
    clearTimeout(timeoutId);
    const j=await r.json();
    if(j.error||!j.leads)throw 0;
    const o={};
    j.leads.forEach(x=>{o[x.id]={n:x.name,t:x.type,l:x.location,r:x.region,p:String(x.phone||""),g:String(x.group||""),wc:String(x.wa_cs||""),wp:String(x.wa_pic||""),m:x.management,s:Number(x.score)||0,st:x.status||"Belum Dihubungi",nt:x.note||"",ig:x.instagram||"",fb:x.facebook||"",em:x.email||"",lc:x.last_contacted?String(x.last_contacted):"",sp:String(x.steps||"")}});
    this.on(o);
    if(this.onTpl){
      const t={};
      (j.templates||[]).forEach(x=>{if(x.id&&(x.text||x.subject))t[x.id]={subj:String(x.subject||""),text:String(x.text||"")}});
      this.onTpl(t);
    }
  } catch(e) {
    this.fail("Gagal memuat dari Google Sheets (atau koneksi lambat). Cek koneksi Anda.");
  }
},
post(o){return fetch(API,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(Object.assign({key:KEY},o))}).then(r=>r.json()).then(j=>{if(!j.ok)throw 0;return j})},
save(id,l,p){if(!API)return Promise.reject();const patch={};for(const k in p)if(COL[k])patch[COL[k]]=p[k];return this.post({id,patch})},
saveTpl(id,o){if(!API)return Promise.reject();return this.post({tpl:{id,subject:o.subj,text:o.text}})},
add(l){if(!API)return Promise.reject();return this.post({add:{name:l.n,type:l.t,location:l.l,region:l.r,group:l.g,phone:l.p,wa_cs:l.wc,wa_pic:l.wp,management:l.m,score:l.s,status:l.st,note:l.nt,instagram:l.ig,facebook:l.fb,email:l.em,last_contacted:l.lc||""}}).then(j=>j.id)}};

const $=(s,r)=>(r||document).querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let L={},loaded=false,P=null,ch="wc",pi=0,view="cards",err="",A=false,at="m",TE=false,tei=0,tpv={n:"Nama Usaha"};
let CARD_TPL={}; 
let REMINDER_DAYS=999999;

const REG=Object.keys(RD);
const REG_COORD={"Kota Yogyakarta":{lat:-7.7956,lon:110.3695},"Sleman":{lat:-7.7167,lon:110.3556},"Bantul":{lat:-7.8886,lon:110.3289},"Kulon Progo":{lat:-7.8261,lon:110.1631},"Gunungkidul":{lat:-7.9667,lon:110.6}};
const OSM_TYPES=[["amenity=cafe","Café / coffee shop",true],["amenity=restaurant","Restoran",true],["amenity=fast_food","Fast food",false],["amenity=bar","Bar",false],["amenity=pub","Pub",false],["amenity=ice_cream","Kedai es krim",false],["shop=bakery","Bakery / toko roti",true],["shop=confectionery","Toko kue",false],["shop=pastry","Pastry shop",false],["shop=coffee","Toko kopi",false],["tourism=hotel","Hotel",true],["tourism=guest_house","Guest house",false],["tourism=resort","Resort",false]];
const SF={r:"",rad:"10000",ctr:"",bnd:true};
const REG_OSM={"Kota Yogyakarta":"Kota Yogyakarta","Sleman":"Kabupaten Sleman","Bantul":"Kabupaten Bantul","Kulon Progo":"Kabupaten Kulon Progo","Gunungkidul":"Kabupaten Gunungkidul"};
function parseLatLon(txt){if(!txt)return null;const m=txt.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)||txt.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)||txt.match(/^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/);return m?{lat:+m[1],lon:+m[2]}:null}
const hav=(a,b,c,d)=>{const R=6371,r=x=>x*Math.PI/180;const dLa=r(c-a),dLo=r(d-b);const h=Math.sin(dLa/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.sqrt(h))};
let OSMSEL=new Set(["amenity=cafe","amenity=restaurant","shop=bakery","tourism=hotel"]),OSMRES=[];
const DAILY_LIMIT=50;
function dailyGet(){try{const d=JSON.parse(localStorage.getItem("dailyImport")||"{}");const today=new Date().toISOString().slice(0,10);if(d.date!==today)return{date:today,count:0};return{date:today,count:Number(d.count)||0}}catch(e){return{date:new Date().toISOString().slice(0,10),count:0}}}
function dailyInc(n){const d=dailyGet();d.count=Math.min(DAILY_LIMIT,d.count+n);try{localStorage.setItem("dailyImport",JSON.stringify(d))}catch(e){}}
let senderName="Panji";try{senderName=localStorage.getItem("snd")||"Panji"}catch(e){}
const sender=()=>String(senderName||"").trim()||"Panji";
const F={q:"",fs:"",fr:"",pr:"",ct:"",gp:"",so:"s"};
const prio=s=>s>=8?["Tinggi","h"]:s>=7?["Sedang","m"]:["Rendah","l"];
function waNum(p){let d=String(p||"").replace(/\D/g,"");if(d.startsWith("08"))d="62"+d.slice(1);return /^628\d{7,12}$/.test(d)?d:""}
function prof(v,h){v=(v||"").trim();if(!v)return"";if(/^https:\/\//i.test(v))return v;if(/^[a-z][a-z0-9+.-]*:/i.test(v))return"";if(/^(www\.)?(instagram|facebook)\.com/i.test(v))return"https://"+v;return"https://"+h+"/"+v.replace(/^@/,"").replace(/^\/+/,"")}
const TP0=[["izin", "Awal", "Izin", "Izin mengirim penawaran es krim untuk {nama}", "Selamat siang kak, saya {pengirim} dari Es Krim Mirota. Kami ingin memberikan penawaran produk es krim untuk {nama}, boleh kak? 🙏"], ["izin2", "Awal", "Izin 2", "Mohon izin menawarkan es krim untuk {nama}", "Selamat siang kak 🙏 Mohon maaf mengganggu, mungkin pesan kami sebelumnya terlewat atau belum sempat terbaca. Kami ingin menawarkan produk es krim untuk {nama}. Apakah boleh kami kirimkan penawarannya, kak? Kalau sedang sibuk tidak apa-apa, kabari saja waktu yang nyaman untuk kakak."], ["pic", "Awal", "Minta kontak PIC", "Mohon dikenalkan ke bagian pembelian {nama}", "Terima kasih kak 🙏 Boleh kami minta tolong dikenalkan ke bagian yang mengurus pembelian atau menu (pemilik, manajer, atau chef) di {nama}? Kami ingin menyampaikan penawaran es krim langsung kepada beliau. Mohon dibagikan nomor WhatsApp-nya, atau kami dihubungkan lewat kakak. Terima kasih banyak."], ["pitch", "Penawaran", "Pitch (penawaran)", "Penawaran suplier es krim untuk {nama}", "Terima kasih sudah mengizinkan, kak 🙏\n\nKami produsen es krim hard di Yogyakarta yang melayani kafe, resto, dan hotel. Untuk {nama}, ada dua cara kerja sama:\n\n1) Suplier es krim kemasan 700 ml dan 5 liter untuk menu affogato, es kopi float, milkshake, topping, dan dessert. Rasa: Vanila, Coklat, Strawberry, Tutty Fruity, Blueberry, Kelapa Muda, Durian.\n2) Cup 100 ml siap jual (harga mitra Rp4.455, harga jual disarankan Rp4.950). Tinggal simpan di freezer, cocok dipajang dekat kasir atau jadi complimentary untuk tamu.\n\nKetentuan mitra:\n• Diskon mitra 10%\n• Gratis antar area Jogja, 2x sehari (pagi & sore), Senin–Sabtu\n• Kemasan 5 liter memberi biaya per porsi lebih hemat\n• Harga mengikuti bahan baku; perubahan kami upayakan hanya 1x setahun\n\nMitra kami: Raminten, Manna Bakery, Lega Legi Kopi & Resto, Roemi, dan Canteen. Katalog dan daftar harga lengkap kami kirim di sini ya, kak 🍦"], ["pitch2", "Penawaran", "Pitch 2 (tindak lanjut)", "Tindak lanjut penawaran es krim untuk {nama}", "Selamat siang kak 🙏 Kami menindaklanjuti penawaran es krim untuk {nama} yang kami kirim sebelumnya. Apakah ada bagian yang kurang berkenan, misalnya rasa, kemasan, harga, atau cara pengirimannya? Dan apa yang menurut kakak paling cocok untuk {nama}? Masukan kakak sangat membantu kami menyesuaikan penawaran."], ["harga", "Penawaran", "Kirim harga", "Daftar harga mitra es krim untuk {nama}", "Berikut harga mitra kami, kak:\n• Cup 100 ml: Rp4.455 (harga jual disarankan Rp4.950)\n• Kemasan 700 ml: Rp26.100\n• Kemasan 5 liter: Rp135.000\n\nHarga sudah termasuk diskon mitra 10% dan gratis antar area Jogja. Kalau ada rasa atau kebutuhan volume tertentu, kabari saja ya kak 🍦"], ["tolak", "Respons", "Langsung menolak", "Terima kasih atas tanggapannya, {nama}", "Baik kak, terima kasih sudah memberi kabar 🙏 Boleh kami tahu apa yang membuat penawaran ini kurang cocok untuk {nama}? Siapa tahu ada kendala yang bisa kami bantu selesaikan dengan es krim, misalnya biaya per porsi, ide menu baru seperti affogato dan float, stok yang tidak menumpuk di freezer, atau pengiriman 2x sehari. Kalau memang belum cocok, tidak apa-apa kak."], ["harga_b", "Respons", "Keberatan harga", "Menyesuaikan penawaran es krim untuk {nama}", "Terima kasih masukannya kak 🙏 Untuk biaya per porsi, kemasan 5 liter lebih hemat (sekitar Rp2.700 per 100 ml), dan es krim bisa menaikkan nilai menu, misalnya kopi biasa menjadi affogato atau float dengan harga jual lebih tinggi. Kalau berkenan, kami bantu hitung margin untuk menu di {nama}."], ["supplier", "Respons", "Sudah punya supplier", "Es krim sebagai pilihan tambahan untuk {nama}", "Baik kak, terima kasih infonya 🙏 Kami tidak bermaksud menggantikan supplier yang sudah ada. Kakak bisa mencoba dulu sebagai pilihan tambahan, misalnya untuk rasa tertentu atau menu musiman, tanpa komitmen besar. Boleh kami kirimkan sampel untuk dibandingkan?"], ["sampel", "Sampel", "Sampel", "Sampel gratis es krim untuk {nama}", "Supaya kakak bisa menilai langsung rasa dan teksturnya, boleh kami kirimkan sampel es krim gratis (selama stok ada) ke {nama}? Kami bisa antar sesuai jadwal yang nyaman untuk kakak 🍦"], ["sampel2", "Sampel", "Sampel 2", "Terima kasih, {nama}", "Baik kak, terima kasih banyak sudah memberi kesempatan kepada kami untuk mengirimkan sampel 🙏 Mohon kabari alamat dan waktu yang paling nyaman untuk pengantaran, nanti kami sesuaikan."], ["jadwal", "Sampel", "Jadwal sampel", "Jadwal pengiriman sampel untuk {nama}", "Terima kasih kak 🙏 Kapan waktu yang nyaman untuk kami antar sampel ke {nama}? Kami mengirim 2x sehari (pagi dan sore), Senin sampai Sabtu."], ["feedback", "Sampel", "Feedback sampel", "Tanggapan sampel es krim untuk {nama}", "Selamat siang kak 🙏 Sampel es krim sudah sampai di {nama}. Bagaimana tanggapan kakak dan tim soal rasa dan teksturnya? Ada rasa yang menurut kakak paling cocok untuk menu di {nama}?"], ["fu1", "Follow up", "Follow up", "Tindak lanjut penawaran dan sampel untuk {nama}", "Selamat siang kak 🙏 Penawaran dan sampel dari kami sudah sampai di {nama}. Apakah ada pertanyaan yang mungkin terlewat, atau kakak membutuhkan waktu lebih lama untuk menimbangkan? Silakan kabari saja, kami siap membantu."], ["fu2", "Follow up", "Follow up 2", "Keputusan untuk {nama}", "Siang kak, apakah sudah ada keputusan mengenai kami, Es Krim Mirota? Kalau tidak cocok juga tidak masalah kak 🙏"], ["tutup", "Penutup", "Tidak cocok sekarang (tutup baik)", "Terima kasih, {nama}", "Baik kak, terima kasih atas waktunya 🙏 Kami simpan kontaknya, dan kapan pun {nama} membutuhkan es krim untuk menu baru atau musiman, kabari kami saja ya. Sukses selalu!"]];
let TO={};
const TPL=()=>TP0.map(t=>{const o=TO[t[0]]||{};return{id:t[0],g:t[1],label:t[2],subj:o.subj||t[3],text:o.text||t[4],edited:!!(o.text||o.subj)}});
const tpl=i=>TPL()[i]||TPL()[0];
const fill=(s,l)=>String(s).replace(/\{nama\}/g,l.n).replace(/\{pengirim\}/g,sender());
const body=(l,i)=>fill(tpl(i).text,l);
const subj=(l,i)=>fill(tpl(i).subj,l);
const mail=(l,i)=>"Yth. Bapak/Ibu pengelola "+l.n+",\n\n"+body(l,i).replace(/\bkak\b/gi,"Bapak/Ibu")+"\n\nSalam hangat,\n"+sender()+"\nEs Krim Mirota";
function selHtml(sel){if(sel==null)sel=pi;let h="",g="";TPL().forEach((t,i)=>{if(t.g!==g){if(g)h+="</optgroup>";h+='<optgroup label="'+t.g+'">';g=t.g}h+='<option value="'+i+'"'+(i===sel?" selected":"")+'>'+esc(t.label)+(t.edited?" ✎":"")+'</option>'});return h+"</optgroup>"}
const mapUrl=l=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(l.n+" "+l.l+" Yogyakarta");
function link(l,c,txt){if(c==="wc"||c==="wp"){const n=waNum(l[c]);return n?"https://wa.me/"+n+"?text="+encodeURIComponent(txt):""}
if(c==="ig")return prof(l.ig,"instagram.com");if(c==="fb")return prof(l.fb,"facebook.com");
return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((l.em||"").trim())?"mailto:"+l.em.trim()+"?subject="+encodeURIComponent(subj(l,pi))+"&body="+encodeURIComponent(txt):""}
function toast(m,undo){const t=$("#tt");t.hidden=false;t.innerHTML="<span>"+esc(m)+"</span>"+(undo?'<button>Urungkan</button>':"");if(undo)t.lastChild.onclick=()=>{undo();t.hidden=true};clearTimeout(toast.h);toast.h=setTimeout(()=>t.hidden=true,undo?5500:2400)}
function sync(m){$("#sy").textContent=m}
function save(id,p){const old=L[id];if(!old)return;L[id]=Object.assign({},old,p);render();sync("Menyimpan…");
DATA.save(id,L[id],p).then(()=>sync("Tersambung ✓"),()=>{sync("Gagal menyimpan");toast("Gagal menyimpan perubahan")})}
const STEPS=[["izin","Izin"],["pic","PIC"],["pitch","Pitch WA"],["pitch_loc","Pitch di tempat"],["sampel_minta","Sampel diminta"],["sampel_kirim","Sampel dikirim"],["feedback","Feedback"]];
let REM_P=7,REM_S=3;try{REM_P=parseInt(localStorage.getItem("remP"))||7;REM_S=parseInt(localStorage.getItem("remS"))||3}catch(e){}
const getSteps=l=>{const o={};String(l.sp||"").split(";").forEach(x=>{const i=x.indexOf("|");if(i>0)o[x.slice(0,i)]=x.slice(i+1)});return o};
const putSteps=o=>Object.keys(o).map(k=>k+"|"+o[k]).join(";");
const dAgo=iso=>Math.floor((Date.now()-new Date(iso))/864e5);
const dShort=iso=>new Date(iso).toLocaleDateString("id-ID",{day:"numeric",month:"short"});
function remind(l){
  if(IGNORE_REMIND.includes(l.st))return[];
  const o=getSteps(l),r=[],pt=[o.pitch,o.pitch_loc].filter(Boolean).sort().pop();
  if(o.sampel_kirim&&!o.feedback){const d=dAgo(o.sampel_kirim);if(d>=REM_S)r.push("sampel ("+d+" hari)")}
  else if(pt&&!o.sampel_kirim&&!o.feedback){const d=dAgo(pt);if(d>=REM_P)r.push("pitch ("+d+" hari)")}
  return r}
function stepsHtml(l,full){const o=getSteps(l);
  return'<div class="stp">'+STEPS.map(([k,t])=>{const on=o[k];
    return'<button class="sp'+(on?" on":"")+'" data-a="stp" data-id="'+esc(l.id)+'" data-k="'+k+'" title="'+(on?"Dicentang "+dShort(on):"Belum dicentang")+'">'+(on?"☑":"☐")+" "+t+(full&&on?" <small>"+dShort(on)+"</small>":"")+"</button>"}).join("")+"</div>"}
function togStep(id,k){const l=L[id];if(!l)return;const o=getSteps(l);
  if(o[k])delete o[k];else o[k]=new Date().toISOString();
  const p={sp:putSteps(o)};if(o[k]&&l.st===ST[0])p.st=ST[1];
  save(id,p)}
document.addEventListener("click",e=>{const t=e.target.closest('[data-a="stp"]');if(t){togStep(t.dataset.id,t.dataset.k);if(P)drawPanel()}});
function markSent(id,pre){
  const l=L[id];if(!l)return;
  const ix=CARD_TPL[id]!==undefined?CARD_TPL[id]:pi,tid=tpl(ix).id,now=new Date().toISOString(),o=getSteps(l);
  const k={izin:"izin",izin2:"izin",pic:"pic",pitch:"pitch",pitch2:"pitch",harga:"pitch"}[tid];
  if(k)o[k]=now;
  if(["fu1","fu2","feedback"].includes(tid)){const pend=o.sampel_kirim&&!o.feedback?"sampel_kirim":o.pitch?"pitch":o.pitch_loc?"pitch_loc":null;if(pend)o[pend]=now}
  if(IGNORE_REMIND.includes(l.st)&&l.st!==ST[0]){if(pre)toast(pre.trim());return}
  const old={st:l.st,sp:l.sp||"",lc:l.lc||""},p={lc:now,sp:putSteps(o)};
  if(l.st===ST[0])p.st=ST[1];
  save(id,p);toast((pre||"")+"Langkah tercatat",()=>save(id,old));return true}
function markSentOLD(id,pre){
  const l=L[id];
  if(l && !IGNORE_REMIND.includes(l.st)){
    save(id,{st:"Contacted", lc:new Date().toISOString()});
    toast((pre||"")+"Waktu kontak diperbarui",()=>save(id,{st:l.st, lc:l.lc||""}));
    return true;
  }
  if(pre)toast(pre.trim());
}
function copy(t){try{return navigator.clipboard.writeText(t).then(()=>true,()=>false)}catch(e){return Promise.resolve(false)}}
function vis(noStatus){const t=F.q.trim().toLowerCase();
const a=Object.keys(L).map(id=>Object.assign({id},L[id])).filter(l=>(noStatus||!F.fs||l.st===F.fs)&&(!F.fr||l.r===F.fr)&&(!F.pr||prio(l.s)[1]===F.pr)&&(!t||(l.n+" "+l.t+" "+l.l+" "+(l.g||"")+" "+(l.nt||"")).toLowerCase().includes(t))&&(!F.gp||(F.gp==="has"?!!l.g:kin(l).some(x=>x.st==="Menolak")))&&(!F.ct||(F.ct==="wa"?!!(waNum(l.wc)||waNum(l.wp)):F.ct==="np"?!(l.p||l.wc||l.wp):l.m==="Big management")));
const so={s:(a,b)=>b.s-a.s||a.n.localeCompare(b.n),n:(a,b)=>a.n.localeCompare(b.n),r:(a,b)=>a.r.localeCompare(b.r)||b.s-a.s,t:(a,b)=>ST.indexOf(a.st)-ST.indexOf(b.st)||b.s-a.s}[F.so];return a.sort(so)}
const gk=x=>String(x||"").toLowerCase().replace(/[^a-z0-9]/g,"");
function kin(l){const k=gk(l.g);return k?Object.keys(L).filter(i=>i!==l.id&&gk(L[i].g)===k).map(i=>Object.assign({id:i},L[i])):[]}
function card(l){
  const bad=kin(l).filter(x=>x.st==="Menolak");
  const si=Math.max(0,ST.indexOf(l.st)),pr=prio(l.s),w=waNum(l.wc),w2=waNum(l.wp),id=esc(l.id);
  
  const tplIdx = CARD_TPL[l.id] !== undefined ? CARD_TPL[l.id] : pi;
  const tx = body(l, tplIdx);
  
  const a=(c,h,t,x)=>h?'<a class="b '+(x||"")+'" href="'+esc(h)+'" target="_blank" rel="noopener" data-a="sent" data-ch="'+c+'" data-id="'+id+'">'+t+'</a>':'<span class="b dis" title="Belum diisi, buka ✎ untuk melengkapi">'+t+'</span>';
  
  const tplSelect = '<select class="tpl-btn" data-a="ctpl" data-id="'+id+'" title="Ganti template pesan">'
    + TPL().map((t,i)=>'<option value="'+i+'"'+(i===tplIdx?" selected":"")+'>📝 ' + esc(t.label) + '</option>').join("")
    + '</select>';

  // PENGINGAT FOLLOW UP
  let remTag = "";
  if (l.lc && !IGNORE_REMIND.includes(l.st)) {
      const diffDays = Math.floor((new Date() - new Date(l.lc)) / (1000 * 60 * 60 * 24));
      if (diffDays >= REMINDER_DAYS) {
          remTag = `<span class="tg r" style="background:var(--ac); color:#fff; font-weight:700">⏰ Follow-up! (${diffDays} hari)</span>`;
      }
  }

  return'<article class="card s'+si+'"><div class="top"><button class="nm" data-a="open" data-id="'+id+'">'+esc(l.n)+'</button><span class="pr '+pr[1]+'">'+pr[0]+' · '+esc(l.s)+'</span></div>'
  +'<div class="mut">'+esc(l.t)+' · '+esc(l.l)+', '+esc(l.r)+(l.g?' · 🏢 '+esc(l.g):"")+'</div>'
  +'<div class="tags">'+(bad.length?'<span class="tg r">⚠ Grup menolak: '+esc(bad[0].n)+'</span>':"")+(l.m==="Big management"?'<span class="tg r">Manajemen besar</span>':"")+(!(l.p||l.wc||l.wp)?'<span class="tg">Tanpa telepon</span>':!(w||w2)?'<span class="tg">Belum ada WhatsApp</span>':"")+(l.nt?'<span class="tg">'+esc(l.nt)+'</span>':"")+remind(l).map(x=>'<span class="tg rm">⏰ Follow-up '+x+'</span>').join("")+'</div>'
  +'<select class="st" data-a="st" data-id="'+id+'" aria-label="Status">'+ST.map(s=>'<option'+(s===l.st?" selected":"")+'>'+s+'</option>').join("")+'</select>'
  
  +stepsHtml(l)+'<div class="acts"><a class="b" href="'+esc(mapUrl(l))+'" target="_blank" rel="noopener">📍 Maps</a>'
  + tplSelect
  + a("wc",link(l,"wc",tx),"WA CS",w?"p":"")+a("wp",link(l,"wp",tx),"WA PIC",w2?"p":"")+(l.p?'<a class="b" href="tel:'+esc(String(l.p).replace(/[^\d+]/g,""))+'">📞 Telepon</a>':'<span class="b dis">📞 Telepon</span>')
  + a("ig",link(l,"ig"),"Instagram")+a("fb",link(l,"fb"),"Facebook")+a("em",link(l,"em",mail(l,tplIdx)),"Email")
  +'<button class="b" data-a="open" data-id="'+id+'" title="Edit detail & kontak">✎</button></div></article>'
}
function render(){const all=Object.values(L),n=all.length,done=all.filter(l=>l.st!=="Belum Dihubungi").length,pt=all.filter(l=>l.st==="Partner").length;
$("#prog").innerHTML=n?'<div class="prog" title="Sudah dihubungi"><i style="width:'+Math.round(done/n*100)+'%"></i></div><div class="mut">'+done+' dari '+n+' lead sudah dihubungi · '+pt+' mitra</div>':"";
$("#chips").innerHTML=n?'<button class="chip'+(F.fs?"":" on")+'" data-a="fs" data-s="">Semua ('+n+')</button>'+ST.map((s,i)=>'<button class="chip s'+i+(F.fs===s?" on":"")+'" data-a="fs" data-s="'+s+'">'+s+' ('+all.filter(l=>l.st===s).length+')</button>').join(""):"";
const v=vis(view==="board"),o=$("#out"),fil=F.q||F.fs||F.fr||F.pr||F.ct||F.gp;$("#clr").hidden=!fil;const na=[F.q,F.fs,F.fr,F.pr,F.ct,F.gp].filter(Boolean).length;$("#fbn").hidden=!na;$("#fbn").textContent=na;$("#fbc").textContent=loaded?v.length+" lead":"";
$("#cnt").textContent=loaded?(n?v.length+" dari "+n+" lead":"0 lead"):"Memuat…";
if(!loaded){o.innerHTML=err?'<div class="empty">'+esc(err)+'</div>':'<div class="grid">'+'<div class="sk"></div>'.repeat(6)+'</div>';return}
if(!n){o.innerHTML='<div class="empty">Belum ada data lead.<br><span class="mut">Klik ＋ Lead untuk mulai menambah.</span></div>';return}
if(!v.length){o.innerHTML='<div class="empty">Tidak ada lead yang cocok.<br><button class="b" data-a="clr" style="margin-top:14px">Hapus filter</button></div>';return}
if(view==="cards"){o.innerHTML='<div class="grid">'+v.slice(0,LIMIT).map(card).join("")+'</div>'+(v.length>LIMIT?'<button class="b" id="more" style="margin:16px auto;display:flex">Tampilkan lagi ('+(v.length-LIMIT)+')</button>':"");return}
o.innerHTML='<div class="mut" style="margin-bottom:8px">Seret kartu ke kolom status untuk mengubahnya.</div><div class="board">'+ST.map((s,i)=>{const c=v.filter(l=>l.st===s);return'<div class="col s'+i+'" data-s="'+s+'"><h3><span>'+s+'</span><span class="mut">'+c.length+'</span></h3>'+c.map(l=>'<div class="mini" draggable="true" data-id="'+esc(l.id)+'" data-a="open"><b>'+esc(l.n)+'</b><span class="mut">'+esc(l.l)+' · '+esc(l.s)+'</span></div>').join("")+'</div>'}).join("")+'</div>'}

function drawPanel(){
  const l=L[P]; if(!l) return closePanel();
  const ids=vis().map(x=>x.id),ix=ids.indexOf(P),si=Math.max(0,ST.indexOf(l.st));
  const tplIdx = CARD_TPL[l.id] !== undefined ? CARD_TPL[l.id] : pi;
  
  const fld=(k,t,ph)=>'<label>'+t+'<input data-k="'+k+'" value="'+esc(l[k]||"")+'" placeholder="'+ph+'"></label>';
  const lab={wc:"WA CS",wp:"WA PIC",ig:"Instagram",fb:"Facebook",em:"Email"};
  
  $("#pn").innerHTML='<div class="ph"><button class="ib" data-a="prev"'+(ix<1?" disabled":"")+' aria-label="Sebelumnya">←</button><div class="grow"><b>'+esc(l.n)+'</b><div class="mut">'+esc(l.t)+' · '+esc(l.l)+', '+esc(l.r)+' · skor '+esc(l.s)+'</div></div><button class="ib" data-a="next"'+(ix<0||ix>=ids.length-1?" disabled":"")+' aria-label="Berikutnya">→</button><button class="ib" data-a="x" aria-label="Tutup">✕</button></div>'
  +'<div class="row s'+si+'"><select class="st" data-a="pst" aria-label="Status" style="flex:1">'+ST.map(s=>'<option'+(s===l.st?" selected":"")+'>'+s+'</option>').join("")+'</select><a class="b" href="'+esc(mapUrl(l))+'" target="_blank" rel="noopener">📍 Maps</a></div>'+(l.g?kinHtml(l):"")+'<div class="lb s'+si+'">Checklist progres (tanggal = kapan dicentang)'+stepsHtml(Object.assign({id:P},l),1)+(remind(l).length?'<div class="mut">⏰ Perlu follow-up: '+remind(l).join(", ")+'</div>':"")+'</div>'
  +'<div class="f2">'+fld("g","Grup / manajemen","mis. nama grup atau pemilik")+fld("p","Telepon (panggilan)","+62 274 …")+fld("wc","WhatsApp CS","+62 8xx…")+fld("wp","WhatsApp PIC Penawaran","+62 8xx…")+fld("em","Email","nama@bisnis.com")+fld("ig","Instagram","@akun atau link")+fld("fb","Facebook","nama halaman atau link")+'</div>'
  +'<label class="lb">Catatan<textarea data-k="nt" rows="2">'+esc(l.nt||"")+'</textarea></label>'
  
  +'<div class="lb">Pilih template untuk dikirim<div class="tpl-chips">'+TPL().map((t,i)=>'<button class="tpl-chip'+(i===tplIdx?' on':'')+'" data-a="setpi" data-i="'+i+'">'+esc(t.label)+'</button>').join("")+'</div></div>'
  
  +'<div class="row"><div class="seg">'+Object.keys(lab).map(c=>'<button data-a="tab" data-c="'+c+'"'+(c===ch?' class="on"':"")+'>'+lab[c]+'</button>').join("")+'</div></div>'
  +(ch==="em"?'<input id="sj" value="'+esc(subj(l,tplIdx))+'" aria-label="Subjek">':"")+'<textarea id="mt" aria-label="Pesan">'+esc(ch==="em"?mail(l,tplIdx):body(l,tplIdx))+'</textarea><div class="mut" id="cc"></div>'
  +'<div class="row"><button class="b" data-a="cp">Salin</button><button class="b" data-a="etpl">✎ Edit template</button><button class="b p" data-a="go">Buka & kirim '+lab[ch]+' →</button></div>'+((ch==="ig"||ch==="fb")?'<div class="mut">Instagram dan Facebook tidak bisa diisi otomatis: pesan disalin, lalu tempel di DM.</div>':"");
  const m=$("#mt"),u=()=>$("#cc").textContent=m.value.length+" karakter";m.oninput=u;u()
}
function kinHtml(l){const k=kin(Object.assign({id:P},l));return'<div class="mut">🏢 Satu grup ('+(k.length+1)+' usaha)'+(k.length?":":"")+'</div>'+(k.length?'<div class="chips" style="flex-wrap:wrap">'+k.map(x=>'<button class="chip s'+Math.max(0,ST.indexOf(x.st))+'" data-a="open" data-id="'+esc(x.id)+'">'+esc(x.n)+" · "+esc(x.st)+"</button>").join("")+"</div>":"")}
function openPanel(id){tp(false);A=false;TE=false;P=id;$("#ov").hidden=false;drawPanel()}
function closePanel(){P=null;A=false;TE=false;$("#ov").hidden=true}
function step(d){const ids=vis().map(x=>x.id),i=ids.indexOf(P)+d;if(ids[i])openPanel(ids[i])}

document.addEventListener("click",e=>{const t=e.target.closest("[data-a]");if(e.target.id==="ov")return closePanel();if(!t)return;const a=t.dataset.a,id=t.dataset.id;
if(a==="open")openPanel(id);else if(a==="x")closePanel();else if(a==="prev")step(-1);else if(a==="next")step(1);
else if(a==="fs"){F.fs=t.dataset.s;render()}else if(a==="clr"){Object.assign(F,{q:"",fs:"",fr:"",pr:"",ct:"",gp:""});["q","fr","pr","ct","gp"].forEach(k=>$("#"+k).value="");render()}
else if(a==="tab"){ch=t.dataset.c;drawPanel()}
else if(a==="sent"){const l=L[id],c=t.dataset.ch;if(c==="ig"||c==="fb"){copy(body(l,CARD_TPL[id]!==undefined?CARD_TPL[id]:pi));markSent(id,"Pesan disalin, tempel di DM. ")||toast("Pesan disalin, tempel di DM")}else markSent(id)}
else if(a==="cp"){const m=$("#mt").value;copy(ch==="em"?$("#sj").value+"\n\n"+m:m).then(k=>{if(k)toast("Disalin");else{$("#mt").select();toast("Tekan Ctrl+C untuk menyalin")}})}
else if(a==="go"){const l=L[P],txt=$("#mt").value,h=link(l,ch,txt);if(!h){toast("Isi kontak "+({wc:"WhatsApp CS",wp:"WhatsApp PIC",ig:"Instagram",fb:"Facebook",em:"email"})[ch]+" dulu");const k=({wc:"wc",wp:"wp",ig:"ig",fb:"fb",em:"em"})[ch],i=$('[data-k="'+k+'"]');if(i)i.focus();return}
const go=ch==="em"?"mailto:"+l.em.trim()+"?subject="+encodeURIComponent($("#sj").value)+"&body="+encodeURIComponent(txt):h;if(ch==="ig"||ch==="fb")copy(txt);window.open(go,"_blank","noopener");markSent(P,(ch==="ig"||ch==="fb")?"Pesan disalin. ":"")}
else if(a==="setpi"){CARD_TPL[P]=+t.dataset.i;drawPanel();toast("Template terpilih")}
});

document.addEventListener("change",e=>{const t=e.target,a=t.dataset.a;
if(a==="st"){
  const newSt = t.value;
  const updates = {st:newSt};
  if(!IGNORE_REMIND.includes(newSt)){
    updates.lc = new Date().toISOString();
  }
  save(t.dataset.id, updates);
}
else if(a==="ctpl"){CARD_TPL[t.dataset.id]=+t.value;render()}
else if(a==="pst"){
  const newSt = t.value;
  const updates = {st:newSt};
  if(!IGNORE_REMIND.includes(newSt)){
    updates.lc = new Date().toISOString();
  }
  save(P, updates);
}
else if(t.dataset.k&&P){const v=t.value.trim();if(v!==(L[P][t.dataset.k]||"")){save(P,{[t.dataset.k]:v});if(t.dataset.k==="g")drawPanel()}}
});
document.addEventListener("dragstart",e=>{const m=e.target.closest(".mini");if(m)e.dataTransfer.setData("text/plain",m.dataset.id)});
document.addEventListener("dragover",e=>{const c=e.target.closest(".col");if(c){e.preventDefault();c.classList.add("over")}});
document.addEventListener("dragleave",e=>{const c=e.target.closest(".col");if(c)c.classList.remove("over")});
document.addEventListener("drop",e=>{const c=e.target.closest(".col");if(!c)return;e.preventDefault();c.classList.remove("over");const id=e.dataTransfer.getData("text/plain");if(L[id]&&L[id].st!==c.dataset.s){
  const newSt = c.dataset.s;
  const updates = {st:newSt};
  if(!IGNORE_REMIND.includes(newSt)){
    updates.lc = new Date().toISOString();
  }
  save(id, updates);
}});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(!$("#ov").hidden)closePanel();else tp(false)}else if(e.key==="/"&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault();tp(true);$("#q").focus()}});
$("#q").oninput=e=>{F.q=e.target.value;render()};
[["fr","fr"],["pr","pr"],["ct","ct"],["gp","gp"],["so","so"]].forEach(([i,k])=>$("#"+i).onchange=e=>{F[k]=e.target.value;render()});
$("#vw").onclick=e=>{const b=e.target.closest("button");if(b){view=b.dataset.v;[...$("#vw").children].forEach(x=>x.classList.toggle("on",x===b));render()}};
function pitUI(){const p2=$("#pit2");if(p2)p2.innerHTML=selHtml();render()}

$("#fr").insertAdjacentHTML("beforeend",Object.keys(RD).map(r=>"<option>"+r+"</option>").join(""));
$("#clr").dataset.a="clr";

function tp(o){$("#pnl").hidden=!o;$("#bk").hidden=!o;$("#fb").setAttribute("aria-expanded",String(!!o));if(o)$("#bar").classList.remove("hide")}
$("#fb").onclick=()=>tp($("#pnl").hidden);$("#bk").onclick=()=>tp(false);$("#done").onclick=()=>tp(false);

$("#ad").onclick=()=>{tp(false);P=null;TE=false;A=true;at="m";$("#ov").hidden=false;drawAdd()};
$("#auto").onclick=()=>{tp(false);P=null;TE=false;A=true;at="s";$("#ov").hidden=false;drawAdd()};
const fl=(k,t,ph,ty)=>'<label>'+t+'<input data-f="'+k+'" placeholder="'+ph+'"'+(ty?' type="'+ty+'"':"")+'></label>';
function drawAdd(){const tab=(t,l)=>'<button data-a="atab" data-t="'+t+'"'+(at===t?' class="on"':"")+'>'+l+'</button>';
$("#pn").innerHTML='<div class="ph"><div class="grow"><b>'+(at==="s"?"🤖 Cari Otomatis":at==="c"?"Minta ke Claude":"Tambah Lead")+'</b></div><button class="ib" data-a="x" aria-label="Tutup">✕</button></div><div class="seg">'+tab("m","Manual")+tab("s","🤖 Cari Otomatis")+tab("c","Minta Claude")+'</div>'+(at==="m"?
'<div class="mut" style="padding:10px;background:var(--bg);border:1px solid var(--bd);border-radius:10px;display:flex;flex-direction:column;gap:8px">'
+'<label>📍 Tempel Link / Teks Google Maps<input id="gm-url" placeholder="https://maps.app.goo.gl/... atau https://maps.google.com/..."></label>'
+'<button class="b" type="button" data-a="gmfill" style="align-self:flex-start">✨ Ambil Info dari Maps</button>'
+'<button class="b" type="button" data-a="cari" style="align-self:flex-start">🔎 Cari kontak</button>'
+'</div>'
+'<div class="f2">'+fl("n","Nama bisnis *","Nama usaha")+fl("t","Tipe","Café, resto, bakery…")+fl("l","Lokasi / kecamatan","Condongcatur")
+'<label>Wilayah *<select data-f="r"><option value="">Pilih…</option>'+REG.map(r=>"<option>"+r+"</option>").join("")+'</select></label>'
+fl("g","Grup / manajemen","mis. nama grup atau pemilik")+fl("p","Telepon (panggilan)","+62 274 …","tel")+fl("wc","WhatsApp CS","+62 8xx…","tel")+fl("wp","WhatsApp PIC Penawaran","+62 8xx…","tel")+fl("em","Email","nama@bisnis.com","email")+fl("ig","Instagram","@akun atau link")+fl("fb","Facebook","nama halaman atau link")
+'<label>Skor (1-10)<input data-f="s" type="number" min="1" max="10" value="6" inputmode="numeric"></label>'
+'<label>Manajemen<select data-f="m">'+["Unknown","Independent","Multi-branch (verify)","Big management","Chain (not café)","Hotel chain"].map(x=>"<option>"+x+"</option>").join("")+'</select></label></div>'
+'<label class="lb">Catatan<textarea data-f="nt" rows="2"></textarea></label><button class="b p" data-a="asave" style="align-self:flex-start">Simpan lead</button>'
:at==="c"?
'<div class="mut">Claude di chat bisa mencari lewat Google Maps lengkap dengan nomor telepon. Atur permintaannya, salin, lalu tempel di chat Project ini.</div><div class="f2"><label>Wilayah<select data-g="r"><option>Seluruh DIY</option>'+REG.map(r=>"<option>"+r+"</option>").join("")+'</select></label><label>Jumlah lead<select data-g="c"><option>10</option><option>20</option><option selected>30</option><option>50</option></select></label></div><label class="lb">Jenis usaha (opsional)<input data-g="j" placeholder="mis. kafe dekat kampus, katering, waterpark"></label><textarea id="pt" readonly rows="9"></textarea><button class="b p" data-a="cpp" style="align-self:flex-start">Salin prompt</button>'
:drawSearchUI());
if(at==="c")$("#pt").value=ptxt()}
function ptxt(){const g=k=>$('[data-g="'+k+'"]').value.trim(),j=g("j");
return"Tambahkan "+g("c")+" lead baru untuk Es Krim Mirota di "+g("r")+(j?", jenis usaha: "+j:"")+".\nCari lewat Google Maps lengkap dengan nomor telepon. Utamakan yang traffic tinggi, cocok dipasangkan dengan es krim, dan kecil kemungkinan membuat es krim sendiri. Jangan duplikat dengan "+Object.keys(L).length+" lead yang sudah ada. Beri skor 1-10 dan perkiraan manajemen (independen, multi-cabang, atau manajemen besar). Pisahkan nomor telepon, WhatsApp CS, dan WhatsApp PIC Penawaran bila ada. Sebutkan juga nama grup atau manajemen pemiliknya bila diketahui.\n"+DATA.target}
function addLead(){const g=k=>($('[data-f="'+k+'"]').value||"").trim(),n=g("n"),r=g("r");
if(!n)return toast("Isi nama bisnis dulu");if(!r)return toast("Pilih wilayah dulu");
const key=x=>x.toLowerCase().replace(/[^a-z0-9]/g,""),dup=Object.values(L).find(l=>key(l.n)===key(n));if(dup)return toast("Sudah ada: "+dup.n);
const l={n,t:g("t"),l:g("l"),r,g:g("g"),p:g("p"),wc:g("wc"),wp:g("wp"),m:g("m")||"Unknown",s:Math.min(10,Math.max(1,parseInt(g("s"))||6)),st:"Belum Dihubungi",nt:g("nt"),ig:g("ig"),fb:g("fb"),em:g("em"),lc:""};
sync("Menyimpan…");DATA.add(l).then(id=>{L[id]=l;sync("Tersambung ✓");render();toast("Lead ditambahkan");openPanel(id)},()=>{sync("Gagal menyimpan");toast("Gagal menambah lead")})}
function drawSearchUI(){return '<div class="mut" style="padding:8px 10px;background:color-mix(in srgb,var(--ac) 8%,var(--card));border-radius:10px;border:1px solid color-mix(in srgb,var(--ac) 20%,var(--bd))">Cari bisnis otomatis lewat OpenStreetMap (gratis, tanpa API key).</div>'
+'<div class="mut" style="margin-bottom:6px">Sisa kuota impor otomatis hari ini: <b>'+(DAILY_LIMIT-dailyGet().count)+' / '+DAILY_LIMIT+'</b></div>'
+'<div class="f2"><label>Wilayah<select data-s="r"><option value="">Pilih wilayah…</option>'+REG.map(r=>"<option"+(SF.r===r?" selected":"")+">"+r+"</option>").join("")+'</select></label>'
+'<label>Radius<select data-s="rad">'+[["2000","2 km"],["5000","5 km"],["10000","10 km"],["15000","15 km"],["20000","20 km"],["30000","30 km"]].map(([v,l])=>'<option value="'+v+'"'+(SF.rad===v?" selected":"")+'>'+l+'</option>').join("")+'</select></label></div>'
+'<label class="lb">📍 Titik pusat (opsional)<input data-s="ctr" value="'+esc(SF.ctr)+'" placeholder="Tempel link Google Maps atau ketik lat,lon (mis. -7.7828,110.3671)"></label>'
+'<label class="row" style="gap:8px;align-items:center;font-size:12.5px;color:var(--mut)"><input type="checkbox" data-s="bnd" style="width:auto"'+(SF.bnd?" checked":"")+'> Batasi hanya di dalam batas wilayah (akurat, mengikuti batas kabupaten/kota asli di OSM)</label>'
+'<div class="lb">Jenis usaha (klik untuk pilih/hapus)<div class="chips" id="osmt" style="flex-wrap:wrap">'+OSM_TYPES.map(([k,l])=>'<button class="chip'+(OSMSEL.has(k)?" on":"")+'" data-a="ost" data-v="'+k+'">'+l+'</button>').join("")+'</div></div>'
+'<button class="b p" data-a="osearch" style="align-self:flex-start">🔍 Scan</button>'
+'<div id="osres">'+OSMRESUI()+'</div>'}
function OSMRESUI(){
  if(!OSMRES.length)return "";
  const known=new Set(Object.values(L).map(x=>x.n.toLowerCase().replace(/[^a-z0-9]/g,"")));
  let newc=0;
  const rows=OSMRES.map((x,i)=>{
    const key=x.n.toLowerCase().replace(/[^a-z0-9]/g,""),dup=known.has(key);
    if(!dup)newc++;
    return '<label class="row" style="padding:8px 0;border-bottom:1px solid var(--bd);gap:10px;align-items:flex-start"><input type="checkbox" data-osm-i="'+i+'"'+(dup?" disabled":"")+' style="width:auto;flex:0 0 auto;margin:3px 0 0"><div class="grow" style="font-size:13px"><b>'+esc(x.n)+'</b><div class="mut" style="margin-top:2px">'+esc(x.t)+(x.l?" · "+esc(x.l):"")+(x.dist!=null?" · 📍 "+x.dist.toFixed(1)+" km":"")+(x.p?" · 📞 "+esc(x.p):"")+(x.wc?" · 💬 WA "+esc(x.wc):"")+(x.ig?" · 📷 @"+esc(x.ig):"")+'</div></div>'+(dup?'<span class="tg">Sudah ada</span>':"")+'</label>';
  }).join("");
  return '<div class="lb">Hasil ('+OSMRES.length+' bisnis, '+newc+' baru)<div style="max-height:340px;overflow:auto;border:1px solid var(--bd);border-radius:12px;padding:8px 12px;background:var(--bg);margin-top:6px">'+rows+'</div></div>'
  +'<div class="row" style="margin-top:10px"><button class="b" data-a="oall">Pilih semua baru</button><button class="b p grow" data-a="oimport">Impor terpilih</button></div>';
}
async function runOSMSearch(){
  const selR=document.querySelector('[data-s="r"]').value;
  const radM=+document.querySelector('[data-s="rad"]').value||10000;
  const ctrTxt=(document.querySelector('[data-s="ctr"]')?.value||"").trim();
  const useBnd=document.querySelector('[data-s="bnd"]')?.checked;
  SF.r=selR;SF.rad=String(radM);SF.ctr=ctrTxt;SF.bnd=!!useBnd;

  if(!OSMSEL.size)return toast("Pilih minimal satu jenis usaha");
  if(useBnd && !selR)return toast("Pilih wilayah dulu (atau matikan centang batas wilayah)");
  if(!useBnd && !ctrTxt && !selR)return toast("Pilih wilayah atau isi titik pusat");

  let ctr=parseLatLon(ctrTxt);
  if(!ctr && ctrTxt){
    try{
      const rr=await fetch(API+"?resolve_coords="+encodeURIComponent(ctrTxt));
      const j=await rr.json();
      if(j&&j.lat)ctr={lat:j.lat,lon:j.lon};
      else return toast("Tidak bisa membaca koordinat dari link itu");
    }catch(e){return toast("Gagal membaca link koordinat")}
  }
  if(!ctr && !useBnd && selR)ctr=REG_COORD[selR];

  const loader=document.getElementById("loader");
  if(loader)loader.hidden=false;
  const btn=document.querySelector('[data-a="osearch"]');
  if(btn){btn.disabled=true;btn.textContent="Scanning..."}
  await new Promise(r=>setTimeout(r,400));

  try{
    const build=(suffix)=>{
      const parts=[];
      OSMSEL.forEach(t=>{const kv=t.split("=");parts.push('  node["'+kv[0]+'"="'+kv[1]+'"]'+suffix+';');parts.push('  way["'+kv[0]+'"="'+kv[1]+'"]'+suffix+';');});
      return parts.join("\n");
    };
    let q;
    if(useBnd && selR){
      const areaName=REG_OSM[selR]||selR;
      q='[out:json][timeout:30];\narea["name"="'+areaName+'"]["boundary"="administrative"]->.a;\n(\n'+build("(area.a)")+'\n);\nout tags center;';
    }else{
      q='[out:json][timeout:30];\n(\n'+build('(around:'+radM+','+ctr.lat+','+ctr.lon+')')+'\n);\nout tags center;';
    }

    let data=null,lastErr="";
    try{
      const rr=await fetch(API+"?osm=1",{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:q});
      if(!rr.ok)throw new Error("HTTP "+rr.status);
      data=await rr.json();
      if(data.error)throw new Error(data.error);
    }catch(e){lastErr=e.message||"gagal"}

    // Fallback: batas wilayah tidak ditemukan di OSM -> radius dari pusat wilayah
    if(useBnd && selR && data && data.elements && !data.elements.length){
      const cc=ctr||REG_COORD[selR];
      const q2='[out:json][timeout:30];\n(\n'+build('(around:'+Math.max(radM,15000)+','+cc.lat+','+cc.lon+')')+'\n);\nout tags center;';
      try{
        const rr2=await fetch(API+"?osm=1",{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:q2});
        if(rr2.ok){const d2=await rr2.json();if(d2&&d2.elements&&d2.elements.length){data=d2;toast("Batas wilayah tidak terbaca di OSM — memakai radius dari pusat wilayah")}}
      }catch(e){}
    }

    if(!data||!data.elements){OSMRES=[];toast("Gagal mencari: "+lastErr);drawAdd();return}

    const seen=new Set();
    let arr=data.elements.map(e=>{
      const t=e.tags||{};const n=(t.name||"").trim();if(!n)return null;
      const key=n.toLowerCase().replace(/[^a-z0-9]/g,"");if(seen.has(key))return null;seen.add(key);
      const lat=e.lat??e.center?.lat, lon=e.lon??e.center?.lon;
      const ty=t.amenity||t.shop||t.tourism||"";
      const ph=t.phone||t["contact:phone"]||"";
      const mob=t.mobile||t["contact:mobile"]||"";
      const wa=t["contact:whatsapp"]||t.whatsapp||"";
      let r=selR||"";
      if(!r && lat!=null){let best="",min=Infinity;for(const [rn,rc] of Object.entries(REG_COORD)){const d=(lat-rc.lat)**2+(lon-rc.lon)**2;if(d<min){min=d;best=rn}}r=best}
      const dist=(ctr&&lat!=null)?hav(ctr.lat,ctr.lon,lat,lon):null;
      return {n,t:ty.replace(/_/g," "),l:t["addr:street"]||t["addr:suburb"]||"",p:ph||mob||"",wc:wa||(waNum(mob)?mob:""),wp:"",em:t.email||t["contact:email"]||"",ig:String(t.instagram||t["contact:instagram"]||"").replace(/^@/,""),fb:t.facebook||t["contact:facebook"]||"",web:t.website||t["contact:website"]||"",lat,lon,r,dist};
    }).filter(Boolean);

    if(useBnd && ctr){
      arr=arr.filter(x=>x.dist!=null && x.dist<=radM/1000);
      arr.sort((a,b)=>a.dist-b.dist);
    }else if(useBnd){
      arr.sort((a,b)=>(b.p?1:0)-(a.p?1:0)||a.n.localeCompare(b.n));
    }else{
      arr.sort((a,b)=>(a.dist??9e9)-(b.dist??9e9)||a.n.localeCompare(b.n));
    }
    OSMRES=arr.slice(0,300);
    toast(OSMRES.length?OSMRES.length+" bisnis ditemukan":"Tidak ada hasil");
    drawAdd();
  }finally{
    if(loader)loader.hidden=true;
    if(btn){btn.disabled=false;btn.textContent="🔍 Scan"}
  }
}
async function importOSM(){const dq=dailyGet();const remaining=DAILY_LIMIT-dq.count;
if(remaining<=0)return toast("Kuota impor otomatis hari ini ("+DAILY_LIMIT+") sudah tercapai. Coba lagi besok.");
const boxes=[...document.querySelectorAll('[data-osm-i]:checked')].slice(0,remaining);if(!boxes.length)return toast("Pilih dulu minimal satu");
const r=document.querySelector('[data-s="r"]');const reg=r?r.value:"";
let ok=0,fail=0;const btn=document.querySelector('[data-a="oimport"]');if(btn){btn.disabled=true;btn.textContent="Mengimpor…"}
toast("Memulai impor "+boxes.length+" lead...");
for(let i=0; i<boxes.length; i++){
    const x=OSMRES[+boxes[i].dataset.osmI];if(!x)continue;
    const l={n:x.n,t:x.t,l:x.l||"",r:x.r||reg||"Kota Yogyakarta",g:"",p:x.p||"",wc:x.wc||"",wp:x.wp||"",m:"Unknown",s:(x.wc||waNum(x.p))?7:6,st:"Belum Dihubungi",nt:[x.web?"Website: "+x.web:"",(x.lat!=null?"Koordinat: "+x.lat.toFixed(5)+", "+x.lon.toFixed(5):"")].filter(Boolean).join(" · "),ig:x.ig||"",fb:x.fb||"",em:x.em||"",lc:""};
    try{const id=await DATA.add(l);L[id]=l;ok++}catch(e){fail++}
    if(i < boxes.length - 1) toast(`Mengimpor ${i+1}/${boxes.length}...`);
}
dailyInc(ok);render();OSMRES=[];
if(btn){btn.disabled=false;btn.textContent="Impor terpilih"}
if(ok>0){toast("Impor berhasil: "+ok+" lead"+(fail?", "+fail+" gagal":""));closePanel()}
else toast("Gagal impor: "+fail+" lead")}
function openSettings(){P=null;A=false;TE=false;$("#ov").hidden=false;drawSettings()}
function drawSettings(){
  const d=dailyGet();
  const themeOpts=[["auto","Otomatis"],["light","Terang"],["dark","Gelap"]];
  const pct=Math.min(100,Math.round(d.count/DAILY_LIMIT*100));
  $("#pn").innerHTML='<div class="ph"><div class="grow"><b>⚙ Pengaturan</b><div class="mut">Konfigurasi aplikasi & balasan otomatis</div></div><button class="ib" data-a="x" aria-label="Tutup">✕</button></div>'
  +'<div class="lb">Tema<div class="seg" id="thm2">'+themeOpts.map(([v,l])=>'<button data-t2="'+v+'"'+(tm===v?' class="on"':"")+'>'+l+'</button>').join("")+'</div></div>'
  +'<label class="lb">Nama pengirim (dipakai di template)<input id="snd2" value="'+esc(senderName)+'"></label>'
  +'<div class="f2"><label class="lb">Follow-up pitch (hari)<input id="rem-p" type="number" min="1" max="90" value="'+REM_P+'"></label><label class="lb">Follow-up sampel (hari)<input id="rem-s" type="number" min="1" max="90" value="'+REM_S+'"></label></div>'
  +'<div class="lb">Template default untuk tombol WA<select id="pit2">'+selHtml()+'</select><button class="b" data-a="etpl" type="button" style="margin-top:8px;align-self:flex-start">✎ Edit template pesan</button></div>'
  +'<div class="lb">Kuota impor otomatis hari ini<div class="mut" style="margin-top:2px">'+d.count+' / '+DAILY_LIMIT+' lead ('+d.date+')</div><div class="prog" style="margin-top:8px"><i style="width:'+pct+'%"></i></div><div class="mut" style="font-size:11.5px;margin-top:4px">Reset otomatis tiap 00:00 · hanya berlaku untuk impor dari 🤖 Auto · tambah manual tidak dibatasi</div></div>'
  +'<button class="b" data-a="reload2" style="margin-top:8px;align-self:flex-start">↻ Muat ulang data dari server</button>'
  +'<div class="mut" style="text-align:center;margin-top:24px;font-size:11.5px">Lead di Jogja · by Panji</div>';
  $("#snd2").onchange=()=>{senderName=($("#snd2").value||"").trim()||"Panji";try{localStorage.setItem("snd",senderName)}catch(e){}render();toast("Nama pengirim disimpan")};
  $("#rem-p").onchange=e=>{REM_P=Math.max(1,parseInt(e.target.value)||7);try{localStorage.setItem("remP",REM_P)}catch(x){}render()};
  $("#rem-s").onchange=e=>{REM_S=Math.max(1,parseInt(e.target.value)||3);try{localStorage.setItem("remS",REM_S)}catch(x){}render()};
  $("#pit2").onchange=()=>{pi=+$("#pit2").value;toast("Template default: "+tpl(pi).label)};
  const t2=$("#thm2");if(t2)t2.onclick=e=>{const b=e.target.closest("button");if(b){setTheme(b.dataset.t2);t2.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));toast("Tema: "+TN[tm])}};
}
document.addEventListener("click",e=>{const t=e.target.closest("[data-a]");if(!t)return;const a=t.dataset.a;
if(a==="atab"){at=t.dataset.t;drawAdd()}else if(a==="asave")addLead();
else if(a==="cpp")copy($("#pt").value).then(k=>{if(k)toast("Prompt disalin. Tempel di chat Claude.");else{$("#pt").select();toast("Tekan Ctrl+C untuk menyalin")}})
else if(a==="ost"){const v=t.dataset.v;if(OSMSEL.has(v))OSMSEL.delete(v);else OSMSEL.add(v);t.classList.toggle("on")}
else if(a==="osearch")runOSMSearch();
else if(a==="oall"){document.querySelectorAll('[data-osm-i]:not(:disabled)').forEach(c=>c.checked=true)}
else if(a==="oimport")importOSM();
else if(a==="reload2"){closePanel();sync("Memuat…");DATA.reload()}
else if(a==="cari"){
  const n=($('[data-f="n"]')?.value||"").trim();
  if(!n)return toast("Isi nama bisnis dulu");
  window.open("https://www.google.com/search?q="+encodeURIComponent(n+" Yogyakarta Instagram WhatsApp"),"_blank","noopener");
}
else if(a==="gmfill"){
  const val=($("#gm-url")?.value||"").trim();
  if(!val)return toast("Tempel link atau teks Google Maps dulu");
  toast("Mengambil info dari Google Maps…");
  fetch(API+"?resolve_maps="+encodeURIComponent(val))
    .then(r=>r.json())
    .then(j=>{
      if(!j.ok)return toast(j.error||"Gagal membaca link");
      ["n","t","l","r","p","wc","wp","ig","fb","em"].forEach(k=>{
        if(!j[k])return;
        const el=document.querySelector('[data-f="'+k+'"]');
        if(el)el.value=j[k];
      });
      const nt=document.querySelector('[data-f="nt"]');
      if(nt){
        const extra=[];
        if(j.url)extra.push("Maps: "+j.url);
        if(j.web)extra.push("Web: "+j.web);
        if(extra.length && !nt.value.includes(extra[0])) nt.value=(nt.value?nt.value+" | ":"")+extra.join(" | ");
      }
      const found=[];
      if(j.p)found.push("Telepon");
      if(j.wc)found.push("WA");
      if(j.web)found.push("Website");
      if(j.ig)found.push("IG");
      if(j.fb)found.push("FB");
      if(j.em)found.push("Email");
      toast("Terisi: Nama"+(found.length?", "+found.join(", "):" (nomor/WA tidak tampil di Maps)"));
    })
    .catch(()=>toast("Gagal menghubungi server"));
}
});
document.addEventListener("input",e=>{if(e.target.dataset.g&&$("#pt"))$("#pt").value=ptxt()});
const TM=["auto","light","dark"],TI={auto:"🌓",light:"☀️",dark:"🌙"},TN={auto:"otomatis",light:"terang",dark:"gelap"};
let tm="auto";try{tm=localStorage.getItem("theme")||"auto"}catch(e){}
function setTheme(m){tm=TM.indexOf(m)>=0?m:"auto";const r=document.documentElement;if(tm==="auto")r.removeAttribute("data-theme");else r.setAttribute("data-theme",tm);document.querySelectorAll('[data-t2]').forEach(b=>b.classList.toggle("on",b.dataset.t2===tm));try{localStorage.setItem("theme",tm)}catch(e){}}
setTheme(tm);
$("#st").onclick=()=>openSettings();

function openTpl(i){const pv=(P&&L[P])||Object.values(L)[0]||{n:"Nama Usaha"};tp(false);P=null;A=false;TE=true;tpv=pv;$("#ov").hidden=false;drawTpl(i==null?pi:i)}
function drawTpl(i){tei=i;const t=tpl(i);
$("#pn").innerHTML='<div class="ph"><div class="grow"><b>Edit template pesan</b><div class="mut">Tulis {nama} untuk nama usaha dan {pengirim} untuk nama Anda.</div></div><button class="ib" data-a="x" aria-label="Tutup">✕</button></div>'
+'<select id="tsel" aria-label="Pilih template">'+selHtml(i)+'</select>'
+'<label class="lb">Subjek email<input id="tsj" value="'+esc(t.subj)+'"></label>'
+'<label class="lb">Isi pesan<textarea id="tmt" rows="12">'+esc(t.text)+'</textarea></label>'
+'<div class="row"><button class="b" data-a="tins" data-v="{nama}">+ {nama}</button><button class="b" data-a="tins" data-v="{pengirim}">+ {pengirim}</button></div>'
+'<div class="lb">Pratinjau (contoh: '+esc(tpv.n)+')<div class="msg" id="tpv" style="white-space:pre-wrap;padding:12px;background:var(--bg);border-radius:10px;border:1px solid var(--bd);font-size:13px;line-height:1.55"></div></div>'
+'<div class="row"><button class="b p grow" data-a="tsave">Simpan</button><button class="b" data-a="treset"'+(t.edited?"":" disabled")+'>Atur ulang ke bawaan</button></div>';
prev()}
function prev(){$("#tpv").textContent=fill($("#tmt").value,tpv)}
function saveTpl(reset){const d=TP0[tei],id=d[0];let o={subj:$("#tsj").value.trim(),text:$("#tmt").value};
if(reset||(o.text.trim()===d[4]&&o.subj===d[3]))o={subj:"",text:""};else if(!o.text.trim())return toast("Isi pesan tidak boleh kosong");
TO[id]=o;sync("Menyimpan…");DATA.saveTpl(id,o).then(()=>sync("Tersambung ✓"),()=>{sync("Gagal menyimpan");toast("Gagal menyimpan template")});
toast(reset?"Template dikembalikan ke bawaan":"Template disimpan");pitUI();drawTpl(tei)}
document.addEventListener("click",e=>{const t=e.target.closest("[data-a]");if(!t)return;const a=t.dataset.a;
if(a==="etpl")openTpl(pi);else if(a==="tsave")saveTpl(false);else if(a==="treset")saveTpl(true);
else if(a==="tins"){const m=$("#tmt"),s=m.selectionStart||0,v=m.value;m.value=v.slice(0,s)+t.dataset.v+v.slice(m.selectionEnd||s);m.focus();m.selectionStart=m.selectionEnd=s+t.dataset.v.length;prev()}});
document.addEventListener("input",e=>{if(e.target.id==="tmt")prev()});
document.addEventListener("change",e=>{const t=e.target;if(t.id==="tsel")drawTpl(+t.value);else if(t.dataset.a==="ps"){pi=+t.value;pitUI();drawPanel()}});

/* ===== SPLASH LOGIC ===== */
let splashExited=false, splashMinDone=false, splashDataLoaded=false;
function tryExitSplash(){
  if(splashExited||!splashMinDone||!splashDataLoaded)return;
  splashExited=true;
  exitSplash();
}
function exitSplash(){
  try {
    const splash=document.getElementById("splash");
    if(!splash)return;
    const splashLogo=splash.querySelector(".splash-logo");
    const splashTitle=splash.querySelector(".splash-title");
    const splashSub=splash.querySelector(".splash-sub");
    const heroLogo=document.querySelector(".brand-dot") || splashLogo;
    splashLogo.style.animation="none";
    void splashLogo.offsetWidth;
    const fromRect=splashLogo.getBoundingClientRect();
    const toRect=heroLogo.getBoundingClientRect();
    const wrap=document.createElement("div");
    wrap.style.cssText="width:"+fromRect.width+"px;height:"+fromRect.height+"px;flex-shrink:0";
    splashLogo.parentNode.insertBefore(wrap,splashLogo);
    document.body.appendChild(splashLogo);
    splashLogo.style.cssText="position:fixed;left:"+fromRect.left+"px;top:"+fromRect.top+"px;width:"+fromRect.width+"px;height:"+fromRect.height+"px;margin:0;z-index:150;animation:none;transition:none;border-radius:22px;background:var(--grad);display:flex;align-items:center;justify-content:center;color:#fff;font-family:'Fraunces',Georgia,serif;font-weight:700;font-size:44px;letter-spacing:-.02em;box-shadow:0 16px 40px -12px color-mix(in srgb,var(--ac) 70%,transparent)";
    void splashLogo.offsetWidth;
    splash.classList.add("exiting");
    splashTitle.style.opacity="0";
    splashSub.style.opacity="0";
    document.querySelector("main").classList.add("reveal");
    splashLogo.style.transition="all .7s cubic-bezier(.4,0,.2,1)";
    splashLogo.style.left=toRect.left+"px";
    splashLogo.style.top=toRect.top+"px";
    splashLogo.style.width=toRect.width+"px";
    splashLogo.style.height=toRect.height+"px";
    splashLogo.style.borderRadius="12px";
    splashLogo.style.fontSize="20px";
    splashLogo.style.boxShadow="0 6px 16px -4px color-mix(in srgb,var(--ac) 60%,transparent)";
    setTimeout(()=>{
      const s = document.getElementById("splash");
      if(s) s.remove();
      const l = document.querySelector(".splash-logo");
      if(l) l.remove();
    },800);
  } catch (err) {
    console.error("Splash animation failed", err);
    const splash=document.getElementById("splash");
    if(splash) splash.remove();
    const main=document.querySelector("main");
    if(main) main.classList.add("reveal");
  }
}
setTimeout(()=>{splashMinDone=true;tryExitSplash()},2000);
setTimeout(()=>{if(!splashExited){splashExited=true;exitSplash()}},5000);

render();
DATA.init(
  o=>{
    L=o;loaded=true;err="";
    sync("Tersambung ✓");
    try { render(); } catch(e) { console.error(e); }
    splashDataLoaded=true;
    tryExitSplash();
  },
  m=>{
    err=m;sync("Terputus");
    try { render(); } catch(e) { console.error(e); }
    splashDataLoaded=true;
    tryExitSplash();
  },
  t=>{TO=t||{};pitUI()}
);

let lastY=0;
window.addEventListener("scroll",()=>{
  const y=window.scrollY;
  const bar=$("#bar");if(!bar)return;
  if(!$("#pnl").hidden)return;
  if(y>80 && y>lastY+4)bar.classList.add("hide");
  else if(y<lastY-4 || y<80)bar.classList.remove("hide");
  lastY=y;
},{passive:true});

let LIMIT=30;
document.addEventListener("click",e=>{if(e.target.id==="more"){LIMIT+=30;render()}});
