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

    // Si existe la imagen PNG cargada, usarla
    const img = this.imagenes[clave];
    if (img && img.complete && img.naturalWidth > 0) {
      const tam = radio * 2.35;
      ctx.drawImage(img, cx - tam / 2, cy - tam / 2, tam, tam);
      return;
    }

    // Si no hay medalla ganada todavia, mostrar silueta minimalista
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

    // Cinta superior en V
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

    // Disco metalico principal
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

    // Anillo interior sutil
    ctx.beginPath();
    ctx.arc(cx, my, mr * 0.76, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = Math.max(1.5, radio * 0.06);
    ctx.stroke();

    // Estrella central
    this.dibujarEstrella(ctx, cx, my, mr * 0.50, mr * 0.23);
    ctx.fillStyle = pal.estrella;
    ctx.fill();
    ctx.strokeStyle = pal.oscuro;
    ctx.lineWidth = Math.max(1, radio * 0.045);
    ctx.stroke();

    ctx.restore();
  }
};

// ================= SISTEMA GLOBAL DE PUNTUACION Y MEDALLAS =================
window.SistemaPuntaje = {
  clave: 'lab_vr_puntajes_v1',
  areas: [
    { id: 'software', nombre: '01. SOFTWARE', maximo: 1000, color: '#3b82f6' },
    { id: 'electronica', nombre: '02. ELECTRONICA', maximo: 1000, color: '#10b981' },
    { id: 'electricidad', nombre: '03. ELECTRICIDAD', maximo: 1000, color: '#f59e0b' },
    { id: 'robotica', nombre: '04. ROBOTICA', maximo: 1000, color: '#06b6d4' },
    { id: 'extra', nombre: '05. EXTRA', maximo: 1000, color: '#8b5cf6' }
  ],

  leer: function () {
    const base = {};
    this.areas.forEach((a) => {
      base[a.id] = { mejor: 0, maximo: a.maximo, medalla: '-', completado: false };
    });
    try {
      const raw = localStorage.getItem(this.clave);
      if (!raw) return base;
      const guardado = JSON.parse(raw);
      this.areas.forEach((a) => {
        if (guardado[a.id]) {
          base[a.id] = Object.assign(base[a.id], guardado[a.id]);
        }
      });
    } catch (e) {
      console.warn('localStorage no disponible:', e);
    }
    return base;
  },

  calcularMedalla: function (puntos, maximo, completado) {
    if (!completado) return '-';
    const pct = puntos / maximo;
    if (pct >= 0.85) return 'ORO';
    if (pct >= 0.60) return 'PLATA';
    return 'BRONCE';
  },

  guardarSala: function (salaId, puntos, maximo, completado) {
    const datos = this.leer();
    const actual = datos[salaId] || { mejor: 0, maximo: maximo, medalla: '-', completado: false };
    const nuevoMejor = Math.max(actual.mejor, puntos);
    const yaCompletado = actual.completado || !!completado;
    const nuevaMedalla = this.calcularMedalla(nuevoMejor, maximo, yaCompletado);

    datos[salaId] = {
      mejor: nuevoMejor,
      maximo: maximo,
      medalla: nuevaMedalla,
      completado: yaCompletado
    };

    try {
      localStorage.setItem(this.clave, JSON.stringify(datos));
    } catch (e) {
      console.warn('No se pudo guardar puntaje:', e);
    }
    return datos[salaId];
  },

  reiniciarTodo: function () {
    try {
      localStorage.removeItem(this.clave);
    } catch (e) {
      console.warn('No se pudo limpiar localStorage:', e);
    }

    if (window.MarcadorLobbyComp) {
      window.MarcadorLobbyComp.redibujar();
    }
    if (window.RetoSoftware && (window.RetoSoftware.pantallaComp || window.RetoSoftware.estacionComp)) {
      window.RetoSoftware.reiniciar();
    }
    if (window.HudPuntajeVR) {
      window.HudPuntajeVR.actualizar('normal');
    }
    if (window.MotorVR) {
      window.MotorVR.reproducirSonido('teletransporte');
    }
  },

  mejorMedallaGlobal: function () {
    const datos = this.leer();
    const orden = { ORO: 3, PLATA: 2, BRONCE: 1 };
    let mejor = '-';
    let peso = 0;
    this.areas.forEach((a) => {
      const m = datos[a.id] ? datos[a.id].medalla : '-';
      if ((orden[m] || 0) > peso) {
        peso = orden[m];
        mejor = m;
      }
    });
    return mejor;
  },

  totalGlobal: function () {
    const datos = this.leer();
    let suma = 0;
    let max = 0;
    this.areas.forEach((a) => {
      suma += (datos[a.id] ? datos[a.id].mejor : 0);
      max += a.maximo;
    });
    return { suma, max };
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
      // Abajo a la derecha, compacto y comodo para la vista en VR y PC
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
    const rr = window.RetoSoftware.rectRedondeado;

    ctx.clearRect(0, 0, W, H);

    const enSoftware = this.escenaActual === 'software';
    const alerta = estadoSala === 'errorOn' || (enSoftware && window.RetoSoftware.mostrandoColapso);
    const exito = estadoSala === 'exito';

    const borde = alerta ? 'rgba(248, 113, 113, 0.95)' : (exito ? 'rgba(74, 222, 128, 0.9)' : 'rgba(56, 189, 248, 0.65)');
    const fondo = alerta ? 'rgba(69, 10, 10, 0.82)' : 'rgba(8, 15, 28, 0.74)';

    // Capsula minimalista con bordes redondeados
    rr(ctx, 8, 8, W - 16, H - 16, 55);
    ctx.fillStyle = fondo;
    ctx.fill();
    ctx.strokeStyle = borde;
    ctx.lineWidth = 4;
    ctx.stroke();

    if (enSoftware) {
      const rs = window.RetoSoftware;
      // Medalla segun ritmo/puntaje actual
      const medActual = rs.completado
        ? window.SistemaPuntaje.calcularMedalla(rs.puntaje, 1000, true)
        : (rs.puntaje >= 850 ? 'ORO' : (rs.puntaje >= 600 ? 'PLATA' : (rs.puntaje > 0 ? 'BRONCE' : '-')));

      window.MedallasVR.dibujar(ctx, medActual, 64, H / 2, 34);

      // Puntos y nivel en limpio
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 42px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(rs.puntaje + ' pts', 114, 70);

      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 21px sans-serif';
      ctx.fillText('NIV ' + (rs.nivelActual + 1) + '/10', 116, 100);

      // Separador sutil
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(318, 30);
      ctx.lineTo(318, H - 30);
      ctx.stroke();

      // 3 corazones minimalistas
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

// ================= MOTOR PRINCIPAL VR =================
window.MotorVR = {
  obstaculos: [],
  limitesSala: { minX: -3.15, maxX: 3.15, minZ: -5.15, maxZ: 5.15 },
  enTransicion: false,
  audioCtx: null,
  timerAlerta: null,

  registrarAccion: function (el, callback) {
    let ultimoDisparo = 0;
    const ejecutar = (evt) => {
      const ahora = performance.now();
      if (ahora - ultimoDisparo < 350) return;
      ultimoDisparo = ahora;
      callback(evt);
    };

    el.addEventListener('click', ejecutar);
    el.addEventListener('mousedown', (evt) => {
      const escena = el.sceneEl || document.querySelector('a-scene');
      if (escena && escena.is && escena.is('vr-mode')) {
        ejecutar(evt);
      }
    });
  },

  reproducirSonido: function (tipo) {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!this.audioCtx) this.audioCtx = new AudioContext();
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
      const ctx = this.audioCtx;
      const ahora = ctx.currentTime;

      if (tipo === 'error') {
        [0, 0.26, 0.52].forEach((retardo) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(175, ahora + retardo);
          osc.frequency.linearRampToValueAtTime(110, ahora + retardo + 0.2);
          gain.gain.setValueAtTime(0.18, ahora + retardo);
          gain.gain.exponentialRampToValueAtTime(0.001, ahora + retardo + 0.22);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ahora + retardo);
          osc.stop(ahora + retardo + 0.23);
        });
      } else if (tipo === 'colapso') {
        [0, 0.22, 0.44, 0.66].forEach((retardo, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          const freqIni = 220 - idx * 32;
          osc.frequency.setValueAtTime(freqIni, ahora + retardo);
          osc.frequency.linearRampToValueAtTime(75, ahora + retardo + 0.2);
          gain.gain.setValueAtTime(0.22, ahora + retardo);
          gain.gain.exponentialRampToValueAtTime(0.001, ahora + retardo + 0.21);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ahora + retardo);
          osc.stop(ahora + retardo + 0.22);
        });
      } else if (tipo === 'exito') {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, ahora + i * 0.09);
          gain.gain.setValueAtTime(0.14, ahora + i * 0.09);
          gain.gain.exponentialRampToValueAtTime(0.001, ahora + i * 0.09 + 0.32);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ahora + i * 0.09);
          osc.stop(ahora + i * 0.09 + 0.34);
        });
      } else if (tipo === 'encaje') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, ahora);
        osc.frequency.exponentialRampToValueAtTime(840, ahora + 0.09);
        gain.gain.setValueAtTime(0.10, ahora);
        gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.11);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ahora);
        osc.stop(ahora + 0.12);
      } else if (tipo === 'holograma') {
        [392.0, 523.25, 659.25, 987.77].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, ahora + i * 0.055);
          gain.gain.setValueAtTime(0.08, ahora + i * 0.055);
          gain.gain.exponentialRampToValueAtTime(0.001, ahora + i * 0.055 + 0.35);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ahora + i * 0.055);
          osc.stop(ahora + i * 0.055 + 0.37);
        });
      } else if (tipo === 'teletransporte') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(260, ahora);
        osc.frequency.exponentialRampToValueAtTime(640, ahora + 0.22);
        gain.gain.setValueAtTime(0.08, ahora);
        gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ahora);
        osc.stop(ahora + 0.26);
      }
    } catch (e) {
      console.warn('Audio no disponible:', e);
    }
  },

  dibujarTextoMultilinea: function (ctx, texto, x, y, maxAncho, altoLinea) {
    const palabras = String(texto || '').split(' ');
    let linea = '';
    let posY = y;
    for (let i = 0; i < palabras.length; i++) {
      const prueba = linea ? (linea + ' ' + palabras[i]) : palabras[i];
      if (ctx.measureText(prueba).width > maxAncho && linea) {
        ctx.fillText(linea, x, posY);
        linea = palabras[i];
        posY += altoLinea;
      } else {
        linea = prueba;
      }
    }
    if (linea) ctx.fillText(linea, x, posY);
    return posY;
  },

  aplicarEstadoSala: function (estado) {
    const temas = {
      normal: {
        panColor: '#67e8f9',
        panEmisivo: '#38d9f5',
        panInt: 0.95,
        led: '#67e8f9',
        ledInt: 1.2,
        luz: '#bae6fd',
        luzInt: 0.62
      },
      errorOn: {
        panColor: '#f87171',
        panEmisivo: '#ff1e1e',
        panInt: 1.15,
        led: '#ff2a2a',
        ledInt: 1.35,
        luz: '#ff3b3b',
        luzInt: 0.85
      },
      errorOff: {
        panColor: '#450a0a',
        panEmisivo: '#7f1d1d',
        panInt: 0.3,
        led: '#7f1d1d',
        ledInt: 0.25,
        luz: '#3b0707',
        luzInt: 0.25
      },
      exito: {
        panColor: '#4ade80',
        panEmisivo: '#22c55e',
        panInt: 0.95,
        led: '#4ade80',
        ledInt: 1.2,
        luz: '#bbf7d0',
        luzInt: 0.68
      }
    };

    const t = temas[estado] || temas.normal;

    document.querySelectorAll('.pantalla-alerta, [pantalla-hud]').forEach((el) => {
      if (el.components && el.components['pantalla-hud']) {
        el.components['pantalla-hud'].aplicarEstado(estado);
        return;
      }
      const mesh = el.getObject3D('mesh');
      if (mesh && mesh.material) {
        mesh.material.color.set(t.panColor);
        mesh.material.emissive.set(t.panEmisivo);
        mesh.material.emissiveIntensity = t.panInt;
        mesh.material.needsUpdate = true;
      }
    });

    document.querySelectorAll('.led-alerta').forEach((el) => {
      const mesh = el.getObject3D('mesh');
      if (mesh && mesh.material) {
        mesh.material.color.set(t.led);
        mesh.material.emissive.set(t.led);
        mesh.material.emissiveIntensity = t.ledInt;
        mesh.material.needsUpdate = true;
      }
    });

    const luz = document.querySelector('#luz-ambiente');
    if (luz) {
      luz.setAttribute('color', t.luz);
      luz.setAttribute('intensity', t.luzInt);
    }

    if (window.RetoSoftware) {
      if (window.RetoSoftware.faseActual === 1 && window.RetoSoftware.pantallaComp) {
        window.RetoSoftware.dibujarPantalla(estado);
      } else if (window.RetoSoftware.faseActual === 2 && window.RetoSoftware.estacionComp) {
        window.RetoSoftware.estacionComp.dibujarTablero(estado);
      }
    }

    if (window.HudPuntajeVR) {
      window.HudPuntajeVR.actualizar(estado);
    }
  },

  recalcularColisiones: function () {
    const calcular = () => {
      const contenedor = document.querySelector('#contenedor-escena');
      if (!contenedor) return;
      const lista = [];
      const caja = new THREE.Box3();

      contenedor.querySelectorAll('.solido').forEach((el) => {
        if (!el.object3D || !el.object3D.visible) return;
        el.object3D.updateMatrixWorld(true);
        caja.setFromObject(el.object3D);
        if (!caja.isEmpty()) {
          lista.push({
            minX: caja.min.x,
            maxX: caja.max.x,
            minZ: caja.min.z,
            maxZ: caja.max.z
          });
        }
      });
      this.obstaculos = lista;
    };

    setTimeout(calcular, 180);
    setTimeout(calcular, 650);
  },

  refrescarRaycasters: function () {
    const actualizar = () => {
      document.querySelectorAll('[raycaster]').forEach((el) => {
        if (el.components && el.components.raycaster) {
          el.components.raycaster.refreshObjects();
        }
      });
    };
    actualizar();
    [80, 260, 650, 1100].forEach((ms) => setTimeout(actualizar, ms));
  },

  animarTelon: function (opacidadDestino, duracionMs) {
    return new Promise((resolve) => {
      const telon = document.querySelector('#telon-transicion');
      if (!telon) return resolve();

      const mat = telon.getAttribute('material');
      const inicio = mat && mat.opacity !== undefined ? parseFloat(mat.opacity) : 0;
      const t0 = performance.now();
      telon.setAttribute('visible', true);
      if (opacidadDestino > 0 && window.HudPuntajeVR) {
        window.HudPuntajeVR.setVisible(false);
      }

      const intervalo = setInterval(() => {
        const p = Math.min(1, (performance.now() - t0) / duracionMs);
        const valor = inicio + (opacidadDestino - inicio) * p;
        telon.setAttribute('material', 'opacity', valor);

        if (p >= 1) {
          clearInterval(intervalo);
          if (opacidadDestino === 0) {
            telon.setAttribute('visible', false);
            if (window.HudPuntajeVR) window.HudPuntajeVR.setVisible(true);
          }
          resolve();
        }
      }, 16);
    });
  },

  plantillaEnConstruccion: function (titulo, colorTema) {
    return `
      <a-sky color="#0b1120"></a-sky>
      <a-plane position="0 0 0" rotation="-90 0 0" width="7" height="11"
               textura-cuadricula="fondo: #111827; linea: #334155; repX: 12; repY: 18"></a-plane>
      <a-plane position="0 3.05 0" rotation="90 0 0" width="7" height="11" color="#0f172a"></a-plane>
      <a-box position="0 1.525 -5.5" width="7" height="3.05" depth="0.12" color="#1e293b"></a-box>
      <a-box position="0 1.525 5.5" width="7" height="3.05" depth="0.12" color="#1e293b"></a-box>
      <a-box position="-3.5 1.525 0" width="0.12" height="3.05" depth="11" color="#1e293b"></a-box>
      <a-box position="3.5 1.525 0" width="0.12" height="3.05" depth="11" color="#1e293b"></a-box>

      <a-box class="solido" position="0 0.45 -1.4" width="1.8" height="0.9" depth="0.8" color="#334155"></a-box>
      <a-box position="0 1.65 -1.4" width="2.5" height="1.05" depth="0.06" color="${colorTema || '#334155'}">
        <a-text value="${titulo || 'AREA EN DESARROLLO'}" align="center" color="#ffffff" position="0 0.18 0.04" width="2.8"></a-text>
        <a-text value="Archivo pendiente en la carpeta escenas/" align="center" color="#e2e8f0" position="0 -0.14 0.04" width="2.0"></a-text>
      </a-box>

      <a-box class="interactuable" boton-hover position="1.8 1.45 -1.4" width="0.9" height="0.32" depth="0.06" color="#dc2626"
             ir-a-escena="archivo: escenas/lobby.html; colorLuz: #ffffff; intensidadLuz: 0.82; intensidadDir: 0.52; spawnX: 0; spawnZ: 1.45">
        <a-text value="Volver al Lobby" align="center" color="#ffffff" position="0 0 0.04" width="1.8"></a-text>
      </a-box>
    `;
  },

  cargarEscena: async function (archivo, opciones = {}) {
    if (this.enTransicion) return;
    this.enTransicion = true;

    try {
      if (!opciones.inmediato) {
        this.reproducirSonido('teletransporte');
        await this.animarTelon(1, 260);
      }

      if (this.timerAlerta) {
        clearInterval(this.timerAlerta);
        this.timerAlerta = null;
      }
      if (window.RetoSoftware) {
        window.RetoSoftware.limpiar();
      }
      window.MarcadorLobbyComp = null;

      let html = '';
      try {
        const resp = await fetch(`./${archivo}?v=${Date.now()}`);
        if (!resp.ok) throw new Error('Archivo no encontrado');
        html = await resp.text();
      } catch (err) {
        html = this.plantillaEnConstruccion(opciones.titulo, opciones.colorTema);
      }

      const contenedor = document.querySelector('#contenedor-escena');
      contenedor.innerHTML = html;

      const esLobby = archivo.includes('lobby');
      const esSoftware = archivo.includes('software');

      if (window.HudPuntajeVR) {
        window.HudPuntajeVR.escenaActual = esSoftware ? 'software' : 'lobby';
        window.HudPuntajeVR.inicializar();
        window.HudPuntajeVR.actualizar('normal');
      }

      const luz = document.querySelector('#luz-ambiente');
      if (luz) {
        luz.setAttribute('color', opciones.colorLuz || '#ffffff');
        luz.setAttribute(
          'intensity',
          opciones.intensidadLuz !== undefined ? opciones.intensidadLuz : (esLobby ? 0.82 : 0.72)
        );
      }
      const luzDir = document.querySelector('#luz-dir');
      if (luzDir) {
        luzDir.setAttribute(
          'intensity',
          opciones.intensidadDir !== undefined ? opciones.intensidadDir : 0.52
        );
      }

      const rig = document.querySelector('#rig');
      if (rig) {
        rig.object3D.position.set(
          opciones.spawnX !== undefined ? opciones.spawnX : 0,
          0,
          opciones.spawnZ !== undefined ? opciones.spawnZ : (esSoftware ? 1.15 : 1.45)
        );
      }

      this.recalcularColisiones();
      this.refrescarRaycasters();

      if (!opciones.inmediato) {
        await new Promise((r) => setTimeout(r, 120));
        await this.animarTelon(0, 300);
      } else if (window.HudPuntajeVR) {
        window.HudPuntajeVR.setVisible(true);
      }
    } finally {
      this.enTransicion = false;
    }
  }
};

