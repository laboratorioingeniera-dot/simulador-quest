window.MotorVR = {
  obstaculos: [],
  limitesSala: { minX: -3.15, maxX: 3.15, minZ: -5.15, maxZ: 5.15 },
  enTransicion: false,
  audioCtx: null,
  timerAlerta: null,

  // Sintetizador de audio integrado (no requiere archivos .mp3 externos)
  reproducirSonido: function (tipo) {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!this.audioCtx) this.audioCtx = new AudioContext();
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
      const ctx = this.audioCtx;
      const ahora = ctx.currentTime;

      if (tipo === 'error') {
        // Doble alarma grave de error de compilación
        [0, 0.24].forEach((retardo) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(165, ahora + retardo);
          osc.frequency.linearRampToValueAtTime(115, ahora + retardo + 0.18);
          gain.gain.setValueAtTime(0.18, ahora + retardo);
          gain.gain.exponentialRampToValueAtTime(0.001, ahora + retardo + 0.2);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ahora + retardo);
          osc.stop(ahora + retardo + 0.21);
        });
      } else if (tipo === 'exito') {
        // Acorde ascendente de compilación exitosa
        [523.25, 659.25, 783.99].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, ahora + i * 0.1);
          gain.gain.setValueAtTime(0.16, ahora + i * 0.1);
          gain.gain.exponentialRampToValueAtTime(0.001, ahora + i * 0.1 + 0.35);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ahora + i * 0.1);
          osc.stop(ahora + i * 0.1 + 0.36);
        });
      } else if (tipo === 'teletransporte') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(280, ahora);
        osc.frequency.exponentialRampToValueAtTime(620, ahora + 0.22);
        gain.gain.setValueAtTime(0.08, ahora);
        gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ahora);
        osc.stop(ahora + 0.26);
      }
    } catch (e) {
      console.warn('Audio bloqueado o no disponible:', e);
    }
  },

  // Escanea todos los elementos con class="solido" para impedir atravesarlos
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

    // Ejecuta dos veces para asegurar que los muebles procedurales terminen de crearse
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
    }, 150);
  },

  // Transición suave a negro sobre la cámara VR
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

  // Sala automática para las especialidades cuyos archivos aún no has creado
  plantillaEnConstruccion: function (titulo, colorTema) {
    return `
      <a-sky color="#111827"></a-sky>
      <a-plane position="0 0 0" rotation="-90 0 0" width="7" height="11"
               textura-cuadricula="fondo: #1e293b; linea: #334155; repX: 12; repY: 18"></a-plane>
      <a-plane position="0 3.05 0" rotation="90 0 0" width="7" height="11" color="#0f172a"></a-plane>
      <a-box position="0 1.525 -5.5" width="7" height="3.05" depth="0.12" color="#1e293b"></a-box>
      <a-box position="0 1.525 5.5" width="7" height="3.05" depth="0.12" color="#1e293b"></a-box>
      <a-box position="-3.5 1.525 0" width="0.12" height="3.05" depth="11" color="#1e293b"></a-box>
      <a-box position="3.5 1.525 0" width="0.12" height="3.05" depth="11" color="#1e293b"></a-box>

      <a-box class="solido" position="0 0.45 -1.4" width="1.8" height="0.9" depth="0.8" color="#334155"></a-box>
      <a-box position="0 1.65 -1.4" width="2.4" height="1.05" depth="0.06" color="${colorTema || '#334155'}">
        <a-text value="${titulo || 'AREA EN DESARROLLO'}" align="center" color="#ffffff" position="0 0.18 0.04" width="2.8"></a-text>
        <a-text value="Crea su archivo HTML en la carpeta escenas/ para personalizarla" align="center" color="#e2e8f0" position="0 -0.14 0.04" width="1.9"></a-text>
      </a-box>

      <a-box class="interactuable" boton-hover position="1.8 1.45 -1.4" width="0.9" height="0.32" depth="0.06" color="#dc2626"
             ir-a-escena="archivo: escenas/lobby.html; colorLuz: #ffffff; intensidadLuz: 0.72; spawnX: 0; spawnZ: 1.45">
        <a-text value="Volver al Lobby" align="center" color="#ffffff" position="0 0 0.04" width="1.8"></a-text>
      </a-box>
    `;
  },

  // Carga un archivo de escena sin recargar la página ni salir de VR
  cargarEscena: async function (archivo, opciones = {}) {
    if (this.enTransicion) return;
    this.enTransicion = true;

    if (this.timerAlerta) {
      clearInterval(this.timerAlerta);
      this.timerAlerta = null;
    }

    if (!opciones.inmediato) {
      this.reproducirSonido('teletransporte');
      await this.animarTelon(1, 320);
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

    // Ajusta luz ambiental según el escenario
    const luz = document.querySelector('#luz-ambiente');
    if (luz) {
      luz.setAttribute('color', opciones.colorLuz || '#ffffff');
      luz.setAttribute('intensity', opciones.intensidadLuz !== undefined ? opciones.intensidadLuz : 0.72);
    }
    const luzDir = document.querySelector('#luz-dir');
    if (luzDir) {
      luzDir.setAttribute('intensity', opciones.intensidadDir !== undefined ? opciones.intensidadDir : 0.55);
    }

    // Reposiciona al jugador en el punto inicial de esa sala
    const rig = document.querySelector('#rig');
    if (rig) {
      rig.object3D.position.set(
        opciones.spawnX !== undefined ? opciones.spawnX : 0,
        0,
        opciones.spawnZ !== undefined ? opciones.spawnZ : 1.45
      );
    }

    this.recalcularColisiones();
    this.refrescarRaycasters();

    if (!opciones.inmediato) {
      await new Promise((r) => setTimeout(r, 120));
      await this.animarTelon(0, 380);
    }

    this.enTransicion = false;
  }
};

