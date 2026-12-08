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

// ================= MOTOR PRINCIPAL VR =================
window.MotorVR = {
  obstaculos: [],
  limitesSala: { minX: -3.15, maxX: 3.15, minZ: -5.15, maxZ: 5.15 },
  enTransicion: false,
  audioCtx: null,
  timerAlerta: null,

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

  cargarDatosArea: async function (area) {
    const resp = await fetch(`./datos/${area}.json?v=${Date.now()}`);
    if (!resp.ok) throw new Error(`No se pudo cargar datos/${area}.json`);
    return await resp.json();
  },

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
      } else if (window.RetoSoftware.faseActual === 3 && window.RetoSoftware.conexionesComp) {
        window.RetoSoftware.conexionesComp.dibujarTablero(estado);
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

// ================= COMPONENTES BASE A-FRAME =================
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

// 4. Textura procedural para pisos y techos con cuadricula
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