// ================= CONTROLADOR DE SOFTWARE: 10 NIVELES (2 FASES) + VIDAS POR SECCION =================
window.RetoSoftware = {
  pantallaComp: null,
  estacionComp: null,
  nivelActual: 0,
  faseActual: 1,
  puntaje: 0,
  puntajeInicioSeccion: 0,
  vidasMaxSeccion: 3,
  vidasSeccion: 3,
  intentosNivel: 0,
  ultimoPuntosGanados: 0,
  bloqueado: false,
  completado: false,
  mostrandoFelicidades: false,
  mostrandoColapso: false,
  mensajeFelicidades: '',
  respuestaMostrada: '',
  mensajeConsola: 'PASO 1: Mira el cuadro AMARILLO [ ? ]   |   PASO 2: Pulsa A, B o C en la consola frente a ti',
  timerSiguiente: null,
  coloresBotones: ['#ea580c', '#9333ea', '#2563eb'],
  letras: ['A', 'B', 'C'],

  niveles: [
    // ===== FASE 1: PREGUNTAS 1 A 5 (OPCION MULTIPLE EN MESA CENTRAL) =====
    {
      fase: 1,
      tipo: 'diagrama',
      titulo: 'NIVEL 1 DE 10  •  DIAGRAMA DE FLUJO (LUZ AUTOMÁTICA)',
      consigna: 'El sensor detecta que el cuarto ESTÁ OSCURO. ¿Qué debe ir en el cuadro AMARILLO?',
      pista: 'Sigue la flecha verde del "SÍ": si el cuarto está oscuro, necesitamos iluminarlo encendiendo la luz.',
      opciones: [
        {
          textoPantalla: 'Encender la luz',
          textoBoton: 'A) Encender la luz',
          valor: 'Encender la luz',
          correcto: true,
          ok: 'Si el cuarto está oscuro, el sistema enciende la luz automáticamente.'
        },
        {
          textoPantalla: 'Apagar el Wi-Fi',
          textoBoton: 'B) Apagar el Wi-Fi',
          valor: 'Apagar el Wi-Fi',
          correcto: false,
          error: 'ERROR 404: Apagar el Wi-Fi no ilumina el cuarto. Mira la pantalla de PISTA a tu derecha.'
        },
        {
          textoPantalla: 'Cerrar la ventana',
          textoBoton: 'C) Cerrar la ventana',
          valor: 'Cerrar la ventana',
          correcto: false,
          error: 'ERROR 404: Cerrar la ventana no enciende la luz. Mira la pantalla de PISTA a tu derecha.'
        }
      ]
    },
    {
      fase: 1,
      tipo: 'bloques-if',
      titulo: 'NIVEL 2 DE 10  •  REGLA "SI" (IF)  —  BATERÍA DEL CELULAR',
      consigna: 'Completa la acción: SI la batería baja de 20%, ¿qué debe hacer el celular?',
      pista: 'Cuando queda poca batería (< 20%), el sistema debe alertar al usuario para que conecte el cargador.',
      opciones: [
        {
          textoPantalla: 'Subir brillo al 100%',
          textoBoton: 'A) Subir brillo 100%',
          valor: 'Subir brillo al 100%',
          correcto: false,
          error: 'ERROR 500: Subir el brillo gastaría la batería aún más rápido. Revisa la PISTA.'
        },
        {
          textoPantalla: 'Avisar "Batería baja"',
          textoBoton: 'B) Avisar Bateria baja',
          valor: 'Avisar "Batería baja"',
          correcto: true,
          ok: 'Así funciona un "SI (if)": cuando la condición se cumple, ejecuta la acción.'
        },
        {
          textoPantalla: 'Borrar las fotos',
          textoBoton: 'C) Borrar las fotos',
          valor: 'Borrar las fotos',
          correcto: false,
          error: 'ERROR 403: No debemos borrar archivos del usuario por batería baja. Revisa la PISTA.'
        }
      ]
    },
    {
      fase: 1,
      tipo: 'bloques-ifelse',
      titulo: 'NIVEL 3 DE 10  •  REGLA "SI / SINO" (IF / ELSE)  —  PUERTA CON CLAVE',
      consigna: 'Si la clave NO es correcta, debe pasar lo de abajo. ¿Qué palabra falta en el cuadro AMARILLO?',
      pista: 'En programación, la palabra clave que define el camino alternativo cuando el "SI" falla es "SINO (else)".',
      opciones: [
        {
          textoPantalla: 'SINO (else)',
          textoBoton: 'A) SINO (else)',
          valor: 'SINO (else)',
          correcto: true,
          ok: '"SINO (else)" indica exactamente qué hacer cuando la condición NO se cumple.'
        },
        {
          textoPantalla: 'INICIO',
          textoBoton: 'B) INICIO',
          valor: 'INICIO',
          correcto: false,
          error: 'ERROR 404: "INICIO" solo va al principio del programa. Mira la pantalla de PISTA.'
        },
        {
          textoPantalla: 'APAGAR',
          textoBoton: 'C) APAGAR',
          valor: 'APAGAR',
          correcto: false,
          error: 'ERROR 500: "APAGAR" no sirve para elegir el camino alternativo. Mira la PISTA.'
        }
      ]
    },
    {
      fase: 1,
      tipo: 'bloques-bucle',
      titulo: 'NIVEL 4 DE 10  •  BUCLE "REPETIR" (FOR)  —  RIEGO AUTOMÁTICO',
      consigna: 'El robot debe regar 5 plantas seguidas sin copiar el código 5 veces. ¿Qué bloque va arriba?',
      pista: 'Busca la instrucción que permite repetir la misma acción exactamente 5 veces en un ciclo.',
      opciones: [
        {
          textoPantalla: 'DETENER (stop)',
          textoBoton: 'A) DETENER (stop)',
          valor: 'DETENER (stop)',
          correcto: false,
          error: 'ERROR 403: "DETENER" frenaría al robot antes de regar. Mira la pantalla de PISTA.'
        },
        {
          textoPantalla: 'REPETIR 5 veces',
          textoBoton: 'B) REPETIR 5 veces',
          valor: 'REPETIR 5 veces',
          correcto: true,
          ok: 'Un bucle REPETIR (for) ejecuta la misma acción varias veces automáticamente.'
        },
        {
          textoPantalla: 'BORRAR planta',
          textoBoton: 'C) BORRAR planta',
          valor: 'BORRAR planta',
          correcto: false,
          error: 'ERROR 404: No queremos borrar nada, sino repetir el riego. Revisa la PISTA.'
        }
      ]
    },
    {
      fase: 1,
      tipo: 'bloques-variable',
      titulo: 'NIVEL 5 DE 10  •  VARIABLES  —  PUNTAJE DEL VIDEOJUEGO',
      consigna: 'El jugador tiene 10 puntos y atrapa una moneda de +5. ¿Cuánto vale la variable "puntos" ahora?',
      pista: 'La instrucción "puntos = puntos + 5" suma 5 al valor anterior (10). Calcula 10 + 5.',
      opciones: [
        {
          textoPantalla: 'puntos = 5',
          textoBoton: 'A) puntos = 5',
          valor: 'puntos = 5',
          correcto: false,
          error: 'ERROR 500: 5 es solo la moneda; súmala a los 10 puntos iniciales. Mira la PISTA.'
        },
        {
          textoPantalla: 'puntos = 10',
          textoBoton: 'B) puntos = 10',
          valor: 'puntos = 10',
          correcto: false,
          error: 'ERROR 404: Si sigue en 10, no se sumó la moneda nueva. Mira la PISTA.'
        },
        {
          textoPantalla: 'puntos = 15',
          textoBoton: 'C) puntos = 15',
          valor: 'puntos = 15',
          correcto: true,
          ok: '¡FASE 1 COMPLETADA! Ahora la mesa desaparecerá para programar con bloques de código.'
        }
      ]
    },

    // ===== FASE 2: PREGUNTAS 6 A 10 (ARRASTRAR PALABRAS CLAVE + COMPILAR) =====
    {
      fase: 2,
      tipo: 'codigo',
      titulo: 'NIVEL 6 DE 10  •  CÓDIGO CONDICIONAL (SEMÁFORO)',
      consigna: 'Mueve las palabras clave a los espacios [ ? ] y pulsa COMPILAR para validar.',
      pista: 'Coloca "if" al inicio para evaluar si la luz es verde, y "else" para el camino contrario (detener el auto).',
      bloques: ['if', 'else', 'while', 'print'],
      esperado: ['if', 'else'],
      lineas: [
        [{ slot: 0 }, { txt: ' (luz == "verde") {' }],
        [{ txt: '    avanzarAuto();' }],
        [{ txt: '} ' }, { slot: 1 }, { txt: ' {' }],
        [{ txt: '    detenerAuto();' }],
        [{ txt: '}' }]
      ],
      ok: '¡Excelente! "if" evalúa la condición y "else" ejecuta la alternativa cuando no se cumple.'
    },
    {
      fase: 2,
      tipo: 'codigo',
      titulo: 'NIVEL 7 DE 10  •  BUCLE FOR Y SALIDA EN PANTALLA',
      consigna: 'Completa el ciclo que cuenta del 1 al 5 e imprime cada número. Luego pulsa COMPILAR.',
      pista: 'Un ciclo con contador (i = 1; i <= 5; i++) comienza con "for", y "print" muestra el valor en pantalla.',
      bloques: ['for', 'print', 'else', 'return'],
      esperado: ['for', 'print'],
      lineas: [
        [{ slot: 0 }, { txt: ' (int i = 1; i <= 5; i++) {' }],
        [{ txt: '    ' }, { slot: 1 }, { txt: '(i);' }],
        [{ txt: '}' }]
      ],
      ok: '¡Compilación exitosa! El bucle "for" repite 5 veces e imprime cada número con "print".'
    },
    {
      fase: 2,
      tipo: 'codigo',
      titulo: 'NIVEL 8 DE 10  •  BUCLE WHILE Y DETENCIÓN DE ALARMA',
      consigna: 'Repite mientras la alarma esté activa y sal del bucle al pulsar el botón. Luego pulsa COMPILAR.',
      pista: 'Usa "while" (mientras) arriba para mantener el ciclo activo, y "break" adentro para romperlo al apagar.',
      bloques: ['while', 'break', 'int', 'else'],
      esperado: ['while', 'break'],
      lineas: [
        [{ slot: 0 }, { txt: ' (alarmaActiva == true) {' }],
        [{ txt: '    if (botonApagar) {' }],
        [{ txt: '        ' }, { slot: 1 }, { txt: ';' }],
        [{ txt: '    }' }],
        [{ txt: '}' }]
      ],
      ok: '¡Muy bien! "while" mantiene el ciclo corriendo y "break" lo detiene de inmediato.'
    },
    {
      fase: 2,
      tipo: 'codigo',
      titulo: 'NIVEL 9 DE 10  •  FUNCIONES Y RETORNO DE RESULTADOS',
      consigna: 'Declara la función sumar(a, b) y devuelve el total calculado. Luego pulsa COMPILAR.',
      pista: 'Para crear una función usa "function" en la primera línea, y usa "return" al final para devolver el total.',
      bloques: ['function', 'return', 'for', 'if'],
      esperado: ['function', 'return'],
      lineas: [
        [{ slot: 0 }, { txt: ' sumar(a, b) {' }],
        [{ txt: '    let total = a + b;' }],
        [{ txt: '    ' }, { slot: 1 }, { txt: ' total;' }],
        [{ txt: '}' }]
      ],
      ok: '¡Perfecto! "function" crea un bloque reutilizable y "return" entrega el resultado.'
    },
    {
      fase: 2,
      tipo: 'codigo',
      titulo: 'NIVEL 10 DE 10  •  CLIMATIZADOR INTELIGENTE (FINAL)',
      consigna: 'Evalúa si hace calor (> 30°C) y, si no, evalúa si hace frío (< 15°C). Luego pulsa COMPILAR.',
      pista: 'La primera condición siempre usa "if", y para evaluar una segunda condición distinta se usa "else if".',
      bloques: ['if', 'else if', 'break', 'return'],
      esperado: ['if', 'else if'],
      lineas: [
        [{ slot: 0 }, { txt: ' (temp > 30) {' }],
        [{ txt: '    encenderAire();' }],
        [{ txt: '} ' }, { slot: 1 }, { txt: ' (temp < 15) {' }],
        [{ txt: '    encenderCalefaccion();' }],
        [{ txt: '}' }]
      ],
      ok: '¡COMPILACIÓN FINAL PERFECTA! Dominaste lógica visual y palabras clave de programación.'
    }
  ],

  obtenerPistaActual: function () {
    const nivel = this.niveles[this.nivelActual];
    return nivel ? nivel.pista : 'Revisa la pregunta con calma y vuelve a intentarlo.';
  },

  limpiar: function () {
    if (this.timerSiguiente) {
      clearTimeout(this.timerSiguiente);
      this.timerSiguiente = null;
    }
    this.pantallaComp = null;
    this.estacionComp = null;
  },

  iniciar: function (componentePantalla) {
    this.pantallaComp = componentePantalla;
    this.reiniciar();
  },

  registrarEstacion: function (componenteEstacion) {
    this.estacionComp = componenteEstacion;
    if (this.faseActual === 2) {
      this.estacionComp.cargarNivelCodigo(this.niveles[this.nivelActual]);
    }
  },

  reiniciar: function () {
    if (window.MotorVR.timerAlerta) {
      clearInterval(window.MotorVR.timerAlerta);
      window.MotorVR.timerAlerta = null;
    }
    if (this.timerSiguiente) {
      clearTimeout(this.timerSiguiente);
      this.timerSiguiente = null;
    }
    this.nivelActual = 0;
    this.faseActual = 1;
    this.puntaje = 0;
    this.puntajeInicioSeccion = 0;
    this.vidasSeccion = this.vidasMaxSeccion;
    this.intentosNivel = 0;
    this.ultimoPuntosGanados = 0;
    this.bloqueado = false;
    this.completado = false;
    this.mostrandoFelicidades = false;
    this.mostrandoColapso = false;
    this.mensajeFelicidades = '';

    if (this.estacionComp) {
      this.estacionComp.mostrarFase(1, true);
    }
    this.cargarNivel(0);
  },

  cargarNivel: function (indice) {
    this.nivelActual = indice;
    const nivel = this.niveles[indice];
    const cambioFase = this.faseActual !== nivel.fase;
    this.faseActual = nivel.fase;

    if (cambioFase && nivel.fase === 2) {
      this.puntajeInicioSeccion = this.puntaje;
      this.vidasSeccion = this.vidasMaxSeccion;
    }

    this.intentosNivel = 0;
    this.ultimoPuntosGanados = 0;
    this.bloqueado = false;
    this.completado = false;
    this.mostrandoFelicidades = false;
    this.mostrandoColapso = false;
    this.mensajeFelicidades = '';
    this.respuestaMostrada = '';

    if (nivel.fase === 1) {
      this.mensajeConsola = 'PASO 1: Mira el cuadro AMARILLO [ ? ]   |   PASO 2: Pulsa A, B o C en la consola';
      const aplicarBotones = () => {
        nivel.opciones.forEach((op, idx) => {
          const lbl = document.querySelector('#lbl-opt-' + idx);
          if (lbl) lbl.setAttribute('value', op.textoBoton);
          const btn = document.querySelector('#btn-opt-' + idx);
          if (btn) btn.setAttribute('color', this.coloresBotones[idx]);
        });
      };
      aplicarBotones();
      setTimeout(aplicarBotones, 150);
    } else {
      this.mensajeConsola = 'Arrastra las palabras clave a los espacios [ ? ] y pulsa COMPILAR';
      if (this.estacionComp) {
        if (cambioFase) {
          this.estacionComp.mostrarFase(2, false);
        }
        this.estacionComp.cargarNivelCodigo(nivel);
      }
    }

    window.MotorVR.aplicarEstadoSala('normal');
  },

  activarAlarmaError: function () {
    if (window.MotorVR.timerAlerta) {
      clearInterval(window.MotorVR.timerAlerta);
      window.MotorVR.timerAlerta = null;
    }
    let encendido = true;
    window.MotorVR.aplicarEstadoSala('errorOn');
    window.MotorVR.timerAlerta = setInterval(() => {
      encendido = !encendido;
      window.MotorVR.aplicarEstadoSala(encendido ? 'errorOn' : 'errorOff');
    }, 420);
  },

  dispararColapsoSeccion: function () {
    if (this.timerSiguiente) {
      clearTimeout(this.timerSiguiente);
      this.timerSiguiente = null;
    }

    this.bloqueado = true;
    this.mostrandoFelicidades = false;
    this.mostrandoColapso = true;
    this.puntaje = this.puntajeInicioSeccion;

    if (this.faseActual === 2 && this.estacionComp) {
      this.estacionComp.ocultarBloquesFlotantes(true);
    }

    const nivelReinicio = this.faseActual === 1 ? 0 : 5;
    this.mensajeConsola = '⚠  SIN VIDAS EN LA FASE ' + this.faseActual + ': Reiniciando sección desde el Nivel ' + (nivelReinicio + 1) + '...';

    window.MotorVR.reproducirSonido('colapso');
    this.activarAlarmaError();

    this.timerSiguiente = setTimeout(() => {
      if (window.MotorVR.timerAlerta) {
        clearInterval(window.MotorVR.timerAlerta);
        window.MotorVR.timerAlerta = null;
      }
      this.vidasSeccion = this.vidasMaxSeccion;
      this.mostrandoColapso = false;
      if (this.pantallaComp || this.estacionComp) {
        this.cargarNivel(nivelReinicio);
      }
    }, 3400);
  },

  registrarFallo: function (textoError) {
    this.intentosNivel++;
    this.vidasSeccion = Math.max(0, this.vidasSeccion - 1);
    this.mostrandoFelicidades = false;

    if (this.vidasSeccion <= 0) {
      this.dispararColapsoSeccion();
      return true;
    }

    const avisoVidas = this.vidasSeccion === 1
      ? '  [¡ÚLTIMA VIDA EN ESTA SECCIÓN!]'
      : '  [Vidas restantes en esta sección: ' + this.vidasSeccion + ']';
    this.mensajeConsola = textoError + avisoVidas;
    window.MotorVR.reproducirSonido('error');
    this.activarAlarmaError();
    return false;
  },

  registrarAcierto: function (textoOk) {
    if (window.MotorVR.timerAlerta) {
      clearInterval(window.MotorVR.timerAlerta);
      window.MotorVR.timerAlerta = null;
    }

    if (this.faseActual === 2 && this.estacionComp) {
      this.estacionComp.ocultarBloquesFlotantes(true);
    }

    const pts = this.intentosNivel === 0 ? 100 : (this.intentosNivel === 1 ? 50 : 20);
    this.puntaje += pts;
    this.ultimoPuntosGanados = pts;
    this.bloqueado = true;
    this.mostrandoColapso = false;
    this.mostrandoFelicidades = true;
    this.mensajeFelicidades = textoOk;

    const esUltimo = this.nivelActual >= this.niveles.length - 1;
    window.SistemaPuntaje.guardarSala('software', this.puntaje, 1000, esUltimo);
    window.MotorVR.reproducirSonido('exito');

    if (!esUltimo) {
      const siguiente = this.nivelActual + 1;
      const cambiaAFase2 = this.niveles[siguiente].fase === 2 && this.faseActual === 1;
      this.mensajeConsola = cambiaAFase2
        ? '★ ¡FELICIDADES! (+' + pts + ' pts)  Ocultando mesa central y abriendo Módulo de Código...'
        : '★ ¡FELICIDADES! (+' + pts + ' pts)  Cargando Nivel ' + (siguiente + 1) + ' de 10...';

      window.MotorVR.aplicarEstadoSala('exito');
      this.timerSiguiente = setTimeout(() => {
        if (this.pantallaComp || this.estacionComp) {
          this.cargarNivel(siguiente);
        }
      }, cambiaAFase2 ? 2900 : 2500);
    } else {
      this.completado = true;
      const medalla = window.SistemaPuntaje.calcularMedalla(this.puntaje, 1000, true);
      this.mensajeConsola = '★ ¡RETO COMPLETADO! Puntaje: ' + this.puntaje + ' / 1000  •  Medalla: ' + medalla;
      window.MotorVR.aplicarEstadoSala('exito');
    }
  },

  evaluar: function (indiceOpcion) {
    if (this.faseActual !== 1 || this.bloqueado || this.completado) return;

    const nivel = this.niveles[this.nivelActual];
    const elegida = nivel.opciones[indiceOpcion];
    const btn = document.querySelector('#btn-opt-' + indiceOpcion);

    if (elegida.correcto) {
      this.respuestaMostrada = elegida.valor;
      if (btn) btn.setAttribute('color', '#16a34a');
      this.registrarAcierto(elegida.ok);
    } else {
      if (btn) {
        btn.setAttribute('color', '#dc2626');
        setTimeout(() => {
          if (!this.bloqueado && !this.completado && btn) {
            btn.setAttribute('color', this.coloresBotones[indiceOpcion]);
          }
        }, 1200);
      }
      this.respuestaMostrada = '';
      this.registrarFallo(elegida.error);
    }
  },

  compilarCodigo: function (valoresEnSlots) {
    if (this.faseActual !== 2 || this.bloqueado || this.completado) return { ok: false, incompleto: true };

    const nivel = this.niveles[this.nivelActual];
    const incompleto = valoresEnSlots.some((v) => !v);
    if (incompleto) {
      this.mensajeConsola = 'AVISO: Coloca una palabra clave en cada espacio [ ? ] antes de pulsar COMPILAR.';
      if (this.estacionComp) this.estacionComp.dibujarTablero('normal');
      return { ok: false, incompleto: true };
    }

    const resultados = nivel.esperado.map((esp, idx) => valoresEnSlots[idx] === esp);
    const todoBien = resultados.every(Boolean);

    if (todoBien) {
      this.registrarAcierto(nivel.ok);
      return { ok: true, resultados };
    } else {
      const colapso = this.registrarFallo('ERROR DE COMPILACIÓN: Revisa los huecos en rojo y mira la PISTA.');
      return { ok: false, incompleto: false, colapso, resultados };
    }
  },

  rectRedondeado: function (ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  },

  dibujarFlecha: function (ctx, x1, y1, x2, y2, color) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const ang = Math.atan2(y2 - y1, x2 - x1);
    const tam = 15;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - tam * Math.cos(ang - 0.45), y2 - tam * Math.sin(ang - 0.45));
    ctx.lineTo(x2 - tam * Math.cos(ang + 0.45), y2 - tam * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
  },

  dibujarPantalla: function (estado) {
    if (!this.pantallaComp || this.faseActual !== 1) return;
    const ctx = this.pantallaComp.ctx;
    const W = 1920;
    const H = 700;

    const paletas = {
      normal: {
        fondo: '#061322', panel: '#0a1f36', borde: '#38d9f5',
        headerBg: '#0c3554', tituloColor: '#7dd3fc',
        barraFondo: '#082540', barraTexto: '#fde047'
      },
      errorOn: {
        fondo: '#2a0606', panel: '#420a0a', borde: '#ff3b3b',
        headerBg: '#7f1d1d', tituloColor: '#fecaca',
        barraFondo: '#991b1b', barraTexto: '#ffffff'
      },
      errorOff: {
        fondo: '#170404', panel: '#240707', borde: '#991b1b',
        headerBg: '#450a0a', tituloColor: '#fca5a5',
        barraFondo: '#450a0a', barraTexto: '#fecaca'
      },
      exito: {
        fondo: '#052212', panel: '#08361c', borde: '#4ade80',
        headerBg: '#14532d', tituloColor: '#bbf7d0',
        barraFondo: '#166534', barraTexto: '#ffffff'
      }
    };

    const p = paletas[estado] || paletas.normal;
    const nivel = this.niveles[this.nivelActual];

    ctx.fillStyle = p.fondo;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, W - 16, H - 16);

    ctx.fillStyle = p.headerBg;
    ctx.fillRect(14, 14, W - 28, 66);

    ctx.fillStyle = p.tituloColor;
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(nivel.titulo, 32, 56);

    for (let v = 0; v < this.vidasMaxSeccion; v++) {
      window.HudPuntajeVR.dibujarCorazon(ctx, 1005 + v * 42, 49, 17, v < this.vidasSeccion);
    }

    this.rectRedondeado(ctx, 1140, 22, 270, 50, 12);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 25px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PTS: ' + this.puntaje + ' / 1000', 1275, 56);

    for (let i = 0; i < 10; i++) {
      const cx = 1455 + i * 46;
      ctx.beginPath();
      ctx.arc(cx, 47, 15, 0, Math.PI * 2);
      if (i < this.nivelActual || (i === this.nivelActual && this.mostrandoFelicidades)) {
        ctx.fillStyle = '#22c55e';
        ctx.fill();
      } else if (i === this.nivelActual) {
        ctx.fillStyle = '#facc15';
        ctx.fill();
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fill();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.fillStyle = (i === this.nivelActual && !this.mostrandoFelicidades) ? '#000000' : '#ffffff';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), cx, 53);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(nivel.consigna, W / 2, 126);

    this.rectRedondeado(ctx, 36, 148, 1284, 456, 18);
    ctx.fillStyle = p.panel;
    ctx.fill();
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 4;
    ctx.stroke();

    if (nivel.tipo === 'diagrama') {
      this.dibujarDiagramaFlujo(ctx);
    } else if (nivel.tipo === 'bloques-if') {
      this.dibujarBloquesIf(ctx);
    } else if (nivel.tipo === 'bloques-ifelse') {
      this.dibujarBloquesIfElse(ctx);
    } else if (nivel.tipo === 'bloques-bucle') {
      this.dibujarBloquesBucle(ctx);
    } else {
      this.dibujarBloquesVariable(ctx);
    }

    this.rectRedondeado(ctx, 1352, 148, 532, 456, 18);
    ctx.fillStyle = p.panel;
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OPCIONES PARA EL [ ? ]', 1618, 194);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '21px sans-serif';
    ctx.fillText('Pulsa el botón del mismo color en la consola', 1618, 224);

    nivel.opciones.forEach((op, idx) => {
      const y = 250 + idx * 112;
      const color = this.coloresBotones[idx];

      this.rectRedondeado(ctx, 1380, y, 476, 88, 14);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(1426, y + 44, 26, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.fillStyle = color;
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.letras[idx], 1426, y + 54);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(op.textoPantalla, 1470, y + 54);
    });

    this.rectRedondeado(ctx, 36, 618, W - 72, 62, 12);
    ctx.fillStyle = p.barraFondo;
    ctx.fill();
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = p.barraTexto;
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.mensajeConsola, W / 2, 658);

    if (this.mostrandoColapso) {
      this.dibujarCartelColapso(ctx, W, H);
    } else if (this.mostrandoFelicidades) {
      this.dibujarCartelFelicidades(ctx, W, H);
    }

    this.pantallaComp.tex.needsUpdate = true;
  },

  dibujarCartelColapso: function (ctx, W, H) {
    ctx.fillStyle = 'rgba(30, 4, 4, 0.90)';
    ctx.fillRect(14, 82, W - 28, H - 96);

    const cardW = Math.min(1420, W - 120);
    const cardH = Math.min(460, H - 180);
    const cardX = (W - cardW) / 2;
    const cardY = (H - cardH) / 2 + 18;

    this.rectRedondeado(ctx, cardX, cardY, cardW, cardH, 28);
    ctx.fillStyle = '#7f1d1d';
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 10;
    ctx.stroke();

    const badgeW = Math.min(820, cardW - 120);
    this.rectRedondeado(ctx, (W - badgeW) / 2, cardY + 26, badgeW, 54, 27);
    ctx.fillStyle = '#facc15';
    ctx.fill();

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠   0 VIDAS RESTANTES EN LA FASE ' + this.faseActual + '   ⚠', W / 2, cardY + 62);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 74px sans-serif';
    ctx.fillText('¡SISTEMA COLAPSADO!', W / 2, cardY + 174);

    ctx.fillStyle = '#fecaca';
    ctx.font = 'bold 30px sans-serif';
    const nivelInicio = this.faseActual === 1 ? 1 : 6;
    window.MotorVR.dibujarTextoMultilinea(
      ctx,
      'Fallaste 3 veces en esta sección. Debes repetir la Fase ' + this.faseActual + ' desde el Nivel ' + nivelInicio + ' con 3 vidas nuevas.',
      W / 2,
      cardY + 238,
      cardW - 120,
      40
    );

    const pieW = Math.min(860, cardW - 100);
    this.rectRedondeado(ctx, (W - pieW) / 2, cardY + cardH - 96, pieW, 68, 34);
    ctx.fillStyle = '#991b1b';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('↻   REINICIANDO SECCIÓN AL NIVEL ' + nivelInicio + '...', W / 2, cardY + cardH - 51);
  },

  dibujarCartelFelicidades: function (ctx, W, H) {
    ctx.fillStyle = 'rgba(3, 22, 12, 0.86)';
    ctx.fillRect(14, 82, W - 28, H - 96);

    const cardW = Math.min(1420, W - 120);
    const cardH = Math.min(460, H - 180);
    const cardX = (W - cardW) / 2;
    const cardY = (H - cardH) / 2 + 18;

    this.rectRedondeado(ctx, cardX, cardY, cardW, cardH, 28);
    ctx.fillStyle = '#064e3b';
    ctx.fill();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 10;
    ctx.stroke();

    const badgeW = Math.min(760, cardW - 120);
    this.rectRedondeado(ctx, (W - badgeW) / 2, cardY + 26, badgeW, 52, 26);
    ctx.fillStyle = '#15803d';
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      this.completado
        ? '★  LABORATORIO DE SOFTWARE COMPLETADO (10 / 10)  ★'
        : '★  NIVEL ' + (this.nivelActual + 1) + ' SUPERADO  •  +' + this.ultimoPuntosGanados + ' PUNTOS  ★',
      W / 2,
      cardY + 61
    );

    const medalla = window.SistemaPuntaje.calcularMedalla(this.puntaje, 1000, this.completado);

    if (this.completado) {
      // Dibujar la medalla grande obtenida junto al titulo final
      window.MedallasVR.dibujar(ctx, medalla, cardX + 165, cardY + 218, 86);
      window.MedallasVR.dibujar(ctx, medalla, cardX + cardW - 165, cardY + 218, 86);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 80px sans-serif';
    ctx.fillText('¡FELICIDADES!', W / 2, cardY + 172);

    ctx.fillStyle = '#dcfce7';
    ctx.font = 'bold 28px sans-serif';
    window.MotorVR.dibujarTextoMultilinea(
      ctx,
      this.mensajeFelicidades,
      W / 2,
      cardY + 232,
      this.completado ? (cardW - 400) : (cardW - 120),
      38
    );

    const pieW = Math.min(920, cardW - 100);
    this.rectRedondeado(ctx, (W - pieW) / 2, cardY + cardH - 100, pieW, 72, 36);
    ctx.fillStyle = this.completado ? '#ca8a04' : '#16a34a';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    const siguiente = this.nivelActual + 2;
    const textoPie = this.completado
      ? 'PUNTAJE FINAL: ' + this.puntaje + ' / 1000  •  MEDALLA DE ' + medalla
      : (siguiente === 6
        ? '▶  DESPLEGANDO FASE 2: CÓDIGO INTERACTIVO (3 VIDAS NUEVAS)...'
        : '▶  Pasando al Nivel ' + siguiente + ' de 10  •  Total: ' + this.puntaje + ' pts');
    ctx.fillText(textoPie, W / 2, cardY + cardH - 53);
  },

  dibujarDiagramaFlujo: function (ctx) {
    const cx = 678;
    this.rectRedondeado(ctx, cx - 105, 166, 210, 48, 24);
    ctx.fillStyle = '#15803d'; ctx.fill();
    ctx.strokeStyle = '#86efac'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('INICIO', cx, 199);

    this.dibujarFlecha(ctx, cx, 214, cx, 246, '#7dd3fc');

    ctx.beginPath();
    ctx.moveTo(cx, 246); ctx.lineTo(cx + 195, 316); ctx.lineTo(cx, 386); ctx.lineTo(cx - 195, 316);
    ctx.closePath();
    ctx.fillStyle = '#0369a1'; ctx.fill();
    ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 29px sans-serif';
    ctx.fillText('¿ESTÁ OSCURO?', cx, 326);

    ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(cx - 195, 316); ctx.lineTo(295, 316); ctx.stroke();
    this.dibujarFlecha(ctx, 295, 316, 295, 392, '#4ade80');

    this.rectRedondeado(ctx, 355, 290, 74, 42, 10);
    ctx.fillStyle = '#16a34a'; ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 25px sans-serif';
    ctx.fillText('SÍ', 392, 320);

    const acertado = this.respuestaMostrada !== '';
    this.rectRedondeado(ctx, 78, 394, 434, 96, 16);
    ctx.fillStyle = acertado ? '#16a34a' : '#facc15'; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.stroke();

    ctx.fillStyle = acertado ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 31px sans-serif';
    ctx.fillText(acertado ? '✔  ' + this.respuestaMostrada : '?   AQUÍ VA TU RESPUESTA', 295, 444);

    if (!acertado) {
      ctx.fillStyle = '#1e293b'; ctx.font = 'bold 19px sans-serif';
      ctx.fillText('Elige A, B o C en la consola', 295, 474);
    }

    ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(295, 490); ctx.lineTo(295, 558); ctx.stroke();
    this.dibujarFlecha(ctx, 295, 558, cx - 108, 558, '#7dd3fc');

    ctx.strokeStyle = '#f87171'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(cx + 195, 316); ctx.lineTo(1062, 316); ctx.stroke();
    this.dibujarFlecha(ctx, 1062, 316, 1062, 392, '#f87171');

    this.rectRedondeado(ctx, 926, 290, 78, 42, 10);
    ctx.fillStyle = '#dc2626'; ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 25px sans-serif';
    ctx.fillText('NO', 965, 320);

    this.rectRedondeado(ctx, 858, 394, 408, 96, 16);
    ctx.fillStyle = '#1e293b'; ctx.fill();
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#f1f5f9'; ctx.font = 'bold 28px sans-serif';
    ctx.fillText('Dejar la luz apagada', 1062, 452);

    ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(1062, 490); ctx.lineTo(1062, 558); ctx.stroke();
    this.dibujarFlecha(ctx, 1062, 558, cx + 108, 558, '#7dd3fc');

    this.rectRedondeado(ctx, cx - 105, 534, 210, 48, 24);
    ctx.fillStyle = '#15803d'; ctx.fill();
    ctx.strokeStyle = '#86efac'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px sans-serif';
    ctx.fillText('FIN', cx, 567);
  },

  dibujarBloquesIf: function (ctx) {
    const acertado = this.respuestaMostrada !== '';
    ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('PISTA: Un bloque "SI (if)" ejecuta una acción solo cuando la condición es verdadera.', 82, 198);

    this.rectRedondeado(ctx, 82, 224, 1180, 86, 14);
    ctx.fillStyle = '#1d4ed8'; ctx.fill();
    ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 4; ctx.stroke();

    ctx.fillStyle = '#fde047'; ctx.font = 'bold 38px monospace';
    ctx.fillText('SI  (if)', 112, 280);

    this.rectRedondeado(ctx, 315, 238, 430, 58, 12);
    ctx.fillStyle = '#0f172a'; ctx.fill();
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 34px monospace'; ctx.textAlign = 'center';
    ctx.fillText('bateria < 20%', 530, 278);

    ctx.fillStyle = '#e0f2fe'; ctx.font = 'bold 34px monospace'; ctx.textAlign = 'left';
    ctx.fillText('ENTONCES  {', 780, 278);

    this.rectRedondeado(ctx, 165, 336, 860, 108, 16);
    ctx.fillStyle = acertado ? '#16a34a' : '#facc15'; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = acertado ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 36px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(acertado ? '✔   ' + this.respuestaMostrada : '?   AQUÍ VA LA ACCIÓN QUE FALTA', 595, 402);

    if (!acertado) {
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('◄── ELIGE AQUÍ', 1048, 398);
    }

    this.rectRedondeado(ctx, 82, 470, 380, 74, 14);
    ctx.fillStyle = '#1d4ed8'; ctx.fill();
    ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#e0f2fe'; ctx.font = 'bold 34px monospace'; ctx.textAlign = 'left';
    ctx.fillText('}  FIN SI', 118, 518);
  },

  dibujarBloquesIfElse: function (ctx) {
    const acertado = this.respuestaMostrada !== '';
    ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('PISTA: Si la clave SÍ es correcta abre la puerta; necesitamos la palabra para el caso contrario.', 82, 192);

    this.rectRedondeado(ctx, 82, 212, 1180, 68, 12);
    ctx.fillStyle = '#1d4ed8'; ctx.fill();
    ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.font = 'bold 32px monospace';
    ctx.fillText('SI (if)', 110, 256);

    this.rectRedondeado(ctx, 290, 222, 460, 48, 10);
    ctx.fillStyle = '#0f172a'; ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px monospace'; ctx.textAlign = 'center';
    ctx.fillText('clave == correcta', 520, 256);
    ctx.fillStyle = '#e0f2fe'; ctx.textAlign = 'left';
    ctx.fillText('{', 780, 256);

    this.rectRedondeado(ctx, 165, 292, 820, 64, 12);
    ctx.fillStyle = '#15803d'; ctx.fill();
    ctx.strokeStyle = '#86efac'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 29px sans-serif';
    ctx.fillText('✔   Abrir la puerta  ("Bienvenido")', 200, 334);

    this.rectRedondeado(ctx, 82, 372, 760, 82, 14);
    ctx.fillStyle = acertado ? '#16a34a' : '#facc15'; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = acertado ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 34px monospace'; ctx.textAlign = 'center';
    ctx.fillText(acertado ? '}  ' + this.respuestaMostrada + '  {' : '}  [ ? PALABRA QUE FALTA ]  {', 462, 424);

    if (!acertado) {
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('◄── CAMINO CONTRARIO', 870, 422);
    }

    this.rectRedondeado(ctx, 165, 470, 820, 64, 12);
    ctx.fillStyle = '#991b1b'; ctx.fill();
    ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 29px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('✖   Mostrar "Clave incorrecta"', 200, 512);

    ctx.fillStyle = '#93c5fd'; ctx.font = 'bold 34px monospace';
    ctx.fillText('}  FIN', 96, 580);
  },

  dibujarBloquesBucle: function (ctx) {
    const acertado = this.respuestaMostrada !== '';
    ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('PISTA: Un bucle (ciclo) permite repetir una misma acción varias veces sin escribirla de nuevo.', 82, 196);

    this.rectRedondeado(ctx, 86, 224, 830, 92, 16);
    ctx.fillStyle = acertado ? '#16a34a' : '#facc15'; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = acertado ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 36px monospace'; ctx.textAlign = 'center';
    ctx.fillText(acertado ? '✔   ' + this.respuestaMostrada + '   {' : '?   [ BLOQUE QUE FALTA ]   {', 501, 282);

    if (!acertado) {
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('◄── ELIGE AQUÍ', 944, 279);
    }

    this.rectRedondeado(ctx, 170, 344, 746, 102, 14);
    ctx.fillStyle = '#0369a1'; ctx.fill();
    ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 31px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('▶   Regar 1 planta y avanzar a la siguiente', 543, 406);

    this.rectRedondeado(ctx, 86, 474, 460, 74, 14);
    ctx.fillStyle = '#1d4ed8'; ctx.fill();
    ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#e0f2fe'; ctx.font = 'bold 33px monospace'; ctx.textAlign = 'left';
    ctx.fillText('}   FIN DEL CICLO', 120, 522);

    ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(546, 511); ctx.lineTo(1060, 511); ctx.lineTo(1060, 395); ctx.stroke();
    this.dibujarFlecha(ctx, 1060, 395, 926, 395, '#4ade80');

    this.rectRedondeado(ctx, 972, 424, 290, 58, 12);
    ctx.fillStyle = '#14532d'; ctx.fill();
    ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#bbf7d0'; ctx.font = 'bold 23px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('↻  Vuelve a repetir x5', 1117, 461);
  },

  dibujarBloquesVariable: function (ctx) {
    const acertado = this.respuestaMostrada !== '';
    ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('PISTA: Una variable es como una caja con nombre que guarda un dato y puede actualizarse.', 76, 196);

    this.rectRedondeado(ctx, 76, 234, 320, 168, 16);
    ctx.fillStyle = '#1e3a8a'; ctx.fill();
    ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#93c5fd'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('1. VALOR INICIAL', 236, 276);
    this.rectRedondeado(ctx, 106, 298, 260, 74, 12);
    ctx.fillStyle = '#0f172a'; ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 34px monospace';
    ctx.fillText('puntos = 10', 236, 347);

    this.dibujarFlecha(ctx, 404, 318, 464, 318, '#7dd3fc');

    this.rectRedondeado(ctx, 472, 234, 376, 168, 16);
    ctx.fillStyle = '#4338ca'; ctx.fill();
    ctx.strokeStyle = '#a5b4fc'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#e0e7ff'; ctx.font = 'bold 22px sans-serif';
    ctx.fillText('2. ATRAPA MONEDA (+5)', 660, 276);
    this.rectRedondeado(ctx, 496, 298, 328, 74, 12);
    ctx.fillStyle = '#0f172a'; ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.font = 'bold 28px monospace';
    ctx.fillText('puntos = puntos + 5', 660, 345);

    this.dibujarFlecha(ctx, 856, 318, 916, 318, '#4ade80');

    this.rectRedondeado(ctx, 924, 234, 360, 168, 16);
    ctx.fillStyle = acertado ? '#16a34a' : '#facc15'; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = acertado ? '#dcfce7' : '#1e293b'; ctx.font = 'bold 22px sans-serif';
    ctx.fillText('3. NUEVO VALOR', 1104, 276);
    ctx.fillStyle = acertado ? '#ffffff' : '#0f172a'; ctx.font = 'bold 36px monospace';
    ctx.fillText(acertado ? '✔ ' + this.respuestaMostrada : 'puntos = [ ? ]', 1104, 347);

    this.rectRedondeado(ctx, 76, 442, 1208, 102, 16);
    ctx.fillStyle = '#0f172a'; ctx.fill();
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 30px sans-serif';
    ctx.fillText(
      acertado
        ? 'RESULTADO:   10 (inicial)  +  5 (moneda)  =  15 puntos guardados en la variable'
        : 'OPERACIÓN:   10 (lo que tenía)   +   5 (moneda nueva)   =   ¿ ?',
      680,
      504
    );
  }
};

