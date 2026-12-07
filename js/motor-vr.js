window.MotorVR = {
  obstaculos: [],
  limitesSala: { minX: -3.15, maxX: 3.15, minZ: -5.15, maxZ: 5.15 },
  enTransicion: false,
  audioCtx: null,
  timerAlerta: null,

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

  // Estado visual global: celeste brillante (normal), rojo parpadeante (error) o verde (exito)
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

    if (window.RetoSoftware && window.RetoSoftware.pantallaComp) {
      window.RetoSoftware.dibujarPantalla(estado);
    }
  },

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
    [150, 500, 1000].forEach((ms) => {
      setTimeout(() => {
        ['#leftHand', '#rightHand', '#cursor-mouse'].forEach((sel) => {
          const el = document.querySelector(sel);
          if (el && el.components && el.components.raycaster) {
            el.components.raycaster.refreshObjects();
          }
        });
      }, ms);
    });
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
    if (window.RetoSoftware) {
      window.RetoSoftware.limpiar();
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
        opciones.spawnZ !== undefined ? opciones.spawnZ : (esSoftware ? 1.5 : 1.45)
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

// ================= CONTROLADOR FUNCIONAL DEL RETO DE SOFTWARE =================
window.RetoSoftware = {
  pantallaComp: null,
  nivelActual: 0,
  bloqueado: false,
  completado: false,
  respuestaMostrada: '???',
  mensajeConsola: '> Selecciona la opción correcta en la consola central...',
  timerSiguiente: null,

  niveles: [
    {
      tipo: 'diagrama',
      titulo: 'NIVEL 1/3  |  DIAGRAMA DE FLUJO',
      consigna: 'Completa la condición del rombo para saber si es MAYOR DE EDAD:',
      opciones: [
        { label: 'A) edad >= 18', valor: 'edad >= 18', correcto: true, ok: '¡Correcto! Con 18 o más años entra a la rama SÍ.' },
        { label: 'B) edad = 0', valor: 'edad = 0', correcto: false, error: 'Error: eso asigna cero en vez de comparar si es mayor de edad.' },
        { label: 'C) edad < 5', valor: 'edad < 5', correcto: false, error: 'Error: esa condición solo se cumple para menores de 5 años.' }
      ]
    },
    {
      tipo: 'codigo',
      titulo: 'NIVEL 2/3  |  CONDICIONAL SIMPLE (IF)',
      consigna: 'Completa el código para imprimir "Aprobado" si la nota es 7 o mayor:',
      lineas: [
        'let nota = 8;',
        '',
        '??? (nota >= 7) {',
        '    console.log("Aprobado");',
        '}'
      ],
      opciones: [
        { label: 'A) else', valor: 'else', correcto: false, error: 'Error: else no lleva condición ni puede ir sin un if antes.' },
        { label: 'B) if', valor: 'if', correcto: true, ok: '¡Compilado! if evalúa la condición (nota >= 7).' },
        { label: 'C) print', valor: 'print', correcto: false, error: 'Error: print muestra texto, no evalúa condiciones.' }
      ]
    },
    {
      tipo: 'codigo',
      titulo: 'NIVEL 3/3  |  CONDICIONAL IF / ELSE',
      consigna: 'Completa la rama para cuando la batería NO es mayor a 20%:',
      lineas: [
        'let bateria = 15;',
        '',
        'if (bateria > 20) {',
        '    console.log("Bateria OK");',
        '} ??? {',
        '    console.log("Conectar cargador");',
        '}'
      ],
      opciones: [
        { label: 'A) if', valor: 'if', correcto: false, error: 'Error: un if siempre necesita una condición entre paréntesis.' },
        { label: 'B) then', valor: 'then', correcto: false, error: 'Error de sintaxis: "then" no es válido aquí.' },
        { label: 'C) else', valor: 'else', correcto: true, ok: '¡Excelente! else se ejecuta cuando la condición del if es falsa.' }
      ]
    }
  ],

  limpiar: function () {
    if (this.timerSiguiente) {
      clearTimeout(this.timerSiguiente);
      this.timerSiguiente = null;
    }
    this.pantallaComp = null;
  },

  iniciar: function (componentePantalla) {
    this.pantallaComp = componentePantalla;
    this.reiniciar();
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
    this.bloqueado = false;
    this.completado = false;
    this.cargarNivel(0);
  },

  cargarNivel: function (indice) {
    this.nivelActual = indice;
    this.bloqueado = false;
    this.completado = false;
    this.respuestaMostrada = '???';
    this.mensajeConsola = '> Selecciona la opción correcta en la consola central...';

    const nivel = this.niveles[indice];
    nivel.opciones.forEach((op, idx) => {
      const lbl = document.querySelector('#lbl-opt-' + idx);
      if (lbl) lbl.setAttribute('value', op.label);
      const btn = document.querySelector('#btn-opt-' + idx);
      if (btn) btn.setAttribute('color', '#0c4a6e');
    });

    window.MotorVR.aplicarEstadoSala('normal');
  },

  evaluar: function (indiceOpcion) {
    if (this.bloqueado || this.completado) return;

    if (window.MotorVR.timerAlerta) {
      clearInterval(window.MotorVR.timerAlerta);
      window.MotorVR.timerAlerta = null;
    }

    const nivel = this.niveles[this.nivelActual];
    const elegida = nivel.opciones[indiceOpcion];
    const btn = document.querySelector('#btn-opt-' + indiceOpcion);

    if (elegida.correcto) {
      this.bloqueado = true;
      this.respuestaMostrada = elegida.valor;
      if (btn) btn.setAttribute('color', '#16a34a');
      window.MotorVR.reproducirSonido('exito');

      if (this.nivelActual < this.niveles.length - 1) {
        this.mensajeConsola = 'COMPILACIÓN EXITOSA: ' + elegida.ok + '  Cargando siguiente nivel...';
        window.MotorVR.aplicarEstadoSala('exito');
        this.timerSiguiente = setTimeout(() => {
          if (this.pantallaComp) {
            this.cargarNivel(this.nivelActual + 1);
          }
        }, 2200);
      } else {
        this.completado = true;
        this.mensajeConsola = '¡MISIÓN COMPLETADA (3/3)! Pulsa "Reiniciar Reto" si quieres practicar de nuevo.';
        window.MotorVR.aplicarEstadoSala('exito');
      }
    } else {
      if (btn) {
        btn.setAttribute('color', '#dc2626');
        setTimeout(() => {
          if (!this.bloqueado && !this.completado && btn) btn.setAttribute('color', '#0c4a6e');
        }, 900);
      }
      this.respuestaMostrada = '???';
      this.mensajeConsola = 'ERROR: ' + elegida.error;
      window.MotorVR.reproducirSonido('error');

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
  },

  dibujarPantalla: function (estado) {
    if (!this.pantallaComp) return;
    const ctx = this.pantallaComp.ctx;
    const W = 1280;
    const H = 720;

    // Paleta dinamica segun estado: celeste, rojo alerta o verde exito
    const paletas = {
      normal: {
        bg1: '#0e415e',
        bg2: '#072236',
        borde: '#67e8f9',
        acento: '#22d3ee',
        caja: 'rgba(6, 28, 44, 0.78)',
        hueco: '#facc15',
        consola: '#bae6fd'
      },
      errorOn: {
        bg1: '#7f1d1d',
        bg2: '#350808',
        borde: '#f87171',
        acento: '#ef4444',
        caja: 'rgba(48, 8, 8, 0.85)',
        hueco: '#fca5a5',
        consola: '#fecaca'
      },
      errorOff: {
        bg1: '#3b0a0a',
        bg2: '#1a0404',
        borde: '#991b1b',
        acento: '#7f1d1d',
        caja: 'rgba(26, 4, 4, 0.9)',
        hueco: '#f87171',
        consola: '#fca5a5'
      },
      exito: {
        bg1: '#14532d',
        bg2: '#052e16',
        borde: '#4ade80',
        acento: '#22c55e',
        caja: 'rgba(6, 40, 20, 0.82)',
        hueco: '#86efac',
        consola: '#dcfce7'
      }
    };

    const p = paletas[estado] || paletas.normal;

    // Fondo con degradado
    const grad = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.65);
    grad.addColorStop(0, p.bg1);
    grad.addColorStop(1, p.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Cuadricula sutil
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // Marco exterior y barra superior
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, W - 24, H - 24);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(12, 12, W - 24, 58);

    const nivel = this.niveles[this.nivelActual];

    // Titulo del nivel e indicadores de progreso (1, 2, 3)
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(this.completado ? 'RETO COMPLETADO  |  INGENIERÍA EN SOFTWARE' : nivel.titulo, 36, 49);

    for (let i = 0; i < 3; i++) {
      const cx = W - 130 + i * 38;
      ctx.beginPath();
      ctx.arc(cx, 41, 11, 0, Math.PI * 2);
      if (i < this.nivelActual || this.completado) {
        ctx.fillStyle = '#4ade80';
        ctx.fill();
      } else if (i === this.nivelActual) {
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }

    // Consigna principal
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 27px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      this.completado ? '¡Superaste el diagrama de flujo y los ejercicios de if / else!' : nivel.consigna,
      W / 2,
      114
    );

    // Contenido central: Diagrama de flujo (Nivel 1) o Editor de código (Niveles 2 y 3)
    if (nivel.tipo === 'diagrama') {
      this.dibujarDiagramaFlujo(ctx, p);
    } else {
      this.dibujarCodigo(ctx, nivel, p);
    }

    // Barra inferior de consola / resultado
    ctx.fillStyle = p.caja;
    ctx.fillRect(36, 616, W - 72, 68);
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 616, W - 72, 68);

    ctx.fillStyle = p.consola;
    ctx.font = 'bold 23px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(this.mensajeConsola, W / 2, 658);

    this.pantallaComp.tex.needsUpdate = true;
  },

  dibujarFlecha: function (ctx, x1, y1, x2, y2, color) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const ang = Math.atan2(y2 - y1, x2 - x1);
    const tam = 12;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - tam * Math.cos(ang - 0.45), y2 - tam * Math.sin(ang - 0.45));
    ctx.lineTo(x2 - tam * Math.cos(ang + 0.45), y2 - tam * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
  },

  dibujarOvalo: function (ctx, cx, cy, w, h, texto, p) {
    const r = h / 2;
    ctx.fillStyle = p.caja;
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, cy - h / 2, w, h, r);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(texto, cx, cy + 8);
  },

  dibujarDiagramaFlujo: function (ctx, p) {
    // 1. INICIO (Ovalo)
    this.dibujarOvalo(ctx, 640, 166, 180, 48, 'INICIO', p);
    this.dibujarFlecha(ctx, 640, 190, 640, 218, p.borde);

    // 2. LEER EDAD (Paralelogramo de entrada)
    ctx.fillStyle = p.caja;
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(525, 218);
    ctx.lineTo(780, 218);
    ctx.lineTo(755, 272);
    ctx.lineTo(500, 272);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Leer edad', 640, 253);

    this.dibujarFlecha(ctx, 640, 272, 640, 304, p.borde);

    // 3. ROMBO DE DECISION (Destacado)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.strokeStyle = p.hueco;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(640, 304);
    ctx.lineTo(810, 376);
    ctx.lineTo(640, 448);
    ctx.lineTo(470, 376);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = p.hueco;
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(this.respuestaMostrada === '???' ? '¿ ??? ?' : this.respuestaMostrada, 640, 386);

    // 4. Rama IZQUIERDA (SI)
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(470, 376);
    ctx.lineTo(270, 376);
    ctx.stroke();
    this.dibujarFlecha(ctx, 270, 376, 270, 424, p.borde);

    ctx.fillStyle = '#86efac';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('SÍ', 370, 362);

    ctx.fillStyle = p.caja;
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 4;
    ctx.fillRect(110, 424, 320, 62);
    ctx.strokeRect(110, 424, 320, 62);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 23px monospace';
    ctx.fillText('Imprimir "Es mayor"', 270, 463);

    // Conector izquierdo hacia FIN
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(270, 486);
    ctx.lineTo(270, 554);
    ctx.stroke();
    this.dibujarFlecha(ctx, 270, 554, 548, 554, p.borde);

    // 5. Rama DERECHA (NO)
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(810, 376);
    ctx.lineTo(1010, 376);
    ctx.stroke();
    this.dibujarFlecha(ctx, 1010, 376, 1010, 424, p.borde);

    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('NO', 910, 362);

    ctx.fillStyle = p.caja;
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 4;
    ctx.fillRect(850, 424, 320, 62);
    ctx.strokeRect(850, 424, 320, 62);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 23px monospace';
    ctx.fillText('Imprimir "Es menor"', 1010, 463);

    // Conector derecho hacia FIN
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(1010, 486);
    ctx.lineTo(1010, 554);
    ctx.stroke();
    this.dibujarFlecha(ctx, 1010, 554, 732, 554, p.borde);

    // 6. FIN (Ovalo)
    this.dibujarOvalo(ctx, 640, 554, 180, 48, 'FIN', p);
  },

  dibujarCodigo: function (ctx, nivel, p) {
    // Ventana de editor de codigo
    ctx.fillStyle = p.caja;
    ctx.fillRect(110, 146, 1060, 438);
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 4;
    ctx.strokeRect(110, 146, 1060, 438);

    // Columna de numeros de linea
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(110, 146, 76, 438);

    const inicioY = 208;
    const saltoY = 54;

    nivel.lineas.forEach((lineaOriginal, idx) => {
      const y = inicioY + idx * saltoY;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.font = '26px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(String(idx + 1).padStart(2, '0'), 170, y);

      ctx.textAlign = 'left';
      ctx.font = 'bold 34px monospace';

      if (lineaOriginal.includes('???')) {
        const partes = lineaOriginal.split('???');
        const antes = partes[0];
        const despues = partes[1] || '';
        const textoHueco = this.respuestaMostrada;

        let cursorX = 215;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(antes, cursorX, y);
        cursorX += ctx.measureText(antes).width;

        const anchoHueco = ctx.measureText(textoHueco).width + 26;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fillRect(cursorX - 6, y - 34, anchoHueco, 46);
        ctx.strokeStyle = p.hueco;
        ctx.lineWidth = 3;
        ctx.strokeRect(cursorX - 6, y - 34, anchoHueco, 46);

        ctx.fillStyle = p.hueco;
        ctx.fillText(textoHueco, cursorX + 7, y);
        cursorX += anchoHueco + 6;

        ctx.fillStyle = '#ffffff';
        ctx.fillText(despues, cursorX, y);
      } else {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(lineaOriginal, 215, y);
      }
    });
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

// 4. Botones directos del ejercicio (sin retrasos ni fallos de clic)
AFRAME.registerComponent('boton-respuesta', {
  schema: { indice: { type: 'number', default: 0 } },
  init: function () {
    this.el.addEventListener('click', () => {
      window.RetoSoftware.evaluar(this.data.indice);
    });
  }
});

AFRAME.registerComponent('boton-reiniciar', {
  init: function () {
    this.el.addEventListener('click', () => {
      window.RetoSoftware.reiniciar();
    });
  }
});

// 5. Pantalla gigante dinámica del ejercicio (Diagrama de flujo + Código)
AFRAME.registerComponent('pantalla-ejercicio', {
  init: function () {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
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

// 6. Textura procedural para pisos y techos con cuadrícula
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

// 7. Generador de pantallas HUD perimetrales en celeste luminoso
AFRAME.registerComponent('pantalla-hud', {
  schema: {
    tipo: { type: 'string', default: 'codigo' }
  },
  init: function () {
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
    for (let x = 0; x < W; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(10, 10, W - 20, H - 20);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(10, 10, W - 20, 38);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px monospace';

    const tipo = this.data.tipo;

    if (tipo === 'codigo') {
      ctx.fillText('MODULE // KERNEL_RUNTIME.CPP', 28, 35);
      ctx.fillStyle = 'rgba(20, 42, 54, 0.35)';
      ctx.fillRect(26, 62, 590, 420);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 2;
      ctx.strokeRect(26, 62, 590, 420);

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
        ctx.fillStyle = '#ffffff';
        ctx.fillText(String(idx + 1).padStart(2, '0') + '  ' + txt, 40, 92 + idx * 21);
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
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(30, 64, 964, 195);

      for (let i = 0; i < 24; i++) {
        const h = 40 + ((i * 37 + 19) % 130);
        ctx.fillStyle = i % 3 === 0 ? '#ffffff' : 'rgba(255, 255, 255, 0.8)';
        ctx.fillRect(52 + i * 38, 246 - h, 24, h);
      }

      ctx.fillStyle = 'rgba(20, 42, 54, 0.32)';
      ctx.fillRect(30, 280, 964, 200);
      ctx.strokeRect(30, 280, 964, 200);
      ctx.beginPath();
      ctx.moveTo(45, 462);
      for (let i = 0; i <= 30; i++) {
        const px = 45 + i * 31;
        const py = 380 + Math.sin(i * 0.55) * 48 + Math.cos(i * 1.1) * 18;
        ctx.lineTo(px, py);
      }
      ctx.lineTo(975, 462);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.stroke();
    } else if (tipo === 'telemetria') {
      ctx.fillText('DIAGNOSTICS // CORE RINGS & WAVEFORM', 28, 35);
      [255, 745].forEach((cx, idx) => {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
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

      ctx.fillStyle = 'rgba(20, 42, 54, 0.32)';
      ctx.fillRect(36, 320, 952, 160);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(36, 320, 952, 160);
      for (let i = 0; i < 36; i++) {
        const h = 24 + Math.abs(Math.sin(i * 0.45)) * 112;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(54 + i * 25.5, 466 - h, 14, h);
      }
    } else if (tipo === 'nodos') {
      ctx.fillText('ARCHITECTURE // DISTRIBUTED NETWORK MAP', 28, 35);
      const pts = [
        [160, 150], [380, 120], [620, 160], [840, 130],
        [240, 310], [500, 270], [740, 330], [420, 420], [860, 410]
      ];
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 3;
      const enlaces = [[0,1],[1,2],[2,3],[0,4],[1,5],[2,5],[2,6],[4,5],[4,7],[5,7],[5,6],[6,8],[3,6]];
      enlaces.forEach(([a, b]) => {
        ctx.beginPath();
        ctx.moveTo(pts[a][0], pts[a][1]);
        ctx.lineTo(pts[b][0], pts[b][1]);
        ctx.stroke();
      });
      pts.forEach(([x, y], i) => {
        ctx.fillStyle = '#3c5563';
        ctx.beginPath(); ctx.arc(x, y, 25, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 17px monospace';
        ctx.fillText('N' + (i + 1), x - 11, y + 6);
      });
    } else if (tipo === 'terminal') {
      ctx.fillText('SYSTEM LOGS // LIVE COMPILER STREAM', 28, 35);
      ctx.fillStyle = 'rgba(18, 38, 48, 0.42)';
      ctx.fillRect(26, 62, W - 52, 420);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(26, 62, W - 52, 420);
      const logs = [
        '[00:01.14] INIT  >> Mounting virtual lab filesystem... OK',
        '[00:01.48] NET   >> Handshake port 8080 TLS 1.3 established',
        '[00:02.02] GPU   >> WebXR render target 90Hz locked',
        '[00:02.39] CORE  >> Loading logic & syntax analyzer module',
        '[00:03.11] MEM   >> Heap allocated: 4096 MB (0 leaks)',
        '[00:03.85] SEC   >> Firewall integrity check PASSED',
        '[00:04.22] NODE1 >> Worker cluster synced (latency 1.4ms)',
        '[00:04.90] NODE2 >> Ready for user compilation input',
        '[00:05.12] WATCH >> Perimeter alert array ARMED',
        '[00:05.45] SYS   >> Waiting for command on central console...'
      ];
      ctx.font = '21px monospace';
      ctx.fillStyle = '#ffffff';
      logs.forEach((linea, i) => {
        ctx.fillText(linea, 42, 98 + i * 37);
      });
    } else {
      ctx.fillText('CONSOLE // MONITOR', 28, 35);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(260, 280, 120, 0, Math.PI * 1.5); ctx.stroke();
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = '#ffffff';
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
      mesh.material.color.set('#67e8f9');
      mesh.material.emissive.set('#38d9f5');
      mesh.material.emissiveIntensity = 0.95;
      mesh.material.roughness = 0.2;
      mesh.material.needsUpdate = true;
    };
    if (this.el.getObject3D('mesh')) aplicar();
    else this.el.addEventListener('object3dset', aplicar);
  }
});

// 8. Muebles del Lobby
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