// ================= FASE 3: MURO GIGANTE DE CONEXIONES 3D (MULTI-CABLE + PARED COMPLETA) =================
AFRAME.registerComponent('estacion-conexiones', {
  init: function () {
    this.canvasW = 2048;
    this.canvasH = 840;
    this.tableroW = 7.00;
    this.tableroH = 2.86;

    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvasW;
    this.canvas.height = this.canvasH;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;

    this.nivel = null;
    this.rectNodos = {};
    this.conexiones = [];
    this.pulsosActivos = [];
    this.coloresPaleta = ['#38bdf8', '#f472b6', '#facc15', '#a78bfa', '#2dd4bf'];

    // Estado del cable 3D en mano
    this.cableEnMano = null;
    this.modoToqueRapido = false;
    this.controlActivo = null;
    this.tiempoAgarre = 0;
    this.posInicialPuntero = new THREE.Vector3();
    this.posActualPuntero = new THREE.Vector3();
    this.nodoHover = null;
    this.nodoDestinoSnap = null;
    this.camaraBloqueada = false;

    this.visibleFase = false;

    // Utiles de raycasting sobre la pared
    this.planoMundo = new THREE.Plane();
    this.normalPlano = new THREE.Vector3();
    this.puntoPlano = new THREE.Vector3();
    this.puntoInterseccion = new THREE.Vector3();
    this.puntoLocal = new THREE.Vector3();

    // Ajusta automaticamente el tamano y la posicion al muro del fondo (#pantalla-principal)
    this.ajustarAParedFondo();

    // Grupos 3D montados frente a la pared
    this.grupoSockets3D = new THREE.Group();
    this.grupoCables3D = new THREE.Group();
    this.grupoPulsos3D = new THREE.Group();
    this.grupoCableActivo3D = new THREE.Group();
    this.el.object3D.add(this.grupoSockets3D);
    this.el.object3D.add(this.grupoCables3D);
    this.el.object3D.add(this.grupoPulsos3D);
    this.el.object3D.add(this.grupoCableActivo3D);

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

    // Pool de 9 zonas clicables sobre la pared (1 por bloque)
    this.hitboxes = [];
    for (let i = 0; i < 9; i++) {
      const hit = document.createElement('a-plane');
      hit.setAttribute('visible', false);
      hit.setAttribute('material', 'shader: flat; color: #38bdf8; transparent: true; opacity: 0.001; depthWrite: false');
      hit.dataset.nodoId = '';

      hit.addEventListener('loaded', () => {
        window.MotorVR.refrescarRaycasters();
      });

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
        this.construirSockets3D();
        this.reconstruirCables3D();
        window.RetoSoftware.mensajeConsola = 'Muro limpio. Arrastra cables 3D entre bloques para reconstruir la red.';
        window.MotorVR.reproducirSonido('encaje');
        this.dibujarTablero('normal');
      });
    }

    this.onSoltarGlobal = () => {
      if (!this.cableEnMano) return;
      const dt = performance.now() - this.tiempoAgarre;
      const dist = this.posActualPuntero.distanceTo(this.posInicialPuntero);
      if (!this.modoToqueRapido && dt < 240 && dist < 0.16 && !this.nodoDestinoSnap) {
        this.modoToqueRapido = true;
        this.liberarCamaraPC();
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
    this.liberarCamaraPC();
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
    this.limpiarGrupo3D(this.grupoPulsos3D);
    this.limpiarTuboActivo();
  },

 ajustarAParedFondo: function () {
    const pan1 = document.querySelector('#pantalla-principal');
    let px = 0;
    let py = 2.10;
    let pz = -4.8;

    if (pan1) {
      const posAttr = pan1.getAttribute('position');
      if (posAttr) {
        px = Number(posAttr.x) || 0;
        py = Number(posAttr.y) || 2.10;
        pz = (Number(posAttr.z) || -4.8) + 0.03;
      }
      const wPan = parseFloat(pan1.getAttribute('width'));
      const hPan = parseFloat(pan1.getAttribute('height'));
      this.tableroW = (wPan && wPan > 0) ? wPan * 0.98 : 5.8;
      this.tableroH = Math.min(
        (hPan && hPan > 0) ? hPan * 1.12 : 2.42,
        this.tableroW * (this.canvasH / this.canvasW)
      );
    }

    this.el.setAttribute('position', `${px} ${py} ${pz}`);
    this.el.setAttribute('scale', '1 1 1');

    const tablero = this.el.querySelector('#tablero-conexiones');
    const btnV = this.el.querySelector('#btn-verificar-conexiones');
    const btnL = this.el.querySelector('#btn-limpiar-conexiones');

    if (tablero) {
      tablero.setAttribute('width', this.tableroW.toFixed(3));
      tablero.setAttribute('height', this.tableroH.toFixed(3));
      tablero.setAttribute('position', '0 0 0');
    }

    const btnY = (-this.tableroH / 2 - 0.24).toFixed(3);
    const btnX = (this.tableroW * 0.19).toFixed(3);
    if (btnV) btnV.setAttribute('position', `-${btnX} ${btnY} 0.06`);
    if (btnL) btnL.setAttribute('position', `${btnX} ${btnY} 0.06`);
  },

  bloquearCamaraPC: function () {
    const cam = document.querySelector('[look-controls]');
    if (cam && cam.getAttribute('look-controls') && cam.getAttribute('look-controls').enabled !== false) {
      cam.setAttribute('look-controls', 'enabled', false);
      this.camaraBloqueada = true;
    }
  },

  liberarCamaraPC: function () {
    if (!this.camaraBloqueada) return;
    const cam = document.querySelector('[look-controls]');
    if (cam) cam.setAttribute('look-controls', 'enabled', true);
    this.camaraBloqueada = false;
  },

  obtenerRaycasterActivo: function () {
    if (this.controlActivo && this.controlActivo.components && this.controlActivo.components.raycaster) {
      return this.controlActivo.components.raycaster.raycaster;
    }
    const candidatos = [
      document.querySelector('#cursor-mouse'),
      document.querySelector('[cursor]'),
      document.querySelector('a-scene')
    ].concat(this.controlesLaser || []);

    for (let i = 0; i < candidatos.length; i++) {
      const el = candidatos[i];
      if (el && el.components && el.components.raycaster && el.components.raycaster.raycaster) {
        return el.components.raycaster.raycaster;
      }
    }
    return null;
  },

  pxALocal: function (px, py) {
    return {
      x: (px / this.canvasW - 0.5) * this.tableroW,
      y: (0.5 - py / this.canvasH) * this.tableroH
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

    const cuerpoGeo = new THREE.CylinderGeometry(0.044, 0.052, 0.16, 12);
    cuerpoGeo.rotateZ(-Math.PI / 2);
    const cuerpoMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.3
    });
    const cuerpo = new THREE.Mesh(cuerpoGeo, cuerpoMat);
    cuerpo.name = 'cuerpo';
    grupo.add(cuerpo);

    const puntaGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.08, 10);
    puntaGeo.rotateZ(-Math.PI / 2);
    const puntaMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      emissive: '#94a3b8',
      emissiveIntensity: 0.3,
      roughness: 0.2,
      metalness: 0.85
    });
    const punta = new THREE.Mesh(puntaGeo, puntaMat);
    punta.position.x = 0.105;
    grupo.add(punta);

    if (conAro) {
      const aroGeo = new THREE.RingGeometry(0.075, 0.105, 22);
      const aroMat = new THREE.MeshBasicMaterial({
        color: '#4ade80',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92
      });
      const aro = new THREE.Mesh(aroGeo, aroMat);
      aro.name = 'aroSnap';
      aro.position.set(0.105, 0, 0.02);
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

  crearEsferaPulso3D: function (colorHex) {
    const g = new THREE.Group();
    const nucleo = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 10, 10),
      new THREE.MeshBasicMaterial({ color: '#ffffff' })
    );
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.076, 12, 12),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.5 })
    );
    g.add(halo);
    g.add(nucleo);
    return g;
  },

  agregarSocket3D: function (px, py, colorHex) {
    const loc = this.pxALocal(px, py);
    const baseGeo = new THREE.CylinderGeometry(0.056, 0.064, 0.045, 16);
    baseGeo.rotateX(Math.PI / 2);
    const baseMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      emissive: colorHex,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.55
    });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.set(loc.x, loc.y, 0.024);
    this.grupoSockets3D.add(base);

    const centroGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.052, 12);
    centroGeo.rotateX(Math.PI / 2);
    const centroMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.9
    });
    const centro = new THREE.Mesh(centroGeo, centroMat);
    centro.position.set(loc.x, loc.y, 0.03);
    this.grupoSockets3D.add(centro);
  },

  construirSockets3D: function () {
    this.limpiarGrupo3D(this.grupoSockets3D);
    if (!this.nivel) return;

    this.nivel.nodos.forEach((nodo) => {
      const r = this.rectNodos[nodo.id];
      if (!r) return;

      if (nodo.col === 'izq') {
        this.agregarSocket3D(r.outPinX, r.pinY, r.colorBase);
      } else if (nodo.col === 'cen') {
        this.agregarSocket3D(r.inPinX, r.pinY, '#a78bfa');
        this.agregarSocket3D(r.outPinX, r.pinY, r.colorBase);
      } else {
        this.agregarSocket3D(r.inPinX, r.pinY, '#34d399');
      }
    });
  },

  reconstruirCables3D: function () {
    this.limpiarGrupo3D(this.grupoCables3D);
    this.limpiarGrupo3D(this.grupoPulsos3D);
    this.pulsosActivos = [];
    if (!this.nivel) return;

    // Agrupa salidas y entradas por nodo para separar verticalmente varios cables en un mismo bloque
    const salidasPorNodo = {};
    const entradasPorNodo = {};
    this.conexiones.forEach((c) => {
      if (!salidasPorNodo[c.desde]) salidasPorNodo[c.desde] = [];
      if (!entradasPorNodo[c.hasta]) entradasPorNodo[c.hasta] = [];
      salidasPorNodo[c.desde].push(c);
      entradasPorNodo[c.hasta].push(c);
    });

    // Ordena por altura del extremo opuesto para reducir cruces innecesarios
    Object.keys(salidasPorNodo).forEach((id) => {
      salidasPorNodo[id].sort((a, b) => this.rectNodos[a.hasta].cy - this.rectNodos[b.hasta].cy);
    });
    Object.keys(entradasPorNodo).forEach((id) => {
      entradasPorNodo[id].sort((a, b) => this.rectNodos[a.desde].cy - this.rectNodos[b.desde].cy);
    });

    this.conexiones.forEach((c, idx) => {
      const a = this.rectNodos[c.desde];
      const b = this.rectNodos[c.hasta];
      if (!a || !b) return;

      const listaOut = salidasPorNodo[c.desde];
      const listaIn = entradasPorNodo[c.hasta];
      const idxOut = listaOut.indexOf(c);
      const idxIn = listaIn.indexOf(c);

      const offOutPx = (idxOut - (listaOut.length - 1) / 2) * 32;
      const offInPx = (idxIn - (listaIn.length - 1) / 2) * 32;

      const p1 = this.pxALocal(a.outPinX, a.pinY + offOutPx);
      const p2 = this.pxALocal(b.inPinX, b.pinY + offInPx);
      const dx = (p2.x - p1.x) * 0.44;
      const zArco = 0.17 + (idx % 3) * 0.035;

      const curva = new THREE.CubicBezierCurve3(
        new THREE.Vector3(p1.x, p1.y, 0.055),
        new THREE.Vector3(p1.x + dx, p1.y, zArco),
        new THREE.Vector3(p2.x - dx, p2.y, zArco),
        new THREE.Vector3(p2.x, p2.y, 0.055)
      );

      const color = c.estado === 'ok' ? '#4ade80' : (c.estado === 'error' ? '#f87171' : a.colorBase);

      // Tubo 3D grueso y luminoso visible en toda la sala
      const tuboGeo = new THREE.TubeGeometry(curva, 24, 0.030, 8, false);
      const tuboMat = new THREE.MeshStandardMaterial({
        color: color,
        emissive: color,
        emissiveIntensity: 0.72,
        roughness: 0.25,
        metalness: 0.2
      });
      this.grupoCables3D.add(new THREE.Mesh(tuboGeo, tuboMat));

      // Enchufes 3D en ambos extremos
      const pIni = curva.getPoint(0);
      const tIni = curva.getTangent(0);
      const plugIni = this.crearEnchufe3D(color, false);
      plugIni.position.copy(pIni);
      plugIni.rotation.z = Math.atan2(tIni.y, tIni.x);
      this.grupoCables3D.add(plugIni);

      const pFin = curva.getPoint(1);
      const tFin = curva.getTangent(1);
      const angFin = Math.atan2(tFin.y, tFin.x);
      const plugFin = this.crearEnchufe3D(color, false);
      plugFin.position.set(pFin.x - Math.cos(angFin) * 0.075, pFin.y - Math.sin(angFin) * 0.075, 0.055);
      plugFin.rotation.z = angFin;
      this.grupoCables3D.add(plugFin);

      // Pulso de datos 3D viajando por el cable (si no esta en corto)
      if (c.estado !== 'error') {
        const meshPulso = this.crearEsferaPulso3D(color);
        this.grupoPulsos3D.add(meshPulso);
        this.pulsosActivos.push({
          mesh: meshPulso,
          curva: curva,
          fase: (idx * 0.27) % 1,
          velocidad: c.estado === 'ok' ? 0.95 : 0.55
        });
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

    const caida = this.nodoDestinoSnap ? 0 : Math.min(0.24, dist * 0.14);
    const cp1 = new THREE.Vector3(p1.x + dx * 0.35, p1.y + dy * 0.25 - caida, 0.22);
    const cp2 = new THREE.Vector3(p1.x + dx * 0.72, p1.y + dy * 0.80 - caida * 0.65, 0.24);

    const curva = new THREE.CubicBezierCurve3(p1, cp1, cp2, p2);
    const color = this.nodoDestinoSnap ? '#4ade80' : this.cableEnMano.color;

    const geo = new THREE.TubeGeometry(curva, 18, 0.032, 8, false);
    const mat = new THREE.MeshStandardMaterial({
      color: color,
      emissive: color,
      emissiveIntensity: 0.92,
      roughness: 0.2
    });
    this.tuboActivoMesh = new THREE.Mesh(geo, mat);
    this.grupoCableActivo3D.add(this.tuboActivoMesh);

    const ang = dist > 0.04 ? Math.atan2(p2.y - cp2.y, p2.x - cp2.x) : 0;
    this.enchufeActivo3D.position.copy(p2);
    this.enchufeActivo3D.rotation.z = ang;
    this.actualizarColorEnchufe(this.enchufeActivo3D, color, !!this.nodoDestinoSnap);
    this.enchufeActivo3D.visible = true;
  },

  agarrarCable: function (id, cursorEl) {
    const info = this.rectNodos[id];
    if (!info) return;

    // Limpia marcas de error anteriores cuando el jugador empieza a corregir
    let huboError = false;
    this.conexiones.forEach((c) => {
      if (c.estado === 'error') huboError = true;
      c.estado = 'pendiente';
    });
    if (huboError) this.reconstruirCables3D();

    const col = info.nodo.col;
    const ladoAnclaje = col === 'der' ? 'izq' : 'der';
    const pinX = ladoAnclaje === 'izq' ? info.inPinX : info.outPinX;
    const loc = this.pxALocal(pinX, info.pinY);

    this.cableEnMano = {
      origenId: id,
      colOrigen: col,
      ladoAnclaje: ladoAnclaje,
      color: info.colorBase,
      posInicioLocal: new THREE.Vector3(loc.x, loc.y, 0.055)
    };
    this.modoToqueRapido = false;
    this.tiempoAgarre = performance.now();
    this.nodoDestinoSnap = null;
    this.nodoHover = null;
    this.controlActivo = cursorEl || null;

    // Si es PC mouse, evita que girar la camara estorbe el arrastre del cable
    const esLaser = cursorEl && cursorEl.hasAttribute && cursorEl.hasAttribute('laser-controls');
    if (!esLaser) this.bloquearCamaraPC();

    this.posInicialPuntero.set(loc.x, loc.y, 0.20);
    this.posActualPuntero.set(loc.x, loc.y, 0.20);

    const offsetX = ladoAnclaje === 'izq' ? -0.08 : 0.08;
    this.actualizarCableActivo3D(loc.x + offsetX, loc.y, 0.20);

    window.RetoSoftware.mensajeConsola =
      'Llevando cable desde "' + info.nodo.titulo + '" → Suéltalo en el módulo destino (repite un par para desconectarlo).';
    window.MotorVR.reproducirSonido('encaje');
    this.dibujarTablero('normal');
  },

  cancelarCableEnMano: function () {
    this.liberarCamaraPC();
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
      window.RetoSoftware.mensajeConsola = 'Cable soltado. Arrastra desde un bloque hasta otro de la columna vecina.';
      this.dibujarTablero('normal');
      return;
    }

    const orig = this.rectNodos[cable.origenId];
    const dest = this.rectNodos[destinoId];
    if (!orig || !dest) return;

    const ordenCol = { izq: 0, cen: 1, der: 2 };
    if (Math.abs(ordenCol[orig.nodo.col] - ordenCol[dest.nodo.col]) !== 1) {
      window.RetoSoftware.mensajeConsola = 'AVISO: Conecta siempre con la columna vecina (Izquierda ↔ Centro ↔ Derecha).';
      this.dibujarTablero('normal');
      return;
    }

    const desdeId = ordenCol[orig.nodo.col] < ordenCol[dest.nodo.col] ? orig.nodo.id : dest.nodo.id;
    const hastaId = ordenCol[orig.nodo.col] < ordenCol[dest.nodo.col] ? dest.nodo.id : orig.nodo.id;

    // Multi-conexion: si ya existia ese par exacto, se desconecta; si no, se agrega sin borrar otros cables
    const idxExistente = this.conexiones.findIndex((c) => c.desde === desdeId && c.hasta === hastaId);
    if (idxExistente !== -1) {
      this.conexiones.splice(idxExistente, 1);
      window.RetoSoftware.mensajeConsola =
        'Cable desconectado (' + this.conexiones.length + '/' + this.nivel.conexionesEsperadas.length + ' cables en la red).';
    } else {
      this.conexiones.push({ desde: desdeId, hasta: hastaId, estado: 'pendiente' });
      const total = this.conexiones.length;
      const meta = this.nivel.conexionesEsperadas.length;
      window.RetoSoftware.mensajeConsola = total === meta
        ? '¡Tienes los ' + meta + ' cables conectados! Pulsa PROBAR RED abajo para verificar.'
        : '¡Cable enchufado! (' + total + '/' + meta + ' cables) — Puedes sacar más cables del mismo bloque.';
    }

    this.reconstruirCables3D();
    window.MotorVR.reproducirSonido('encaje');
    this.dibujarTablero('normal');
  },

  buscarDestinoCercano: function (lx, ly) {
    if (!this.cableEnMano || !this.nivel) return null;

    let colObjetivo = 'cen';
    if (this.cableEnMano.colOrigen === 'izq') colObjetivo = 'cen';
    else if (this.cableEnMano.colOrigen === 'der') colObjetivo = 'cen';
    else colObjetivo = this.cableEnMano.ladoAnclaje === 'izq' ? 'izq' : 'der';

    let mejorId = null;
    let mejorDist = Infinity;

    for (let i = 0; i < this.nivel.nodos.length; i++) {
      const nodo = this.nivel.nodos[i];
      if (nodo.col !== colObjetivo) continue;

      const r = this.rectNodos[nodo.id];
      const centro = this.pxALocal(r.cx, r.cy);
      const pinPx = (colObjetivo === 'izq' || (colObjetivo === 'cen' && this.cableEnMano.colOrigen === 'der'))
        ? r.outPinX
        : r.inPinX;
      const pin = this.pxALocal(pinPx, r.pinY);

      const halfW = (r.w / this.canvasW) * this.tableroW * 0.5 + 0.14;
      const halfH = (r.h / this.canvasH) * this.tableroH * 0.5 + 0.08;

      const dentroCaja = Math.abs(lx - centro.x) <= halfW && Math.abs(ly - centro.y) <= halfH;
      const distPin = Math.hypot(lx - pin.x, ly - pin.y);

      if (dentroCaja || distPin < 0.36) {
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
    const pan1 = document.querySelector('#pantalla-principal');

    if (activo) {
      if (pan1) pan1.setAttribute('visible', false);
      this.ajustarAParedFondo();
      this.el.setAttribute('visible', true);
      controles.forEach((c) => c.classList.add('interactuable'));
      this.grupoSockets3D.visible = true;
      this.grupoCables3D.visible = true;
      this.grupoPulsos3D.visible = true;
      this.grupoCableActivo3D.visible = true;
      if (!inmediato) window.MotorVR.reproducirSonido('holograma');
    } else {
      this.cancelarCableEnMano();
      controles.forEach((c) => c.classList.remove('interactuable'));
      this.ocultarHitboxes(true);
      this.el.setAttribute('visible', false);
    }

    window.MotorVR.refrescarRaycasters();
    setTimeout(() => window.MotorVR.refrescarRaycasters(), 120);
  },

  ocultarHitboxes: function (ocultar) {
    if (ocultar) {
      this.cancelarCableEnMano();
    }
    this.grupoSockets3D.visible = !ocultar;
    this.grupoCables3D.visible = !ocultar;
    this.grupoPulsos3D.visible = !ocultar;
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
    this.pulsosActivos = [];
    this.cancelarCableEnMano();
    this.nodoHover = null;
    this.calcularGeometriaNodos();
    this.construirSockets3D();
    this.reconstruirCables3D();
    this.posicionarHitboxes();
    this.ocultarHitboxes(false);
    window.RetoSoftware.mensajeConsola =
      'Arrastra cables 3D entre bloques (0/' + nivel.conexionesEsperadas.length + ' cables). Un mismo bloque puede tener varias conexiones.';
    this.dibujarTablero('normal');
    window.MotorVR.refrescarRaycasters();
  },

 calcularGeometriaNodos: function () {
    this.rectNodos = {};
    if (!this.nivel) return;

    const grupos = {
      izq: this.nivel.nodos.filter((n) => n.col === 'izq'),
      cen: this.nivel.nodos.filter((n) => n.col === 'cen'),
      der: this.nivel.nodos.filter((n) => n.col === 'der')
    };

    const colX = { izq: 114, cen: 804, der: 1494 };
    const boxW = 440;
    const areaTop = 224;
    const areaH = 508;
    let colorIdx = 0;

    ['izq', 'cen', 'der'].forEach((colKey) => {
      const lista = grupos[colKey];
      const n = lista.length;
      if (n === 0) return;

      const boxH = n === 1 ? 160 : (n === 2 ? 152 : 136);
      const gap = n === 1 ? 0 : (n === 2 ? 60 : 32);
      const totalH = n * boxH + (n - 1) * gap;
      const startY = areaTop + (areaH - totalH) / 2;

      lista.forEach((nodo, i) => {
        const x = colX[colKey];
        const y = startY + i * (boxH + gap);
        const cx = x + boxW / 2;
        const cy = y + boxH / 2;
        const locCentro = this.pxALocal(cx, cy);
        const colorBase = colKey === 'der'
          ? '#34d399'
          : this.coloresPaleta[colorIdx++ % this.coloresPaleta.length];

        this.rectNodos[nodo.id] = {
          nodo,
          x, y, w: boxW, h: boxH,
          cx, cy,
          cxLocal: locCentro.x,
          inPinX: x,
          outPinX: x + boxW,
          pinY: cy,
          colorBase: colorBase
        };
      });
    });
  },

  posicionarHitboxes: function () {
    const W = this.canvasW;
    const H = this.canvasH;
    const nodos = this.nivel ? this.nivel.nodos : [];

    this.hitboxes.forEach((hit, idx) => {
      if (idx < nodos.length) {
        const r = this.rectNodos[nodos[idx].id];
        const loc = this.pxALocal(r.cx, r.cy);
        const lw = (r.w / W) * this.tableroW + 0.12;
        const lh = (r.h / H) * this.tableroH + 0.06;

        hit.dataset.nodoId = nodos[idx].id;
        hit.setAttribute('width', lw.toFixed(4));
        hit.setAttribute('height', lh.toFixed(4));
        hit.setAttribute('position', `${loc.x.toFixed(4)} ${loc.y.toFixed(4)} 0.065`);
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

    if (this.conexiones.length === 0) {
      window.RetoSoftware.mensajeConsola = 'AVISO: Todavía no has conectado ningún cable en la pared.';
      this.dibujarTablero('normal');
      return;
    }

    let aciertos = 0;
    let sobrantes = 0;
    this.conexiones.forEach((c) => {
      const ok = esperadas.some((par) => par[0] === c.desde && par[1] === c.hasta);
      c.estado = ok ? 'ok' : 'error';
      if (ok) aciertos++;
      else sobrantes++;
    });

    this.reconstruirCables3D();

    if (aciertos === esperadas.length && sobrantes === 0) {
      window.RetoSoftware.registrarAcierto(this.nivel.ok);
    } else {
      const faltan = esperadas.length - aciertos;
      let msg = 'RED INCOMPLETA: ';
      if (sobrantes > 0 && faltan > 0) {
        msg = 'ERROR EN LA RED: Quita ' + sobrantes + ' cable(s) rojo(s) y te faltan ' + faltan + ' conexión(es). Mira la PISTA.';
      } else if (sobrantes > 0) {
        msg = 'CABLE INCORRECTO: Desconecta ' + sobrantes + ' cable(s) en rojo (repite ese par para quitarlo).';
      } else {
        msg = 'FALTAN CONEXIONES: Tus cables verdes están bien, pero faltan ' + faltan + ' más. Revisa la PISTA.';
      }
      const colapso = window.RetoSoftware.registrarFallo(msg);
      if (!colapso) {
        this.dibujarTablero('errorOn');
      }
    }
  },

  dibujarTablero: function (estado) {
    if (!this.nivel) return;
    const ctx = this.ctx;
    const W = this.canvasW;
    const H = this.canvasH;
    const rr = window.MotorVR.rectRedondeado;
    const rs = window.RetoSoftware;

    const paletas = {
      normal: { fondo: '#061322', head: '#0b2742', barra: '#082038', txtBarra: '#fde047' },
      errorOn: { fondo: '#240606', head: '#5c1212', barra: '#7f1d1d', txtBarra: '#ffffff' },
      errorOff: { fondo: '#140404', head: '#360909', barra: '#450a0a', txtBarra: '#fecaca' },
      exito: { fondo: '#051f10', head: '#114224', barra: '#14532d', txtBarra: '#ffffff' }
    };
    const p = paletas[estado] || paletas.normal;

    // Fondo plano sin bordes exteriores
    ctx.fillStyle = p.fondo;
    ctx.fillRect(0, 0, W, H);

    // Barra superior limpia con margenes seguros a ambos lados
    ctx.fillStyle = p.head;
    ctx.fillRect(0, 0, W, 76);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 25px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(this.nivel.titulo, 64, 49, 940);

    for (let v = 0; v < rs.vidasMaxSeccion; v++) {
      window.HudPuntajeVR.dibujarCorazon(ctx, 1060 + v * 36, 40, 14, v < rs.vidasSeccion);
    }

    rr(ctx, 1254, 14, 236, 48, 12);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 23px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PTS: ' + rs.puntaje + ' / 1000', 1372, 46, 214);

    const totalNiv = rs.niveles.length || 10;
    for (let i = 0; i < totalNiv; i++) {
      const cx = 1540 + i * 42;
      ctx.beginPath();
      ctx.arc(cx, 39, 14, 0, Math.PI * 2);
      if (i < rs.nivelActual || rs.completado || (i === rs.nivelActual && rs.mostrandoFelicidades)) {
        ctx.fillStyle = '#22c55e';
        ctx.fill();
      } else if (i === rs.nivelActual) {
        ctx.fillStyle = '#facc15';
        ctx.fill();
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fill();
      }
      ctx.fillStyle = (i === rs.nivelActual && !rs.mostrandoFelicidades) ? '#000000' : '#ffffff';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), cx, 45);
    }

    // Consigna y guia contenidas dentro del ancho seguro
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 29px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.nivel.consigna, W / 2, 120, W - 180);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(
      'Arrastra cables 3D entre bloques (un bloque puede tener varios cables)  •  Repite un par para desconectar',
      W / 2,
      154,
      W - 200
    );

    // Dos pasillos sutiles sin borde para el recorrido de los cables 3D
    [572, 1262].forEach((px) => {
      rr(ctx, px, 218, 214, 514, 16);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.38)';
      ctx.fill();
    });

    // Encabezados de las 3 columnas + contador
    const etiquetas = this.nivel.etiquetas || ['1. ORIGEN', '2. PUENTE', '3. DESTINO'];
    const centrosCol = [334, 1024, 1714];
    const coloresHead = ['#7dd3fc', '#c4b5fd', '#86efac'];
    ctx.font = 'bold 23px sans-serif';
    ctx.textAlign = 'center';
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = coloresHead[c];
      ctx.fillText(etiquetas[c], centrosCol[c], 200, 420);
    }

    const totalAct = this.conexiones.length;
    const totalEsp = this.nivel.conexionesEsperadas.length;
    rr(ctx, 599, 173, 160, 34, 17);
    ctx.fillStyle = totalAct === totalEsp ? '#15803d' : '#0f172a';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px monospace';
    ctx.fillText('CABLES: ' + totalAct + '/' + totalEsp, 679, 197, 144);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
    ctx.font = 'bold 25px sans-serif';
    ctx.fillText('➔', 1369, 200);

    // Tarjetas limpias (sin bordes gruesos en reposo; solo resaltan al interactuar)
    this.nivel.nodos.forEach((nodo) => {
      const r = this.rectNodos[nodo.id];
      const esOrigen = this.cableEnMano && this.cableEnMano.origenId === nodo.id;
      const esSnap = this.nodoDestinoSnap === nodo.id;
      const esHov = this.nodoHover === nodo.id;
      const cantCables = this.conexiones.filter((c) => c.desde === nodo.id || c.hasta === nodo.id).length;

      let bg = '#132a46';
      let acento = r.colorBase;
      if (nodo.col === 'cen') bg = '#241748';
      else if (nodo.col === 'der') bg = '#11302a';

      if (esHov && !esOrigen && !esSnap) {
        bg = '#0c4a6e';
        acento = '#7dd3fc';
      }
      if (esOrigen) {
        bg = '#713f12';
        acento = '#facc15';
      }
      if (esSnap) {
        bg = '#14532d';
        acento = '#4ade80';
      }

      rr(ctx, r.x, r.y, r.w, r.h, 16);
      ctx.fillStyle = bg;
      ctx.fill();

      if (esOrigen || esSnap || esHov) {
        ctx.strokeStyle = acento;
        ctx.lineWidth = 5;
        ctx.stroke();
      }

      // Barra lateral fina de color
      rr(ctx, r.x + 8, r.y + 18, 8, r.h - 36, 4);
      ctx.fillStyle = acento;
      ctx.fill();

      if (cantCables > 0) {
        rr(ctx, r.x + r.w - 110, r.y + 10, 96, 24, 12);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(cantCables + (cantCables === 1 ? ' cable' : ' cables'), r.x + r.w - 62, r.y + 27, 86);
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(nodo.titulo, r.cx, r.y + r.h * 0.48, r.w - 68);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '21px sans-serif';
      ctx.fillText(nodo.sub || '', r.cx, r.y + r.h * 0.78, r.w - 68);
    });

    // Barra inferior integrada sin bordes
    ctx.fillStyle = p.barra;
    ctx.fillRect(0, 756, W, 84);
    ctx.fillStyle = p.txtBarra;
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(rs.mensajeConsola, W / 2, 807, W - 160);

    if (rs.mostrandoColapso) {
      rs.dibujarCartelColapso(ctx, W, H);
    } else if (rs.mostrandoFelicidades || rs.completado) {
      rs.dibujarCartelFelicidades(ctx, W, H);
    }

    this.tex.needsUpdate = true;
  },
  
    // Consigna
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 31px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.nivel.consigna, W / 2, 130, W - 90);

    // Panel central gigante
    rr(ctx, 40, 154, W - 80, 592, 18);
    ctx.fillStyle = p.area;
    ctx.fill();
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Dos bahias oscuras de cableado (265px de pasillo limpio)
    [554, 1269].forEach((px) => {
      rr(ctx, px, 208, 225, 518, 16);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Encabezados de las 3 columnas + contador global de cables
    const etiquetas = this.nivel.etiquetas || ['1. ORIGEN', '2. PUENTE', '3. DESTINO'];
    const centrosCol = [309, 1024, 1739];
    const coloresHead = ['#7dd3fc', '#c4b5fd', '#86efac'];
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = coloresHead[c];
      ctx.fillText(etiquetas[c], centrosCol[c], 193, 430);
    }

    // Pill con contador de cables conectados
    const totalAct = this.conexiones.length;
    const totalEsp = this.nivel.conexionesEsperadas.length;
    rr(ctx, 592, 166, 150, 34, 17);
    ctx.fillStyle = totalAct === totalEsp ? '#15803d' : '#0f172a';
    ctx.fill();
    ctx.strokeStyle = totalAct === totalEsp ? '#4ade80' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px monospace';
    ctx.fillText('CABLES: ' + totalAct + '/' + totalEsp, 667, 190, 136);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('➔', 1381, 193);

    // Tarjetas de los nodos
    this.nivel.nodos.forEach((nodo) => {
      const r = this.rectNodos[nodo.id];
      const esOrigen = this.cableEnMano && this.cableEnMano.origenId === nodo.id;
      const esSnap = this.nodoDestinoSnap === nodo.id;
      const esHov = this.nodoHover === nodo.id;
      const cantCables = this.conexiones.filter((c) => c.desde === nodo.id || c.hasta === nodo.id).length;

      let bg = '#1e293b';
      let br = r.colorBase;
      if (nodo.col === 'izq') bg = '#132a46';
      else if (nodo.col === 'cen') bg = '#241748';
      else bg = '#11302a';

      if (esHov && !esOrigen && !esSnap) {
        bg = '#0c4a6e';
        br = '#7dd3fc';
      }
      if (esOrigen) {
        bg = '#713f12';
        br = '#facc15';
      }
      if (esSnap) {
        bg = '#14532d';
        br = '#4ade80';
      }

      rr(ctx, r.x, r.y, r.w, r.h, 18);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = br;
      ctx.lineWidth = (esOrigen || esSnap) ? 7 : 4;
      ctx.stroke();

      // Franja de color identificadora
      rr(ctx, r.x + 8, r.y + 16, 10, r.h - 32, 5);
      ctx.fillStyle = br;
      ctx.fill();

      // Insignia pequeña con cantidad de cables enchufados a este nodo
      if (cantCables > 0) {
        rr(ctx, r.x + r.w - 118, r.y + 10, 104, 26, 13);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fill();
        ctx.strokeStyle = br;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(cantCables + (cantCables === 1 ? ' cable' : ' cables'), r.x + r.w - 66, r.y + 28, 94);
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(nodo.titulo, r.cx, r.y + r.h * 0.48, r.w - 58);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '22px sans-serif';
      ctx.fillText(nodo.sub || '', r.cx, r.y + r.h * 0.78, r.w - 58);
    });

    // Barra inferior de estado
    rr(ctx, 40, 758, W - 80, 62, 12);
    ctx.fillStyle = p.barra;
    ctx.fill();
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = p.txtBarra;
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(rs.mensajeConsola, W / 2, 798, W - 120);

    if (rs.mostrandoColapso) {
      rs.dibujarCartelColapso(ctx, W, H);
    } else if (rs.mostrandoFelicidades || rs.completado) {
      rs.dibujarCartelFelicidades(ctx, W, H);
    }

    this.tex.needsUpdate = true;
  },

  tick: function (tiempo, delta) {
    const dtSec = Math.min(delta, 50) / 1000;

    // Animar pulsos de datos 3D viajando por cada cable de la pared
    if (this.visibleFase && this.grupoPulsos3D.visible && this.pulsosActivos.length > 0) {
      for (let i = 0; i < this.pulsosActivos.length; i++) {
        const p = this.pulsosActivos[i];
        p.fase = (p.fase + dtSec * p.velocidad) % 1;
        p.mesh.position.copy(p.curva.getPoint(p.fase));
      }
    }

    if (!this.cableEnMano) return;
    const rc = this.obtenerRaycasterActivo();
    if (!rc || !rc.ray) return;

    this.el.object3D.updateMatrixWorld(true);
    this.puntoPlano.setFromMatrixPosition(this.el.object3D.matrixWorld);
    this.normalPlano.set(0, 0, 1).transformDirection(this.el.object3D.matrixWorld).normalize();
    this.planoMundo.setFromNormalAndCoplanarPoint(this.normalPlano, this.puntoPlano);

    if (rc.ray.intersectPlane(this.planoMundo, this.puntoInterseccion)) {
      this.puntoLocal.copy(this.puntoInterseccion);
      this.el.object3D.worldToLocal(this.puntoLocal);

      const limX = this.tableroW * 0.49;
      const limY = this.tableroH * 0.49;
      const lx = Math.max(-limX, Math.min(limX, this.puntoLocal.x));
      const ly = Math.max(-limY, Math.min(limY, this.puntoLocal.y));
      this.posActualPuntero.set(lx, ly, 0.20);

      // Si agarras un bloque del centro, el cable sale hacia la izquierda o derecha segun hacia donde jales
      if (this.cableEnMano.colOrigen === 'cen') {
        const rOrig = this.rectNodos[this.cableEnMano.origenId];
        const nuevoLado = lx < rOrig.cxLocal - 0.25 ? 'izq' : 'der';
        if (nuevoLado !== this.cableEnMano.ladoAnclaje) {
          this.cableEnMano.ladoAnclaje = nuevoLado;
          const pinPx = nuevoLado === 'izq' ? rOrig.inPinX : rOrig.outPinX;
          const loc = this.pxALocal(pinPx, rOrig.pinY);
          this.cableEnMano.posInicioLocal.set(loc.x, loc.y, 0.055);
        }
      }

      const destino = this.buscarDestinoCercano(lx, ly);
      if (destino !== this.nodoDestinoSnap) {
        this.nodoDestinoSnap = destino;
        this.dibujarTablero('normal');
      }

      if (destino && this.rectNodos[destino]) {
        const rDest = this.rectNodos[destino];
        const pinPx = (rDest.nodo.col === 'izq' || (rDest.nodo.col === 'cen' && this.cableEnMano.colOrigen === 'der'))
          ? rDest.outPinX
          : rDest.inPinX;
        const pinLoc = this.pxALocal(pinPx, rDest.pinY);
        this.actualizarCableActivo3D(pinLoc.x, pinLoc.y, 0.11);
      } else {
        this.actualizarCableActivo3D(lx, ly, 0.22);
      }
    }
  }
});