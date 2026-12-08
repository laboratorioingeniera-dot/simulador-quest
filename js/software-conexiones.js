// ================= FASE 3: PANEL DE CABLES 3D ESTILO AMONG US (API Y PIPELINE) =================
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
    this.coloresCables = ['#38bdf8', '#f472b6', '#facc15', '#a78bfa'];

    // Estado de arrastre del cable 3D
    this.cableEnMano = null; // { origenId, color, posInicioLocal }
    this.modoToqueRapido = false;
    this.controlActivo = null;
    this.tiempoAgarre = 0;
    this.posInicialPuntero = new THREE.Vector3();
    this.posActualPuntero = new THREE.Vector3();
    this.nodoHover = null;
    this.nodoDestinoSnap = null;

    this.visibleFase = false;
    this.animando = false;
    this.progreso = 0;

    // Utiles de raycasting sobre el plano del tablero
    this.planoMundo = new THREE.Plane();
    this.normalPlano = new THREE.Vector3();
    this.puntoPlano = new THREE.Vector3();
    this.puntoInterseccion = new THREE.Vector3();
    this.puntoLocal = new THREE.Vector3();

    // Alinea X y Z con la estacion de codigo
    const estCodigo = document.querySelector('#estacion-codigo');
    if (estCodigo) {
      const p = estCodigo.object3D.position;
      this.el.object3D.position.set(p.x, 0.65, p.z);
    }

    // Grupos 3D reales frente a la pantalla
    this.grupoSockets3D = new THREE.Group();
    this.grupoCables3D = new THREE.Group();
    this.grupoCableActivo3D = new THREE.Group();
    this.el.object3D.add(this.grupoSockets3D);
    this.el.object3D.add(this.grupoCables3D);
    this.el.object3D.add(this.grupoCableActivo3D);

    // Enchufe 3D que sigue tu mano/laser mientras arrastras
    this.tuboActivoMesh = null;
    this.enchufeActivo3D = this.crearEnchufe3D('#38bdf8', true);
    this.enchufeActivo3D.visible = false;
    this.grupoCableActivo3D.add(this.enchufeActivo3D);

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

    // Pool de 8 zonas interactivas para agarrar conectores (PC y VR)
    this.hitboxes = [];
    for (let i = 0; i < 8; i++) {
      const hit = document.createElement('a-plane');
      hit.setAttribute('visible', false);
      hit.setAttribute('material', 'shader: flat; color: #38bdf8; transparent: true; opacity: 0.001; depthWrite: false');
      hit.dataset.nodoId = '';

      hit.addEventListener('mouseenter', () => {
        if (!this.visibleFase || window.RetoSoftware.bloqueado || this.cableEnMano) return;
        this.nodoHover = hit.dataset.nodoId || null;
        this.dibujarTablero('normal');
      });
      hit.addEventListener('mouseleave', () => {
        if (this.nodoHover === hit.dataset.nodoId) {
          this.nodoHover = null;
          if (this.visibleFase && !window.RetoSoftware.bloqueado && !this.cableEnMano) {
            this.dibujarTablero('normal');
          }
        }
      });

      hit.addEventListener('mousedown', (evt) => {
        if (!this.visibleFase || window.RetoSoftware.faseActual !== 3 || window.RetoSoftware.bloqueado) return;
        if (this.cableEnMano && this.modoToqueRapido) return;
        const id = hit.dataset.nodoId;
        if (id) {
          this.agarrarCable(id, evt.detail && evt.detail.cursorEl);
        }
      });

      this.el.appendChild(hit);
      this.hitboxes.push(hit);
    }

    const btnVerificar = this.el.querySelector('#btn-verificar-conexiones');
    if (btnVerificar) {
      window.MotorVR.registrarAccion(btnVerificar, () => {
        if (!this.visibleFase || window.RetoSoftware.faseActual !== 3 || window.RetoSoftware.bloqueado) return;
        this.cancelarCableEnMano();
        this.verificar();
      });
    }

    const btnLimpiar = this.el.querySelector('#btn-limpiar-conexiones');
    if (btnLimpiar) {
      window.MotorVR.registrarAccion(btnLimpiar, () => {
        if (!this.visibleFase || window.RetoSoftware.faseActual !== 3 || window.RetoSoftware.bloqueado) return;
        this.cancelarCableEnMano();
        this.conexiones = [];
        this.reconstruirCables3D();
        window.RetoSoftware.mensajeConsola = 'Cables desconectados. Agarra un conector y arrástralo hasta su destino.';
        window.MotorVR.reproducirSonido('encaje');
        this.dibujarTablero('normal');
      });
    }

    this.onSoltarGlobal = () => {
      if (!this.cableEnMano) return;
      const dt = performance.now() - this.tiempoAgarre;
      const dist = this.posActualPuntero.distanceTo(this.posInicialPuntero);
      // Si fue un toque rapido sin arrastrar, entra en modo llevar-y-tocar
      if (!this.modoToqueRapido && dt < 230 && dist < 0.08 && !this.nodoDestinoSnap) {
        this.modoToqueRapido = true;
        return;
      }
      this.soltarCableEnDestino();
    };

    this.onToqueColocar = () => {
      if (!this.cableEnMano || !this.modoToqueRapido) return;
      if (performance.now() - this.tiempoAgarre < 180) return;
      this.soltarCableEnDestino();
    };

    window.addEventListener('mouseup', this.onSoltarGlobal);
    window.addEventListener('mousedown', this.onToqueColocar);

    this.controlesLaser = Array.from(document.querySelectorAll('[laser-controls]'));
    this.controlesLaser.forEach((ctrl) => {
      ctrl.addEventListener('triggerup', this.onSoltarGlobal);
      ctrl.addEventListener('triggerdown', this.onToqueColocar);
    });

    window.RetoSoftware.registrarConexiones(this);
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
    this.limpiarGrupo3D(this.grupoSockets3D);
    this.limpiarGrupo3D(this.grupoCables3D);
    this.limpiarTuboActivo();
  },

  pxALocal: function (px, py) {
    return {
      x: (px / this.canvasW - 0.5) * this.tableroW,
      y: (0.5 - py / this.canvasH) * this.tableroH + 0.14
    };
  },

  limpiarGrupo3D: function (grupo) {
    while (grupo.children.length > 0) {
      const child = grupo.children[0];
      grupo.remove(child);
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (obj.material.map) obj.material.map.dispose();
          obj.material.dispose();
        }
      });
    }
  },

  limpiarTuboActivo: function () {
    if (this.tuboActivoMesh) {
      this.grupoCableActivo3D.remove(this.tuboActivoMesh);
      if (this.tuboActivoMesh.geometry) this.tuboActivoMesh.geometry.dispose();
      if (this.tuboActivoMesh.material) this.tuboActivoMesh.material.dispose();
      this.tuboActivoMesh = null;
    }
  },

  crearEnchufe3D: function (colorHex, conAro) {
    const grupo = new THREE.Group();

    // Cuerpo del enchufe (apunta hacia +X)
    const cuerpoGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.085, 12);
    cuerpoGeo.rotateZ(-Math.PI / 2);
    const cuerpoMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.25
    });
    const cuerpo = new THREE.Mesh(cuerpoGeo, cuerpoMat);
    cuerpo.name = 'cuerpo';
    grupo.add(cuerpo);

    // Punta metalica conectora
    const puntaGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.042, 10);
    puntaGeo.rotateZ(-Math.PI / 2);
    const puntaMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      emissive: '#94a3b8',
      emissiveIntensity: 0.25,
      roughness: 0.2,
      metalness: 0.8
    });
    const punta = new THREE.Mesh(puntaGeo, puntaMat);
    punta.position.x = 0.056;
    grupo.add(punta);

    if (conAro) {
      const aroGeo = new THREE.RingGeometry(0.036, 0.052, 20);
      const aroMat = new THREE.MeshBasicMaterial({
        color: '#4ade80',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9
      });
      const aro = new THREE.Mesh(aroGeo, aroMat);
      aro.name = 'aroSnap';
      aro.position.set(0.055, 0, 0.01);
      aro.visible = false;
      grupo.add(aro);
    }

    return grupo;
  },

  actualizarColorEnchufe: function (enchufe, colorHex, enSnap) {
    const cuerpo = enchufe.getObjectByName('cuerpo');
    if (cuerpo && cuerpo.material) {
      cuerpo.material.color.set(colorHex);
      cuerpo.material.emissive.set(colorHex);
    }
    const aro = enchufe.getObjectByName('aroSnap');
    if (aro) aro.visible = !!enSnap;
  },

  crearEtiquetaPaso3D: function (numero, colorHex) {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const g = c.getContext('2d');
    g.beginPath();
    g.arc(48, 48, 40, 0, Math.PI * 2);
    g.fillStyle = '#0f172a';
    g.fill();
    g.strokeStyle = colorHex;
    g.lineWidth = 8;
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = 'bold 46px sans-serif';
    g.textAlign = 'center';
    g.fillText(String(numero), 48, 64);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(0.11, 0.11, 1);
    return sprite;
  },

  construirSockets3D: function () {
    this.limpiarGrupo3D(this.grupoSockets3D);
    if (!this.nivel) return;

    this.nivel.nodos.forEach((nodo) => {
      const r = this.rectNodos[nodo.id];
      if (!r) return;

      const puntos = this.nivel.modo === 'emparejar'
        ? [{ px: r.pinX, py: r.pinY, color: nodo.col === 'izq' ? r.colorCable : '#94a3b8' }]
        : [{ px: r.pinX, py: r.pinY, color: nodo.esInicio ? '#34d399' : '#60a5fa' }];

      puntos.forEach((pt) => {
        const loc = this.pxALocal(pt.px, pt.py);
        const baseGeo = new THREE.CylinderGeometry(0.032, 0.036, 0.026, 16);
        baseGeo.rotateX(Math.PI / 2);
        const baseMat = new THREE.MeshStandardMaterial({
          color: '#1e293b',
          emissive: pt.color,
          emissiveIntensity: 0.4,
          roughness: 0.35,
          metalness: 0.5
        });
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.position.set(loc.x, loc.y, 0.015);
        this.grupoSockets3D.add(base);

        const centroGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.03, 12);
        centroGeo.rotateX(Math.PI / 2);
        const centroMat = new THREE.MeshStandardMaterial({
          color: pt.color,
          emissive: pt.color,
          emissiveIntensity: 0.85
        });
        const centro = new THREE.Mesh(centroGeo, centroMat);
        centro.position.set(loc.x, loc.y, 0.018);
        this.grupoSockets3D.add(centro);
      });
    });
  },

  calcularPuntosAnclaje: function (a, b) {
    if (this.nivel.modo === 'emparejar') {
      const p1 = this.pxALocal(a.pinX, a.pinY);
      const p2 = this.pxALocal(b.pinX, b.pinY);
      const dx = (p2.x - p1.x) * 0.44;
      return {
        p1: new THREE.Vector3(p1.x, p1.y, 0.03),
        p2: new THREE.Vector3(p2.x, p2.y, 0.03),
        cp1: new THREE.Vector3(p1.x + dx, p1.y, 0.095),
        cp2: new THREE.Vector3(p2.x - dx, p2.y, 0.095)
      };
    }

    const dxPx = b.cx - a.cx;
    const dyPx = b.cy - a.cy;
    let x1Px, y1Px, x2Px, y2Px;

    if (Math.abs(dxPx) > Math.abs(dyPx)) {
      x1Px = dxPx > 0 ? a.x + a.w : a.x;
      y1Px = a.cy;
      x2Px = dxPx > 0 ? b.x : b.x + b.w;
      y2Px = b.cy;
      const p1 = this.pxALocal(x1Px, y1Px);
      const p2 = this.pxALocal(x2Px, y2Px);
      const off = (p2.x - p1.x) * 0.42;
      return {
        p1: new THREE.Vector3(p1.x, p1.y, 0.03),
        p2: new THREE.Vector3(p2.x, p2.y, 0.03),
        cp1: new THREE.Vector3(p1.x + off, p1.y, 0.09),
        cp2: new THREE.Vector3(p2.x - off, p2.y, 0.09)
      };
    } else {
      x1Px = a.cx;
      y1Px = dyPx > 0 ? a.y + a.h : a.y;
      x2Px = b.cx;
      y2Px = dyPx > 0 ? b.y : b.y + b.h;
      const p1 = this.pxALocal(x1Px, y1Px);
      const p2 = this.pxALocal(x2Px, y2Px);
      const off = (p2.y - p1.y) * 0.42;
      return {
        p1: new THREE.Vector3(p1.x, p1.y, 0.03),
        p2: new THREE.Vector3(p2.x, p2.y, 0.03),
        cp1: new THREE.Vector3(p1.x, p1.y + off, 0.09),
        cp2: new THREE.Vector3(p2.x, p2.y - off, 0.09)
      };
    }
  },

  reconstruirCables3D: function () {
    this.limpiarGrupo3D(this.grupoCables3D);
    if (!this.nivel) return;

    const ordenPipe = this.obtenerOrdenPipeline();

    this.conexiones.forEach((c) => {
      const a = this.rectNodos[c.desde];
      const b = this.rectNodos[c.hasta];
      if (!a || !b) return;

      const colorBase = this.nivel.modo === 'emparejar' ? (a.colorCable || '#38bdf8') : '#38bdf8';
      const color = c.estado === 'ok' ? '#4ade80' : (c.estado === 'error' ? '#f87171' : colorBase);

      const pts = this.calcularPuntosAnclaje(a, b);
      const curva = new THREE.CubicBezierCurve3(pts.p1, pts.cp1, pts.cp2, pts.p2);

      // Tubo 3D principal del cable
      const tuboGeo = new THREE.TubeGeometry(curva, 22, 0.016, 8, false);
      const tuboMat = new THREE.MeshStandardMaterial({
        color: color,
        emissive: color,
        emissiveIntensity: 0.72,
        roughness: 0.25,
        metalness: 0.2
      });
      const tubo = new THREE.Mesh(tuboGeo, tuboMat);
      this.grupoCables3D.add(tubo);

      // Conector 3D enchufado en el origen
      const plugIni = this.crearEnchufe3D(color, false);
      plugIni.position.copy(pts.p1);
      plugIni.rotation.z = Math.atan2(pts.cp1.y - pts.p1.y, pts.cp1.x - pts.p1.x);
      this.grupoCables3D.add(plugIni);

      if (this.nivel.modo === 'pipeline') {
        // Punta de flecha 3D en el destino
        const conoGeo = new THREE.ConeGeometry(0.034, 0.09, 12);
        conoGeo.rotateZ(-Math.PI / 2);
        const conoMat = new THREE.MeshStandardMaterial({
          color: color,
          emissive: color,
          emissiveIntensity: 0.85,
          roughness: 0.2
        });
        const flecha = new THREE.Mesh(conoGeo, conoMat);
        const ang = Math.atan2(pts.p2.y - pts.cp2.y, pts.p2.x - pts.cp2.x);
        flecha.position.set(
          pts.p2.x - Math.cos(ang) * 0.03,
          pts.p2.y - Math.sin(ang) * 0.03,
          0.045
        );
        flecha.rotation.z = ang;
        this.grupoCables3D.add(flecha);

        const paso = ordenPipe[c.desde + '->' + c.hasta];
        if (paso) {
          const medio = curva.getPoint(0.5);
          const badge = this.crearEtiquetaPaso3D(paso, color);
          badge.position.set(medio.x, medio.y, medio.z + 0.045);
          this.grupoCables3D.add(badge);
        }
      } else {
        // Conector 3D enchufado en el destino
        const plugFin = this.crearEnchufe3D(color, false);
        const ang = Math.atan2(pts.p2.y - pts.cp2.y, pts.p2.x - pts.cp2.x);
        plugFin.position.set(
          pts.p2.x - Math.cos(ang) * 0.04,
          pts.p2.y - Math.sin(ang) * 0.04,
          0.032
        );
        plugFin.rotation.z = ang;
        this.grupoCables3D.add(plugFin);
      }
    });
  },

  actualizarCableActivo3D: function (xFin, yFin, zFin) {
    if (!this.cableEnMano) return;
    this.limpiarTuboActivo();

    const p1 = this.cableEnMano.posInicioLocal;
    const p2 = new THREE.Vector3(xFin, yFin, zFin);
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dist = Math.hypot(dx, dy);

    // Caida gravitacional sutil mientras arrastras el cable en el aire
    const caida = this.nodoDestinoSnap ? 0 : Math.min(0.10, dist * 0.14);
    const cp1 = new THREE.Vector3(p1.x + dx * 0.35, p1.y + dy * 0.25 - caida, 0.11);
    const cp2 = new THREE.Vector3(p1.x + dx * 0.72, p1.y + dy * 0.80 - caida * 0.65, 0.12);

    const curva = new THREE.CubicBezierCurve3(p1, cp1, cp2, p2);
    const color = this.nodoDestinoSnap ? '#4ade80' : this.cableEnMano.color;

    const geo = new THREE.TubeGeometry(curva, 18, 0.017, 8, false);
    const mat = new THREE.MeshStandardMaterial({
      color: color,
      emissive: color,
      emissiveIntensity: 0.9,
      roughness: 0.2
    });
    this.tuboActivoMesh = new THREE.Mesh(geo, mat);
    this.grupoCableActivo3D.add(this.tuboActivoMesh);

    const ang = dist > 0.02 ? Math.atan2(p2.y - cp2.y, p2.x - cp2.x) : 0;
    this.enchufeActivo3D.position.copy(p2);
    this.enchufeActivo3D.rotation.z = ang;
    this.actualizarColorEnchufe(this.enchufeActivo3D, color, !!this.nodoDestinoSnap);
    this.enchufeActivo3D.visible = true;
  },

  agarrarCable: function (id, cursorEl) {
    const info = this.rectNodos[id];
    if (!info) return;

    // Limpia marcas rojas de un intento fallido previo
    let huboError = false;
    this.conexiones.forEach((c) => {
      if (c.estado === 'error') huboError = true;
      c.estado = 'pendiente';
    });

    // Si ya habia un cable saliendo de este conector, lo desenchufamos para re-arrastrarlo
    if (this.nivel.modo === 'emparejar') {
      this.conexiones = this.conexiones.filter((c) => c.desde !== id && c.hasta !== id);
    } else {
      this.conexiones = this.conexiones.filter((c) => c.desde !== id);
    }
    this.reconstruirCables3D();

    const loc = this.pxALocal(info.pinX, info.pinY);
    const color = this.nivel.modo === 'emparejar'
      ? (info.colorCable || '#38bdf8')
      : '#facc15';

    this.cableEnMano = {
      origenId: id,
      color: color,
      posInicioLocal: new THREE.Vector3(loc.x, loc.y, 0.03)
    };
    this.modoToqueRapido = false;
    this.tiempoAgarre = performance.now();
    this.nodoDestinoSnap = null;
    this.nodoHover = null;
    this.controlActivo = cursorEl || document.querySelector('#cursor-mouse') || document.querySelector('a-scene');

    this.posInicialPuntero.set(loc.x, loc.y, 0.10);
    this.posActualPuntero.set(loc.x, loc.y, 0.10);

    this.actualizarCableActivo3D(loc.x + 0.02, loc.y, 0.10);
    window.RetoSoftware.mensajeConsola = 'Llevando cable desde "' + info.nodo.titulo + '" — Suéltalo en el conector destino.';
    window.MotorVR.reproducirSonido('encaje');
    this.dibujarTablero(huboError ? 'normal' : 'normal');
  },

  cancelarCableEnMano: function () {
    this.cableEnMano = null;
    this.modoToqueRapido = false;
    this.nodoDestinoSnap = null;
    this.enchufeActivo3D.visible = false;
    this.limpiarTuboActivo();
  },

  soltarCableEnDestino: function () {
    const cable = this.cableEnMano;
    const destinoId = this.nodoDestinoSnap;
    this.cancelarCableEnMano();

    if (!cable || !destinoId || destinoId === cable.origenId) {
      window.RetoSoftware.mensajeConsola = 'Cable soltado. Arrastra desde un conector hasta el nodo destino.';
      this.dibujarTablero('normal');
      return;
    }

    const origenInfo = this.rectNodos[cable.origenId];
    const destinoInfo = this.rectNodos[destinoId];
    if (!origenInfo || !destinoInfo) return;

    if (this.nivel.modo === 'emparejar') {
      const izqId = origenInfo.nodo.col === 'izq' ? origenInfo.nodo.id : destinoInfo.nodo.id;
      const derId = origenInfo.nodo.col === 'der' ? origenInfo.nodo.id : destinoInfo.nodo.id;

      this.conexiones = this.conexiones.filter((c) => c.desde !== izqId && c.hasta !== derId);
      this.conexiones.push({ desde: izqId, hasta: derId, estado: 'pendiente' });
    } else {
      const desde = origenInfo.nodo.id;
      const hasta = destinoInfo.nodo.id;

      this.conexiones = this.conexiones.filter(
        (c) => c.desde !== desde && c.hasta !== hasta && !(c.desde === hasta && c.hasta === desde)
      );
      this.conexiones.push({ desde, hasta, estado: 'pendiente' });
    }

    this.reconstruirCables3D();
    window.MotorVR.reproducirSonido('encaje');
    window.RetoSoftware.mensajeConsola =
      '¡Cable enchufado! (' + this.conexiones.length + '/' + this.nivel.conexionesEsperadas.length + ')  —  Pulsa VERIFICAR al terminar.';
    this.dibujarTablero('normal');
  },

  buscarDestinoCercano: function (lx, ly) {
    if (!this.cableEnMano || !this.nivel) return null;
    const origenInfo = this.rectNodos[this.cableEnMano.origenId];
    if (!origenInfo) return null;

    let mejorId = null;
    let mejorDist = Infinity;

    for (let i = 0; i < this.nivel.nodos.length; i++) {
      const nodo = this.nivel.nodos[i];
      if (nodo.id === this.cableEnMano.origenId) continue;
      if (this.nivel.modo === 'emparejar' && nodo.col === origenInfo.nodo.col) continue;

      const r = this.rectNodos[nodo.id];
      const centro = this.pxALocal(r.cx, r.cy);
      const pin = this.pxALocal(r.pinX, r.pinY);
      const halfW = (r.w / this.canvasW) * this.tableroW * 0.5 + 0.08;
      const halfH = (r.h / this.canvasH) * this.tableroH * 0.5 + 0.06;

      const dentroCaja = Math.abs(lx - centro.x) <= halfW && Math.abs(ly - centro.y) <= halfH;
      const distPin = Math.hypot(lx - pin.x, ly - pin.y);

      if (dentroCaja || distPin < 0.19) {
        const d = Math.min(distPin, Math.hypot(lx - centro.x, ly - centro.y));
        if (d < mejorDist) {
          mejorDist = d;
          mejorId = nodo.id;
        }
      }
    }
    return mejorId;
  },

  mostrar: function (activo, inmediato) {
    this.visibleFase = !!activo;
    const controles = this.el.querySelectorAll('.ctrl-fase3');

    if (activo) {
      this.el.setAttribute('visible', true);
      controles.forEach((c) => c.classList.add('interactuable'));
      this.grupoSockets3D.visible = true;
      this.grupoCables3D.visible = true;
      this.grupoCableActivo3D.visible = true;
      if (!inmediato) window.MotorVR.reproducirSonido('holograma');
    } else {
      this.cancelarCableEnMano();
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
    if (ocultar) {
      this.cancelarCableEnMano();
    }
    this.grupoSockets3D.visible = !ocultar;
    this.grupoCables3D.visible = !ocultar;
    this.grupoCableActivo3D.visible = !ocultar;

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
    this.cancelarCableEnMano();
    this.nodoHover = null;
    this.calcularGeometriaNodos();
    this.construirSockets3D();
    this.reconstruirCables3D();
    this.posicionarHitboxes();
    this.ocultarHitboxes(false);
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
          pinX: 90 + boxW, pinY: y + boxH / 2,
          colorCable: this.coloresCables[i % this.coloresCables.length]
        };
      });

      der.forEach((nodo, i) => {
        const y = startY + i * (boxH + gap);
        this.rectNodos[nodo.id] = {
          nodo, x: 1090, y, w: boxW, h: boxH,
          cx: 1090 + boxW / 2, cy: y + boxH / 2,
          pinX: 1090, pinY: y + boxH / 2,
          colorCable: '#38bdf8'
        };
      });
    } else {
      const boxW = 460;
      const boxH = 144;
      const mapaPos = {
        tl: { x: 130, y: 224, pinX: 130 + 460, pinY: 224 + 72 },
        tr: { x: 1010, y: 224, pinX: 1010, pinY: 224 + 72 },
        bl: { x: 130, y: 472, pinX: 130 + 460, pinY: 472 + 72 },
        br: { x: 1010, y: 472, pinX: 1010, pinY: 472 + 72 }
      };

      this.nivel.nodos.forEach((nodo) => {
        const base = mapaPos[nodo.pos] || mapaPos.tl;
        this.rectNodos[nodo.id] = {
          nodo, x: base.x, y: base.y, w: boxW, h: boxH,
          cx: base.x + boxW / 2, cy: base.y + boxH / 2,
          pinX: base.pinX, pinY: base.pinY,
          colorCable: '#38bdf8'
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
        const loc = this.pxALocal(r.cx, r.cy);
        const lw = (r.w / W) * this.tableroW + 0.08;
        const lh = (r.h / H) * this.tableroH + 0.04;

        hit.dataset.nodoId = nodos[idx].id;
        hit.setAttribute('width', lw.toFixed(4));
        hit.setAttribute('height', lh.toFixed(4));
        hit.object3D.position.set(loc.x, loc.y, 0.032);
        hit.setAttribute('visible', true);
        hit.classList.add('interactuable');
      } else {
        hit.dataset.nodoId = '';
        hit.setAttribute('visible', false);
        hit.classList.remove('interactuable');
      }
    });
  },

  verificar: function () {
    if (!this.nivel) return;
    const esperadas = this.nivel.conexionesEsperadas;

    if (this.conexiones.length < esperadas.length) {
      window.RetoSoftware.mensajeConsola =
        'AVISO: Te faltan cables por enchufar (' + this.conexiones.length + ' de ' + esperadas.length + ').';
      this.dibujarTablero('normal');
      return;
    }

    let aciertos = 0;
    this.conexiones.forEach((c) => {
      const ok = esperadas.some((par) => par[0] === c.desde && par[1] === c.hasta);
      c.estado = ok ? 'ok' : 'error';
      if (ok) aciertos++;
    });

    this.reconstruirCables3D();

    if (aciertos === esperadas.length && this.conexiones.length === esperadas.length) {
      window.RetoSoftware.registrarAcierto(this.nivel.ok);
    } else {
      const colapso = window.RetoSoftware.registrarFallo(
        'CONEXIÓN INCORRECTA: Corrige los cables rojos y revisa la PISTA.'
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

    // Barra superior sin choques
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

    // Panel central estilo tablero electrico
    rr(ctx, 44, 152, W - 88, 502, 18);
    ctx.fillStyle = p.area;
    ctx.fill();
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Bahía central sutil para los cables 3D
    if (this.nivel.modo === 'emparejar') {
      rr(ctx, 535, 198, 530, 434, 14);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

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
      ctx.fillText('ARRASTRA CADA CABLE DESDE INICIO PARA ARMAR EL FLUJO (1 → 2 → 3 → 4)', W / 2, 186, W - 140);
    }

    // Tarjetas de nodos
    this.nivel.nodos.forEach((nodo) => {
      const r = this.rectNodos[nodo.id];
      const esOrigen = this.cableEnMano && this.cableEnMano.origenId === nodo.id;
      const esSnap = this.nodoDestinoSnap === nodo.id;
      const esHov = this.nodoHover === nodo.id;
      const conectado = this.conexiones.some((c) => c.desde === nodo.id || c.hasta === nodo.id);

      let bg = '#1e293b';
      let br = this.nivel.modo === 'emparejar' && nodo.col === 'izq' ? r.colorCable : '#60a5fa';
      if (this.nivel.modo === 'emparejar' && nodo.col === 'der') {
        bg = '#2e1065';
        br = '#a78bfa';
      }
      if (nodo.esInicio) {
        bg = '#064e3b';
        br = '#34d399';
      }
      if (conectado && !esOrigen && !esSnap) {
        br = '#38bdf8';
      }
      if (esHov && !esOrigen && !esSnap) {
        bg = '#0c4a6e';
        br = '#7dd3fc';
      }
      if (esOrigen) {
        bg = '#854d0e';
        br = '#facc15';
      }
      if (esSnap) {
        bg = '#14532d';
        br = '#4ade80';
      }

      rr(ctx, r.x, r.y, r.w, r.h, 16);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = br;
      ctx.lineWidth = (esOrigen || esSnap) ? 6 : 4;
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
    if (this.animando) {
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

    if (!this.cableEnMano || !this.controlActivo) return;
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

      const lx = Math.max(-1.32, Math.min(1.32, this.puntoLocal.x));
      const ly = Math.max(-0.56, Math.min(0.76, this.puntoLocal.y));
      this.posActualPuntero.set(lx, ly, 0.10);

      const destino = this.buscarDestinoCercano(lx, ly);
      if (destino !== this.nodoDestinoSnap) {
        this.nodoDestinoSnap = destino;
        this.dibujarTablero('normal');
      }

      if (destino && this.rectNodos[destino]) {
        const r = this.rectNodos[destino];
        const pinLoc = this.pxALocal(r.pinX, r.pinY);
        this.actualizarCableActivo3D(pinLoc.x, pinLoc.y, 0.055);
      } else {
        this.actualizarCableActivo3D(lx, ly, 0.105);
      }
    }
  }
});