// 1. Movimiento con joystick derecho (Meta Quest) + WASD (PC) con colisiones y deslizamiento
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
    const radio = 0.28;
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

    // Soporte teclado en PC para pruebas rápidas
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

    // Comprueba X y Z por separado para deslizarse suavemente contra muebles y paredes
    if (!this.choca(actualX + dx, actualZ)) {
      rig.object3D.position.x = actualX + dx;
    }
    if (!this.choca(rig.object3D.position.x, actualZ + dz)) {
      rig.object3D.position.z = actualZ + dz;
    }
  }
});

// 2. Botón de teletransporte a otro archivo de escena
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

// 4. Textura procedural para piso de cerámica, cielo raso y grillas
AFRAME.registerComponent('textura-cuadricula', {
  schema: {
    fondo: { type: 'color', default: '#e5dfd2' },
    linea: { type: 'color', default: '#c5bca9' },
    repX: { type: 'number', default: 12 },
    repY: { type: 'number', default: 18 },
    grosor: { type: 'number', default: 5 }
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

// 5. Estación de computadora del laboratorio (escritorio + PC + silla azul/oscura)
AFRAME.registerComponent('estacion-pc', {
  init: function () {
    const partes = [
      // Tablero y estructura metálica
      { tag: 'a-box', pos: '0 0.74 0', w: 1.38, h: 0.04, d: 0.68, color: '#dcd6cb' },
      { tag: 'a-box', pos: '-0.64 0.36 -0.28', w: 0.04, h: 0.72, d: 0.04, color: '#374151' },
      { tag: 'a-box', pos: '0.64 0.36 -0.28', w: 0.04, h: 0.72, d: 0.04, color: '#374151' },
      { tag: 'a-box', pos: '-0.64 0.36 0.28', w: 0.04, h: 0.72, d: 0.04, color: '#374151' },
      { tag: 'a-box', pos: '0.64 0.36 0.28', w: 0.04, h: 0.72, d: 0.04, color: '#374151' },
      // Panel trasero del escritorio
      { tag: 'a-box', pos: '0 0.48 -0.29', w: 1.24, h: 0.45, d: 0.02, color: '#cbd5e1' },
      // Monitor negro con pantalla encendida
      { tag: 'a-box', pos: '-0.12 1.02 -0.14', w: 0.56, h: 0.34, d: 0.03, color: '#111827' },
      { tag: 'a-box', pos: '-0.12 1.02 -0.12', w: 0.52, h: 0.30, d: 0.01, color: '#1e3a5f' },
      { tag: 'a-box', pos: '-0.12 0.82 -0.15', w: 0.06, h: 0.14, d: 0.04, color: '#1f2937' },
      { tag: 'a-box', pos: '-0.12 0.77 -0.14', w: 0.22, h: 0.02, d: 0.16, color: '#1f2937' },
      // Teclado, mouse y torre CPU
      { tag: 'a-box', pos: '-0.14 0.77 0.11', w: 0.38, h: 0.02, d: 0.13, color: '#1f2937' },
      { tag: 'a-box', pos: '0.14 0.77 0.11', w: 0.06, h: 0.02, d: 0.09, color: '#1f2937' },
      { tag: 'a-box', pos: '0.44 0.96 -0.06', w: 0.2, h: 0.4, d: 0.4, color: '#181c22' },
      // Silla ergonómica
      { tag: 'a-box', pos: '-0.12 0.45 0.36', w: 0.44, h: 0.06, d: 0.42, color: '#1e3a8a' },
      { tag: 'a-box', pos: '-0.12 0.72 0.54', w: 0.42, h: 0.44, d: 0.05, color: '#1e3a8a' },
      { tag: 'a-cylinder', pos: '-0.12 0.23 0.36', r: 0.03, h: 0.4, color: '#27272a' },
      { tag: 'a-cylinder', pos: '-0.12 0.04 0.36', r: 0.22, h: 0.04, color: '#27272a' }
    ];

    partes.forEach((p) => {
      const el = document.createElement(p.tag);
      el.setAttribute('position', p.pos);
      el.setAttribute('color', p.color);
      if (p.tag === 'a-box') {
        el.setAttribute('width', p.w);
        el.setAttribute('height', p.h);
        el.setAttribute('depth', p.d);
      } else {
        el.setAttribute('radius', p.r);
        el.setAttribute('height', p.h);
      }
      this.el.appendChild(el);
    });
  }
});

// 6. Gabinete metálico alto del laboratorio
AFRAME.registerComponent('gabinete-lab', {
  init: function () {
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
      this.el.appendChild(box);
    });
  }
});

// 7. Lógica de la actividad de Software (alerta roja parpadeante + sonido)
AFRAME.registerComponent('opcion-codigo', {
  schema: {
    correcto: { type: 'boolean', default: false },
    mensaje: { type: 'string', default: '' }
  },
  init: function () {
    this.el.addEventListener('click', () => {
      if (window.MotorVR.timerAlerta) {
        clearInterval(window.MotorVR.timerAlerta);
        window.MotorVR.timerAlerta = null;
      }

      const pantallas = document.querySelectorAll('.pantalla-alerta');
      const textosAlerta = document.querySelectorAll('.texto-alerta');
      const estado = document.querySelector('#estado-compilacion');
      const luz = document.querySelector('#luz-ambiente');

      if (this.data.correcto) {
        window.MotorVR.reproducirSonido('exito');
        if (estado) {
          estado.setAttribute('value', 'COMPILACION EXITOSA: ' + this.data.mensaje);
          estado.setAttribute('color', '#4ade80');
        }
        pantallas.forEach((p) => {
          p.setAttribute('material', 'color: #052e16; emissive: #16a34a; emissiveIntensity: 0.85');
        });
        textosAlerta.forEach((t) => {
          t.setAttribute('value', 'BUILD OK\nSYSTEM ONLINE');
          t.setAttribute('color', '#bbf7d0');
        });
        if (luz) {
          luz.setAttribute('color', '#86efac');
          luz.setAttribute('intensity', 0.65);
        }
      } else {
        window.MotorVR.reproducirSonido('error');
        if (estado) {
          estado.setAttribute('value', 'ERROR DE COMPILACION: ' + this.data.mensaje);
          estado.setAttribute('color', '#f87171');
        }
        textosAlerta.forEach((t) => {
          t.setAttribute('value', '!! ERROR !!\nBUILD FAILED');
          t.setAttribute('color', '#fecaca');
        });

        // Parpadeo rojo en todas las pantallas laterales y en la luz del cuarto
        let encendido = true;
        const aplicarParpadeo = () => {
          pantallas.forEach((p) => {
            p.setAttribute(
              'material',
              encendido
                ? 'color: #7f1d1d; emissive: #ef4444; emissiveIntensity: 1.0'
                : 'color: #2a0a0a; emissive: #991b1b; emissiveIntensity: 0.35'
            );
          });
          if (luz) {
            luz.setAttribute('color', encendido ? '#ff3b3b' : '#450a0a');
            luz.setAttribute('intensity', encendido ? 0.85 : 0.35);
          }
          encendido = !encendido;
        };

        aplicarParpadeo();
        let ciclos = 0;
        window.MotorVR.timerAlerta = setInterval(() => {
          aplicarParpadeo();
          ciclos++;
          if (ciclos >= 7) {
            clearInterval(window.MotorVR.timerAlerta);
            window.MotorVR.timerAlerta = null;
          }
        }, 320);
      }
    });
  }
});