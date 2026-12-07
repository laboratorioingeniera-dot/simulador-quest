window.MotorVR = {
  obstaculos: [],
  limitesSala: { minX: -3.15, maxX: 3.15, minZ: -5.15, maxZ: 5.15 },
  enTransicion: false,
  audioCtx: null,
  timerAlerta: null,

  // Sintetizador de audio integrado (sin archivos MP3 externos)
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

  // Cambia el color de todas las paredes-pantalla, monitores y LEDs al instante (0 lag en Quest)
  aplicarEstadoSala: function (estado) {
    const temas = {
      normal: {
        panColor: '#0a2d47',
        panEmisivo: '#22d3ee',
        panInt: 0.92,
        led: '#22d3ee',
        ledInt: 1.0,
        luz: '#93c5fd',
        luzInt: 0.45
      },
      errorOn: {
        panColor: '#450a0a',
        panEmisivo: '#ff1e1e',
        panInt: 1.15,
        led: '#ff1e1e',
        ledInt: 1.3,
        luz: '#ff2b2b',
        luzInt: 0.85
      },
      errorOff: {
        panColor: '#1f0505',
        panEmisivo: '#7f1d1d',
        panInt: 0.3,
        led: '#7f1d1d',
        ledInt: 0.25,
        luz: '#3b0707',
        luzInt: 0.25
      },
      exito: {
        panColor: '#052e16',
        panEmisivo: '#22c55e',
        panInt: 0.95,
        led: '#4ade80',
        ledInt: 1.15,
        luz: '#86efac',
        luzInt: 0.65
      }
    };

    const t = temas[estado] || temas.normal;

    document.querySelectorAll('.pantalla-alerta').forEach((el) => {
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
  },

  // Escanea todos los elementos con class="solido" para evitar traspasar muebles
  recalcularColisiones: function () {
    const calcular = () => {
      const contenedor = document.querySelector('#contenedor-escena');
      if (!contenedor) return;
      const lista = [];
      const caja = new THREE.Box3();

      contenedor.querySelectorAll('.solido').forEach((el) => {
        if (!el.object3D) return;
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

    setTimeout(calcular, 200);
    setTimeout(calcular, 700);
  },

  refrescarRaycasters: function () {
    setTimeout(() => {
      ['#leftHand', '#rightHand', '#cursor-mouse'].forEach((sel) => {
        const el = document.querySelector(sel);
        if (el && el.components && el.components.raycaster) {
          el.components.raycaster.refreshObjects();
        }
      });
    }, 200);
  },

  animarTelon: function (opacidadDestino, duracionMs) {
    return new Promise((resolve) => {
      const telon = document.querySelector('#telon-transicion');
      if (!telon) return resolve();

      const mat = telon.getAttribute('material');
      const inicio = mat ? parseFloat(mat.opacity) : 0;
      const t0 = performance.now();
      telon.setAttribute('visible', true);

      const paso = (ahora) => {
        const p = Math.min(1, (ahora - t0) / duracionMs);
        const valor = inicio + (opacidadDestino - inicio) * p;
        telon.setAttribute('material', 'opacity', valor);
        if (p < 1) {
          requestAnimationFrame(paso);
        } else {
          if (opacidadDestino === 0) telon.setAttribute('visible', false);
          resolve();
        }
      };
      requestAnimationFrame(paso);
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
             ir-a-escena="archivo: escenas/lobby.html; colorLuz: #ffffff; intensidadLuz: 0.72; spawnX: 0; spawnZ: 1.45">
        <a-text value="Volver al Lobby" align="center" color="#ffffff" position="0 0 0.04" width="1.8"></a-text>
      </a-box>
    `;
  },

  cargarEscena: async function (archivo, opciones = {}) {
    if (this.enTransicion) return;
    this.enTransicion = true;

    if (this.timerAlerta) {
      clearInterval(this.timerAlerta);
      this.timerAlerta = null;
    }

    if (!opciones.inmediato) {
      this.reproducirSonido('teletransporte');
      await this.animarTelon(1, 300);
    }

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

    const luz = document.querySelector('#luz-ambiente');
    if (luz) {
      luz.setAttribute('color', opciones.colorLuz || '#ffffff');
      luz.setAttribute('intensity', opciones.intensidadLuz !== undefined ? opciones.intensidadLuz : 0.72);
    }
    const luzDir = document.querySelector('#luz-dir');
    if (luzDir) {
      luzDir.setAttribute('intensity', opciones.intensidadDir !== undefined ? opciones.intensidadDir : 0.55);
    }

    const rig = document.querySelector('#rig');
    if (rig) {
      const esSoftware = archivo.includes('software');
      rig.object3D.position.set(
        opciones.spawnX !== undefined ? opciones.spawnX : 0,
        0,
        opciones.spawnZ !== undefined ? opciones.spawnZ : (esSoftware ? 1.8 : 1.45)
      );
    }

    this.recalcularColisiones();
    this.refrescarRaycasters();

    if (!opciones.inmediato) {
      await new Promise((r) => setTimeout(r, 120));
      await this.animarTelon(0, 360);
    }

    this.enTransicion = false;
  }
};

// 1. Movimiento con joystick derecho (Quest) + WASD (PC) con colisiones y deslizamiento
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
    intensidadLuz: { type: 'number', default: 0.72 },
    intensidadDir: { type: 'number', default: 0.55 },
    spawnX: { type: 'number', default: 0 },
    spawnZ: { type: 'number', default: 1.45 }
  },
  init: function () {
    this.el.addEventListener('click', () => {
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

// 3. Efecto visual al apuntar un botón
AFRAME.registerComponent('boton-hover', {
  init: function () {
    this.el.addEventListener('mouseenter', () => {
      this.el.object3D.scale.set(1.06, 1.06, 1.06);
    });
    this.el.addEventListener('mouseleave', () => {
      this.el.object3D.scale.set(1, 1, 1);
    });
  }
});

// 4. Textura procedural para pisos y techos con cuadrícula
AFRAME.registerComponent('textura-cuadricula', {
  schema: {
    fondo: { type: 'color', default: '#060c18' },
    linea: { type: 'color', default: '#164e63' },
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

// 5. Generador de pantallas HUD futuristas en Canvas (se tiñen en cian, rojo o verde al instante)
AFRAME.registerComponent('pantalla-hud', {
  schema: {
    tipo: { type: 'string', default: 'codigo' } // codigo | graficos | telemetria | nodos | terminal | marco-codigo | mini
  },
  init: function () {
    const W = 1024;
    const H = 512;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Fondo base oscuro con sutil cuadrícula y scanlines
    ctx.fillStyle = '#0c1824';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // Marco perimetral y encabezado de ventana
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, W - 20, H - 20);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(10, 10, W - 20, 34);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px monospace';

    const tipo = this.data.tipo;

    if (tipo === 'marco-codigo') {
      ctx.fillText('CORE_SYSTEM // COMPILADOR INTERACTIVO v4.2', 28, 33);
      // Esquinas decorativas y columna de números de línea
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(24, 60, 56, H - 90);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.font = '18px monospace';
      for (let i = 1; i <= 14; i++) {
        ctx.fillText(String(i).padStart(2, '0'), 38, 86 + (i - 1) * 28);
      }
      // Barra inferior de consola
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(24, H - 84, W - 48, 56);
    } else if (tipo === 'codigo') {
      ctx.fillText('MODULE // KERNEL_RUNTIME.CPP', 28, 33);
      const lineas = [
        'class CoreSystem {',
        '  public:',
        '    void initializeModules() {',
        '      loadEnvironment(MODE_VR);',
        '      syncTelemetry(NODE_ALL);',
        '    }',
        '    bool verifyBuild(int hash) {',
        '      if (hash == 0x4F9A) {',
        '        return deployKernel(true);',
        '      }',
        '      triggerAlert(ERR_CRITICAL);',
        '      return false;',
        '    }',
        '};',
        'void updateStream(Packet& p) {',
        '  for (int i = 0; i < p.size; i++) {',
        '    buffer[i] = decodeFrame(p.data[i]);',
        '  }',
        '}'
      ];
      ctx.font = '20px monospace';
      lineas.forEach((txt, idx) => {
        ctx.fillStyle = idx % 4 === 0 ? '#ffffff' : 'rgba(255, 255, 255, 0.72)';
        ctx.fillText(String(idx + 1).padStart(2, '0') + '  ' + txt, 36, 82 + idx * 22);
      });
      // Panel secundario a la derecha con barras de carga
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(640, 64, 350, 415);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('THREAD MONITOR', 662, 96);
      for (let b = 0; b < 8; b++) {
        const ancho = 80 + ((b * 53) % 210);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fillRect(662, 122 + b * 42, 300, 18);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(662, 122 + b * 42, ancho, 18);
      }
    } else if (tipo === 'graficos') {
      ctx.fillText('ANALYTICS // CPU & MEMORY TELEMETRY', 28, 33);
      // Gráfica de barras superior
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(30, 64, 964, 195);
      for (let i = 0; i < 24; i++) {
        const h = 35 + ((i * 37 + 19) % 135);
        ctx.fillStyle = i % 3 === 0 ? '#ffffff' : 'rgba(255, 255, 255, 0.65)';
        ctx.fillRect(52 + i * 38, 245 - h, 24, h);
      }
      // Gráfica de área/onda inferior
      ctx.strokeRect(30, 280, 964, 200);
      ctx.beginPath();
      ctx.moveTo(45, 460);
      for (let i = 0; i <= 30; i++) {
        const px = 45 + i * 31;
        const py = 380 + Math.sin(i * 0.55) * 48 + Math.cos(i * 1.1) * 18;
        ctx.lineTo(px, py);
      }
      ctx.lineTo(975, 460);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (tipo === 'telemetria') {
      ctx.fillText('DIAGNOSTICS // CORE RINGS & WAVEFORM', 28, 33);
      // Dos diales circulares grandes
      [250, 740].forEach((cx, idx) => {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 14;
        ctx.beginPath(); ctx.arc(cx, 190, 92, 0, Math.PI * 2); ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 14;
        ctx.beginPath(); ctx.arc(cx, 190, 92, -Math.PI / 2, idx === 0 ? Math.PI * 0.9 : Math.PI * 1.25); ctx.stroke();

        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, 190, 66, 0, Math.PI * 2); ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 34px monospace';
        ctx.fillText(idx === 0 ? '82%' : '94%', cx - 34, 202);
      });
      // Barras de espectro inferiores
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(36, 320, 952, 160);
      for (let i = 0; i < 36; i++) {
        const h = 20 + Math.abs(Math.sin(i * 0.45)) * 115;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.fillRect(54 + i * 25.5, 466 - h, 14, h);
      }
    } else if (tipo === 'nodos') {
      ctx.fillText('ARCHITECTURE // DISTRIBUTED NETWORK MAP', 28, 33);
      const pts = [
        [160, 150], [380, 120], [620, 160], [840, 130],
        [240, 310], [500, 270], [740, 330], [420, 420], [860, 410]
      ];
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 3;
      const enlaces = [[0,1],[1,2],[2,3],[0,4],[1,5],[2,5],[2,6],[4,5],[4,7],[5,7],[5,6],[6,8],[3,6]];
      enlaces.forEach(([a, b]) => {
        ctx.beginPath();
        ctx.moveTo(pts[a][0], pts[a][1]);
        ctx.lineTo(pts[b][0], pts[b][1]);
        ctx.stroke();
      });
      pts.forEach(([x, y], i) => {
        ctx.fillStyle = '#0c1824';
        ctx.beginPath(); ctx.arc(x, y, 24, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px monospace';
        ctx.fillText('N' + (i + 1), x - 11, y + 6);
      });
    } else if (tipo === 'terminal') {
      ctx.fillText('SYSTEM LOGS // LIVE COMPILER STREAM', 28, 33);
      const logs = [
        '[00:01.14] INIT  >> Mounting virtual lab filesystem... OK',
        '[00:01.48] NET   >> Handshake port 8080 TLS 1.3 established',
        '[00:02.02] GPU   >> WebXR render target 90Hz locked',
        '[00:02.39] CORE  >> Loading C++ syntax analyzer module',
        '[00:03.11] MEM   >> Heap allocated: 4096 MB (0 leaks)',
        '[00:03.85] SEC   >> Firewall integrity check PASSED',
        '[00:04.22] NODE1 >> Worker cluster synced (latency 1.4ms)',
        '[00:04.90] NODE2 >> Ready for user compilation input',
        '[00:05.12] WATCH >> Perimeter alert array ARMED',
        '[00:05.45] SYS   >> Waiting for command on central console...'
      ];
      ctx.font = '21px monospace';
      logs.forEach((linea, i) => {
        ctx.fillStyle = i >= 8 ? '#ffffff' : 'rgba(255, 255, 255, 0.78)';
        ctx.fillText(linea, 34, 92 + i * 38);
      });
    } else {
      // Pantallas pequeñas de la consola
      ctx.fillText('CONSOLE // MONITOR', 28, 33);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(260, 280, 120, 0, Math.PI * 1.5); ctx.stroke();
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.fillRect(460, 110 + i * 38, 180 + ((i * 67) % 300), 18);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;

    const aplicar = () => {
      const mesh = this.el.getObject3D('mesh');
      if (!mesh) return;
      mesh.material.map = tex;
      mesh.material.emissiveMap = tex;
      mesh.material.color.set('#0a2d47');
      mesh.material.emissive.set('#22d3ee');
      mesh.material.emissiveIntensity = 0.92;
      mesh.material.roughness = 0.25;
      mesh.material.needsUpdate = true;
    };
    if (this.el.getObject3D('mesh')) aplicar();
    else this.el.addEventListener('object3dset', aplicar);
  }
});

// 6. Controlador del reto de Ingeniería en Software (3 niveles interactivos)
AFRAME.registerComponent('reto-software', {
  init: function () {
    this.nivelActual = 0;
    this.niveles = [
      {
        titulo: 'NIVEL 1/3 - CONDICIONALES Y BOOLEANOS',
        codigo:
          'int temperatura = 92;\n' +
          'if (temperatura > 80) {\n' +
          '    activarEnfriamiento( ??? );\n' +
          '} else {\n' +
          '    sistemaEnEspera();\n' +
          '}',
        opciones: [
          { texto: 'A) "ENCENDER"', correcto: false, error: 'Tipo invalido: se esperaba Boolean, no String' },
          { texto: 'B) true', correcto: true, ok: 'Enfriamiento activado correctamente' },
          { texto: 'C) 80.5.2', correcto: false, error: 'Error de sintaxis en constante numerica' }
        ]
      },
      {
        titulo: 'NIVEL 2/3 - CONTROL DE BUCLE FOR',
        codigo:
          'int suma = 0;\n' +
          'for (int i = 0; i < 5; ??? ) {\n' +
          '    suma += i;\n' +
          '}\n' +
          '// Evita el bucle infinito:',
        opciones: [
          { texto: 'A) i--', correcto: false, error: 'Bucle infinito detectado: i nunca llega a 5' },
          { texto: 'B) i == 5', correcto: false, error: 'Expresion sin incremento: el contador no avanza' },
          { texto: 'C) i++', correcto: true, ok: 'Bucle compilado y ejecutado sin desbordamiento' }
        ]
      },
      {
        titulo: 'NIVEL 3/3 - TIPO DE RETORNO DE FUNCION',
        codigo:
          '??? calcularPotencia(int volt, int amp) {\n' +
          '    int watts = volt * amp;\n' +
          '    return watts;\n' +
          '}',
        opciones: [
          { texto: 'A) int', correcto: true, ok: 'Tipo entero coincide con return watts' },
          { texto: 'B) void', correcto: false, error: 'Una funcion void no puede retornar un valor' },
          { texto: 'C) bool', correcto: false, error: 'Incompatibilidad de tipo entre int y bool' }
        ]
      }
    ];

    setTimeout(() => {
      this.conectarBotones();
      this.cargarNivel(0);
    }, 150);
  },

  conectarBotones: function () {
    for (let i = 0; i < 3; i++) {
      const btn = document.querySelector('#btn-opt-' + i);
      if (!btn) continue;
      btn.addEventListener('click', () => this.evaluar(i));
    }
  },

  cargarNivel: function (indice) {
    this.nivelActual = indice;
    const nivel = this.niveles[indice];
    const txtTitulo = document.querySelector('#txt-nivel');
    const txtCodigo = document.querySelector('#txt-codigo');
    const txtEstado = document.querySelector('#estado-compilacion');

    if (txtTitulo) txtTitulo.setAttribute('value', nivel.titulo);
    if (txtCodigo) txtCodigo.setAttribute('value', nivel.codigo);
    if (txtEstado) {
      txtEstado.setAttribute('value', '> Selecciona la opcion correcta en la consola central...');
      txtEstado.setAttribute('color', '#7dd3fc');
    }

    nivel.opciones.forEach((op, idx) => {
      const label = document.querySelector('#lbl-opt-' + idx);
      if (label) label.setAttribute('value', op.texto);
    });

    window.MotorVR.aplicarEstadoSala('normal');
  },

  evaluar: function (indiceOpcion) {
    if (window.MotorVR.timerAlerta) {
      clearInterval(window.MotorVR.timerAlerta);
      window.MotorVR.timerAlerta = null;
    }

    const nivel = this.niveles[this.nivelActual];
    const elegida = nivel.opciones[indiceOpcion];
    const txtEstado = document.querySelector('#estado-compilacion');

    if (elegida.correcto) {
      window.MotorVR.reproducirSonido('exito');
      window.MotorVR.aplicarEstadoSala('exito');

      if (this.nivelActual < this.niveles.length - 1) {
        if (txtEstado) {
          txtEstado.setAttribute('value', 'COMPILACION EXITOSA: ' + elegida.ok + ' | Cargando siguiente nivel...');
          txtEstado.setAttribute('color', '#4ade80');
        }
        setTimeout(() => {
          if (document.querySelector('#txt-codigo')) {
            this.cargarNivel(this.nivelActual + 1);
          }
        }, 2100);
      } else {
        if (txtEstado) {
          txtEstado.setAttribute('value', 'MISION COMPLETADA (3/3): Todos los modulos compilados!');
          txtEstado.setAttribute('color', '#4ade80');
        }
      }
    } else {
      window.MotorVR.reproducirSonido('error');
      if (txtEstado) {
        txtEstado.setAttribute('value', 'ERROR DE COMPILACION: ' + elegida.error);
        txtEstado.setAttribute('color', '#f87171');
      }

      // Parpadeo rojo en las 4 paredes-pantalla, los 3 monitores y todos los LEDs
      let encendido = true;
      window.MotorVR.aplicarEstadoSala('errorOn');
      let ciclos = 0;

      window.MotorVR.timerAlerta = setInterval(() => {
        encendido = !encendido;
        window.MotorVR.aplicarEstadoSala(encendido ? 'errorOn' : 'errorOff');
        ciclos++;
        if (ciclos >= 7) {
          clearInterval(window.MotorVR.timerAlerta);
          window.MotorVR.timerAlerta = null;
          window.MotorVR.aplicarEstadoSala('errorOn');
        }
      }, 280);
    }
  }
});

// 7. Muebles del Lobby (compatibles con ambos nombres para que lobby.html siempre cargue)
function construirEstacionPC(el) {
  const partes = [
    { tag: 'a-box', pos: '0 0.74 0', w: 1.38, h: 0.04, d: 0.68, color: '#dcd6cb' },
    { tag: 'a-box', pos: '-0.64 0.36 -0.28', w: 0.04, h: 0.72, d: 0.04, color: '#374151' },
    { tag: 'a-box', pos: '0.64 0.36 -0.28', w: 0.04, h: 0.72, d: 0.04, color: '#374151' },
    { tag: 'a-box', pos: '-0.64 0.36 0.28', w: 0.04, h: 0.72, d: 0.04, color: '#374151' },
    { tag: 'a-box', pos: '0.64 0.36 0.28', w: 0.04, h: 0.72, d: 0.04, color: '#374151' },
    { tag: 'a-box', pos: '-0.12 1.02 -0.14', w: 0.56, h: 0.34, d: 0.03, color: '#111827' },
    { tag: 'a-box', pos: '-0.12 1.02 -0.12', w: 0.52, h: 0.30, d: 0.01, color: '#1e3a5f' },
    { tag: 'a-box', pos: '-0.12 0.82 -0.15', w: 0.06, h: 0.14, d: 0.04, color: '#1f2937' },
    { tag: 'a-box', pos: '-0.12 0.77 -0.14', w: 0.22, h: 0.02, d: 0.16, color: '#1f2937' },
    { tag: 'a-box', pos: '-0.14 0.77 0.11', w: 0.38, h: 0.02, d: 0.13, color: '#1f2937' },
    { tag: 'a-box', pos: '0.44 0.96 -0.06', w: 0.2, h: 0.4, d: 0.4, color: '#181c22' },
    { tag: 'a-box', pos: '-0.12 0.45 0.36', w: 0.44, h: 0.06, d: 0.42, color: '#1e3a8a' },
    { tag: 'a-box', pos: '-0.12 0.72 0.54', w: 0.42, h: 0.44, d: 0.05, color: '#1e3a8a' },
    { tag: 'a-cylinder', pos: '-0.12 0.23 0.36', r: 0.03, h: 0.4, color: '#27272a' },
    { tag: 'a-cylinder', pos: '-0.12 0.04 0.36', r: 0.22, h: 0.04, color: '#27272a' }
  ];
  partes.forEach((p) => {
    const node = document.createElement(p.tag);
    node.setAttribute('position', p.pos);
    node.setAttribute('color', p.color);
    if (p.tag === 'a-box') {
      node.setAttribute('width', p.w);
      node.setAttribute('height', p.h);
      node.setAttribute('depth', p.d);
    } else {
      node.setAttribute('radius', p.r);
      node.setAttribute('height', p.h);
    }
    el.appendChild(node);
  });
}

function construirGabinete(el) {
  const piezas = [
    { pos: '0 0.95 0', w: 0.95, h: 1.9, d: 0.46, color: '#94a3b8' },
    { pos: '-0.23 0.95 0.24', w: 0.44, h: 1.8, d: 0.02, color: '#b4bec9' },
    { pos: '0.23 0.95 0.24', w: 0.44, h: 1.8, d: 0.02, color: '#b4bec9' },
    { pos: '-0.05 1.02 0.26', w: 0.02, h: 0.14, d: 0.03, color: '#334155' },
    { pos: '0.05 1.02 0.26', w: 0.02, h: 0.14, d: 0.03, color: '#334155' }
  ];
  piezas.forEach((p) => {
    const box = document.createElement('a-box');
    box.setAttribute('position', p.pos);
    box.setAttribute('width', p.w);
    box.setAttribute('height', p.h);
    box.setAttribute('depth', p.d);
    box.setAttribute('color', p.color);
    el.appendChild(box);
  });
}

AFRAME.registerComponent('estacion-pc', { init: function () { construirEstacionPC(this.el); } });
AFRAME.registerComponent('estacion-pc-lobby', { init: function () { construirEstacionPC(this.el); } });
AFRAME.registerComponent('gabinete-lab', { init: function () { construirGabinete(this.el); } });
AFRAME.registerComponent('gabinete-lab-lobby', { init: function () { construirGabinete(this.el); } });