// ================= COMPONENTES A-FRAME =================

// 1. Movimiento con joystick derecho (Quest) + WASD (PC) con colisiones
AFRAME.registerComponent('mover-joystick', {
  init: function () {
    this.ejeX = 0;
    this.ejeY = 0;
    this.teclas = {};
    this.direccion = new THREE.Vector3();
    this.derecha = new THREE.Vector3();
    this.arriba = new THREE.Vector3(0, 1, 0);
    this.quat = new THREE.Quaternion();

    this.el.addEventListener('thumbstickmoved', (evt) => {
      this.ejeX = evt.detail.x;
      this.ejeY = evt.detail.y;
    });
    window.addEventListener('keydown', (e) => { this.teclas[e.code] = true; });
    window.addEventListener('keyup', (e) => { this.teclas[e.code] = false; });
  },

  choca: function (posX, posZ) {
    const lim = window.MotorVR.limitesSala;
    if (posX < lim.minX || posX > lim.maxX || posZ < lim.minZ || posZ > lim.maxZ) {
      return true;
    }
    const radio = 0.30;
    const obs = window.MotorVR.obstaculos;
    for (let i = 0; i < obs.length; i++) {
      const c = obs[i];
      if (posX + radio > c.minX && posX - radio < c.maxX &&
          posZ + radio > c.minZ && posZ - radio < c.maxZ) {
        return true;
      }
    }
    return false;
  },

  tick: function (tiempo, delta) {
    let movX = Math.abs(this.ejeX) > 0.15 ? this.ejeX : 0;
    let movY = Math.abs(this.ejeY) > 0.15 ? this.ejeY : 0;

    if (this.teclas['KeyW'] || this.teclas['ArrowUp']) movY = -1;
    if (this.teclas['KeyS'] || this.teclas['ArrowDown']) movY = 1;
    if (this.teclas['KeyA'] || this.teclas['ArrowLeft']) movX = -1;
    if (this.teclas['KeyD'] || this.teclas['ArrowRight']) movX = 1;

    if (movX === 0 && movY === 0) return;

    const rig = document.querySelector('#rig');
    const cam = document.querySelector('#cam');
    if (!rig || !cam) return;

    const segundos = Math.min(delta / 1000, 0.05);
    const velocidad = 2.1;

    cam.object3D.getWorldQuaternion(this.quat);
    this.direccion.set(0, 0, -1).applyQuaternion(this.quat);
    this.direccion.y = 0;
    if (this.direccion.lengthSq() === 0) return;
    this.direccion.normalize();

    this.derecha.crossVectors(this.direccion, this.arriba).normalize();

    const dx = (this.direccion.x * -movY + this.derecha.x * movX) * velocidad * segundos;
    const dz = (this.direccion.z * -movY + this.derecha.z * movX) * velocidad * segundos;

    const actualX = rig.object3D.position.x;
    const actualZ = rig.object3D.position.z;

    if (!this.choca(actualX + dx, actualZ)) {
      rig.object3D.position.x = actualX + dx;
    }
    if (!this.choca(rig.object3D.position.x, actualZ + dz)) {
      rig.object3D.position.z = actualZ + dz;
    }
  }
});

