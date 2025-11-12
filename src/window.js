// AppWindow: lightweight, draggable window class with color options
(function(){
    class AppWindow {
        constructor(opts = {}){
            this.id = 'appwin_' + Math.floor(Math.random()*900000+100000);
            this.title = opts.title || 'Window';
            this.width = opts.width || 420;
            this.height = opts.height || 300;
            this.left = (typeof opts.left === 'number')? opts.left : 40;
            this.top = (typeof opts.top === 'number')? opts.top : 40;
            this.collapsed = !!opts.collapsed;
            this.maximized = false;
            this.onClose = opts.onClose || null;
            this.colors = Object.assign({
                '--win-bg': '#111',
                '--win-header': '#151515',
                '--win-border': '#222',
                '--win-title': '#fff'
            }, opts.colors || {});
            this._justDragged = false;

            this._build(opts.content || '');
            if(opts.mount !== false) this.mount(opts.parent || document.body);
        }

        bringToFront(){
            // simple global z-index counter to ensure active window is on top
            if(typeof AppWindow._baseZ === 'undefined') AppWindow._baseZ = 3000;
            if(typeof AppWindow._nextZ === 'undefined') AppWindow._nextZ = 0;
            AppWindow._nextZ = AppWindow._nextZ + 1;
            const z = AppWindow._baseZ + AppWindow._nextZ;
            try{ this.el.style.zIndex = z; }catch(e){}
            return this;
        }

        _build(content){
            const div = document.createElement('div');
            div.className = 'app-window';
            div.id = this.id;
            div.style.position = 'fixed';
            div.style.left = this.left + 'px';
            div.style.top = this.top + 'px';
            div.style.width = this.width + 'px';
            div.style.height = this.height + 'px';
            // apply color variables
            Object.keys(this.colors).forEach(k=> div.style.setProperty(k, this.colors[k]));

            div.innerHTML = `
                <div class="window-topbar">
                    <div class="window-title">${this.title}</div>
                    <div class="window-controls">
                        <button class="window-btn window-btn-minimize" title="Minimize">_</button>
                        <button class="window-btn window-btn-maximize" title="Maximize">▢</button>
                        <button class="window-btn window-btn-hide" title="Hide">…</button>
                        <button class="window-btn window-btn-close" title="Close">×</button>
                    </div>
                </div>
                <div class="window-content">${typeof content === 'string' ? content : ''}</div>
            `;

            this.el = div;
            this.contentEl = div.querySelector('.window-content');

            if(typeof content !== 'string' && content instanceof Element){
                this.contentEl.innerHTML = '';
                this.contentEl.appendChild(content);
            }

            // wire controls
            const btnMin = div.querySelector('.window-btn-minimize');
            const btnMax = div.querySelector('.window-btn-maximize');
            const btnClose = div.querySelector('.window-btn-close');
            btnMin.addEventListener('click', ()=> { if(this._justDragged) { this._justDragged=false; return; } this.toggleCollapse(); });
            btnMax.addEventListener('click', ()=> { if(this._justDragged) { this._justDragged=false; return; } this.toggleMaximize(); });
            // hide / tray handling
            const btnHide = div.querySelector('.window-btn-hide');
            btnHide && btnHide.addEventListener('click', ()=>{ if(this._justDragged){ this._justDragged=false; return; } this.hide(); });
            btnClose.addEventListener('click', ()=> { if(this._justDragged) { this._justDragged=false; return; } this.close(); });

            // drag support on topbar
            const topbar = div.querySelector('.window-topbar');
            this._attachDrag(topbar);
        }

        mount(parent=document.body){
            if(!this.el.parentElement) parent.appendChild(this.el);
            if(this.collapsed) this.el.classList.add('collapsed');
            // ensure newly mounted window is on top
            this.bringToFront();
            // bring to front when clicked/touched anywhere on the window
            this.el.addEventListener('pointerdown', (e)=>{ this.bringToFront(); }, { passive: true });
            // ensure global tray exists
            if(!document.getElementById('app-window-tray')){
                const t = document.createElement('div'); t.id = 'app-window-tray'; document.body.appendChild(t);
            }
            return this;
        }

        hide(){
            // move to global tray and remove from document flow
            this._hidden = true;
            if(!document.getElementById('app-window-tray')){
                const t = document.createElement('div'); t.id = 'app-window-tray'; document.body.appendChild(t);
            }
            const tray = document.getElementById('app-window-tray');
            // create a restore button
            const btn = document.createElement('button');
            btn.className = 'tray-btn';
            btn.textContent = this.title;
            btn.addEventListener('click', ()=>{
                this._hidden = false;
                if(this.el && !this.el.parentElement) document.body.appendChild(this.el);
                try{ tray.removeChild(btn); }catch(_){ }
                this.bringToFront();
            });
            tray.appendChild(btn);
            // remove element from DOM but keep state
            if(this.el && this.el.parentElement) this.el.parentElement.removeChild(this.el);
        }

        setContent(content){
            if(typeof content === 'string') this.contentEl.innerHTML = content;
            else if(content instanceof Element){ this.contentEl.innerHTML=''; this.contentEl.appendChild(content); }
        }

        toggleCollapse(){
            // collapse into a small square (store restore state) and restore on uncollapse
            if(this.collapsed){
                // expand
                this.collapsed = false;
                this.el.classList.remove('collapsed');
                if(this._collapseRestore){
                    Object.keys(this._collapseRestore).forEach(k=> { this.el.style[k] = this._collapseRestore[k]; });
                }
            } else {
                // collapse now
                this.collapsed = true;
                // save current size/pos
                const cs = { left: this.el.style.left || this.el.getBoundingClientRect().left + 'px', top: this.el.style.top || this.el.getBoundingClientRect().top + 'px', width: this.el.style.width || this.el.getBoundingClientRect().width + 'px', height: this.el.style.height || this.el.getBoundingClientRect().height + 'px' };
                this._collapseRestore = cs;
                // set to small square near current top-left
                const sq = 44;
                const rect = this.el.getBoundingClientRect();
                const newLeft = Math.max(6, Math.round(rect.left));
                const newTop = Math.max(6, Math.round(rect.top));
                this.el.style.width = sq + 'px';
                this.el.style.height = sq + 'px';
                this.el.style.left = newLeft + 'px';
                this.el.style.top = newTop + 'px';
                this.el.classList.add('collapsed');
            }
        }

        toggleMaximize(){
            if(this.maximized){
                // restore
                this.maximized = false;
                if(this._restore){
                    Object.keys(this._restore).forEach(k=>{
                        const v = this._restore[k];
                        if(v === undefined || v === null || v === '') this.el.style.removeProperty(k);
                        else this.el.style.setProperty(k, v);
                    });
                }
                this.el.classList.remove('maximized');
                // allow dragging again
                try{ this.el.querySelector('.window-topbar').style.cursor = 'move'; }catch(_){ }
            } else {
                // save current inline style state
                this._restore = { left: this.el.style.left, top: this.el.style.top, width: this.el.style.width, height: this.el.style.height, right: this.el.style.right, bottom: this.el.style.bottom };
                this.maximized = true;
                // maximize to fill the viewport (no margin)
                this.el.style.setProperty('left', '0px', 'important');
                this.el.style.setProperty('top', '0px', 'important');
                this.el.style.setProperty('right', '0px', 'important');
                this.el.style.setProperty('bottom', '0px', 'important');
                // clear width/height so absolute positioning uses left/top/right/bottom
                this.el.style.setProperty('width', '', 'important');
                this.el.style.setProperty('height', '', 'important');
                this.el.classList.add('maximized');
                // ensure it's on top when maximized
                this.bringToFront();
                // visually indicate not draggable
                try{ this.el.querySelector('.window-topbar').style.cursor = 'default'; }catch(_){ }
            }
        }

        close(){
            if(this.el && this.el.parentElement) this.el.parentElement.removeChild(this.el);
            if(typeof this.onClose === 'function') this.onClose(this);
        }

        setPosition(x,y){ this.left = x; this.top = y; if(this.el){ this.el.style.left = x+'px'; this.el.style.top = y+'px'; } }
        setSize(w,h){ this.width = w; this.height = h; if(this.el){ this.el.style.width = w+'px'; this.el.style.height = h+'px'; } }

        setColors(colors){ Object.keys(colors||{}).forEach(k=> this.el.style.setProperty(k, colors[k])); }

        _attachDrag(handle){
                let drag=false, sx=0, sy=0, startL=0, startT=0, lockedW=null, lockedH=null;
                let lastX = 0, lastY = 0;

                const onPointerStart = (px, py, target)=>{
                    const t = target;
                    if(t && (t.tagName==='BUTTON' || t.tagName==='INPUT' || t.tagName==='SELECT')) return;
                    // undock when starting a drag
                    this._undock();
                                        drag=true; sx=px; sy=py; lastX = sx; lastY = sy;
                    const r = this.el.getBoundingClientRect(); startL = r.left; startT = r.top;
                    lockedW = r.width; lockedH = r.height;
                    this.el.style.width = lockedW + 'px'; this.el.style.height = lockedH + 'px';
                                        // temporarily disable pointer events on controls to avoid accidental clicks while dragging
                                        try{ const controls = this.el.querySelector('.window-controls'); if(controls) controls.style.pointerEvents = 'none'; }catch(_){ }
                    document.body.style.userSelect = 'none';
                  };

                const onPointerMove = (px, py)=>{
                    if(!drag) return;
                    lastX = px; lastY = py;
                    const dx = px - sx, dy = py - sy;
                    // if movement exceeds small threshold, mark as a drag to suppress subsequent clicks
                    if(Math.hypot(dx, dy) > 6) this._justDragged = true;
                    let nx = startL + dx, ny = startT + dy;
                    const W = window.innerWidth, H = window.innerHeight;
                    const w = lockedW || this.el.offsetWidth, h = lockedH || this.el.offsetHeight;
                    nx = Math.max(6, Math.min(nx, W - w - 6)); ny = Math.max(6, Math.min(ny, H - h - 6));
                    this.el.style.left = Math.round(nx) + 'px'; this.el.style.top = Math.round(ny) + 'px';
                };

                const onPointerEnd = ()=>{
                    if(!drag) return;
                    drag=false; document.body.style.userSelect=''; this.el.style.width=''; this.el.style.height='';
                    // determine whether the pointer actually moved enough to consider this a drag
                    const moved = Math.hypot((lastX || sx) - sx, (lastY || sy) - sy);
                    // only attempt docking/snapping if the user moved the pointer more than a few pixels
                    if(moved > 6){
                        const r = this.el.getBoundingClientRect();
                        this._maybeDock(r.left, r.top);
                        this._snapToNearby();
                    }
                    // re-enable controls after drag
                    try{ const controls = this.el.querySelector('.window-controls'); if(controls) controls.style.pointerEvents = ''; }catch(_){ }
                    // reset justDragged after a short delay so clicks immediately after drag are ignored
                    if(this._justDragged){ setTimeout(()=>{ this._justDragged = false; }, 120); }
                    lockedW=lockedH=null;
                };

                // Use Pointer Events for broad device support (mouse, touch, pen)
                handle.style.touchAction = 'none';
                // pointerdown starts drag; we listen on window for move/up to ensure continuous tracking
                handle.addEventListener('pointerdown', e=>{
                    if(this.collapsed) return; // don't drag while collapsed
                    if(e.isPrimary === false) return;
                    // bring this window to front when drag starts
                    this.bringToFront();
                    try{ handle.setPointerCapture && handle.setPointerCapture(e.pointerId); }catch(_){ }
                    onPointerStart(e.clientX, e.clientY, e.target);
                });
                // global pointer listeners
                window.addEventListener('pointermove', e=>{ if(e.isPrimary === false) return; onPointerMove(e.clientX, e.clientY); });
                window.addEventListener('pointerup', e=>{ if(e.isPrimary === false) return; try{ handle.releasePointerCapture && handle.releasePointerCapture(e.pointerId); }catch(_){ } onPointerEnd(); });
                window.addEventListener('pointercancel', e=>{ onPointerEnd(); });

                // Fallback for browsers without Pointer Events (older iOS): add touch handlers
                handle.addEventListener('touchstart', ev=>{
                    if(this.collapsed) return;
                    if(!ev.touches || ev.touches.length===0) return;
                    const t = ev.touches[0]; onPointerStart(t.clientX, t.clientY, ev.target);
                }, { passive: true });
                window.addEventListener('touchmove', ev=>{
                    if(!ev.touches || ev.touches.length===0) return; const t=ev.touches[0]; onPointerMove(t.clientX, t.clientY);
                }, { passive: true });
                window.addEventListener('touchend', ev=>{ onPointerEnd(); });
        }

                _undock(){
                    if(this._dockedTo){
                        this.el.classList.remove('docked');
                        this._dockedTo = null;
                    }
                }

                _maybeDock(x,y){
                    // dock to viewport edges when close
                    const edgeThreshold = 14;
                    const W = window.innerWidth, H = window.innerHeight;
                    const rect = this.el.getBoundingClientRect();
                    if(rect.left <= edgeThreshold){ // dock left
                        this.el.style.left = '8px';
                        this.el.style.top = rect.top + 'px';
                        this.el.classList.add('docked'); this._dockedTo = 'left'; return;
                    }
                    if((W - (rect.left + rect.width)) <= edgeThreshold){ // dock right
                        this.el.style.left = (W - rect.width - 8) + 'px';
                        this.el.style.top = rect.top + 'px';
                        this.el.classList.add('docked'); this._dockedTo = 'right'; return;
                    }
                    if(rect.top <= edgeThreshold){ // dock top
                        this.el.style.top = '8px';
                        this.el.style.left = rect.left + 'px';
                        this.el.classList.add('docked'); this._dockedTo = 'top'; return;
                    }
                    if((H - (rect.top + rect.height)) <= edgeThreshold){ // dock bottom
                        this.el.style.top = (H - rect.height - 8) + 'px';
                        this.el.style.left = rect.left + 'px';
                        this.el.classList.add('docked'); this._dockedTo = 'bottom'; return;
                    }
                }

                _snapToNearby(){
                    // snap to other app-windows within a small distance
                    const snaps = document.querySelectorAll('.app-window');
                    const me = this.el.getBoundingClientRect();
                    const threshold = 12;
                    let snapped = false;
                    snaps.forEach(n=>{
                        if(n === this.el) return;
                        const r = n.getBoundingClientRect();
                        // left-right snap
                        if(Math.abs((r.left + r.width) - me.left) <= threshold && Math.abs(r.top - me.top) <= 24){
                            this.el.style.left = (r.left + r.width) + 'px'; this.el.style.top = r.top + 'px'; snapped = true; }
                        if(Math.abs(r.left - (me.left + me.width)) <= threshold && Math.abs(r.top - me.top) <= 24){
                            this.el.style.left = (r.left - me.width) + 'px'; this.el.style.top = r.top + 'px'; snapped = true; }
                        // vertical snap
                        if(Math.abs((r.top + r.height) - me.top) <= threshold && Math.abs(r.left - me.left) <= 24){
                            this.el.style.top = (r.top + r.height) + 'px'; this.el.style.left = r.left + 'px'; snapped = true; }
                        if(Math.abs(r.top - (me.top + me.height)) <= threshold && Math.abs(r.left - me.left) <= 24){
                            this.el.style.top = (r.top - me.height) + 'px'; this.el.style.left = r.left + 'px'; snapped = true; }
                    });
                    if(snapped) this.el.classList.add('snapped'); else this.el.classList.remove('snapped');
                }

        // convenience
        static create(opts){ return new AppWindow(opts); }
    }

    // expose
    window.AppWindow = AppWindow;
})();