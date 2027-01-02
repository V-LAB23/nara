const newsDesk={
 rows:[],stamp:0,
 instruct(){
  if(/\b(?:cari(?:kan|lah)?|telusuri|pencarian|riset|cek)\b[^.\n]{0,80}\b(?:berita|internet|web|artikel|sumber|media|google)\b/i.test(gasEl('direction').value)&&!gasEl('newsOn').checked){
   gasEl('newsOn').checked=true;this.toggle()
  }
 },
 toggle(){
  const on=gasEl('newsOn').checked;
  gasEl('newsFields').hidden=!on;
  if(on&&!gasEl('newsKey').value){
   const r=AppState.reportData;
   const words=(r.maksudPerjalanan||'').match(/\b[A-Z]{2,8}\b/g)||[];
   gasEl('newsKey').value=[...new Set(words.slice(0,3)),(r.tujuan||'').replace(/^(Kabupaten|Kota|Kab\.?)\s+/i,'')].join(' ').trim().slice(0,160)
  }
  this.clear()
 },
 reset(){
  gasEl('direction').value='';gasEl('newsKey').value='';gasEl('newsOn').checked=false;gasEl('newsDates').checked=true;this.toggle()
 },
 clear(){
  ++this.stamp;this.rows=[];gasEl('newsList').replaceChildren();gasEl('newsStatus').textContent='';gasEl('newsButton').disabled=false;gasEl('newsManual').hidden=true
 },
 selected(){return gasEl('newsOn').checked?this.rows.filter((r,i)=>gasEl('story'+i)?.checked):[]},
 async find(){
  this.clear();const ticket=this.stamp, el=gasEl('newsStatus'),r=AppState.reportData;
  const query=gasEl('newsKey').value.trim(),period=gasEl('newsDates').checked;
  if(query.length<3||/\d{10}/.test(query)){el.textContent='Masukkan kata kunci publik, tanpa nomor identitas.';gasEl('newsKey').focus();return}
  if(!naraAI.token&&!restorePC()){el.textContent='Aktifkan akses NARA terlebih dahulu.';return}
  const manual=gasEl('newsManual');manual.href='https://news.google.com/search?hl=id&gl=ID&ceid=ID:id&q='+encodeURIComponent(query);manual.hidden=false;
  el.textContent='Mencari berita…';gasEl('newsButton').disabled=true;
  try{
   const out=await naraAI.request('news',{query,start:period?r.tanggalMulai:'',end:period?r.tanggalSelesai:''});
   if(ticket!==this.stamp)return;
   this.rows=out.items||[];
   el.textContent=this.rows.length?'Buka dan pilih sampai 3 berita yang sesuai, lalu klik Generate.':'Tidak ada berita. Ubah kata kunci atau perluas tanggal. Narasi lama tetap ada.';
   this.rows.forEach((row,i)=>{
    const box=document.createElement('div'),check=document.createElement('input'),link=document.createElement('a'),label=document.createElement('label');
    box.className='bg-white rounded p-2 nb-border space-y-1';check.type='checkbox';check.id='story'+i;check.onchange=()=>{if(this.selected().length>3){check.checked=false;el.textContent='Maksimal tiga sumber.'}else el.textContent=this.selected().length+' sumber dipilih. Periksa tanggal dan lokasi sebelum Generate.'};
    label.className='flex gap-2 items-center font-bold cursor-pointer';label.append(check,document.createTextNode(row.domain+' • '+row.date));
    link.textContent=row.title+' ↗';link.className='block underline';link.target='_blank';link.rel='noopener noreferrer';if(/^https:\/\/news\.google\.com\//.test(row.url))link.href=row.url;
    box.append(label,link);gasEl('newsList').append(box)
   })
  }catch(e){if(ticket===this.stamp)el.textContent=e.message+' Coba lagi atau buka Google Berita.'}
  finally{if(ticket===this.stamp)gasEl('newsButton').disabled=false}
 }
};

const accessKey='nara.pc.v13';
const activation=new URLSearchParams(location.hash.slice(1));
const invite=activation.get('aktif'),deploy=activation.get('web');
if(invite){activation.delete('aktif');activation.delete('web');history.replaceState(null,'',location.pathname+location.search+(activation.size?'#'+activation:''))}
function restorePC(){
 const d=JSON.parse(localStorage.getItem(accessKey)||'null');
 if(d&&Date.now()<d.expires&&d.token&&d.url){
  Object.assign(naraAI,{url:d.url,token:d.token,model:d.model,search:d.search,device:true});return true;
 }return false
}
const gasEl=id=>document.getElementById(id);
function notifyAccess(text){
 const bar=gasEl('accessNote');bar.textContent=text;bar.hidden=false;
}
async function activatePC(){
 if(!invite)return;
 if(!deploy||!/^[\w-]+$/.test(deploy))return notifyAccess('Tautan aktivasi tidak lengkap.');
 const url='https://script.google.com/macros/s/'+deploy+'/exec';
 if(naraAI.url&&naraAI.url!==url)return notifyAccess('Alamat layanan berbeda. Pastikan tautan berasal dari admin sebelum menghapus koneksi lama.');
 if(!confirm('Aktifkan NARA di profil browser ini selama 90 hari? Lanjutkan hanya untuk tautan dari admin Biro dan perangkat tepercaya.'))return;
 notifyAccess('Mengaktifkan akses AI…');
 try{
  const result=await naraAI.request('activate',null,url,invite);
  if(!result.device||!(result.expires>Date.now()))throw Error('Perbarui deployment NaraAI.gs dahulu.');
  const d={url,token:result.device,model:result.model,search:result.search,expires:result.expires};
  localStorage.setItem(accessKey,JSON.stringify(d));
  if(!naraAI.token||naraAI.device)restorePC();
  AIService.checkBackend();notifyAccess('AI aktif di browser ini sampai '+new Date(d.expires).toLocaleDateString('id-ID')+'. Silakan lanjutkan laporan.');
 }catch(e){notifyAccess(e.message)}
}
async function makeInvite(){
 const msg=gasEl('gasMsg'),btn=gasEl('inviteBtn');
 btn.disabled=true;
 try{
  const url=gasEl('gasUrl').value.trim(),token=gasEl('gasToken').value.trim()||(url===naraAI.url?naraAI.token:'');
  const r=await naraAI.request('invite',null,url,token);
  if(!r.invite)throw Error('Gunakan akses admin dan perbarui deployment Apps Script.');
  const link=new URL(location.pathname,location.origin);link.hash=new URLSearchParams({aktif:r.invite,web:url.split('/').at(-2)});
  const out=gasEl('inviteLink');out.value=link.href;out.hidden=false;out.select();
  msg.textContent='Salin tautan ini untuk internal saja. Berlaku 24 jam dan menggantikan tautan sebelumnya.';
  try{await navigator.clipboard.writeText(link.href);msg.textContent='Tautan tersalin. Bagikan secara privat dalam 24 jam. Tautan sebelumnya dinonaktifkan.'}catch{}
 }catch(e){msg.textContent=e.message}finally{btn.disabled=false}
}
const naraDefaults={};
async function buildNaraDefaults(){
 await Promise.all(['A4','F4'].map(async format=>{
  try{
   const blob=await WordExporter.build({format,title:'LAPORAN PERJALANAN DINAS',dasar:'[Nomor SPT]',tujuan:'[Tujuan]',waktu:'[Tanggal pelaksanaan]',maksud:'[Maksud perjalanan]',date:'',names:['[Nama pelaksana]'],signers:['[Nama pelaksana]'],numbered:true,paragraphs:['[Hasil pelaksanaan tugas]'],notes:'[Foto dan keterangan kegiatan]',layout:1,photos:[],filename:'NARA-'+format});
   naraDefaults[format]={...DefaultConfigFactory.createEmptyMasterSlot(format),builtin:true,fileName:'NARA-'+format+'.docx',fileSize:blob.size,importedAt:new Date().toISOString(),arrayBuffer:await blob.arrayBuffer()};
  }catch(e){console.warn('Master bawaan gagal dimuat',format,e.message)}
 }));
}
function installNaraDefaults(){
 for(const fmt of ['A4','F4']){
  const prev=AppState.masterTemplates[fmt];
  if(naraDefaults[fmt]&&(!prev?.arrayBuffer?.byteLength||prev.builtin))AppState.masterTemplates[fmt]=Utils.deepCloneWithBinary(naraDefaults[fmt]);
 }
}
const naraAI={
 url:'',token:'',model:'',search:false,
 open(){
  gasEl('inviteLink').hidden=true;gasEl('inviteLink').value='';
  gasEl('adminAI').open=!!this.token&&!this.device;
  gasEl('gasUrl').value=this.url;
  document.querySelector('#gasToken').value='';
  document.querySelector('#gasMsg').textContent=this.model?'Terhubung • '+this.model:'';
  document.querySelector('#gasBox').showModal()
 },
 async request(action,data,url=this.url,token=this.token){
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url))throw Error('Gunakan URL Web App Google yang berakhir dengan /exec.');
  if(token.length<32||token.startsWith('AIza'))throw Error('Gunakan NARA_TOKEN dari Properti Skrip. Jangan masukkan API Key Gemini.');
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),110000);
  let res;
  try{
   const r=await fetch(url,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,data,token}),signal:ac.signal});
   res=await r.json()
  }catch(e){throw Error('Tidak dapat membaca respons. Periksa internet, URL /exec dan akses deployment.')}finally{clearTimeout(timer)}
  if(!res.ok&&res.code==='DENIED'&&this.device&&token===this.token){localStorage.removeItem(accessKey);this.token='';this.model='';this.device=false;AIService.checkBackend()}
  if(!res.ok)throw Error(res.message||'Permintaan ditolak.');
  return res
 },
 async save(){
  const url=document.querySelector('#gasUrl').value.trim(),token=document.querySelector('#gasToken').value.trim()||(url===this.url&&!this.device?this.token:'');
  const msg=document.querySelector('#gasMsg'),btn=document.querySelector('#gasSave');
  btn.disabled=true;msg.textContent='Memeriksa koneksi…';
  try{
   const res=await this.request('test',null,url,token);
   localStorage.setItem('nara.exec',url);sessionStorage.setItem('nara.session',JSON.stringify({url,token,model:res.model,search:res.search}));
   Object.assign(this,{url,token,device:false,model:res.model,search:res.search});
   document.querySelector('#gasToken').value='';document.querySelector('#gasBox').close();AIService.checkBackend();Utils.showToast('Terhubung ke '+res.model,'success')
  }catch(e){msg.textContent=e.message}finally{btn.disabled=false}
 },
 forget(){try{const d=JSON.parse(localStorage.getItem(accessKey)||'null');if(d)this.request('revoke',null,d.url,d.token).catch(()=>{});}catch{}
 localStorage.removeItem(accessKey);this.device=false;gasEl('accessNote').hidden=true;sessionStorage.removeItem('nara.session');localStorage.removeItem('nara.exec');this.url=this.token=this.model='';this.search=false;AIService.checkBackend();document.querySelector('#gasBox').close()}
};
try{
 naraAI.url=localStorage.getItem('nara.exec')||'';
 const c=JSON.parse(sessionStorage.getItem('nara.session'));
 if(!c||c.url!==naraAI.url)restorePC();else if(c&&c.url===naraAI.url){naraAI.token=c.token;naraAI.model=c.model;naraAI.search=c.search}
}catch{}


    'use strict';

    /**
     * 1. DEFAULT CONFIGURATION & INITIAL STATE FACTORY
     */
    const DefaultConfigFactory = {
      createDefaultSettings() {
        return {
          signer: {
            name: '',
            nip: '',
            rank: '',
            position: ''
          },
          defaults: {
            institutionName: 'SEKRETARIAT DAERAH PROVINSI JAWA TENGAH',
            unitName: 'BIRO PEREKONOMIAN',
            reportCity: 'Semarang',
            defaultParagraphs: 3
          },
          format: {
            paperSize: 'A4',
            followMasterStyle: true,
            paperDefaultRevision: 2
          },
          ai: {
            defaultParagraphs: 8,
            defaultWritingStyle: 'Kedinasan Pimpinan',
            enableSmartResearch: false
          }
        };
      },

      createEmptyMasterSlot(format = 'F4') {
        const specs = format === 'A4'
          ? { format: 'A4', orientation: 'Portrait', widthMm: 210, heightMm: 297, dimensionsLabel: '210 × 297 mm' }
          : { format: 'F4', orientation: 'Portrait', widthMm: 215.9, heightMm: 330.2, dimensionsLabel: '215.9 × 330.2 mm' };
        return {
          ...specs,
          fileName: '',
          fileSize: 0,
          importedAt: null,
          arrayBuffer: null
        };
      },

      createEmptyMasterTemplates() {
        return {
          A4: this.createEmptyMasterSlot('A4'),
          F4: this.createEmptyMasterSlot('F4')
        };
      },

      createEmptyReportData() {
        return {
          judulLaporan: 'LAPORAN PERJALANAN DINAS',
          nomorSpt: '',
          tanggalLaporan: '',
          dasar: '',
          tujuan: '',
          waktu: '',
          tanggalMulai: '',
          tanggalSelesai: '',
          maksudPerjalanan: '',
          pelaksana: [],
          pelaksanaText: '',
          penandatanganTugas: '',
          signerConfig: { mode: 'all', showNumbering: true, selectedIndices: [] },
          includeTanggalLaporan: false
        };
      },

      createEmptyEmployeeDb() {
        return {
          fileName: '',
          importedAt: null,
          records: []
        };
      },

      createEmptyExtractedSpt() {
        return {
          isExtracted: false,
          isConfirmed: false,
          hasManualEdits: false,
          method: 'NONE',
          pageCount: 0,
          nativeItemCount: 0,
          itemsPerPage: [],
          pagesText: [],
          pagesLines: [],
          rawTextByPage: [],
          rawItemsStream: '',
          normalizedText: '',
          fullText: '',
          debugBlocks: {
            kepada: '',
            untuk: ''
          },
          beforeFallbackSnapshot: null,
          afterFallbackSnapshot: null,
          identitas: {
            nomorSpt: '',
            tanggalTerbit: '',
            jenisSpt: 'Surat Perintah Tugas'
          },
          dasar: '',
          tujuan: '',
          tanggalMulai: '',
          tanggalSelesai: '',
          waktu: '',
          maksudPerjalanan: '',
          pelaksana: [],
          sourcePages: {
            dasar: 1,
            tujuan: 1,
            waktu: 1,
            maksud: 1,
            pelaksana: 1
          },
          fieldStatus: {
            dasar: 'Belum Ditemukan',
            tujuan: 'Belum Ditemukan',
            waktu: 'Belum Ditemukan',
            maksudPerjalanan: 'Belum Ditemukan',
            pelaksana: 'Belum Ditemukan'
          },
          warnings: []
        };
      }
    };

    /**
     * 2. CENTRALIZED APPLICATION STATE
     */
    const AppState = {
      activeStep: 1,
      selectedPaperFormat: 'A4',
      stepCompletion: { 1: false, 2: false, 3: false, 4: false, 5: false },
      activeSettingsTab: 'master',
      hasUnsavedSettings: false,
      savedSettings: DefaultConfigFactory.createDefaultSettings(),
      draftSettings: DefaultConfigFactory.createDefaultSettings(),
      masterTemplates: DefaultConfigFactory.createEmptyMasterTemplates(),
      draftMasterTemplates: DefaultConfigFactory.createEmptyMasterTemplates(),
      employeeDatabase: DefaultConfigFactory.createEmptyEmployeeDb(),
      draftEmployeeDatabase: DefaultConfigFactory.createEmptyEmployeeDb(),
      sptDocument: {
        fileName: '',
        fileSize: 0,
        arrayBuffer: null,
        pdfDoc: null,
        numPages: 0
      },
      extractedSptData: DefaultConfigFactory.createEmptyExtractedSpt(),
      reportData: DefaultConfigFactory.createEmptyReportData(),
      rawActivityNotes: '',
      generatedNarrative: '',
      documentationPhotos: {
        items: [],
        layoutPerPage: '1',
        generalNotes: ''
      },
      previewState: {
        source: 'live',
        currentPage: 1,
        zoom: 1.0,
        isFullscreen: false,
        masterPageMetrics: { A4: null, F4: null }
      },
      aiGenerationState: {
        isGenerating: false,
        status: 'IDLE',
        paragraphCount: 8,
        writingStyle: 'Kedinasan Pimpinan',
        enableSmartResearch: false,
        hasUnreviewedAiDraft: false,
        hasEditedNarrative: false,
        references: [],
        verificationWarning: '',
        lastError: ''
      },
      outputSettings: {
        filename: 'Laporan_Pelaksanaan_Tugas_Biro_Perekonomian.docx',
        paperSize: 'A4'
      }
    };

    /**
     * 3. UTILITY HELPERS (Deep Clone with Binary ArrayBuffer, Formatting, Toasts, Confirm Dialog)
     */
    const Utils = {
      deepCloneWithBinary(value) {
        if (value === null || typeof value !== 'object') {
          return value;
        }
        if (value instanceof ArrayBuffer) {
          return value.slice(0);
        }
        if (ArrayBuffer.isView(value)) {
          return new value.constructor(value.buffer.slice(0));
        }
        if (value instanceof Date) {
          return new Date(value.getTime());
        }
        if (Array.isArray(value)) {
          return value.map(item => this.deepCloneWithBinary(item));
        }
        const cloned = {};
        for (const key of Object.keys(value)) {
          if (key === 'pdfDoc') continue;
          cloned[key] = this.deepCloneWithBinary(value[key]);
        }
        return cloned;
      },

      formatBytes(bytes) {
        if (!bytes || bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
      },

      formatDateTimeID(isoStr) {
        if (!isoStr) return '-';
        try {
          const d = new Date(isoStr);
          return d.toLocaleString('id-ID', {
            timeZone: 'Asia/Jakarta',
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          }) + ' WIB';
        } catch (e) {
          return isoStr;
        }
      },

      parseIndonesianDateToIso(dateStr) {
        if (!dateStr) return '';
        const months = {
          januari: '01', jan: '01',
          februari: '02', feb: '02', pebruari: '02',
          maret: '03', mar: '03',
          april: '04', apr: '04',
          mei: '05',
          juni: '06', jun: '06',
          juli: '07', jul: '07',
          agustus: '08', agu: '08', agt: '08',
          september: '09', sep: '09', sept: '09',
          oktober: '10', okt: '10',
          november: '11', nov: '11', nopember: '11',
          desember: '12', des: '12'
        };
        const m = String(dateStr).trim().match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
        if (!m) return '';
        const day = m[1].padStart(2, '0');
        const monthNum = months[m[2].toLowerCase()];
        const year = m[3];
        if (!monthNum) return '';
        return `${year}-${monthNum}-${day}`;
      },

      formatDateRangeID(startIso, endIso) {
        const monthNames = [
          'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
          'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
        ];
        const parseParts = (iso) => {
          if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
          const [y, m, d] = iso.split('-').map(Number);
          return { day: d, month: monthNames[m - 1], monthIdx: m, year: y };
        };

        const s = parseParts(startIso);
        const e = parseParts(endIso);
        if (!s && !e) return '';
        if (s && (!e || startIso === endIso)) {
          return `${s.day} ${s.month} ${s.year}`;
        }
        if (!s && e) {
          return `${e.day} ${e.month} ${e.year}`;
        }
        if (s.year === e.year && s.monthIdx === e.monthIdx) {
          return `${s.day} s/d ${e.day} ${s.month} ${s.year}`;
        }
        if (s.year === e.year) {
          return `${s.day} ${s.month} ${s.year} s/d ${e.day} ${e.month} ${e.year}`;
        }
        return `${s.day} ${s.month} ${s.year} s/d ${e.day} ${e.month} ${e.year}`;
      },

      normalizeDestinationText(rawDest) {
        if (!rawDest) return '';
        let cleaned = String(rawDest)
          .replace(/[\r\n\t]+/g, ' ')
          .replace(/\s+/g, ' ')
          .replace(/[,.;:]+$/, '')
          .trim();

        cleaned = cleaned.replace(
          /\s+(?:pada\s+tanggal|mulai\s+tanggal|pada|tanggal|tgl\.?|selama|dalam\s+rangka|yang\s+dilaksanakan)\b.*$/i,
          ''
        ).trim();

        cleaned = cleaned
          .replace(/\bKab\.?\s+(?=[A-Za-z])/gi, 'Kabupaten ')
          .replace(/\bKt\.?\s+(?=[A-Za-z])/gi, 'Kota ')
          .replace(/[,.;:]+$/, '')
          .replace(/\s+/g, ' ')
          .trim();

        return cleaned;
      },

      normalizePurposeText(rawPurpose) {
        if (!rawPurpose) return '';
        let text = String(rawPurpose)
          .replace(/[\r\n\t]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();

        text = text
          .replace(/^Melaksanakan\s+Perjalanan\s+Dinas(?:\s+(?:Dalam|Luar)\s+Daerah)?\s+(?:dalam\s+rangka\s+)?/i, '')
          .replace(/^dalam\s+rangka\s+/i, '')
          .trim();

        text = text.replace(/\b([A-Za-zÀ-ÖØ-öø-ÿ]{2,})\s+\1\b/gi, '$1');
        text = text.replace(/\b([A-Za-zÀ-ÖØ-öø-ÿ]{2,})\s+\1\b/gi, '$1');

        text = text
          .replace(/\bKab\.?\s+(?=[A-Za-z])/gi, 'Kabupaten ')
          .replace(/\s+([,.;:!?])/g, '$1')
          .replace(/\s+/g, ' ')
          .trim();

        if (text.length > 0) {
          text = text.charAt(0).toUpperCase() + text.slice(1);
          if (!/[.!?]$/.test(text)) {
            text += '.';
          }
        }
        return text;
      },

      formatExecutorNamesOnly(execList) {
        if (!Array.isArray(execList) || execList.length === 0) return '';
        return execList
          .filter(p => p && p.nama && p.nama.trim())
          .map((p, idx) => {
            const cleanName = p.nama.replace(/^\d+\.\s*/, '').replace(/\s+/g, ' ').trim();
            return `${idx + 1}. ${cleanName}`;
          })
          .join('\n');
      },

      normalizeNip(nipStr) {
        return String(nipStr || '').replace(/\D/g, '');
      },

      normalizeNameForMatch(nameStr) {
        return String(nameStr || '')
          .toLowerCase()
          .replace(/[.,;:'"()\-]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
      },

      showToast(message, type = 'info') {
        const container = document.getElementById('toastContainer');
        if (!container) return;

        const colorMap = {
          success: 'bg-sage',
          warning: 'bg-mustard',
          error: 'bg-softpink',
          info: 'bg-white'
        };
        const bgClass = colorMap[type] || 'bg-white';

        const toast = document.createElement('div');
        toast.className = `pointer-events-auto nb-border shadow-nb rounded-[10px] px-3.5 py-2.5 text-xs font-bold flex items-start justify-between gap-2 transition-opacity duration-200 ${bgClass}`;
        toast.innerHTML = `
          <span class="leading-snug">${message}</span>
          <button type="button" class="font-mono font-extrabold text-xs px-1 hover:underline shrink-0">×</button>
        `;
        toast.querySelector('button').onclick = () => toast.remove();
        container.appendChild(toast);

        setTimeout(() => {
          toast.style.opacity = '0';
          setTimeout(() => toast.remove(), 220);
        }, 4000);
      },

      showConfirmDialog({ title, message, confirmText = 'Ya, Lanjutkan', onConfirm }) {
        const modal = document.getElementById('confirmDialogModal');
        document.getElementById('confirmDialogTitle').textContent = title || 'Konfirmasi';
        document.getElementById('confirmDialogMessage').textContent = message || 'Apakah Anda yakin?';
        const acceptBtn = document.getElementById('confirmDialogAcceptBtn');
        const cancelBtn = document.getElementById('confirmDialogCancelBtn');

        acceptBtn.textContent = confirmText;
        modal.classList.remove('hidden');

        const cleanup = () => {
          modal.classList.add('hidden');
          acceptBtn.onclick = null;
          cancelBtn.onclick = null;
        };

        cancelBtn.onclick = cleanup;
        acceptBtn.onclick = () => {
          cleanup();
          if (typeof onConfirm === 'function') onConfirm();
        };
      }
    };

    /**
     * 4. INDEXEDDB STORAGE SERVICE
     */
    const StorageService = {
      DB_NAME: 'OfficeToolkit_Modul04_DB',
      DB_VERSION: 1,
      STORE_NAME: 'app_config_store',
      db: null,

      async init() {
        return new Promise((resolve) => {
          if (!('indexedDB' in window)) {
            this.updateReadinessUI('TIDAK DIDUKUNG', false);
            resolve(false);
            return;
          }
          try {
            const request = indexedDB.open(this.DB_NAME, this.DB_VERSION);
            request.onupgradeneeded = (event) => {
              const db = event.target.result;
              if (!db.objectStoreNames.contains(this.STORE_NAME)) {
                db.createObjectStore(this.STORE_NAME);
              }
            };
            request.onblocked = () => {
              this.updateReadinessUI('DB TERBLOKIR', false);
              resolve(false);
            };
            request.onsuccess = (event) => {
              this.db = event.target.result;
              this.updateReadinessUI('SIAP (INDEXEDDB)', true);
              resolve(true);
            };
            request.onerror = (event) => {
              console.error('IndexedDB open error:', event.target.error);
              this.updateReadinessUI('ERROR AKSES', false);
              resolve(false);
            };
          } catch (err) {
            console.error('IndexedDB exception:', err);
            this.updateReadinessUI('MODE MEMORI', false);
            resolve(false);
          }
        });
      },

      updateReadinessUI(label, isOk) {
        const statusEl = document.getElementById('readinessStorageStatus');
        const diagEl = document.getElementById('settingsIdbDiagnostic');
        if (statusEl) statusEl.textContent = label;
        if (diagEl) diagEl.textContent = isOk ? 'TERHUBUNG & AKTIF' : label;
      },

      async getItem(key) {
        if (!this.db) return null;
        return new Promise((resolve) => {
          try {
            const tx = this.db.transaction(this.STORE_NAME, 'readonly');
            const store = tx.objectStore(this.STORE_NAME);
            const req = store.get(key);
            req.onsuccess = () => resolve(req.result !== undefined ? req.result : null);
            req.onerror = () => resolve(null);
          } catch (err) {
            console.error('IndexedDB getItem error:', err);
            resolve(null);
          }
        });
      },

      async setItem(key, value) {
        if (!this.db) return false;
        return new Promise((resolve) => {
          try {
            const tx = this.db.transaction(this.STORE_NAME, 'readwrite');
            const store = tx.objectStore(this.STORE_NAME);
            const req = store.put(value, key);
            req.onsuccess = () => resolve(true);
            req.onerror = (e) => {
              console.error('IndexedDB setItem error:', e.target.error);
              resolve(false);
            };
          } catch (err) {
            console.error('IndexedDB setItem exception:', err);
            resolve(false);
          }
        });
      },

      async clearAll() {
        if (!this.db) return false;
        return new Promise((resolve) => {
          try {
            const tx = this.db.transaction(this.STORE_NAME, 'readwrite');
            const store = tx.objectStore(this.STORE_NAME);
            const req = store.clear();
            req.onsuccess = () => resolve(true);
            req.onerror = () => resolve(false);
          } catch (err) {
            resolve(false);
          }
        });
      }
    };

    /**
     * 5. VALIDATION SERVICE
     */
    const ValidationService = {
      validatePdfFile(file) {
        if (!file) return { valid: false, message: 'Tidak ada file yang dipilih.' };
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        if (!isPdf) {
          return { valid: false, message: 'Format tidak valid. Harap unggah dokumen SPT berformat PDF (.pdf).' };
        }
        if (file.size === 0) {
          return { valid: false, message: 'Ukuran file PDF 0 KB (rusak/kosong).' };
        }
        return { valid: true };
      },

      validateDocxFile(file) {
        if (!file) return { valid: false, message: 'Tidak ada file yang dipilih.' };
        const isDocx = file.name.toLowerCase().endsWith('.docx') ||
          file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        if (!isDocx) {
          return { valid: false, message: 'Format tidak valid. Master template harus berformat Word (.docx).' };
        }
        if (file.size === 0) {
          return { valid: false, message: 'File DOCX kosong (0 KB).' };
        }
        return { valid: true };
      },

      validateSettingsJson(parsed) {
        if (!parsed || typeof parsed !== 'object') {
          return { valid: false, message: 'Struktur JSON tidak valid.' };
        }
        if (!parsed.signer && !parsed.defaults && !parsed.format) {
          return { valid: false, message: 'File JSON tidak memuat struktur konfigurasi Modul 04.' };
        }
        return { valid: true };
      },

      evaluateStepCompletion(state) {
        const ext = state.extractedSptData || {};
        const rd = state.reportData || {};
        const hasValidExecutors = Array.isArray(rd.pelaksana) && rd.pelaksana.some(p => p && p.nama && p.nama.trim().length >= 2);
        const step1Done = Boolean(
          ext.isConfirmed &&
          (rd.dasar || '').trim().length >= 3 &&
          (rd.tujuan || '').trim().length >= 3 &&
          (rd.waktu || '').trim().length >= 4 &&
          (rd.maksudPerjalanan || '').trim().length >= 5 &&
          hasValidExecutors
        );

        const step2Done = Boolean(
          (rd.judulLaporan || '').trim().length >= 3 &&
          (rd.dasar || '').trim().length >= 3 &&
          (rd.tujuan || '').trim().length >= 3 &&
          (rd.waktu || '').trim().length >= 4 &&
          (rd.maksudPerjalanan || '').trim().length >= 5 &&
          (hasValidExecutors || (rd.pelaksanaText || '').trim().length >= 3) &&
          (state.generatedNarrative || '').trim().length >= 10 && !state.aiGenerationState?.hasUnreviewedAiDraft
        );

        const step3Done = Boolean(
          (state.documentationPhotos.items && state.documentationPhotos.items.length > 0)
        );

        const activeFmt = state.selectedPaperFormat || 'A4';
        const hasActiveMaster = Boolean(state.masterTemplates && state.masterTemplates[activeFmt] && state.masterTemplates[activeFmt].arrayBuffer);
        const step4Done = Boolean(step1Done && step2Done && step3Done && PdfExporter.missing().length === 0);

        const step5Done = Boolean(step4Done && (WordExporter.isCurrent() || PdfExporter.isCurrent()));

        return {
          1: step1Done,
          2: step2Done,
          3: step3Done,
          4: step4Done,
          5: step5Done
        };
      }
    };

    /**
     * 5B. SPT EXTRACTION & PARSING ENGINE (Sequential Multi-Page Collector + SRIKANDI Footer Filter + Field-Level Fallback)
     */
    const SptExtractionService = {
      async extractFromPdf(pdfDoc, onProgress) {
        const numPages = pdfDoc.numPages;
        const pagesText = [];
        const pagesLines = [];
        const itemsPerPage = [];
        const pageDataList = [];
        let totalNativeChars = 0;
        let totalNativeItems = 0;
        const rawItemsCollector = [];

        // 1. Sequentially read all pages from page 1 to numPages without resetting previous pages
        for (let p = 1; p <= numPages; p++) {
          if (onProgress) {
            onProgress(Math.round(((p - 1) / numPages) * 50) + 10, `Membaca teks & koordinat halaman ${p} dari ${numPages}...`);
          }
          const page = await pdfDoc.getPage(p);
          const textContent = await page.getTextContent({ normalizeWhitespace: false });
          const rawItems = textContent.items || [];
          totalNativeItems += rawItems.length;
          itemsPerPage.push({ page: p, count: rawItems.length });

          const rawStrings = rawItems
            .map(it => this.normalizeTextFragment(it.str || ''))
            .filter(Boolean);
          rawItemsCollector.push(`[Hal ${p}] ${rawStrings.join(' | ')}`);

          const coordLines = this.groupItemsIntoLines(rawItems);
          const sequentialLines = this.buildSequentialPlainLines(rawItems);

          const coordText = coordLines.join('\n');
          const plainText = sequentialLines.join('\n');
          const primaryPageText = coordText || plainText;
          const nativeFlat = rawItems.map(it => typeof it.str === 'string' ? it.str : '').join(' ');

          pagesText.push(primaryPageText);
          pagesLines.push(coordLines.length > 0 ? coordLines : sequentialLines);

          pageDataList.push({
            pageNumber: p,
            coordLines,
            sequentialLines,
            coordText,
            plainText,
            nativeFlat,
            text: primaryPageText
          });

          totalNativeChars += Math.max(
            coordText.replace(/\s+/g, '').length,
            plainText.replace(/\s+/g, '').length
          );
        }

        let method = 'NATIVE_PDF_COORDINATES';

        // 2. OCR Fallback via Tesseract.js ONLY when native text is unavailable or insufficient across all pages
        if (totalNativeChars < 60) {
          if (typeof window.Tesseract !== 'undefined') {
            method = 'OCR_TESSERACT_FALLBACK';
            pagesText.length = 0;
            pagesLines.length = 0;
            pageDataList.length = 0;
            for (let p = 1; p <= numPages; p++) {
              if (onProgress) {
                onProgress(55 + Math.round(((p - 1) / numPages) * 40), `Menjalankan OCR halaman scan ${p} dari ${numPages}...`);
              }
              const ocrText = await this.runOcrOnPage(pdfDoc, p);
              const ocrLines = ocrText
                .split(/\r?\n/)
                .map(l => this.normalizeTextFragment(l))
                .filter(Boolean);
              const joined = ocrLines.join('\n');
              pagesText.push(joined);
              pagesLines.push(ocrLines);
              pageDataList.push({
                pageNumber: p,
                coordLines: ocrLines,
                sequentialLines: ocrLines,
                coordText: joined,
                plainText: joined,
                text: joined
              });
            }
          } else {
            method = 'NATIVE_INSUFFICIENT_NO_OCR';
          }
        }

        if (onProgress) onProgress(92, 'Menggabungkan teks multi-halaman & menganalisis struktur SPT...');

        // 3. Primary parse on combined multi-page coordinate-grouped lines
        const primaryParsed = this.parseSptStructure(
          pageDataList,
          method,
          'coord',
          totalNativeItems,
          rawItemsCollector.join('\n'),
          itemsPerPage,
          pagesText,
          pagesLines
        );

        const snapshotFields = (obj) => ({
          nomorSpt: obj.identitas.nomorSpt || '',
          dasar: obj.dasar || '',
          tujuan: obj.tujuan || '',
          waktu: obj.waktu || '',
          maksudPerjalanan: obj.maksudPerjalanan || '',
          pelaksanaCount: (obj.pelaksana || []).length,
          tanggalTerbit: obj.identitas.tanggalTerbit || ''
        });

        const beforeFallbackSnapshot = snapshotFields(primaryParsed);
        let finalParsed = Utils.deepCloneWithBinary(primaryParsed);

        // Adapted from SPPD: recover structural labels from both coordinate and native streams.
        const hasMissingField = (r) => !r.dasar || !r.tujuan || !r.waktu || !r.maksudPerjalanan || !r.pelaksana.length;
        const score = r => (r.dasar ? 20 : 0) + (r.tujuan ? 10 : 0) + (r.waktu ? 10 : 0) + (r.maksudPerjalanan ? 10 : 0) + r.pelaksana.filter(p=>p.nama).length*10 + r.pelaksana.filter(p=>p.nip || p.jabatan).length*3 + (r.identitas.tanggalTerbit ? 2 : 0);
        const makeVariant = (list, kind) => list.map(p => {
          let text = kind === 'flat' ? (p.nativeFlat || p.plainText) : kind === 'plain' ? p.plainText : p.coordText;
          if (kind !== 'coordRaw' && kind !== 'plainRaw') text = this.recoverSptLabels(text || '');
          if (kind === 'plainRaw') text = p.plainText;
          const lines = String(text || '').split(/\r?\n/).filter(Boolean);
          return {...p, coordLines:lines, coordText:lines.join('\n')};
        });
        const evaluate = (list, tag, kind) => this.parseSptStructure(makeVariant(list,kind), tag,'coord',totalNativeItems,rawItemsCollector.join('\n'),itemsPerPage,pagesText,pagesLines);
        const candidates = [primaryParsed];
        for (const kind of ['coord','plain','flat','plainRaw']) {
          candidates.push(evaluate(pageDataList, method+' + '+kind.toUpperCase(),kind));
        }
        candidates.sort((a,b)=>score(b)-score(a));
        finalParsed = Utils.deepCloneWithBinary(candidates[0]);
        for (const candidate of candidates.slice(1)) finalParsed = this.mergeBestExtraction(finalParsed,candidate);
        // A signature-only last page must never overwrite valid fields from the first page.
        if (hasMissingField(finalParsed)) {
          for (const p of pageDataList) {
            for (const kind of ['coord','plain','flat']) {
              const candidate=evaluate([p],method+' + PAGE_'+p.pageNumber+'_'+kind,kind);
              finalParsed=this.mergeBestExtraction(finalParsed,candidate);
            }
          }
        }
        // OCR is a last resort for missing core fields, not a replacement for good native pages.
        if (hasMissingField(finalParsed) && method.startsWith('NATIVE') && typeof window.Tesseract !== 'undefined') {
          const mixed=[];
          for (const p of pageDataList) {
            if (onProgress) onProgress(94, 'Memeriksa OCR halaman '+p.pageNumber+' dari '+numPages+'...');
            const text=await this.runOcrOnPage(pdfDoc,p.pageNumber);
            mixed.push(text.trim().length>=20 ? {...p,coordText:text,plainText:text,nativeFlat:text} : p);
          }
          const candidate=evaluate(mixed,'OCR_TESSERACT_FALLBACK','coord');
          finalParsed=this.mergeBestExtraction(finalParsed,candidate,'OCR_FALLBACK');
        }
        // Show all original pages in debug even when a per-page candidate supplied a field.
        finalParsed.pageCount=numPages;
        finalParsed.rawTextByPage=pageDataList.map(p=>({pageNumber:p.pageNumber,text:p.text}));
        finalParsed.beforeFallbackSnapshot = beforeFallbackSnapshot;
        finalParsed.afterFallbackSnapshot = snapshotFields(finalParsed);
        finalParsed.warnings = this.buildFinalWarnings(finalParsed);

        if (onProgress) onProgress(100, 'Ekstraksi multi-halaman selesai.');
        return finalParsed;
      },

      /**
       * Filters out repeated SRIKANDI electronic footers, QR notices, page numbers, and repeated letterheads on page >= 2
       * so multi-page blocks (Kepada / Untuk) merge seamlessly across page breaks.
       */
      isNoiseHeaderFooterLine(lineText, pageNumber) {
        if (!lineText) return true;
        const t = lineText.trim();
        if (/^(?:powered by tcpdf|yang diterbitkan oleh balai|\$\{ttd\})/i.test(t)) return true;

        // SRIKANDI electronic signature / BSrE footer lines
        if (/^dokumen\s+ini\s+telah\s+ditandatangani\s+secara\s+elektronik/i.test(t)) return true;
        if (/sertifikat\s+elektronik\s+yang\s+diterbitkan\s+oleh\s+balai/i.test(t)) return true;
        if (/^(?:balai\s+(?:besar\s+)?sertifikasi\s+elektronik|bsre|bssn)\b/i.test(t)) return true;
        if (/^uu\s+ite\s+no\.?\s*11\s+tahun\s+2008/i.test(t)) return true;
        if (/informasi\s+elektronik\s+dan\/atau\s+dokumen\s+elektronik/i.test(t)) return true;
        if (/merupakan\s+alat\s+bukti\s+hukum\s+yang\s+sah/i.test(t)) return true;

        // Standalone page numbers (e.g., "- 2 -", "2", "Halaman 2 dari 2", "Page 2 of 2")
        if (/^(?:-\s*\d+\s*-|halaman\s+\d+(?:\s*(?:dari|\/)\s*\d+)?|page\s+\d+(?:\s*(?:of|\/)\s*\d+)?|\d+\s*\/\s*\d+)$/i.test(t)) {
          return true;
        }

        // Repeated institutional letterhead on page 2+
        if (pageNumber > 1) {
          if (/^pemerintah\s+provinsi\s+jawa\s+tengah$/i.test(t)) return true;
          if (/^sekretariat\s+daerah$/i.test(t)) return true;
          if (/^biro\s+perekonomian$/i.test(t)) return true;
          if (/^jalan\s+pahlawan\s+no\.?\s*9/i.test(t)) return true;
          if (/^(?:telepon|faksimile|laman|pos-el)\s*[:\-]/i.test(t)) return true;
        }

        return false;
      },

      normalizeTextFragment(str) {
        if (!str) return '';
        return String(str)
          .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000]/g, ' ')
          .replace(/\t+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
      },

      /**
       * Builds line-by-line plain text directly from PDF.js stream order & hasEOL flags
       */
      buildSequentialPlainLines(items) {
        const lines = [];
        let current = '';
        for (const item of items) {
          const frag = this.normalizeTextFragment(item.str || '');
          if (frag) {
            current = current ? `${current} ${frag}` : frag;
          }
          if (item.hasEOL) {
            if (current.trim()) lines.push(current.replace(/\s+/g, ' ').trim());
            current = '';
          }
        }
        if (current.trim()) {
          lines.push(current.replace(/\s+/g, ' ').trim());
        }
        return lines;
      },

      /**
       * Groups PDF.js text items into reading-order lines using Y and X coordinates
       */
      groupItemsIntoLines(rawItems) {
          const items = (rawItems || [])
            .filter((it) => it && typeof it.str === 'string' && it.str.trim().length > 0)
            .map((it) => {
              const tx = it.transform || [1, 0, 0, 1, 0, 0];
              const fontSize = Math.hypot(tx[0], tx[1]) || Math.abs(tx[3]) || 10;
              const rawStr = it.str;
              const width = it.width && it.width > 0 ? it.width : rawStr.length * fontSize * 0.52;
              return {
                str: rawStr,
                x: tx[4],
                y: tx[5],
                width,
                height: it.height && it.height > 0 ? it.height : fontSize,
                fontSize
              };
            });

          items.sort((a, b) => (b.y - a.y) || (a.x - b.x));

          const lines = [];
          for (const item of items) {
            const yTol = Math.max(1.2, Math.min(3.0, item.fontSize * 0.24));
            let targetLine = null;
            let bestDelta = Infinity;
            for (const line of lines) {
              const delta = Math.abs(line.y - item.y);
              if (delta <= yTol && delta < bestDelta) {
                targetLine = line;
                bestDelta = delta;
              }
            }
            if (!targetLine) {
              lines.push({ y: item.y, items: [item] });
            } else {
              targetLine.items.push(item);
            }
          }

          lines.sort((a, b) => b.y - a.y);

          const reconstructedLines = lines.map((line) => {
            line.items.sort((a, b) => a.x - b.x);
            let lineStr = '';
            let prevEndX = null;
            let prevStr = '';
            let prevHadTrailingSpace = false;

            for (const seg of line.items) {
              const cleanSeg = seg.str.replace(/[\u00A0\s]+/g, ' ').trim();
              if (!cleanSeg) continue;

              const avgCharWidth = Math.max(2.6, seg.width / Math.max(1, cleanSeg.length));
              if (prevEndX !== null) {
                const gap = seg.x - prevEndX;
                const startsPunct = /^[,.;:)\]]/.test(cleanSeg);
                const endsOpenPunct = /[(\[\/\-]$/.test(prevStr);
                const endsColon = /:$/.test(prevStr);

                if (gap > 16) {
                  lineStr += '   ' + cleanSeg;
                } else if (prevHadTrailingSpace || /^\s/.test(seg.str)) {
                  lineStr += ' ' + cleanSeg;
                } else if (endsColon) {
                  lineStr += ' ' + cleanSeg;
                } else if (startsPunct || endsOpenPunct) {
                  lineStr += cleanSeg;
                } else if (gap > avgCharWidth * 0.22) {
                  lineStr += ' ' + cleanSeg;
                } else if (
                  gap > -1.0 &&
                  /[a-z0-9)]$/.test(prevStr) &&
                  /^[A-Za-z0-9(]/.test(cleanSeg) &&
                  cleanSeg.length > 1 &&
                  prevStr.length > 1
                ) {
                  lineStr += ' ' + cleanSeg;
                } else {
                  lineStr += cleanSeg;
                }
              } else {
                lineStr = cleanSeg;
              }

              prevEndX = seg.x + seg.width;
              prevStr = cleanSeg;
              prevHadTrailingSpace = /\s$/.test(seg.str);
            }

            return lineStr.replace(/[ \t]+/g, ' ').trim();
          }).filter(Boolean);

        return reconstructedLines;
      },

      recoverSptLabels(text) {
        let t = String(text || '').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\u00a0/g, ' ');
        t = t.replace(/\bSURAT\s*PERINTAH\s*TUGAS\b/gi, '\nSURAT PERINTAH TUGAS\n');
        t = t.replace(/\bMEMERINTAHKAN\s*[:;]?\s*/gi, '\nMEMERINTAHKAN:\n');
        t = t.replace(/\b(Dasar|Menimbang|Kepada|Untuk)\s*[:;]\s*/gi, '\n$1: ');
        t = t.replace(/\b(NOMOR|NO\.?)\s*[:;]\s*/gi, '\nNOMOR: ');
        t = t.replace(/\s+(\d{1,2}[.)]\s*)?(Nama|Pangkat\s*\/\s*Gol(?:ongan)?\.?|NIP|NIK|Jabatan)\s*[:;]\s*/gi, '\n$1$2: ');
        t = t.replace(/\s+(Semarang\s*,\s*\d{1,2}\s+[A-Za-z]+\s+\d{4})/gi, '\n$1\n');
        t = t.replace(/\s+(\d{1,2}\.)\s+(?=Tidak menerima|Melaporkan|Perintah ini|Apabila terdapat)/gi, '\n$1 ');
        return t;
      },

      mergeBestExtraction(primary, secondary, fallbackTag = 'PLAIN_FALLBACK') {
        const merged = Utils.deepCloneWithBinary(primary);
        let usedFallback = false;

        if (!merged.identitas.nomorSpt && secondary.identitas.nomorSpt) {
          merged.identitas.nomorSpt = secondary.identitas.nomorSpt;
          merged.dasar = secondary.dasar;
          merged.fieldStatus.dasar = secondary.fieldStatus.dasar;
          merged.sourcePages.dasar = secondary.sourcePages.dasar;
          usedFallback = true;
        }
        if (!merged.identitas.tanggalTerbit && secondary.identitas.tanggalTerbit) {
          merged.identitas.tanggalTerbit = secondary.identitas.tanggalTerbit;
          usedFallback = true;
        }
        if (merged.pelaksana.length === 0 && secondary.pelaksana.length > 0) {
          merged.pelaksana = secondary.pelaksana;
          merged.fieldStatus.pelaksana = secondary.fieldStatus.pelaksana;
          merged.sourcePages.pelaksana = secondary.sourcePages.pelaksana;
          if (secondary.debugBlocks.kepada) merged.debugBlocks.kepada = secondary.debugBlocks.kepada;
          usedFallback = true;
        }
        if (!merged.maksudPerjalanan && secondary.maksudPerjalanan) {
          merged.maksudPerjalanan = secondary.maksudPerjalanan;
          merged.fieldStatus.maksudPerjalanan = secondary.fieldStatus.maksudPerjalanan;
          merged.sourcePages.maksud = secondary.sourcePages.maksud;
          if (secondary.debugBlocks.untuk) merged.debugBlocks.untuk = secondary.debugBlocks.untuk;
          usedFallback = true;
        }
        if (!merged.tujuan && secondary.tujuan) {
          merged.tujuan = secondary.tujuan;
          merged.fieldStatus.tujuan = secondary.fieldStatus.tujuan;
          merged.sourcePages.tujuan = secondary.sourcePages.tujuan;
          usedFallback = true;
        }
        if (!merged.waktu && secondary.waktu) {
          merged.waktu = secondary.waktu;
          merged.tanggalMulai = secondary.tanggalMulai;
          merged.tanggalSelesai = secondary.tanggalSelesai;
          merged.fieldStatus.waktu = secondary.fieldStatus.waktu;
          merged.sourcePages.waktu = secondary.sourcePages.waktu;
          usedFallback = true;
        }

        if (usedFallback && !merged.method.includes(fallbackTag)) {
          merged.method = `${merged.method} + ${fallbackTag}`;
        }
        return merged;
      },

      buildFinalWarnings(parsed) {
        const warnings = [];
        if (!parsed.identitas.nomorSpt) warnings.push('Nomor SPT tidak ditemukan pada dokumen.');
        if (!parsed.tujuan) warnings.push('Lokasi / Kabupaten / Kota tujuan belum terdeteksi.');
        if (!parsed.waktu) warnings.push('Tanggal pelaksanaan perjalanan dinas belum terdeteksi.');
        if (!parsed.maksudPerjalanan) warnings.push('Uraian maksud perjalanan dinas belum terdeteksi.');
        if (!parsed.pelaksana || parsed.pelaksana.length === 0) {
          warnings.push('Daftar pelaksana pada bagian Kepada belum ditemukan.');
        }
        return warnings;
      },

      async runOcrOnPage(pdfDoc, pageNum) {
        try {
          const page = await pdfDoc.getPage(pageNum);
          const viewport = page.getViewport({ scale: 2.0 });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext('2d');
          await page.render({ canvasContext: ctx, viewport }).promise;
          const result = await window.Tesseract.recognize(canvas, 'ind+eng');
          return (result && result.data && result.data.text) ? result.data.text : '';
        } catch (err) {
          console.error(`OCR error on page ${pageNum}:`, err);
          return '';
        }
      },

      parseSptStructure(
        pageDataList,
        method,
        mode = 'coord',
        nativeItemCount = 0,
        rawItemsStream = '',
        itemsPerPage = [],
        pagesText = [],
        pagesLines = []
      ) {
        const result = DefaultConfigFactory.createEmptyExtractedSpt();
        result.isExtracted = true;
        result.method = method;
        result.pageCount = pagesText.length || pageDataList.length;
        result.nativeItemCount = nativeItemCount;
        result.itemsPerPage = itemsPerPage;
        result.pagesText = pagesText;
        result.pagesLines = pagesLines;
        result.rawItemsStream = rawItemsStream;
        result.rawTextByPage = pageDataList.map(p => ({
          pageNumber: p.pageNumber,
          text: mode === 'plain' ? p.plainText : p.coordText
        }));

        // Build unified multi-page line array in exact reading order while stripping SRIKANDI footers/repeated headers
        const allLines = [];
        for (const p of pageDataList) {
          const chosenLines = mode === 'plain' ? p.sequentialLines : p.coordLines;
          for (const rawLine of chosenLines) {
            const cleaned = this.normalizeTextFragment(rawLine);
            if (!cleaned) continue;
            if (this.isNoiseHeaderFooterLine(cleaned, p.pageNumber)) continue;
            allLines.push({ page: p.pageNumber, text: cleaned });
          }
        }

        result.fullText = (pagesText.length > 0 ? pagesText : result.rawTextByPage.map(p => p.text))
          .map((txt, idx) => `=== HALAMAN ${idx + 1} ===\n${txt}`)
          .join('\n\n');
        result.normalizedText = allLines.map(l => `[H${l.page}] ${l.text}`).join('\n');

        if (allLines.length === 0) {
          result.warnings.push('Tidak ada teks yang terbaca dari dokumen PDF.');
          return result;
        }

        // Detect SRIKANDI / Electronic Signature across full combined text
        const fullUpper = result.fullText.toUpperCase();
        const isSrikandi =
          fullUpper.includes('SRIKANDI') ||
          fullUpper.includes('BALAI SERTIFIKASI ELEKTRONIK') ||
          fullUpper.includes('BSRE') ||
          fullUpper.includes('DITANDATANGANI SECARA ELEKTRONIK');
        result.identitas.jenisSpt = isSrikandi ? 'SPT Elektronik (SRIKANDI)' : 'SPT Konvensional / Cetak';

        // Locate structural anchors across the entire combined multi-page stream
        let dasarAnchorIdx = -1;
        let kepadaIdx = -1;
        let untukIdx = -1;

        for (let i = 0; i < allLines.length; i++) {
          const t = allLines[i].text.trim();
          if (dasarAnchorIdx === -1 && /^dasar\b\s*[:\-]?/i.test(t)) {
            dasarAnchorIdx = i;
          }
          if (kepadaIdx === -1 && /^(?:kepada|memerintahkan\s+kepada)\b\s*[:\-]?/i.test(t)) {
            kepadaIdx = i;
          } else if (kepadaIdx !== -1 && untukIdx === -1 && /^untuk\b\s*[:\-]?/i.test(t)) {
            untukIdx = i;
          }
        }

        // 1. Extract Nomor SPT from initial lines before "Dasar" (prioritizing Page 1)
        const headerSearchLimit = dasarAnchorIdx !== -1
          ? dasarAnchorIdx
          : (kepadaIdx !== -1 ? kepadaIdx : Math.min(allLines.length, 30));

        for (let i = 0; i < headerSearchLimit; i++) {
          const line = allLines[i].text.replace(/(?<=\d)\s*([.\/])\s*(?=[A-Za-z0-9])/g,'$1');
          if (/\bNIP\b/i.test(line)) continue;

          // Case A: "NOMOR : 900.1.14.3/260/2026"
          const inlineMatch = line.match(/\bNOMOR\b\s*[:\-]?\s*([0-9A-Za-z]+(?:[.\-\/][0-9A-Za-z]+){1,6})/i);
          if (inlineMatch && /\d/.test(inlineMatch[1])) {
            result.identitas.nomorSpt = inlineMatch[1].trim();
            result.sourcePages.dasar = allLines[i].page;
            break;
          }

          // Case B: "NOMOR" / "NOMOR :" on one line, number on next line
          if (/^NOMOR\b\s*[:\-]?\s*$/i.test(line) && i + 1 < headerSearchLimit) {
            const nextLine = allLines[i + 1].text.replace(/^[:\-]\s*/, '').trim();
            const nextMatch = nextLine.match(/^([0-9A-Za-z]+(?:[.\-\/][0-9A-Za-z]+){1,6})/);
            if (nextMatch && /\d/.test(nextMatch[1])) {
              result.identitas.nomorSpt = nextMatch[1].trim();
              result.sourcePages.dasar = allLines[i + 1].page;
              break;
            }
          }
        }

        // Fallback search for Nomor SPT pattern near "SURAT PERINTAH TUGAS"
        if (!result.identitas.nomorSpt) {
          for (let i = 0; i < headerSearchLimit; i++) {
            const codeMatch = allLines[i].text.match(/\b(\d{2,4}(?:\.\d+)*\/[0-9A-Za-z.\-]+\/\d{4})\b/);
            if (codeMatch) {
              result.identitas.nomorSpt = codeMatch[1].trim();
              result.sourcePages.dasar = allLines[i].page;
              break;
            }
          }
        }

        if (result.identitas.nomorSpt) {
          result.dasar = result.identitas.nomorSpt.trim();
          result.fieldStatus.dasar = 'Terdeteksi';
        } else {
          result.fieldStatus.dasar = 'Perlu Diperiksa';
        }

        // 2. Extract Executors across combined multi-page "Kepada" -> "Untuk" block
        if (kepadaIdx !== -1) {
          const endExecIdx = untukIdx !== -1 ? untukIdx : allLines.length;
          const execLines = allLines.slice(kepadaIdx, endExecIdx);
          result.sourcePages.pelaksana = allLines[kepadaIdx].page;
          result.debugBlocks.kepada = execLines.map(l => `[H${l.page}] ${l.text}`).join('\n');
          result.pelaksana = this.parseExecutorsBlock(execLines);
        }

        // 3. Extract "Untuk" block across pages (stops only at signature block)
        let untukLines = [];
        if (untukIdx !== -1) {
          result.sourcePages.maksud = allLines[untukIdx].page;
          for (let i = untukIdx; i < allLines.length; i++) {
            const t = allLines[i].text.trim();
            if (
              i > untukIdx &&
              /^(?:ditetapkan\s+di|semarang\s*,|kepala\s+biro|plt\.\s*kepala|plh\.\s*kepala|a\.n\.\s*sekretaris|sekretaris\s+daerah)/i.test(t)
            ) {
              break;
            }
            untukLines.push(allLines[i]);
          }
          result.debugBlocks.untuk = untukLines.map(l => `[H${l.page}] ${l.text}`).join('\n');
        }

        // 4. Extract Issuance Date from signature section across any page (especially page 2)
        const sigSearchLines = untukIdx !== -1 ? allLines.slice(untukIdx) : allLines;
        for (const sl of sigSearchLines) {
          const issuedMatch = sl.text.match(/(?:\bsemarang\s*,|ditetapkan\s+di[^0-9]*)\s*(\d{1,2}\s+[A-Za-z]+\s+\d{4})/i);
          if (issuedMatch) {
            result.identitas.tanggalTerbit = issuedMatch[1].trim();
            break;
          }
        }

        // 5. Parse Maksud, Tujuan, and Execution Dates from combined "Untuk" block
        if (untukLines.length > 0) {
          const parsedUntuk = this.parseUntukBlock(untukLines);
          result.maksudPerjalanan = parsedUntuk.maksud;
          result.tujuan = parsedUntuk.tujuan;
          result.tanggalMulai = parsedUntuk.tanggalMulai;
          result.tanggalSelesai = parsedUntuk.tanggalSelesai;
          result.waktu = Utils.formatDateRangeID(parsedUntuk.tanggalMulai, parsedUntuk.tanggalSelesai) || parsedUntuk.rawDateText;
          if (parsedUntuk.tujuanPage) result.sourcePages.tujuan = parsedUntuk.tujuanPage;
          if (parsedUntuk.waktuPage) result.sourcePages.waktu = parsedUntuk.waktuPage;
        }

        // Enrich Executors with Employee Database
        if (result.pelaksana.length > 0) {
          result.pelaksana = result.pelaksana.map(exec => this.enrichExecutorWithDatabase(exec));
          const hasUnverified = result.pelaksana.some(p => p.verificationStatus !== 'Terdeteksi');
          result.fieldStatus.pelaksana = hasUnverified ? 'Perlu Diperiksa' : 'Terdeteksi';
        } else {
          result.fieldStatus.pelaksana = 'Belum Ditemukan';
        }

        result.fieldStatus.tujuan = result.tujuan ? 'Terdeteksi' : 'Perlu Diperiksa';
        result.fieldStatus.waktu = result.waktu ? 'Terdeteksi' : 'Perlu Diperiksa';
        result.fieldStatus.maksudPerjalanan = result.maksudPerjalanan ? 'Terdeteksi' : 'Perlu Diperiksa';
        result.warnings = this.buildFinalWarnings(result);

        return result;
      },

      /**
       * Parses executors between "Kepada" and "Untuk".
       * Handles all SRIKANDI & conventional formats:
       * - "Kepada : 1. Nama : NAMA PEGAWAI"
       * - "Pangkat/Gol : ..." or "2. Pangkat/Gol : ..."
       * - "NIP : ..." or "3. NIP : ..."
       * - "Jabatan : ..." or "4. Jabatan : ..."
       * - Split label & value across consecutive lines (e.g., "Nama :" on line N, "JOHN DOE, S.E." on line N+1)
       */
      parseExecutorsBlock(execLines) {
        const executors = [];
        let current = null;
        let pendingField = null; // 'nama' | 'nip' | 'pangkatGol' | 'jabatan' | null
        let activeSubField = null;

        const cleanValue = (val) => {
          if (!val) return '';
          return val.replace(/^[:\-–.\s]+/, '').replace(/\s+/g, ' ').trim();
        };

        const isEmptyDash = (val) => /^[-–—]+$/.test(val.trim());

        // Pre-normalize lines: remove "Kepada :" prefix on first line and split inline multi-labels if any
        const expandedLines = [];
        for (let i = 0; i < execLines.length; i++) {
          let line = execLines[i].text.trim();
          if (i === 0) {
            line = line.replace(/^(?:memerintahkan\s+kepada|kepada)\s*[:\-]?\s*/i, '').trim();
          }
          if (!line) continue;

          // Split if multiple labels appear on the exact same line (e.g., "Nama : X NIP : Y")
          const splitByLabels = line
            .replace(/\s+(?=(?:\d+\.\s*)?(?:Pangkat\s*\/?\s*Gol(?:ongan)?|NIP|NIK|Jabatan)\s*[:\-])/gi, '\n')
            .split('\n');
          for (const part of splitByLabels) {
            if (part.trim()) expandedLines.push(part.trim());
          }
        }

        for (let i = 0; i < expandedLines.length; i++) {
          let line = expandedLines[i];

          // Stop if signature block accidentally leaked in (when "Untuk" was missing)
          if (/^(?:ditetapkan\s+di|semarang\s*,|kepala\s+biro|plt\.\s*kepala|plh\.\s*kepala)/i.test(line)) {
            break;
          }

          // Check optional leading item number e.g. "1. Nama : ..." or "2. Pangkat/Gol : ..."
          const numMatch = line.match(/^(\d{1,2})\.\s*(.*)$/);
          const itemNum = numMatch ? parseInt(numMatch[1], 10) : null;
          const bodyAfterNum = numMatch ? numMatch[2].trim() : line;

          // 1. Detect "Nama" label (e.g. "1. Nama : ..." or "Nama : ...")
          if (/^nama\b\s*[:\-]?/i.test(bodyAfterNum)) {
            if (current && current.nama) executors.push(current);
            const rawVal = cleanValue(bodyAfterNum.replace(/^nama\b/i, ''));
            current = {
              nama: rawVal,
              nip: '',
              pangkatGol: '',
              jabatan: '',
              source: 'SPT',
              verificationStatus: 'Terdeteksi'
            };
            pendingField = rawVal ? null : 'nama';
            activeSubField = 'nama';
            continue;
          }

          // 2. Detect "Pangkat/Gol" label (e.g. "Pangkat/Gol : ..." or "2. Pangkat/Gol : ..." or "Pangkat / Golongan : -")
          if (/^(?:pangkat\s*\/?\s*gol(?:ongan)?|pangkat|golongan)\b\s*[:\-]?/i.test(bodyAfterNum)) {
            if (!current) {
              current = { nama: '', nip: '', pangkatGol: '', jabatan: '', source: 'SPT', verificationStatus: 'Terdeteksi' };
            }
            const rawVal = cleanValue(bodyAfterNum.replace(/^(?:pangkat\s*\/?\s*gol(?:ongan)?|pangkat|golongan)\b/i, ''));
            current.pangkatGol = isEmptyDash(rawVal) ? '-' : rawVal;
            pendingField = rawVal ? null : 'pangkatGol';
            activeSubField = 'pangkatGol';
            continue;
          }

          // 3. Detect "NIP" or "NIK" label (e.g. "NIP : ..." or "3. NIP : ...")
          if (/^(?:nip|nik)\b\s*[:\-]?/i.test(bodyAfterNum)) {
            if (!current) {
              current = { nama: '', nip: '', pangkatGol: '', jabatan: '', source: 'SPT', verificationStatus: 'Terdeteksi' };
            }
            const rawVal = cleanValue(bodyAfterNum.replace(/^(?:nip|nik)\b/i, ''));
            if (isEmptyDash(rawVal)) {
              current.nip = '-';
              pendingField = null;
            } else {
              const nipDigits = rawVal.match(/(\d{8}\s*\d{6}\s*\d\s*\d{3}|\d{16,18})/);
              current.nip = nipDigits ? nipDigits[1].replace(/\s+/g, ' ').trim() : rawVal;
              pendingField = rawVal ? null : 'nip';
            }
            activeSubField = 'nip';
            continue;
          }

          // 4. Detect "Jabatan" label (e.g. "Jabatan : ..." or "4. Jabatan : ...")
          if (/^jabatan\b\s*[:\-]?/i.test(bodyAfterNum)) {
            if (!current) {
              current = { nama: '', nip: '', pangkatGol: '', jabatan: '', source: 'SPT', verificationStatus: 'Terdeteksi' };
            }
            const rawVal = cleanValue(bodyAfterNum.replace(/^jabatan\b/i, ''));
            current.jabatan = isEmptyDash(rawVal) ? '-' : rawVal;
            pendingField = rawVal ? null : 'jabatan';
            activeSubField = 'jabatan';
            continue;
          }

          // 5. If previous line had a standalone label ("Nama :", "NIP :", etc.), assign this line's value to it
          if (pendingField && current) {
            const val = cleanValue(line);
            if (val) {
              if (pendingField === 'nip') {
                const nipDigits = val.match(/(\d{8}\s*\d{6}\s*\d\s*\d{3}|\d{16,18})/);
                current.nip = isEmptyDash(val) ? '-' : (nipDigits ? nipDigits[1].replace(/\s+/g, ' ').trim() : val);
              } else {
                current[pendingField] = isEmptyDash(val) ? '-' : val;
              }
              pendingField = null;
              continue;
            }
          }

          // 6. Inline NIP detection when label "NIP:" was omitted
          const inlineNip = bodyAfterNum.match(/\b(\d{8}\s*\d{6}\s*\d\s*\d{3}|\d{18})\b/);
          if (inlineNip) {
            if (!current) {
              current = { nama: '', nip: '', pangkatGol: '', jabatan: '', source: 'SPT', verificationStatus: 'Terdeteksi' };
            }
            current.nip = inlineNip[1].trim();
            activeSubField = 'nip';
            const leftoverName = bodyAfterNum.replace(inlineNip[0], '').replace(/NIP\.?/gi, '').trim();
            if (leftoverName && !current.nama) current.nama = leftoverName;
            continue;
          }

          // 7. New numbered person without explicit "Nama:" label (e.g., "1. Drs. Budi Santoso, M.Si")
          // Note: Only treat as new person if it's NOT sub-item 2/3/4 inside an existing unlabeled person
          if (itemNum !== null && bodyAfterNum.length >= 3) {
            const looksLikeRank = /^(?:pembina|penata|pengatur|juru)\b/i.test(bodyAfterNum);
            const looksLikeRole = /^(?:kepala|analis|perencana|pengelola|pengadministrasi|staf|pranata|fungsional|pelaksana)\b/i.test(bodyAfterNum);

            if (current && !current.pangkatGol && looksLikeRank) {
              current.pangkatGol = bodyAfterNum;
              activeSubField = 'pangkatGol';
              continue;
            }
            if (current && !current.jabatan && looksLikeRole) {
              current.jabatan = bodyAfterNum;
              activeSubField = 'jabatan';
              continue;
            }

            if (current && current.nama) executors.push(current);
            current = {
              nama: bodyAfterNum,
              nip: '',
              pangkatGol: '',
              jabatan: '',
              source: 'SPT',
              verificationStatus: 'Terdeteksi'
            };
            activeSubField = 'nama';
            continue;
          }

          // 8. Wrapped continuation line for the currently active sub-field
          if (current) {
            const cleanCont = cleanValue(line);
            if (!cleanCont) continue;
            if (activeSubField === 'jabatan') {
              current.jabatan = current.jabatan && current.jabatan !== '-'
                ? `${current.jabatan} ${cleanCont}`.trim()
                : cleanCont;
            } else if (activeSubField === 'pangkatGol') {
              current.pangkatGol = current.pangkatGol && current.pangkatGol !== '-'
                ? `${current.pangkatGol} ${cleanCont}`.trim()
                : cleanCont;
            } else if (activeSubField === 'nama' && !current.nip && !current.pangkatGol && !current.jabatan) {
              current.nama = `${current.nama} ${cleanCont}`.trim();
            }
          }
        }

        if (current && current.nama) {
          executors.push(current);
        }

        // Final cleanup & deduplication by NIP (or exact name+jabatan when NIP is absent/dash)
        const seenKeys = new Set();
        const uniqueExecutors = [];
        for (const ex of executors) {
          const cleanName = ex.nama
            .replace(/^(?:\d+\.\s*)?(?:nama|nip|pangkat\s*\/?\s*gol(?:ongan)?|jabatan)\s*[:\-]?\s*/i, '')
            .replace(/\s+(?:Pangkat\s*\/?\s*Gol(?:ongan)?|NIP|NIK|Jabatan)\s*[:;].*$/i, '')
            .replace(/\s+/g, ' ')
            .trim();
          if (!cleanName || /^[-–—]+$/.test(cleanName)) continue;
          ex.nama = cleanName;
          if (ex.pangkatGol === '-') ex.pangkatGol = '';
          if (ex.nip === '-') ex.nip = '';

          const normNip = Utils.normalizeNip(ex.nip);
          const dedupKey = normNip.length >= 8
            ? `NIP:${normNip}`
            : `NAME:${cleanName.toLowerCase()}|JAB:${(ex.jabatan || '').toLowerCase()}`;

          if (!seenKeys.has(dedupKey)) {
            seenKeys.add(dedupKey);
            uniqueExecutors.push(ex);
          }
        }

        return uniqueExecutors;
      },

      /**
       * Parses "Untuk" block:
       * - Takes primary task item #1 after "Untuk :" and stops before item #2 or administrative clauses
       *   (such as "Tidak menerima gratifikasi...", "Melaporkan hasil...", "Biaya perjalanan...").
       * - Separates Tujuan (Kabupaten/Kota), Waktu (19-20 November 2026 -> 19 s/d 20 November 2026),
       *   and clean Maksud Perjalanan.
       */
      parseUntukBlock(untukLines) {
        let tujuan = '';
        let tujuanPage = null;
        let tanggalMulai = '';
        let tanggalSelesai = '';
        let rawDateText = '';
        let waktuPage = null;
        const primaryLines = [];

        // Administrative / anti-gratification / reporting boilerplate patterns
        const adminStopRegex = /^(?:tidak\s+menerima\s+gratifikasi|ketentuan|catatan|biaya\s+perjalanan|segala\s+biaya|melaporkan\s+hasil|setelah\s+melaksanakan\s+tugas|demikian\s+surat\s+perintah|agar\s+dilaksanakan\s+dengan\s+penuh\s+tanggung\s+jawab)/i;

        // Track whether numbering restarted (e.g., item "1. Melaksanakan..." followed by another "1. Tidak menerima gratifikasi...")
        let sawPrimaryItemOne = false;

        for (let i = 0; i < untukLines.length; i++) {
          let line = untukLines[i].text.trim();
          if (i === 0) {
            line = line.replace(/^untuk\s*[:\-]?\s*/i, '').trim();
          }
          if (!line) continue;

          // Stop if point #2+ or a restarted point #1 (like "1. Tidak menerima gratifikasi...") is encountered
          const pointMatch = line.match(/^(\d{1,2})\.\s*(.*)$/);
          if (pointMatch) {
            const num = parseInt(pointMatch[1], 10);
            const rest = pointMatch[2].trim();
            if (num >= 2) break;
            if (num === 1 && sawPrimaryItemOne) break;
            if (num === 1 && adminStopRegex.test(rest)) break;
            if (num === 1) {
              sawPrimaryItemOne = true;
              line = rest;
            }
          }

          if (adminStopRegex.test(line)) {
            break;
          }

          primaryLines.push({ page: untukLines[i].page, text: line });
        }

        // Join primary assignment lines to parse across wrapped line breaks reliably
        const combinedPrimary = primaryLines.map(p => p.text).join(' ').replace(/\s+/g, ' ').trim();
        const firstPage = primaryLines.length > 0 ? primaryLines[0].page : 1;

        // 1. Extract Execution Date Range from primary assignment text
        // Supports: "19-20 November 2026", "19–20 November 2026", "19 s/d 20 November 2026", "19 sampai dengan 20 November 2026", "30 Nov 2026 s/d 2 Des 2026", "19 November 2026"
        const rangeDiffMonth = combinedPrimary.match(
          /(\d{1,2}\s+[A-Za-z]+\s+\d{4})\s*(?:s\.?\/?d\.?|sampai\s+dengan|\-|–|—)\s*(\d{1,2}\s+[A-Za-z]+\s+\d{4})/i
        );
        const rangeSameMonth = combinedPrimary.match(
          /(\d{1,2})\s*(?:s\.?\/?d\.?|sampai\s+dengan|\-|–|—)\s*(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/i
        );
        const singleDate = combinedPrimary.match(
          /(?:pada\s+tanggal|tanggal|tgl\.?|pada\s+hari\s+[a-z]+\s*,?)\s*(\d{1,2}\s+[A-Za-z]+\s+\d{4})/i
        ) || combinedPrimary.match(/\b(\d{1,2}\s+[A-Za-z]+\s+\d{4})\b/);

        let matchedDateSpan = '';
        if (rangeDiffMonth) {
          tanggalMulai = Utils.parseIndonesianDateToIso(rangeDiffMonth[1]);
          tanggalSelesai = Utils.parseIndonesianDateToIso(rangeDiffMonth[2]);
          rawDateText = `${rangeDiffMonth[1]} s/d ${rangeDiffMonth[2]}`;
          matchedDateSpan = rangeDiffMonth[0];
          waktuPage = firstPage;
        } else if (rangeSameMonth) {
          const d1 = rangeSameMonth[1];
          const d2 = rangeSameMonth[2];
          const m = rangeSameMonth[3];
          const y = rangeSameMonth[4];
          tanggalMulai = Utils.parseIndonesianDateToIso(`${d1} ${m} ${y}`);
          tanggalSelesai = Utils.parseIndonesianDateToIso(`${d2} ${m} ${y}`);
          rawDateText = `${d1} s/d ${d2} ${m} ${y}`;
          matchedDateSpan = rangeSameMonth[0];
          waktuPage = firstPage;
        } else if (singleDate) {
          tanggalMulai = Utils.parseIndonesianDateToIso(singleDate[1]);
          tanggalSelesai = tanggalMulai;
          rawDateText = singleDate[1];
          matchedDateSpan = singleDate[0];
          waktuPage = firstPage;
        }

        // Find exact page for date if multi-page
        if (matchedDateSpan) {
          const foundDateLine = primaryLines.find(pl => pl.text.includes(matchedDateSpan.slice(0, 8)));
          if (foundDateLine) waktuPage = foundDateLine.page;
        }

        // 2. Extract Destination (Kabupaten / Kota / Lokasi) ONLY from primary assignment text
        // Supports: "di Kabupaten Wonosobo", "di Kab. Wonosobo", "di Kab Wonosobo", "di Kota Semarang", "bertempat di ...", "ke Kabupaten ..."
        const destPatterns = [
          /\b(?:bertempat\s+di|di|ke)\s+((?:Kabupaten|Kab\.?|Kota)\s+[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,3}?)(?=\s+(?:pada\s+tanggal|mulai\s+tanggal|pada|tanggal|tgl\.?|selama|dalam\s+rangka|yang\s+dilaksanakan|provinsi|prov)\b|[,.;\r\n]|$)/i,
          /\b((?:Kabupaten|Kab\.?|Kota)\s+[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,3}?)(?=\s+(?:pada\s+tanggal|mulai\s+tanggal|pada|tanggal|tgl\.?|selama|dalam\s+rangka|yang\s+dilaksanakan|provinsi|prov)\b|[,.;\r\n]|$)/i,
          /\bbertempat\s+di\s+([^,.;\r\n]+?)(?=\s+(?:pada\s+tanggal|mulai\s+tanggal|pada|tanggal|tgl\.?|selama|dalam\s+rangka|yang\s+dilaksanakan)\b|[,.;\r\n]|$)/i
        ];

        let matchedDestSpan = '';
        for (const regex of destPatterns) {
          const m = combinedPrimary.match(regex);
          if (m && m[1]) {
            matchedDestSpan = m[0];
            tujuan = Utils.normalizeDestinationText(m[1]);
            tujuanPage = firstPage;
            break;
          }
        }

        if (tujuan) {
          const foundDestLine = primaryLines.find(pl => pl.text.toLowerCase().includes(tujuan.split(' ').pop().toLowerCase()));
          if (foundDestLine) tujuanPage = foundDestLine.page;
        }

        // 3. Extract clean Maksud Perjalanan
        // If "dalam rangka <KEGIATAN> di <TUJUAN> pada tanggal <WAKTU>", extract the core activity cleanly
        let maksud = combinedPrimary;
        const dalamRangkaMatch = combinedPrimary.match(/\bdalam\s+rangka\s+(.+)$/i);
        if (dalamRangkaMatch && dalamRangkaMatch[1]) {
          maksud = dalamRangkaMatch[1].trim();
        } else {
          maksud = maksud
            .replace(/^Melaksanakan\s+Perjalanan\s+Dinas(?:\s+(?:Dalam|Luar)\s+Daerah)?\s*/i, '')
            .trim();
        }

        // Strip trailing location & date clauses from Maksud Perjalanan so Tujuan, Waktu, and Maksud are cleanly separated
        if (matchedDateSpan) {
          const idxDate = maksud.indexOf(matchedDateSpan);
          if (idxDate > 8) {
            maksud = maksud.slice(0, idxDate).replace(/\s+(?:pada\s+tanggal|pada|tanggal|tgl\.?)\s*$/i, '').trim();
          }
        }
        maksud = Utils.normalizePurposeText(maksud);

        return {
          maksud,
          tujuan,
          tujuanPage,
          tanggalMulai,
          tanggalSelesai,
          rawDateText,
          waktuPage
        };
      },

      /**
       * Enriches extracted executor with Employee Database without overwriting ambiguous matches
       */
      enrichExecutorWithDatabase(exec) {
        const dbRecords = (AppState.employeeDatabase && AppState.employeeDatabase.records) || [];
        if (dbRecords.length === 0) {
          return {
            ...exec,
            verificationStatus: exec.nama ? 'Terdeteksi' : 'Perlu Diperiksa'
          };
        }

        const targetNip = Utils.normalizeNip(exec.nip);
        if (targetNip.length >= 8) {
          const nipMatches = dbRecords.filter(r => Utils.normalizeNip(r.nip) === targetNip);
          if (nipMatches.length === 1) {
            const match = nipMatches[0];
            return {
              nama: exec.nama || match.nama,
              nip: match.nip || exec.nip,
              pangkatGol: exec.pangkatGol || match.pangkatGol || '',
              jabatan: exec.jabatan || match.jabatan || '',
              source: 'SPT + DB Pegawai (NIP)',
              verificationStatus: 'Terdeteksi'
            };
          } else if (nipMatches.length > 1) {
            return {
              ...exec,
              source: 'SPT (Kandidat Ganda DB)',
              verificationStatus: 'Perlu Diperiksa'
            };
          }
        }

        // Fallback cautious name match when NIP is absent
        const normTargetName = Utils.normalizeNameForMatch(exec.nama);
        if (normTargetName.length >= 4) {
          const nameMatches = dbRecords.filter(r => Utils.normalizeNameForMatch(r.nama) === normTargetName);
          if (nameMatches.length === 1) {
            const match = nameMatches[0];
            return {
              nama: exec.nama,
              nip: exec.nip || match.nip || '',
              pangkatGol: exec.pangkatGol || match.pangkatGol || '',
              jabatan: exec.jabatan || match.jabatan || '',
              source: 'SPT + DB Pegawai (Nama)',
              verificationStatus: 'Terdeteksi'
            };
          } else if (nameMatches.length > 1) {
            // Multiple candidates with similar normalized names -> do NOT auto-replace
            return {
              ...exec,
              source: 'SPT (Nama Mirip Ganda)',
              verificationStatus: 'Perlu Diperiksa'
            };
          }
        }

        // External / Non-ASN or not in DB -> fully supported
        return {
          ...exec,
          source: exec.source || 'SPT (Non-DB / Eksternal)',
          verificationStatus: exec.nama ? 'Terdeteksi' : 'Perlu Diperiksa'
        };
      }
    };

    /**
     * 5C. EMPLOYEE DATABASE EXCEL/CSV PARSER SERVICE (SheetJS)
     */
    const EmployeeDbService = {
      async parseSpreadsheetFile(file) {
        if (typeof window.XLSX === 'undefined') {
          throw new Error('Pustaka SheetJS (XLSX) belum dimuat. Periksa koneksi internet Anda.');
        }

        const buffer = await file.arrayBuffer();
        const workbook = window.XLSX.read(buffer, { type: 'array', raw: false });
        const firstSheetName = workbook.SheetNames[0];
        if (!firstSheetName) {
          throw new Error('File spreadsheet tidak memiliki lembar kerja (sheet).');
        }

        const worksheet = workbook.Sheets[firstSheetName];
        // defval: '' and raw: false preserves NIP strings intact without scientific notation
        const rows = window.XLSX.utils.sheet_to_json(worksheet, { defval: '', raw: false });

        if (!rows || rows.length === 0) {
          throw new Error('Tidak ada baris data ditemukan di dalam file.');
        }

        const records = [];
        for (const row of rows) {
          const mapped = this.mapRowToEmployee(row);
          if (mapped && mapped.nama) {
            records.push(mapped);
          }
        }

        if (records.length === 0) {
          throw new Error('Kolom "Nama Lengkap" tidak ditemukan atau seluruh baris kosong.');
        }

        return {
          fileName: file.name,
          importedAt: new Date().toISOString(),
          records
        };
      },

      mapRowToEmployee(row) {
        let nama = '';
        let nip = '';
        let pangkatGol = '';
        let jabatan = '';

        for (const rawKey of Object.keys(row)) {
          const key = rawKey.toLowerCase().trim();
          const val = String(row[rawKey] ?? '').trim();

          if (!nama && (key.includes('nama') || key === 'pegawai')) {
            nama = val;
          } else if (!nip && (key.includes('nip') || key.includes('nik'))) {
            // Preserve all digits strictly as string
            nip = val.replace(/^'+/, '').trim();
          } else if (!pangkatGol && (key.includes('pangkat') || key.includes('gol'))) {
            pangkatGol = val;
          } else if (!jabatan && key.includes('jabatan')) {
            jabatan = val;
          }
        }

        return { nama, nip, pangkatGol, jabatan };
      }
    };

    /**
     * 6. PDF PREVIEW SERVICE (PDF.js)
     */
    const PdfPreviewService = {
      isLibReady() {
        return typeof window.pdfjsLib !== 'undefined';
      },

      initWorker() {
        if (this.isLibReady()) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc =
            'vendor/pdf.worker.min.js';
        }
      },

      async loadPdfFromArrayBuffer(arrayBuffer) {
        if (!this.isLibReady()) {
          throw new Error('Pustaka PDF.js belum tersedia.');
        }
        const loadingTask = window.pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
        return await loadingTask.promise;
      },

      async renderPage(pdfDoc, pageNum, scale, canvas) {
        if (!pdfDoc || !canvas) return;
        const page = await pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale });
        const context = canvas.getContext('2d');

        // Support High-DPI screens cleanly
        const outputScale = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = Math.floor(viewport.width) + 'px';
        canvas.style.height = Math.floor(viewport.height) + 'px';

        const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null;
        await page.render({
          canvasContext: context,
          transform,
          viewport
        }).promise;
      }
    };

    /**
     * 7. DOCX PREVIEW SERVICE (Mammoth.js Basic Renderer)
     */
    const DocxPreviewService = {
      isLibReady() {
        return typeof window.mammoth !== 'undefined';
      },

      async renderToHtml(arrayBuffer) {
        if (!this.isLibReady()) {
          throw new Error('Pustaka Mammoth.js belum dimuat.');
        }
        if (!arrayBuffer || arrayBuffer.byteLength === 0) {
          throw new Error('Buffer dokumen DOCX kosong.');
        }
        const result = await window.mammoth.convertToHtml({ arrayBuffer: arrayBuffer.slice(0) });
        return result.value || '<p><em>(Dokumen master kosong atau tidak memiliki teks yang dapat dirender)</em></p>';
      },

      /**
       * Reads actual page dimensions (w:pgSz) and margins (w:pgMar) in twips from word/document.xml
       * 1 inch = 1440 twips = 96 px (so 1 twip = 96 / 1440 = 1 / 15 px)
       */
      async extractPageMetrics(arrayBuffer) {
        if (!arrayBuffer || typeof window.JSZip === 'undefined') return null;
        try {
          const zip = await window.JSZip.loadAsync(arrayBuffer.slice(0));
          const docFile = zip.file('word/document.xml');
          if (!docFile) return null;
          const xmlText = await docFile.async('string');
          const parser = new DOMParser();
          const xmlDoc = parser.parseFromString(xmlText, 'application/xml');

          const pgSz = xmlDoc.getElementsByTagName('w:pgSz')[0];
          const pgMar = xmlDoc.getElementsByTagName('w:pgMar')[0];
          if (!pgSz && !pgMar) return null;

          const twipsToPx = (twips, fallbackPx) => {
            const num = parseInt(twips, 10);
            return !isNaN(num) && num >= 0 ? Math.round(num / 15) : fallbackPx;
          };

          const widthTwips = pgSz ? pgSz.getAttribute('w:w') : null;
          const heightTwips = pgSz ? pgSz.getAttribute('w:h') : null;

          const topTwips = pgMar ? pgMar.getAttribute('w:top') : null;
          const rightTwips = pgMar ? pgMar.getAttribute('w:right') : null;
          const bottomTwips = pgMar ? pgMar.getAttribute('w:bottom') : null;
          const leftTwips = pgMar ? pgMar.getAttribute('w:left') : null;

          return {
            widthPx: twipsToPx(widthTwips, 816),
            heightPx: twipsToPx(heightTwips, 1248),
            marginTopPx: twipsToPx(topTwips, 76),
            marginRightPx: twipsToPx(rightTwips, 95),
            marginBottomPx: twipsToPx(bottomTwips, 76),
            marginLeftPx: twipsToPx(leftTwips, 113)
          };
        } catch (err) {
          console.warn('Unable to parse master DOCX page metrics:', err);
          return null;
        }
      }
    };

    /**
     * 8. PREVIEW CONTROLLER (Unified Preview Manager)
     */

    const PhotoManager = {
      busy:false, serial:0, dragId:null,
      state(){return AppState.documentationPhotos;},
      status(text){const el=document.getElementById('docPhotoStatus'); if(el) el.textContent=text;},
      async image(src){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(new Error('Gambar tidak dapat dibaca'));im.src=src;});},
      async compress(file){
        if(!['image/jpeg','image/png','image/webp'].includes(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) throw new Error('Format foto tidak didukung');
        if(file.size>20*1024*1024) throw new Error('Ukuran file melebihi 20 MB');
        const url=URL.createObjectURL(file);
        try{
          const im=await this.image(url), ratio=Math.min(1,1800/Math.max(im.naturalWidth,im.naturalHeight));
          const w=Math.max(1,Math.round(im.naturalWidth*ratio)),h=Math.max(1,Math.round(im.naturalHeight*ratio));
          const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
          const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas tidak tersedia');ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(im,0,0,w,h);
          const dataUrl=canvas.toDataURL('image/jpeg',0.85);if(!dataUrl.startsWith('data:image/jpeg;'))throw new Error('Kompresi gagal');
          return {id:globalThis.crypto?.randomUUID?.() || Date.now()+'-'+Math.random().toString(36).slice(2),name:file.name,original:dataUrl,dataUrl,width:w,height:h,caption:'',rotation:0,crop:'original'};
        }finally{URL.revokeObjectURL(url);}
      },
      async add(files){
        if(this.busy){this.status('Masih memproses foto.');return;}
        const all=Array.from(files||[]), state=this.state(), slots=30-state.items.length;
        if(!all.length)return;if(slots<=0){this.status('Batas 30 foto tercapai.');return;}
        const batch=all.slice(0,slots), ticket=++this.serial;this.busy=true;this.render();let count=0;const errors=[];
        try{for(let i=0;i<batch.length;i++){
          if(ticket!==this.serial||this.state()!==state)return;
          this.status('Memproses foto '+(i+1)+'/'+batch.length+'…');
          try{const item=await this.compress(batch[i]);if(ticket!==this.serial||this.state()!==state)return;state.items.push(item);count++;}catch(e){errors.push(batch[i].name+': '+e.message);}
        }}finally{if(ticket===this.serial){this.busy=false;this.changed();this.status(count+' foto ditambahkan. '+(all.length>batch.length?'Sebagian foto melewati batas 30. ':'')+errors.join(' | '));}}
      },
      changed(){this.render();AppController.updateFinalizationSummary();AppController.recalculateProgress();if(AppState.activeStep===5)AppController.updateFinishSummary();},
      reset(){this.serial++;this.busy=false;this.dragId=null;this.status('');this.render();},
      move(id,delta){if(this.busy)return;const a=this.state().items,i=a.findIndex(p=>p.id===id),j=i+delta;if(i<0||j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];this.changed();},
      drop(id){if(this.busy)return;const a=this.state().items,i=a.findIndex(p=>p.id===this.dragId),j=a.findIndex(p=>p.id===id);this.dragId=null;if(i<0||j<0||i===j)return;const p=a.splice(i,1)[0];a.splice(j,0,p);this.changed();},
      remove(id){if(this.busy)return;this.state().items=this.state().items.filter(p=>p.id!==id);this.changed();},
      clear(){if(this.busy||!this.state().items.length)return;Utils.showConfirmDialog({title:'Hapus seluruh foto?',message:'Foto pada laporan aktif akan dihapus.',confirmText:'Hapus Foto',onConfirm:()=>{this.state().items=[];this.changed();}});},
      async transform(id,action){
        if(this.busy)return;const state=this.state(),p=state.items.find(x=>x.id===id);if(!p)return;
        const ticket=++this.serial;this.busy=true;this.render();
        try{
          const rotation=action==='reset'?0:action==='rotate'?(p.rotation+90)%360:p.rotation;
          const crop=action==='reset'?'original':action==='rotate'?p.crop:action;
          const im=await this.image(p.original);if(ticket!==this.serial||state!==this.state())return;
          const rotated=document.createElement('canvas'),swap=rotation%180!==0;rotated.width=swap?im.height:im.width;rotated.height=swap?im.width:im.height;
          const ctx=rotated.getContext('2d');ctx.translate(rotated.width/2,rotated.height/2);ctx.rotate(rotation*Math.PI/180);ctx.drawImage(im,-im.width/2,-im.height/2);
          let w=rotated.width,h=rotated.height;const r=crop==='4:3'?4/3:crop==='1:1'?1:crop==='16:9'?16/9:0;
          if(r){if(w/h>r)w=Math.round(h*r);else h=Math.round(w/r);}
          const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;canvas.getContext('2d').drawImage(rotated,(rotated.width-w)/2,(rotated.height-h)/2,w,h,0,0,w,h);
          p.dataUrl=canvas.toDataURL('image/jpeg',0.85);p.width=w;p.height=h;p.rotation=rotation;p.crop=crop;this.status('Foto diperbarui.');
        }catch(e){this.status('Gagal mengedit foto: '+e.message);}finally{if(ticket===this.serial){this.busy=false;this.changed();}}
      },
      render(){
        const list=document.getElementById('docPhotoList');if(!list)return;
        const state=this.state(), a=state.items;document.getElementById('docPhotoCount').textContent=a.length+' Foto • '+Math.ceil(a.length/Number(state.layoutPerPage||1))+' kelompok';
        document.getElementById('docPhotoPick').disabled=this.busy;list.replaceChildren();
        document.querySelectorAll('input[name="photoLayout"]').forEach(el=>el.checked=el.value===state.layoutPerPage);
        if(!a.length){const e=document.createElement('p');e.className='p-4 rounded-[9px] bg-warmbg nb-border text-center text-xs';e.textContent='Belum ada foto dokumentasi yang ditambahkan.';list.append(e);return;}
        const button=(label,fn,disabled=false)=>{const b=document.createElement('button');b.type='button';b.className='nb-btn bg-white px-2 py-1 text-[11px] font-bold';b.textContent=label;b.disabled=disabled||this.busy;b.onclick=fn;return b;};
        a.forEach((p,i)=>{
          const card=document.createElement('div');card.className='nb-border bg-ivory rounded-[9px] p-2 space-y-2';card.draggable=!this.busy;card.ondragstart=e=>{this.dragId=p.id;e.dataTransfer.setData('text/plain',p.id);e.dataTransfer.effectAllowed='move';};card.ondragover=e=>e.preventDefault();card.ondrop=e=>{e.preventDefault();this.drop(p.id);};card.ondragend=()=>this.dragId=null;
          const top=document.createElement('div');top.className='flex gap-2 items-start';const img=document.createElement('img');img.src=p.dataUrl;img.alt='Foto '+(i+1);img.className='w-24 h-20 object-contain bg-warmbg rounded nb-border shrink-0';img.draggable=false;
          const info=document.createElement('div');info.className='flex-1 min-w-0 text-xs';const name=document.createElement('div');name.className='font-bold break-all';name.textContent=(i+1)+'. '+p.name;const dims=document.createElement('div');dims.className='font-mono text-[10px]';dims.textContent=p.width+' × '+p.height+' px • JPEG';info.append(name,dims);top.append(img,info);card.append(top);
          const tools=document.createElement('div');tools.className='flex flex-wrap gap-1.5';tools.append(button('↑',()=>this.move(p.id,-1),i===0),button('↓',()=>this.move(p.id,1),i===a.length-1),button('Putar 90°',()=>this.transform(p.id,'rotate')),button('Reset Foto',()=>this.transform(p.id,'reset')),button('Hapus',()=>this.remove(p.id)));
          const crop=document.createElement('select');crop.className='nb-input text-xs py-1';crop.title='Crop tengah foto';for(const v of ['original','4:3','1:1','16:9']){const o=document.createElement('option');o.value=v;o.textContent=v==='original'?'Tanpa crop':'Crop '+v;crop.append(o);}crop.value=p.crop;crop.disabled=this.busy;crop.onchange=()=>this.transform(p.id,crop.value);tools.append(crop);card.append(tools);
          const caption=document.createElement('textarea');caption.rows=2;caption.className='nb-input w-full text-xs';caption.placeholder='Keterangan foto (opsional)';caption.value=p.caption;caption.maxLength=500;caption.oninput=()=>{p.caption=caption.value;PreviewController.scheduleLiveRefresh();AppController.recalculateProgress();};card.append(caption);list.append(card);
        });
      }
    };

    const LiveReportRenderer = {
      getEffectiveSigners() {
        const rd = AppState.reportData;
        const allValid = (rd.pelaksana || [])
          .map((p, idx) => ({ ...p, originalIndex: idx }))
          .filter(p => p && p.nama && p.nama.trim().length > 0);

        const cfg = rd.signerConfig || { mode: 'all', showNumbering: true, selectedIndices: [] };
        if (cfg.mode === 'selected') {
          const selectedSet = new Set(cfg.selectedIndices || []);
          return allValid.filter(p => selectedSet.has(p.originalIndex));
        }
        return allValid;
      },

      escapeHtml(str) {
        return String(str || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      },

      formatOptionalReportDate(isoDate) {
        if (!isoDate) return '';
        const monthNames = [
          'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
          'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
        ];
        const parts = isoDate.split('-').map(Number);
        if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
        return `${parts[2]} ${monthNames[parts[1] - 1]} ${parts[0]}`;
      },

      buildHtml() {
        const rd = AppState.reportData;
        const fmt = AppState.selectedPaperFormat || 'A4';
        const title = (rd.judulLaporan || 'LAPORAN PERJALANAN DINAS').trim().toUpperCase();
        const dasar = (rd.dasar || '').trim();
        const tujuan = (rd.tujuan || '').trim();
        const waktu = (rd.waktu || '').trim();
        const maksud = (rd.maksudPerjalanan || '').trim();

        const validExecutors = (rd.pelaksana || []).filter(p => p && p.nama && p.nama.trim().length > 0);
        const narrativeRaw = (AppState.generatedNarrative || '').trim();
        const paragraphs = narrativeRaw
          ? narrativeRaw.split(/\r?\n+/).map(p => p.trim()).filter(Boolean)
          : [];

        const effectiveSigners = this.getEffectiveSigners();
        const showSignerNumbering = rd.signerConfig ? rd.signerConfig.showNumbering !== false : true;

        const photos = (AppState.documentationPhotos && AppState.documentationPhotos.items) || [];
        const docNotes = (AppState.documentationPhotos && AppState.documentationPhotos.generalNotes || '').trim();

        const renderValOrHint = (val, hintText) => {
          if (val) return this.escapeHtml(val);
          return `<span class="live-report-placeholder-hint">[${this.escapeHtml(hintText)}]</span>`;
        };

        const pelaksanaHtml = validExecutors.length > 0
          ? `<table style="width:100%; border-collapse:collapse;">
              ${validExecutors.map((p, idx) => `
                <tr>
                  <td style="width:24px; vertical-align:top; padding:1px 0;">${idx + 1}.</td>
                  <td style="vertical-align:top; padding:1px 0;">${this.escapeHtml(p.nama.replace(/^\d+\.\s*/, '').trim())}</td>
                </tr>
              `).join('')}
            </table>`
          : `<span class="live-report-placeholder-hint">[Belum ada pelaksana diisi pada Bagian V]</span>`;

        const narrativeHtml = paragraphs.length > 0
          ? `<div class="live-report-narrative">
              ${paragraphs.map(p => `<p>${this.escapeHtml(p)}</p>`).join('')}
            </div>`
          : `<div style="padding:8px 0;"><span class="live-report-placeholder-hint">[Narasi hasil pelaksanaan tugas pada Bagian VI belum diisi]</span></div>`;

        const signersHtml = effectiveSigners.length > 0
          ? `<table style="width:100%; border-collapse:collapse; margin-top:10px;">
              ${effectiveSigners.map((s, idx) => {
                const cleanName = s.nama.replace(/^\d+\.\s*/, '').trim();
                return `
                  <tr>
                    ${showSignerNumbering ? `<td style="width:24px; vertical-align:bottom; padding:12px 0 4px 0;">${idx + 1}.</td>` : ''}
                    <td style="width:56%; vertical-align:bottom; padding:12px 8px 4px 0;">${this.escapeHtml(cleanName)}</td>
                    <td style="width:40%; vertical-align:bottom; padding:12px 0 4px 0; letter-spacing:1.5px;">........................................</td>
                  </tr>
                `;
              }).join('')}
            </table>`
          : `<div style="margin-top:8px;"><span class="live-report-placeholder-hint">[Belum ada pelaksana dipilih untuk tanda tangan]</span></div>`;

        const optionalDateHtml = (rd.includeTanggalLaporan && rd.tanggalLaporan)
          ? `<div style="text-align:center; margin-top:-12px; margin-bottom:16px; font-size:10.5pt;">Tanggal: ${this.escapeHtml(this.formatOptionalReportDate(rd.tanggalLaporan))}</div>`
          : '';

        const docSectionHtml = photos.length > 0
          ? (docNotes ? this.escapeHtml(docNotes) : '')
          : (docNotes
              ? `<div style="margin-top:4px;">${this.escapeHtml(docNotes)}</div>`
              : `<div style="margin-top:4px;"><span class="live-report-placeholder-hint">[Lampiran foto diatur pada Step 03 — Dokumentasi]</span></div>`);

        const perPage = [1,2,4].includes(Number(AppState.documentationPhotos.layoutPerPage)) ? Number(AppState.documentationPhotos.layoutPerPage) : 1;
        const photoGroups=[];
        for(let i=0;i<photos.length;i+=perPage){
          const group=photos.slice(i,i+perPage);
          photoGroups.push(`<div style="display:grid;grid-template-columns:repeat(${perPage===4?2:1},minmax(0,1fr));gap:12px;margin:0 0 18px;break-inside:avoid;">${group.map(p=>{
            const src=String(p.dataUrl||'');if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src))return '';
            const maxH=perPage===1?(fmt==='F4'?205:180):perPage===2?(fmt==='F4'?112:95):(fmt==='F4'?105:90);
            return `<figure style="margin:0;text-align:center;break-inside:avoid;min-width:0;"><img src="${src}" alt="Foto dokumentasi" style="display:block;margin:0 auto;width:auto;max-width:100%;height:auto;max-height:${maxH}mm;" width="${Number(p.width)||1}" height="${Number(p.height)||1}">${p.caption?`<figcaption style="font-size:10pt;line-height:1.3;white-space:pre-wrap;margin-top:5px;">${this.escapeHtml(p.caption)}</figcaption>`:''}</figure>`;
          }).join('')}</div>`);
        }
        return `
          <div class="live-report-title">${this.escapeHtml(title)}</div>
          ${optionalDateHtml}

          <table class="live-report-table">
            <tr>
              <td style="width:30px; font-weight:700;">I.</td>
              <td style="width:185px; font-weight:700;">DASAR</td>
              <td style="width:16px;">:</td>
              <td>${renderValOrHint(dasar, 'Nomor SPT belum diisi')}</td>
            </tr>
            <tr>
              <td style="font-weight:700;">II.</td>
              <td style="font-weight:700;">TUJUAN</td>
              <td>:</td>
              <td>${renderValOrHint(tujuan, 'Tujuan perjalanan belum diisi')}</td>
            </tr>
            <tr>
              <td style="font-weight:700;">III.</td>
              <td style="font-weight:700;">WAKTU</td>
              <td>:</td>
              <td>${renderValOrHint(waktu, 'Waktu pelaksanaan belum diisi')}</td>
            </tr>
            <tr>
              <td style="font-weight:700;">IV.</td>
              <td style="font-weight:700;">MAKSUD PERJALANAN</td>
              <td>:</td>
              <td style="text-align:justify;">${renderValOrHint(maksud, 'Maksud perjalanan belum diisi')}</td>
            </tr>
            <tr>
              <td style="font-weight:700;">V.</td>
              <td style="font-weight:700;">PELAKSANA</td>
              <td>:</td>
              <td>${pelaksanaHtml}</td>
            </tr>
            <tr>
              <td style="font-weight:700; padding-top:8px;">VI.</td>
              <td style="font-weight:700; padding-top:8px;">HASIL</td>
              <td style="padding-top:8px;">:</td>
              <td style="padding-top:8px;"></td>
            </tr>
          </table>

          <div style="margin-top:4px; margin-bottom:14px;">
            ${narrativeHtml}
          </div>

          <table class="live-report-table" style="margin-bottom:24px;">
            <tr>
              <td style="width:30px; font-weight:700;">VII.</td>
              <td style="width:185px; font-weight:700;">Dokumentasi</td>
              <td style="width:16px;">:</td>
              <td>${docSectionHtml}</td>
            </tr>
          </table>

          ${photoGroups.join('')}
          <div style="margin-top:26px; page-break-inside:avoid;">
            <div style="font-weight:700; margin-bottom:4px;">Yang Melaksanakan Tugas</div>
            ${signersHtml}
          </div>
        `;
      }
    };

    const PreviewController = {
      liveDebounceTimer: null,
      renderSerial: 0,
      scheduleLiveRefresh() {
        if (AppState.previewState.source !== 'live') return;
        clearTimeout(this.liveDebounceTimer);
        this.liveDebounceTimer = setTimeout(() => this.render(), 150);
      },
      setSource(source) {
        if(source==='final'||AppState.previewState.source==='final') AppState.previewState.currentPage=1;
        AppState.previewState.source = source;
        this.render();
      },

      zoomIn() {
        AppState.previewState.zoom = Math.min(2.2, +(AppState.previewState.zoom + 0.15).toFixed(2));
        this.render();
      },

      zoomOut() {
        AppState.previewState.zoom = Math.max(0.5, +(AppState.previewState.zoom - 0.15).toFixed(2));
        this.render();
      },

      async fitToWidth() {
        const viewportEl = document.getElementById('previewViewport');
        if (!viewportEl) return;
        const availableWidth = viewportEl.clientWidth - 48;

        const activePdf = AppState.previewState.source==='final'?PdfExporter.pdfDoc:AppState.previewState.source==='spt'?AppState.sptDocument.pdfDoc:null;
        if (activePdf) {
          try {
            const page = await activePdf.getPage(AppState.previewState.currentPage);
            const unscaledViewport = page.getViewport({ scale: 1.0 });
            const idealScale = Math.max(0.5, Math.min(2.0, +(availableWidth / unscaledViewport.width).toFixed(2)));
            AppState.previewState.zoom = idealScale;
          } catch (e) {
            AppState.previewState.zoom = 1.0;
          }
        } else {
          const fmt = AppState.selectedPaperFormat;
          const m = AppState.previewState.masterPageMetrics[fmt];
          AppState.previewState.zoom = Math.max(0.25, Math.min(2, availableWidth / (m ? m.widthPx : fmt === 'A4' ? 794 : 816)));
        }
        this.render();
      },

      prevPage() {
        if (AppState.previewState.currentPage > 1) {
          AppState.previewState.currentPage--;
          this.render();
        }
      },

      nextPage() {
        const count=AppState.previewState.source==='final'?(PdfExporter.pdfDoc?.numPages||0):AppState.sptDocument.numPages;
        if (AppState.previewState.currentPage < count) {
          AppState.previewState.currentPage++;
          this.render();
        }
      },

      toggleFullscreen() {
        const container = document.getElementById('previewContainer');
        const btn = document.getElementById('btnToggleFullscreen');
        AppState.previewState.isFullscreen = !AppState.previewState.isFullscreen;

        if (AppState.previewState.isFullscreen) {
          container.classList.add('preview-fullscreen');
          btn.innerHTML = '<i data-lucide="minimize" class="w-3.5 h-3.5"></i>';
        } else {
          container.classList.remove('preview-fullscreen');
          btn.innerHTML = '<i data-lucide="maximize" class="w-3.5 h-3.5"></i>';
        }
        if (window.lucide) window.lucide.createIcons();
      },

      async render() {
        const serial = ++this.renderSerial;
        const { source, currentPage, zoom } = AppState.previewState;
        const liveFrame = document.getElementById('liveReportFrame');
        const liveWrapper = document.getElementById('liveReportWrapper');
        liveFrame.classList.add('hidden');
        document.getElementById('livePreviewDisclaimer').classList.add('hidden');
        document.getElementById('btnPreviewSourceLive').className = `nb-btn px-2.5 py-1 text-xs inline-flex items-center gap-1 ${source === 'live' ? 'bg-softpink font-extrabold' : 'bg-white font-bold'}`;

        // Update Source Buttons
        const btnSpt = document.getElementById('btnPreviewSourceSpt');
        const btnMaster = document.getElementById('btnPreviewSourceMaster');
        btnSpt.className = `nb-btn px-2.5 py-1 text-xs inline-flex items-center gap-1 ${source === 'spt' ? 'bg-mutedblue font-extrabold' : 'bg-white font-bold'}`;
        btnMaster.className = `nb-btn px-2.5 py-1 text-xs inline-flex items-center gap-1 ${source === 'master' ? 'bg-sage font-extrabold' : 'bg-white font-bold'}`;

        const btnFinal=document.getElementById('btnPreviewSourceFinal');
        if(btnFinal)btnFinal.className=`nb-btn px-2.5 py-1 text-xs inline-flex items-center gap-1 ${source==='final'?'bg-softpink font-extrabold':'bg-white font-bold'}`;
        // Update Zoom Indicator
        document.getElementById('zoomLevelLabel').textContent = Math.round(zoom * 100) + '%';

        const emptyState = document.getElementById('previewEmptyState');
        const pdfWrapper = document.getElementById('pdfCanvasWrapper');
        const docxWrapper = document.getElementById('docxHtmlWrapper');
        const pdfNavGroup = document.getElementById('pdfPageNavGroup');
        const docxDisclaimer = document.getElementById('docxPreviewDisclaimer');
        const footerInfo = document.getElementById('previewFooterInfo');

        // Hide all view layers initially
        emptyState.classList.add('hidden');
        pdfWrapper.classList.add('hidden');
        docxWrapper.classList.add('hidden');
        pdfNavGroup.classList.add('hidden');
        pdfNavGroup.classList.remove('flex');
        docxDisclaimer.classList.add('hidden');

        if (source === 'final') {
          const doc=PdfExporter.pdfDoc;
          if(!doc||!PdfExporter.same(WordExporter.snapshot(),PdfExporter.previewSnapshot)){this.setSource('live');return;}
          pdfWrapper.classList.remove('hidden');pdfNavGroup.classList.remove('hidden');pdfNavGroup.classList.add('flex');
          const p=Math.min(Math.max(1,currentPage),doc.numPages);
          document.getElementById('pdfPageIndicator').textContent=`${p} / ${doc.numPages}`;
          footerInfo.textContent=`PDF final — ${AppState.selectedPaperFormat} • Halaman ${p}/${doc.numPages} • sesuai file PDF unduhan`;
          try{const canvas=document.createElement('canvas');canvas.id='pdfRenderCanvas';canvas.className='block';await PdfPreviewService.renderPage(doc,p,zoom,canvas);if(serial===this.renderSerial)pdfWrapper.replaceChildren(canvas);}catch(e){if(serial===this.renderSerial)Utils.showToast('Pratinjau PDF gagal. Coba Refresh atau unduh PDF.','warning');}
          return;
        }
        if (source === 'live') {
          const fmt = AppState.selectedPaperFormat || 'A4';
          const master = AppState.masterTemplates[fmt];
          let m = AppState.previewState.masterPageMetrics[fmt];
          if (!m && master && master.arrayBuffer) {
            m = await DocxPreviewService.extractPageMetrics(master.arrayBuffer);
            if (serial !== this.renderSerial) return;
            if (m) AppState.previewState.masterPageMetrics[fmt] = m;
          }
          // Both output formats use one report layout. Master geometry supplies page size only.
          // Standard margins: top 10 mm, right 12.5 mm, bottom 10 mm, left 20 mm.
          m = m || {widthPx:fmt==='A4'?794:816,heightPx:fmt==='A4'?1123:1248};
          Object.assign(liveWrapper.style,{width:m.widthPx+'px',minHeight:m.heightPx+'px',padding:'10mm 12.5mm 10mm 20mm',transform:`scale(${zoom})`});
          document.getElementById('liveReportContent').innerHTML = LiveReportRenderer.buildHtml();
          liveFrame.classList.remove('hidden');
          liveFrame.style.width = (m.widthPx*zoom)+'px';
          liveFrame.style.height = (liveWrapper.offsetHeight*zoom)+'px';
          for(const im of liveWrapper.querySelectorAll('img')) { if(!im.complete) im.addEventListener('load',()=>{if(serial===this.renderSerial)liveFrame.style.height=(liveWrapper.offsetHeight*zoom)+'px';},{once:true}); }
          document.getElementById('livePreviewDisclaimer').classList.remove('hidden');
          document.getElementById('livePreviewPageSpecBadge').textContent=fmt+' Portrait';
          footerInfo.textContent='Live Laporan — '+fmt+' • Margin seragam A4/F4 • HTML alur kontinu · pilih PDF Final untuk melihat halaman cetak';
          return;
        }
        if (source === 'spt') {
          if (!AppState.sptDocument.pdfDoc) {
            emptyState.classList.remove('hidden');
            const emptyIconWrap = emptyState.querySelector('div');
            if (emptyIconWrap) emptyIconWrap.className = 'w-12 h-12 mx-auto mb-3 rounded-[10px] bg-mutedblue nb-border flex items-center justify-center';
            document.getElementById('previewEmptyTitle').textContent = 'Dokumen SPT Belum Dimuat';
            document.getElementById('previewEmptyDesc').textContent = 'Unggah file PDF SPT pada panel Step 01 untuk melihat pratinjau halaman di sini.';
            const actBtn = document.getElementById('previewEmptyActionBtn');
            actBtn.className = 'nb-btn bg-mutedblue px-3.5 py-1.5 text-xs font-extrabold inline-flex items-center gap-1.5';
            actBtn.innerHTML = '<i data-lucide="upload" class="w-3.5 h-3.5"></i> Unggah PDF SPT';
            actBtn.onclick = () => document.getElementById('sptFileInput').click();
            footerInfo.textContent = 'Sumber: SPT PDF (Kosong)';
            if (window.lucide) window.lucide.createIcons();
            return;
          }

          // Render PDF Page
          pdfWrapper.classList.remove('hidden');
          pdfNavGroup.classList.remove('hidden');
          pdfNavGroup.classList.add('flex');
          document.getElementById('pdfPageIndicator').textContent = `${currentPage} / ${AppState.sptDocument.numPages}`;
          footerInfo.textContent = `SPT PDF: ${AppState.sptDocument.fileName} (Hal ${currentPage}/${AppState.sptDocument.numPages})`;

          try {
            const canvas = document.getElementById('pdfRenderCanvas');
            await PdfPreviewService.renderPage(AppState.sptDocument.pdfDoc, currentPage, zoom, canvas);
          } catch (err) {
            console.error('PDF Render Error:', err);
            Utils.showToast('Gagal merender halaman PDF.', 'error');
          }

        } else if (source === 'master') {
          docxDisclaimer.classList.remove('hidden');
          const fmt = AppState.selectedPaperFormat || 'A4';
          const activeMaster = AppState.masterTemplates ? AppState.masterTemplates[fmt] : null;

          // Authentic Portrait Dimensions (96 DPI equivalent: A4=794x1123px, F4=816x1248px) — never stretch A4 to F4
          if (fmt === 'A4') {
            docxWrapper.style.width = '794px';
            docxWrapper.style.minHeight = '1123px';
          } else {
            docxWrapper.style.width = '816px';
            docxWrapper.style.minHeight = '1248px';
          }

          if (!activeMaster || !activeMaster.arrayBuffer) {
            emptyState.classList.remove('hidden');
            const emptyIconWrap = emptyState.querySelector('div');
            if (emptyIconWrap) emptyIconWrap.className = 'w-12 h-12 mx-auto mb-3 rounded-[10px] bg-sage nb-border flex items-center justify-center';
            document.getElementById('previewEmptyTitle').textContent = `Master Laporan ${fmt} Portrait Belum Dimuat`;
            document.getElementById('previewEmptyDesc').textContent = `Silakan impor file Master Laporan Word (.docx) untuk format ${fmt} Portrait melalui menu Settings > Master Laporan.`;
            const actBtn = document.getElementById('previewEmptyActionBtn');
            actBtn.className = 'nb-btn bg-lavender px-3.5 py-1.5 text-xs font-extrabold inline-flex items-center gap-1.5';
            actBtn.innerHTML = '<i data-lucide="settings" class="w-3.5 h-3.5"></i> Buka Settings Master';
            actBtn.onclick = () => SettingsController.openModal('master');
            footerInfo.textContent = `Sumber: Master DOCX ${fmt} Portrait (Kosong)`;
            if (window.lucide) window.lucide.createIcons();
            return;
          }

          docxWrapper.classList.remove('hidden');
          docxWrapper.style.transform = `scale(${zoom})`;
          footerInfo.textContent = `Master DOCX (${fmt} Portrait • ${activeMaster.dimensionsLabel}): ${activeMaster.fileName}`;

          try {
            const html = await DocxPreviewService.renderToHtml(activeMaster.arrayBuffer);
            document.getElementById('docxHtmlContent').innerHTML = html;
          } catch (err) {
            console.error('DOCX Render Error:', err);
            document.getElementById('docxHtmlContent').innerHTML =
              `<div class="p-4 bg-softpink/30 nb-border rounded text-xs font-mono">Gagal merender pratinjau DOCX: ${err.message}</div>`;
          }
        }
      }
    };

    /**
     * 9. SETTINGS CONTROLLER (Manual Save, Draft Isolation, IndexedDB, JSON Backup)
     */
    const SettingsController = {
      STORAGE_KEY_SETTINGS: 'saved_settings_v1',
      STORAGE_KEY_MASTERS: 'master_templates_v2',
      STORAGE_KEY_EMPLOYEE_DB: 'employee_database_v1',
      LEGACY_STORAGE_KEY_MASTER: 'master_template_v1',

      async loadFromStorage() {
        const storedSettings = await StorageService.getItem(this.STORAGE_KEY_SETTINGS);
        if (storedSettings) {
          AppState.savedSettings = {
            ...DefaultConfigFactory.createDefaultSettings(),
            ...storedSettings
          };
        }
        if (AppState.savedSettings.format?.paperDefaultRevision !== 2) {
          AppState.savedSettings.format = {...AppState.savedSettings.format, paperSize:'A4', paperDefaultRevision:2};
          await StorageService.setItem(this.STORAGE_KEY_SETTINGS, AppState.savedSettings);
        }
        AppState.draftSettings = Utils.deepCloneWithBinary(AppState.savedSettings);
        AppState.selectedPaperFormat = AppState.savedSettings.format.paperSize || 'A4';

        const storedMasters = await StorageService.getItem(this.STORAGE_KEY_MASTERS);
        if (storedMasters && (storedMasters.A4 || storedMasters.F4)) {
          AppState.masterTemplates = {
            A4: { ...DefaultConfigFactory.createEmptyMasterSlot('A4'), ...(storedMasters.A4 || {}) },
            F4: { ...DefaultConfigFactory.createEmptyMasterSlot('F4'), ...(storedMasters.F4 || {}) }
          };
        } else {
          // Migrate legacy single master if present into default F4 slot without data loss
          const legacyMaster = await StorageService.getItem(this.LEGACY_STORAGE_KEY_MASTER);
          if (legacyMaster && legacyMaster.arrayBuffer) {
            AppState.masterTemplates.F4 = {
              ...DefaultConfigFactory.createEmptyMasterSlot('F4'),
              ...legacyMaster
            };
          }
        }
        installNaraDefaults();
        AppState.draftMasterTemplates = Utils.deepCloneWithBinary(AppState.masterTemplates);

        // Load Employee Database
        const storedEmpDb = await StorageService.getItem(this.STORAGE_KEY_EMPLOYEE_DB);
        if (storedEmpDb && Array.isArray(storedEmpDb.records)) {
          AppState.employeeDatabase = {
            ...DefaultConfigFactory.createEmptyEmployeeDb(),
            ...storedEmpDb
          };
        }
        AppState.draftEmployeeDatabase = Utils.deepCloneWithBinary(AppState.employeeDatabase);

        AppState.hasUnsavedSettings = false;
      },

      openModal(initialTab = 'master') {
        // Sync fresh draft from saved state whenever modal opens
        AppState.draftSettings = Utils.deepCloneWithBinary(AppState.savedSettings);
        AppState.draftMasterTemplates = Utils.deepCloneWithBinary(AppState.masterTemplates);
        AppState.draftEmployeeDatabase = Utils.deepCloneWithBinary(AppState.employeeDatabase);
        AppState.hasUnsavedSettings = false;

        this.populateFormFromDraft();
        this.updateSaveIndicator('saved');
        this.switchTab(initialTab);

        document.getElementById('settingsModalBackdrop').classList.remove('hidden');
        if (window.lucide) window.lucide.createIcons();
      },

      switchTab(tabKey) {
        AppState.activeSettingsTab = tabKey;

        document.querySelectorAll('.settings-tab-btn').forEach(btn => {
          const isTarget = btn.getAttribute('data-stab') === tabKey;
          btn.classList.toggle('bg-lavender', isTarget);
          btn.classList.toggle('font-extrabold', isTarget);
          btn.classList.toggle('bg-white', !isTarget);
          btn.classList.toggle('font-bold', !isTarget);
        });

        document.querySelectorAll('.settings-tab-panel').forEach(panel => {
          panel.classList.add('hidden');
        });
        const activePanel = document.getElementById(`stab-${tabKey}`);
        if (activePanel) activePanel.classList.remove('hidden');
      },

      populateFormFromDraft() {
        const d = AppState.draftSettings;

        // Tab 01: Dual Master DOCX (A4 & F4)
        ['A4', 'F4'].forEach(fmt => {
          const m = AppState.draftMasterTemplates[fmt];
          const emptyBox = document.getElementById(`settingsMasterEmptyBox${fmt}`);
          const loadedBox = document.getElementById(`settingsMasterLoadedBox${fmt}`);
          const dims = fmt === 'A4' ? '210 × 297 mm' : '215.9 × 330.2 mm';

          if (m && m.arrayBuffer) {
            emptyBox.classList.add('hidden');
            loadedBox.classList.remove('hidden');
            document.getElementById(`settingsMasterFileName${fmt}`).textContent = m.fileName;
            document.getElementById(`settingsMasterMeta${fmt}`).textContent =
              `Dimensi: ${dims} • Ukuran: ${Utils.formatBytes(m.fileSize)} • Diimpor: ${Utils.formatDateTimeID(m.importedAt)}`;
          } else {
            emptyBox.classList.remove('hidden');
            loadedBox.classList.add('hidden');
          }
        });

        // Tab 03: Signer
        document.getElementById('setSignerName').value = d.signer.name || '';
        document.getElementById('setSignerNip').value = d.signer.nip || '';
        document.getElementById('setSignerRank').value = d.signer.rank || '';
        document.getElementById('setSignerPosition').value = d.signer.position || '';

        // Tab 04: Defaults
        document.getElementById('setDefInstitution').value = d.defaults.institutionName || '';
        document.getElementById('setDefUnit').value = d.defaults.unitName || '';
        document.getElementById('setDefCity').value = d.defaults.reportCity || '';
        document.getElementById('setDefParagraphs').value = String(d.defaults.defaultParagraphs || 3);

        // Tab 05: Format
        const radios = document.querySelectorAll('input[name="setPaperSize"]');
        radios.forEach(r => {
          r.checked = (r.value === (d.format.paperSize || 'A4'));
        });
        document.getElementById('setFollowMasterStyle').checked = Boolean(d.format.followMasterStyle);

        // Tab 06: AI Configuration
        const aiCfg = { ...DefaultConfigFactory.createDefaultSettings().ai, ...(d.ai || {}) };
        const aiParaEl = document.getElementById('setAiDefaultParagraphs');
        const aiStyleEl = document.getElementById('setAiDefaultWritingStyle');
        const aiResearchEl = document.getElementById('setAiDefaultSmartResearch');
        if (aiParaEl) aiParaEl.value = String(aiCfg.defaultParagraphs || 8);
        if (aiStyleEl) aiStyleEl.value = aiCfg.defaultWritingStyle || 'Kedinasan Pimpinan';
        if (aiResearchEl) aiResearchEl.checked = aiCfg.enableSmartResearch === true;

        const backendConnected = Boolean(AIService.backendStatus?.configured);
        const setAiBackEl = document.getElementById('settingsAiBackendStatus');
        const setAiCfgEl = document.getElementById('settingsAiConfigStatus');
        if (setAiBackEl) {
          setAiBackEl.textContent=naraAI.model||'Belum terhubung';
          setAiBackEl.className = `font-bold px-2 py-0.5 rounded nb-border ${backendConnected ? 'bg-sage' : 'bg-mustard'}`;
        }
        if (setAiCfgEl) {
          setAiCfgEl.textContent=naraAI.token?'TERHUBUNG':'BUKA KONEKSI AI';
        }

        // Tab 02: Employee Database
        this.renderEmployeeDbSection();
      },

      renderEmployeeDbSection() {
        const db = AppState.draftEmployeeDatabase || DefaultConfigFactory.createEmptyEmployeeDb();
        const count = db.records ? db.records.length : 0;

        const countBadge = document.getElementById('empDbCountBadge');
        const fileMeta = document.getElementById('empDbFileMeta');
        const importLabel = document.getElementById('btnEmpDbImportLabel');
        const clearBtn = document.getElementById('btnEmpDbClear');

        if (countBadge) countBadge.textContent = `${count} PEGAWAI`;
        if (fileMeta) {
          fileMeta.textContent = count > 0
            ? `File: ${db.fileName} • Tanggal Impor: ${Utils.formatDateTimeID(db.importedAt)}`
            : 'File: Belum diimpor • Tanggal Impor: -';
        }
        if (importLabel) {
          importLabel.textContent = count > 0 ? 'Ganti Database Excel / CSV' : 'Import Excel / CSV';
        }
        if (clearBtn) {
          clearBtn.classList.toggle('hidden', count === 0);
        }

        this.renderEmployeeTable();
      },

      renderEmployeeTable() {
        const tbody = document.getElementById('empDbTableBody');
        if (!tbody) return;

        const db = AppState.draftEmployeeDatabase || DefaultConfigFactory.createEmptyEmployeeDb();
        const records = db.records || [];
        const query = (document.getElementById('empDbSearchInput')?.value || '').toLowerCase().trim();

        const filtered = query
          ? records.filter(r =>
              (r.nama || '').toLowerCase().includes(query) ||
              (r.nip || '').toLowerCase().includes(query) ||
              (r.pangkatGol || '').toLowerCase().includes(query) ||
              (r.jabatan || '').toLowerCase().includes(query)
            )
          : records;

        if (filtered.length === 0) {
          tbody.innerHTML = `
            <tr>
              <td colspan="5" class="p-6 text-center text-ink/65 font-mono">
                ${records.length === 0
                  ? 'Belum ada data pegawai. Silakan impor file Excel (.xlsx/.xls) atau CSV.'
                  : 'Tidak ada pegawai yang cocok dengan kata kunci pencarian.'}
              </td>
            </tr>
          `;
          return;
        }

        tbody.innerHTML = filtered.slice(0, 200).map((emp, idx) => `
          <tr class="border-b border-ink/15 hover:bg-ivory">
            <td class="p-2 font-mono text-ink/70">${idx + 1}</td>
            <td class="p-2 font-bold">${this.escapeHtml(emp.nama)}</td>
            <td class="p-2 font-mono">${this.escapeHtml(emp.nip || '-')}</td>
            <td class="p-2">${this.escapeHtml(emp.pangkatGol || '-')}</td>
            <td class="p-2">${this.escapeHtml(emp.jabatan || '-')}</td>
          </tr>
        `).join('');
      },

      escapeHtml(str) {
        return String(str || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      },

      async handleEmployeeDbUpload(file) {
        if (!file) return;
        const applyImport = async () => {
          try {
            const parsedDb = await EmployeeDbService.parseSpreadsheetFile(file);
            AppState.draftEmployeeDatabase = parsedDb;
            this.renderEmployeeDbSection();
            this.markDraftDirty();
            Utils.showToast(`Berhasil membaca ${parsedDb.records.length} data pegawai ke draft. Tekan "Simpan" untuk menyimpan permanen.`, 'warning');
          } catch (err) {
            console.error('Employee DB import error:', err);
            Utils.showToast(err.message || 'Gagal membaca file database pegawai.', 'error');
          }
        };

        const existingCount = AppState.draftEmployeeDatabase?.records?.length || 0;
        if (existingCount > 0) {
          Utils.showConfirmDialog({
            title: 'Ganti Database Pegawai?',
            message: `Database pegawai saat ini (${existingCount} data) akan digantikan oleh "${file.name}" pada draft. Perubahan permanen setelah tombol Simpan ditekan.`,
            confirmText: 'Ya, Ganti Database',
            onConfirm: applyImport
          });
        } else {
          await applyImport();
        }
      },

      confirmClearDraftEmployeeDb() {
        Utils.showConfirmDialog({
          title: 'Hapus Database Pegawai?',
          message: 'Seluruh daftar pegawai akan dihapus dari draft. Tekan tombol Simpan di bawah untuk menerapkan secara permanen.',
          confirmText: 'Ya, Hapus Database',
          onConfirm: () => {
            AppState.draftEmployeeDatabase = DefaultConfigFactory.createEmptyEmployeeDb();
            this.renderEmployeeDbSection();
            this.markDraftDirty();
            Utils.showToast('Database pegawai dihapus dari draft.', 'warning');
          }
        });
      },

      markDraftDirty() {
        AppState.hasUnsavedSettings = true;
        this.updateSaveIndicator('unsaved');
      },

      updateSaveIndicator(status) {
        const pill = document.getElementById('settingsSaveStatusPill');
        const text = document.getElementById('settingsSaveStatusText');
        if (!pill || !text) return;

        pill.classList.remove('bg-sage', 'bg-mustard', 'bg-mutedblue');

        if (status === 'saving') {
          pill.classList.add('bg-mutedblue');
          text.textContent = 'Menyimpan...';
        } else if (status === 'unsaved') {
          pill.classList.add('bg-mustard');
          text.textContent = 'Belum Disimpan';
        } else {
          pill.classList.add('bg-sage');
          text.textContent = 'Tersimpan';
        }
      },

      updateDraftField(section, key, value) {
        if (!AppState.draftSettings[section]) {
          AppState.draftSettings[section] = {};
        }
        AppState.draftSettings[section][key] = value;
        this.markDraftDirty();
      },

      async handleMasterDocxUpload(format, file) {
        const check = ValidationService.validateDocxFile(file);
        if (!check.valid) {
          Utils.showToast(check.message, 'error');
          return;
        }

        const existingSlot = AppState.draftMasterTemplates[format];
        const applyUpload = async () => {
          try {
            const buffer = await file.arrayBuffer();
            const baseSlot = DefaultConfigFactory.createEmptyMasterSlot(format);
            AppState.draftMasterTemplates[format] = {
              ...baseSlot,
              fileName: file.name,
              fileSize: file.size,
              importedAt: new Date().toISOString(),
              arrayBuffer: buffer
            };
            this.populateFormFromDraft();
            this.markDraftDirty();
            if (window.lucide) window.lucide.createIcons();
            Utils.showToast(`Master ${format} dimuat ke draft. Klik "Simpan" untuk menyimpan permanen.`, 'warning');
          } catch (err) {
            console.error(`Error reading Master ${format} DOCX:`, err);
            Utils.showToast(`Gagal membaca file Master ${format} DOCX.`, 'error');
          }
        };

        // Never overwrite existing master without explicit user approval
        if (existingSlot && existingSlot.arrayBuffer && !existingSlot.builtin) {
          Utils.showConfirmDialog({
            title: `Ganti Master Laporan ${format}?`,
            message: `Master ${format} saat ini ("${existingSlot.fileName}") akan digantikan dengan "${file.name}" pada draft. Perubahan permanen setelah tombol Simpan ditekan.`,
            confirmText: `Ya, Ganti Master ${format}`,
            onConfirm: applyUpload
          });
        } else {
          await applyUpload();
        }
      },

      confirmRemoveDraftMaster(format) {
        const existingSlot = AppState.draftMasterTemplates[format];
        if (!existingSlot || !existingSlot.arrayBuffer) return;

        Utils.showConfirmDialog({
          title: `Hapus Master Laporan ${format}?`,
          message: `File "${existingSlot.fileName}" akan dihapus dari slot Master ${format} pada draft. Perubahan permanen setelah tombol Simpan ditekan.`,
          confirmText: `Ya, Hapus Master ${format}`,
          onConfirm: () => {
            AppState.draftMasterTemplates[format] = Utils.deepCloneWithBinary(naraDefaults[format] || DefaultConfigFactory.createEmptyMasterSlot(format));
            this.populateFormFromDraft();
            this.markDraftDirty();
            Utils.showToast(`Master ${format} dihapus dari draft. Tekan "Simpan" untuk menerapkan.`, 'warning');
          }
        });
      },

      async previewMasterSlot(format) {
        const draftSlot = AppState.draftMasterTemplates[format];
        if (!draftSlot || !draftSlot.arrayBuffer) {
          Utils.showToast(`Tidak ada master template ${format} untuk dipratinjau.`, 'warning');
          return;
        }
        // Switch active paper format to match the previewed slot and temporarily render draft
        AppController.selectPaperFormat(format, true);
        const prevPermanent = AppState.masterTemplates[format];
        AppState.masterTemplates[format] = draftSlot;
        PreviewController.setSource('master');
        document.getElementById('settingsModalBackdrop').classList.add('hidden');
        Utils.showToast(`Menampilkan pratinjau draft Master ${format} Portrait. Buka Settings untuk menyimpan.`, 'info');
        // Restore permanent reference until user explicitly clicks Save
        AppState.masterTemplates[format] = prevPermanent;
      },

      async saveDraft() {
        this.updateSaveIndicator('saving');

        // Deep clone draft into permanent state
        AppState.savedSettings = Utils.deepCloneWithBinary(AppState.draftSettings);
        AppState.savedSettings.format = {...AppState.savedSettings.format,paperDefaultRevision:2};
        AppState.masterTemplates = Utils.deepCloneWithBinary(AppState.draftMasterTemplates);
        AppState.employeeDatabase = Utils.deepCloneWithBinary(AppState.draftEmployeeDatabase);

        const okSettings = await StorageService.setItem(this.STORAGE_KEY_SETTINGS, AppState.savedSettings);
        const okMasters = await StorageService.setItem(this.STORAGE_KEY_MASTERS, AppState.masterTemplates);
        const okEmpDb = await StorageService.setItem(this.STORAGE_KEY_EMPLOYEE_DB, AppState.employeeDatabase);

        if (okSettings && okMasters && okEmpDb) {
          AppState.hasUnsavedSettings = false;
          AppState.previewState.masterPageMetrics = { A4:null, F4:null };
          AIService.applySavedAiDefaults();
          this.updateSaveIndicator('saved');
          AppController.syncGlobalStatusUI();
          if (['master','live'].includes(AppState.previewState.source)) {
            PreviewController.render();
          }
          Utils.showToast('Konfigurasi, Master Template A4/F4, & Database Pegawai berhasil disimpan ke IndexedDB.', 'success');
          return true;
        } else {
          this.updateSaveIndicator('unsaved');
          Utils.showToast('Gagal menyimpan ke IndexedDB. Periksa izin penyimpanan browser.', 'error');
          return false;
        }
      },

      async saveAndClose() {
        const saved = await this.saveDraft();
        if (saved) {
          this.forceCloseModal();
        }
      },

      requestCloseModal() {
        if (AppState.hasUnsavedSettings) {
          document.getElementById('unsavedGuardModal').classList.remove('hidden');
        } else {
          this.forceCloseModal();
        }
      },

      forceCloseModal() {
        document.getElementById('unsavedGuardModal').classList.add('hidden');
        document.getElementById('settingsModalBackdrop').classList.add('hidden');
      },

      // Guard Dialog Actions
      async guardSaveAndClose() {
        document.getElementById('unsavedGuardModal').classList.add('hidden');
        await this.saveAndClose();
      },

      guardDiscardAndClose() {
        // Revert draft back to savedSettings, permanent masterTemplates & employeeDatabase
        AppState.draftSettings = Utils.deepCloneWithBinary(AppState.savedSettings);
        AppState.draftMasterTemplates = Utils.deepCloneWithBinary(AppState.masterTemplates);
        AppState.draftEmployeeDatabase = Utils.deepCloneWithBinary(AppState.employeeDatabase);
        AppState.hasUnsavedSettings = false;
        this.forceCloseModal();
        Utils.showToast('Perubahan draft dibatalkan.', 'info');
      },

      guardContinueEditing() {
        document.getElementById('unsavedGuardModal').classList.add('hidden');
      },

      // Export Serializable Settings JSON
      exportSettingsJson() {
        const mA4 = AppState.masterTemplates.A4;
        const mF4 = AppState.masterTemplates.F4;
        const payload = {
          app: 'OFFICE_TOOLKIT_MODUL_04',
          phase: 'PHASE_01',
          exportedAt: new Date().toISOString(),
          settings: AppState.savedSettings,
          masterMetadata: {
            A4: {
              hasMaster: Boolean(mA4 && mA4.arrayBuffer),
              fileName: mA4.fileName || null,
              fileSize: mA4.fileSize || 0,
              dimensions: '210 × 297 mm',
              importedAt: mA4.importedAt || null
            },
            F4: {
              hasMaster: Boolean(mF4 && mF4.arrayBuffer),
              fileName: mF4.fileName || null,
              fileSize: mF4.fileSize || 0,
              dimensions: '215.9 × 330.2 mm',
              importedAt: mF4.importedAt || null
            },
            note: 'File biner .docx A4 dan F4 disimpan terpisah sebagai cadangan master asli.'
          }
        };

        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Settings_Modul04_BiroPerekonomian_${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        Utils.showToast('File Settings JSON berhasil diekspor.', 'success');
      },

      async importSettingsJson(file) {
        if (!file) return;
        try {
          const text = await file.text();
          const parsed = JSON.parse(text);
          const candidate = parsed.settings ? parsed.settings : parsed;
          const validation = ValidationService.validateSettingsJson(candidate);

          if (!validation.valid) {
            Utils.showToast(validation.message, 'error');
            return;
          }

          AppState.draftSettings = {
            ...DefaultConfigFactory.createDefaultSettings(),
            ...candidate
          };
          this.populateFormFromDraft();
          this.markDraftDirty();
          Utils.showToast('JSON dimuat ke draft. Klik "Simpan" untuk menerapkan pengaturan.', 'warning');
        } catch (err) {
          console.error('JSON Import Error:', err);
          Utils.showToast('Gagal membaca file JSON. Pastikan format valid.', 'error');
        }
      },

      confirmFactoryReset() {
        Utils.showConfirmDialog({
          title: 'Reset Konfigurasi Permanen?',
          message: 'Seluruh pengaturan penandatangan, default laporan, dan Master DOCX A4/F4 akan dihapus dari IndexedDB. Tindakan ini tidak dapat dibatalkan.',
          confirmText: 'Ya, Reset Permanen',
          onConfirm: async () => {
            await StorageService.clearAll();
            AppState.savedSettings = DefaultConfigFactory.createDefaultSettings();
            AppState.draftSettings = DefaultConfigFactory.createDefaultSettings();
            AppState.masterTemplates = DefaultConfigFactory.createEmptyMasterTemplates();
            installNaraDefaults();AppState.draftMasterTemplates = Utils.deepCloneWithBinary(AppState.masterTemplates);
            AppState.employeeDatabase = DefaultConfigFactory.createEmptyEmployeeDb();
            AppState.draftEmployeeDatabase = DefaultConfigFactory.createEmptyEmployeeDb();
            AppState.selectedPaperFormat = AppState.savedSettings.format.paperSize || 'A4';
            AppState.hasUnsavedSettings = false;

            this.populateFormFromDraft();
            this.updateSaveIndicator('saved');
            AppController.syncGlobalStatusUI();
            if (AppState.previewState.source === 'master') {
              PreviewController.render();
            }
            Utils.showToast('Seluruh konfigurasi dikembalikan ke pengaturan awal.', 'success');
          }
        });
      }
    };

    /**
     * 9B. AI NARRATIVE & SMART RESEARCH SERVICE ADAPTER (PHASE 04B — BELUM TERHUBUNG)
     */
    const AIService = {
      STAGES: ['analyzing', 'researching', 'drafting', 'validating'],
      backendStatus: null,
      contextKey: '',
      activityConfirmed: false,
      async checkBackend(){this.backendStatus={configured:!!naraAI.token,searchEnabled:naraAI.search};
 if(!naraAI.search)AppState.aiGenerationState.enableSmartResearch=false;
 document.querySelector('#aiSmartResearchCheckbox').closest('label').parentNode.style.display='none';
 this.syncUiFromState();},
      handleActivityConfirmation(checked) { this.activityConfirmed=Boolean(checked); },
      retryWithoutSearch() {
        AppState.aiGenerationState.enableSmartResearch=false;
        this.syncUiFromState();
        this.generateNarrative(false);
      },
      confirmReview() {
        if (AppState.aiGenerationState.isGenerating) return;
        Utils.showConfirmDialog({title:'Konfirmasi Narasi',message:'Pastikan seluruh fakta, waktu, dan hasil sesuai pelaksanaan nyata. Koreksi draf yang masih berupa rencana atau informasi yang belum terverifikasi.',confirmText:'Sudah Diperiksa',onConfirm:()=>{
          AppState.aiGenerationState.hasUnreviewedAiDraft=false;
          this.syncUiFromState();
          AppController.recalculateProgress();
          AppController.updateFinalizationSummary();
        }});
      },

      isBackendAvailable(){return !!naraAI.token;},

      applySavedAiDefaults() {
        const aiDefaults = (AppState.savedSettings && AppState.savedSettings.ai)
          ? AppState.savedSettings.ai
          : DefaultConfigFactory.createDefaultSettings().ai;

        AppState.aiGenerationState.paragraphCount = Number(aiDefaults.defaultParagraphs) || 8;
        AppState.aiGenerationState.writingStyle = aiDefaults.defaultWritingStyle || 'Kedinasan Pimpinan';
        AppState.aiGenerationState.enableSmartResearch = aiDefaults.enableSmartResearch === true;

        this.syncUiFromState();
      },

      syncUiFromState() {
        const st = AppState.aiGenerationState;
        const rd = AppState.reportData || {};
        const key = JSON.stringify([rd.dasar,rd.tujuan,rd.waktu,rd.maksudPerjalanan,rd.tanggalMulai,rd.tanggalSelesai]);
        if (this.contextKey !== key) {
          if(this.contextKey)newsDesk.reset();this.contextKey = key;
          this.activityConfirmed = false;
          if (st.references.length || st.verificationWarning) {
            st.hasUnreviewedAiDraft=Boolean((AppState.generatedNarrative||'').trim());
            st.references=[];
            st.verificationWarning='Konteks laporan berubah. Periksa kembali narasi atau generate ulang.';
          }
        }
        const activityCheck=document.getElementById('aiActivityConfirmed');
        if(activityCheck) activityCheck.checked=this.activityConfirmed;
        const review=document.getElementById('aiReviewControls');
        const reviewMsg=document.getElementById('aiReviewMessage');
        if(review) review.classList.toggle('hidden',!st.hasUnreviewedAiDraft);
        if(reviewMsg) reviewMsg.textContent=st.verificationWarning || 'Draf AI perlu diperiksa.';
        const fallback=document.getElementById('btnAiNoSearch');
        if(fallback) fallback.classList.toggle('hidden',!(st.status==='FAILED' && st.enableSmartResearch));

        const paraSel = document.getElementById('aiParagraphCountSelect');
        const styleSel = document.getElementById('aiWritingStyleSelect');
        const researchChk = document.getElementById('aiSmartResearchCheckbox');
        const genLabel = document.getElementById('btnAiGenerateLabel');
        const regenBtn = document.getElementById('btnAiRegenerateNarrative');
        const backendBadge = document.getElementById('aiBackendStatusBadge');

        if (paraSel) paraSel.value = String(st.paragraphCount || 8);
        if (styleSel) styleSel.value = st.writingStyle || 'Kedinasan Pimpinan';
        if (researchChk) {
          researchChk.checked = Boolean(st.enableSmartResearch);
          researchChk.disabled=!naraAI.search;
        }
        if (genLabel) genLabel.textContent = `Generate Narasi • ${st.paragraphCount || 8} Paragraf`;

        const hasNarrative = (AppState.generatedNarrative || '').trim().length > 0;
        if (regenBtn) {
          regenBtn.classList.toggle('hidden', !hasNarrative);
        }

        const connected = this.isBackendAvailable();
        if (backendBadge) {
          backendBadge.textContent=naraAI.model||'Hubungkan AI';
          backendBadge.className = `text-[10px] font-mono font-bold px-2 py-0.5 rounded nb-border ${connected ? 'bg-sage' : 'bg-white'}`;
        }

        // Update automatic SPT context preview
        const ctxMaksud = document.getElementById('aiCtxMaksud');
        const ctxTujuan = document.getElementById('aiCtxTujuan');
        const ctxWaktu = document.getElementById('aiCtxWaktu');
        if (ctxMaksud) ctxMaksud.textContent = (rd.maksudPerjalanan || '').trim() || 'Belum diisi pada Bagian IV';
        if (ctxTujuan) ctxTujuan.textContent = (rd.tujuan || '').trim() || 'Belum diisi';
        if (ctxWaktu) ctxWaktu.textContent = (rd.waktu || '').trim() || 'Belum diisi';

        // Update writing mode badge based on rawActivityNotes completeness
        const modeInfo = this.detectWritingMode(AppState.rawActivityNotes);
        const modeBadge = document.getElementById('aiWritingModeBadge');
        if (modeBadge) {
          modeBadge.textContent = `MODE: ${modeInfo.label.toUpperCase()}`;
        }

        // Update draft review badge
        const reviewBadge = document.getElementById('aiDraftReviewBadge');
        if (reviewBadge) {
          reviewBadge.classList.toggle('hidden', !st.hasUnreviewedAiDraft);
        }

        this.renderReferencesPanel();
      },

      handleUiConfigChange() {
        const paraSel = document.getElementById('aiParagraphCountSelect');
        const styleSel = document.getElementById('aiWritingStyleSelect');
        const researchChk = document.getElementById('aiSmartResearchCheckbox');

        if (paraSel) AppState.aiGenerationState.paragraphCount = parseInt(paraSel.value, 10) || 8;
        if (styleSel) AppState.aiGenerationState.writingStyle = styleSel.value || 'Kedinasan Pimpinan';
        if (researchChk) AppState.aiGenerationState.enableSmartResearch = Boolean(researchChk.checked);

        this.syncUiFromState();
      },

      detectWritingMode(rawNotes) {
        const clean = String(rawNotes || '').trim();
        if (!clean) {
          return {
            code: 'EMPTY_NOTES',
            label: 'Catatan Kosong',
            instruction: 'Catatan kegiatan kosong. Gunakan maksud penugasan, tujuan, tanggal pelaksanaan, serta hasil pencarian informasi publik yang relevan sebagai latar belakang dan konteks kebijakan. Jangan menyatakan konteks umum sebagai hasil pelaksanaan tugas yang benar-benar terjadi apabila fakta pelaksanaan tidak tersedia.'
          };
        }
        const wordCount = clean.split(/\s+/).filter(Boolean).length;
        if (wordCount < 25) {
          return {
            code: 'PARTIAL_NOTES',
            label: 'Catatan Sebagian',
            instruction: 'Catatan kegiatan berisi poin ringkas/sebagian. Gunakan catatan pengguna sebagai inti fakta kegiatan, lalu lengkapi dengan konteks kebijakan dan informasi publik yang relevan secara proporsional tanpa mengarang detail pelaksanaan.'
          };
        }
        return {
          code: 'FULL_NOTES',
          label: 'Catatan Lengkap',
          instruction: 'Catatan kegiatan pengguna lengkap. Gunakan catatan pengguna sebagai sumber utama penyusunan seluruh narasi pelaksanaan tugas secara runtut dan kedinasan.'
        };
      },

      /**
       * Deterministically computes Indonesian weekday(s) in Asia/Jakarta timezone
       * and builds the mandatory opening sentence pattern.
       */
      computeIndonesianScheduleInfo() {
        const rd = AppState.reportData || {};
        const startIso = (rd.tanggalMulai || '').trim();
        const endIso = (rd.tanggalSelesai || '').trim();
        const formattedDate = (rd.waktu || '').trim();

        const dayNamesID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
        const getJakartaWeekday = (isoStr) => {
          if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) return '';
          try {
            const [y, m, d] = isoStr.split('-').map(Number);
            // Noon UTC safely maps to the exact same calendar date in Asia/Jakarta (UTC+7)
            const utcNoon = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
            const localized = utcNoon.toLocaleDateString('id-ID', {
              timeZone: 'Asia/Jakarta',
              weekday: 'long'
            });
            if (localized) {
              return localized.charAt(0).toUpperCase() + localized.slice(1);
            }
            return dayNamesID[utcNoon.getUTCDay()];
          } catch (e) {
            return '';
          }
        };

        const startDay = getJakartaWeekday(startIso);
        const endDay = getJakartaWeekday(endIso || startIso);

        let hariText = '';
        if (startDay && endDay && startDay !== endDay) {
          hariText = `${startDay} s/d ${endDay}`;
        } else if (startDay) {
          hariText = startDay;
        } else {
          hariText = '[hari pelaksanaan]';
        }

        const tanggalText = formattedDate || '[tanggal pelaksanaan]';
        const activity = (rd.maksudPerjalanan || '').trim().replace(/\.$/, '') || '[nama kegiatan]';
        const location = (rd.tujuan || '').trim() || '[lokasi]';

        return {
          startDay,
          endDay,
          hariText,
          tanggalText,
          openingSentence: `Pada hari ${hariText}, tanggal ${tanggalText}, telah dilaksanakan kegiatan ${activity} di ${location}.`
        };
      },

      validateInput() {
        const rd = AppState.reportData || {};
        const activity = (rd.maksudPerjalanan || '').trim();
        const destination = (rd.tujuan || '').trim();
        const formattedDate = (rd.waktu || '').trim();

        if (!AppState.extractedSptData?.isConfirmed) return {valid:false,message:'Konfirmasi data SPT di Step 01 dahulu.'};
        const canonical=Utils.formatDateRangeID(rd.tanggalMulai,rd.tanggalSelesai);
        const norm=v=>String(v||'').toLowerCase().replace(/s\s*\.?\s*[/d]+\s*\.?/g,'s/d').replace(/\s+/g,' ').trim();
        if(!rd.tanggalMulai || norm(canonical)!==norm(formattedDate)) return {valid:false,message:'Tanggal terstruktur tidak sesuai bagian III. Koreksi tanggal di Step 01 dan konfirmasi kembali.'};
        if (activity.length < 5) {
          return {
            valid: false,
            message: 'Konteks Maksud Perjalanan (Bagian IV) belum diisi. Lengkapi terlebih dahulu sebelum menjalankan AI Generator.'
          };
        }
        if (destination.length < 3) {
          return {
            valid: false,
            message: 'Konteks Tujuan Perjalanan (Bagian II) belum diisi.'
          };
        }
        if (formattedDate.length < 4) {
          return {
            valid: false,
            message: 'Konteks Waktu Pelaksanaan (Bagian III) belum diisi.'
          };
        }
        return { valid: true };
      },

      buildSystemPrompt(payload) {
        const schedule = this.computeIndonesianScheduleInfo();
        const modeInfo = this.detectWritingMode(payload.rawNotes);

        const styleDescriptions = {
          'Kedinasan Standar': 'Gunakan bahasa Indonesia resmi tata naskah dinas pemerintah daerah yang lugas, jelas, dan objektif.',
          'Kedinasan Pimpinan': 'Gunakan bahasa Indonesia kedinasan tingkat pimpinan perangkat daerah yang berwibawa, terstruktur, strategis, dan siap dilaporkan kepada Kepala Biro / Sekretaris Daerah.',
          'Formal Analitis': 'Gunakan bahasa formal analitis yang menyoroti keterkaitan kebijakan, permasalahan, implikasi ekonomi daerah, dan arah tindak lanjut berdasarkan fakta yang tersedia.',
          'Formal Ringkas': 'Gunakan bahasa formal yang padat, langsung pada pokok substansi penugasan, tanpa kalimat bertele-tele.',
          'Formal Deskriptif': 'Gunakan bahasa formal deskriptif yang menguraikan rangkaian pelaksanaan kegiatan secara sistematis dan mudah dipahami.',
          'Formal Teknis': 'Gunakan bahasa formal teknis dengan terminologi regulasi, perencanaan, dan administrasi pemerintahan yang presisi.'
        };

        const paragraphStructureRule = payload.paragraphCount === 1
          ? 'Target jumlah paragraf adalah 1 paragraf: gabungkan kalimat pembukaan wajib, substansi/konteks kegiatan, dan penutup secara proporsional dalam satu paragraf utuh.'
          : `Target jumlah paragraf adalah tepat ${payload.paragraphCount} paragraf: gunakan paragraf pertama sebagai pembukaan, paragraf-paragraf berikutnya sebagai pembahasan yang saling berkesinambungan, dan paragraf terakhir sebagai penutup sesuai fakta yang tersedia.`;

        return [
          'PERAN:',
          'Anda adalah penyusun laporan perjalanan dinas resmi pada Biro Perekonomian Sekretariat Daerah Provinsi Jawa Tengah.',
          '',
          'GAYA BAHASA:',
          `Gaya bahasa terpilih: ${payload.writingStyle}. ${styleDescriptions[payload.writingStyle] || styleDescriptions['Kedinasan Pimpinan']}`,
          '',
          'ATURAN KALIMAT PEMBUKA WAJIB:',
          `Kalimat pertama paragraf pertama WAJIB mengikuti pola baku berikut menggunakan data perjalanan yang sudah dikonfirmasi pengguna (bukan tanggal penerbitan SPT):`,
          `"${schedule.openingSentence}"`,
          'Apabila waktu kegiatan berada di masa mendatang atau belum dapat dipastikan benar-benar terlaksana dari catatan pengguna, tandai narasi sebagai draf yang memerlukan konfirmasi pengguna tanpa mengarang hasil kejadian.',
          '',
          'MODE PENULISAN BERDASARKAN KETERSEDIAAN CATATAN:',
          modeInfo.instruction,
          payload.enableSmartResearch
            ? 'Smart Research AKTIF: Jika diperlukan konteks kebijakan atau latar belakang kegiatan, prioritaskan referensi dari situs resmi pemerintah, kementerian/lembaga, pemerintah daerah, dan media kredibel. Jika informasi tidak mencukupi untuk memenuhi target paragraf, sampaikan peringatan secara jujur dan pertahankan hanya uraian yang dapat dipertanggungjawabkan.'
            : 'Smart Research NONAKTIF: Susun narasi murni berdasarkan konteks penugasan SPT dan catatan kegiatan pengguna tanpa menambahkan informasi eksternal.',
          '',
          'KETENTUAN FORMAT & INTEGRITAS FAKTA (MUTLAK):',
          `- ${paragraphStructureRule}`,
          '- DILARANG menggunakan heading atau subjudul tambahan.',
          '- DILARANG menggunakan bullet point, daftar bernomor, atau nomor paragraf.',
          '- DILARANG menggunakan format Markdown (seperti **, *, #, -, atau backtick) pada narasi final.',
          '- Antarparagraf harus saling berkesinambungan dan mengalir alami.',
          '- Hindari pengulangan kalimat dan pengulangan substansi antarparagraf.',
          '- Gunakan terminologi kedinasan pemerintahan yang tepat.',
          '- DILARANG KERAS mengarang nama pejabat, angka statistik, jumlah peserta, keputusan rapat, hasil kegiatan, maupun tindak lanjut yang tidak tercantum pada data input.'
        ].join('\n');
      },

      buildGenerationPayload() {
        const rd = AppState.reportData || {};
        const st = AppState.aiGenerationState;

        // Strictly send only required task context & writing preferences (never full SPT PDF, NIP, or employee DB)
        const payload = {
          activityTitle: (rd.maksudPerjalanan || '').trim(),
          destination: (rd.tujuan || '').trim(),
          startDate: (rd.tanggalMulai || '').trim(),
          endDate: (rd.tanggalSelesai || '').trim(),
          formattedDate: (rd.waktu || '').trim(),
          rawNotes: (AppState.rawActivityNotes || '').trim(),
          paragraphCount: Number(st.paragraphCount) || 8,
          writingStyle: st.writingStyle || 'Kedinasan Pimpinan',
          enableSmartResearch:false, direction:gasEl('direction').value.trim(), newsRequired:gasEl('newsOn').checked, stories:newsDesk.selected()
        };

        payload.activityConfirmed = this.activityConfirmed === true; // prompt and validation are server-side
        return payload;
      },

      setGenerationStatus(statusKey, stageIndex = -1, errorMessage = '') {
        AppState.aiGenerationState.status = statusKey;
        const statusBox = document.getElementById('aiGenerationStatusBox');
        const pill = document.getElementById('aiCurrentStagePill');
        const errBox = document.getElementById('aiErrorDetailBox');
        const errMsgEl = document.getElementById('aiErrorMessageText');
        const btnGen = document.getElementById('btnAiGenerateNarrative');
        const btnRegen = document.getElementById('btnAiRegenerateNarrative');

        if (statusBox) statusBox.classList.remove('hidden');

        const statusLabels = {
          ANALYZING: 'Menganalisis kegiatan',
          RESEARCHING: 'Mencari referensi',
          DRAFTING: 'Menyusun narasi',
          VALIDATING: 'Memeriksa kelengkapan',
          COMPLETED: 'Selesai',
          FAILED: 'Gagal'
        };

        if (pill) {
          pill.textContent = statusLabels[statusKey] || statusKey;
          pill.className = 'text-[10px] font-mono font-extrabold px-2 py-0.5 rounded nb-border ';
          if (statusKey === 'COMPLETED') {
            pill.className += 'bg-sage';
          } else if (statusKey === 'FAILED') {
            pill.className += 'bg-softpink';
          } else {
            pill.className += 'bg-mustard';
          }
        }

        this.STAGES.forEach((stage, idx) => {
          const el = document.getElementById(`aiStage-${stage}`);
          if (!el) return;
          if (stage==='researching' && !AppState.aiGenerationState.enableSmartResearch) {
            el.className='px-2 py-1 rounded nb-border bg-white text-ink/60 text-center';
            el.textContent=gasEl('newsOn').checked?'2. Berita pilihan':'2. Tanpa berita';
          } else if (statusKey === 'COMPLETED') {
            if(stage==='researching') el.textContent='2. Pencarian diminta';
            el.className = 'px-2 py-1 rounded nb-border bg-sage text-ink font-bold text-center';
          } else if (idx === stageIndex) {
            el.className = 'px-2 py-1 rounded nb-border bg-mustard text-ink font-bold text-center';
          } else if (idx < stageIndex) {
            el.className = 'px-2 py-1 rounded nb-border bg-sage/70 text-ink text-center';
          } else {
            el.className = 'px-2 py-1 rounded nb-border bg-white text-ink/60 text-center';
          }
        });

        const isBusy = AppState.aiGenerationState.isGenerating;
        if (btnGen) btnGen.disabled = isBusy;
        if (btnRegen) btnRegen.disabled = isBusy;

        if (statusKey === 'FAILED') {
          AppState.aiGenerationState.lastError = errorMessage;
          if (errBox) errBox.classList.remove('hidden');
          if (errMsgEl) errMsgEl.textContent = errorMessage || 'AI Backend Belum Terhubung.';
        } else if (errBox) {
          errBox.classList.add('hidden');
        }
      },

      async generateNarrative(){
        const state=AppState.aiGenerationState;
        if(state.isGenerating)return;
        if(!this.isBackendAvailable()){
 if(restorePC())this.checkBackend();
 else return Utils.showToast('Buka tautan aktivasi dari admin di browser ini, lalu klik Generate lagi.','warning')
 }
        const v=this.validateInput();
        if(!v.valid)return Utils.showToast(v.message,'warning');
        if(gasEl('newsOn').checked&&!newsDesk.selected().length){
          if(!newsDesk.rows.length&&!gasEl('newsButton').disabled)await newsDesk.find();
          else if(newsDesk.rows.length)gasEl('newsStatus').textContent='Pilih berita dulu atau matikan pencarian.';
          gasEl('newsStatus').scrollIntoView({block:'center'});return;
        }
        const old=AppState.generatedNarrative,doc=AppState.extractedSptData;
        if(old.trim()&&!confirm('Ganti narasi setelah draf baru berhasil dibuat?'))return;
        const data=this.buildGenerationPayload();
        state.isGenerating=true;
        try{
          this.setGenerationStatus(data.enableSmartResearch?'RESEARCHING':'DRAFTING',data.enableSmartResearch?1:2);
          const result=await naraAI.request('generate',data);
          if(doc!==AppState.extractedSptData||!doc.isConfirmed||old!==AppState.generatedNarrative||JSON.stringify(data)!==JSON.stringify(this.buildGenerationPayload()))throw Error('Isian berubah selama proses. Draf tidak ditimpa. Silakan generate ulang.');
          if((data.direction||data.newsRequired)&&result.newsVersion!==14)throw Error('Perbarui deployment NaraAI.gs ke V1.4 agar arahan diproses.');
          this.handleGenerationResponse(result);gasEl('aiReferencesDetails').open=!!result.references?.length;
        }catch(e){this.handleGenerationError(e)}
        finally{state.isGenerating=false;for(const id of ['btnAiGenerateNarrative','btnAiRegenerateNarrative'])document.getElementById(id).disabled=false;AppController.recalculateProgress()}
      },

      handleGenerationResponse(response) {
        if (!response || typeof response.narrative !== 'string' || !response.narrative.trim()) {
          this.handleGenerationError(new Error('Respons backend AI kosong atau tidak memuat teks narasi.'));
          return;
        }

        const cleanNarrative = response.narrative
          .replace(/^#+\s*/gm, '')
          .replace(/\*\*/g, '')
          .trim();

        AppState.generatedNarrative = cleanNarrative;
        AppState.aiGenerationState.hasUnreviewedAiDraft = true;
        AppState.aiGenerationState.hasEditedNarrative = false;
        AppState.aiGenerationState.references = Array.isArray(response.references) ? response.references : [];
        AppState.aiGenerationState.verificationWarning = response.verificationWarning || '';

        const narrativeEl = document.getElementById('generatedNarrativeInput');
        if (narrativeEl) narrativeEl.value = cleanNarrative;

        this.setGenerationStatus('COMPLETED', 3);
        this.syncUiFromState();
        AppController.updateNarrativeStats();
        AppController.updateStep2CompletenessUI();
        AppController.updateFinalizationSummary();
        AppController.recalculateProgress();
        PreviewController.scheduleLiveRefresh();

        Utils.showToast('Draf narasi berhasil disusun. Silakan periksa kembali isi narasi sebelum finalisasi.', 'success');
      },

      handleGenerationError(error) {
        // Never erase existing narrative when generation fails
        const msg = (error && error.message) ? error.message : 'AI Backend Belum Terhubung.';
        this.setGenerationStatus('FAILED', -1, msg);
        Utils.showToast(msg, 'warning');
        this.syncUiFromState();
      },

      renderReferencesPanel() {
        const refs = AppState.aiGenerationState.references || [];
        const countEl = document.getElementById('aiReferencesCount');
        const listEl = document.getElementById('aiReferencesListContainer');
        const warnTextEl = document.getElementById('aiVerificationWarningText');

        if (countEl) countEl.textContent = String(refs.length);

        if (warnTextEl) {
          warnTextEl.textContent = AppState.aiGenerationState.verificationWarning ||
            (refs.length > 0
              ? 'Periksa kesesuaian setiap sumber referensi dengan fakta pelaksanaan kegiatan di lapangan.'
              : 'Belum ada referensi pencarian eksternal terverifikasi. Fakta pelaksanaan tetap wajib dikonfirmasi oleh pelaksana tugas.');
        }

        if (!listEl) return;

        if (refs.length === 0) {
          listEl.innerHTML = `
            <div class="p-3 rounded bg-ivory nb-border text-center text-[11px] font-mono text-ink/70">
              Belum ada referensi pencarian. Narasi tanpa pencarian tidak memiliki sumber web.
            </div>
          `;
          return;
        }

        listEl.innerHTML = refs.map((ref, idx) => {
          const isSameEvent = ref.matchType === 'SAME_ACTIVITY';
          const badgeClass = isSameEvent ? 'bg-sage' : 'bg-lavender';
          const badgeText = isSameEvent ? 'KEGIATAN SAMA' : 'KONTEKS PENDUKUNG';
          const safeUrl = /^https:\/\//i.test(ref.url || '') ? SettingsController.escapeHtml(ref.url) : '';

          return `
            <div class="p-2.5 rounded bg-ivory nb-border space-y-1">
              <div class="flex flex-wrap items-center justify-between gap-1.5">
                <span class="font-mono text-[10px] font-bold text-ink/70">#${idx + 1} • ${SettingsController.escapeHtml(ref.domain || ref.institution || 'Sumber Resmi')}</span>
                <span class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded nb-border ${badgeClass}">${badgeText}</span>
              </div>
              <div class="font-bold text-xs text-ink">${SettingsController.escapeHtml(ref.title || 'Judul Sumber')}</div>
              ${ref.relevance ? `<p class="text-[11px] text-ink/80">${SettingsController.escapeHtml(ref.relevance)}</p>` : ''}
              ${safeUrl ? `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-[11px] font-mono underline text-ink hover:opacity-75 break-all">${safeUrl}</a>` : ''}
            </div>
          `;
        }).join('');
      }
    };

    /**
     * 10. MAIN APPLICATION CONTROLLER
     */
    const AppController = {
      async init() {
        this.checkExternalLibraries();
        PdfPreviewService.initWorker();
        this.startWibClock();

        await StorageService.init();
        await buildNaraDefaults();
        await SettingsController.loadFromStorage();
        AIService.applySavedAiDefaults();
        AIService.checkBackend();

        this.bindEvents();
        this.syncGlobalStatusUI();
        this.recalculateProgress();
        connectN();
        activatePC();
        PreviewController.fitToWidth();

        if (window.lucide) {
          window.lucide.createIcons();
        }
      },

      checkExternalLibraries() {
        const missing = [];
        if (typeof window.lucide === 'undefined') missing.push('Lucide Icons');
        if (typeof window.pdfjsLib === 'undefined') missing.push('PDF.js');
        if (typeof window.mammoth === 'undefined') missing.push('Mammoth.js');
        if (typeof window.XLSX === 'undefined') missing.push('SheetJS (XLSX)');
        if (typeof window.Tesseract === 'undefined') missing.push('Tesseract.js (OCR)');

        if (missing.length > 0) {
          const banner = document.getElementById('libWarningBanner');
          const text = document.getElementById('libWarningText');
          text.textContent = `Pustaka eksternal tidak termuat (${missing.join(', ')}). Fitur terkait akan beralih ke mode aman.`;
          banner.classList.remove('hidden');
        }
      },

      startWibClock() {
        const updateClock = () => {
          const now = new Date();
          try {
            const timeStr = now.toLocaleTimeString('id-ID', {
              timeZone: 'Asia/Jakarta',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              hour12: false
            });
            document.getElementById('wibClock').textContent = `${timeStr} WIB`;
          } catch (e) {
            document.getElementById('wibClock').textContent = now.toTimeString().slice(0, 8) + ' WIB';
          }
        };
        updateClock();
        setInterval(updateClock, 1000);
      },

      bindEvents() {
        // SPT File Input
        const sptInput = document.getElementById('sptFileInput');
        sptInput.addEventListener('change', (e) => {
          if (e.target.files && e.target.files[0]) {
            this.handleSptUpload(e.target.files[0]);
            e.target.value = '';
          }
        });

        // SPT Drag & Drop Zone
        const dropZone = document.getElementById('sptDropZone');
        dropZone.addEventListener('dragover', (e) => {
          e.preventDefault();
          dropZone.classList.add('bg-mutedblue/25');
        });
        dropZone.addEventListener('dragleave', () => {
          dropZone.classList.remove('bg-mutedblue/25');
        });
        dropZone.addEventListener('drop', (e) => {
          e.preventDefault();
          dropZone.classList.remove('bg-mutedblue/25');
          if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
            this.handleSptUpload(e.dataTransfer.files[0]);
          }
        });

        // Master DOCX Inputs in Settings (Independent A4 & F4)
        const masterInputA4 = document.getElementById('masterDocxInputA4');
        masterInputA4.addEventListener('change', (e) => {
          if (e.target.files && e.target.files[0]) {
            SettingsController.handleMasterDocxUpload('A4', e.target.files[0]);
            e.target.value = '';
          }
        });

        const masterInputF4 = document.getElementById('masterDocxInputF4');
        masterInputF4.addEventListener('change', (e) => {
          if (e.target.files && e.target.files[0]) {
            SettingsController.handleMasterDocxUpload('F4', e.target.files[0]);
            e.target.value = '';
          }
        });

        // Import Settings JSON Input
        const jsonInput = document.getElementById('importSettingsJsonInput');
        jsonInput.addEventListener('change', (e) => {
          if (e.target.files && e.target.files[0]) {
            SettingsController.importSettingsJson(e.target.files[0]);
            e.target.value = '';
          }
        });

        // Import Employee Database Excel/CSV Input
        const empDbInput = document.getElementById('employeeDbFileInput');
        if (empDbInput) {
          empDbInput.addEventListener('change', (e) => {
            if (e.target.files && e.target.files[0]) {
              SettingsController.handleEmployeeDbUpload(e.target.files[0]);
              e.target.value = '';
            }
          });
        }
      },

      setStep(stepNum) {
        if (stepNum < 1 || stepNum > 5) return;
        AppState.activeStep = stepNum;
        for (let i = 1; i <= 5; i++) {
          const panel = document.getElementById(`panelStep${i}`);
          if (panel) {
            panel.classList.toggle('hidden', i !== stepNum);
            if (i === stepNum) {
              panel.classList.add('flex');
            } else {
              panel.classList.remove('flex');
            }
          }
        }
        if (stepNum === 2) {
          this.syncReportDataToStep2Dom();
          AIService.syncUiFromState();
          PreviewController.setSource('live');
          PreviewController.fitToWidth();
        }
        if (stepNum === 3) { PhotoManager.render(); PreviewController.setSource('live'); }
        if (stepNum === 4) this.updateFinalizationSummary();
        if (stepNum === 5) this.updateFinishSummary();
        this.recalculateProgress();
      },

      goNextStep() {
        if (AppState.activeStep < 5) {
          this.setStep(AppState.activeStep + 1);
        }
      },

      goPrevStep() {
        if (AppState.activeStep > 1) {
          this.setStep(AppState.activeStep - 1);
        }
      },

      recalculateProgress() {
        this.updateStep2CompletenessUI();
        this.updateNarrativeStats();
        PreviewController.scheduleLiveRefresh();
        const completion = ValidationService.evaluateStepCompletion(AppState);
        AppState.stepCompletion = completion;
        WordExporter.sync();
        PdfExporter.sync();

        let completedCount = 0;
        for (let i = 1; i <= 5; i++) {
          if (completion[i]) completedCount++;
        }

        const percentage = Math.round((completedCount / 5) * 100);

        // Update Top Progress Bar
        const barEl = document.getElementById('overallProgressBar');
        const percentEl = document.getElementById('overallProgressPercent');
        const countEl = document.getElementById('progressCompletedCount');

        if (barEl) barEl.style.width = `${percentage}%`;
        if (percentEl) percentEl.textContent = `${percentage}%`;
        if (countEl) countEl.textContent = `${completedCount} / 5 TAHAP SELESAI`;

        // Update Stepper Visual States (COMPLETED, ACTIVE, PENDING)
        for (let i = 1; i <= 5; i++) {
          const circle = document.getElementById(`stepperCircle${i}`);
          const statusLabel = document.getElementById(`stepperStatus${i}`);
          const rightLine = document.getElementById(`stepperLine${i}`);
          const leftLine = document.getElementById(`stepperLineLeft${i}`);

          if (!circle || !statusLabel) continue;

          const isCompleted = Boolean(completion[i]);
          const isActive = AppState.activeStep === i;

          circle.classList.remove('stepper-circle-active', 'stepper-circle-completed', 'stepper-circle-pending');

          if (isCompleted) {
            circle.classList.add('stepper-circle-completed');
            circle.innerHTML = '<i data-lucide="check" class="w-4 h-4 stroke-[2.6]"></i>';
            statusLabel.textContent = isActive ? 'Selesai (Aktif)' : 'Selesai';
            statusLabel.className = 'text-[10px] font-mono font-bold text-ink mt-0.5';
          } else if (isActive) {
            circle.classList.add('stepper-circle-active');
            circle.textContent = String(i).padStart(2, '0');
            statusLabel.textContent = 'Sedang Dikerjakan';
            statusLabel.className = 'text-[10px] font-mono font-bold text-ink mt-0.5';
          } else {
            circle.classList.add('stepper-circle-pending');
            circle.textContent = String(i).padStart(2, '0');
            statusLabel.textContent = 'Belum Dikerjakan';
            statusLabel.className = 'text-[10px] font-mono text-ink/65 mt-0.5';
          }

          // Connector lines: Sage Green when preceding step is completed
          if (rightLine) {
            rightLine.classList.toggle('bg-sage', isCompleted);
            rightLine.classList.toggle('bg-ink/20', !isCompleted);
          }
          if (leftLine) {
            const prevCompleted = Boolean(completion[i - 1]);
            leftLine.classList.toggle('bg-sage', prevCompleted);
            leftLine.classList.toggle('bg-ink/20', !prevCompleted);
          }
        }

        if (window.lucide) {
          window.lucide.createIcons();
        }
      },

      async handleSptUpload(file) {
        const validation = ValidationService.validatePdfFile(file);
        if (!validation.valid) {
          Utils.showToast(validation.message, 'error');
          return;
        }

        const hasExistingWork = Boolean(
          (AppState.extractedSptData && AppState.extractedSptData.isConfirmed) ||
          (AppState.generatedNarrative && AppState.generatedNarrative.trim().length > 0) ||
          (AppState.rawActivityNotes && AppState.rawActivityNotes.trim().length > 0) ||
          (AppState.documentationPhotos.items && AppState.documentationPhotos.items.length > 0)
        );

        const proceedUpload = async () => {
          AIService.activityConfirmed=false;
          const progressWrap = document.getElementById('sptProgressWrap');
          const progressBar = document.getElementById('sptProgressBar');
          const progressPercent = document.getElementById('sptProgressPercent');
          const progressLabel = document.getElementById('sptProgressLabel');

          progressWrap.classList.remove('hidden');
          progressLabel.textContent = 'Membuka berkas PDF SPT...';
          progressBar.style.width = '15%';
          progressPercent.textContent = '15%';

          try {
            const buffer = await file.arrayBuffer();
            const pdfDoc = await PdfPreviewService.loadPdfFromArrayBuffer(buffer);

            AppState.sptDocument = {
              fileName: file.name,
              fileSize: file.size,
              arrayBuffer: buffer,
              pdfDoc,
              numPages: pdfDoc.numPages
            };

            // Update UI Info Card
            document.getElementById('sptFileInfoCard').classList.remove('hidden');
            document.getElementById('sptFileName').textContent = file.name;
            document.getElementById('sptFileMeta').textContent =
              `Ukuran: ${Utils.formatBytes(file.size)} • Jumlah Halaman: ${pdfDoc.numPages}`;

            // Switch Preview to SPT PDF
            AppState.previewState.currentPage = 1;
            PreviewController.setSource('spt');

            // Run Phase 02 SPT Extraction Engine
            const extracted = await SptExtractionService.extractFromPdf(pdfDoc, (pct, msg) => {
              progressBar.style.width = `${pct}%`;
              progressPercent.textContent = `${pct}%`;
              progressLabel.textContent = msg;
            });

            AppState.extractedSptData = extracted;
            this.applyExtractedDataToReport(extracted);
            this.renderExtractionResultCard();
            this.updateFinalizationSummary();
            this.recalculateProgress();

            Utils.showToast(extracted.warnings.length ? 'PDF dimuat. Sebagian data belum ditemukan; periksa hasil ekstraksi.' : 'SPT berhasil diekstrak. Silakan periksa hasil ekstraksi.', extracted.warnings.length ? 'warning' : 'success');

            setTimeout(() => {
              progressWrap.classList.add('hidden');
              progressBar.style.width = '0%';
            }, 800);
          } catch (err) {
            console.error('SPT PDF Load/Extract Error:', err);
            progressWrap.classList.add('hidden');
            Utils.showToast('Gagal membaca dokumen PDF SPT. Anda dapat menggunakan Mode Input Manual.', 'error');
            this.enableManualExtractionMode();
          }
        };

        if (hasExistingWork) {
          Utils.showConfirmDialog({
            title: 'Ganti Dokumen SPT & Data Perjalanan?',
            message: 'Anda sudah memiliki data laporan atau narasi pada sesi aktif. Mengunggah SPT baru akan menggantikan data perjalanan bagian I–V dan membatalkan konfirmasi sebelumnya.',
            confirmText: 'Ya, Muat SPT Baru',
            onConfirm: proceedUpload
          });
        } else {
          await proceedUpload();
        }
      },

      async requestReExtractSpt() {
        if (!AppState.sptDocument || !AppState.sptDocument.pdfDoc) {
          Utils.showToast('Belum ada file PDF SPT yang dimuat untuk diekstraksi ulang.', 'warning');
          return;
        }

        const runReExtract = async () => {
          const progressWrap = document.getElementById('sptProgressWrap');
          const progressBar = document.getElementById('sptProgressBar');
          const progressPercent = document.getElementById('sptProgressPercent');
          const progressLabel = document.getElementById('sptProgressLabel');

          progressWrap.classList.remove('hidden');
          try {
            const extracted = await SptExtractionService.extractFromPdf(AppState.sptDocument.pdfDoc, (pct, msg) => {
              progressBar.style.width = `${pct}%`;
              progressPercent.textContent = `${pct}%`;
              progressLabel.textContent = msg;
            });
            AppState.extractedSptData = extracted;
            this.applyExtractedDataToReport(extracted);
            this.renderExtractionResultCard();
            this.updateFinalizationSummary();
            this.recalculateProgress();
            Utils.showToast('Ekstraksi ulang SPT selesai.', 'success');
          } catch (err) {
            Utils.showToast('Gagal melakukan ekstraksi ulang SPT.', 'error');
          } finally {
            setTimeout(() => {
              progressWrap.classList.add('hidden');
              progressBar.style.width = '0%';
            }, 700);
          }
        };

        if (AppState.extractedSptData && (AppState.extractedSptData.hasManualEdits || AppState.extractedSptData.isConfirmed)) {
          Utils.showConfirmDialog({
            title: 'Timpa Koreksi Manual dengan Ekstraksi Ulang?',
            message: 'Anda telah melakukan koreksi manual atau konfirmasi pada hasil ekstraksi sebelumnya. Ekstraksi ulang akan menimpa perubahan tersebut.',
            confirmText: 'Ya, Ekstraksi Ulang',
            onConfirm: runReExtract
          });
        } else {
          await runReExtract();
        }
      },

      enableManualExtractionMode() {
        if (!AppState.extractedSptData || !AppState.extractedSptData.isExtracted) {
          const manual = DefaultConfigFactory.createEmptyExtractedSpt();
          manual.isExtracted = true;
          manual.method = 'MANUAL_INPUT_MODE';
          manual.fieldStatus = {
            dasar: 'Diisi Manual',
            tujuan: 'Diisi Manual',
            waktu: 'Diisi Manual',
            maksudPerjalanan: 'Diisi Manual',
            pelaksana: 'Diisi Manual'
          };
          manual.pelaksana = [{
            nama: '',
            nip: '',
            pangkatGol: '',
            jabatan: '',
            source: 'Input Manual',
            verificationStatus: 'Diisi Manual'
          }];
          AppState.extractedSptData = manual;
          this.applyExtractedDataToReport(manual);PreviewController.setSource("live");
        }
        this.renderExtractionResultCard();
        Utils.showToast('Mode Input Manual diaktifkan. Silakan lengkapi Bagian I–V di bawah.', 'info');
      },

      applyExtractedDataToReport(ext) {
        const cleanNomor = (ext.dasar || ext.identitas.nomorSpt || '').trim();
        ext.identitas.nomorSpt = cleanNomor;
        ext.dasar = cleanNomor;
        ext.tujuan = Utils.normalizeDestinationText(ext.tujuan || '');
        ext.maksudPerjalanan = Utils.normalizePurposeText(ext.maksudPerjalanan || '');

        AppState.reportData.nomorSpt = cleanNomor;
        AppState.reportData.dasar = cleanNomor;
        AppState.reportData.tujuan = ext.tujuan;
        AppState.reportData.tanggalMulai = ext.tanggalMulai || '';
        AppState.reportData.tanggalSelesai = ext.tanggalSelesai || '';
        AppState.reportData.waktu = (ext.waktu || '').trim();
        AppState.reportData.maksudPerjalanan = ext.maksudPerjalanan;
        AppState.reportData.pelaksana = Utils.deepCloneWithBinary(ext.pelaksana || []);
        AppState.reportData.signerConfig = { mode:'all', showNumbering: true, selectedIndices:[] };

        this.syncReportDataToStep2Dom();
      },

      syncReportDataToStep2Dom() {
        const rd = AppState.reportData;

        // Format numbered pelaksana list (ONLY full name + academic titles, no NIP/rank/position)
        const namesOnlyFormatted = Utils.formatExecutorNamesOnly(rd.pelaksana);

        rd.pelaksanaText = namesOnlyFormatted;
        rd.penandatanganTugas = namesOnlyFormatted;

        const fieldMap = {
          judulLaporan: rd.judulLaporan || 'LAPORAN PERJALANAN DINAS',
          nomorSpt: rd.nomorSpt || '',
          tanggalLaporan: rd.tanggalLaporan || '',
          dasar: rd.dasar || '',
          tujuan: rd.tujuan || '',
          waktu: rd.waktu || '',
          maksudPerjalanan: rd.maksudPerjalanan || '',
          pelaksanaText: rd.pelaksanaText || '',
          penandatanganTugas: rd.penandatanganTugas || ''
        };

        document.querySelectorAll('#panelStep2 [data-field]').forEach(el => {
          const key = el.getAttribute('data-field');
          if (Object.prototype.hasOwnProperty.call(fieldMap, key)) {
            el.value = fieldMap[key];
          }
        });
        const raw = document.getElementById('rawActivityNotesInput');
        const nar = document.getElementById('generatedNarrativeInput');
        if (raw) raw.value=AppState.rawActivityNotes || '';
        if (nar) nar.value=AppState.generatedNarrative || '';
        this.renderStep2ExecutorsList();
        this.renderStep2SignerControls();
        this.updateNarrativeStats();
        this.updateStep2CompletenessUI();
        AIService.syncUiFromState();
        PreviewController.scheduleLiveRefresh();
      },

      renderExtractionResultCard() {
        const card = document.getElementById('sptExtractionResultCard');
        const ext = AppState.extractedSptData;
        if (!card || !ext || !ext.isExtracted) {
          if (card) card.classList.add('hidden');
          return;
        }

        card.classList.remove('hidden');

        // Overall status badge
        const overallBadge = document.getElementById('extOverallBadge');
        if (ext.isConfirmed) {
          overallBadge.textContent = 'TERKONFIRMASI';
          overallBadge.className = 'text-[10px] font-mono font-bold px-2 py-0.5 rounded nb-border bg-sage';
        } else {
          overallBadge.textContent = 'PERLU DIPERIKSA';
          overallBadge.className = 'text-[10px] font-mono font-bold px-2 py-0.5 rounded nb-border bg-mustard';
        }

        document.getElementById('extIssuedDateLabel').textContent = ext.identitas.tanggalTerbit || 'Tidak tercantum';
        document.getElementById('extSptTypeLabel').textContent = ext.identitas.jenisSpt || 'Surat Perintah Tugas';
        document.getElementById('extMethodBadge').textContent = ext.method;

        // Populate inputs
        document.getElementById('extInputDasar').value = ext.dasar || ext.identitas.nomorSpt || '';
        document.getElementById('extInputTujuan').value = ext.tujuan || '';
        document.getElementById('extInputTanggalMulai').value = ext.tanggalMulai || '';
        document.getElementById('extInputTanggalSelesai').value = ext.tanggalSelesai || '';
        document.getElementById('extInputWaktuFormatted').value = ext.waktu || '';
        document.getElementById('extInputMaksud').value = ext.maksudPerjalanan || '';

        // Status pills & Source Page Jump Buttons
        const applyStatusPill = (elId, statusText) => {
          const el = document.getElementById(elId);
          if (!el) return;
          el.textContent = statusText;
          el.className = 'text-[10px] font-mono font-bold px-2 py-0.5 rounded nb-border ';
          if (statusText === 'Terkonfirmasi' || statusText === 'Terdeteksi') {
            el.className += 'bg-sage';
          } else if (statusText === 'Diisi Manual') {
            el.className += 'bg-mutedblue';
          } else if (statusText === 'Perlu Diperiksa') {
            el.className += 'bg-mustard';
          } else {
            el.className += 'bg-warmbg';
          }
        };

        applyStatusPill('extStatusDasar', ext.fieldStatus.dasar);
        applyStatusPill('extStatusTujuan', ext.fieldStatus.tujuan);
        applyStatusPill('extStatusWaktu', ext.fieldStatus.waktu);
        applyStatusPill('extStatusMaksud', ext.fieldStatus.maksudPerjalanan);
        applyStatusPill('extStatusPelaksana', ext.fieldStatus.pelaksana);

        const hasPdf = Boolean(AppState.sptDocument && AppState.sptDocument.pdfDoc);
        const setPageBtn = (btnId, pageNum) => {
          const btn = document.getElementById(btnId);
          if (!btn) return;
          if (hasPdf && pageNum >= 1 && pageNum <= AppState.sptDocument.numPages) {
            btn.classList.remove('hidden');
            btn.textContent = `Hal. ${pageNum}`;
          } else {
            btn.classList.add('hidden');
          }
        };
        setPageBtn('btnJumpPageDasar', ext.sourcePages.dasar);
        setPageBtn('btnJumpPageTujuan', ext.sourcePages.tujuan);
        setPageBtn('btnJumpPageWaktu', ext.sourcePages.waktu);
        setPageBtn('btnJumpPageMaksud', ext.sourcePages.maksud);
        setPageBtn('btnJumpPagePelaksana', ext.sourcePages.pelaksana);

        // Render Executors List
        this.renderExtractedExecutorsList();

        // Populate Collapsible Debug Panel
        document.getElementById('debugPageCount').textContent = `${ext.pageCount} Halaman`;
        const perPageSummary = (ext.itemsPerPage && ext.itemsPerPage.length > 0)
          ? ext.itemsPerPage.map(it => `H${it.page}:${it.count}`).join(' | ')
          : `${ext.nativeItemCount || 0} Items`;
        document.getElementById('debugNativeItemsCount').textContent = perPageSummary;
        document.getElementById('debugMethod').textContent = ext.method;

        const missingFields = Object.entries(ext.fieldStatus)
          .filter(([, st]) => st === 'Belum Ditemukan' || st === 'Perlu Diperiksa')
          .map(([k, st]) => `- ${k}: ${st}`);
        const warnLines = [...missingFields, ...(ext.warnings || []).map(w => `! ${w}`)];
        document.getElementById('debugWarningsBox').textContent = warnLines.length > 0 ? warnLines.join('\n') : 'Tidak ada peringatan parsing.';

        const perPageBox = document.getElementById('debugPerPageTextBox');
        if (perPageBox) {
          perPageBox.textContent = (ext.pagesText && ext.pagesText.length > 0)
            ? ext.pagesText.map((txt, idx) => `--- HALAMAN ${idx + 1} ---\n${txt || '(Kosong)'}`).join('\n\n')
            : (ext.fullText || '(Kosong)');
        }

        document.getElementById('debugKepadaBlockBox').textContent = (ext.debugBlocks && ext.debugBlocks.kepada) ? ext.debugBlocks.kepada : '(Blok Kepada tidak ditemukan)';
        document.getElementById('debugUntukBlockBox').textContent = (ext.debugBlocks && ext.debugBlocks.untuk) ? ext.debugBlocks.untuk : '(Blok Untuk tidak ditemukan)';
        document.getElementById('debugNormalizedTextBox').textContent = ext.normalizedText || '(Kosong)';
        document.getElementById('debugParsedJsonBox').textContent = JSON.stringify({
          sebelumFallback: ext.beforeFallbackSnapshot || {},
          sesudahFallback: ext.afterFallbackSnapshot || {},
          hasilLengkap: {
            identitas: ext.identitas,
            dasar: ext.dasar,
            tujuan: ext.tujuan,
            tanggalMulai: ext.tanggalMulai,
            tanggalSelesai: ext.tanggalSelesai,
            waktu: ext.waktu,
            maksudPerjalanan: ext.maksudPerjalanan,
            pelaksana: ext.pelaksana
          }
        }, null, 2);

        if (window.lucide) window.lucide.createIcons();
      },

      renderExtractedExecutorsList() {
        const container = document.getElementById('extExecutorsListContainer');
        const totalBadge = document.getElementById('extExecutorTotalBadge');
        const ext = AppState.extractedSptData;
        if (!container || !ext) return;

        const list = ext.pelaksana || [];
        if (totalBadge) totalBadge.textContent = String(list.length);

        if (list.length === 0) {
          container.innerHTML = `
            <div class="p-3 rounded-[8px] bg-white nb-border text-center text-xs font-mono text-ink/70">
              Belum ada pelaksana terdaftar. Klik "Tambah Pelaksana" untuk mengisi manual.
            </div>
          `;
          return;
        }

        container.innerHTML = list.map((p, idx) => `
          <div class="p-2.5 rounded-[9px] bg-white nb-border space-y-2">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5">
                <span class="px-1.5 py-0.5 rounded bg-ink text-ivory font-mono text-[10px] font-bold">#${idx + 1}</span>
                <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-warmbg nb-border">${SettingsController.escapeHtml(p.source || 'SPT')}</span>
                <span class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded nb-border ${p.verificationStatus === 'Terdeteksi' || p.verificationStatus === 'Terkonfirmasi' ? 'bg-sage' : p.verificationStatus === 'Diisi Manual' ? 'bg-mutedblue' : 'bg-mustard'}">
                  ${SettingsController.escapeHtml(p.verificationStatus || 'Perlu Diperiksa')}
                </span>
              </div>
              <button type="button" onclick="AppController.removeExtractedExecutor(${idx})" title="Hapus Pelaksana" class="nb-btn bg-warmbg px-2 py-0.5 text-[10px] font-bold inline-flex items-center gap-1">
                <i data-lucide="trash-2" class="w-3 h-3"></i> Hapus
              </button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <span class="text-[10px] font-mono text-ink/65 block">Nama Lengkap & Gelar</span>
                <input type="text" value="${SettingsController.escapeHtml(p.nama)}" oninput="AppController.updateExtractedExecutorField(${idx}, 'nama', this.value)" placeholder="Nama lengkap beserta gelar" class="nb-input w-full text-xs font-bold">
              </div>
              <div>
                <span class="text-[10px] font-mono text-ink/65 block">NIP / NIK</span>
                <input type="text" value="${SettingsController.escapeHtml(p.nip)}" oninput="AppController.updateExtractedExecutorField(${idx}, 'nip', this.value)" placeholder="18 digit NIP atau NIK" class="nb-input w-full font-mono text-xs">
              </div>
              <div>
                <span class="text-[10px] font-mono text-ink/65 block">Pangkat / Golongan</span>
                <input type="text" value="${SettingsController.escapeHtml(p.pangkatGol)}" oninput="AppController.updateExtractedExecutorField(${idx}, 'pangkatGol', this.value)" placeholder="Pembina (IV/a)" class="nb-input w-full text-xs">
              </div>
              <div>
                <span class="text-[10px] font-mono text-ink/65 block">Jabatan</span>
                <input type="text" value="${SettingsController.escapeHtml(p.jabatan)}" oninput="AppController.updateExtractedExecutorField(${idx}, 'jabatan', this.value)" placeholder="Jabatan sesuai SPT" class="nb-input w-full text-xs">
              </div>
            </div>
          </div>
        `).join('');

        if (window.lucide) window.lucide.createIcons();
      },

      handleExtFieldEdit(field, value) {
        const ext = AppState.extractedSptData;
        if (!ext) return;

        ext.hasManualEdits = true;
        ext.isConfirmed = false;

        if (field === 'nomorSpt' || field === 'dasar') {
          ext.identitas.nomorSpt = value;
          ext.dasar = value;
          AppState.reportData.nomorSpt = value;
          AppState.reportData.dasar = value;
          ext.fieldStatus.dasar = 'Diisi Manual';
        } else if (field === 'tujuan') {
          ext.tujuan = value;
          AppState.reportData.tujuan = value;
          ext.fieldStatus.tujuan = 'Diisi Manual';
        } else if (field === 'waktu') {
          ext.waktu = value;
          AppState.reportData.waktu = value;
          ext.fieldStatus.waktu = 'Diisi Manual';
        } else if (field === 'maksudPerjalanan') {
          ext.maksudPerjalanan = value;
          AppState.reportData.maksudPerjalanan = value;
          ext.fieldStatus.maksudPerjalanan = 'Diisi Manual';
        }

        this.syncReportDataToStep2Dom();
        this.updateFinalizationSummary();
        this.recalculateProgress();
      },

      handleExtDateChange() {
        const ext = AppState.extractedSptData;
        if (!ext) return;

        const startVal = document.getElementById('extInputTanggalMulai').value;
        const endVal = document.getElementById('extInputTanggalSelesai').value;
        ext.tanggalMulai = startVal;
        ext.tanggalSelesai = endVal;
        AppState.reportData.tanggalMulai = startVal;
        AppState.reportData.tanggalSelesai = endVal;

        const formatted = Utils.formatDateRangeID(startVal, endVal);
        {
          ext.waktu = formatted||'';
          AppState.reportData.waktu = formatted;
          document.getElementById('extInputWaktuFormatted').value = formatted;
        }

        ext.hasManualEdits = true;
        ext.isConfirmed = false;
        ext.fieldStatus.waktu = 'Diisi Manual';
        this.syncReportDataToStep2Dom();
        this.recalculateProgress();
      },

      addExtractedExecutor() {
        const ext = AppState.extractedSptData;
        if (!ext) return;
        ext.pelaksana.push({
          nama: '',
          nip: '',
          pangkatGol: '',
          jabatan: '',
          source: 'Input Manual',
          verificationStatus: 'Diisi Manual'
        });
        ext.hasManualEdits = true;
        ext.isConfirmed = false;
        ext.fieldStatus.pelaksana = 'Diisi Manual';
        this.renderExtractedExecutorsList();
        this.applyExtractedDataToReport(ext);
        this.recalculateProgress();
      },

      removeExtractedExecutor(index) {
        const ext = AppState.extractedSptData;
        if (!ext || !ext.pelaksana) return;
        ext.pelaksana.splice(index, 1);
        ext.hasManualEdits = true;
        ext.isConfirmed = false;
        ext.fieldStatus.pelaksana = ext.pelaksana.length > 0 ? 'Diisi Manual' : 'Belum Ditemukan';
        this.renderExtractedExecutorsList();
        this.applyExtractedDataToReport(ext);
        this.recalculateProgress();
      },

      updateExtractedExecutorField(index, key, value) {
        const ext = AppState.extractedSptData;
        if (!ext || !ext.pelaksana || !ext.pelaksana[index]) return;
        ext.pelaksana[index][key] = value;
        ext.pelaksana[index].verificationStatus = 'Diisi Manual';
        ext.hasManualEdits = true;
        ext.isConfirmed = false;
        ext.fieldStatus.pelaksana = 'Diisi Manual';
        this.applyExtractedDataToReport(ext);
        this.recalculateProgress();
      },

      confirmExtractionAndProceed() {
        const ext = AppState.extractedSptData;
        if (!ext) return;

        // Validate mandatory I-V fields before confirming Step 01
        const validExecutors = (ext.pelaksana || []).filter(p => p.nama && p.nama.trim().length >= 2);
        if (!ext.dasar || ext.dasar.trim().length < 5) {
          Utils.showToast('Bagian I. DASAR (Nomor/Uraian SPT) wajib diisi sebelum konfirmasi.', 'warning');
          return;
        }
        if (!ext.tujuan || ext.tujuan.trim().length < 3) {
          Utils.showToast('Bagian II. TUJUAN wajib diisi sebelum konfirmasi.', 'warning');
          return;
        }
        if (!ext.waktu || ext.waktu.trim().length < 4) {
          Utils.showToast('Bagian III. WAKTU pelaksanaan wajib diisi sebelum konfirmasi.', 'warning');
          return;
        }
        if (!ext.maksudPerjalanan || ext.maksudPerjalanan.trim().length < 5) {
          Utils.showToast('Bagian IV. MAKSUD PERJALANAN wajib diisi sebelum konfirmasi.', 'warning');
          return;
        }
        if (validExecutors.length === 0) {
          Utils.showToast('Bagian V. PELAKSANA minimal berisi 1 nama pelaksana.', 'warning');
          return;
        }

        ext.pelaksana = validExecutors.map(p => ({ ...p, verificationStatus: 'Terkonfirmasi' }));
        ext.fieldStatus = {
          dasar: 'Terkonfirmasi',
          tujuan: 'Terkonfirmasi',
          waktu: 'Terkonfirmasi',
          maksudPerjalanan: 'Terkonfirmasi',
          pelaksana: 'Terkonfirmasi'
        };
        ext.isConfirmed = true;

        this.applyExtractedDataToReport(ext);
        this.renderExtractionResultCard();
        this.recalculateProgress();
        Utils.showToast('Data SPT Bagian I–V terkonfirmasi dan disalin ke Form Laporan.', 'success');
        this.goNextStep();
      },

      jumpToSourcePage(sectionKey) {
        const ext = AppState.extractedSptData;
        if (!ext || !AppState.sptDocument.pdfDoc) return;
        const pageNum = ext.sourcePages[sectionKey] || 1;
        AppState.previewState.currentPage = Math.max(1, Math.min(AppState.sptDocument.numPages, pageNum));
        PreviewController.setSource('live');
        Utils.showToast(`Menampilkan sumber informasi pada halaman ${AppState.previewState.currentPage}.`, 'info');
      },

      openRawSptTextModal() {
        const ext = AppState.extractedSptData;
        if (!ext || !ext.isExtracted) {
          Utils.showToast('Belum ada teks SPT yang diekstrak.', 'warning');
          return;
        }
        document.getElementById('rawSptTextMeta').textContent = `Metode: ${ext.method} • Jumlah Halaman: ${ext.pageCount}`;
        document.getElementById('rawSptTextContent').textContent = ext.fullText || '(Tidak ada teks terbaca)';
        document.getElementById('rawSptTextModal').classList.remove('hidden');
        if (window.lucide) window.lucide.createIcons();
      },

      removeSptFile() {
        AppState.sptDocument = {
          fileName: '',
          fileSize: 0,
          arrayBuffer: null,
          pdfDoc: null,
          numPages: 0
        };
        AppState.extractedSptData = DefaultConfigFactory.createEmptyExtractedSpt();
        document.getElementById('sptFileInfoCard').classList.add('hidden');
        document.getElementById('sptExtractionResultCard').classList.add('hidden');
        if (AppState.previewState.source === 'spt') {
          PreviewController.render();
        }
        this.updateFinalizationSummary();
        this.recalculateProgress();
        Utils.showToast('Dokumen SPT dihapus dari sesi aktif.', 'info');
      },

      proceedFromStep2ToStep3() {
        const missing = this.getStep2MissingSections();
        if (missing.length > 0) {
          Utils.showToast(`Perhatian: Bagian berikut belum lengkap (${missing.join(', ')}). Anda tetap dapat meninjau Step 03.`, 'warning');
        }
        this.goNextStep();
      },

      getStep2MissingSections() {
        const rd = AppState.reportData || {};
        const missing = [];
        if (!(rd.dasar || '').trim() || (rd.dasar || '').trim().length < 3) missing.push('I. Dasar (Nomor SPT)');
        if (!(rd.tujuan || '').trim() || (rd.tujuan || '').trim().length < 3) missing.push('II. Tujuan');
        if (!(rd.waktu || '').trim() || (rd.waktu || '').trim().length < 4) missing.push('III. Waktu');
        if (!(rd.maksudPerjalanan || '').trim() || (rd.maksudPerjalanan || '').trim().length < 5) missing.push('IV. Maksud Perjalanan');
        const hasValidExecutors = Array.isArray(rd.pelaksana) && rd.pelaksana.some(p => p && p.nama && p.nama.trim().length >= 2);
        if (!hasValidExecutors) missing.push('V. Pelaksana');
        if (!(AppState.generatedNarrative || '').trim() || (AppState.generatedNarrative || '').trim().length < 10) missing.push('VI. Hasil (Narasi)');
        if (AppState.aiGenerationState?.hasUnreviewedAiDraft) missing.push('VI. Konfirmasi narasi AI');
        return missing;
      },

      updateStep2CompletenessUI() {
        const rd = AppState.reportData || {};
        const checks = [
          { idx: 1, label: 'I. Dasar', ok: (rd.dasar || '').trim().length >= 3 },
          { idx: 2, label: 'II. Tujuan', ok: (rd.tujuan || '').trim().length >= 3 },
          { idx: 3, label: 'III. Waktu', ok: (rd.waktu || '').trim().length >= 4 },
          { idx: 4, label: 'IV. Maksud', ok: (rd.maksudPerjalanan || '').trim().length >= 5 },
          { idx: 5, label: 'V. Pelaksana', ok: Array.isArray(rd.pelaksana) && rd.pelaksana.some(p => p && p.nama && p.nama.trim().length >= 2) },
          { idx: 6, label: 'VI. Hasil', ok: (AppState.generatedNarrative || '').trim().length >= 10 && !AppState.aiGenerationState?.hasUnreviewedAiDraft }
        ];

        let okCount = 0;
        checks.forEach(c => {
          if (c.ok) okCount++;
          const pill = document.getElementById(`indBagian${c.idx}`);
          const badge = document.getElementById(`statusBadgeBagian${c.idx}`);
          if (pill) {
            pill.className = `px-2 py-0.5 rounded nb-border ${c.ok ? 'bg-sage' : 'bg-white text-ink/70'}`;
            pill.textContent = `${c.ok ? '✓ ' : ''}${c.label}`;
          }
          if (badge) {
            badge.className = `text-[10px] font-mono px-1.5 py-0.5 rounded nb-border font-bold ${c.ok ? 'bg-sage' : 'bg-warmbg'}`;
            badge.textContent = c.ok ? 'LENGKAP' : 'WAJIB';
          }
        });

        const totalBadge = document.getElementById('step2CompletenessBadge');
        if (totalBadge) {
          totalBadge.textContent = `${okCount} / 6 LENGKAP`;
          totalBadge.className = `px-2 py-0.5 rounded nb-border font-bold ${okCount === 6 ? 'bg-sage' : 'bg-mustard'}`;
        }

        const missing = this.getStep2MissingSections();
        const warnBox = document.getElementById('step2MissingWarningBox');
        if (warnBox) {
          if (missing.length > 0) {
            warnBox.classList.remove('hidden');
            warnBox.innerHTML = `<strong>Belum Lengkap:</strong> ${missing.join(' • ')}`;
          } else {
            warnBox.classList.add('hidden');
            warnBox.textContent = '';
          }
        }
      },

      renderStep2ExecutorsList() {
        const container = document.getElementById('step2ExecutorsListContainer');
        const countLabel = document.getElementById('step2ExecutorCountLabel');
        if (!container) return;

        const list = AppState.reportData.pelaksana || [];
        if (countLabel) countLabel.textContent = String(list.length);

        if (list.length === 0) {
          container.innerHTML = `
            <div class="p-3 rounded-[8px] bg-white nb-border text-center text-xs font-mono text-ink/70">
              Belum ada pelaksana terdaftar. Klik "Tambah Pelaksana" untuk menambahkan nama pelaksana.
            </div>
          `;
          return;
        }

        container.innerHTML = list.map((p, idx) => `
          <div class="p-2 rounded-[8px] bg-white nb-border flex items-center gap-1.5">
            <span class="px-2 py-1 rounded bg-sage nb-border font-mono text-[11px] font-extrabold shrink-0">${idx + 1}.</span>
            <input type="text"
              value="${SettingsController.escapeHtml((p.nama || '').replace(/^\d+\.\s*/, ''))}"
              oninput="AppController.updateStep2ExecutorName(${idx}, this.value)"
              placeholder="Nama lengkap & gelar akademik..."
              class="nb-input flex-1 min-w-0 text-xs font-bold py-1.5">
            <div class="flex items-center gap-1 shrink-0">
              <button type="button" onclick="AppController.moveStep2Executor(${idx}, -1)" ${idx === 0 ? 'disabled' : ''} title="Geser Naik" class="nb-btn bg-warmbg p-1.5">
                <i data-lucide="chevron-up" class="w-3.5 h-3.5"></i>
              </button>
              <button type="button" onclick="AppController.moveStep2Executor(${idx}, 1)" ${idx === list.length - 1 ? 'disabled' : ''} title="Geser Turun" class="nb-btn bg-warmbg p-1.5">
                <i data-lucide="chevron-down" class="w-3.5 h-3.5"></i>
              </button>
              <button type="button" onclick="AppController.removeStep2Executor(${idx})" title="Hapus Pelaksana" class="nb-btn bg-softpink/70 p-1.5">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>
        `).join('');

        if (window.lucide) window.lucide.createIcons();
      },

      addStep2Executor() {
        if (!Array.isArray(AppState.reportData.pelaksana)) {
          AppState.reportData.pelaksana = [];
        }
        AppState.reportData.pelaksana.push({
          nama: '',
          nip: '',
          pangkatGol: '',
          jabatan: '',
          source: 'Report Builder',
          verificationStatus: 'Diisi Manual'
        });
        if (AppState.reportData.signerConfig && AppState.reportData.signerConfig.mode === 'selected') {
          AppState.reportData.signerConfig.selectedIndices.push(AppState.reportData.pelaksana.length - 1);
        }
        AppState.reportData.pelaksanaText = Utils.formatExecutorNamesOnly(AppState.reportData.pelaksana);
        this.renderStep2ExecutorsList();
        this.renderStep2SignerControls();
        this.updateStep2CompletenessUI();
        this.updateFinalizationSummary();
        this.recalculateProgress();
        PreviewController.scheduleLiveRefresh();
      },

      updateStep2ExecutorName(index, val) {
        if (!AppState.reportData.pelaksana || !AppState.reportData.pelaksana[index]) return;
        const person=AppState.reportData.pelaksana[index];
        if(person.nama!==val) { person.nip=''; person.pangkatGol=''; person.jabatan=''; person.verificationStatus='Diisi Manual'; }
        AppState.reportData.pelaksana[index].nama = val.replace(/^\d+\.\s*/, '');
        AppState.reportData.pelaksanaText = Utils.formatExecutorNamesOnly(AppState.reportData.pelaksana);
        this.renderStep2SignerControls();
        this.updateStep2CompletenessUI();
        this.updateFinalizationSummary();
        this.recalculateProgress();
        PreviewController.scheduleLiveRefresh();
      },

      moveStep2Executor(index, delta) {
        const list = AppState.reportData.pelaksana;
        const target = index + delta;
        if (!list || target < 0 || target >= list.length) return;
        const cfg = AppState.reportData.signerConfig;
        if(cfg && Array.isArray(cfg.selectedIndices)) cfg.selectedIndices=cfg.selectedIndices.map(i=>i===index?target:i===target?index:i).sort((a,b)=>a-b);
        const temp = list[index];
        list[index] = list[target];
        list[target] = temp;
        AppState.reportData.pelaksanaText = Utils.formatExecutorNamesOnly(list);
        this.renderStep2ExecutorsList();
        this.renderStep2SignerControls();
        this.recalculateProgress();
        PreviewController.scheduleLiveRefresh();
      },

      removeStep2Executor(index) {
        const list = AppState.reportData.pelaksana;
        if (!list || !list[index]) return;
        list.splice(index, 1);
        if (AppState.reportData.signerConfig && Array.isArray(AppState.reportData.signerConfig.selectedIndices)) {
          AppState.reportData.signerConfig.selectedIndices = AppState.reportData.signerConfig.selectedIndices
            .filter(i => i !== index)
            .map(i => (i > index ? i - 1 : i));
        }
        AppState.reportData.pelaksanaText = Utils.formatExecutorNamesOnly(list);
        this.renderStep2ExecutorsList();
        this.renderStep2SignerControls();
        this.updateStep2CompletenessUI();
        this.updateFinalizationSummary();
        this.recalculateProgress();
        PreviewController.scheduleLiveRefresh();
      },

      renderStep2SignerControls() {
        const container = document.getElementById('step2SignerSelectionList');
        if (!container) return;

        const rd = AppState.reportData;
        if (!rd.signerConfig) {
          rd.signerConfig = { mode: 'all', showNumbering: true, selectedIndices: [] };
        }

        const cfg = rd.signerConfig;
        const numChk = document.getElementById('chkSignerNumbering');
        if (numChk) numChk.checked = cfg.showNumbering !== false;

        document.querySelectorAll('input[name="signerSelectionMode"]').forEach(r => {
          r.checked = (r.value === cfg.mode);
        });

        const validList = (rd.pelaksana || [])
          .map((p, idx) => ({ ...p, originalIndex: idx }))
          .filter(p => p && p.nama && p.nama.trim().length > 0);

        if (validList.length === 0) {
          container.innerHTML = `<div class="text-[11px] font-mono text-ink/65 py-1">Daftar pelaksana masih kosong.</div>`;
          return;
        }

        if (cfg.mode === 'all') {
          container.innerHTML = `
            <div class="p-2 rounded bg-ivory nb-border space-y-1 font-mono text-[11px]">
              ${validList.map((p, i) => `
                <div class="flex items-center justify-between gap-2">
                  <span class="truncate">${cfg.showNumbering !== false ? `${i + 1}. ` : ''}${SettingsController.escapeHtml(p.nama.replace(/^\d+\.\s*/, '').trim())}</span>
                  <span class="text-ink/60 shrink-0">....................</span>
                </div>
              `).join('')}
            </div>
          `;
        } else {
          const selectedSet = new Set(cfg.selectedIndices || []);
          container.innerHTML = `
            <div class="p-2 rounded bg-ivory nb-border space-y-1.5">
              ${validList.map((p) => {
                const isChecked = selectedSet.has(p.originalIndex);
                return `
                  <label class="flex items-center justify-between gap-2 text-xs cursor-pointer hover:bg-white px-1.5 py-1 rounded">
                    <span class="flex items-center gap-2 min-w-0">
                      <input type="checkbox" ${isChecked ? 'checked' : ''} onchange="AppController.toggleSpecificSigner(${p.originalIndex}, this.checked)" class="w-3.5 h-3.5 accent-ink">
                      <span class="font-bold truncate">${SettingsController.escapeHtml(p.nama.replace(/^\d+\.\s*/, '').trim())}</span>
                    </span>
                    <span class="font-mono text-[10px] text-ink/60 shrink-0">TTD</span>
                  </label>
                `;
              }).join('')}
            </div>
          `;
        }
      },

      toggleSignerNumbering(checked) {
        if (!AppState.reportData.signerConfig) {
          AppState.reportData.signerConfig = { mode: 'all', showNumbering: true, selectedIndices: [] };
        }
        AppState.reportData.signerConfig.showNumbering = checked;
        this.renderStep2SignerControls();
        PreviewController.scheduleLiveRefresh();
      },

      setSignerSelectionMode(mode) {
        if (!AppState.reportData.signerConfig) {
          AppState.reportData.signerConfig = { mode: 'all', showNumbering: true, selectedIndices: [] };
        }
        AppState.reportData.signerConfig.mode = mode;
        if (mode === 'selected' && (!AppState.reportData.signerConfig.selectedIndices || AppState.reportData.signerConfig.selectedIndices.length === 0)) {
          AppState.reportData.signerConfig.selectedIndices = (AppState.reportData.pelaksana || []).map((_, idx) => idx);
        }
        this.renderStep2SignerControls();
        PreviewController.scheduleLiveRefresh();
      },

      toggleSpecificSigner(index, checked) {
        if (!AppState.reportData.signerConfig) {
          AppState.reportData.signerConfig = { mode: 'selected', showNumbering: true, selectedIndices: [] };
        }
        const set = new Set(AppState.reportData.signerConfig.selectedIndices || []);
        if (checked) {
          set.add(index);
        } else {
          set.delete(index);
        }
        AppState.reportData.signerConfig.selectedIndices = Array.from(set).sort((a, b) => a - b);
        PreviewController.scheduleLiveRefresh();
      },

      toggleIncludeReportDate(checked) {
        AppState.reportData.includeTanggalLaporan = checked;
        PreviewController.scheduleLiveRefresh();
      },

      updateNarrativeStats() {
        const statsEl = document.getElementById('narrativeStatsLabel');
        if (!statsEl) return;
        const text = (AppState.generatedNarrative || '').trim();
        if (!text) {
          statsEl.textContent = '0 Paragraf • 0 Kata';
          return;
        }
        const paragraphs = text.split(/\r?\n+/).map(p => p.trim()).filter(Boolean);
        const words = text.split(/\s+/).filter(Boolean);
        statsEl.textContent = `${paragraphs.length} Paragraf • ${words.length} Kata`;
      },

      copyRawNotesToNarrative() {
        const raw = (AppState.rawActivityNotes || '').trim();
        if (!raw) {
          Utils.showToast('Catatan kegiatan mentah masih kosong.', 'warning');
          return;
        }
        const current = (AppState.generatedNarrative || '').trim();
        const combined = current ? `${current}\n\n${raw}` : raw;
        AppState.generatedNarrative = combined;
        const narrativeEl = document.getElementById('generatedNarrativeInput');
        if (narrativeEl) narrativeEl.value = combined;

        this.updateNarrativeStats();
        this.updateStep2CompletenessUI();
        this.updateFinalizationSummary();
        this.recalculateProgress();
        AIService.syncUiFromState();
        PreviewController.scheduleLiveRefresh();
        Utils.showToast('Catatan kegiatan mentah disalin ke editor narasi.', 'success');
      },

      copyNarrativeToClipboard() {
        const text = (AppState.generatedNarrative || '').trim();
        if (!text) {
          Utils.showToast('Editor narasi masih kosong.', 'warning');
          return;
        }
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        try {
          if(!document.execCommand('copy')) throw new Error('Clipboard tidak tersedia');
          Utils.showToast('Narasi hasil pelaksanaan tugas berhasil disalin ke clipboard.', 'success');
        } catch (err) {
          Utils.showToast('Gagal menyalin narasi ke clipboard.', 'error');
        }
        document.body.removeChild(textarea);
      },

      confirmClearNarrative() {
        if (!(AppState.generatedNarrative || '').trim()) {
          Utils.showToast('Editor narasi sudah kosong.', 'info');
          return;
        }
        Utils.showConfirmDialog({
          title: 'Hapus Narasi Hasil Pelaksanaan Tugas?',
          message: 'Seluruh teks pada editor Narasi Hasil Pelaksanaan Tugas (Bagian VI) akan dihapus. Catatan kegiatan mentah tidak akan terhapus.',
          confirmText: 'Ya, Hapus Narasi',
          onConfirm: () => {
            AppState.generatedNarrative = '';
            AppState.aiGenerationState.hasUnreviewedAiDraft = false;
            AppState.aiGenerationState.hasEditedNarrative = false;
            AppState.aiGenerationState.references=[];
            AppState.aiGenerationState.verificationWarning='';
            const narrativeEl = document.getElementById('generatedNarrativeInput');
            if (narrativeEl) narrativeEl.value = '';
            this.updateNarrativeStats();
            this.updateStep2CompletenessUI();
            this.updateFinalizationSummary();
            this.recalculateProgress();
            AIService.syncUiFromState();
            PreviewController.scheduleLiveRefresh();
            Utils.showToast('Narasi berhasil dihapus.', 'info');
          }
        });
      },

      updateReportField(el) {
        const field = el.getAttribute('data-field');
        if (field) {
          AppState.reportData[field] = el.value;
          if (field === 'dasar') {
            AppState.reportData.nomorSpt = el.value;
          }
          AIService.syncUiFromState();
          this.updateFinalizationSummary();
          this.recalculateProgress();
        }
      },

      updateReportPelaksanaText(val) {
        AppState.reportData.pelaksanaText = val;
        AppState.reportData.penandatanganTugas = val;
        const signerFieldEl = document.querySelector('#panelStep2 [data-field="penandatanganTugas"]');
        if (signerFieldEl && signerFieldEl.value !== val) {
          signerFieldEl.value = val;
        }
        // Parse lines back into structured pelaksana array so Step 01/05 stay in sync without losing existing NIP/rank/role
        const lines = val.split('\n').map(l => l.trim()).filter(Boolean);
        AppState.reportData.pelaksana = lines.map((line, idx) => {
          const cleanName = line.replace(/^\d+\.\s*/, '').trim();
          const existing = (AppState.reportData.pelaksana && AppState.reportData.pelaksana[idx]) || {};
          return {
            nama: cleanName,
            nip: existing.nip || '',
            pangkatGol: existing.pangkatGol || '',
            jabatan: existing.jabatan || '',
            source: existing.source || 'Edit Step 02',
            verificationStatus: existing.verificationStatus || 'Diisi Manual'
          };
        });
        this.updateFinalizationSummary();
        this.recalculateProgress();
      },

      updateRawNotes(val) {
        AppState.rawActivityNotes = val;
        AIService.syncUiFromState();
        this.updateFinalizationSummary();
        this.recalculateProgress();
      },

      updateNarrative(val) {
        AppState.generatedNarrative = val;
        if (val.trim().length > 0) {
          AppState.aiGenerationState.hasEditedNarrative = true;
          // Editing does not count as explicit review.
        } else {
          AppState.aiGenerationState.hasEditedNarrative = false;
          AppState.aiGenerationState.hasUnreviewedAiDraft = false;
        }
        AIService.syncUiFromState();
        this.updateFinalizationSummary();
        this.recalculateProgress();
      },

      updatePhotoLayout(val) {
        AppState.documentationPhotos.layoutPerPage = ['1','2','4'].includes(val) ? val : '1';
        PhotoManager.render();
        this.updateFinalizationSummary();
        this.recalculateProgress();
      },

      updateDocNotes(val) {
        AppState.documentationPhotos.generalNotes = val;
        this.recalculateProgress();
      },

      updateOutputFilename(val) {
        AppState.outputSettings.filename = val;
        this.updateFinishSummary();
        this.recalculateProgress();
      },

      selectPaperFormat(format, silent = false) {
        if (format !== 'A4' && format !== 'F4') return;
        AppState.selectedPaperFormat = format;
        this.syncGlobalStatusUI();
        if (['master','live'].includes(AppState.previewState.source)) {
          PreviewController.render();
        }
        if (!silent) {
          const dims = format === 'A4' ? '210 × 297 mm' : '215.9 × 330.2 mm';
          Utils.showToast(`Format kertas diatur ke ${format} Portrait (${dims}). Data laporan tetap dipertahankan.`, 'info');
        }
      },

      syncGlobalStatusUI() {
        const fmt = AppState.selectedPaperFormat || 'A4';
        const hasA4 = Boolean(AppState.masterTemplates.A4 && AppState.masterTemplates.A4.arrayBuffer);
        const hasF4 = Boolean(AppState.masterTemplates.F4 && AppState.masterTemplates.F4.arrayBuffer);
        const activeMaster = AppState.masterTemplates[fmt];
        const hasActiveMaster = Boolean(activeMaster && activeMaster.arrayBuffer);

        // Update Step 01 Interactive Paper Format Cards
        ['A4', 'F4'].forEach(code => {
          const card = document.getElementById(`paperCard${code}`);
          const iconWrap = document.getElementById(`paperRadioIcon${code}`);
          const statusEl = document.getElementById(`paperCardStatus${code}`);
          const isSelected = fmt === code;
          const isAvailable = code === 'A4' ? hasA4 : hasF4;

          if (card) {
            card.classList.toggle('bg-sage', isSelected);
            card.classList.toggle('bg-ivory', !isSelected);
          }
          if (iconWrap) {
            const checkIcon = iconWrap.querySelector('svg, i');
            if (checkIcon) checkIcon.classList.toggle('hidden', !isSelected);
          }
          if (statusEl) {
            statusEl.textContent = isAvailable ? (AppState.masterTemplates[code].builtin?'Siap • Bawaan':'Siap • Lokal') : 'Belum Diimpor';
            statusEl.className = `font-bold px-1.5 py-0.5 rounded nb-border ${isAvailable ? 'bg-white text-ink' : 'bg-warmbg text-ink/75'}`;
          }
        });

        // Header Badge & Readiness Bar
        const dot = document.getElementById('headerMasterDot');
        const label = document.getElementById('headerMasterLabel');
        const readinessMaster = document.getElementById('readinessMasterStatus');
        const readinessDb = document.getElementById('readinessDbStatus');
        const empCount = (AppState.employeeDatabase && Array.isArray(AppState.employeeDatabase.records))
          ? AppState.employeeDatabase.records.length
          : 0;
        const step1FormatLabel = document.getElementById('step1ActiveFormatLabel');
        const step1MasterDesc = document.getElementById('step1MasterDesc');
        const btnPreviewMasterText = document.getElementById('btnPreviewMasterText');
        const step2FormatBadge = document.getElementById('step2FormatBadge');

        if (step1FormatLabel) step1FormatLabel.textContent = `${fmt} PORTRAIT`;
        if (btnPreviewMasterText) btnPreviewMasterText.textContent = `Master DOCX (${fmt})`;
        if (step2FormatBadge) step2FormatBadge.textContent = `${fmt} PORTRAIT`;

        if (hasActiveMaster) {
          if (dot) {
            dot.classList.remove('bg-softpink');
            dot.classList.add('bg-sage');
          }
          if (label) label.textContent = `Master ${fmt}: ${activeMaster.fileName}`;
          if (step1MasterDesc) step1MasterDesc.textContent = `Aktif (${fmt} Portrait): ${activeMaster.fileName} (${Utils.formatBytes(activeMaster.fileSize)})`;
        } else {
          if (dot) {
            dot.classList.remove('bg-sage');
            dot.classList.add('bg-softpink');
          }
          if (label) label.textContent = `Master ${fmt}: Belum Dimuat`;
          if (step1MasterDesc) step1MasterDesc.textContent = `Belum ada master template DOCX untuk format ${fmt} Portrait. Silakan impor melalui Settings.`;
        }

        if (readinessMaster) readinessMaster.textContent = `A4: ${hasA4 ? 'OK' : 'KOSONG'} | F4: ${hasF4 ? 'OK' : 'KOSONG'}`;
        if (readinessDb) {
          readinessDb.textContent = `${empCount} PEGAWAI`;
        }

        // Step 02 Signer Preview (Uses SPT executors by default, NOT Kepala Biro unless listed as executor)
        const signerEl = document.getElementById('step2SignerPreview');
        if (signerEl) {
          const execCount = (AppState.reportData.pelaksana || []).filter(p => p.nama && p.nama.trim()).length;
          signerEl.textContent = execCount > 0
            ? `Menggunakan ${execCount} pelaksana tugas dari Bagian V sebagai penandatangan laporan (dapat disesuaikan).`
            : 'Menggunakan daftar pelaksana SPT sebagai penandatangan laporan (bukan Kepala Biro kecuali termasuk pelaksana).';
        }

        this.updateFinalizationSummary();
        this.updateFinishSummary();
        this.recalculateProgress();
      },

      updateFinalizationSummary() {
        const fmt = AppState.selectedPaperFormat || 'A4';
        const hasSpt = Boolean(AppState.sptDocument && AppState.sptDocument.pdfDoc);
        const activeMaster = AppState.masterTemplates[fmt];
        const hasMaster = Boolean(activeMaster && activeMaster.arrayBuffer);

        const sptBadge = document.getElementById('summarySptStatus');
        sptBadge.textContent = hasSpt ? `TERMUAT (${AppState.sptDocument.numPages} HAL)` : 'BELUM DIMUAT';
        sptBadge.className = `font-mono font-bold px-2 py-0.5 rounded nb-border ${hasSpt ? 'bg-sage' : 'bg-warmbg'}`;

        const masterBadge = document.getElementById('summaryMasterStatus');
        masterBadge.textContent = hasMaster ? `ACUAN TERSEDIA (${fmt})` : `FORMAT BAKU (${fmt})`;
        masterBadge.className = 'font-mono font-bold px-2 py-0.5 rounded nb-border bg-sage';

        // Count filled form fields
        const filledFields = Object.values(AppState.reportData).filter(v => {
          if (typeof v === 'string') return v.trim() !== '';
          if (Array.isArray(v)) return v.some(item => item && item.nama && item.nama.trim() !== '');
          return false;
        }).length;
        const hasNotes = AppState.rawActivityNotes.trim() !== '' || AppState.generatedNarrative.trim() !== '';
        const totalFilled = filledFields + (hasNotes ? 1 : 0);

        const dataBadge = document.getElementById('summaryDataStatus');
        dataBadge.textContent = totalFilled > 0 ? `${totalFilled} BAGIAN TERISI` : 'DRAFT KOSONG';
        dataBadge.className = `font-mono font-bold px-2 py-0.5 rounded nb-border ${totalFilled > 0 ? 'bg-softpink/60' : 'bg-warmbg'}`;

        const docBadge = document.getElementById('summaryDocStatus');
        docBadge.textContent = `${AppState.documentationPhotos.items.length} FOTO (LAYOUT ${AppState.documentationPhotos.layoutPerPage}/HAL)`;

        const paperBadge = document.getElementById('summaryPaperSize');
        paperBadge.textContent = fmt === 'A4' ? 'A4 Portrait (210 × 297 mm)' : 'F4 Portrait (215.9 × 330.2 mm)';
      },

      updateFinishSummary() {
        const fmt = AppState.selectedPaperFormat || 'A4';
        const filenameEl = document.getElementById('finishFilenameLabel');
        const paperFormatEl = document.getElementById('finishPaperFormatLabel');
        const summaryEl = document.getElementById('finishActivitySummary');
        const execEl = document.getElementById('finishExecutorCount');
        const photoEl = document.getElementById('finishPhotoCount');

        if (filenameEl) {
          const baseName = (AppState.outputSettings.filename || 'Laporan_Pelaksanaan_Tugas_Biro_Perekonomian.docx').replace(/\.(docx|pdf)$/i, '');
          filenameEl.textContent = `${baseName} (.pdf / .docx)`;
        }

        if (paperFormatEl) {
          paperFormatEl.textContent = fmt === 'A4'
            ? 'A4 Portrait (210 × 297 mm)'
            : 'F4 Portrait (215.9 × 330.2 mm)';
        }

        if (summaryEl) {
          const title = (AppState.reportData.judulLaporan || '').trim();
          const purpose = (AppState.reportData.maksudPerjalanan || '').trim();
          const place = (AppState.reportData.tujuan || '').trim();
          if (title || purpose) {
            summaryEl.textContent = `${purpose || title}${place ? ' — Tujuan: ' + place : ''}`;
          } else {
            summaryEl.textContent = 'Belum ada ringkasan kegiatan yang diisi pada Step 02.';
          }
        }

        if (execEl) {
          const structuredExecs = (AppState.reportData.pelaksana || []).filter(p => p.nama && p.nama.trim());
          if (structuredExecs.length > 0) {
            execEl.textContent = `${structuredExecs.length} Orang`;
          } else {
            const rawExecutors = (AppState.reportData.pelaksanaText || '').trim();
            const lines = rawExecutors ? rawExecutors.split('\n').map(l => l.trim()).filter(Boolean) : [];
            execEl.textContent = `${lines.length} Orang`;
          }
        }

        if (photoEl) {
          photoEl.textContent = `${AppState.documentationPhotos.items.length} Foto`;
        }
      },

      refreshPreview() {
        PreviewController.render();
        Utils.showToast('Pratinjau dokumen diperbarui.', 'info');
      },

      confirmResetSession() {
        Utils.showConfirmDialog({
          title: 'Reset Sesi Laporan Aktif?',
          message: 'File SPT yang diunggah dan draf isian laporan saat ini akan dibersihkan. Master Template DOCX, Database Pegawai, dan Settings permanen TIDAK akan dihapus.',
          confirmText: 'Ya, Reset Sesi',
          onConfirm: () => {
            this.resetActiveSession();
          }
        });
      },

      resetActiveSession() {
        // Clear SPT & active form inputs ONLY; preserve savedSettings, masterTemplates & employeeDatabase
        AppState.sptDocument = {
          fileName: '',
          fileSize: 0,
          arrayBuffer: null,
          pdfDoc: null,
          numPages: 0
        };
        AppState.extractedSptData = DefaultConfigFactory.createEmptyExtractedSpt();
        AppState.reportData = DefaultConfigFactory.createEmptyReportData();
        AppState.rawActivityNotes = '';newsDesk.reset();
        AppState.generatedNarrative = '';
        AIService.activityConfirmed = false;
        AppState.aiGenerationState.status = 'IDLE';
        AppState.aiGenerationState.hasUnreviewedAiDraft = false;
        AppState.aiGenerationState.hasEditedNarrative = false;
        AppState.aiGenerationState.references = [];
        AppState.aiGenerationState.verificationWarning = '';
        AppState.aiGenerationState.lastError = '';
        AppState.documentationPhotos = {
          items: [],
          layoutPerPage: '1',
          generalNotes: ''
        };

        // Reset DOM inputs
        document.getElementById('sptFileInfoCard').classList.add('hidden');
        document.getElementById('sptExtractionResultCard').classList.add('hidden');
        const aiStatusBox = document.getElementById('aiGenerationStatusBox');
        if (aiStatusBox) aiStatusBox.classList.add('hidden');
        document.querySelectorAll('#panelStep2 [data-field]').forEach(el => {
          el.value = el.getAttribute('data-field') === 'judulLaporan' ? 'LAPORAN PERJALANAN DINAS' : '';
        });
        document.getElementById('rawActivityNotesInput').value = '';
        document.getElementById('generatedNarrativeInput').value = '';
        const docNotesEl = document.getElementById('docGeneralNotesInput');
        if (docNotesEl) docNotesEl.value = '';
        PhotoManager.reset();
        WordExporter.last=null; WordExporter.error=''; PdfExporter.reset();
        AppState.selectedPaperFormat = AppState.savedSettings.format?.paperSize === 'F4' ? 'F4' : 'A4';

        AIService.applySavedAiDefaults();
        this.syncReportDataToStep2Dom();
        this.setStep(1);
        this.syncGlobalStatusUI();
        this.recalculateProgress();
        PreviewController.setSource('live');
        Utils.showToast('Sesi laporan aktif berhasil direset. Pengaturan permanen tetap aman.', 'success');
      }
    };

    // Phase 06A: local, editable OOXML report; no Drive or AI request.
    const WordExporter = {
      busy: false,
      last: null,
      error: '',
      snapshot() {
        const rd = AppState.reportData;
        const d = AppState.documentationPhotos;
        const clean = v => String(v ?? '').trim();
        const name = p => clean(p.nama).replace(/^\d+\.\s*/, '');
        return { format: AppState.selectedPaperFormat === 'A4' ? 'A4' : 'F4',
          title: clean(rd.judulLaporan), dasar: clean(rd.dasar), tujuan: clean(rd.tujuan), waktu: clean(rd.waktu), maksud: clean(rd.maksudPerjalanan),
          date: rd.includeTanggalLaporan ? LiveReportRenderer.formatOptionalReportDate(rd.tanggalLaporan) : '',
          names: (rd.pelaksana || []).filter(p => p && clean(p.nama)).map(name),
          signers: LiveReportRenderer.getEffectiveSigners().map(name), numbered: rd.signerConfig?.showNumbering !== false,
          paragraphs: clean(AppState.generatedNarrative).split(/\r?\n+/).map(clean).filter(Boolean),
          notes: clean(d.generalNotes), layout: [1,2,4].includes(Number(d.layoutPerPage)) ? Number(d.layoutPerPage) : 1,
          photos: d.items.map(p => ({id:p.id, width:Number(p.width), height:Number(p.height), caption:clean(p.caption), src:p.dataUrl})),
          filename: clean(AppState.outputSettings.filename).replace(/\.(docx|pdf)$/i,'').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/,'').slice(0,160) };
      },
      missing() {
        const rd = AppState.reportData, issues = AppController.getStep2MissingSections().slice();
        if (!AppState.extractedSptData.isConfirmed) issues.unshift('Konfirmasi data SPT pada Step 01');
        if (!String(rd.judulLaporan||'').trim()) issues.push('Judul laporan');
        if (!LiveReportRenderer.getEffectiveSigners().length) issues.push('Minimal satu penandatangan');
        if (!(AppState.documentationPhotos.items || []).length) issues.push('Foto dokumentasi (Step 03)');
        if (PhotoManager.busy) issues.push('Pemrosesan foto belum selesai');
        if (AppState.aiGenerationState.isGenerating) issues.push('Proses AI belum selesai');
        if (!String(AppState.outputSettings.filename||'').replace(/\.(docx|pdf)$/i,'').trim()) issues.push('Nama file output');
        if (rd.includeTanggalLaporan && !rd.tanggalLaporan) issues.push('Tanggal laporan');
        if (!window.JSZip) issues.push('Library JSZip belum tersedia. Refresh aplikasi.');
        return issues;
      },
      isCurrent() {
        if (!this.last) return false;
        const a=this.snapshot(), b=this.last;
        const strip = o => ({...o, photos:o.photos.map(({src,...p})=>p)});
        return JSON.stringify(strip(a))===JSON.stringify(strip(b)) && a.photos.every((p,i)=>p.src===b.photos[i].src);
      },
      sync() {
        const issues=this.missing(), current=this.isCurrent() && !issues.length;
        for(const id of ['btnWordFinish']) {const el=document.getElementById(id);if(el)el.disabled=this.busy||PdfExporter.busy||!!issues.length;}
        const msg=this.busy?'Menyusun dokumen Word...':this.error?this.error:issues.length?'Lengkapi: '+issues.join('; '):current?'DOCX berhasil dibuat dan unduhan diminta.':'Siap menghasilkan Word (.docx).';
        for(const id of ['wordStatus5']) {const el=document.getElementById(id);if(el)el.textContent=msg;}
        const title=document.getElementById('wordFinishTitle');if(title) title.textContent=current?'Dokumen Word Berhasil Dibuat':'Keluaran Dokumen Laporan';
      },
      xml(v) {return String(v??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');},
      async build(s) {
        const zip=new JSZip(), esc=v=>this.xml(v), tw=mm=>Math.round(mm*1440/25.4), emu=mm=>Math.round(mm*36000);
        const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main', R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
        const P='http://schemas.openxmlformats.org/package/2006/relationships';
        const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
        const pageW=s.format==='A4'?210:215.9,pageH=s.format==='A4'?297:330.2;
        const contentW=tw(pageW)-tw(20)-tw(12.5);
        const run=(text,o={})=>`<w:r><w:rPr>${o.bold?'<w:b/>':''}${o.underline?'<w:u w:val="single"/>':''}<w:sz w:val="${o.sz||22}"/><w:szCs w:val="${o.sz||22}"/></w:rPr>${String(text??'').split(/\r?\n/).map((v,i)=>(i?'<w:br/>':'')+`<w:t xml:space="preserve">${esc(v)}</w:t>`).join('')}</w:r>`;
        const para=(text,o={})=>`<w:p><w:pPr>${o.keep?'<w:keepNext/>':''}${o.page?'<w:pageBreakBefore/>':''}<w:spacing w:before="${o.before||0}" w:after="${o.after??0}" w:line="${o.line||240}" w:lineRule="auto"/>${o.indent?`<w:ind w:firstLine="${tw(12.5)}"/>`:''}<w:jc w:val="${o.align||'left'}"/></w:pPr>${o.raw??run(text,o)}</w:p>`;
        const cell=(width,body)=>`<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>${body||para('')}</w:tc>`;
        const row=(cells)=>`<w:tr><w:trPr><w:cantSplit/></w:trPr>${cells.join('')}</w:tr>`;
        const table=(widths,rows,pad=0)=>`<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a,b)=>a+b,0)}" w:type="dxa"/><w:tblBorders>${['top','left','bottom','right','insideH','insideV'].map(k=>`<w:${k} w:val="nil"/>`).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar>${['top','left','bottom','right'].map(k=>`<w:${k} w:w="${pad}" w:type="dxa"/>`).join('')}</w:tblCellMar></w:tblPr><w:tblGrid>${widths.map(w=>`<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows.join('')}</w:tbl>`;
        const heading=(n,label,o={})=>para(n+'.  '+label+' :',{bold:true,before:140,after:80,keep:true,...o});
        const cols=[tw(7),tw(48),tw(4),contentW-tw(7)-tw(48)-tw(4)];
        const field=(n,label,value)=>row([cell(cols[0],para(n+'.',{bold:true,after:60})),cell(cols[1],para(label,{bold:true,after:60})),cell(cols[2],para(':',{after:60})),cell(cols[3],para(value,{after:60,align:'both'}))]);
        const names=s.names.map((n,i)=>row([cell(cols[0],para(i?'':'V.',{bold:true,after:60})),cell(cols[1],para(i?'':'PELAKSANA',{bold:true,after:60})),cell(cols[2],para(i?'':':',{after:60})),cell(cols[3],para((i+1)+'.  '+n,{after:60}))]));
        let body=para(s.title.toUpperCase(),{bold:true,underline:true,sz:28,align:'center',after:s.date?80:240,keep:true});
        if(s.date)body+=para('Tanggal: '+s.date,{align:'center',sz:21,after:220,keep:true});
        body+=table(cols,[field('I','DASAR',s.dasar),field('II','TUJUAN',s.tujuan),field('III','WAKTU',s.waktu),field('IV','MAKSUD PERJALANAN',s.maksud),...names]);
        body+=heading('VI','HASIL');
        body+=s.paragraphs.map(t=>para(t,{indent:true,align:'both',line:480})).join('');
        const imageRels=[];
        const pic=(p,i,maxW,maxH)=>{
          if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.src||'')||!Number.isFinite(p.width)||!Number.isFinite(p.height)||p.width<=0||p.height<=0) throw new Error('Foto '+(i+1)+' tidak valid.');
          const ratio=Math.min(maxW/p.width,maxH/p.height),cx=emu(p.width*ratio),cy=emu(p.height*ratio),id=i+1,rid='rIdPhoto'+id;
          zip.file('word/media/photo'+id+'.jpg',p.src.split(',')[1],{base64:true});imageRels.push(`<Relationship Id="${rid}" Type="${R}/image" Target="media/photo${id}.jpg"/>`);
          const drawing=`<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Foto ${id}" descr="Foto dokumentasi ${id}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="Foto ${id}.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
          return para('',{raw:drawing,align:'center',after:80,keep:!!p.caption})+(p.caption?para(p.caption,{align:'center',sz:20,line:240,after:100}):'');
        };
        // Begin documentation on its own page, keep each group on a new page.
        // General notes stay with the narrative if too long to fit a photo group.
        body+=heading('VII','Dokumentasi',{page:!s.notes});
        if(s.notes)body+=para(s.notes,{align:'both',after:120});
        const per=s.layout, ncols=per===4?2:1, nrows=per===1?1:2;
        for(let k=0;k<s.photos.length;k+=per){
          if(k||s.notes) body+=para('',{page:true,sz:2,line:240,after:0,keep:true});
          const group=s.photos.slice(k,k+per), maxW=(pageW-32.5)/ncols-5;
          const maxH=Math.min(per===1?205:per===2?105:96, (pageH-20-26)/nrows-12);
          const rows=[];
          for(let j=0;j<group.length;j+=ncols){
            const cc=[];
            for(let c=0;c<ncols;c++){
              const p=group[j+c],cw=c===ncols-1?contentW-Math.floor(contentW/ncols)*(ncols-1):Math.floor(contentW/ncols);
              const approxCaptionLines=p&&p.caption?Math.max(1,p.caption.split('\n').reduce((a,l)=>a+Math.max(1,Math.ceil(l.length/(ncols===2?36:76))),0)):0;
              const h=Math.max(35,Math.min(maxH,(pageH-20-30)/nrows-8-approxCaptionLines*4.5));
              cc.push(cell(cw,p?pic(p,k+j+c,maxW,h):para('')));
            }
            rows.push(row(cc));
          }
          const widths=ncols===1?[contentW]:[Math.floor(contentW/2),contentW-Math.floor(contentW/2)];
          body+=table(widths,rows,60);
        }
        body+=para('Yang Melaksanakan Tugas',{bold:true,before:240,after:120,keep:true});
        const sw=[Math.round(contentW*.62),contentW-Math.round(contentW*.62)];
        body+=table(sw,s.signers.map((n,i)=>row([cell(sw[0],para((s.numbered?(i+1)+'.  ':'')+n,{before:180,after:120})),cell(sw[1],para('........................................',{before:180,after:120}))])));
        body+=para('',{sz:2});
        body+=`<w:sectPr><w:pgSz w:w="${tw(pageW)}" w:h="${tw(pageH)}"/><w:pgMar w:top="${tw(10)}" w:right="${tw(12.5)}" w:bottom="${tw(10)}" w:left="${tw(20)}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`;
        zip.file('word/document.xml',decl+`<w:document xmlns:w="${W}" xmlns:r="${R}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${body}</w:body></w:document>`);
        zip.file('word/styles.xml',decl+`<w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`);
        zip.file('word/_rels/document.xml.rels',decl+`<Relationships xmlns="${P}"><Relationship Id="rIdStyles" Type="${R}/styles" Target="styles.xml"/>${imageRels.join('')}</Relationships>`);
        zip.file('_rels/.rels',decl+`<Relationships xmlns="${P}"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`);
        zip.file('[Content_Types].xml',decl+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
        return zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',compression:'DEFLATE',compressionOptions:{level:3}});
      },
      async download(){
        
        if(this.busy||PdfExporter.busy)return;
        this.error=''; const issues=this.missing();if(issues.length){this.sync();Utils.showToast('Lengkapi: '+issues.join('; '),'warning');return;}
        const s=this.snapshot();this.busy=true;this.sync();PdfExporter.sync();
        try{
          const blob=await this.build(s);
          const now=this.snapshot(), strip=o=>({...o,photos:o.photos.map(({src,...p})=>p)});
          if(JSON.stringify(strip(now))!==JSON.stringify(strip(s))||!now.photos.every((p,i)=>p.src===s.photos[i].src)||this.missing().length)throw new Error('Data berubah selama pembuatan. Silakan unduh ulang.');
          if(!blob||!blob.size)throw new Error('Dokumen Word kosong.');
          const url=URL.createObjectURL(blob), a=document.createElement('a');a.href=url;a.download=(s.filename||'Laporan_Perjalanan_Dinas')+'.docx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
          this.last=s;window.tripOutput?.();Utils.showToast('DOCX berhasil dibuat. Periksa unduhan browser.','success');
        }catch(e){this.error='Gagal membuat DOCX: '+e.message;Utils.showToast(this.error,'error');}
        finally{this.busy=false;AppController.recalculateProgress();}
      }
    };

    const PDF_FONT_WIDTHS = [[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,556,0,222,556,333,1000,556,556,333,1000,667,333,1000,0,611,0,0,222,222,333,333,350,556,1000,333,1000,500,333,944,0,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,556,0,278,556,500,1000,556,556,333,1000,667,333,1000,0,611,0,0,278,278,500,500,350,556,1000,333,1000,556,333,944,0,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]];
    // Phase 06B: local vector PDF, based on the same report snapshot as Word.
    const PdfExporter = {
      busy:false,last:null,error:'',pdfDoc:null,previewSnapshot:null,
      same(a,b){if(!a||!b)return false;const strip=o=>({...o,photos:o.photos.map(({src,...p})=>p)});return JSON.stringify(strip(a))===JSON.stringify(strip(b))&&a.photos.every((p,i)=>p.src===b.photos[i].src);},
      missing(){return WordExporter.missing().filter(x=>!x.includes('Library JSZip'));},
      isCurrent(){return this.same(WordExporter.snapshot(),this.last);},
      sync(){const issues=this.missing();for(const id of ['btnPdfFinish','btnPreviewSourceFinal']){const el=document.getElementById(id);if(el)el.disabled=this.busy||WordExporter.busy||!!issues.length;}
        const el=document.getElementById('pdfStatus');if(el)el.textContent=this.busy?'Menyusun PDF...':this.error|| (issues.length?'Lengkapi: '+issues.join('; '):this.isCurrent()?'PDF berhasil dibuat dan unduhan diminta.':'PDF siap dibuat.');
        if(!this.busy&&this.isCurrent()&&!issues.length&&!WordExporter.busy){const t=document.getElementById('wordFinishTitle'),st=document.getElementById('wordStatus5');if(t)t.textContent=WordExporter.isCurrent()?'PDF dan Word Berhasil Dibuat':'Dokumen PDF Berhasil Dibuat';if(st)st.textContent=WordExporter.isCurrent()?'Kedua format berhasil dibuat dan unduhan diminta.':'PDF berhasil dibuat dan unduhan diminta.';}
        if(AppState.previewState.source==='final'&&(!this.same(WordExporter.snapshot(),this.previewSnapshot)||issues.length)){PreviewController.setSource('live');}
      },
      // PDF standard Type1 Helvetica uses WinAnsi encoding. Reject unsupported glyphs rather than silently corrupt text.
      encode(t){const map='€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';return Array.from(String(t).normalize('NFC'),c=>{let n=c.codePointAt(0);if(n>=32&&n<=126||n>=160&&n<=255)return n;const i=map.indexOf(c);if(i>=0&&n>=160)return i+128;throw new Error('Karakter tidak didukung PDF: '+c+' (U+'+n.toString(16).toUpperCase()+'). Gunakan Word atau ubah karakter tersebut.');});},
      build(s){
        const enc=new TextEncoder(), mm=v=>v*72/25.4, W=mm(s.format==='A4'?210:215.9), H=mm(s.format==='A4'?297:330.2), L=mm(20), R=W-mm(12.5), T=mm(10), B=H-mm(10), CW=R-L;
        const widths=PDF_FONT_WIDTHS, f=(n)=>Number(n.toFixed(3)).toString();
        const bytes=t=>this.encode(t), hex=t=>bytes(t).map(n=>n.toString(16).padStart(2,'0')).join(''), width=(t,z=11,b=false)=>bytes(t).reduce((sum,n)=>sum+(widths[b?1:0][n]||0),0)*z/1000;
        const clean=t=>String(t??'').normalize('NFC').replace(/[\t\u00a0]/g,' ').replace(/\u200b/g,'');
        function wrap(t,w,z=11,b=false,indent=0){let lines=[];for(const raw of clean(t).split(/\r?\n/)){let line='';const limit=()=>w-(lines.length===0?indent:0);for(let word of raw.trim().split(/\s+/).filter(Boolean)){if(line&&width(line+' '+word,z,b)>limit()){lines.push(line);line='';}while(width(word,z,b)>limit()){let part='';for(const c of word){if(part&&width(part+c,z,b)>limit())break;part+=c;}if(!part)throw Error('Kolom PDF terlalu sempit.');lines.push(part);word=word.slice(part.length);}if(word)line+=(line?' ':'')+word;}lines.push(line);}return lines;}
        const pages=[],images=[];let page,y;
        function newPage(){page={ops:[],imgs:new Set()};pages.push(page);y=T;}
        function ensure(h){if(h>B-T)throw Error('Elemen terlalu besar untuk satu halaman PDF.');if(y+h>B+0.001)newPage();}
        function txt(t,x,top,z=11,b=false){if(!t)return;page.ops.push(`BT /${b?'F2':'F1'} ${f(z)} Tf 1 0 0 1 ${f(x)} ${f(H-top-z)} Tm <${hex(t)}> Tj ET`);}
        function line(t,x,top,w,z=11,b=false,align='left'){const measured=width(t,z,b);if(align==='center')x+=(w-measured)/2;if(align==='both'){const words=t.split(' '),gap=(w-measured)/(words.length-1);if(words.length>1&&gap>=0&&gap<z*2){let pos=x;words.forEach(word=>{txt(word,pos,top,z,b);pos+=width(word+' ',z,b)+gap;});return;}}txt(t,x,top,z,b);}
        function para(t,o={}){const z=o.z||11,leading=o.leading||14,indent=o.indent||0,w=o.w||CW,x=o.x??L,ls=wrap(t,w,z,!!o.bold,indent);let i=0;while(i<ls.length){const free=Math.floor((B-y+.001)/leading);if(free<Math.min(2,ls.length-i)){newPage();continue;}let count=Math.min(free,ls.length-i);if(ls.length-i-count===1&&count>2)count--;for(let j=0;j<count;j++,i++){const first=i===0?indent:0;line(ls[i],x+first,y,w-first,z,!!o.bold,o.align==='both'&&i===ls.length-1?'left':o.align);y+=leading;}}y+=o.after||0;}
        newPage();
        const title=clean(s.title).toUpperCase();for(const t of wrap(title,CW,14,true)){ensure(19);line(t,L,y,CW,14,true,'center');const tw=width(t,14,true),x=L+(CW-tw)/2;page.ops.push(`0.6 w ${f(x)} ${f(H-y-15.8)} m ${f(x+tw)} ${f(H-y-15.8)} l S`);y+=19;}y+=s.date?4:9;if(s.date)para('Tanggal: '+s.date,{align:'center',z:10.5,after:9});
        const nx=L+mm(7),colon=nx+mm(48),vx=colon+mm(4),vw=R-vx;
        function field(n,label,t){const ls=wrap(t,vw);ensure(14);txt(n,L,y,11,true);txt(label,nx,y,11,true);if(n)txt(':',colon,y);for(let i=0;i<ls.length;i++){ensure(14);line(ls[i],vx,y,vw,11,false,i===ls.length-1?'left':'both');y+=14;}y+=3;}
        field('I.','DASAR',s.dasar);field('II.','TUJUAN',s.tujuan);field('III.','WAKTU',s.waktu);field('IV.','MAKSUD PERJALANAN',s.maksud);s.names.forEach((n,i)=>field(i?'':'V.',i?'':'PELAKSANA',(i+1)+'.  '+n));
        y+=7;ensure(40);para('VI.  HASIL :',{bold:true,after:4});s.paragraphs.forEach(t=>para(t,{leading:22,indent:mm(12.5),align:'both'}));
        // Documentation groups always start on their own page, as in the Word generator.
        if(s.notes){y+=7;ensure(32);para('VII.  Dokumentasi :',{bold:true,after:4});para(s.notes,{align:'both',after:6});}
        const per=s.layout,cols=per===4?2:1,rows=per===1?1:2, gap=mm(5),cellW=(CW-(cols-1)*gap)/cols;
        for(let k=0;k<s.photos.length;k+=per){newPage();if(k===0&&!s.notes)para('VII.  Dokumentasi :',{bold:true,after:8});const group=s.photos.slice(k,k+per);
          const maxH=Math.min(mm(per===1?205:per===2?105:96),(B-y-(rows-1)*gap)/rows-8);
          for(let j=0;j<group.length;j+=cols){const ps=group.slice(j,j+cols), caps=ps.map(p=>p.caption?wrap(p.caption,cellW,10):[]),ch=Math.max(0,...caps.map(c=>c.length*12+(c.length?5:0)));let ih=Math.min(maxH,(B-y-(rows-1-Math.floor(j/cols))*gap)/(rows-Math.floor(j/cols))-ch-5);if(ih<mm(15))throw Error('Keterangan foto terlalu panjang untuk layout yang dipilih.');let rowHeight=0;
            ps.forEach((p,c)=>{if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.src||'')||!Number.isFinite(p.width)||!Number.isFinite(p.height)||p.width<=0||p.height<=0)throw Error('Foto '+(k+j+c+1)+' tidak valid.');const ratio=Math.min((cellW-mm(2))/p.width,ih/p.height),w=p.width*ratio,h=p.height*ratio,x=L+c*(cellW+gap)+(cellW-w)/2;const id=images.length;images.push(p);page.imgs.add(id);page.ops.push(`q ${f(w)} 0 0 ${f(h)} ${f(x)} ${f(H-y-h)} cm /Im${id} Do Q`);caps[c].forEach((t,i)=>line(t,L+c*(cellW+gap),y+h+5+i*12,cellW,10,false,'center'));rowHeight=Math.max(rowHeight,h+(caps[c].length?5+caps[c].length*12:0));});y+=rowHeight+gap;}
        }
        // Keep signature heading with first row; keep all signatures together if they fit one page.
        const sw=CW*.62, signRows=s.signers.map((n,i)=>wrap((s.numbered?(i+1)+'.  ':'')+n,sw-6));const sh=25+signRows.reduce((a,r)=>a+Math.max(24,r.length*14+9),0);y+=8;ensure(sh<=B-T?sh:49);para('Yang Melaksanakan Tugas',{bold:true,after:10});signRows.forEach(ls=>{const rh=Math.max(24,ls.length*14+9);ensure(rh);ls.forEach((t,i)=>txt(t,L,y+i*14));txt('........................................',L+sw,y);y+=rh;});
        // Build a real PDF with text operators, JPEG XObjects, page tree and byte-accurate xref.
        const objects=[null];const add=(body)=>{objects.push(body);return objects.length-1;};const stream=(dict,data)=>[enc.encode(`<< ${dict} /Length ${data.length} >>\nstream\n`),data,enc.encode('\nendstream')];
        const cat=add(''),tree=add(''),regular=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'),bold=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
        const imIds=images.map(p=>{const bin=atob(p.src.split(',')[1]),data=Uint8Array.from(bin,c=>c.charCodeAt(0));return add(stream(`/Type /XObject /Subtype /Image /Width ${Math.round(p.width)} /Height ${Math.round(p.height)} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,data));});
        const pids=pages.map(p=>{const content=add(stream('',enc.encode(p.ops.join('\n'))));return add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${f(W)} ${f(H)}] /Resources << /Font << /F1 ${regular} 0 R /F2 ${bold} 0 R >> /XObject << ${Array.from(p.imgs,id=>`/Im${id} ${imIds[id]} 0 R`).join(' ')} >> >> /Contents ${content} 0 R >>`);});
        objects[cat]=`<< /Type /Catalog /Pages ${tree} 0 R >>`;objects[tree]=`<< /Type /Pages /Count ${pids.length} /Kids [${pids.map(id=>id+' 0 R').join(' ')}] >>`;
        const chunks=[],offsets=[0];let len=0;function push(v){const d=typeof v==='string'?enc.encode(v):v;chunks.push(d);len+=d.length;}push('%PDF-1.4\n');push(new Uint8Array([37,226,227,207,211,10]));for(let i=1;i<objects.length;i++){offsets[i]=len;push(i+' 0 obj\n');const ob=objects[i];if(Array.isArray(ob))ob.forEach(push);else push(ob);push('\nendobj\n');}const start=len;push(`xref\n0 ${objects.length}\n0000000000 65535 f \n`);for(let i=1;i<offsets.length;i++)push(String(offsets[i]).padStart(10,'0')+' 00000 n \n');push(`trailer\n<< /Size ${objects.length} /Root ${cat} 0 R >>\nstartxref\n${start}\n%%EOF\n`);return new Blob(chunks,{type:'application/pdf'});
      },
      async action(preview=false){if(this.busy||WordExporter.busy)return;this.error='';const issues=this.missing();if(issues.length){Utils.showToast('Lengkapi: '+issues.join('; '),'warning');return;}const s=WordExporter.snapshot();this.busy=true;WordExporter.sync();this.sync();try{await new Promise(r=>setTimeout(r,0));const blob=this.build(s);if(!this.same(WordExporter.snapshot(),s)||this.missing().length)throw Error('Data berubah. Silakan coba kembali.');if(preview){if(!window.pdfjsLib)throw Error('PDF.js belum tersedia. Unduh PDF untuk memeriksa hasil.');const doc=await pdfjsLib.getDocument({data:new Uint8Array(await blob.arrayBuffer())}).promise;if(!this.same(WordExporter.snapshot(),s)||this.missing().length){doc.destroy();throw Error('Data berubah. Silakan coba kembali.');}if(this.pdfDoc)this.pdfDoc.destroy();this.pdfDoc=doc;this.previewSnapshot=s;PreviewController.setSource('final');PreviewController.fitToWidth();}else{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(s.filename||'Laporan_Perjalanan_Dinas')+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);this.last=s;window.tripOutput?.();Utils.showToast('PDF berhasil dibuat. Periksa unduhan browser.','success');}}catch(e){this.error='Gagal membuat PDF: '+e.message;Utils.showToast(this.error,'error');}finally{this.busy=false;AppController.recalculateProgress();}},
      reset(){this.last=null;this.error='';this.previewSnapshot=null;if(this.pdfDoc){this.pdfDoc.destroy();this.pdfDoc=null;}}
    };

    // Apps Script may inject scripts after DOMContentLoaded.
    Object.assign(window, {AppController, SettingsController, PreviewController, AIService, PhotoManager, WordExporter, PdfExporter});
    let officeToolkitStarted = false;
    function bootstrapOfficeToolkit() {
      if (officeToolkitStarted) return;
      officeToolkitStarted = true;
      Promise.resolve().then(() => AppController.init()).catch(err => {
        console.error('Office Toolkit startup:', err);
        const banner = document.getElementById('libWarningBanner');
        const label = document.getElementById('libWarningText');
        if (label) label.textContent = 'Inisialisasi gagal: ' + (err && err.message ? err.message : String(err));
        if (banner) banner.classList.remove('hidden');
        const readiness = document.getElementById('readinessStorageStatus');
        if (readiness && readiness.textContent.includes('MEMERIKSA')) readiness.textContent = 'STARTUP ERROR';
      });
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bootstrapOfficeToolkit, {once:true});
    } else {
      bootstrapOfficeToolkit();
    }
    window.addEventListener('load', bootstrapOfficeToolkit, {once:true});
  
