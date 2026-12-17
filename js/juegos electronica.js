// ================= MINIJUEGOS DE ELECTRONICA =================
// Minijuego 1: Sintonizador de Osciloscopio (pantalla Three.js directa)

AFRAME.registerComponent('juego-osciloscopio', {
  init: function () {
    this.niveles = [
      { titulo: 'Nivel 1: Senal de Audio',       tipo: 'seno',       amp: 4, freq: 2, ini: { tipo: 'seno',       amp: 2, freq: 1 } },
      { titulo: 'Nivel 2: Reloj Digital (PWM)',  tipo: 'cuadrada',   amp: 3, freq: 4, ini: { tipo: 'seno',       amp: 2, freq: 2 } },
      { titulo: 'Nivel 3: Barrido de Sensor',    tipo: 'triangular', amp: 5, freq: 3, ini: { tipo: 'cuadrada',   amp: 2, freq: 1 } },
      { titulo: 'Nivel 4: Alta Frecuencia (RF)', tipo: 'seno',       amp: 2, freq: 5, ini: { tipo: 'triangular', amp: 4, freq: 2 } }
    ];

    this.tipos = ['seno', 'cuadrada', 'triangular'];
    this.etiquetasTipo = { seno: 'SENOIDAL', cuadrada: 'CUADRADA', triangular: 'TRIANGULAR' };

    this.nivelActual = 0;
    this.completado = false;
    this.esperandoSiguiente = false;
    this.desfase = 0;
    this.ultimoTick = 0;
    this.mensaje = 'Iguala la onda CYAN con la guia AMARILLA';
    this.colorMensaje = '#7dd3fc';
    this.listeners = [];

    // Canvas HD para el osciloscopio
    this.cv = document.createElement('canvas');
    this.cv.width = 1024;
    this.cv.height = 512;
    this.ctx = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv);
    if ('colorSpace' in this.tex && THREE.SRGBColorSpace) {
      this.tex.colorSpace = THREE.SRGBColorSpace;
    }

    // Oculta el a-plane blanco original y monta un plano Three.js directo (evita pantalla blanca)
    const planeViejo = this.el.querySelector('#pantalla-osc-juego');
    if (planeViejo) planeViejo.setAttribute('visible', 'false');

    this.geoPantalla = new THREE.PlaneGeometry(2.08, 1.04);
    this.matPantalla = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false });
    this.meshPantalla = new THREE.Mesh(this.geoPantalla, this.matPantalla);
    this.meshPantalla.position.set(0, 1.68, -0.27);
    this.el.object3D.add(this.meshPantalla);

    const iniciar = () => {
      this.ledEl = this.el.querySelector('#led-osc-estado');
      this.lblTipoEl = this.el.querySelector('#lbl-osc-tipo');
      this.lblVerificarEl = this.el.querySelector('#lbl-osc-verificar');
      this.cargarNivel(0);
      this.conectarBotones();
    };

    if (this.el.querySelector('#btn-osc-verificar')) {
      iniciar();
    } else {
      this.el.addEventListener('loaded', iniciar, { once: true });
    }
  },

  conectarBotones: function () {
    const bind = (selector, fn) => {
      const btn = this.el.querySelector(selector);
      if (!btn) return;
      btn.addEventListener('click', fn);
      this.listeners.push({ btn, fn });
    };

    bind('#btn-osc-amp-menos', () => {
      if (!this.estado || this.completado || this.esperandoSiguiente) return;
      this.estado.amp = Math.max(1, this.estado.amp - 1);
      this.actualizarUI();
    });

    bind('#btn-osc-amp-mas', () => {
      if (!this.estado || this.completado || this.esperandoSiguiente) return;
      this.estado.amp = Math.min(5, this.estado.amp + 1);
      this.actualizarUI();
    });

    bind('#btn-osc-freq-menos', () => {
      if (!this.estado || this.completado || this.esperandoSiguiente) return;
      this.estado.freq = Math.max(1, this.estado.freq - 1);
      this.actualizarUI();
    });

    bind('#btn-osc-freq-mas', () => {
      if (!this.estado || this.completado || this.esperandoSiguiente) return;
      this.estado.freq = Math.min(5, this.estado.freq + 1);
      this.actualizarUI();
    });

    bind('#btn-osc-tipo', () => {
      if (!this.estado || this.completado || this.esperandoSiguiente) return;
      const idx = this.tipos.indexOf(this.estado.tipo);
      this.estado.tipo = this.tipos[(idx + 1) % this.tipos.length];
      this.actualizarUI();
    });

    bind('#btn-osc-verificar', () => {
      if (this.completado) {
        this.cargarNivel(0);
        return;
      }
      if (this.esperandoSiguiente) {
        if (this.nivelActual + 1 < this.niveles.length) {
          this.cargarNivel(this.nivelActual + 1);
        } else {
          this.completado = true;
          this.esperandoSiguiente = false;
          this.mensaje = 'CALIBRACION COMPLETA (4/4) - EXCELENTE TRABAJO';
          this.colorMensaje = '#4ade80';
          this.setLed('#22c55e');
          if (this.lblVerificarEl) this.lblVerificarEl.setAttribute('value', 'JUGAR DE NUEVO');
          this.dibujar();
        }
        return;
      }
      this.verificar();
    });

    bind('#btn-osc-reiniciar', () => {
      this.cargarNivel(0);
    });
  },

  cargarNivel: function (indice) {
    this.nivelActual = indice;
    this.completado = false;
    this.esperandoSiguiente = false;
    const niv = this.niveles[indice];
    this.estado = { tipo: niv.ini.tipo, amp: niv.ini.amp, freq: niv.ini.freq };
    this.mensaje = 'Iguala la onda CYAN con la guia AMARILLA y pulsa VERIFICAR';
    this.colorMensaje = '#7dd3fc';
    this.setLed('#38bdf8');
    if (this.lblVerificarEl) this.lblVerificarEl.setAttribute('value', 'VERIFICAR SENAL');
    this.actualizarUI();
  },

  actualizarUI: function () {
    if (this.lblTipoEl && this.estado) {
      this.lblTipoEl.setAttribute('value', this.etiquetasTipo[this.estado.tipo]);
    }
    this.dibujar();
  },

  setLed: function (colorHex) {
    if (!this.ledEl) return;
    this.ledEl.setAttribute('material', `color: ${colorHex}; emissive: ${colorHex}; emissiveIntensity: 1.2`);
  },

  verificar: function () {
    const obj = this.niveles[this.nivelActual];
    const okTipo = this.estado.tipo === obj.tipo;
    const okAmp = this.estado.amp === obj.amp;
    const okFreq = this.estado.freq === obj.freq;

    if (okTipo && okAmp && okFreq) {
      this.esperandoSiguiente = true;
      this.mensaje = 'SENAL SINCRONIZADA! Pulsa SIGUIENTE NIVEL';
      this.colorMensaje = '#4ade80';
      this.setLed('#22c55e');
      if (this.lblVerificarEl) {
        this.lblVerificarEl.setAttribute(
          'value',
          this.nivelActual + 1 < this.niveles.length ? 'SIGUIENTE NIVEL' : 'FINALIZAR RETO'
        );
      }
    } else {
      const pistas = [];
      if (!okTipo) pistas.push('cambia el TIPO DE ONDA');
      if (!okAmp) pistas.push(this.estado.amp < obj.amp ? 'SUBE la Amplitud' : 'BAJA la Amplitud');
      if (!okFreq) pistas.push(this.estado.freq < obj.freq ? 'SUBE la Frecuencia' : 'BAJA la Frecuencia');
      this.mensaje = 'Ajuste pendiente: ' + pistas.join(' | ');
      this.colorMensaje = '#f87171';
      this.setLed('#ef4444');
    }
    this.dibujar();
  },

  evaluarOnda: function (tipo, rad) {
    if (tipo === 'cuadrada') return Math.sin(rad) >= 0 ? 1 : -1;
    if (tipo === 'triangular') return (2 / Math.PI) * Math.asin(Math.sin(rad));
    return Math.sin(rad);
  },

  dibujar: function () {
    if (!this.ctx || !this.estado) return;
    const ctx = this.ctx;
    const w = 1024;
    const h = 512;
    const obj = this.niveles[this.nivelActual];

    ctx.fillStyle = '#08131e';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#0f2133';
    ctx.fillRect(0, 0, w, 68);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`OSCILOSCOPIO  |  ${obj.titulo}`, 26, 44);

    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'right';
    ctx.fillText(`${this.nivelActual + 1} / ${this.niveles.length}`, w - 26, 44);

    const gx = 30, gy = 84, gw = w - 60, gh = 300;
    const centroY = gy + gh / 2;
    ctx.fillStyle = '#050d15';
    ctx.fillRect(gx, gy, gw, gh);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    for (let x = gx; x <= gx + gw; x += gw / 12) {
      ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x, gy + gh); ctx.stroke();
    }
    for (let y = gy; y <= gy + gh; y += gh / 6) {
      ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + gw, y); ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(gx, centroY); ctx.lineTo(gx + gw, centroY); ctx.stroke();

    const trazarOnda = (cfg, color, grosor, punteada) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = grosor;
      if (punteada) ctx.setLineDash([14, 10]);
      ctx.beginPath();
      const escalaAmp = 24;
      for (let i = 0; i <= gw; i += 4) {
        const t = (i / gw) * Math.PI * 2 * cfg.freq + this.desfase;
        const y = centroY - this.evaluarOnda(cfg.tipo, t) * (cfg.amp * escalaAmp);
        if (i === 0) ctx.moveTo(gx + i, y);
        else ctx.lineTo(gx + i, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    trazarOnda(obj, '#facc15', 4, true);
    trazarOnda(this.estado, this.esperandoSiguiente || this.completado ? '#4ade80' : '#38bdf8', 4.5, false);

    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 3;
    ctx.strokeRect(gx, gy, gw, gh);

    ctx.fillStyle = '#0f2133';
    ctx.fillRect(0, 400, w, 112);

    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#facc15';
    ctx.fillText('--- GUIA OBJETIVO', 28, 436);

    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`TU SENAL:  ${this.estado.amp} V  |  ${this.estado.freq} kHz  |  ${this.etiquetasTipo[this.estado.tipo]}`, 310, 436);

    ctx.fillStyle = this.colorMensaje;
    ctx.font = 'bold 25px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.mensaje, w / 2, 484);

    this.tex.needsUpdate = true;
  },

  tick: function (tiempo) {
    if (!this.estado || !this.ctx || tiempo - this.ultimoTick < 75) return;
    this.ultimoTick = tiempo;
    this.desfase += 0.14;
    this.dibujar();
  },

  remove: function () {
    if (this.listeners) {
      this.listeners.forEach(({ btn, fn }) => btn.removeEventListener('click', fn));
      this.listeners = [];
    }
    if (this.meshPantalla) {
      this.el.object3D.remove(this.meshPantalla);
      if (this.matPantalla) this.matPantalla.dispose();
      if (this.geoPantalla) this.geoPantalla.dispose();
    }
    if (this.tex) this.tex.dispose();
  }
});