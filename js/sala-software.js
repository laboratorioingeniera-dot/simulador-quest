// ================= CONTROLADOR DE SOFTWARE: 10 NIVELES (3 FASES) + 5 VIDAS POR SECCION =================
window.RetoSoftware = {
  pantallaComp: null,
  estacionComp: null,
  conexionesComp: null,
  nivelActual: 0,
  faseActual: 1,
  puntaje: 0,
  puntajeInicioSeccion: 0,
  vidasMaxSeccion: 5,
  vidasSeccion: 5,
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
  niveles: [],

  rectRedondeado: function (ctx, x, y, w, h, r) {
    window.MotorVR.rectRedondeado(ctx, x, y, w, h, r);
  },

  obtenerPistaActual: function () {
    const nivel = this.niveles[this.nivelActual];
    return nivel ? nivel.pista : 'Revisa la pregunta con calma y vuelve a intentarlo.';
  },

  obtenerInicioFase: function (fase) {
    const idx = this.niveles.findIndex((n) => n.fase === fase);
    return idx >= 0 ? idx : 0;
  },

  limpiar: function () {
    if (this.timerSiguiente) {
      clearTimeout(this.timerSiguiente);
      this.timerSiguiente = null;
    }
    this.pantallaComp = null;
    this.estacionComp = null;
    this.conexionesComp = null;
  },

  iniciar: async function (componentePantalla) {
    this.pantallaComp = componentePantalla;
    if (!this.niveles || this.niveles.length === 0) {
      try {
        const [datosBase, datosConexiones] = await Promise.all([
          window.MotorVR.cargarDatosArea('software'),
          window.MotorVR.cargarDatosArea('software-conexiones')
        ]);
        if (this.pantallaComp !== componentePantalla) return;
        const parte1 = Array.isArray(datosBase) ? datosBase : [];
        const parte2 = Array.isArray(datosConexiones) ? datosConexiones : [];
        this.niveles = parte1.concat(parte2);
      } catch (err) {
        console.error('Error cargando JSON de software:', err);
        this.mensajeConsola = 'ERROR: No se pudieron cargar los archivos JSON de Software';
        return;
      }
    }
    this.reiniciar();
  },

  registrarEstacion: function (componenteEstacion) {
    this.estacionComp = componenteEstacion;
    if (this.faseActual === 2 && this.niveles[this.nivelActual]) {
      this.estacionComp.cargarNivelCodigo(this.niveles[this.nivelActual]);
    }
  },

  registrarConexiones: function (componenteConexiones) {
    this.conexionesComp = componenteConexiones;
    if (this.faseActual === 3 && this.niveles[this.nivelActual]) {
      this.conexionesComp.mostrar(true, true);
      this.conexionesComp.cargarNivel(this.niveles[this.nivelActual]);
    } else {
      this.conexionesComp.mostrar(false, true);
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

    if (this.conexionesComp) {
      this.conexionesComp.mostrar(false, true);
    }
    if (this.estacionComp) {
      this.estacionComp.mostrarFase(1, true);
    }
    this.cargarNivel(0);
  },

  cargarNivel: function (indice) {
    const nivel = this.niveles[indice];
    if (!nivel) return;

    this.nivelActual = indice;
    const cambioFase = this.faseActual !== nivel.fase;
    this.faseActual = nivel.fase;

    if (cambioFase) {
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
      if (this.conexionesComp) this.conexionesComp.mostrar(false, true);
      if (this.estacionComp && cambioFase) this.estacionComp.mostrarFase(1, true);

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
    } else if (nivel.fase === 2) {
      this.mensajeConsola = 'Arrastra las palabras clave a los espacios [ ? ] y pulsa COMPILAR';
      if (this.conexionesComp) this.conexionesComp.mostrar(false, true);
      if (this.estacionComp) {
        if (cambioFase) {
          this.estacionComp.mostrarFase(2, false);
        }
        this.estacionComp.cargarNivelCodigo(nivel);
      }
    } else if (nivel.fase === 3) {
      this.mensajeConsola = nivel.modo === 'emparejar'
        ? 'Toca una tarjeta de la izquierda y conéctala con su pareja a la derecha'
        : 'Toca el bloque INICIO y conecta la ruta paso a paso hasta el final';
      if (this.estacionComp) {
        this.estacionComp.ocultarParaFase3();
      }
      if (this.conexionesComp) {
        if (cambioFase) {
          this.conexionesComp.mostrar(true, false);
        } else {
          this.conexionesComp.mostrar(true, true);
        }
        this.conexionesComp.cargarNivel(nivel);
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
    if (this.faseActual === 3 && this.conexionesComp) {
      this.conexionesComp.ocultarHitboxes(true);
    }

    const nivelReinicio = this.obtenerInicioFase(this.faseActual);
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
      if (this.pantallaComp || this.estacionComp || this.conexionesComp) {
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
    if (this.faseActual === 3 && this.conexionesComp) {
      this.conexionesComp.ocultarHitboxes(true);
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
      const sigFase = this.niveles[siguiente].fase;
      const cambiaFase = sigFase !== this.faseActual;

      if (cambiaFase && sigFase === 2) {
        this.mensajeConsola = '★ ¡FELICIDADES! (+' + pts + ' pts)  Ocultando mesa y abriendo Módulo de Código...';
      } else if (cambiaFase && sigFase === 3) {
        this.mensajeConsola = '★ ¡FELICIDADES! (+' + pts + ' pts)  Abriendo Pantalla Gigante de Conexiones...';
      } else {
        this.mensajeConsola = '★ ¡FELICIDADES! (+' + pts + ' pts)  Cargando Nivel ' + (siguiente + 1) + ' de ' + this.niveles.length + '...';
      }

      window.MotorVR.aplicarEstadoSala('exito');

      this.timerSiguiente = setTimeout(() => {
        if (this.pantallaComp || this.estacionComp || this.conexionesComp) {
          this.cargarNivel(siguiente);
        }
      }, cambiaFase ? 2900 : 2400);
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
    if (!nivel) return;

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
    if (!nivel) return { ok: false, incompleto: true };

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
    const nivel = this.niveles[this.nivelActual];
    if (!nivel) return;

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

    ctx.fillStyle = p.fondo;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, W - 16, H - 16);

    ctx.fillStyle = p.headerBg;
    ctx.fillRect(14, 14, W - 28, 66);

    ctx.fillStyle = p.tituloColor;
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(nivel.titulo, 30, 56, 990);

    for (let v = 0; v < this.vidasMaxSeccion; v++) {
      window.HudPuntajeVR.dibujarCorazon(ctx, 1065 + v * 36, 49, 14, v < this.vidasSeccion);
    }

    this.rectRedondeado(ctx, 1246, 22, 240, 50, 12);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 23px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PTS: ' + this.puntaje + ' / 1000', 1366, 55, 220);

    for (let i = 0; i < 10; i++) {
      const cx = 1520 + i * 40;
      ctx.beginPath();
      ctx.arc(cx, 47, 14, 0, Math.PI * 2);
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
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), cx, 53);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 31px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(nivel.consigna, W / 2, 126, W - 90);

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
    ctx.fillText('OPCIONES PARA EL [ ? ]', 1618, 194, 490);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '21px sans-serif';
    ctx.fillText('Pulsa el botón del mismo color en la consola', 1618, 224, 490);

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
      ctx.fillText(op.textoPantalla, 1470, y + 54, 370);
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
    ctx.fillText(this.mensajeConsola, W / 2, 658, W - 110);

    if (this.mostrandoColapso) {
      this.dibujarCartelColapso(ctx, W, H);
    } else if (this.mostrandoFelicidades) {
      this.dibujarCartelFelicidades(ctx, W, H);
    }

    this.pantallaComp.tex.needsUpdate = true;
  },

  dibujarCartelColapso: function (ctx, W, H) {
    ctx.fillStyle = 'rgba(30, 4, 4, 0.90)';
    ctx.fillRect(14, 86, W - 28, H - 100);

    const cardW = Math.min(1380, W - 120);
    const cardH = Math.min(460, H - 170);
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
    ctx.font = 'bold 27px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠   0 VIDAS RESTANTES EN LA FASE ' + this.faseActual + '   ⚠', W / 2, cardY + 62, badgeW - 40);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 68px sans-serif';
    ctx.fillText('¡SISTEMA COLAPSADO!', W / 2, cardY + 168, cardW - 100);

    ctx.fillStyle = '#fecaca';
    ctx.font = 'bold 29px sans-serif';
    const nivelInicio = this.obtenerInicioFase(this.faseActual) + 1;
    window.MotorVR.dibujarTextoMultilinea(
      ctx,
      'Fallaste ' + this.vidasMaxSeccion + ' veces en esta sección. Debes repetir la Fase ' + this.faseActual + ' desde el Nivel ' + nivelInicio + ' con ' + this.vidasMaxSeccion + ' vidas nuevas.',
      W / 2,
      cardY + 232,
      cardW - 120,
      38
    );

    const pieW = Math.min(860, cardW - 100);
    this.rectRedondeado(ctx, (W - pieW) / 2, cardY + cardH - 96, pieW, 68, 34);
    ctx.fillStyle = '#991b1b';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 29px sans-serif';
    ctx.fillText('↻   REINICIANDO SECCIÓN AL NIVEL ' + nivelInicio + '...', W / 2, cardY + cardH - 51, pieW - 44);
  },

  dibujarCartelFelicidades: function (ctx, W, H) {
    ctx.fillStyle = 'rgba(3, 22, 12, 0.88)';
    ctx.fillRect(14, 86, W - 28, H - 100);

    const cardW = Math.min(1380, W - 120);
    const cardH = Math.min(460, H - 170);
    const cardX = (W - cardW) / 2;
    const cardY = (H - cardH) / 2 + 18;

    this.rectRedondeado(ctx, cardX, cardY, cardW, cardH, 28);
    ctx.fillStyle = '#064e3b';
    ctx.fill();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 10;
    ctx.stroke();

    const badgeW = Math.min(820, cardW - 120);
    this.rectRedondeado(ctx, (W - badgeW) / 2, cardY + 26, badgeW, 52, 26);
    ctx.fillStyle = '#15803d';
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 25px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      this.completado
        ? '★  LABORATORIO DE SOFTWARE COMPLETADO (10 / 10)  ★'
        : '★  NIVEL ' + (this.nivelActual + 1) + ' SUPERADO  •  +' + this.ultimoPuntosGanados + ' PUNTOS  ★',
      W / 2,
      cardY + 61,
      badgeW - 40
    );

    const medalla = window.SistemaPuntaje.calcularMedalla(this.puntaje, 1000, this.completado);
    if (this.completado) {
      window.MedallasVR.dibujar(ctx, medalla, cardX + 145, cardY + 216, 76);
      window.MedallasVR.dibujar(ctx, medalla, cardX + cardW - 145, cardY + 216, 76);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText('¡FELICIDADES!', W / 2, cardY + 168, this.completado ? (cardW - 440) : (cardW - 120));

    ctx.fillStyle = '#dcfce7';
    ctx.font = 'bold 27px sans-serif';
    window.MotorVR.dibujarTextoMultilinea(
      ctx,
      this.mensajeFelicidades,
      W / 2,
      cardY + 228,
      this.completado ? (cardW - 440) : (cardW - 140),
      36
    );

    const pieW = Math.min(1080, cardW - 90);
    this.rectRedondeado(ctx, (W - pieW) / 2, cardY + cardH - 98, pieW, 70, 35);
    ctx.fillStyle = this.completado ? '#ca8a04' : '#16a34a';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    const sigIndice = this.nivelActual + 1;
    const sigNivel = this.niveles[sigIndice];
    let textoPie = 'PUNTAJE FINAL: ' + this.puntaje + ' / 1000  •  MEDALLA DE ' + medalla;

    if (!this.completado && sigNivel) {
      if (sigNivel.fase !== this.faseActual && sigNivel.fase === 2) {
        textoPie = '▶  DESPLEGANDO FASE 2: CÓDIGO INTERACTIVO (' + this.vidasMaxSeccion + ' VIDAS NUEVAS)...';
      } else if (sigNivel.fase !== this.faseActual && sigNivel.fase === 3) {
        textoPie = '▶  DESPLEGANDO FASE 3: CONEXIONES Y PIPELINES (' + this.vidasMaxSeccion + ' VIDAS NUEVAS)...';
      } else {
        textoPie = '▶  Pasando al Nivel ' + (sigIndice + 1) + ' de ' + this.niveles.length + '  •  Total: ' + this.puntaje + ' pts';
      }
    }
    ctx.fillText(textoPie, W / 2, cardY + cardH - 53, pieW - 48);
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
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(acertado ? '✔  ' + this.respuestaMostrada : '?   AQUÍ VA TU RESPUESTA', 295, 444, 404);
    if (!acertado) {
      ctx.fillStyle = '#1e293b'; ctx.font = 'bold 19px sans-serif';
      ctx.fillText('Elige A, B o C en la consola', 295, 474, 404);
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
    ctx.fillText('Dejar la luz apagada', 1062, 452, 380);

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
    ctx.fillText('PISTA: Un bloque "SI (if)" ejecuta una acción solo cuando la condición es verdadera.', 82, 198, 1200);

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
    ctx.fillText(acertado ? '✔   ' + this.respuestaMostrada : '?   AQUÍ VA LA ACCIÓN QUE FALTA', 595, 402, 820);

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
    ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 23px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('PISTA: Si la clave SÍ es correcta abre la puerta; necesitamos la palabra para el caso contrario.', 82, 188, 1200);

    this.rectRedondeado(ctx, 82, 206, 1180, 64, 12);
    ctx.fillStyle = '#1d4ed8'; ctx.fill();
    ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.font = 'bold 32px monospace';
    ctx.fillText('SI (if)', 110, 248);

    this.rectRedondeado(ctx, 290, 215, 460, 46, 10);
    ctx.fillStyle = '#0f172a'; ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px monospace'; ctx.textAlign = 'center';
    ctx.fillText('clave == correcta', 520, 248);
    ctx.fillStyle = '#e0f2fe'; ctx.textAlign = 'left';
    ctx.fillText('{', 780, 248);

    this.rectRedondeado(ctx, 165, 282, 820, 60, 12);
    ctx.fillStyle = '#15803d'; ctx.fill();
    ctx.strokeStyle = '#86efac'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 29px sans-serif';
    ctx.fillText('✔   Abrir la puerta  ("Bienvenido")', 200, 322);

    this.rectRedondeado(ctx, 82, 356, 760, 76, 14);
    ctx.fillStyle = acertado ? '#16a34a' : '#facc15'; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = acertado ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 34px monospace'; ctx.textAlign = 'center';
    ctx.fillText(acertado ? '}  ' + this.respuestaMostrada + '  {' : '}  [ ? PALABRA QUE FALTA ]  {', 462, 405, 720);

    if (!acertado) {
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('◄── CAMINO CONTRARIO', 870, 403);
    }

    this.rectRedondeado(ctx, 165, 446, 820, 60, 12);
    ctx.fillStyle = '#991b1b'; ctx.fill();
    ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 29px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('✖   Mostrar "Clave incorrecta"', 200, 486);

    this.rectRedondeado(ctx, 82, 520, 360, 64, 14);
    ctx.fillStyle = '#1d4ed8'; ctx.fill();
    ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#e0f2fe'; ctx.font = 'bold 34px monospace'; ctx.textAlign = 'left';
    ctx.fillText('}  FIN SI', 118, 563);
  },

  dibujarBloquesBucle: function (ctx) {
    const acertado = this.respuestaMostrada !== '';
    ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('PISTA: Un bucle (ciclo) permite repetir una misma acción varias veces sin escribirla de nuevo.', 82, 196, 1200);

    this.rectRedondeado(ctx, 86, 224, 830, 92, 16);
    ctx.fillStyle = acertado ? '#16a34a' : '#facc15'; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = acertado ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 36px monospace'; ctx.textAlign = 'center';
    ctx.fillText(acertado ? '✔   ' + this.respuestaMostrada + '   {' : '?   [ BLOQUE QUE FALTA ]   {', 501, 282, 790);

    if (!acertado) {
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('◄── ELIGE AQUÍ', 944, 279);
    }

    this.rectRedondeado(ctx, 170, 344, 746, 102, 14);
    ctx.fillStyle = '#0369a1'; ctx.fill();
    ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 31px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('▶   Regar 1 planta y avanzar a la siguiente', 543, 406, 710);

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
    ctx.fillText('↻  Vuelve a repetir x5', 1117, 461, 270);
  },

  dibujarBloquesVariable: function (ctx) {
    const acertado = this.respuestaMostrada !== '';
    ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('PISTA: Una variable es como una caja con nombre que guarda un dato y puede actualizarse.', 76, 196, 1200);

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
    ctx.fillText(acertado ? '✔ ' + this.respuestaMostrada : 'puntos = [ ? ]', 1104, 347, 330);

    this.rectRedondeado(ctx, 76, 442, 1208, 102, 16);
    ctx.fillStyle = '#0f172a'; ctx.fill();
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 30px sans-serif';
    ctx.fillText(
      acertado
        ? 'RESULTADO:   10 (inicial)  +  5 (moneda)  =  15 puntos guardados en la variable'
        : 'OPERACIÓN:   10 (lo que tenía)   +   5 (moneda nueva)   =   ¿ ?',
      680,
      504,
      1160
    );
  }
};

// ================= COMPONENTES A-FRAME DE LA SALA DE SOFTWARE =================

// 1. Botones Fase 1 y Reiniciar Reto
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

// 2. Pantalla gigante panoramica (Fase 1)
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

// 3. Estacion interactiva de codigo (Fase 2: Niveles 4 al 6 + Arrastre VR/PC + Compilar)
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
['cargarNivel', 'configurarNivel', 'prepararNivel', 'cargarPregunta'].forEach((metodo) => {
      if (typeof this[metodo] === 'function') {
        const orig = this[metodo].bind(this);
        this[metodo] = (nivel) => {
          orig(nivel);
          const activos = this.bloques.filter((b) => b.palabra);
          const xs = activos.map((b) => b.homeX);
          for (let i = xs.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [xs[i], xs[j]] = [xs[j], xs[i]];
          }
          activos.forEach((b, idx) => {
            b.homeX = xs[idx];
            this.enviarBloqueACasa(b);
          });
        };
      }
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

  ocultarParaFase3: function () {
    this.animandoFase = false;
    this.progresoFase = 0;
    this.cancelarAgarre();
    this.ocultarBloquesFlotantes(true);

    const mesa = document.querySelector('#mesa-fase1');
    const pan1 = document.querySelector('#pantalla-principal');
    const botonesFase1 = document.querySelectorAll('.btn-fase1');
    const controlesFase2 = this.el.querySelectorAll('.ctrl-fase2');

    if (mesa) {
      mesa.classList.remove('solido');
      mesa.setAttribute('visible', false);
    }
    if (pan1) pan1.setAttribute('visible', false);
    botonesFase1.forEach((b) => b.classList.remove('interactuable'));
    controlesFase2.forEach((c) => c.classList.remove('interactuable'));

    this.el.object3D.position.y = 0.65;
    this.el.object3D.scale.set(0.01, 0.01, 0.01);
    this.el.setAttribute('visible', false);
    window.MotorVR.recalcularColisiones();
    window.MotorVR.refrescarRaycasters();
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
    const rr = window.MotorVR.rectRedondeado;

    ctx.fillStyle = resaltado ? '#0ea5e9' : '#1e3a8a';
    rr(ctx, 8, 8, 496, 154, 24);
    ctx.fill();
    ctx.strokeStyle = resaltado ? '#fde047' : '#60a5fa';
    ctx.lineWidth = 10;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 74px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(texto, 256, 108, 460);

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
    const rr = window.MotorVR.rectRedondeado;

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
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(this.nivel.titulo, 28, 58, 760);

    for (let v = 0; v < window.RetoSoftware.vidasMaxSeccion; v++) {
      window.HudPuntajeVR.dibujarCorazon(ctx, 820 + v * 32, 51, 13, v < window.RetoSoftware.vidasSeccion);
    }

    rr(ctx, 982, 24, 226, 50, 12);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PTS: ' + window.RetoSoftware.puntaje + ' / 1000', 1095, 57, 210);

    for (let i = 0; i < 10; i++) {
      const cx = 1236 + i * 36;
      ctx.beginPath();
      ctx.arc(cx, 50, 13, 0, Math.PI * 2);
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
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), cx, 55);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.nivel.consigna, W / 2, 132, W - 90);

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
    const inicioY = lineas.length <= 3 ? 310 : 278;
    const saltoY = lineas.length <= 3 ? 112 : 96;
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
    ctx.fillText(window.RetoSoftware.mensajeConsola, W / 2, 708, W - 120);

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