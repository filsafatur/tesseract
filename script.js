    /********************
     * 4D Tesseract Demo
     ********************/
    const cv = document.getElementById('cv');
    const ctx = cv.getContext('2d');
    const DPR = Math.min(2, window.devicePixelRatio || 1);

    function resize(){
      const {innerWidth:w, innerHeight:h} = window;
      cv.width = w * DPR; cv.height = h * DPR;
      cv.style.width = w + 'px'; cv.style.height = h + 'px';
      ctx.setTransform(DPR,0,0,DPR,0,0);
    }
    window.addEventListener('resize', resize);
    resize();

    // Build 4D hypercube vertices (±1, ±1, ±1, ±1)
    const verts4 = [];
    for(let i=0;i<16;i++){
      const x = (i&1)?1:-1;
      const y = (i&2)?1:-1;
      const z = (i&4)?1:-1;
      const w = (i&8)?1:-1;
      verts4.push([x,y,z,w]);
    }
    // edges connect vertices differing by exactly one coordinate
    const edges = [];
    for(let i=0;i<16;i++){
      for(let b=0;b<4;b++){
        const j = i ^ (1<<b);
        if(i<j) edges.push([i,j]);
      }
    }

    // UI elements
    const el = id=>document.getElementById(id);
    const s_xy=el('s_xy'), s_xz=el('s_xz'), s_yz=el('s_yz'), s_xw=el('s_xw'), s_yw=el('s_yw'), s_zw=el('s_zw');
    const v_xy=el('v_xy'), v_xz=el('v_xz'), v_yz=el('v_yz'), v_xw=el('v_xw'), v_yw=el('v_yw'), v_zw=el('v_zw');
    const s_d4=el('s_d4'), s_d3=el('s_d3'), s_auto=el('s_auto');
    const btnPlay=el('btnPlay'), btnReset=el('btnReset'), btnToggleHUD=el('btnToggleHUD');

    // defaults
    s_xy.value=0.4; s_xz.value=0.6; s_yz.value=0.3; s_xw.value=0.4; s_yw.value=0.2; s_zw.value=0.15;
    s_d4.value=4.0; s_d3.value=5.0; s_auto.value=0.12;

    function syncVals(){
      v_xy.textContent=(+s_xy.value).toFixed(2);
      v_xz.textContent=(+s_xz.value).toFixed(2);
      v_yz.textContent=(+s_yz.value).toFixed(2);
      v_xw.textContent=(+s_xw.value).toFixed(2);
      v_yw.textContent=(+s_yw.value).toFixed(2);
      v_zw.textContent=(+s_zw.value).toFixed(2);
    }
    syncVals();
    document.querySelectorAll('input[type="range"]').forEach(r=>r.addEventListener('input', syncVals));

    // 4x4 identity
    function I4(){ return [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; }
    function mul4(A,B){ // 4x4 * 4x4
      const C=new Array(16).fill(0);
      for(let r=0;r<4;r++) for(let c=0;c<4;c++){
        C[r*4+c]=A[r*4+0]*B[0*4+c]+A[r*4+1]*B[1*4+c]+A[r*4+2]*B[2*4+c]+A[r*4+3]*B[3*4+c];
      }
      return C;
    }
    function rot4(a,b,th){ // rotation in plane (a,b) among 0..3
      const c=Math.cos(th), s=Math.sin(th); const M=I4();
      M[a*4+a]=c; M[a*4+b]=-s; M[b*4+a]=s; M[b*4+b]=c; return M;
    }

    function apply4(M, v){ // 4x4 * vec4
      const [x,y,z,w]=v; return [
        M[0]*x+M[1]*y+M[2]*z+M[3]*w,
        M[4]*x+M[5]*y+M[6]*z+M[7]*w,
        M[8]*x+M[9]*y+M[10]*z+M[11]*w,
        M[12]*x+M[13]*y+M[14]*z+M[15]*w,
      ];
    }

    // Interaction
    let playing=true; let last=performance.now();
    btnPlay.onclick=()=>{ playing=!playing; btnPlay.textContent = playing? '⏸️ Pause' : '▶️ Play'; if(playing) requestAnimationFrame(tick); };
    btnReset.onclick=()=>{ s_xy.value=0; s_xz.value=0; s_yz.value=0; s_xw.value=0; s_yw.value=0; s_zw.value=0; s_auto.value=0.12; s_d3.value=5; s_d4.value=4; syncVals(); };

    const hud = document.getElementById('hud');
    let hudHidden=false; btnToggleHUD.onclick=()=>{ hudHidden=!hudHidden; hud.style.display = hudHidden? 'none':'block'; };

    let dragging=false, px=0, py=0;
    cv.addEventListener('pointerdown', (e)=>{ dragging=true; px=e.clientX; py=e.clientY; cv.setPointerCapture(e.pointerId); });
    window.addEventListener('pointerup', ()=> dragging=false);
    window.addEventListener('pointermove', (e)=>{
      if(!dragging) return;
      const dx=(e.clientX-px)/250, dy=(e.clientY-py)/250; px=e.clientX; py=e.clientY;
      if(e.shiftKey){ // XW / YW
        s_xw.value = (+s_xw.value) + dy;
        s_yw.value = (+s_yw.value) + dx;
      } else if(e.altKey){ // ZW
        s_zw.value = (+s_zw.value) + dx*0.8 + dy*0.3;
      } else { // XZ / YZ
        s_xz.value = (+s_xz.value) + dy;
        s_yz.value = (+s_yz.value) + dx;
      }
      syncVals();
    });
    cv.addEventListener('wheel', (e)=>{ e.preventDefault(); s_d3.value = Math.min(8, Math.max(2, (+s_d3.value) + (e.deltaY>0?0.2:-0.2))); }, {passive:false});

    function composeRotation(){
      let M = I4();
      // Note: order matters; tweak for pleasing motion
      const rXY=rot4(0,1,+s_xy.value), rXZ=rot4(0,2,+s_xz.value), rYZ=rot4(1,2,+s_yz.value);
      const rXW=rot4(0,3,+s_xw.value), rYW=rot4(1,3,+s_yw.value), rZW=rot4(2,3,+s_zw.value);
      // M = rZW * rYW * rXW * rYZ * rXZ * rXY
      M = mul4(rZW, mul4(rYW, mul4(rXW, mul4(rYZ, mul4(rXZ, rXY)))));
      return M;
    }

    function project4to3(v){
      const d4 = +s_d4.value; // perspective distance in 4D
      const w = v[3];
      const k = 1/(d4 - w); // perspective divide along w
      return [v[0]*k, v[1]*k, v[2]*k, k]; // keep k to color by w-depth
    }
    function project3to2(p3){
      const d3 = +s_d3.value;
      const z = p3[2];
      const k = 1/(d3 - z);
      return { x: p3[0]*k, y: p3[1]*k, z, k3:k };
    }

    function tick(t){
      const dt = Math.max(0, Math.min(0.05, (t-last)/1000)); last=t;
      if(playing){
        const sp = +s_auto.value; if(sp>0){
          s_xy.value = (+s_xy.value) + sp*0.7*dt;
          s_xz.value = (+s_xz.value) + sp*0.9*dt;
          s_yz.value = (+s_yz.value) + sp*0.5*dt;
          s_xw.value = (+s_xw.value) + sp*1.0*dt;
          s_yw.value = (+s_yw.value) - sp*0.8*dt;
          s_zw.value = (+s_zw.value) + sp*0.6*dt;
          syncVals();
        }
        render();
        requestAnimationFrame(tick);
      }
    }

    function render(){
      const w=cv.width/DPR, h=cv.height/DPR; ctx.clearRect(0,0,w,h);
      const M = composeRotation();
      const pts2 = []; // screen points
      const depths = []; // for painter's algorithm
      const wDepth = [];

      // transform all vertices
      for(let i=0;i<verts4.length;i++){
        const v4 = apply4(M, verts4[i]);
        const p3 = project4to3(v4);
        const p2 = project3to2(p3);
        // scale to view
        const scale = Math.min(w,h)*0.24;
        const sx = w*0.5 + p2.x*scale;
        const sy = h*0.5 - p2.y*scale;
        pts2.push([sx,sy]);
        depths.push(p2.z);
        wDepth.push(p3[3]); // perspective factor from 4D, larger => closer in w
      }

      // draw edges sorted by avg depth (back-to-front)
      const order = edges.map((e,idx)=>({idx, d:(depths[e[0]]+depths[e[1]])*0.5, w:(wDepth[e[0]]+wDepth[e[1]])*0.5})).sort((a,b)=>a.d-b.d);

      for(const o of order){
        const [i,j] = edges[o.idx];
        const [x1,y1] = pts2[i]; const [x2,y2] = pts2[j];
        const zAvg = (depths[i]+depths[j])*0.5; // more positive z -> further (since d3 - z in denom)
        const wd = o.w; // 4D closeness factor (k)
        const alpha = Math.min(1, Math.max(0.25, 1 - (zAvg+2)/10 ));
        const lineW = Math.max(1, 4 - (zAvg+3));
        // color: mix accent (close in w) to accent2 (far in w)
        const t = Math.max(0, Math.min(1, (wd - 0.08)/0.5));
        const r = Math.round( (0x6B*(1-t) + 0xFF*t) ); // 6B -> FF
        const g = Math.round( (0xD5*(1-t) + 0x7A*t) ); // D5 -> 7A
        const b = Math.round( (0xFF*(1-t) + 0xC6*t) ); // FF -> C6
        ctx.strokeStyle = `rgba(${r},${g},${b},${alpha})`;
        ctx.lineWidth = lineW;
        ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
      }

      // draw vertices on top
      for(let i=0;i<pts2.length;i++){
        const [x,y] = pts2[i];
        const z = depths[i];
        const wd = wDepth[i];
        const t = Math.max(0, Math.min(1, (wd - 0.08)/0.5));
        const r = Math.round( (0x6B*(1-t) + 0xFF*t) );
        const g = Math.round( (0xD5*(1-t) + 0x7A*t) );
        const b = Math.round( (0xFF*(1-t) + 0xC6*t) );
        ctx.fillStyle = `rgba(${r},${g},${b},${Math.min(1, 1.2 - (z+2)/8)})`;
        const rad = Math.max(2, 5 - (z+3));
        ctx.beginPath(); ctx.arc(x,y,rad,0,Math.PI*2); ctx.fill();
      }

      // label axes subtly
      ctx.fillStyle = 'rgba(230,245,255,0.5)';
      ctx.font = '12px ui-monospace, Menlo, Consolas, monospace';
      ctx.fillText('Planes: XY, XZ, YZ (3D) • XW, YW, ZW (4D)', 16, cv.height/DPR-16);
    }

    requestAnimationFrame(tick);