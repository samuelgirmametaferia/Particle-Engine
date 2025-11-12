(function(){
  function collectDebugInfo(){
    try{
      const info = {
        time: new Date().toISOString(),
        userAgent: navigator.userAgent,
        particles: (window.particles||[]).length,
        gravity: typeof gravity!=='undefined'? gravity : null,
        timeScale: typeof timeScale!=='undefined'? timeScale : null,
        collisionsEnabled: typeof collisionsEnabled!=='undefined'? collisionsEnabled : null,
        blobsEnabled: typeof blobsEnabled!=='undefined'? blobsEnabled : null,
        collisionPasses: typeof collisionPasses!=='undefined'? collisionPasses : null,
        overlayEnabled: typeof overlayEnabled!=='undefined'? overlayEnabled : null,
        canvas: { width: window.innerWidth, height: window.innerHeight }
      };
      // include saved layouts
      try{ info.layouts = window.LayoutEditor ? window.LayoutEditor.listLayouts() : JSON.parse(localStorage.getItem('custom_layouts')||'{}'); }catch(_){ info.layouts = {}; }
      // include last few console logs if captured
      info.logs = (window.__support_logs__||[]).slice(-200);
      return info;
    }catch(e){ return { error: e.message }; }
  }

  function createModal(){
    const wrap = document.createElement('div');
    wrap.style.cssText='position:fixed;inset:0;z-index:3000;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;';
    const box = document.createElement('div');
    box.style.cssText='width:680px;max-width:96%;background:#0e0e0e;border:1px solid #222;border-radius:12px;color:#e6e6e6;padding:14px;font:13px/1.4 Inter,system-ui,sans-serif;max-height:80vh;overflow:auto;';
    box.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
        <div style="font-weight:600;flex:1;">Support & Diagnostics</div>
        <button id="supClose" style="background:#222;border:1px solid #333;color:#bbb;border-radius:8px;padding:4px 8px;cursor:pointer;">Close</button>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:8px;">
        <button id="supCopyInfo" style="background:#0b62d6;border:1px solid #155fbb;color:#fff;border-radius:8px;padding:6px 10px;">Copy Debug Info</button>
        <button id="supExportLayout" style="background:#222;border:1px solid #333;color:#6fa2ff;border-radius:8px;padding:6px 10px;">Copy Current Layout</button>
        <button id="supExportSnapshot" style="background:#222;border:1px solid #333;color:#ddd;border-radius:8px;padding:6px 10px;">Export Snapshot</button>
        <button id="supMail" style="background:#222;border:1px solid #333;color:#fff;border-radius:8px;padding:6px 10px;">Email Support</button>
      </div>
      <textarea id="supArea" spellcheck="false" style="width:100%;height:320px;background:#000;border:1px solid #222;border-radius:8px;color:#dfefff;padding:8px;font-family:Consolas,monospace;font-size:12px;white-space:pre;">""</textarea>
      <div style="display:flex;gap:8px;margin-top:8px;align-items:center;">
        <label style="flex:1;font-size:12px;color:#9aa;">You can copy the debug output above and paste into an issue or email. The "Email Support" button will open your mail client with pre-filled subject and body.</label>
      </div>
    `;
    wrap.appendChild(box); document.body.appendChild(wrap);
    const area = box.querySelector('#supArea');
    box.querySelector('#supClose').addEventListener('click', ()=> wrap.remove());
    box.querySelector('#supCopyInfo').addEventListener('click', ()=>{
      const info = collectDebugInfo();
      const txt = JSON.stringify(info, null, 2);
      area.value = txt;
      try{ navigator.clipboard.writeText(txt); alert('Copied debug info to clipboard'); }catch(_){ alert('Copied to textarea — please copy manually'); }
    });
    box.querySelector('#supExportLayout').addEventListener('click', ()=>{
      try{ const txt = JSON.stringify(window.LayoutEditor ? window.LayoutEditor.collectLayout?.() || window.LayoutEditor.getLayout?.() : (window.LayoutEditor? window.LayoutEditor.listLayouts() : {}), null, 2); area.value = txt; try{ navigator.clipboard.writeText(txt); alert('Layout JSON copied'); }catch(_){ /* ignore */ } }catch(e){ area.value = 'Error: '+e.message; }
    });
    box.querySelector('#supExportSnapshot').addEventListener('click', ()=>{
      try{
        const snap = collectDebugInfo();
        // include a lightweight particles snapshot (positions of first 200)
        snap.particles_snapshot = (window.particles||[]).slice(0,200).map(p=>({x:p.x,y:p.y,vx:p.vx,vy:p.vy,size:p.size,color:p.color}));
        const txt = JSON.stringify(snap, null, 2);
        area.value = txt; try{ navigator.clipboard.writeText(txt); alert('Snapshot copied to clipboard'); }catch(_){ /* ignore */ }
      }catch(e){ area.value = 'Error: '+e.message; }
    });
    box.querySelector('#supMail').addEventListener('click', ()=>{
      const info = collectDebugInfo();
      const body = encodeURIComponent(JSON.stringify(info, null, 2));
      const subject = encodeURIComponent('Particle Engine Support Request');
      // mailto with body (may be truncated by client). Offer fallback by copying body.
      const mailto = `mailto:?subject=${subject}&body=${body}`;
      try{ window.location.href = mailto; }catch(_){ alert('Could not open mail client — debug info copied to clipboard'); try{ navigator.clipboard.writeText(JSON.stringify(info,null,2)); }catch(_){} }
    });
    // Populate initial
    box.querySelector('#supCopyInfo').click();
  }

  window.addEventListener('load', ()=>{
    const btn = document.getElementById('supportBtn');
    if(btn){ btn.addEventListener('click', ()=> createModal()); }
    // capture console logs for support (lightweight)
    if(!window.__support_logs__){ window.__support_logs__ = []; const origLog = console.log; console.log = function(...args){ try{ window.__support_logs__.push({ level:'log', time:Date.now(), msg: args.map(a=>{ try{ return typeof a==='string'? a : JSON.stringify(a); }catch(_){ return String(a); } }).join(' ') }); if(window.__support_logs__.length>500) window.__support_logs__.shift(); }catch(_){ } origLog.apply(console, args); } }
  });
})();
