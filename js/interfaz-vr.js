// ================= ICONOS DE MEDALLAS (PNG EN /img O VECTOR INTEGRADO) =================
window.MedallasVR = {
  imagenes: { ORO: null, PLATA: null, BRONCE: null },
  iniciado: false,

  cargarPNGs: function () {
    if (this.iniciado) return;
    this.iniciado = true;
    const rutas = {
      ORO: './img/medalla-oro.png',
      PLATA: './img/medalla-plata.png',
      BRONCE: './img/medalla-bronce.png'
    };

    Object.keys(rutas).forEach((tipo) => {
      const img = new Image();
      img.onload = () => {
        this.imagenes[tipo] = img;
        if (window.HudPuntajeVR) window.HudPuntajeVR.actualizar();
        if (window.MarcadorLobbyComp) window.MarcadorLobbyComp.redibujar();
      };
      img.onerror = () => {
        this.imagenes[tipo] = null;
      };
      img.src = rutas[tipo];
    });
  },

  dibujarEstrella: function (ctx, cx, cy, rExt, rInt) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? rExt : rInt;
      const x = cx + Math.cos(ang) * r;
      const y = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  },

  dibujar: function (ctx, tipo, cx, cy, radio) {
    this.cargarPNGs();
    const clave = String(tipo || '').toUpperCase();

    const img = this.imagenes[clave];
    if (img && img.complete && img.naturalWidth > 0) {
      const tam = radio * 2.35;
      ctx.drawImage(img, cx - tam / 2, cy - tam / 2, tam, tam);
      return;
    }

    if (clave !== 'ORO' && clave !== 'PLATA' && clave !== 'BRONCE') {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radio * 0.82, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.75)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = Math.max(2, radio * 0.12);
      ctx.stroke();
      this.dibujarEstrella(ctx, cx, cy, radio * 0.44, radio * 0.20);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.fill();
      ctx.restore();
      return;
    }

    const paletas = {
      ORO: {
        cinta: '#dc2626', cintaOsc: '#991b1b',
        claro: '#fef08a', medio: '#eab308', oscuro: '#a16207',
        borde: '#fde047', estrella: '#fef9c3'
      },
      PLATA: {
        cinta: '#2563eb', cintaOsc: '#1e40af',
        claro: '#f8fafc', medio: '#cbd5e1', oscuro: '#64748b',
        borde: '#ffffff', estrella: '#f1f5f9'
      },
      BRONCE: {
        cinta: '#0f766e', cintaOsc: '#115e59',
        claro: '#fdba74', medio: '#d97706', oscuro: '#7c2d12',
        borde: '#fed7aa', estrella: '#ffedd5'
      }
    };
    const pal = paletas[clave];

    ctx.save();
    const my = cy + radio * 0.14;
    const mr = radio * 0.74;

    ctx.beginPath();
    ctx.moveTo(cx - mr * 0.65, my - mr * 1.48);
    ctx.lineTo(cx - mr * 0.12, my - mr * 1.48);
    ctx.lineTo(cx + mr * 0.10, my - mr * 0.72);
    ctx.lineTo(cx - mr * 0.32, my - mr * 0.72);
    ctx.closePath();
    ctx.fillStyle = pal.cintaOsc;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + mr * 0.65, my - mr * 1.48);
    ctx.lineTo(cx + mr * 0.12, my - mr * 1.48);
    ctx.lineTo(cx - mr * 0.10, my - mr * 0.72);
    ctx.lineTo(cx + mr * 0.32, my - mr * 0.72);
    ctx.closePath();
    ctx.fillStyle = pal.cinta;
    ctx.fill();

    const grad = ctx.createRadialGradient(cx - mr * 0.3, my - mr * 0.3, mr * 0.1, cx, my, mr);
    grad.addColorStop(0, pal.claro);
    grad.addColorStop(0.55, pal.medio);
    grad.addColorStop(1, pal.oscuro);

    ctx.beginPath();
    ctx.arc(cx, my, mr, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = pal.borde;
    ctx.lineWidth = Math.max(2, radio * 0.10);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, my, mr * 0.76, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = Math.max(1.5, radio * 0.06);
    ctx.stroke();

    this.dibujarEstrella(ctx, cx, my, mr * 0.50, mr * 0.23);
    ctx.fillStyle = pal.estrella;
    ctx.fill();
    ctx.strokeStyle = pal.oscuro;
    ctx.lineWidth = Math.max(1, radio * 0.045);
    ctx.stroke();

    ctx.restore();
  }
};