// 2. Teletransporte a otro archivo de escena
AFRAME.registerComponent('ir-a-escena', {
  schema: {
    archivo: { type: 'string' },
    titulo: { type: 'string', default: '' },
    colorTema: { type: 'color', default: '#334155' },
    colorLuz: { type: 'color', default: '#ffffff' },
    intensidadLuz: { type: 'number', default: 0.82 },
    intensidadDir: { type: 'number', default: 0.52 },
    spawnX: { type: 'number', default: 0 },
    spawnZ: { type: 'number', default: 1.45 }
  },
  init: function () {
    window.MotorVR.registrarAccion(this.el, () => {
      window.MotorVR.cargarEscena(this.data.archivo, {
        titulo: this.data.titulo,
        colorTema: this.data.colorTema,
        colorLuz: this.data.colorLuz,
        intensidadLuz: this.data.intensidadLuz,
        intensidadDir: this.data.intensidadDir,
        spawnX: this.data.spawnX,
        spawnZ: this.data.spawnZ
      });
    });
  }
});

// 3. Efecto visual sutil al apuntar
AFRAME.registerComponent('boton-hover', {
  init: function () {
    this.el.addEventListener('mouseenter', () => {
      this.el.object3D.scale.set(1.04, 1.04, 1.04);
    });
    this.el.addEventListener('mouseleave', () => {
      this.el.object3D.scale.set(1, 1, 1);
    });
  }
});

