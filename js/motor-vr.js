window.MotorVR = {
  obstaculos: [],
  limitesSala: { minX: -3.15, maxX: 3.15, minZ: -5.15, maxZ: 5.15 },
  enTransicion: false,
  audioCtx: null,
  timerAlerta: null,

  // Disparo instantaneo al apretar el gatillo en VR (evita fallos por temblor) y clic normal en PC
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

    // Actualiza todas las pantallas perimetrales (cambian textura a ERROR 404/500 y parpadean)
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

  // Refresca TODOS los raycasters activos (izquierdo, derecho y mouse) sin depender de IDs
  refrescarRaycasters: function () {
    const actualizar = () => {
      document.querySelectorAll('[raycaster]').forEach((el) => {
        if (el.components && el.components.raycaster) {
          el.components.raycaster.refreshObjects();
        }
      });
    };
    actualizar();
    [80, 260, 650, 1200].forEach((ms) => setTimeout(actualizar, ms));
  },

  // Compatible con WebXR: usa setInterval en lugar de window.requestAnimationFrame
  animarTelon: function (opacidadDestino, duracionMs) {
    return new Promise((resolve) => {
      const telon = document.querySelector('#telon-transicion');
      if (!telon) return resolve();

      const mat = telon.getAttribute('material');
      const inicio = mat && mat.opacity !== undefined ? parseFloat(mat.opacity) : 0;
      const t0 = performance.now();
      telon.setAttribute('visible', true);

      const intervalo = setInterval(() => {
        const p = Math.min(1, (performance.now() - t0) / duracionMs);
        const valor = inicio + (opacidadDestino - inicio) * p;
        telon.setAttribute('material', 'opacity', valor);

        if (p >= 1) {
          clearInterval(intervalo);
          if (opacidadDestino === 0) telon.setAttribute('visible', false);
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
      }
    } finally {
      this.enTransicion = false;
    }
  }
};

// ================= CONTROLADOR INTUITIVO DEL RETO DE SOFTWARE (5 NIVELES) =================
window.RetoSoftware = {
  pantallaComp: null,
  nivelActual: 0,
  bloqueado: false,
  completado: false,
  mostrandoFelicidades: false,
  mensajeFelicidades: '',
  respuestaMostrada: '',
  mensajeConsola: 'PASO 1: Mira el cuadro AMARILLO [ ? ]   |   PASO 2: Pulsa A, B o C en la consola frente a ti',
  timerSiguiente: null,
  coloresBotones: ['#ea580c', '#9333ea', '#2563eb'],
  letras: ['A', 'B', 'C'],

  niveles: [
    {
      tipo: 'diagrama',
      titulo: 'NIVEL 1 DE 5  •  DIAGRAMA DE FLUJO (LUZ AUTOMÁTICA)',
      consigna: 'El sensor detecta que el cuarto ESTÁ OSCURO. ¿Qué debe ir en el cuadro AMARILLO?',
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
          error: 'ERROR 404: Apagar el Wi-Fi no ilumina el cuarto. Intenta otra opción.'
        },
        {
          textoPantalla: 'Cerrar la ventana',
          textoBoton: 'C) Cerrar la ventana',
          valor: 'Cerrar la ventana',
          correcto: false,
          error: 'ERROR 404: Cerrar la ventana no enciende la luz. Prueba de nuevo.'
        }
      ]
    },
    {
      tipo: 'bloques-if',
      titulo: 'NIVEL 2 DE 5  •  REGLA "SI" (IF)  —  BATERÍA DEL CELULAR',
      consigna: 'Completa la acción: SI la batería baja de 20%, ¿qué debe hacer el celular?',
      opciones: [
        {
          textoPantalla: 'Subir brillo al 100%',
          textoBoton: 'A) Subir brillo 100%',
          valor: 'Subir brillo al 100%',
          correcto: false,
          error: 'ERROR 500: Subir el brillo gastaría la batería aún más rápido.'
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
          error: 'ERROR 403: No tiene sentido borrar fotos cuando queda poca batería.'
        }
      ]
    },
    {
      tipo: 'bloques-ifelse',
      titulo: 'NIVEL 3 DE 5  •  REGLA "SI / SINO" (IF / ELSE)  —  PUERTA CON CLAVE',
      consigna: 'Si la clave NO es correcta, debe pasar lo de abajo. ¿Qué palabra falta en el cuadro AMARILLO?',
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
          error: 'ERROR 404: "INICIO" solo va al principio del programa, no en el camino contrario.'
        },
        {
          textoPantalla: 'APAGAR',
          textoBoton: 'C) APAGAR',
          valor: 'APAGAR',
          correcto: false,
          error: 'ERROR 500: "APAGAR" no sirve para elegir el camino alternativo.'
        }
      ]
    },
    {
      tipo: 'bloques-bucle',
      titulo: 'NIVEL 4 DE 5  •  BUCLE "REPETIR" (FOR)  —  RIEGO AUTOMÁTICO',
      consigna: 'El robot debe regar 5 plantas seguidas sin copiar el código 5 veces. ¿Qué bloque va arriba?',
      opciones: [
        {
          textoPantalla: 'DETENER (stop)',
          textoBoton: 'A) DETENER (stop)',
          valor: 'DETENER (stop)',
          correcto: false,
          error: 'ERROR 403: "DETENER" frenaría al robot antes de regar las plantas.'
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
          error: 'ERROR 404: No queremos borrar nada, sino repetir el riego 5 veces.'
        }
      ]
    },
    {
      tipo: 'bloques-variable',
      titulo: 'NIVEL 5 DE 5  •  VARIABLES  —  PUNTAJE DEL VIDEOJUEGO',
      consigna: 'El jugador tiene 10 puntos y atrapa una moneda de +5. ¿Cuánto vale la variable "puntos" ahora?',
      opciones: [
        {
          textoPantalla: 'puntos = 5',
          textoBoton: 'A) puntos = 5',
          valor: 'puntos = 5',
          correcto: false,
          error: 'ERROR 500: 5 es solo la moneda; debes sumarla a los 10 puntos iniciales.'
        },
        {
          textoPantalla: 'puntos = 10',
          textoBoton: 'B) puntos = 10',
          valor: 'puntos = 10',
          correcto: false,
          error: 'ERROR 404: Si sigue en 10, no se sumó la moneda a la variable.'
        },
        {
          textoPantalla: 'puntos = 15',
          textoBoton: 'C) puntos = 15',
          valor: 'puntos = 15',
          correcto: true,
          ok: 'Una variable guarda valores que cambian durante el programa: 10 + 5 = 15.'
        }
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
    this.mostrandoFelicidades = false;
    this.mensajeFelicidades = '';
    this.cargarNivel(0);
  },

  cargarNivel: function (indice) {
    this.nivelActual = indice;
    this.bloqueado = false;
    this.completado = false;
    this.mostrandoFelicidades = false;
    this.mensajeFelicidades = '';
    this.respuestaMostrada = '';
    this.mensajeConsola = 'PASO 1: Mira el cuadro AMARILLO [ ? ]   |   PASO 2: Pulsa A, B o C en la consola frente a ti';

    const nivel = this.niveles[indice];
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
      this.mostrandoFelicidades = true;
      this.mensajeFelicidades = elegida.ok;
      if (btn) btn.setAttribute('color', '#16a34a');
      window.MotorVR.reproducirSonido('exito');

      if (this.nivelActual < this.niveles.length - 1) {
        this.mensajeConsola = '★ ¡FELICIDADES! Respuesta correcta. Cargando Nivel ' + (this.nivelActual + 2) + ' de ' + this.niveles.length + '...';
        window.MotorVR.aplicarEstadoSala('exito');
        this.timerSiguiente = setTimeout(() => {
          if (this.pantallaComp) {
            this.cargarNivel(this.nivelActual + 1);
          }
        }, 2600);
      } else {
        this.completado = true;
        this.mensajeConsola = '★ ¡FELICIDADES! COMPLETASTE LOS 5 NIVELES. Pulsa "Reiniciar Reto" para jugar otra vez.';
        window.MotorVR.aplicarEstadoSala('exito');
      }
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
      this.mostrandoFelicidades = false;
      this.mensajeConsola = elegida.error;
      window.MotorVR.reproducirSonido('error');

      // Parpadeo continuo de pantallas con mensajes de error (ERROR 404 / 500 / 403) hasta corregir o reiniciar
      let encendido = true;
      window.MotorVR.aplicarEstadoSala('errorOn');
      window.MotorVR.timerAlerta = setInterval(() => {
        encendido = !encendido;
        window.MotorVR.aplicarEstadoSala(encendido ? 'errorOn' : 'errorOff');
      }, 380);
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
    if (!this.pantallaComp) return;
    const ctx = this.pantallaComp.ctx;
    const W = 1920;
    const H = 700;

    const paletas = {
      normal: {
        fondo: '#061322',
        panel: '#0a1f36',
        borde: '#38d9f5',
        headerBg: '#0c3554',
        tituloColor: '#7dd3fc',
        barraFondo: '#082540',
        barraTexto: '#fde047'
      },
      errorOn: {
        fondo: '#2a0606',
        panel: '#420a0a',
        borde: '#ff3b3b',
        headerBg: '#7f1d1d',
        tituloColor: '#fecaca',
        barraFondo: '#991b1b',
        barraTexto: '#ffffff'
      },
      errorOff: {
        fondo: '#170404',
        panel: '#240707',
        borde: '#991b1b',
        headerBg: '#450a0a',
        tituloColor: '#fca5a5',
        barraFondo: '#450a0a',
        barraTexto: '#fecaca'
      },
      exito: {
        fondo: '#052212',
        panel: '#08361c',
        borde: '#4ade80',
        headerBg: '#14532d',
        tituloColor: '#bbf7d0',
        barraFondo: '#166534',
        barraTexto: '#ffffff'
      }
    };

    const p = paletas[estado] || paletas.normal;
    const nivel = this.niveles[this.nivelActual];
    const totalNiveles = this.niveles.length;

    ctx.fillStyle = p.fondo;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, W - 16, H - 16);

    ctx.fillStyle = p.headerBg;
    ctx.fillRect(14, 14, W - 28, 66);

    ctx.fillStyle = p.tituloColor;
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      this.completado ? '★  RETO DE SOFTWARE COMPLETADO (5 DE 5)  ★' : nivel.titulo,
      38,
      57
    );

    // 5 indicadores de progreso en la esquina superior derecha
    for (let i = 0; i < totalNiveles; i++) {
      const cx = W - 246 + i * 48;
      ctx.beginPath();
      ctx.arc(cx, 47, 16, 0, Math.PI * 2);
      if (i < this.nivelActual || this.completado || (i === this.nivelActual && this.mostrandoFelicidades)) {
        ctx.fillStyle = '#22c55e';
        ctx.fill();
      } else if (i === this.nivelActual) {
        ctx.fillStyle = '#facc15';
        ctx.fill();
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fill();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.fillStyle = (i === this.nivelActual && !this.completado && !this.mostrandoFelicidades) ? '#000000' : '#ffffff';
      ctx.font = 'bold 19px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), cx, 54);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 33px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      this.completado ? '¡Dominaste diagramas de flujo, SI/SINO, bucles y variables!' : nivel.consigna,
      W / 2,
      126
    );

    // Panel izquierdo del ejercicio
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

    // Panel derecho de opciones A / B / C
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

    // Barra inferior de estado
    this.rectRedondeado(ctx, 36, 618, W - 72, 62, 12);
    ctx.fillStyle = p.barraFondo;
    ctx.fill();
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = p.barraTexto;
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.mensajeConsola, W / 2, 658);

    // Cartel destacado de "¡FELICIDADES!" en cada acierto antes de avanzar
    if (this.mostrandoFelicidades || this.completado) {
      this.dibujarCartelFelicidades(ctx, W, H);
    }

    this.pantallaComp.tex.needsUpdate = true;
  },

  dibujarCartelFelicidades: function (ctx, W, H) {
    ctx.fillStyle = 'rgba(3, 22, 12, 0.78)';
    ctx.fillRect(14, 82, W - 28, H - 154);

    const cardW = 1420;
    const cardH = 420;
    const cardX = (W - cardW) / 2;
    const cardY = 160;

    this.rectRedondeado(ctx, cardX, cardY, cardW, cardH, 28);
    ctx.fillStyle = '#064e3b';
    ctx.fill();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 10;
    ctx.stroke();

    // Franja superior dorada
    this.rectRedondeado(ctx, cardX + 380, cardY + 26, 660, 52, 26);
    ctx.fillStyle = '#15803d';
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      this.completado ? '★  MISION CUMPLIDA  •  5 DE 5  ★' : '★  RESPUESTA CORRECTA  •  NIVEL ' + (this.nivelActual + 1) + ' SUPERADO  ★',
      W / 2,
      cardY + 62
    );

    // Titulo gigante ¡FELICIDADES!
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 92px sans-serif';
    ctx.fillText('¡FELICIDADES!', W / 2, cardY + 186);

    // Explicacion del aprendizaje
    ctx.fillStyle = '#dcfce7';
    ctx.font = 'bold 31px sans-serif';
    ctx.fillText(this.mensajeFelicidades, W / 2, cardY + 258);

    // Insignia inferior de siguiente nivel
    this.rectRedondeado(ctx, cardX + 310, cardY + 308, 800, 72, 36);
    ctx.fillStyle = '#16a34a';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 32px sans-serif';
    ctx.fillText(
      this.completado
        ? '✔  ¡COMPLETASTE TODOS LOS EJERCICIOS DE SOFTWARE!'
        : '▶  Pasando al Nivel ' + (this.nivelActual + 2) + ' de ' + this.niveles.length + '...',
      W / 2,
      cardY + 355
    );
  },

  dibujarDiagramaFlujo: function (ctx) {
    const cx = 678;

    this.rectRedondeado(ctx, cx - 105, 166, 210, 48, 24);
    ctx.fillStyle = '#15803d';
    ctx.fill();
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('INICIO', cx, 199);

    this.dibujarFlecha(ctx, cx, 214, cx, 246, '#7dd3fc');

    ctx.beginPath();
    ctx.moveTo(cx, 246);
    ctx.lineTo(cx + 195, 316);
    ctx.lineTo(cx, 386);
    ctx.lineTo(cx - 195, 316);
    ctx.closePath();
    ctx.fillStyle = '#0369a1';
    ctx.fill();
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 29px sans-serif';
    ctx.fillText('¿ESTÁ OSCURO?', cx, 326);

    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx - 195, 316);
    ctx.lineTo(295, 316);
    ctx.stroke();
    this.dibujarFlecha(ctx, 295, 316, 295, 392, '#4ade80');

    this.rectRedondeado(ctx, 355, 290, 74, 42, 10);
    ctx.fillStyle = '#16a34a';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 25px sans-serif';
    ctx.fillText('SÍ', 392, 320);

    const acertado = this.respuestaMostrada !== '';
    this.rectRedondeado(ctx, 78, 394, 434, 96, 16);
    ctx.fillStyle = acertado ? '#16a34a' : '#facc15';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = acertado ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 31px sans-serif';
    ctx.fillText(acertado ? '✔  ' + this.respuestaMostrada : '?   AQUÍ VA TU RESPUESTA', 295, 444);

    if (!acertado) {
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText('Elige A, B o C en la consola', 295, 474);
    }

    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(295, 490);
    ctx.lineTo(295, 558);
    ctx.stroke();
    this.dibujarFlecha(ctx, 295, 558, cx - 108, 558, '#7dd3fc');

    ctx.strokeStyle = '#f87171';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx + 195, 316);
    ctx.lineTo(1062, 316);
    ctx.stroke();
    this.dibujarFlecha(ctx, 1062, 316, 1062, 392, '#f87171');

    this.rectRedondeado(ctx, 926, 290, 78, 42, 10);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 25px sans-serif';
    ctx.fillText('NO', 965, 320);

    this.rectRedondeado(ctx, 858, 394, 408, 96, 16);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('Dejar la luz apagada', 1062, 452);

    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(1062, 490);
    ctx.lineTo(1062, 558);
    ctx.stroke();
    this.dibujarFlecha(ctx, 1062, 558, cx + 108, 558, '#7dd3fc');

    this.rectRedondeado(ctx, cx - 105, 534, 210, 48, 24);
    ctx.fillStyle = '#15803d';
    ctx.fill();
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('FIN', cx, 567);
  },

  dibujarBloquesIf: function (ctx) {
    const acertado = this.respuestaMostrada !== '';

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('PISTA: Un bloque "SI (if)" ejecuta una acción solo cuando la condición es verdadera.', 82, 198);

    this.rectRedondeado(ctx, 82, 224, 1180, 86, 14);
    ctx.fillStyle = '#1d4ed8';
    ctx.fill();
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 38px monospace';
    ctx.fillText('SI  (if)', 112, 280);

    this.rectRedondeado(ctx, 315, 238, 430, 58, 12);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('bateria < 20%', 530, 278);

    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('ENTONCES  {', 780, 278);

    this.rectRedondeado(ctx, 165, 336, 860, 108, 16);
    ctx.fillStyle = acertado ? '#16a34a' : '#facc15';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = acertado ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      acertado ? '✔   ' + this.respuestaMostrada : '?   AQUÍ VA LA ACCIÓN QUE FALTA',
      595,
      402
    );

    if (!acertado) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('◄── ELIGE AQUÍ', 1048, 398);
    }

    this.rectRedondeado(ctx, 82, 470, 380, 74, 14);
    ctx.fillStyle = '#1d4ed8';
    ctx.fill();
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('}  FIN SI', 118, 518);
  },

  dibujarBloquesIfElse: function (ctx) {
    const acertado = this.respuestaMostrada !== '';

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('PISTA: Si la clave SÍ es correcta abre la puerta; necesitamos la palabra para el caso contrario.', 82, 192);

    this.rectRedondeado(ctx, 82, 212, 1180, 68, 12);
    ctx.fillStyle = '#1d4ed8';
    ctx.fill();
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 32px monospace';
    ctx.fillText('SI (if)', 110, 256);

    this.rectRedondeado(ctx, 290, 222, 460, 48, 10);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('clave == correcta', 520, 256);

    ctx.fillStyle = '#e0f2fe';
    ctx.textAlign = 'left';
    ctx.fillText('{', 780, 256);

    this.rectRedondeado(ctx, 165, 292, 820, 64, 12);
    ctx.fillStyle = '#15803d';
    ctx.fill();
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 29px sans-serif';
    ctx.fillText('✔   Abrir la puerta  ("Bienvenido")', 200, 334);

    this.rectRedondeado(ctx, 82, 372, 760, 82, 14);
    ctx.fillStyle = acertado ? '#16a34a' : '#facc15';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = acertado ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      acertado ? '}  ' + this.respuestaMostrada + '  {' : '}  [ ? PALABRA QUE FALTA ]  {',
      462,
      424
    );

    if (!acertado) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('◄── CAMINO CONTRARIO', 870, 422);
    }

    this.rectRedondeado(ctx, 165, 470, 820, 64, 12);
    ctx.fillStyle = '#991b1b';
    ctx.fill();
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 29px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('✖   Mostrar "Clave incorrecta"', 200, 512);

    ctx.fillStyle = '#93c5fd';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('}  FIN', 96, 580);
  },

  dibujarBloquesBucle: function (ctx) {
    const acertado = this.respuestaMostrada !== '';

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('PISTA: Un bucle (ciclo) permite repetir una misma acción varias veces sin escribirla de nuevo.', 82, 196);

    // Bloque superior amarillo (falta el bucle)
    this.rectRedondeado(ctx, 86, 224, 830, 92, 16);
    ctx.fillStyle = acertado ? '#16a34a' : '#facc15';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = acertado ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 36px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      acertado ? '✔   ' + this.respuestaMostrada + '   {' : '?   [ BLOQUE QUE FALTA ]   {',
      501,
      282
    );

    if (!acertado) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('◄── ELIGE AQUÍ', 944, 279);
    }

    // Accion dentro del bucle
    this.rectRedondeado(ctx, 170, 344, 746, 102, 14);
    ctx.fillStyle = '#0369a1';
    ctx.fill();
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 31px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▶   Regar 1 planta y avanzar a la siguiente', 543, 406);

    // Bloque de cierre del bucle
    this.rectRedondeado(ctx, 86, 474, 460, 74, 14);
    ctx.fillStyle = '#1d4ed8';
    ctx.fill();
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 33px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('}   FIN DEL CICLO', 120, 522);

    // Flecha visual de retorno (vuelve arriba a repetir)
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(546, 511);
    ctx.lineTo(1060, 511);
    ctx.lineTo(1060, 395);
    ctx.stroke();
    this.dibujarFlecha(ctx, 1060, 395, 926, 395, '#4ade80');

    this.rectRedondeado(ctx, 972, 424, 290, 58, 12);
    ctx.fillStyle = '#14532d';
    ctx.fill();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#bbf7d0';
    ctx.font = 'bold 23px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('↻  Vuelve a repetir x5', 1117, 461);
  },

  dibujarBloquesVariable: function (ctx) {
    const acertado = this.respuestaMostrada !== '';

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('PISTA: Una variable es como una caja con nombre que guarda un dato y puede actualizarse.', 76, 196);

    // Caja 1: Valor inicial
    this.rectRedondeado(ctx, 76, 234, 320, 168, 16);
    ctx.fillStyle = '#1e3a8a';
    ctx.fill();
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#93c5fd';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('1. VALOR INICIAL', 236, 276);

    this.rectRedondeado(ctx, 106, 298, 260, 74, 12);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('puntos = 10', 236, 347);

    // Flecha 1
    this.dibujarFlecha(ctx, 404, 318, 464, 318, '#7dd3fc');

    // Caja 2: Operacion
    this.rectRedondeado(ctx, 472, 234, 376, 168, 16);
    ctx.fillStyle = '#4338ca';
    ctx.fill();
    ctx.strokeStyle = '#a5b4fc';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#e0e7ff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('2. ATRAPA MONEDA (+5)', 660, 276);

    this.rectRedondeado(ctx, 496, 298, 328, 74, 12);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('puntos = puntos + 5', 660, 345);

    // Flecha 2
    this.dibujarFlecha(ctx, 856, 318, 916, 318, '#4ade80');

    // Caja 3: Resultado (amarilla o verde)
    this.rectRedondeado(ctx, 924, 234, 360, 168, 16);
    ctx.fillStyle = acertado ? '#16a34a' : '#facc15';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = acertado ? '#dcfce7' : '#1e293b';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('3. NUEVO VALOR', 1104, 276);

    ctx.fillStyle = acertado ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 36px monospace';
    ctx.fillText(acertado ? '✔ ' + this.respuestaMostrada : 'puntos = [ ? ]', 1104, 347);

    // Barra resumen inferior
    this.rectRedondeado(ctx, 76, 442, 1208, 102, 16);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 30px sans-serif';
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

// 2. Teletransporte a otro archivo de escena (gatillo instantaneo en VR + clic en PC)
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

// 4. Boton COMENZAR: anima los hologramas con el tick nativo de A-Frame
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

// 5. Tarjeta holografica translucida con diseno limpio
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

    const rr = (x, y, w, h, rad) => {
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.lineTo(x + w - rad, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
      ctx.lineTo(x + w, y + h - rad);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      ctx.lineTo(x + rad, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
      ctx.lineTo(x, y + rad);
      ctx.quadraticCurveTo(x, y, x + rad, y);
      ctx.closePath();
    };

    ctx.clearRect(0, 0, W, H);

    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.78)`);
    grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.50)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0.68)`);
    rr(14, 14, W - 28, H - 28, 30);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = `rgba(${Math.min(255, r + 60)}, ${Math.min(255, g + 60)}, ${Math.min(255, b + 60)}, 0.96)`;
    ctx.lineWidth = 10;
    ctx.stroke();

    rr(26, 26, W - 52, 86, 20);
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

    rr(42, 142, W - 84, 150, 18);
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

    rr(76, 502, W - 152, 82, 41);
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

// 6. Flotacion suave para los hologramas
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

// 7. Botones del reto de Software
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

// 8. Pantalla gigante panoramica del ejercicio de Software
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

// 9. Textura procedural para pisos y techos con cuadricula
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

// 10. Pantallas perimetrales HUD con modo de ERROR 404/500/403 parpadeante
AFRAME.registerComponent('pantalla-hud', {
  schema: { tipo: { type: 'string', default: 'codigo' } },

  init: function () {
    this.texNormal = this.crearTexturaNormal(this.data.tipo);
    this.texErrorOn = this.crearTexturaError(this.data.tipo, true);
    this.texErrorOff = this.crearTexturaError(this.data.tipo, false);

    const aplicar = () => {
      this.aplicarEstado('normal');
    };
    if (this.el.getObject3D('mesh')) aplicar();
    else this.el.addEventListener('object3dset', aplicar);
  },

  aplicarEstado: function (estado) {
    const mesh = this.el.getObject3D('mesh');
    if (!mesh || !mesh.material) return;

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
      codigo: {
        codigo: 'ERROR 404',
        sub: 'LOGIC MODULE NOT FOUND',
        detalle: 'RESPUESTA INCORRECTA  //  REVISA EL DIAGRAMA'
      },
      graficos: {
        codigo: 'ERROR 500',
        sub: 'INTERNAL SYSTEM FAILURE',
        detalle: 'FALLO EN EJECUCION  //  INTENTA OTRA OPCION'
      },
      telemetria: {
        codigo: 'ERROR 403',
        sub: 'ACCESS DENIED  //  CORE LOCKED',
        detalle: 'ALERTA DE COMPILACION DETECTADA'
      },
      nodos: {
        codigo: 'ERROR 404',
        sub: 'NODE CONNECTION LOST',
        detalle: 'RUTA INVALIDA  //  CORRIGE EN LA CONSOLA'
      },
      logs: {
        codigo: 'FATAL ERROR',
        sub: 'ERR_404  //  SYNTAX FAULT',
        detalle: 'SISTEMA EN ALERTA  //  RESPUESTA INVALIDA'
      }
    };

    const info = mensajes[tipo] || mensajes.logs;

    // Fondo rojo intenso (encendido) o carmesi oscuro (apagado)
    if (encendido) {
      const grad = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, W * 0.65);
      grad.addColorStop(0, '#dc2626');
      grad.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#1c0404';
    }
    ctx.fillRect(0, 0, W, H);

    // Franjas diagonales de advertencia arriba y abajo
    const dibujarFranja = (y, h) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, y, W, h);
      ctx.clip();
      ctx.fillStyle = encendido ? '#111827' : '#090202';
      ctx.fillRect(0, y, W, h);
      ctx.fillStyle = encendido ? '#facc15' : '#450a0a';
      for (let x = -h; x < W + h; x += 56) {
        ctx.beginPath();
        ctx.moveTo(x, y + h);
        ctx.lineTo(x + 28, y + h);
        ctx.lineTo(x + 56, y);
        ctx.lineTo(x + 28, y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    };

    dibujarFranja(0, 44);
    dibujarFranja(H - 44, 44);

    // Marco interior
    ctx.strokeStyle = encendido ? '#ffffff' : '#7f1d1d';
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 56, W - 36, H - 112);

    // Codigo de error gigante
    ctx.fillStyle = encendido ? '#ffffff' : '#991b1b';
    ctx.font = 'bold 96px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('⚠  ' + info.codigo + '  ⚠', W / 2, 224);

    // Subtitulo destacado
    ctx.fillStyle = encendido ? '#facc15' : '#3b0707';
    ctx.fillRect(110, 262, W - 220, 68);
    ctx.fillStyle = encendido ? '#111827' : '#991b1b';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(info.sub, W / 2, 308);

    // Linea inferior de aviso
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
    } else {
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
        '[00:02.39] CORE  >> Loading logic & flowchart module',
        '[00:03.11] MEM   >> Heap allocated: 4096 MB (0 leaks)',
        '[00:03.85] SEC   >> Firewall integrity check PASSED',
        '[00:04.22] NODE1 >> Worker cluster synced (latency 1.4ms)',
        '[00:04.90] NODE2 >> Ready for user input',
        '[00:05.12] WATCH >> Perimeter alert array ARMED',
        '[00:05.45] SYS   >> Waiting for command on central console...'
      ];
      ctx.font = '21px monospace';
      ctx.fillStyle = '#ffffff';
      logs.forEach((linea, i) => {
        ctx.fillText(linea, 42, 98 + i * 37);
      });
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
});

// 11. Banco de laboratorio natural (madera clara + metal blanco + silla ergonomica)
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
        node.setAttribute('width', p.w);
        node.setAttribute('height', p.h);
        node.setAttribute('depth', p.d);
      } else {
        node.setAttribute('radius', p.r);
        node.setAttribute('height', p.h);
      }
      this.el.appendChild(node);
    });
  }
});

// 12. Gabinete metalico gris claro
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
      box.setAttribute('width', p.w);
      box.setAttribute('height', p.h);
      box.setAttribute('depth', p.d);
      box.setAttribute('color', p.color);
      this.el.appendChild(box);
    });
  }
});