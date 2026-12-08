// ================= COMPONENTES EXCLUSIVOS DEL LOBBY =================

// 1. Boton COMENZAR del Lobby (hologramas con tick nativo 90Hz)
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

// 2. Tarjeta holografica translucida del Lobby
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
    const rr = window.MotorVR.rectRedondeado;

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

// 3. Marcador global en la TV de pared del Lobby (con medallas y redibujo en vivo)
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
    const rr = window.MotorVR.rectRedondeado;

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

// 4. Flotacion suave para hologramas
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

// 5. Boton Reiniciar Puntaje Global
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

// 6. Banco de laboratorio natural (Lobby)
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

// 7. Gabinete metalico gris claro (Lobby)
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