// 4. Boton COMENZAR del Lobby (hologramas con tick nativo 90Hz)
AFRAME.registerComponent('activar-hologramas', {
  init: function () {
    this.abierto = false;
    this.animando = false;
    this.progreso = 0;
    this.duracionMs = 420;
    this.menu = null;
    this.haz = null;
    this.txt = null;

    window.MotorVR.registrarAccion(this.el, () => {
      this.menu = document.querySelector('#hologramas-menu');
      this.haz = document.querySelector('#haz-holograma');
      this.txt = document.querySelector('#txt-comenzar');
      if (!this.menu) return;

      this.abierto = !this.abierto;
      this.animando = true;
      window.MotorVR.reproducirSonido(this.abierto ? 'holograma' : 'teletransporte');

      const opciones = this.menu.querySelectorAll('.holograma-opcion');
      if (this.abierto) {
        this.menu.setAttribute('visible', true);
        if (this.haz) this.haz.setAttribute('visible', true);
        if (this.txt) this.txt.setAttribute('value', 'OCULTAR');
        opciones.forEach((op) => op.classList.add('interactuable'));
      } else {
        if (this.txt) this.txt.setAttribute('value', 'COMENZAR');
        opciones.forEach((op) => op.classList.remove('interactuable'));
      }
      window.MotorVR.refrescarRaycasters();
    });
  },

  tick: function (tiempo, delta) {
    if (!this.animando || !this.menu) return;

    const paso = Math.min(delta, 50) / this.duracionMs;
    this.progreso = this.abierto
      ? Math.min(1, this.progreso + paso)
      : Math.max(0, this.progreso - paso);

    const ease = 1 - Math.pow(1 - this.progreso, 3);
    const y = 0.95 + (1.54 - 0.95) * ease;
    const s = 0.01 + (1.0 - 0.01) * ease;

    this.menu.object3D.position.y = y;
    this.menu.object3D.scale.set(s, s, s);
    this.menu.object3D.updateMatrixWorld(true);

    if (this.haz) {
      this.haz.object3D.scale.set(s, s, s);
      this.haz.object3D.updateMatrixWorld(true);
    }

    if ((this.abierto && this.progreso >= 1) || (!this.abierto && this.progreso <= 0)) {
      this.animando = false;
      if (this.abierto) {
        this.menu.object3D.position.y = 1.54;
        this.menu.object3D.scale.set(1, 1, 1);
        this.menu.object3D.updateMatrixWorld(true);
        if (this.haz) {
          this.haz.object3D.scale.set(1, 1, 1);
          this.haz.object3D.updateMatrixWorld(true);
        }
      } else {
        this.menu.setAttribute('visible', false);
        if (this.haz) this.haz.setAttribute('visible', false);
      }
      window.MotorVR.refrescarRaycasters();
    }
  }
});