// ================= HUD MINIMALISTA ABAJO A LA DERECHA (VR Y PC) =================
window.HudPuntajeVR = {
  el: null,
  canvas: null,
  ctx: null,
  tex: null,
  escenaActual: 'lobby',

  inicializar: function () {
    const cam = document.querySelector('#cam');
    if (!cam) return;

    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.width = 520;
      this.canvas.height = 126;
      this.ctx = this.canvas.getContext('2d');
      this.tex = new THREE.CanvasTexture(this.canvas);
      this.tex.colorSpace = THREE.SRGBColorSpace;
    }

    let hud = document.querySelector('#hud-puntaje-vr');
    if (!hud) {
      hud = document.createElement('a-plane');
      hud.setAttribute('id', 'hud-puntaje-vr');
      hud.setAttribute('position', '0.33 -0.25 -1.18');
      hud.setAttribute('rotation', '-8 -14 0');
      hud.setAttribute('width', '0.28');
      hud.setAttribute('height', '0.068');
      hud.setAttribute('material', 'shader: flat; transparent: true; depthTest: false; opacity: 0.90');
      cam.appendChild(hud);
    }
    this.el = hud;

    const aplicarMaterial = () => {
      const mesh = this.el && this.el.getObject3D('mesh');
      if (!mesh) return;
      mesh.material.map = this.tex;
      mesh.material.transparent = true;
      mesh.material.depthTest = false;
      mesh.material.depthWrite = false;
      mesh.renderOrder = 950;
      mesh.material.needsUpdate = true;
      this.actualizar();
    };

    if (this.el.getObject3D('mesh')) aplicarMaterial();
    else this.el.addEventListener('object3dset', aplicarMaterial);
  },

  setVisible: function (visible) {
    if (this.el) this.el.setAttribute('visible', !!visible);
  },

  dibujarCorazon: function (ctx, cx, cy, s, activo) {
    ctx.save();
    ctx.translate(cx, cy - s * 0.12);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.65);
    ctx.bezierCurveTo(-s * 0.92, s * 0.10, -s * 0.86, -s * 0.65, -s * 0.35, -s * 0.65);
    ctx.bezierCurveTo(-s * 0.10, -s * 0.65, 0, -s * 0.42, 0, -s * 0.32);
    ctx.bezierCurveTo(0, -s * 0.42, s * 0.10, -s * 0.65, s * 0.35, -s * 0.65);
    ctx.bezierCurveTo(s * 0.86, -s * 0.65, s * 0.92, s * 0.10, 0, s * 0.65);
    ctx.closePath();
    ctx.fillStyle = activo ? '#ef4444' : 'rgba(51, 65, 85, 0.75)';
    ctx.fill();
    ctx.strokeStyle = activo ? '#fecaca' : 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  },

  actualizar: function (estadoSala) {
    if (!this.ctx || !this.tex) {
      this.inicializar();
      if (!this.ctx) return;
    }

    const ctx = this.ctx;
    const W = 520;
    const H = 126;
    const rr = window.MotorVR.rectRedondeado;

    ctx.clearRect(0, 0, W, H);

    const enSoftware = this.escenaActual === 'software';
    const alerta = estadoSala === 'errorOn' || (enSoftware && window.RetoSoftware && window.RetoSoftware.mostrandoColapso);
    const exito = estadoSala === 'exito';

    const borde = alerta ? 'rgba(248, 113, 113, 0.95)' : (exito ? 'rgba(74, 222, 128, 0.9)' : 'rgba(56, 189, 248, 0.65)');
    const fondo = alerta ? 'rgba(69, 10, 10, 0.82)' : 'rgba(8, 15, 28, 0.74)';

    rr(ctx, 8, 8, W - 16, H - 16, 55);
    ctx.fillStyle = fondo;
    ctx.fill();
    ctx.strokeStyle = borde;
    ctx.lineWidth = 4;
    ctx.stroke();

    if (enSoftware && window.RetoSoftware) {
      const rs = window.RetoSoftware;
      const medActual = rs.completado
        ? window.SistemaPuntaje.calcularMedalla(rs.puntaje, 1000, true)
        : (rs.puntaje >= 850 ? 'ORO' : (rs.puntaje >= 600 ? 'PLATA' : (rs.puntaje > 0 ? 'BRONCE' : '-')));

      window.MedallasVR.dibujar(ctx, medActual, 64, H / 2, 34);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 42px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(rs.puntaje + ' pts', 114, 70);

      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 21px sans-serif';
      ctx.fillText('NIV ' + (rs.nivelActual + 1) + '/10', 116, 100);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(318, 30);
      ctx.lineTo(318, H - 30);
      ctx.stroke();

      for (let i = 0; i < rs.vidasMaxSeccion; i++) {
        this.dibujarCorazon(ctx, 358 + i * 52, H / 2 + 2, 20, i < rs.vidasSeccion);
      }
    } else {
      const total = window.SistemaPuntaje.totalGlobal();
      const medallaGlobal = window.SistemaPuntaje.mejorMedallaGlobal();

      window.MedallasVR.dibujar(ctx, medallaGlobal, 68, H / 2, 36);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 44px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(total.suma + ' pts', 124, 72);

      ctx.fillStyle = '#7dd3fc';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(medallaGlobal !== '-' ? 'MEDALLA ' + medallaGlobal : 'SIN MEDALLA', 126, 101);
    }

    this.tex.needsUpdate = true;
  }
};

