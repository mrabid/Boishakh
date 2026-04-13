(function () {
  'use strict';

  /* ── DOM ── */
  const photoInput = document.getElementById('photoInput');
  const uploadZone = document.getElementById('uploadZone');
  const uploadSub = document.getElementById('uploadSub');
  const canvas = document.getElementById('previewCanvas');
  const placeholder = document.getElementById('previewPlaceholder');
  const downloadBtn = document.getElementById('downloadBtn');
  const templateAsset = document.getElementById('templateAsset');


  /* ── Canvas size ── */
  const CW = 1080, CH = 1080;

  /* Aligned to assets/tem.png (বাংলা নববর্ষ ১৪৩৩) — central photo ring */
  const CIRCLE_CX = 540;
  const CIRCLE_CY = 430;
  const CIRCLE_R = 225;

  let tplCanvas = null;
  let photoBitmap = null;
  let photoOriginal = null;

  /* ── TEMPLATE ── */
  function tryLoadTemplate() {
    // If there is no external template image element, always fall back.
    if (!templateAsset) {
      tplCanvas = createFallbackTemplate();
      renderCanvas();
      return;
    }

    // If the image is already loaded and valid, build from it.
    if (templateAsset.complete && templateAsset.naturalWidth > 0) {
      buildTplCanvas(templateAsset);
      return;
    }

    // Otherwise, wait for load / error.
    templateAsset.onload = function () { buildTplCanvas(templateAsset); };
    templateAsset.onerror = function () {
      tplCanvas = createFallbackTemplate();
      renderCanvas();
    };
  }

  function createFallbackTemplate() {
    const off = document.createElement('canvas');
    off.width = CW; off.height = CH;
    const ctx = off.getContext('2d');

    ctx.fillStyle = '#fdf8f4';
    ctx.fillRect(0, 0, CW, CH);

    ctx.strokeStyle = 'rgba(201, 168, 76, 0.85)';
    ctx.lineWidth = 24;
    ctx.strokeRect(12, 12, CW - 24, CH - 24);

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(CIRCLE_CX, CIRCLE_CY, CIRCLE_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    return off;
  }

  function buildTplCanvas(img) {
    const off = document.createElement('canvas');
    off.width = CW; off.height = CH;
    const ctx = off.getContext('2d');

    ctx.drawImage(img, 0, 0, CW, CH);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(CIRCLE_CX, CIRCLE_CY, CIRCLE_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    tplCanvas = off;
    renderCanvas();
  }

  /* ── PHOTO LOADING ── */
  function loadPhoto(file) {
    if (!file || !file.type.startsWith('image/')) return alert('Select JPG, PNG, WEBP');
    if (file.size > 10 * 1024 * 1024) return alert('Max 10 MB');

    markUploadReady(file.name);

    const reader = new FileReader();
    reader.onload = function (e) {
      const img = new Image();
      img.onload = function () {
        photoOriginal = img;
        try { photoBitmap = cropToBitmap(img); } catch { photoBitmap = null; }
        try {
          renderCanvas();
        } catch (e) {
          console.warn('renderCanvas error:', e);
        }
        downloadBtn.disabled = false;
      };
      img.onerror = function () { alert('Cannot read image'); };
      img.src = e.target.result;
    };
    reader.onerror = function () { alert('Cannot read file'); };
    reader.readAsDataURL(file);
  }

  function cropToBitmap(img) {
    const size = CIRCLE_R * 2;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const scale = Math.max(size / iw, size / ih);
    const sw = iw * scale;
    const sh = ih * scale;

    const off = document.createElement('canvas');
    off.width = size; off.height = size;
    off.getContext('2d').drawImage(img, -(sw - size) / 2, -(sh - size) / 2, sw, sh);
    return off;
  }

  /* ── RENDER ── */
  function renderCanvas() {
    const ctx = canvas.getContext('2d');
    canvas.width = CW; canvas.height = CH;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, CW, CH);

    // 1️⃣ Draw photo inside circle (background layer)
    if (photoBitmap || photoOriginal) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(CIRCLE_CX, CIRCLE_CY, CIRCLE_R, 0, Math.PI * 2);
      ctx.clip();

      const drawSource = photoBitmap || photoOriginal;
      const srcW = drawSource.naturalWidth || drawSource.width;
      const srcH = drawSource.naturalHeight || drawSource.height;
      const scale = Math.max((CIRCLE_R * 2) / srcW, (CIRCLE_R * 2) / srcH);
      const dw = srcW * scale;
      const dh = srcH * scale;

      ctx.drawImage(drawSource,
        (CIRCLE_R * 2 - dw) / 2 + CIRCLE_CX - CIRCLE_R,
        (CIRCLE_R * 2 - dh) / 2 + CIRCLE_CY - CIRCLE_R,
        dw, dh
      );
      ctx.restore();
    }
 
    // 2️⃣ Draw template on top (with circular window cut out)
    if (tplCanvas) ctx.drawImage(tplCanvas, 0, 0);

    // 3️⃣ Red circle border — drawn after template so it's always visible
    ctx.save();
    ctx.beginPath();
    ctx.arc(CIRCLE_CX, CIRCLE_CY, CIRCLE_R, 0, Math.PI * 2);
    ctx.strokeStyle = '#8B1422';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();

    canvas.hidden = false;
    placeholder.hidden = true;
    downloadBtn.disabled = !photoOriginal;
  }

  /* ── UI HELPERS ── */
  function markUploadReady(name) {
    uploadZone.classList.add('ready');
    const mainEl = uploadZone.querySelector('.upload-main');
    if (mainEl) mainEl.innerHTML = '<strong>' + esc(name) + '</strong>';
    if (uploadSub) uploadSub.textContent = 'Photo selected · click to change';
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }

  /* ── EVENTS ── */
  photoInput.addEventListener('change', () => loadPhoto(photoInput.files[0]));

  uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.classList.add('drag-over'); });
  uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('drag-over'));
  uploadZone.addEventListener('drop', e => { e.preventDefault(); uploadZone.classList.remove('drag-over'); loadPhoto(e.dataTransfer.files[0]); });
  uploadZone.addEventListener('keydown', e => { if(e.key==='Enter'||e.key===' ') { e.preventDefault(); photoInput.click(); } });

  downloadBtn.addEventListener('click', () => {
    if (!photoOriginal || downloadBtn.disabled) return;
    try {
      canvas.toBlob(function (blob) {
        if (!blob) {
          fallbackDownload();
          return;
        }
        const a = document.createElement('a');
        a.download = 'bangla-noboborsho-1433-chuti.png';
        a.href = URL.createObjectURL(blob);
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      }, 'image/png');
    } catch (e) {
      fallbackDownload();
    }

    function fallbackDownload() {
      try {
        const dataUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.download = 'bangla-noboborsho-1433-chuti.png';
        a.href = dataUrl;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } catch (e2) {
        alert('Download failed. Tip: Open the page via a local web server (e.g. Live Server) instead of file://');
      }
    }
  });

  tryLoadTemplate();
})();