// 5. Tarjeta holografica translucida del Lobby
AFRAME.registerComponent('tarjeta-holograma', {
  schema: {
    numero: { type: 'string', default: '01' },
    titulo: { type: 'string', default: 'SOFTWARE' },
    subtitulo: { type: 'string', default: 'Logica y Codigo' },
    color: { type: 'color', default: '#3b82f6' }
  },
  init: function () {
    const W = 512;
    const H = 640;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const hex = this.data.color;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);

    const rr = window.RetoSoftware.rectRedondeado;

    ctx.clearRect(0, 0, W, H);
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.78)`);
    grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.50)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0.68)`);
    rr(ctx, 14, 14, W - 28, H - 28, 30);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = `rgba(${Math.min(255, r + 60)}, ${Math.min(255, g + 60)}, ${Math.min(255, b + 60)}, 0.96)`;
    ctx.lineWidth = 10;
    ctx.stroke();

    rr(ctx, 26, 26, W - 52, 86, 20);
    ctx.fillStyle = 'rgba(10, 20, 35, 0.44)';
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(this.data.numero, 52, 83);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fillRect(365, 58, 92, 10);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(402, 78, 55, 8);

    rr(ctx, 42, 142, W - 84, 150, 18);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.fillRect(72, 174, 165, 14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.fillRect(72, 204, 340, 10);
    ctx.fillRect(72, 228, 280, 10);
    ctx.fillRect(72, 252, 210, 10);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.data.titulo, W / 2, 376);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(this.data.subtitulo, W / 2, 428);

    rr(ctx, 76, 502, W - 152, 82, 41);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 31px sans-serif';
    ctx.fillText('INGRESAR  >', W / 2, 554);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;

    const aplicar = () => {
      const mesh = this.el.getObject3D('mesh');
      if (!mesh) return;
      mesh.material.map = tex;
      mesh.material.transparent = true;
      mesh.material.opacity = 0.95;
      mesh.material.depthWrite = false;
      mesh.material.side = THREE.DoubleSide;
      mesh.material.needsUpdate = true;
    };
    if (this.el.getObject3D('mesh')) aplicar();
    else this.el.addEventListener('object3dset', aplicar);
  }
});

// 6. Marcador global en la TV de pared del Lobby (con medallas y redibujo en vivo)
AFRAME.registerComponent('marcador-lobby', {
  init: function () {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 640;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    window.MarcadorLobbyComp = this;

    const aplicar = () => {
      const mesh = this.el.getObject3D('mesh');
      if (!mesh) return;
      mesh.material.map = this.tex;
      mesh.material.needsUpdate = true;
      this.redibujar();
    };
    if (this.el.getObject3D('mesh')) aplicar();
    else this.el.addEventListener('object3dset', aplicar);
  },

  redibujar: function () {
    const ctx = this.ctx;
    const W = 1024;
    const H = 640;
    const datos = window.SistemaPuntaje.leer();
    const total = window.SistemaPuntaje.totalGlobal();
    const rr = window.RetoSoftware.rectRedondeado;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, W - 16, H - 16);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(12, 12, W - 24, 86);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MARCADOR DEL LABORATORIO', 36, 67);

    rr(ctx, 690, 26, 298, 56, 14);
    ctx.fillStyle = '#0284c7';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TOTAL: ' + total.suma + ' pts', 839, 64);

    window.SistemaPuntaje.areas.forEach((area, i) => {
      const reg = datos[area.id];
      const y = 122 + i * 96;

      rr(ctx, 34, y, W - 68, 78, 14);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.strokeStyle = area.color;
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = area.color;
      ctx.fillRect(34, y, 16, 78);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(area.nombre, 70, y + 49);

      rr(ctx, 400, y + 26, 230, 26, 13);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      const pct = Math.min(1, (reg.mejor || 0) / area.maximo);
      if (pct > 0) {
        rr(ctx, 400, y + 26, Math.max(26, 230 * pct), 26, 13);
        ctx.fillStyle = area.color;
        ctx.fill();
      }

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'right';
      ctx.fillText((reg.mejor || 0) + ' / ' + area.maximo, 818, y + 49);

      // Medalla grafica (Oro / Plata / Bronce o silueta)
      const med = reg.medalla || '-';
      window.MedallasVR.dibujar(ctx, med, 868, y + 39, 26);

      ctx.fillStyle = med === 'ORO' ? '#fde047' : (med === 'PLATA' ? '#e2e8f0' : (med === 'BRONCE' ? '#fdba74' : '#64748b'));
      ctx.font = 'bold 19px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(med, 902, y + 46);
    });

    this.tex.needsUpdate = true;
  }
});

// 7. Flotacion suave para hologramas
AFRAME.registerComponent('flotacion-suave', {
  schema: {
    amplitud: { type: 'number', default: 0.018 },
    velocidad: { type: 'number', default: 1.6 },
    fase: { type: 'number', default: 0 }
  },
  init: function () {
    this.baseY = this.el.object3D.position.y;
  },
  tick: function (tiempo) {
    const t = tiempo / 1000;
    this.el.object3D.position.y = this.baseY + Math.sin(t * this.data.velocidad + this.data.fase) * this.data.amplitud;
  }
});

// 8. Botones Fase 1, Reiniciar Reto y Reiniciar Puntaje Global
AFRAME.registerComponent('boton-respuesta', {
  schema: { indice: { type: 'number', default: 0 } },
  init: function () {
    window.MotorVR.registrarAccion(this.el, () => {
      window.RetoSoftware.evaluar(this.data.indice);
    });
  }
});

AFRAME.registerComponent('boton-reiniciar', {
  init: function () {
    window.MotorVR.registrarAccion(this.el, () => {
      window.RetoSoftware.reiniciar();
    });
  }
});

AFRAME.registerComponent('boton-reset-puntaje', {
  init: function () {
    window.MotorVR.registrarAccion(this.el, () => {
      window.SistemaPuntaje.reiniciarTodo();
      const txt = this.el.querySelector('a-text');
      const colorOriginal = this.el.getAttribute('color') || '#d97706';
      this.el.setAttribute('color', '#16a34a');
      if (txt) {
        const textoOriginal = txt.getAttribute('value');
        txt.setAttribute('value', 'Puntaje Reiniciado!');
        setTimeout(() => {
          this.el.setAttribute('color', colorOriginal);
          txt.setAttribute('value', textoOriginal);
        }, 1400);
      }
    });
  }
});

// 9. Pantalla gigante panoramica (Fase 1)
AFRAME.registerComponent('pantalla-ejercicio', {
  init: function () {
    const canvas = document.createElement('canvas');
    canvas.width = 1920;
    canvas.height = 700;
    this.ctx = canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;

    const aplicar = () => {
      const mesh = this.el.getObject3D('mesh');
      if (!mesh) return;
      mesh.material.map = this.tex;
      mesh.material.needsUpdate = true;
      window.RetoSoftware.iniciar(this);
    };

    if (this.el.getObject3D('mesh')) aplicar();
    else this.el.addEventListener('object3dset', aplicar);
  }
});