// ================= PANTALLAS PERIMETRALES HUD (ALERTA + PISTA) =================
AFRAME.registerComponent('pantalla-hud', {
  schema: { tipo: { type: 'string', default: 'codigo' } },
  init: function () {
    this.texNormal = this.crearTexturaNormal(this.data.tipo);
    if (this.data.tipo === 'pista') {
      this.canvasPista = document.createElement('canvas');
      this.canvasPista.width = 1024;
      this.canvasPista.height = 512;
      this.ctxPista = this.canvasPista.getContext('2d');
      this.texPista = new THREE.CanvasTexture(this.canvasPista);
      this.texPista.colorSpace = THREE.SRGBColorSpace;
    } else {
      this.texErrorOn = this.crearTexturaError(this.data.tipo, true);
      this.texErrorOff = this.crearTexturaError(this.data.tipo, false);
    }

    const aplicar = () => { this.aplicarEstado('normal'); };
    if (this.el.getObject3D('mesh')) aplicar();
    else this.el.addEventListener('object3dset', aplicar);
  },

  dibujarPistaError: function (encendido) {
    const ctx = this.ctxPista;
    const W = 1024;
    const H = 512;
    const rr = window.MotorVR.rectRedondeado;

    ctx.fillStyle = encendido ? '#7f1d1d' : '#450a0a';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = encendido ? '#facc15' : '#ef4444';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, W - 20, H - 20);

    ctx.fillStyle = encendido ? '#facc15' : '#991b1b';
    ctx.fillRect(16, 16, W - 32, 86);
    ctx.fillStyle = encendido ? '#111827' : '#ffffff';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠  RECOMENDACIÓN / PISTA  ⚠', W / 2, 73);

    rr(ctx, 42, 128, W - 84, 290, 20);
    ctx.fillStyle = '#1f0707';
    ctx.fill();
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 4;
    ctx.stroke();

    const pista = window.RetoSoftware ? window.RetoSoftware.obtenerPistaActual() : '';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    window.MotorVR.dibujarTextoMultilinea(ctx, pista, W / 2, 206, W - 160, 50);

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 26px monospace';
    ctx.fillText('CORRIGE TU RESPUESTA PARA DESACTIVAR LA ALARMA', W / 2, 466);

    this.texPista.needsUpdate = true;
  },

  aplicarEstado: function (estado) {
    const mesh = this.el.getObject3D('mesh');
    if (!mesh || !mesh.material) return;

    if (this.data.tipo === 'pista') {
      if (estado === 'errorOn' || estado === 'errorOff') {
        this.dibujarPistaError(estado === 'errorOn');
        mesh.material.map = this.texPista;
        mesh.material.emissiveMap = this.texPista;
        mesh.material.color.set('#ffffff');
        mesh.material.emissive.set('#ff6b6b');
        mesh.material.emissiveIntensity = estado === 'errorOn' ? 1.05 : 0.72;
      } else if (estado === 'exito') {
        mesh.material.map = this.texNormal;
        mesh.material.emissiveMap = this.texNormal;
        mesh.material.color.set('#4ade80');
        mesh.material.emissive.set('#22c55e');
        mesh.material.emissiveIntensity = 0.95;
      } else {
        mesh.material.map = this.texNormal;
        mesh.material.emissiveMap = this.texNormal;
        mesh.material.color.set('#67e8f9');
        mesh.material.emissive.set('#38d9f5');
        mesh.material.emissiveIntensity = 0.95;
      }
      mesh.material.roughness = 0.2;
      mesh.material.needsUpdate = true;
      return;
    }

    if (estado === 'errorOn') {
      mesh.material.map = this.texErrorOn;
      mesh.material.emissiveMap = this.texErrorOn;
      mesh.material.color.set('#ffffff');
      mesh.material.emissive.set('#ff3b3b');
      mesh.material.emissiveIntensity = 1.2;
    } else if (estado === 'errorOff') {
      mesh.material.map = this.texErrorOff;
      mesh.material.emissiveMap = this.texErrorOff;
      mesh.material.color.set('#991b1b');
      mesh.material.emissive.set('#450a0a');
      mesh.material.emissiveIntensity = 0.4;
    } else if (estado === 'exito') {
      mesh.material.map = this.texNormal;
      mesh.material.emissiveMap = this.texNormal;
      mesh.material.color.set('#4ade80');
      mesh.material.emissive.set('#22c55e');
      mesh.material.emissiveIntensity = 0.95;
    } else {
      mesh.material.map = this.texNormal;
      mesh.material.emissiveMap = this.texNormal;
      mesh.material.color.set('#67e8f9');
      mesh.material.emissive.set('#38d9f5');
      mesh.material.emissiveIntensity = 0.95;
    }
    mesh.material.roughness = 0.2;
    mesh.material.needsUpdate = true;
  },

  crearTexturaError: function (tipo, encendido) {
    const W = 1024;
    const H = 512;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const mensajes = {
      codigo: { codigo: 'ERROR 404', sub: 'LOGIC MODULE NOT FOUND', detalle: 'RESPUESTA INCORRECTA  //  REVISA LA PISTA' },
      graficos: { codigo: 'ERROR 500', sub: 'INTERNAL SYSTEM FAILURE', detalle: 'FALLO EN COMPILACION  //  INTENTA OTRA OPCION' },
      telemetria: { codigo: 'ERROR 403', sub: 'ACCESS DENIED  //  CORE LOCKED', detalle: 'ALERTA DE COMPILACION DETECTADA' },
      nodos: { codigo: 'ERROR 404', sub: 'NODE CONNECTION LOST', detalle: 'RUTA INVALIDA  //  CORRIGE EL CODIGO' },
      logs: { codigo: 'FATAL ERROR', sub: 'ERR_404  //  SYNTAX FAULT', detalle: 'SISTEMA EN ALERTA  //  RESPUESTA INVALIDA' }
    };
    const info = mensajes[tipo] || mensajes.logs;

    if (encendido) {
      const grad = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, W * 0.65);
      grad.addColorStop(0, '#dc2626');
      grad.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#1c0404';
    }
    ctx.fillRect(0, 0, W, H);

    const dibujarFranja = (y, h) => {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, y, W, h); ctx.clip();
      ctx.fillStyle = encendido ? '#111827' : '#090202';
      ctx.fillRect(0, y, W, h);
      ctx.fillStyle = encendido ? '#facc15' : '#450a0a';
      for (let x = -h; x < W + h; x += 56) {
        ctx.beginPath();
        ctx.moveTo(x, y + h); ctx.lineTo(x + 28, y + h); ctx.lineTo(x + 56, y); ctx.lineTo(x + 28, y);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    };
    dibujarFranja(0, 44);
    dibujarFranja(H - 44, 44);

    ctx.strokeStyle = encendido ? '#ffffff' : '#7f1d1d';
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 56, W - 36, H - 112);

    ctx.fillStyle = encendido ? '#ffffff' : '#991b1b';
    ctx.font = 'bold 96px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('⚠  ' + info.codigo + '  ⚠', W / 2, 224);

    ctx.fillStyle = encendido ? '#facc15' : '#3b0707';
    ctx.fillRect(110, 262, W - 220, 68);
    ctx.fillStyle = encendido ? '#111827' : '#991b1b';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(info.sub, W / 2, 308);

    ctx.fillStyle = encendido ? '#fecaca' : '#7f1d1d';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(info.detalle, W / 2, 404);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  },

  crearTexturaNormal: function (tipo) {
    const W = 1024;
    const H = 512;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, W * 0.65);
    grad.addColorStop(0, '#a8bcc6');
    grad.addColorStop(1, '#587280');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(10, 10, W - 20, H - 20);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(10, 10, W - 20, 38);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px monospace';

    if (tipo === 'pista') {
      ctx.fillText('ASSISTANT // DIAGNOSTICO & RECOMENDACIONES', 28, 35);
      ctx.fillStyle = 'rgba(20, 42, 54, 0.42)';
      ctx.fillRect(42, 86, W - 84, 370);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(42, 86, W - 84, 370);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 44px sans-serif';
      ctx.fillText('SISTEMA EN LINEA', W / 2, 224);
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('Si cometes un error en cualquier ejercicio,', W / 2, 296);
      ctx.fillText('aqui aparecera una RECOMENDACION.', W / 2, 342);
    } else if (tipo === 'codigo') {
      ctx.fillText('MODULE // KERNEL_RUNTIME.CPP', 28, 35);
      ctx.fillStyle = 'rgba(20, 42, 54, 0.35)';
      ctx.fillRect(26, 62, 590, 420);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 2;
      ctx.strokeRect(26, 62, 590, 420);

      const lineas = [
        'class CoreSystem {', '  public:', '    void initializeModules() {',
        '      loadEnvironment(MODE_VR);', '      syncTelemetry(NODE_ALL);', '    }',
        '    bool verifyBuild(int hash) {', '      if (hash == 0x4F9A) {',
        '        return deployKernel(true);', '      }', '      triggerAlert(ERR_CRITICAL);',
        '      return false;', '    }', '};'
      ];
      ctx.font = '20px monospace';
      lineas.forEach((txt, idx) => {
        ctx.fillStyle = '#ffffff';
        ctx.fillText(String(idx + 1).padStart(2, '0') + '  ' + txt, 40, 96 + idx * 26);
      });

      ctx.fillStyle = 'rgba(20, 42, 54, 0.35)';
      ctx.fillRect(640, 62, 356, 420);
      ctx.strokeRect(640, 62, 356, 420);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('THREAD MONITOR', 662, 96);
      for (let b = 0; b < 8; b++) {
        const ancho = 95 + ((b * 53) % 200);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.fillRect(662, 122 + b * 42, 305, 18);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(662, 122 + b * 42, ancho, 18);
      }
    } else if (tipo === 'graficos') {
      ctx.fillText('ANALYTICS // CPU & MEMORY TELEMETRY', 28, 35);
      ctx.fillStyle = 'rgba(20, 42, 54, 0.32)';
      ctx.fillRect(30, 64, 964, 195);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(30, 64, 964, 195);
      for (let i = 0; i < 24; i++) {
        const h = 40 + ((i * 37 + 19) % 130);
        ctx.fillStyle = i % 3 === 0 ? '#ffffff' : 'rgba(255, 255, 255, 0.8)';
        ctx.fillRect(52 + i * 38, 246 - h, 24, h);
      }
      ctx.fillStyle = 'rgba(20, 42, 54, 0.32)';
      ctx.fillRect(30, 280, 964, 200); ctx.strokeRect(30, 280, 964, 200);
      ctx.beginPath(); ctx.moveTo(45, 462);
      for (let i = 0; i <= 30; i++) {
        ctx.lineTo(45 + i * 31, 380 + Math.sin(i * 0.55) * 48 + Math.cos(i * 1.1) * 18);
      }
      ctx.lineTo(975, 462); ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)'; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
    } else if (tipo === 'telemetria') {
      ctx.fillText('DIAGNOSTICS // CORE RINGS & WAVEFORM', 28, 35);
      [255, 745].forEach((cx, idx) => {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'; ctx.lineWidth = 14;
        ctx.beginPath(); ctx.arc(cx, 190, 92, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 14;
        ctx.beginPath(); ctx.arc(cx, 190, 92, -Math.PI / 2, idx === 0 ? Math.PI * 0.9 : Math.PI * 1.25); ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 34px monospace';
        ctx.fillText(idx === 0 ? '82%' : '94%', cx - 34, 202);
      });
      ctx.fillStyle = 'rgba(20, 42, 54, 0.32)';
      ctx.fillRect(36, 320, 952, 160);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(36, 320, 952, 160);
      for (let i = 0; i < 36; i++) {
        const h = 24 + Math.abs(Math.sin(i * 0.45)) * 112;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(54 + i * 25.5, 466 - h, 14, h);
      }
    } else if (tipo === 'nodos') {
      ctx.fillText('ARCHITECTURE // DISTRIBUTED NETWORK MAP', 28, 35);
      const pts = [[160, 150], [380, 120], [620, 160], [840, 130], [240, 310], [500, 270], [740, 330], [420, 420], [860, 410]];
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'; ctx.lineWidth = 3;
      [[0, 1], [1, 2], [2, 3], [0, 4], [1, 5], [2, 5], [2, 6], [4, 5], [4, 7], [5, 7], [5, 6], [6, 8], [3, 6]].forEach(([a, b]) => {
        ctx.beginPath(); ctx.moveTo(pts[a][0], pts[a][1]); ctx.lineTo(pts[b][0], pts[b][1]); ctx.stroke();
      });
      pts.forEach(([x, y], i) => {
        ctx.fillStyle = '#3c5563'; ctx.beginPath(); ctx.arc(x, y, 25, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 17px monospace';
        ctx.fillText('N' + (i + 1), x - 11, y + 6);
      });
    } else {
      ctx.fillText('SYSTEM LOGS // LIVE COMPILER STREAM', 28, 35);
      ctx.fillStyle = 'rgba(18, 38, 48, 0.42)';
      ctx.fillRect(26, 62, W - 52, 420);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(26, 62, W - 52, 420);
      const logs = [
        '[00:01.14] INIT  >> Mounting virtual lab filesystem... OK',
        '[00:01.48] NET   >> Handshake port 8080 TLS 1.3 established',
        '[00:02.02] GPU   >> WebXR render target 90Hz locked',
        '[00:02.39] CORE  >> Loading 10-level programming challenge',
        '[00:03.11] SCORE >> Minimalist HUD + Medals active',
        '[00:03.85] SEC   >> Alert & recommendation HUD online',
        '[00:04.90] SYS   >> Ready for user input...'
      ];
      ctx.font = '21px monospace'; ctx.fillStyle = '#ffffff';
      logs.forEach((linea, i) => ctx.fillText(linea, 42, 108 + i * 48));
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
});

window.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    if (window.MedallasVR) window.MedallasVR.cargarPNGs();
    if (window.HudPuntajeVR) window.HudPuntajeVR.inicializar();
  }, 300);
});