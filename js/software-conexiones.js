// ================= FASE 3: TABLERO DE CIRCUITOS 3D (3 COLUMNAS + PULSOS DE DATOS EN VIVO) =================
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
    this.pulsosActivos = [];
    this.coloresLineas = ['#38bdf8', '#f472b6', '#facc15'];

    // Estado del cable 3D en mano
    this.cableEnMano = null;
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

    // Utiles de raycasting en el plano del tablero
    this.planoMundo = new THREE.Plane();
    this.normalPlano = new THREE.Vector3();
    this.puntoPlano = new THREE.Vector3();
    this.puntoInterseccion = new THREE.Vector3();
    this.puntoLocal = new THREE.Vector3();

    const estCodigo = document.querySelector('#estacion-codigo');
    if (estCodigo) {
      const p = estCodigo.object3D.position;
      this.el.object3D.position.set(p.x, 0.65, p.z);
    }

    // Grupos 3D delante de la pantalla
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

    // Pool de 9 zonas clicables (3 columnas x 3 filas)
    this.hitboxes = [];
    for (let i = 0; i < 9; i++) {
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
      const txtVer = btnVerificar.querySelector('a-text');
      if (txtVer) {
        txtVer.setAttribute('value', 'PROBAR CIRCUITO');
        txtVer.setAttribute('width', '1.65');
      }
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
        window.RetoSoftware.mensajeConsola = 'Tablero limpio. Arrastra los cables de izquierda → centro → derecha.';
        window.MotorVR.reproducirSonido('encaje');
        this.dibujarTablero('normal');
      });
    }

    this.onSoltarGlobal = () => {
      if (!this.cableEnMano) return;
      const dt = performance.now() - this.tiempoAgarre;
      const dist = this.posActualPuntero.distanceTo(this.posInicialPuntero);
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
    this.limpiarGrupo3D(this.grupoPulsos3D);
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

  obtenerColorDeNodo: function (id) {
    const r = this.rectNodos[id];
    if (!r) return '#94a3b8';
    if (r.nodo.col === 'izq') return r.colorLinea;
    if (r.nodo.col === 'cen') {
      const entrada = this.conexiones.find((c) => c.hasta === id);
      if (entrada && this.rectNodos[entrada.desde]) {
        return this.rectNodos[entrada.desde].colorLinea;
      }
      return '#94a3b8';
    }
    if (r.nodo.col === 'der') {
      const entradaDer = this.conexiones.find((c) => c.hasta === id);
      if (entradaDer) return this.obtenerColorDeNodo(entradaDer.desde);
      return '#94a3b8';
    }
    return '#94a3b8';
  },

  crearEnchufe3D: function (colorHex, conAro) {
    const grupo = new THREE.Group();

    const cuerpoGeo = new THREE.CylinderGeometry(0.020, 0.024, 0.075, 12);
    cuerpoGeo.rotateZ(-Math.PI / 2);
    const cuerpoMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.6,
      roughness: 0.28,
      metalness: 0.25
    });
    const cuerpo = new THREE.Mesh(cuerpoGeo, cuerpoMat);
    cuerpo.name = 'cuerpo';
    grupo.add(cuerpo);

    const puntaGeo = new THREE.CylinderGeometry(0.010, 0.010, 0.036, 10);
    puntaGeo.rotateZ(-Math.PI / 2);
    const puntaMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      emissive: '#94a3b8',
      emissiveIntensity: 0.25,
      roughness: 0.2,
      metalness: 0.85
    });
    const punta = new THREE.Mesh(puntaGeo, puntaMat);
    punta.position.x = 0.048;
    grupo.add(punta);

    if (conAro) {
      const aroGeo = new THREE.RingGeometry(0.034, 0.048, 20);
      const aroMat = new THREE.MeshBasicMaterial({
        color: '#4ade80',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92
      });
      const aro = new THREE.Mesh(aroGeo, aroMat);
      aro.name = 'aroSnap';
      aro.position.set(0.048, 0, 0.01);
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
      new THREE.SphereGeometry(0.022, 10, 10),
      new THREE.MeshBasicMaterial({ color: '#ffffff' })
    );
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 12, 12),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.55 })
    );
    g.add(halo);
    g.add(nucleo);
    return g;
  },

  agregarSocket3D: function (px, py, colorHex) {
    const loc = this.pxALocal(px, py);
    const baseGeo = new THREE.CylinderGeometry(0.028, 0.032, 0.024, 14);
    baseGeo.rotateX(Math.PI / 2);
    const baseMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      emissive: colorHex,
      emissiveIntensity: 0.4,
      roughness: 0.35,
      metalness: 0.55
    });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.set(loc.x, loc.y, 0.014);
    this.grupoSockets3D.add(base);

    const centroGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.028, 12);
    centroGeo.rotateX(Math.PI / 2);
    const centroMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.9
    });
    const centro = new THREE.Mesh(centroGeo, centroMat);
    centro.position.set(loc.x, loc.y, 0.017);
    this.grupoSockets3D.add(centro);
  },

  construirSockets3D: function () {
    this.limpiarGrupo3D(this.grupoSockets3D);
    if (!this.nivel) return;

    this.nivel.nodos.forEach((nodo) => {
      const r = this.rectNodos[nodo.id];
      if (!r) return;
      const colorHeredado = this.obtenerColorDeNodo(nodo.id);

      if (nodo.col === 'izq') {
        this.agregarSocket3D(r.outPinX, r.pinY, r.colorLinea);
      } else if (nodo.col === 'cen') {
        this.agregarSocket3D(r.inPinX, r.pinY, colorHeredado);
        this.agregarSocket3D(r.outPinX, r.pinY, colorHeredado);
      } else {
        this.agregarSocket3D(r.inPinX, r.pinY, colorHeredado);
      }
    });
  },

  crearCurvaCable: function (desdeId, hastaId) {
    const a = this.rectNodos[desdeId];
    const b = this.rectNodos[hastaId];
    const p1 = this.pxALocal(a.outPinX, a.pinY);
    const p2 = this.pxALocal(b.inPinX, b.pinY);
    const dx = (p2.x - p1.x) * 0.45;
    return new THREE.CubicBezierCurve3(
      new THREE.Vector3(p1.x, p1.y, 0.03),
      new THREE.Vector3(p1.x + dx, p1.y, 0.088),
      new THREE.Vector3(p2.x - dx, p2.y, 0.088),
      new THREE.Vector3(p2.x, p2.y, 0.03)
    );
  },

  reconstruirCables3D: function () {
    this.limpiarGrupo3D(this.grupoCables3D);
    this.limpiarGrupo3D(this.grupoPulsos3D);
    this.pulsosActivos = [];
    if (!this.nivel) return;

    const mapaCurvas = {};

    this.conexiones.forEach((c) => {
      const a = this.rectNodos[c.desde];
      const b = this.rectNodos[c.hasta];
      if (!a || !b) return;

      const colorLinea = this.obtenerColorDeNodo(c.desde);
      const color = c.estado === 'ok' ? '#4ade80' : (c.estado === 'error' ? '#f87171' : colorLinea);
      const curva = this.crearCurvaCable(c.desde, c.hasta);
      mapaCurvas[c.desde + '->' + c.hasta] = { curva, conn: c, color };

      // Tubo 3D del cable
      const tuboGeo = new THREE.TubeGeometry(curva, 22, 0.014, 8, false);
      const tuboMat = new THREE.MeshStandardMaterial({
        color: color,
        emissive: color,
        emissiveIntensity: 0.72,
        roughness: 0.25,
        metalness: 0.2
      });
      this.grupoCables3D.add(new THREE.Mesh(tuboGeo, tuboMat));

      // Enchufe en origen y en destino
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
      plugFin.position.set(pFin.x - Math.cos(angFin) * 0.035, pFin.y - Math.sin(angFin) * 0.035, 0.03);
      plugFin.rotation.z = angFin;
      this.grupoCables3D.add(plugFin);
    });

    // Crear pulsos de luz 3D que viajan por cada linea completa (Izq -> Centro -> Der)
    const nodosIzq = this.nivel.nodos.filter((n) => n.col === 'izq');
    nodosIzq.forEach((nIzq) => {
      const c1 = this.conexiones.find((c) => c.desde === nIzq.id);
      if (!c1 || c1.estado === 'error') return;
      const c2 = this.conexiones.find((c) => c.desde === c1.hasta);
      if (!c2 || c2.estado === 'error') return;

      const info1 = mapaCurvas[c1.desde + '->' + c1.hasta];
      const info2 = mapaCurvas[c2.desde + '->' + c2.hasta];
      if (!info1 || !info2) return;

      const todoOk = c1.estado === 'ok' && c2.estado === 'ok';
      const colorPulso = todoOk ? '#4ade80' : this.rectNodos[nIzq.id].colorLinea;
      const velocidad = todoOk ? 1.45 : 0.92;

      for (let k = 0; k < 2; k++) {
        const mesh = this.crearEsferaPulso3D(colorPulso);
        this.grupoPulsos3D.add(mesh);
        this.pulsosActivos.push({
          mesh,
          curva1: info1.curva,
          curva2: info2.curva,
          fase: k * 1.0,
          velocidad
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

    const caida = this.nodoDestinoSnap ? 0 : Math.min(0.085, dist * 0.14);
    const cp1 = new THREE.Vector3(p1.x + dx * 0.35, p1.y + dy * 0.25 - caida, 0.105);
    const cp2 = new THREE.Vector3(p1.x + dx * 0.72, p1.y + dy * 0.80 - caida * 0.65, 0.115);

    const curva = new THREE.CubicBezierCurve3(p1, cp1, cp2, p2);
    const color = this.nodoDestinoSnap ? '#4ade80' : this.cableEnMano.color;

    const geo = new THREE.TubeGeometry(curva, 18, 0.015, 8, false);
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

    // Limpia marcas rojas/verdes de un intento anterior
    this.conexiones.forEach((c) => { c.estado = 'pendiente'; });

    const col = info.nodo.col;
    let pinX = info.outPinX;
    let ladoAnclaje = 'der';

    if (col === 'izq') {
      this.conexiones = this.conexiones.filter((c) => c.desde !== id);
      pinX = info.outPinX;
      ladoAnclaje = 'der';
    } else if (col === 'cen') {
      // Mantiene el cable que entra desde la izquierda y libera la salida derecha para conectarla
      this.conexiones = this.conexiones.filter((c) => c.desde !== id);
      pinX = info.outPinX;
      ladoAnclaje = 'der';
    } else {
      this.conexiones = this.conexiones.filter((c) => c.hasta !== id);
      pinX = info.inPinX;
      ladoAnclaje = 'izq';
    }

    const color = this.obtenerColorDeNodo(id);
    const colorFinal = color === '#94a3b8' ? '#38bdf8' : color;

    this.construirSockets3D();
    this.reconstruirCables3D();

    const loc = this.pxALocal(pinX, info.pinY);
    this.cableEnMano = {
      origenId: id,
      colOrigen: col,
      ladoAnclaje: ladoAnclaje,
      color: colorFinal,
      posInicioLocal: new THREE.Vector3(loc.x, loc.y, 0.03)
    };
    this.modoToqueRapido = false;
    this.tiempoAgarre = performance.now();
    this.nodoDestinoSnap = null;
    this.nodoHover = null;
    this.controlActivo = cursorEl || document.querySelector('#cursor-mouse') || document.querySelector('a-scene');

    this.posInicialPuntero.set(loc.x, loc.y, 0.10);
    this.posActualPuntero.set(loc.x, loc.y, 0.10);

    const offsetX = ladoAnclaje === 'izq' ? -0.025 : 0.025;
    this.actualizarCableActivo3D(loc.x + offsetX, loc.y, 0.10);

    const destinoTexto = col === 'izq' ? 'la columna del CENTRO' : (col === 'cen' ? 'la columna de la DERECHA' : 'la columna del CENTRO');
    window.RetoSoftware.mensajeConsola = 'Llevando cable desde "' + info.nodo.titulo + '" → Conéctalo en ' + destinoTexto + '.';
    window.MotorVR.reproducirSonido('encaje');
    this.dibujarTablero('normal');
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
      window.RetoSoftware.mensajeConsola = 'Cable soltado. Arrastra desde un conector hacia la columna siguiente.';
      this.dibujarTablero('normal');
      return;
    }

    const orig = this.rectNodos[cable.origenId];
    const dest = this.rectNodos[destinoId];
    if (!orig || !dest) return;

    const ordenCol = { izq: 0, cen: 1, der: 2 };
    const desdeId = ordenCol[orig.nodo.col] < ordenCol[dest.nodo.col] ? orig.nodo.id : dest.nodo.id;
    const hastaId = ordenCol[orig.nodo.col] < ordenCol[dest.nodo.col] ? dest.nodo.id : orig.nodo.id;

    // 1 salida y 1 entrada limpias por tramo
    this.conexiones = this.conexiones.filter((c) => c.desde !== desdeId && c.hasta !== hastaId);
    this.conexiones.push({ desde: desdeId, hasta: hastaId, estado: 'pendiente' });

    this.construirSockets3D();
    this.reconstruirCables3D();
    window.MotorVR.reproducirSonido('encaje');

    const total = this.conexiones.length;
    const esperadas = this.nivel.conexionesEsperadas.length;
    const completas = this.pulsosActivos.length / 2;
    if (total >= esperadas) {
      window.RetoSoftware.mensajeConsola = '¡Las 3 líneas están armadas! Pulsa PROBAR CIRCUITO para verificar el flujo.';
    } else {
      window.RetoSoftware.mensajeConsola =
        'Cable conectado (' + total + '/' + esperadas + ' cables  •  ' + completas + '/3 circuitos completos).';
    }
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

      const halfW = (r.w / this.canvasW) * this.tableroW * 0.5 + 0.06;
      const halfH = (r.h / this.canvasH) * this.tableroH * 0.5 + 0.04;

      const dentroCaja = Math.abs(lx - centro.x) <= halfW && Math.abs(ly - centro.y) <= halfH;
      const distPin = Math.hypot(lx - pin.x, ly - pin.y);

      if (dentroCaja || distPin < 0.16) {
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
      this.grupoPulsos3D.visible = true;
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
      'Arrastra los 3 cables de color desde la izquierda → centro → derecha y pulsa PROBAR CIRCUITO';
    this.dibujarTablero('normal');
    window.MotorVR.refrescarRaycasters();
  },

  calcularGeometriaNodos: function () {
    this.rectNodos = {};
    if (!this.nivel) return;

    const izq = this.nivel.nodos.filter((n) => n.col === 'izq');
    const cen = this.nivel.nodos.filter((n) => n.col === 'cen');
    const der = this.nivel.nodos.filter((n) => n.col === 'der');

    // 3 columnas con 2 pasillos de 210px libres para que los cables 3D crucen sin tapar texto
    const boxW = 344;
    const boxH = 114;
    const gap = 32;
    const startY = 219;
    const colX = { izq: 74, cen: 628, der: 1182 };

    const registrarCol = (lista, colKey) => {
      lista.forEach((nodo, i) => {
        const x = colX[colKey];
        const y = startY + i * (boxH + gap);
        const cx = x + boxW / 2;
        const cy = y + boxH / 2;
        const locCentro = this.pxALocal(cx, cy);
        this.rectNodos[nodo.id] = {
          nodo,
          x, y, w: boxW, h: boxH,
          cx, cy,
          cxLocal: locCentro.x,
          inPinX: x,
          outPinX: x + boxW,
          pinY: cy,
          colorLinea: colKey === 'izq' ? this.coloresLineas[i % this.coloresLineas.length] : '#94a3b8'
        };
      });
    };

    registrarCol(izq, 'izq');
    registrarCol(cen, 'cen');
    registrarCol(der, 'der');
  },

  posicionarHitboxes: function () {
    const W = this.canvasW;
    const H = this.canvasH;
    const nodos = this.nivel ? this.nivel.nodos : [];

    this.hitboxes.forEach((hit, idx) => {
      if (idx < nodos.length) {
        const r = this.rectNodos[nodos[idx].id];
        const loc = this.pxALocal(r.cx, r.cy);
        const lw = (r.w / W) * this.tableroW + 0.06;
        const lh = (r.h / H) * this.tableroH + 0.03;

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
        'AVISO: Te faltan cables (' + this.conexiones.length + ' de ' + esperadas.length + '). Completa las 3 líneas de punta a punta.';
      this.dibujarTablero('normal');
      return;
    }

    let aciertos = 0;
    this.conexiones.forEach((c) => {
      const ok = esperadas.some((par) => par[0] === c.desde && par[1] === c.hasta);
      c.estado = ok ? 'ok' : 'error';
      if (ok) aciertos++;
    });

    this.construirSockets3D();
    this.reconstruirCables3D();

    if (aciertos === esperadas.length && this.conexiones.length === esperadas.length) {
      window.RetoSoftware.registrarAcierto(this.nivel.ok);
    } else {
      const fallos = esperadas.length - aciertos;
      const colapso = window.RetoSoftware.registrarFallo(
        'CORTOCIRCUITO (' + fallos + (fallos === 1 ? ' tramo mal' : ' tramos mal') + '): Corrige los cables rojos y revisa la PISTA.'
      );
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
    ctx.font = 'bold 27px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.nivel.consigna, W / 2, 128, W - 90);

    // Panel central
    rr(ctx, 44, 152, W - 88, 502, 18);
    ctx.fillStyle = p.area;
    ctx.fill();
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Dos pasillos oscuros de cableado para dar aspecto de tablero tecnico
    [432, 986].forEach((px) => {
      rr(ctx, px, 206, 182, 430, 14);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Encabezados de las 3 columnas
    const etiquetas = this.nivel.etiquetas || ['1. ENTRADA', '2. PROCESO', '3. RESULTADO'];
    const centrosCol = [246, 800, 1354];
    const coloresHead = ['#7dd3fc', '#c4b5fd', '#86efac'];
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'center';
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = coloresHead[c];
      ctx.fillText(etiquetas[c], centrosCol[c], 188, 330);
    }

    // Flechas guia sutiles entre encabezados
    ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('➔', 523, 189);
    ctx.fillText('➔', 1077, 189);

    // Tarjetas de los 9 nodos
    this.nivel.nodos.forEach((nodo) => {
      const r = this.rectNodos[nodo.id];
      const esOrigen = this.cableEnMano && this.cableEnMano.origenId === nodo.id;
      const esSnap = this.nodoDestinoSnap === nodo.id;
      const esHov = this.nodoHover === nodo.id;
      const colorLinea = this.obtenerColorDeNodo(nodo.id);
      const tieneColor = colorLinea !== '#94a3b8';

      let bg = '#1e293b';
      let br = '#64748b';
      if (nodo.col === 'izq') {
        bg = '#132a46';
        br = r.colorLinea;
      } else if (nodo.col === 'cen') {
        bg = '#241748';
        br = tieneColor ? colorLinea : '#a78bfa';
      } else {
        bg = '#11302a';
        br = tieneColor ? colorLinea : '#34d399';
      }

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

      rr(ctx, r.x, r.y, r.w, r.h, 16);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = br;
      ctx.lineWidth = (esOrigen || esSnap) ? 6 : 4;
      ctx.stroke();

      // Franja de color lateral en las 3 entradas para identificar cada circuito
      if (nodo.col === 'izq') {
        rr(ctx, r.x + 6, r.y + 14, 10, r.h - 28, 5);
        ctx.fillStyle = r.colorLinea;
        ctx.fill();
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(nodo.titulo, r.cx, r.y + 48, r.w - 42);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '19px sans-serif';
      ctx.fillText(nodo.sub || '', r.cx, r.y + 86, r.w - 42);
    });

    // Barra inferior de estado
    rr(ctx, 44, 670, W - 88, 68, 12);
    ctx.fillStyle = p.barra;
    ctx.fill();
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = p.txtBarra;
    ctx.font = 'bold 22px sans-serif';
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
    const dtSec = Math.min(delta, 50) / 1000;

    if (this.animando) {
      const paso = dtSec / 0.52;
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

    // Animar esferas de luz 3D viajando por los circuitos completos
    if (this.visibleFase && this.grupoPulsos3D.visible && this.pulsosActivos.length > 0) {
      for (let i = 0; i < this.pulsosActivos.length; i++) {
        const p = this.pulsosActivos[i];
        p.fase = (p.fase + dtSec * p.velocidad) % 2;
        const pos = p.fase < 1 ? p.curva1.getPoint(p.fase) : p.curva2.getPoint(p.fase - 1);
        p.mesh.position.copy(pos);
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

      // Si agarras una tarjeta del centro, detecta automaticamente si jalas a la izquierda o a la derecha
      if (this.cableEnMano.colOrigen === 'cen') {
        const rOrig = this.rectNodos[this.cableEnMano.origenId];
        const nuevoLado = lx < rOrig.cxLocal - 0.14 ? 'izq' : 'der';
        if (nuevoLado !== this.cableEnMano.ladoAnclaje) {
          this.cableEnMano.ladoAnclaje = nuevoLado;
          const pinPx = nuevoLado === 'izq' ? rOrig.inPinX : rOrig.outPinX;
          const loc = this.pxALocal(pinPx, rOrig.pinY);
          this.cableEnMano.posInicioLocal.set(loc.x, loc.y, 0.03);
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
        this.actualizarCableActivo3D(pinLoc.x, pinLoc.y, 0.052);
      } else {
        this.actualizarCableActivo3D(lx, ly, 0.105);
      }
    }
  }
});