// 10. ESTACION INTERACTIVA DE CODIGO (FASE 2: NIVELES 6 AL 10 + ARRASTRE VR/PC + COMPILAR)
AFRAME.registerComponent('estacion-codigo', {
  init: function () {
    this.tableroW = 2.60;
    this.tableroH = 1.24;
    this.canvasW = 1600;
    this.canvasH = 760;

    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvasW;
    this.canvas.height = this.canvasH;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;

    this.nivel = null;
    this.slotCoords = [];
    this.slotsOcupados = [null, null];
    this.resultadosSlots = [null, null];
    this.bloques = [];

    this.bloqueEnMano = null;
    this.modoToqueRapido = false;
    this.controlActivo = null;
    this.tiempoAgarre = 0;
    this.posInicialAgarre = new THREE.Vector3();
    this.slotCercano = -1;

    this.animandoFase = false;
    this.faseDestino = 1;
    this.progresoFase = 0;

    this.planoMundo = new THREE.Plane();
    this.normalPlano = new THREE.Vector3();
    this.puntoPlano = new THREE.Vector3();
    this.puntoInterseccion = new THREE.Vector3();
    this.puntoLocal = new THREE.Vector3();

    this.panelTablero = this.el.querySelector('#tablero-codigo');
    this.slotEls = [
      this.el.querySelector('#slot-codigo-0'),
      this.el.querySelector('#slot-codigo-1')
    ];

    const aplicarTablero = () => {
      const mesh = this.panelTablero && this.panelTablero.getObject3D('mesh');
      if (!mesh) return;
      mesh.material.map = this.tex;
      mesh.material.needsUpdate = true;
    };
    if (this.panelTablero) {
      if (this.panelTablero.getObject3D('mesh')) aplicarTablero();
      else this.panelTablero.addEventListener('object3dset', aplicarTablero);
    }

    const posCasaX = [-0.88, -0.30, 0.30, 0.88];
    for (let i = 0; i < 4; i++) {
      const el = this.el.querySelector('#bloque-codigo-' + i);
      if (!el) continue;
      const obj = {
        indice: i,
        el: el,
        palabra: '',
        homeX: posCasaX[i],
        homeY: -0.60,
        homeZ: 0.04,
        slotActual: -1
      };
      this.bloques.push(obj);

      el.addEventListener('mousedown', (evt) => {
        if (window.RetoSoftware.faseActual !== 2 || window.RetoSoftware.bloqueado) return;
        if (this.bloqueEnMano && this.modoToqueRapido) return;
        this.agarrarBloque(obj, evt.detail && evt.detail.cursorEl);
      });
    }

    const btnCompilar = this.el.querySelector('#btn-compilar');
    if (btnCompilar) {
      window.MotorVR.registrarAccion(btnCompilar, () => {
        if (window.RetoSoftware.faseActual !== 2 || window.RetoSoftware.bloqueado) return;
        this.cancelarAgarre();
        const valores = this.slotsOcupados.map((b) => (b ? b.palabra : ''));
        const res = window.RetoSoftware.compilarCodigo(valores);
        if (!res.incompleto && !res.ok && !res.colapso && res.resultados) {
          this.resultadosSlots = res.resultados;
          this.actualizarColoresSlots();
          this.dibujarTablero('errorOn');
        }
      });
    }

    const btnLimpiar = this.el.querySelector('#btn-limpiar-codigo');
    if (btnLimpiar) {
      window.MotorVR.registrarAccion(btnLimpiar, () => {
        if (window.RetoSoftware.faseActual !== 2 || window.RetoSoftware.bloqueado) return;
        this.devolverTodosLosBloques();
      });
    }

    this.onSoltarGlobal = () => {
      if (!this.bloqueEnMano) return;
      const dt = performance.now() - this.tiempoAgarre;
      const dist = this.bloqueEnMano.el.object3D.position.distanceTo(this.posInicialAgarre);

      if (!this.modoToqueRapido && dt < 230 && dist < 0.09) {
        this.modoToqueRapido = true;
        return;
      }
      this.soltarBloqueEnDestino();
    };

    this.onToqueColocar = () => {
      if (!this.bloqueEnMano || !this.modoToqueRapido) return;
      if (performance.now() - this.tiempoAgarre < 180) return;
      this.soltarBloqueEnDestino();
    };

    window.addEventListener('mouseup', this.onSoltarGlobal);
    window.addEventListener('mousedown', this.onToqueColocar);

    this.controlesLaser = Array.from(document.querySelectorAll('[laser-controls]'));
    this.controlesLaser.forEach((ctrl) => {
      ctrl.addEventListener('triggerup', this.onSoltarGlobal);
      ctrl.addEventListener('triggerdown', this.onToqueColocar);
    });

    window.RetoSoftware.registrarEstacion(this);
  },

  remove: function () {
    window.removeEventListener('mouseup', this.onSoltarGlobal);
    window.removeEventListener('mousedown', this.onToqueColocar);
    if (this.controlesLaser) {
      this.controlesLaser.forEach((ctrl) => {
        ctrl.removeEventListener('triggerup', this.onSoltarGlobal);
        ctrl.removeEventListener('triggerdown', this.onToqueColocar);
      });
    }
  },

  ocultarBloquesFlotantes: function (ocultar) {
    if (ocultar) {
      this.cancelarAgarre();
    }
    this.bloques.forEach((b) => {
      b.el.setAttribute('visible', !ocultar);
      if (ocultar) {
        b.el.classList.remove('interactuable');
      } else {
        b.el.classList.add('interactuable');
      }
    });
    this.slotEls.forEach((el) => {
      if (el) el.setAttribute('visible', !ocultar);
    });
    window.MotorVR.refrescarRaycasters();
  },

  pintarFichaBloque: function (bloqueObj, texto, resaltado) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 170;
    const ctx = canvas.getContext('2d');
    const rr = window.RetoSoftware.rectRedondeado;

    ctx.fillStyle = resaltado ? '#0ea5e9' : '#1e3a8a';
    rr(ctx, 8, 8, 496, 154, 24);
    ctx.fill();

    ctx.strokeStyle = resaltado ? '#fde047' : '#60a5fa';
    ctx.lineWidth = 10;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 74px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(texto, 256, 108);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const aplicar = () => {
      const mesh = bloqueObj.el.getObject3D('mesh');
      if (!mesh) return;
      mesh.material.map = tex;
      mesh.material.color.set('#ffffff');
      mesh.material.needsUpdate = true;
    };
    if (bloqueObj.el.getObject3D('mesh')) aplicar();
    else bloqueObj.el.addEventListener('object3dset', aplicar);
  },

  agarrarBloque: function (bloqueObj, cursorEl) {
    if (bloqueObj.slotActual !== -1) {
      this.slotsOcupados[bloqueObj.slotActual] = null;
      this.resultadosSlots[bloqueObj.slotActual] = null;
      bloqueObj.slotActual = -1;
      this.actualizarColoresSlots();
    }

    this.bloqueEnMano = bloqueObj;
    this.modoToqueRapido = false;
    this.tiempoAgarre = performance.now();
    this.posInicialAgarre.copy(bloqueObj.el.object3D.position);
    this.controlActivo = cursorEl || document.querySelector('#cursor-mouse') || document.querySelector('a-scene');

    bloqueObj.el.object3D.position.z = 0.11;
    bloqueObj.el.object3D.scale.set(1.08, 1.08, 1.08);
    this.pintarFichaBloque(bloqueObj, bloqueObj.palabra, true);
    window.MotorVR.reproducirSonido('encaje');
  },

  enviarBloqueACasa: function (bloqueObj) {
    if (bloqueObj.slotActual !== -1) {
      this.slotsOcupados[bloqueObj.slotActual] = null;
      bloqueObj.slotActual = -1;
    }
    bloqueObj.el.object3D.position.set(bloqueObj.homeX, bloqueObj.homeY, bloqueObj.homeZ);
    bloqueObj.el.object3D.scale.set(1, 1, 1);
    this.pintarFichaBloque(bloqueObj, bloqueObj.palabra, false);
  },

  cancelarAgarre: function () {
    if (this.bloqueEnMano) {
      this.enviarBloqueACasa(this.bloqueEnMano);
      this.bloqueEnMano = null;
      this.modoToqueRapido = false;
      this.slotCercano = -1;
      this.actualizarColoresSlots();
    }
  },

  soltarBloqueEnDestino: function () {
    const bloque = this.bloqueEnMano;
    if (!bloque) return;

    this.bloqueEnMano = null;
    this.modoToqueRapido = false;
    bloque.el.object3D.scale.set(1, 1, 1);
    this.pintarFichaBloque(bloque, bloque.palabra, false);

    if (this.slotCercano !== -1 && this.slotCoords[this.slotCercano]) {
      const idx = this.slotCercano;
      if (this.slotsOcupados[idx] && this.slotsOcupados[idx] !== bloque) {
        this.enviarBloqueACasa(this.slotsOcupados[idx]);
      }
      this.slotsOcupados[idx] = bloque;
      bloque.slotActual = idx;
      this.resultadosSlots[idx] = null;

      const pos = this.slotCoords[idx];
      bloque.el.object3D.position.set(pos.x, pos.y, 0.045);
      window.MotorVR.reproducirSonido('encaje');
    } else {
      this.enviarBloqueACasa(bloque);
    }

    this.slotCercano = -1;
    this.actualizarColoresSlots();
  },

  devolverTodosLosBloques: function () {
    this.bloqueEnMano = null;
    this.modoToqueRapido = false;
    this.slotsOcupados = [null, null];
    this.resultadosSlots = [null, null];
    this.slotCercano = -1;
    this.bloques.forEach((b) => this.enviarBloqueACasa(b));
    this.actualizarColoresSlots();
    this.dibujarTablero('normal');
  },

  actualizarColoresSlots: function () {
    this.slotEls.forEach((el, idx) => {
      if (!el) return;
      if (this.slotCercano === idx) {
        el.setAttribute('material', 'color: #22c55e; emissive: #4ade80; emissiveIntensity: 0.9; opacity: 0.65; transparent: true');
      } else if (this.resultadosSlots[idx] === true) {
        el.setAttribute('material', 'color: #16a34a; emissive: #22c55e; emissiveIntensity: 0.7; opacity: 0.55; transparent: true');
      } else if (this.resultadosSlots[idx] === false) {
        el.setAttribute('material', 'color: #dc2626; emissive: #ef4444; emissiveIntensity: 0.9; opacity: 0.65; transparent: true');
      } else {
        el.setAttribute('material', 'color: #facc15; emissive: #eab308; emissiveIntensity: 0.4; opacity: 0.28; transparent: true');
      }
    });
  },

  mostrarFase: function (fase, inmediato) {
    const mesa = document.querySelector('#mesa-fase1');
    const pan1 = document.querySelector('#pantalla-principal');
    const botonesFase1 = document.querySelectorAll('.btn-fase1');
    const controlesFase2 = this.el.querySelectorAll('.ctrl-fase2');

    this.faseDestino = fase;

    if (fase === 2) {
      if (mesa) mesa.classList.remove('solido');
      botonesFase1.forEach((b) => b.classList.remove('interactuable'));
      controlesFase2.forEach((c) => c.classList.add('interactuable'));
      this.el.setAttribute('visible', true);
      window.MotorVR.reproducirSonido('holograma');
    } else {
      if (mesa) {
        mesa.setAttribute('visible', true);
        mesa.classList.add('solido');
      }
      if (pan1) pan1.setAttribute('visible', true);
      botonesFase1.forEach((b) => b.classList.add('interactuable'));
      controlesFase2.forEach((c) => c.classList.remove('interactuable'));
      this.ocultarBloquesFlotantes(true);
    }

    if (inmediato) {
      this.animandoFase = false;
      this.progresoFase = fase === 2 ? 1 : 0;
      if (mesa) {
        mesa.object3D.position.y = fase === 2 ? -1.1 : 0;
        mesa.object3D.scale.set(fase === 2 ? 0.01 : 1, fase === 2 ? 0.01 : 1, fase === 2 ? 0.01 : 1);
        mesa.setAttribute('visible', fase === 1);
      }
      if (pan1) pan1.setAttribute('visible', fase === 1);
      this.el.object3D.position.y = fase === 2 ? 1.48 : 0.65;
      this.el.object3D.scale.set(fase === 2 ? 1 : 0.01, fase === 2 ? 1 : 0.01, fase === 2 ? 1 : 0.01);
      this.el.setAttribute('visible', fase === 2);
      window.MotorVR.recalcularColisiones();
      window.MotorVR.refrescarRaycasters();
    } else {
      this.animandoFase = true;
    }
  },

  cargarNivelCodigo: function (nivel) {
    this.nivel = nivel;
    this.bloqueEnMano = null;
    this.modoToqueRapido = false;
    this.slotsOcupados = [null, null];
    this.resultadosSlots = [null, null];
    this.slotCercano = -1;

    this.bloques.forEach((b, idx) => {
      b.palabra = nivel.bloques[idx] || '';
      b.slotActual = -1;
      this.enviarBloqueACasa(b);
    });
    this.ocultarBloquesFlotantes(false);

    this.dibujarTablero('normal');
    this.actualizarColoresSlots();
    window.MotorVR.refrescarRaycasters();
  },

  dibujarTablero: function (estado) {
    if (!this.nivel) return;
    const ctx = this.ctx;
    const W = this.canvasW;
    const H = this.canvasH;
    const rr = window.RetoSoftware.rectRedondeado;

    const paletas = {
      normal: { fondo: '#061322', editor: '#0b1e34', borde: '#38d9f5', head: '#0c3554', barra: '#082540', txtBarra: '#fde047' },
      errorOn: { fondo: '#2a0606', editor: '#3b0a0a', borde: '#ff3b3b', head: '#7f1d1d', barra: '#991b1b', txtBarra: '#ffffff' },
      errorOff: { fondo: '#170404', editor: '#220606', borde: '#991b1b', head: '#450a0a', barra: '#450a0a', txtBarra: '#fecaca' },
      exito: { fondo: '#052212', editor: '#08361c', borde: '#4ade80', head: '#14532d', barra: '#166534', txtBarra: '#ffffff' }
    };
    const p = paletas[estado] || paletas.normal;

    ctx.fillStyle = p.fondo;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, W - 16, H - 16);

    ctx.fillStyle = p.head;
    ctx.fillRect(14, 14, W - 28, 72);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 25px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(this.nivel.titulo, 28, 59);

    for (let v = 0; v < window.RetoSoftware.vidasMaxSeccion; v++) {
      window.HudPuntajeVR.dibujarCorazon(ctx, 738 + v * 36, 51, 15, v < window.RetoSoftware.vidasSeccion);
    }

    rr(ctx, 845, 24, 260, 50, 12);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PTS: ' + window.RetoSoftware.puntaje + ' / 1000', 975, 58);

    for (let i = 0; i < 10; i++) {
      const cx = 1148 + i * 44;
      ctx.beginPath();
      ctx.arc(cx, 50, 14, 0, Math.PI * 2);
      if (i < window.RetoSoftware.nivelActual || window.RetoSoftware.completado || (i === window.RetoSoftware.nivelActual && window.RetoSoftware.mostrandoFelicidades)) {
        ctx.fillStyle = '#22c55e';
        ctx.fill();
      } else if (i === window.RetoSoftware.nivelActual) {
        ctx.fillStyle = '#facc15';
        ctx.fill();
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fill();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = (i === window.RetoSoftware.nivelActual && !window.RetoSoftware.mostrandoFelicidades) ? '#000000' : '#ffffff';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), cx, 56);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.nivel.consigna, W / 2, 132);

    rr(ctx, 44, 156, W - 88, 492, 18);
    ctx.fillStyle = p.editor;
    ctx.fill();
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(46, 158, W - 92, 42);
    ['#ef4444', '#facc15', '#22c55e'].forEach((c, idx) => {
      ctx.beginPath();
      ctx.arc(78 + idx * 28, 179, 8, 0, Math.PI * 2);
      ctx.fillStyle = c;
      ctx.fill();
    });
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 21px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('main.js  —  EDITOR INTERACTIVO VR', 170, 187);

    const lineas = this.nivel.lineas;
    const slotW = 248;
    const slotH = 74;
    const inicioY = lineas.length <= 3 ? 310 : 262;
    const saltoY = lineas.length <= 3 ? 112 : 84;
    this.slotCoords = [];

    ctx.font = 'bold 42px monospace';
    lineas.forEach((segmentos, idxLinea) => {
      const y = inicioY + idxLinea * saltoY;

      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'right';
      ctx.fillText(String(idxLinea + 1).padStart(2, '0'), 112, y);

      let x = 148;
      ctx.textAlign = 'left';
      segmentos.forEach((seg) => {
        if (seg.slot !== undefined) {
          const sx = x;
          const sy = y - 50;

          rr(ctx, sx, sy, slotW, slotH, 12);
          ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
          ctx.fill();
          ctx.save();
          ctx.setLineDash([10, 8]);
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = 'rgba(254, 240, 138, 0.75)';
          ctx.font = 'bold 30px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('[ ? ]', sx + slotW / 2, y - 3);
          ctx.font = 'bold 42px monospace';
          ctx.textAlign = 'left';

          const cxPx = sx + slotW / 2;
          const cyPx = sy + slotH / 2;
          const lx = (cxPx / W - 0.5) * this.tableroW;
          const ly = (0.5 - cyPx / H) * this.tableroH + 0.14;
          this.slotCoords[seg.slot] = { x: lx, y: ly };

          if (this.slotEls[seg.slot]) {
            this.slotEls[seg.slot].object3D.position.set(lx, ly, 0.015);
          }

          x += slotW + 10;
        } else {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillText(seg.txt, x, y);
          x += ctx.measureText(seg.txt).width;
        }
      });
    });

    rr(ctx, 44, 666, W - 88, 66, 12);
    ctx.fillStyle = p.barra;
    ctx.fill();
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = p.txtBarra;
    ctx.font = 'bold 23px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(window.RetoSoftware.mensajeConsola, W / 2, 708);

    if (window.RetoSoftware.mostrandoColapso) {
      window.RetoSoftware.dibujarCartelColapso(ctx, W, H);
    } else if (window.RetoSoftware.mostrandoFelicidades || window.RetoSoftware.completado) {
      window.RetoSoftware.dibujarCartelFelicidades(ctx, W, H);
    }

    this.tex.needsUpdate = true;
  },

  tick: function (tiempo, delta) {
    if (this.animandoFase) {
      const paso = Math.min(delta, 50) / 550;
      this.progresoFase = this.faseDestino === 2
        ? Math.min(1, this.progresoFase + paso)
        : Math.max(0, this.progresoFase - paso);

      const ease = 1 - Math.pow(1 - this.progresoFase, 3);
      const mesa = document.querySelector('#mesa-fase1');
      const pan1 = document.querySelector('#pantalla-principal');

      if (mesa) {
        const sMesa = Math.max(0.01, 1 - ease);
        mesa.object3D.position.y = -1.1 * ease;
        mesa.object3D.scale.set(sMesa, sMesa, sMesa);
        mesa.object3D.updateMatrixWorld(true);
      }

      const sEst = Math.max(0.01, ease);
      this.el.object3D.position.y = 0.65 + (1.48 - 0.65) * ease;
      this.el.object3D.scale.set(sEst, sEst, sEst);
      this.el.object3D.updateMatrixWorld(true);

      if ((this.faseDestino === 2 && this.progresoFase >= 1) || (this.faseDestino === 1 && this.progresoFase <= 0)) {
        this.animandoFase = false;
        if (mesa) mesa.setAttribute('visible', this.faseDestino === 1);
        if (pan1) pan1.setAttribute('visible', this.faseDestino === 1);
        this.el.setAttribute('visible', this.faseDestino === 2);
        window.MotorVR.recalcularColisiones();
        window.MotorVR.refrescarRaycasters();
      }
    }

    if (!this.bloqueEnMano || !this.controlActivo) return;
    const rcComp = this.controlActivo.components && this.controlActivo.components.raycaster;
    if (!rcComp || !rcComp.raycaster) return;

    const ray = rcComp.raycaster.ray;
    this.el.object3D.updateMatrixWorld(true);
    this.puntoPlano.setFromMatrixPosition(this.el.object3D.matrixWorld);
    this.normalPlano.set(0, 0, 1).transformDirection(this.el.object3D.matrixWorld).normalize();
    this.planoMundo.setFromNormalAndCoplanarPoint(this.normalPlano, this.puntoPlano);

    if (ray.intersectPlane(this.planoMundo, this.puntoInterseccion)) {
      this.puntoLocal.copy(this.puntoInterseccion);
      this.el.object3D.worldToLocal(this.puntoLocal);

      const lx = Math.max(-1.25, Math.min(1.25, this.puntoLocal.x));
      const ly = Math.max(-0.78, Math.min(0.72, this.puntoLocal.y));
      this.bloqueEnMano.el.object3D.position.set(lx, ly, 0.11);

      let cercano = -1;
      let mejorDist = 0.30;
      for (let i = 0; i < this.slotCoords.length; i++) {
        const sc = this.slotCoords[i];
        if (!sc) continue;
        const d = Math.hypot(lx - sc.x, ly - sc.y);
        if (d < mejorDist) {
          mejorDist = d;
          cercano = i;
        }
      }

      if (cercano !== this.slotCercano) {
        this.slotCercano = cercano;
        this.actualizarColoresSlots();
      }
    }
  }
});

