// L'anneau d'Agendoux en 3D : les trois moments d'une journée.
// Il passe derrière le nom en haut, et devant en bas.
(() => {
  const scene = document.querySelector(".accueil");
  const titre = scene.querySelector("h1");
  const arriere = scene.querySelector(".arriere");
  const avant = scene.querySelector(".avant");
  const gl = arriere.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  const plume = avant.getContext("2d");
  if (!gl || !plume) return;

  const SOMMETS = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }";
  const PIXELS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform vec2 centre;
    uniform float echelle, incline, roulis, tour, ouverture, tube;

    const float PI = 3.14159265;
    const float TOUR = 6.2831853;

    vec3 versAnneau(vec3 p) {
      float c = cos(roulis), s = sin(roulis);
      p.xy = vec2(c * p.x + s * p.y, -s * p.x + c * p.y);
      c = cos(incline); s = sin(incline);
      return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
    }

    // Distance à l'arc d'un moment : son milieu et sa demi-longueur, en radians.
    float arc(float a, float r, float z, float milieu, float demi) {
      float d = abs(mod(a - milieu + PI, TOUR) - PI);
      d = max(d - (demi - tube - .035) * ouverture, 0.);
      return sqrt(max(r * r + 1. - 2. * r * cos(d), 0.) + z * z) - tube;
    }

    // x : distance, y : numéro du moment
    vec2 carte(vec3 monde) {
      vec3 q = versAnneau(monde);
      float a = atan(q.y, q.x) - tour;
      float r = length(q.xy);
      vec2 m = vec2(arc(a, r, q.z, 0., .8607), 0.);
      float d = arc(a, r, q.z, 2.496, 1.6353);
      if (d < m.x) m = vec2(d, 1.);
      d = arc(a, r, q.z, 4.7768, .6455);
      if (d < m.x) m = vec2(d, 2.);
      return m;
    }

    vec3 normale(vec3 p) {
      vec2 e = vec2(.002, -.002);
      return normalize(e.xyy * carte(p + e.xyy).x + e.yyx * carte(p + e.yyx).x
                     + e.yxy * carte(p + e.yxy).x + e.xxx * carte(p + e.xxx).x);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - centre) / echelle;
      vec3 oeil = vec3(0., 0., 6.5);
      vec3 rayon = normalize(vec3(uv, 0.) - oeil);

      // Rien à calculer hors de la sphère qui contient l'anneau.
      float marge = 1. + tube + .02;
      float b = dot(oeil, rayon), c = dot(oeil, oeil) - marge * marge;
      float delta = b * b - c;
      if (delta < 0.) { gl_FragColor = vec4(0.); return; }
      delta = sqrt(delta);
      float t = -b - delta, fin = -b + delta;

      // L'anneau est plat : on ne parcourt que la tranche où il se trouve.
      vec3 o = versAnneau(oeil), v = versAnneau(rayon);
      float m = tube + .004;
      float t1 = (-m - o.z) / v.z, t2 = (m - o.z) / v.z;
      t = max(t, min(t1, t2));
      fin = min(fin, max(t1, t2));
      if (t > fin) { gl_FragColor = vec4(0.); return; }

      float pixel = 1.3 / echelle, proche = 1e3, tProche = t;
      for (int i = 0; i < 72; i++) {
        float d = carte(oeil + rayon * t).x;
        if (d < proche) { proche = d; tProche = t; }
        if (d < .0005 || t > fin) break;
        t += d;
      }
      float alpha = 1. - smoothstep(pixel * .45, pixel * 1.45, proche);
      if (alpha <= 0.) { gl_FragColor = vec4(0.); return; }

      vec3 p = oeil + rayon * tProche;
      vec3 n = normale(p);
      float moment = carte(p).y;
      vec3 couleur = moment < .5 ? vec3(.97, .58, .43) : moment < 1.5 ? vec3(.40, .60, .95) : vec3(.64, .52, .90);
      vec3 clair = moment < .5 ? vec3(1., .82, .68) : moment < 1.5 ? vec3(.74, .87, 1.) : vec3(.87, .80, 1.);

      vec3 lampe = normalize(vec3(-.45, .85, .65));
      float face = dot(n, lampe);
      float jour = smoothstep(-.55, 1., face);
      float bord = 1. - max(dot(n, -rayon), 0.);
      vec3 reflet = reflect(rayon, n);

      vec3 teinte = mix(couleur * vec3(.74, .62, .78), couleur, jour);
      teinte = mix(teinte, clair, smoothstep(.25, 1., face) * .55);
      teinte += vec3(.80, .72, 1.) * pow(bord, 2.6) * .34;                       // ciel lilas sur les bords
      teinte += vec3(1., .85, .78) * smoothstep(.2, -1., n.y) * .10;             // lumière renvoyée par le sol
      float fenetre = smoothstep(.80, .90, dot(reflet, lampe));
      teinte = mix(teinte, vec3(1.), fenetre * .72);                              // reflet franc, comme du verre
      teinte = mix(teinte, vec3(1.), smoothstep(.93, .97, dot(reflet, normalize(vec3(.9, .1, .5)))) * .30);
      gl_FragColor = vec4(clamp(teinte, 0., 1.) * alpha, alpha);
    }`;

  const morceau = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, morceau(gl.VERTEX_SHADER, SOMMETS));
  gl.attachShader(prog, morceau(gl.FRAGMENT_SHADER, PIXELS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const point = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(point);
  gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);
  const u = {};
  for (const nom of ["centre", "echelle", "incline", "roulis", "tour", "ouverture", "tube"]) u[nom] = gl.getUniformLocation(prog, nom);
  scene.classList.add("en-3d");

  const calme = matchMedia("(prefers-reduced-motion: reduce)");
  let cadre, densite, qualite = 1;

  function mesurer() {
    const boite = scene.getBoundingClientRect(), nom = titre.getBoundingClientRect();
    const haut = boite.height > boite.width * 1.35;
    const rayon = nom.width * (haut ? 0.595 : 0.6);
    // Assez fin pour être net, sans faire chauffer un grand écran.
    densite = Math.min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(2.6e6 / (boite.width * boite.height)))) * qualite;
    for (const toile of [arriere, avant]) {
      toile.width = Math.round(boite.width * densite);
      toile.height = Math.round(boite.height * densite);
    }
    gl.viewport(0, 0, arriere.width, arriere.height);
    cadre = {
      x: nom.left - boite.left + nom.width / 2,
      // Le centre visuel des lettres est un peu sous le milieu de la ligne.
      y: nom.top - boite.top + nom.height * 0.56,
      rayon, incline: haut ? 0.86 : 1.17, roulis: haut ? 0.22 : 0.065, tube: haut ? 0.125 : 0.105,
    };
  }

  const vise = { x: 0, y: 0 }, suit = { x: 0, y: 0 };
  addEventListener("pointermove", (e) => {
    vise.x = (e.clientX / innerWidth) * 2 - 1;
    vise.y = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });

  function dessiner(temps, ouverture) {
    suit.x += (vise.x - suit.x) * 0.06;
    suit.y += (vise.y - suit.y) * 0.06;
    const w = arriere.width, h = arriere.height;
    const incline = cadre.incline - suit.y * 0.07 + Math.sin(temps * 0.5) * 0.02;
    const roulis = cadre.roulis - suit.x * 0.05 + Math.sin(temps * 0.37) * 0.012;
    const x = cadre.x * densite, y = cadre.y * densite;

    gl.uniform2f(u.centre, x, h - y);
    gl.uniform1f(u.echelle, cadre.rayon * densite);
    gl.uniform1f(u.incline, incline);
    gl.uniform1f(u.roulis, roulis);
    gl.uniform1f(u.tour, 0.55 - temps * 0.22 - (1 - ouverture) * 2.2);
    gl.uniform1f(u.ouverture, ouverture);
    gl.uniform1f(u.tube, cadre.tube * Math.min(1, ouverture * 3));
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // La moitié proche est recopiée par-dessus le nom.
    plume.clearRect(0, 0, w, h);
    plume.save();
    plume.translate(x, y);
    plume.rotate(-roulis);
    plume.beginPath();
    plume.rect(-2 * w, 0, 4 * w, 4 * h);
    plume.clip();
    plume.rotate(roulis);
    plume.translate(-x, -y);
    plume.drawImage(arriere, 0, 0);
    plume.restore();
  }

  let debut = 0, attente = 0, avantImage = 0, lentes = 0;
  function image(ms) {
    attente = requestAnimationFrame(image);
    debut ||= ms;
    // Appareil lent : on allège une fois ou deux la définition plutôt que de saccader.
    if (avantImage && ms - avantImage > 34 && ms - avantImage < 400) lentes++;
    else lentes = Math.max(0, lentes - 0.5);
    avantImage = ms;
    if (lentes > 24 && qualite > 0.5) { qualite *= 0.72; lentes = 0; mesurer(); }
    const s = (ms - debut) / 1000;
    const e = Math.min(s / 1.6, 1);
    dessiner(s, 1 - Math.pow(1 - e, 4));
  }
  function lancer() {
    cancelAnimationFrame(attente);
    avantImage = 0;
    if (calme.matches) dessiner(0, 1);
    else if (!document.hidden) attente = requestAnimationFrame(image);
  }

  addEventListener("resize", () => { mesurer(); if (calme.matches) dessiner(0, 1); });
  document.addEventListener("visibilitychange", lancer);
  calme.addEventListener("change", lancer);
  arriere.addEventListener("webglcontextlost", () => { cancelAnimationFrame(attente); scene.classList.remove("en-3d"); });
  document.fonts.ready.then(() => { mesurer(); lancer(); });
})();
