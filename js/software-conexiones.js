// ================= FASE 3: PANTALLA GIGANTE DE CONEXIONES (API Y PIPELINE) =================
AFRAME.registerComponent('estacion-conexiones', {
  init: function () {
    this.tableroW = 2.76;
    this.tableroH = 1.32;
    this.canvasW = 1600;
    this.canvasH = 765;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvasW;
    this.canvas.height = this.canvasH;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;

    this.nivel = null;
    this.rectNodos = {};
    this.conexiones = [];
    this.nodoSeleccionado = null;
    this.nodoHover = null;
    this.visibleFase = false;
    this.animando = false;
    this.progreso = 0;

    // Alinea X y Z con la estacion de codigo para aparecer en el mismo lugar
    const estCodigo = document.querySelector('#estacion-codigo');
    if (estCodigo) {
      const p = estCodigo.object3D.position;
      this.el.object3D.position.set(p.x, 0.65, p.z);
    }

    this.panelTablero = this.el.querySelector('#tablero-conexiones');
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

    // Pool de 8 zonas clicables (sirven tanto para PC como para laser VR)
    this.hitboxes = [];
    for (let i = 0; i < 8; i++) {
      const hit = document.createElement('a-plane');
      hit.setAttribute('visible', false);
      hit.setAttribute('material', 'shader: flat; color: #38bdf8; transparent: true; opacity: 0.001; depthWrite: false');
      hit.dataset.nodoId = '';

      hit.addEventListener('mouseenter', () => {
        if (!this.visibleFase || window.RetoSoftware.bloqueado) return;
        this.nodoHover = hit.dataset.nodoId || null;
        this.dibujarTablero('normal');
      });
      hit.addEventListener('mouseleave', () => {
        if (this.nodoHover === hit.dataset.nodoId) {
          this.nodoHover = null;
          if (this.visibleFase && !window.RetoSoftware.bloqueado) {
            this.dibujarTablero('normal');
          }
        }
      });

      window.MotorVR.registrarAccion(hit, () => {
        if (!this.visibleFase || window.RetoSoftware.faseActual !== 3 || window.RetoSoftware.bloqueado) return;
        const id = hit.dataset.nodoId;
        if (id) this.pulsarNodo(id);
      });

      this.el.appendChild(hit);
      this.hitboxes.push(hit);
    }

    const btnVerificar = this.el.querySelector('#btn-verificar-conexiones');
    if (btnVerificar) {
      window.MotorVR.registrarAccion(btnVerificar, () => {
        if (!this.visibleFase || window.RetoSoftware.faseActual !== 3 || window.RetoSoftware.bloqueado) return;
        this.verificar();
      });
    }

    const btnLimpiar = this.el.querySelector('#btn-limpiar-conexiones');
    if (btnLimpiar) {
      window.MotorVR.registrarAccion(btnLimpiar, () => {
        if (!this.visibleFase || window.RetoSoftware.faseActual !== 3 || window.RetoSoftware.bloqueado) return;
        this.conexiones = [];
        this.nodoSeleccionado = null;
        window.RetoSoftware.mensajeConsola = 'Cables borrados. Toca un nodo de origen y luego el destino.';
        window.MotorVR.reproducirSonido('encaje');
        this.dibujarTablero('normal');
      });
    }

    window.RetoSoftware.registrarConexiones(this);
  },

  mostrar: function (activo, inmediato) {
    this.visibleFase = !!activo;
    const controles = this.el.querySelectorAll('.ctrl-fase3');

    if (activo) {
      this.el.setAttribute('visible', true);
      controles.forEach((c) => c.classList.add('interactuable'));
      if (!inmediato) window.MotorVR.reproducirSonido('holograma');
    } else {
      controles.forEach((c) => c.classList.remove('interactuable'));
      this.ocultarHitboxes(true);
    }

    if (inmediato) {
      this.animando = false;
      this.progreso = activo ? 1 : 0;
      const s = activo ? 1 : 0.01;
      this.el.object3D.position.y = activo ? 1.48 : 0.65;
      this.el.object3D.scale.set(s, s, s);
      this.el.object3D.updateMatrixWorld(true);
      this.el.setAttribute('visible', activo);
      window.MotorVR.refrescarRaycasters();
    } else {
      this.animando = true;
    }
  },

  ocultarHitboxes: function (ocultar) {
    this.hitboxes.forEach((hit, idx) => {
      const activo = !ocultar && this.nivel && idx < this.nivel.nodos.length;
      hit.setAttribute('visible', activo);
      if (activo) hit.classList.add('interactuable');
      else hit.classList.remove('interactuable');
    });
    window.MotorVR.refrescarRaycasters();
  },

  cargarNivel: function (nivel) {
    this.nivel = nivel;
    this.conexiones = [];
    this.nodoSeleccionado = null;
    this.nodoHover = null;
    this.calcularGeometriaNodos();
    this.posicionarHitboxes();
    this.dibujarTablero('normal');
    window.MotorVR.refrescarRaycasters();
  },

  calcularGeometriaNodos: function () {
    this.rectNodos = {};
    if (!this.nivel) return;

    if (this.nivel.modo === 'emparejar') {
      const izq = this.nivel.nodos.filter((n) => n.col === 'izq');
      const der = this.nivel.nodos.filter((n) => n.col === 'der');
      const n = Math.max(izq.length, der.length);
      const boxW = 420;
      const boxH = n <= 3 ? 104 : 88;
      const gap = n <= 3 ? 32 : 20;
      const totalH = n * boxH + (n - 1) * gap;
      const startY = 208 + (428 - totalH) / 2;

      izq.forEach((nodo, i) => {
        const y = startY + i * (boxH + gap);
        this.rectNodos[nodo.id] = {
          nodo, x: 90, y, w: boxW, h: boxH,
          cx: 90 + boxW / 2, cy: y + boxH / 2,
          pinX: 90 + boxW, pinY: y + boxH / 2
        };
      });

      der.forEach((nodo, i) => {
        const y = startY + i * (boxH + gap);
        this.rectNodos[nodo.id] = {
          nodo, x: 1090, y, w: boxW, h: boxH,
          cx: 1090 + boxW / 2, cy: y + boxH / 2,
          pinX: 1090, pinY: y + boxH / 2
        };
      });
    } else {
      const boxW = 460;
      const boxH = 144;
      const mapaPos = {
        tl: { x: 130, y: 224 },
        tr: { x: 1010, y: 224 },
        bl: { x: 130, y: 472 },
        br: { x: 1010, y: 472 }
      };

      this.nivel.nodos.forEach((nodo) => {
        const base = mapaPos[nodo.pos] || mapaPos.tl;
        this.rectNodos[nodo.id] = {
          nodo, x: base.x, y: base.y, w: boxW, h: boxH,
          cx: base.x + boxW / 2, cy: base.y + boxH / 2
        };
      });
    }
  },

  posicionarHitboxes: function () {
    const W = this.canvasW;
    const H = this.canvasH;
    const nodos = this.nivel ? this.nivel.nodos : [];

    this.hitboxes.forEach((hit, idx) => {
      if (idx < nodos.length) {
        const r = this.rectNodos[nodos[idx].id];
        const lx = (r.cx / W - 0.5) * this.tableroW;
        const ly = (0.5 - r.cy / H) * this.tableroH + 0.14;
        const lw = (r.w / W) * this.tableroW;
        const lh = (r.h / H) * this.tableroH;

        hit.dataset.nodoId = nodos[idx].id;
        hit.setAttribute('width', lw.toFixed(4));
        hit.setAttribute('height', lh.toFixed(4));
        hit.object3D.position.set(lx, ly, 0.025);
        hit.setAttribute('visible', true);
        hit.classList.add('interactuable');
      } else {
        hit.dataset.nodoId = '';
        hit.setAttribute('visible', false);
        hit.classList.remove('interactuable');
      }
    });
  },

  pulsarNodo: function (id) {
    const info = this.rectNodos[id];
    if (!info) return;

    // Limpiar marcas rojas anteriores cuando el usuario corrige
    this.conexiones.forEach((c) => { c.estado = 'pendiente'; });

    if (!this.nodoSeleccionado) {
      this.nodoSeleccionado = id;
      window.RetoSoftware.mensajeConsola = 'Origen: "' + info.nodo.titulo + '"  —  Ahora toca el nodo destino para conectar.';
      window.MotorVR.reproducirSonido('encaje');
      this.dibujarTablero('normal');
      return;
    }

    if (this.nodoSeleccionado === id) {
      this.nodoSeleccionado = null;
      window.RetoSoftware.mensajeConsola = 'Selección cancelada. Toca un nodo para iniciar un cable.';
      this.dibujarTablero('normal');
      return;
    }

    const origenInfo = this.rectNodos[this.nodoSeleccionado];

    if (this.nivel.modo === 'emparejar') {
      if (origenInfo.nodo.col === info.nodo.col) {
        this.nodoSeleccionado = id;
        window.RetoSoftware.mensajeConsola = 'Origen cambiado a "' + info.nodo.titulo + '". Conéctalo con la columna opuesta.';
        window.MotorVR.reproducirSonido('encaje');
        this.dibujarTablero('normal');
        return;
      }

      const izqId = origenInfo.nodo.col === 'izq' ? origenInfo.nodo.id : info.nodo.id;
      const derId = origenInfo.nodo.col === 'der' ? origenInfo.nodo.id : info.nodo.id;

      // Relacion 1 a 1 limpia (reemplaza cables previos de esos mismos pines)
      this.conexiones = this.conexiones.filter((c) => c.desde !== izqId && c.hasta !== derId);
      this.conexiones.push({ desde: izqId, hasta: derId, estado: 'pendiente' });
      this.nodoSeleccionado = null;
      window.RetoSoftware.mensajeConsola =
        'Cable conectado (' + this.conexiones.length + '/' + this.nivel.conexionesEsperadas.length + '). Pulsa VERIFICAR al terminar.';
      window.MotorVR.reproducirSonido('encaje');
      this.dibujarTablero('normal');
    } else {
      const desde = origenInfo.nodo.id;
      const hasta = info.nodo.id;

      const idxIgual = this.conexiones.findIndex((c) => c.desde === desde && c.hasta === hasta);
      if (idxIgual !== -1) {
        this.conexiones.splice(idxIgual, 1);
      } else {
        // Mantiene cadena lineal limpia: cada bloque sale hacia 1 y recibe de 1
        this.conexiones = this.conexiones.filter(
          (c) => c.desde !== desde && c.hasta !== hasta && !(c.desde === hasta && c.hasta === desde)
        );
        this.conexiones.push({ desde, hasta, estado: 'pendiente' });
      }

      this.nodoSeleccionado = null;
      window.RetoSoftware.mensajeConsola =
        'Tramo trazado (' + this.conexiones.length + '/' + this.nivel.conexionesEsperadas.length + '). Cuando termines, pulsa VERIFICAR.';
      window.MotorVR.reproducirSonido('encaje');
      this.dibujarTablero('normal');
    }
  },

  verificar: function () {
    if (!this.nivel) return;
    const esperadas = this.nivel.conexionesEsperadas;

    if (this.conexiones.length < esperadas.length) {
      window.RetoSoftware.mensajeConsola =
        'AVISO: Te faltan conexiones por trazar (' + this.conexiones.length + ' de ' + esperadas.length + ').';
      this.dibujarTablero('normal');
      return;
    }

    let aciertos = 0;
    this.conexiones.forEach((c) => {
      const ok = esperadas.some((par) => par[0] === c.desde && par[1] === c.hasta);
      c.estado = ok ? 'ok' : 'error';
      if (ok) aciertos++;
    });

    if (aciertos === esperadas.length && this.conexiones.length === esperadas.length) {
      window.RetoSoftware.registrarAcierto(this.nivel.ok);
    } else {
      const colapso = window.RetoSoftware.registrarFallo(
        'CONEXIÓN INCORRECTA: Corrige los cables en rojo y revisa la PISTA.'
      );
      if (!colapso) {
        this.dibujarTablero('errorOn');
      }
    }
  },

  obtenerOrdenPipeline: function () {
    const mapa = {};
    if (!this.nivel || this.nivel.modo !== 'pipeline') return mapa;
    const inicio = this.nivel.nodos.find((n) => n.esInicio);
    if (!inicio) return mapa;

    let actual = inicio.id;
    let paso = 1;
    const visitados = new Set([actual]);
    while (paso <= 4) {
      const conn = this.conexiones.find((c) => c.desde === actual);
      if (!conn || visitados.has(conn.hasta)) break;
      mapa[conn.desde + '->' + conn.hasta] = paso;
      visitados.add(conn.hasta);
      actual = conn.hasta;
      paso++;
    }
    return mapa;
  },

  dibujarCableCurvo: function (ctx, x1, y1, x2, y2, cp1x, cp1y, cp2x, cp2y, color, conFlecha, numeroPaso) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x2, y2);
    ctx.stroke();

    if (conFlecha) {
      const ang = Math.atan2(y2 - cp2y, x2 - cp2x);
      const tam = 22;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - tam * Math.cos(ang - 0.44), y2 - tam * Math.sin(ang - 0.44));
      ctx.lineTo(x2 - tam * Math.cos(ang + 0.44), y2 - tam * Math.sin(ang + 0.44));
      ctx.closePath();
      ctx.fill();
    }

    if (numeroPaso) {
      const mx = 0.125 * x1 + 0.375 * cp1x + 0.375 * cp2x + 0.125 * x2;
      const my = 0.125 * y1 + 0.375 * cp1y + 0.375 * cp2y + 0.125 * y2;
      ctx.beginPath();
      ctx.arc(mx, my, 20, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(numeroPaso), mx, my + 8);
    }
    ctx.restore();
  },

  dibujarTablero: function (estado) {
    if (!this.nivel) return;
    const ctx = this.ctx;
    const W = this.canvasW;
    const H = this.canvasH;
    const rr = window.MotorVR.rectRedondeado;
    const rs = window.RetoSoftware;

    const paletas = {
      normal: { fondo: '#061322', area: '#0b1e34', borde: '#38d9f5', head: '#0c3554', barra: '#082540', txtBarra: '#fde047' },
      errorOn: { fondo: '#2a0606', area: '#3b0a0a', borde: '#ff3b3b', head: '#7f1d1d', barra: '#991b1b', txtBarra: '#ffffff' },
      errorOff: { fondo: '#170404', area: '#220606', borde: '#991b1b', head: '#450a0a', barra: '#450a0a', txtBarra: '#fecaca' },
      exito: { fondo: '#052212', area: '#08361c', borde: '#4ade80', head: '#14532d', barra: '#166534', txtBarra: '#ffffff' }
    };
    const p = paletas[estado] || paletas.normal;

    ctx.fillStyle = p.fondo;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, W - 16, H - 16);

    // Barra superior sin sobreposiciones
    ctx.fillStyle = p.head;
    ctx.fillRect(14, 14, W - 28, 72);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(this.nivel.titulo, 28, 58, 760);

    for (let v = 0; v < rs.vidasMaxSeccion; v++) {
      window.HudPuntajeVR.dibujarCorazon(ctx, 820 + v * 32, 51, 13, v < rs.vidasSeccion);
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
    ctx.fillText('PTS: ' + rs.puntaje + ' / 1000', 1095, 57, 210);

    const totalNiv = rs.niveles.length || 10;
    for (let i = 0; i < totalNiv; i++) {
      const cx = 1236 + i * 36;
      ctx.beginPath();
      ctx.arc(cx, 50, 13, 0, Math.PI * 2);
      if (i < rs.nivelActual || rs.completado || (i === rs.nivelActual && rs.mostrandoFelicidades)) {
        ctx.fillStyle = '#22c55e';
        ctx.fill();
      } else if (i === rs.nivelActual) {
        ctx.fillStyle = '#facc15';
        ctx.fill();
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fill();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = (i === rs.nivelActual && !rs.mostrandoFelicidades) ? '#000000' : '#ffffff';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), cx, 55);
    }

    // Consigna
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.nivel.consigna, W / 2, 128, W - 90);

    // Panel central de trabajo
    rr(ctx, 44, 152, W - 88, 502, 18);
    ctx.fillStyle = p.area;
    ctx.fill();
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Subtitulos del panel
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'center';
    if (this.nivel.modo === 'emparejar') {
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(this.nivel.etiquetaIzq || 'ORIGEN', 300, 188, 420);
      ctx.fillStyle = '#c4b5fd';
      ctx.fillText(this.nivel.etiquetaDer || 'DESTINO', 1300, 188, 420);
    } else {
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText('TRAZA LA SECUENCIA EN ORDEN DESDE EL BLOQUE INICIO (1 → 2 → 3 → 4)', W / 2, 186, W - 140);
    }

    // Dibujar cables primero para que los pines queden limpios encima
    const ordenPipe = this.obtenerOrdenPipeline();
    this.conexiones.forEach((c) => {
      const a = this.rectNodos[c.desde];
      const b = this.rectNodos[c.hasta];
      if (!a || !b) return;
      const color = c.estado === 'ok' ? '#4ade80' : (c.estado === 'error' ? '#f87171' : '#38bdf8');

      if (this.nivel.modo === 'emparejar') {
        const dx = (b.pinX - a.pinX) * 0.45;
        this.dibujarCableCurvo(ctx, a.pinX, a.pinY, b.pinX, b.pinY, a.pinX + dx, a.pinY, b.pinX - dx, b.pinY, color, false, null);
      } else {
        const dx = b.cx - a.cx;
        const dy = b.cy - a.cy;
        let x1, y1, x2, y2, cp1x, cp1y, cp2x, cp2y;

        if (Math.abs(dx) > Math.abs(dy)) {
          x1 = dx > 0 ? a.x + a.w : a.x;
          y1 = a.cy;
          x2 = dx > 0 ? b.x : b.x + b.w;
          y2 = b.cy;
          const off = (x2 - x1) * 0.42;
          cp1x = x1 + off; cp1y = y1;
          cp2x = x2 - off; cp2y = y2;
        } else {
          x1 = a.cx;
          y1 = dy > 0 ? a.y + a.h : a.y;
          x2 = b.cx;
          y2 = dy > 0 ? b.y : b.y + b.h;
          const off = (y2 - y1) * 0.42;
          cp1x = x1; cp1y = y1 + off;
          cp2x = x2; cp2y = y2 - off;
        }

        const paso = ordenPipe[c.desde + '->' + c.hasta] || null;
        this.dibujarCableCurvo(ctx, x1, y1, x2, y2, cp1x, cp1y, cp2x, cp2y, color, true, paso);
      }
    });

    // Dibujar tarjetas de nodos
    this.nivel.nodos.forEach((nodo) => {
      const r = this.rectNodos[nodo.id];
      const esSel = this.nodoSeleccionado === nodo.id;
      const esHov = this.nodoHover === nodo.id;
      const conectado = this.conexiones.some((c) => c.desde === nodo.id || c.hasta === nodo.id);

      let bg = '#1e293b';
      let br = '#60a5fa';
      if (this.nivel.modo === 'emparejar' && nodo.col === 'der') {
        bg = '#2e1065';
        br = '#a78bfa';
      }
      if (nodo.esInicio) {
        bg = '#064e3b';
        br = '#34d399';
      }
      if (conectado && !esSel) {
        br = '#38bdf8';
      }
      if (esHov && !esSel) {
        bg = '#0c4a6e';
        br = '#7dd3fc';
      }
      if (esSel) {
        bg = '#854d0e';
        br = '#facc15';
      }

      rr(ctx, r.x, r.y, r.w, r.h, 16);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = br;
      ctx.lineWidth = esSel ? 6 : 4;
      ctx.stroke();

      if (nodo.esInicio) {
        rr(ctx, r.cx - 86, r.y - 17, 172, 32, 16);
        ctx.fillStyle = '#10b981';
        ctx.fill();
        ctx.fillStyle = '#052e16';
        ctx.font = 'bold 19px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★  INICIO', r.cx, r.y + 6);
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = this.nivel.modo === 'pipeline' ? 'bold 31px sans-serif' : 'bold 27px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(nodo.titulo, r.cx, r.y + r.h * 0.45, r.w - 48);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = this.nivel.modo === 'pipeline' ? '22px sans-serif' : '19px sans-serif';
      ctx.fillText(nodo.sub || '', r.cx, r.y + r.h * 0.78, r.w - 48);

      if (this.nivel.modo === 'emparejar') {
        ctx.beginPath();
        ctx.arc(r.pinX, r.pinY, 12, 0, Math.PI * 2);
        ctx.fillStyle = esSel ? '#facc15' : (conectado ? '#38bdf8' : '#0f172a');
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    });

    // Barra inferior de consola
    rr(ctx, 44, 670, W - 88, 68, 12);
    ctx.fillStyle = p.barra;
    ctx.fill();
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = p.txtBarra;
    ctx.font = 'bold 23px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(rs.mensajeConsola, W / 2, 712, W - 120);

    if (rs.mostrandoColapso) {
      rs.dibujarCartelColapso(ctx, W, H);
    } else if (rs.mostrandoFelicidades || rs.completado) {
      rs.dibujarCartelFelicidades(ctx, W, H);
    }

    this.tex.needsUpdate = true;
  },

  tick: function (tiempo, delta) {
    if (!this.animando) return;
    const paso = Math.min(delta, 50) / 520;
    this.progreso = this.visibleFase
      ? Math.min(1, this.progreso + paso)
      : Math.max(0, this.progreso - paso);

    const ease = 1 - Math.pow(1 - this.progreso, 3);
    const s = Math.max(0.01, ease);
    this.el.object3D.position.y = 0.65 + (1.48 - 0.65) * ease;
    this.el.object3D.scale.set(s, s, s);
    this.el.object3D.updateMatrixWorld(true);

    if ((this.visibleFase && this.progreso >= 1) || (!this.visibleFase && this.progreso <= 0)) {
      this.animando = false;
      this.el.setAttribute('visible', this.visibleFase);
      window.MotorVR.refrescarRaycasters();
    }
  }
});