// 11. Textura procedural para pisos y techos con cuadricula
AFRAME.registerComponent('textura-cuadricula', {
  schema: {
    fondo: { type: 'color', default: '#060c18' },
    linea: { type: 'color', default: '#22d3ee' },
    repX: { type: 'number', default: 12 },
    repY: { type: 'number', default: 18 },
    grosor: { type: 'number', default: 4 }
  },
  init: function () {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = this.data.fondo;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = this.data.linea;
    ctx.lineWidth = this.data.grosor;
    ctx.strokeRect(2, 2, 252, 252);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(this.data.repX, this.data.repY);
    tex.colorSpace = THREE.SRGBColorSpace;

    const aplicar = () => {
      const mesh = this.el.getObject3D('mesh');
      if (!mesh) return;
      mesh.material.map = tex;
      mesh.material.needsUpdate = true;
    };
    if (this.el.getObject3D('mesh')) aplicar();
    else this.el.addEventListener('object3dset', aplicar);
  }
});

// 12. Pantallas perimetrales HUD (ERROR 404/500/403 parpadeante + Pantalla dedicada de PISTA)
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
    const rr = window.RetoSoftware.rectRedondeado;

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
      const pts = [[160,150],[380,120],[620,160],[840,130],[240,310],[500,270],[740,330],[420,420],[860,410]];
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'; ctx.lineWidth = 3;
      [[0,1],[1,2],[2,3],[0,4],[1,5],[2,5],[2,6],[4,5],[4,7],[5,7],[5,6],[6,8],[3,6]].forEach(([a, b]) => {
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

// 13. Banco de laboratorio natural (Lobby)
AFRAME.registerComponent('banco-lab-natural', {
  init: function () {
    const partes = [
      { tag: 'a-box', pos: '0 0.75 0', w: 1.42, h: 0.045, d: 0.66, color: '#dcc09b' },
      { tag: 'a-box', pos: '-0.66 0.37 -0.28', w: 0.045, h: 0.74, d: 0.045, color: '#f1f5f9' },
      { tag: 'a-box', pos: '0.66 0.37 -0.28', w: 0.045, h: 0.74, d: 0.045, color: '#f1f5f9' },
      { tag: 'a-box', pos: '-0.66 0.37 0.28', w: 0.045, h: 0.74, d: 0.045, color: '#f1f5f9' },
      { tag: 'a-box', pos: '0.66 0.37 0.28', w: 0.045, h: 0.74, d: 0.045, color: '#f1f5f9' },
      { tag: 'a-box', pos: '-0.66 0.16 0', w: 0.035, h: 0.035, d: 0.56, color: '#e2e8f0' },
      { tag: 'a-box', pos: '0.66 0.16 0', w: 0.035, h: 0.035, d: 0.56, color: '#e2e8f0' },
      { tag: 'a-box', pos: '0.43 0.38 -0.02', w: 0.40, h: 0.66, d: 0.52, color: '#cfb087' },
      { tag: 'a-box', pos: '0.43 0.56 0.245', w: 0.36, h: 0.18, d: 0.015, color: '#d8bc96' },
      { tag: 'a-box', pos: '0.43 0.35 0.245', w: 0.36, h: 0.18, d: 0.015, color: '#d8bc96' },
      { tag: 'a-box', pos: '0.43 0.14 0.245', w: 0.36, h: 0.18, d: 0.015, color: '#d8bc96' },
      { tag: 'a-box', pos: '-0.66 1.07 -0.28', w: 0.035, h: 0.62, d: 0.035, color: '#e2e8f0' },
      { tag: 'a-box', pos: '0.66 1.07 -0.28', w: 0.035, h: 0.62, d: 0.035, color: '#e2e8f0' },
      { tag: 'a-box', pos: '0 0.90 -0.28', w: 1.36, h: 0.11, d: 0.05, color: '#f8fafc' },
      { tag: 'a-box', pos: '0 1.36 -0.18', w: 1.40, h: 0.035, d: 0.26, color: '#f1f5f9' },
      { tag: 'a-box', pos: '-0.18 0.46 0.36', w: 0.46, h: 0.06, d: 0.44, color: '#c4b5a0' },
      { tag: 'a-box', pos: '-0.18 0.78 0.56', w: 0.44, h: 0.54, d: 0.045, color: '#e2e8f0' },
      { tag: 'a-box', pos: '-0.18 0.78 0.535', w: 0.36, h: 0.44, d: 0.015, color: '#cbd5e1' },
      { tag: 'a-box', pos: '-0.40 0.61 0.38', w: 0.035, h: 0.04, d: 0.28, color: '#cbd5e1' },
      { tag: 'a-box', pos: '0.04 0.61 0.38', w: 0.035, h: 0.04, d: 0.28, color: '#cbd5e1' },
      { tag: 'a-cylinder', pos: '-0.18 0.23 0.36', r: 0.028, h: 0.40, color: '#94a3b8' },
      { tag: 'a-cylinder', pos: '-0.18 0.04 0.36', r: 0.23, h: 0.035, color: '#94a3b8' }
    ];
    partes.forEach((p) => {
      const node = document.createElement(p.tag);
      node.setAttribute('position', p.pos);
      node.setAttribute('color', p.color);
      if (p.tag === 'a-box') {
        node.setAttribute('width', p.w); node.setAttribute('height', p.h); node.setAttribute('depth', p.d);
      } else {
        node.setAttribute('radius', p.r); node.setAttribute('height', p.h);
      }
      this.el.appendChild(node);
    });
  }
});

// 14. Gabinete metalico gris claro (Lobby)
AFRAME.registerComponent('gabinete-lab', {
  init: function () {
    const piezas = [
      { pos: '0 0.96 0', w: 0.92, h: 1.92, d: 0.48, color: '#cfd4da' },
      { pos: '-0.22 0.96 0.245', w: 0.43, h: 1.82, d: 0.015, color: '#d8dde2' },
      { pos: '0.22 0.96 0.245', w: 0.43, h: 1.82, d: 0.015, color: '#d8dde2' },
      { pos: '-0.05 1.02 0.26', w: 0.018, h: 0.14, d: 0.025, color: '#64748b' },
      { pos: '0.05 1.02 0.26', w: 0.018, h: 0.14, d: 0.025, color: '#64748b' }
    ];
    piezas.forEach((p) => {
      const box = document.createElement('a-box');
      box.setAttribute('position', p.pos);
      box.setAttribute('width', p.w); box.setAttribute('height', p.h); box.setAttribute('depth', p.d);
      box.setAttribute('color', p.color);
      this.el.appendChild(box);
    });
  }
});

window.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    if (window.MedallasVR) window.MedallasVR.cargarPNGs();
    if (window.HudPuntajeVR) window.HudPuntajeVR.inicializar();
  }, 300);
});