function connectTrip(me,read,load){
 const other=me==='NARA'?'VAYO':'NARA',key='arc.perdin.v1',btn=document.getElementById('goTrip'),pull=document.getElementById('pullTrip');
 const equivalent=(a,b)=>JSON.stringify({...a,people:a.people.map(p=>[p.nama,p.nip])})===JSON.stringify({...b,people:b.people.map(p=>[p.nama,p.nip])});
 const get=()=>{try{const s=JSON.parse(localStorage.getItem(key));return s?.v===1&&Array.isArray(s.data.people)?s:null}catch{return null}};
 let rev='',id='',base='';
 const identity=d=>d.no.trim().toUpperCase().replace(/\s/g,'');
 function display(){
  const s=get(),active=s&&(!rev||s.rev===rev)&&s.from===me&&s.done[me]&&!s.done[other]&&!s.seen;
  btn.classList.toggle('remind',!!active);
  btn.title=active?'Lanjutkan ke '+other:'Buka '+other+' dengan data saat ini';
  pull.hidden=!s;pull.textContent=s?(rev&&rev!==s.rev?'Periksa pembaruan':'SPT terakhir'):'';
  pull.title=s?'Dari '+s.from+' • '+new Date(s.time).toLocaleString('id-ID'):'';
 }
 function use(s){
  load(s.data);id=identity(s.data);rev=s.rev;base=JSON.stringify(read());display()
 }
 pull.onclick=()=>{
  const s=get();if(!s)return;
  if(confirm('Muat data terakhir dari '+s.from+'?\n'+s.data.no+' • '+s.data.to+'\n'+new Date(s.time).toLocaleString('id-ID')+'\nIsian SPT saat ini akan diganti.')){
   if(id&&id!==identity(s.data)||!id){location.hash='trip='+s.rev;location.reload()}else use(s)
  }
 };
 function save(output){
  const d=read();if(!d.no.trim()||!d.people.some(p=>p.nama.trim()))return null;
  const old=get(),kid=identity(d),same=old&&kid===identity(old.data);
  if(same&&old.rev!==rev&&!equivalent(d,old.data)){
   if(base===JSON.stringify(d)&&!output)return old;
   if(!confirm('Ada versi lain untuk SPT ini dari '+old.from+' ('+new Date(old.time).toLocaleString('id-ID')+'). Timpa dengan isian di layar ini? Pilih Batal untuk memeriksa SPT terakhir.'))return false;
  }
  const done=same&&equivalent(d,old.data)?{...old.done}:{};
  if(output)done[me]=true;
  const s={v:1,data:d,from:me,time:Date.now(),rev:Date.now().toString(36)+Math.random().toString(36).slice(2),done,seen:!output};
  localStorage.setItem(key,JSON.stringify(s));rev=s.rev;id=kid;base=JSON.stringify(d);display();return s
 }
 btn.onclick=()=>{
  try{
   const pending=get();
   if(!rev&&pending?.from===me&&!pending.seen&&!read().no){localStorage.setItem(key,JSON.stringify({...pending,seen:true}));display();window.open(new URL('../'+other.toLowerCase()+'/#trip='+pending.rev,location.href).href,'_blank','noopener');return}
   const s=save(false);if(s===false)return;
   if(!s&&!confirm('Nomor SPT atau nama belum terisi. Buka '+other+' tanpa data?'))return;
   const u=new URL('../'+other.toLowerCase()+'/',location.href);if(s)u.hash='trip='+s.rev;
   window.open(u.href,'_blank','noopener');
  }catch(e){alert('Gagal meneruskan data. '+e.message)}
 };
 window.tripOutput=()=>{try{if(!save(true))return;display()}catch(e){alert('Pengingat gagal disimpan. '+e.message)}};
 addEventListener('storage',e=>{if(e.key===key)display()});
 const s=get(),hash=location.hash.slice(1);
 if(hash.startsWith('trip=')){
  if(s&&hash==='trip='+s.rev)use(s);else alert('Data sudah berubah atau tidak tersedia. Cek SPT terakhir pada browser yang sama.');
  history.replaceState(null,'',location.pathname+location.search)
 }
 display()
 const clear=document.createElement('button');clear.id='forgetTrip';clear.title='Hapus SPT terakhir dari penyimpanan bersama';clear.textContent='×';clear.style.cssText='padding:4px 9px;font-size:16px';pull.after(clear);
 const sync=()=>{clear.style.display=pull.hidden?'none':''};
 new MutationObserver(sync).observe(pull,{attributes:true,attributeFilter:['hidden']});sync();
 clear.onclick=()=>{if(confirm('Hapus SPT terakhir dari penyimpanan bersama di browser ini? Form yang terbuka tidak berubah.')){localStorage.removeItem(key);display()}}
}
function connectN(){
 const $=s=>document.querySelector(s);
 const a=AppController,orig=a.setStep.bind(a);
 a.setStep=i=>{
   i=Math.min(i,3);orig(i);
   document.querySelectorAll('#sections button').forEach((b,j)=>b.classList.toggle('chosen',j===i-1));
   if(i===1&&AppState.extractedSptData.isExtracted)PreviewController.setSource('live');
   if(i===3)a.renderStep2SignerControls();
   $('main section').scrollTop=0;
   if(innerWidth<960)scrollTo(0,0);
 };
 const details=[...document.querySelectorAll('#panelStep2 details')].filter(x=>!x.parentElement.closest('details'));
 details.slice(1,6).forEach(x=>x.style.display='none');
 $('#panelStep3').append(details.at(-1),$('#outputFilenameInput').parentElement);
 $('#panelStep2 h2').textContent='Hasil perjalanan';
 $('#indBagian1').parentElement.style.display='none';
 $('#panelStep1').lastElementChild.style.display='none';
 $('#panelStep3 button[onclick*="goNextStep"]').parentElement.style.display='none';
 $('#panelStep2 button[onclick*="goPrevStep"]').onclick=()=>a.setStep(1);
 $('#panelStep1 .nb-card-ivory')?.style.setProperty('display','none');
 $('#extInputWaktuFormatted').readOnly=true;
 $('#extInputWaktuFormatted').title='Koreksi melalui tanggal mulai dan selesai';
 $('#extIssuedDateLabel').onclick=()=>{
 const e=AppState.extractedSptData,v=prompt('Tanggal terbit SPT',e.identitas.tanggalTerbit);
 if(v!==null){e.identitas.tanggalTerbit=v.trim();a.renderExtractionResultCard()}
 };
 $('#extIssuedDateLabel').style.cssText='cursor:pointer;text-decoration:underline';
 $('#extIssuedDateLabel').title='Ubah tanggal SPT';
 document.querySelector('#panelStep1').addEventListener('input',ev=>{if(ev.target.closest('#sptExtractionResultCard')&&AppState.previewState.source!=='live')PreviewController.setSource('live')});
 a.setStep(1);
 connectTrip('NARA',()=>{
 const e=AppState.extractedSptData,r=e.isConfirmed?AppState.reportData:e;
 return {no:r.dasar||'',issued:e.identitas.tanggalTerbit||'',start:r.tanggalMulai||'',end:r.tanggalSelesai||r.tanggalMulai||'',to:r.tujuan||'',purpose:r.maksudPerjalanan||'',people:r.pelaksana.filter(p=>p.nama?.trim()).map(p=>({nama:p.nama,nip:p.nip||'',pangkatGol:p.pangkatGol||'',jabatan:p.jabatan||'',keterangan:p.keterangan||''}))}
 },d=>{
 const e=DefaultConfigFactory.createEmptyExtractedSpt();
 Object.assign(e,{isExtracted:true,method:'SPT tersimpan',dasar:d.no,tujuan:d.to,tanggalMulai:d.start,tanggalSelesai:d.end,waktu:Utils.formatDateRangeID(d.start,d.end),maksudPerjalanan:d.purpose,pelaksana:d.people.map(p=>({...p,verificationStatus:'Diisi Manual',source:'Input Manual'}))});
 e.identitas.tanggalTerbit=d.issued;
 e.isConfirmed=!!(d.start&&d.end&&d.to&&d.purpose&&d.people.length);
 for(const k of ['dasar','tujuan','waktu','maksudPerjalanan','pelaksana'])e.fieldStatus[k]=e.isConfirmed?'Terkonfirmasi':'Diisi Manual';
 AppState.extractedSptData=e;a.applyExtractedDataToReport(e);a.renderExtractionResultCard();a.setStep(e.isConfirmed?2:1);
 });
 $('#nprint').onclick=async()=>{
 const missing=PdfExporter.missing();if(missing.length)return alert('Lengkapi '+missing.join(', '));
 try{
 const blob=PdfExporter.build(WordExporter.snapshot()),url=URL.createObjectURL(blob),f=document.createElement('iframe');
 f.style.cssText='position:fixed;width:1px;height:1px;bottom:0;right:0;opacity:0';
 f.onload=()=>{try{f.contentWindow.print();tripOutput()}catch{alert('Gunakan Unduh PDF untuk mencetak.')}};
 f.src=url;document.body.append(f);setTimeout(()=>{f.remove();URL.revokeObjectURL(url)},180000)
 }catch(err){alert(err.message)}
 };
}