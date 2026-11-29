import * as THREE from '../../vendor/three/three.module.js';

import { colors, dawn, groundTone, sample } from './nimbora.mjs';
import { walk, squash, hop, orderKey, milestone, turn } from './motion.mjs';
import { OPENING } from '../content/campaign.mjs';

// Part extras: swing ±1 animates around `pivot` (legs), arm marks arms, sway bends in the wind,
// glow adds a warm emissive, plain skips the outline (eyes, cheeks, tiny trims).
// shape args: kind, x, y, z, sx, sy, sz, color, rot, extra. Right hand is -x (troops face +z).
const HEROES = {
  Zanquero: { skin: '#e0a57a', pants: '#77736a', boots: '#6b4426', bracer: '#7a4f2c', torso: '#3f64a3', neck: '#c8372d', hair: '#5a3a22',
    body: [['box', .2, .98, .23, .14, .13, .04, '#7c5a3a', 0, { plain: true }], ['sphere', .44, 1.42, 0, .36, .26, .38, '#a3aab2'], ['box', -.12, 1.35, -.24, .2, .26, .05, '#c8372d', 0, { plain: true }]],
    right: [['box', -.43, .85, .2, .08, .12, .26, '#5b3b24'], ['box', -.43, .85, .5, .07, .1, .54, '#c4ccd4']],
    left: [['sphere', .58, 1.0, .12, .12, .7, .7, '#4a4f56'], ['sphere', .62, 1.0, .12, .1, .62, .62, '#8a5a32'], ['sphere', .68, 1.0, .12, .05, .26, .18, '#e8b93a', 0, { plain: true }]],
    head: [['sphere', 0, 1.88, -.03, .42, .24, .4, '#5a3a22'], ['cone', .1, 1.98, -.05, .14, .16, .14, '#5a3a22'], ['cone', -.12, 1.97, -.02, .13, .14, .13, '#5a3a22'], ['sphere', 0, 1.58, .12, .3, .16, .2, '#a5784f']] },
  Hortelano: { skin: '#e8b48a', pants: '#8a8170', boots: '#6b4426', bracer: '#e8b48a', torso: '#5f86b8', sleeve: '#5f86b8', neck: '#c8372d', hair: '#6b4a2c',
    body: [['box', 0, .92, .23, .5, .48, .04, '#b7ab8f', 0, { plain: true }], ['sphere', 0, .98, .26, .1, .14, .03, '#e2b33f', 0, { plain: true }]],
    right: [], left: [['cylinder', .52, .8, .18, .34, .24, .34, '#b0803f'], ['sphere', .52, .94, .18, .26, .12, .26, '#e3c25a', 0, { plain: true }]],
    head: [['sphere', 0, 1.86, -.04, .4, .2, .38, '#6b4a2c'], ['sphere', 0, 1.6, .14, .24, .1, .12, '#c89070']] },
  'Salteador desesperado': { thin: true, skin: '#d9a07a', pants: '#5c5348', boots: '#3f3127', bracer: '#6a5a44', torso: '#6e5a42', neck: '#b08a3c', hair: '#2b2420',
    body: [['box', 0, 1.1, -.2, .5, .7, .06, '#4a4038']],
    right: [['cylinder', -.43, 1.05, .16, .1, .55, .1, '#7a5634'], ['sphere', -.43, 1.32, .16, .18, .2, .18, '#6a4a2c']], left: [],
    head: [['cone', 0, 1.9, -.03, .5, .5, .48, '#4a4038'], ['box', 0, 1.62, .17, .32, .14, .06, '#b08a3c', 0, { plain: true }]] }
};
const model = (clan, name, type) => {
  const green = clan === 'Valdren', c = clan === 'Banda' ? '#c94a3b' : green ? '#72ad65' : '#b87549', light = green ? '#d5e99b' : '#e7c991', dark = green ? '#397350' : '#466d72', pink = '#e89779';
  const shape = (kind, x, y, z, sx, sy, sz, color = c, rot = 0, extra = {}) => ({ kind, x, y, z, sx, sy, sz, color, rot, ...extra });
  if (type === 'building') {
    const base = green
      ? [shape('cylinder', 0, .16, 0, 1.66, .3, 1.58, '#7a553a'),
         shape('cylinder', 0, .54, 0, 1.18, .74, 1.1, '#c19a68'),
         shape('leaf', 0, .98, .05, 1.52, .58, 1.42, '#789749', 0, { sway: 1 }),
         shape('box', 0, .44, .56, .36, .5, .13, '#3e2a22'),
         shape('sphere', 0, .68, .56, .36, .22, .13, '#3e2a22'),
         shape('sphere', -.42, .66, .44, .15, .15, .12, '#ffd27a', 0, { glow: '#ffb14a', plain: true }),
         shape('sphere', .42, .66, .44, .15, .15, .12, '#ffd27a', 0, { glow: '#ffb14a', plain: true }),
         shape('leaf', .72, .1, .52, .62, .16, .24, '#7a553a', .45),
         shape('leaf', -.78, .1, .28, .6, .16, .24, '#7a553a', -.55),
         shape('leaf', .18, .1, -.84, .58, .16, .22, '#7a553a', 1.25)]
      : [shape('box', 0, .19, 0, 1.67, .38, 1.58, '#485354'),
         shape('box', 0, .52, 0, 1.38, .55, 1.26, '#b67449'),
         shape('box', 0, .85, 0, 1.48, .24, 1.38, '#377073'),
         shape('box', .1, .52, .65, .42, .4, .11, '#262f37')];
    const forms = {
      'Granero Mayor': [
        shape('cylinder', 0, 1.07, 0, .55, 1.68, .52, '#986744'),
        shape('leaf', -.33, 1.54, -.1, 1.56, .74, 1.27, '#5a7e44', -.36, { sway: 1 }),
        shape('leaf', .47, 1.55, .05, 1.20, .65, 1.17, '#98af60', .37, { sway: 1 }),
        shape('leaf', .01, 1.94, -.16, 1.24, .64, 1.11, '#bace76', 0, { sway: 1 }),
        shape('sphere', .43, 1.1, .61, .21, .36, .21, '#ffe19a'),
        shape('sphere', -.45, 1.13, .5, .19, .29, .19, '#efab76'),
        shape('leaf', -.68, .29, .7, .74, .26, .27, '#a17b4b', .55),
        shape('cylinder', .98, .62, .72, .06, .74, .06, '#5a4030'),
        shape('sphere', .98, 1.04, .72, .19, .21, .19, '#ffe2a0', 0, { glow: '#ffb85a', plain: true }),
        shape('cylinder', -.72, 1.2, .74, .05, 1.3, .05, '#5a4030'),
        shape('box', -.58, 1.72, .74, .3, .22, .04, '#dcea8f', 0, { sway: 2 }),
        shape('cylinder', .66, .36, .78, .08, .14, .08, '#f1e2c4', 0, { plain: true }),
        shape('sphere', .66, .46, .78, .24, .14, .24, '#ef8a5e', 0, { plain: true })
      ],
      'Cobertizo de Campo': [shape('leaf', -.45, .9, 0, .75, .3, .48, '#8ccc79'), shape('leaf', .48, .9, .05, .68, .27, .43, light)],
      'Torre de Hondas': [shape('cylinder', 0, .8, 0, .23, 1.5, .23, dark), shape('cone', 0, 1.8, 0, .72, .5, .72, pink)],
      'Era': [shape('box', 0, 1.25, 0, .55, .95, .55, light), shape('cylinder', 0, 1.9, 0, .3, .55, .3, dark)],
      'Palomar': [shape('cylinder', 0, 1.35, 0, .2, 2.1, .2, dark), shape('leaf', 0, 2.35, 0, .75, .28, .72, light)],
      'Casa de Hierbas': [shape('sphere', 0, 1.08, 0, .8, .68, .8, light), shape('sphere', 0, 1.08, 0, .3, .29, .3, pink)],
      'Casa del Consejo': [shape('sphere', 0, 1.4, 0, .55, .7, .55, pink), shape('leaf', 0, 2, 0, .8, .23, .8, light)],
      'Pasarela de Tablas': [shape('box', 0, .78, 0, 2.1, .22, .55, light), shape('cylinder', -.75, .42, 0, .1, .8, .1, dark), shape('cylinder', .75, .42, 0, .1, .8, .1, dark)],
      'Patio de Medidas': [
        shape('cylinder', .31, 1.24, -.17, .45, 1.49, .45, '#bc8554'),
        shape('cylinder', .31, 1.37, -.17, .53, .14, .53, '#e7b775'),
        shape('cone', .31, 2.01, -.17, .76, .57, .76, '#418388'),
        shape('box', -.4, 1.07, .09, .62, .18, 1.08, '#dac28d'),
        shape('torus', -.38, .54, .69, .55, .55, .65, '#dfad73')
      ],
      'Taller de Cuñas': [shape('cylinder', 0, .9, 0, .65, .3, .65, '#e2b956'), shape('box', 0, 1.45, 0, .65, .8, .65, '#5f8790')],
      'Colector Eolico': [shape('cylinder', 0, 1.2, 0, .16, 2, .16, '#d9c18d'), shape('leaf', 0, 2.3, 0, .82, .12, .2, '#d8e7d0'), shape('leaf', 0, 2.3, 0, .2, .12, .82, '#d8e7d0')],
      'Campana de Alerta': [shape('cylinder', 0, 1.25, 0, .44, .55, .44, '#ebc460'), shape('cone', 0, 1.68, 0, .48, .42, .48, '#d78c52')],
      'Cometa de Senales': [shape('kite', 0, 1.75, 0, .75, .85, .22, '#e6dca7'), shape('cylinder', 0, 1, 0, .12, 1.5, .12, '#526e6d')],
      'Banco de Bobinas': [shape('cylinder', 0, 1, 0, .72, .25, .72, '#bd8857'), shape('torus', 0, 1.36, 0, .47, .13, .47, '#e6c163')],
      'Prensa de Cielo': [shape('box', 0, 1.35, 0, .95, 1.35, .95, '#617982'), shape('cylinder', 0, 2.15, 0, .38, .38, .38, '#e5bd61')],
      'Pasarela Plegable': [shape('box', 0, .75, 0, 2, .2, .5, '#d4b36c'), shape('cylinder', -.68, .43, 0, .11, .75, .11, '#596e67'), shape('cylinder', .68, .43, 0, .11, .75, .11, '#596e67')],
      'Contrapeso de Viento': [shape('cylinder', 0, 1.45, 0, .42, 2.4, .42, '#e6d48b'), shape('sphere', 0, 2.85, 0, .6, .6, .6, '#83e7ef'), shape('cone', 0, .5, 0, .9, .55, .9, '#826a51')]
    };
    return base.concat(forms[name] || [shape('sphere', 0, 1.1, 0, .6, .7, .6, light)]);
  }
  // Valdren troops and raiders follow the approved 2D concepts (29/11): heroic proportions, head 1/5 of the
  // height, broad shoulders, big forearms, short sturdy legs; rugged field gear, no shining knights.
  if (HEROES[name]) {
    const g = HEROES[name], skin = g.skin, hip = .62, shoulder = 1.38;
    const leg = side => [
      shape('cylinder', side * .15, .44, 0, g.thin ? .17 : .21, .4, g.thin ? .17 : .21, g.pants, 0, { swing: side, pivot: hip }),
      shape('box', side * .15, .13, .04, .25, .26, .34, g.boots, 0, { swing: side, pivot: hip })
    ];
    const arm = (side, extra = []) => [
      shape('cylinder', side * .43, 1.2, 0, g.thin ? .15 : .19, .34, g.thin ? .15 : .19, g.sleeve ?? skin, 0, { swing: -side, pivot: shoulder, arm: true }),
      shape('cylinder', side * .43, .97, .02, g.thin ? .18 : .23, .2, g.thin ? .18 : .23, g.bracer, 0, { swing: -side, pivot: shoulder, arm: true }),
      shape('sphere', side * .43, .84, .04, .2, .2, .2, skin, 0, { swing: -side, pivot: shoulder, arm: true }),
      ...extra.map(p => ({ ...p, swing: -side, pivot: shoulder, arm: true }))
    ];
    return [
      ...leg(-1), ...leg(1),
      shape('cylinder', 0, .7, 0, g.thin ? .48 : .62, .12, g.thin ? .38 : .46, '#5b3b24'),
      shape('box', 0, .7, g.thin ? .2 : .24, .13, .1, .05, '#e2b33f', 0, { plain: true }),
      shape('capsule', 0, 1.05, 0, g.thin ? .54 : .74, .5, g.thin ? .38 : .48, g.torso),
      ...g.body.map(a => shape(...a)),
      ...arm(-1, g.right.map(a => shape(...a))), ...arm(1, g.left.map(a => shape(...a))),
      shape('cylinder', 0, 1.47, 0, g.thin ? .3 : .38, .12, g.thin ? .3 : .36, g.neck),
      shape('sphere', 0, 1.7, .02, .38, .42, .38, skin),
      shape('sphere', -.08, 1.72, .19, .06, .07, .04, '#2b2420', 0, { plain: true }),
      shape('sphere', .08, 1.72, .19, .06, .07, .04, '#2b2420', 0, { plain: true }),
      shape('box', 0, 1.79, .18, .26, .05, .04, g.hair, 0, { plain: true }),
      ...g.head.map(a => shape(...a))
    ];
  }
  const legs = [
    shape('cylinder', -.15, .18, 0, .14, .36, .14, dark, 0, { swing: 1, pivot: .36 }),
    shape('cylinder', .15, .18, 0, .14, .36, .14, dark, 0, { swing: -1, pivot: .36 }),
    shape('sphere', -.15, .03, .03, .19, .12, .22, '#4a3a2c', 0, { swing: 1, pivot: .36, plain: true }),
    shape('sphere', .15, .03, .03, .19, .12, .22, '#4a3a2c', 0, { swing: -1, pivot: .36, plain: true })
  ];
  const body = [shape('capsule', 0, .54, 0, .4, .58, .36, c)];
  const form = {
    Hortelano: [
      shape('cylinder', 0, .44, 0, .42, .07, .38, '#a07a48', 0, { plain: true }),
      shape('cylinder', -.27, .6, 0, .12, .34, .12, light, 0, { swing: -1, pivot: .76, arm: true }),
      shape('cylinder', .27, .6, 0, .12, .34, .12, light, 0, { swing: 1, pivot: .76, arm: true }),
      shape('sphere', -.27, .4, 0, .15, .15, .15, '#f6d5a4', 0, { swing: -1, pivot: .76, arm: true, plain: true }),
      shape('sphere', .27, .4, 0, .15, .15, .15, '#f6d5a4', 0, { swing: 1, pivot: .76, arm: true, plain: true }),
      shape('sphere', 0, .98, .08, .48, .46, .46, '#f6d5a4'),
      shape('sphere', -.11, 1.01, .3, .075, .085, .05, '#2b2420', 0, { plain: true }),
      shape('sphere', .11, 1.01, .3, .075, .085, .05, '#2b2420', 0, { plain: true }),
      shape('sphere', -.18, .92, .27, .09, .06, .05, '#f3a48c', 0, { plain: true }),
      shape('sphere', .18, .92, .27, .09, .06, .05, '#f3a48c', 0, { plain: true }),
      shape('leaf', 0, 1.24, -.02, .68, .32, .6, light),
      shape('leaf', -.24, .84, -.22, .44, .46, .24, '#75964a', -.4),
      shape('cylinder', 0, 1.44, 0, .05, .18, .05, '#6d9a4c', 0, { plain: true }),
      shape('leaf', .06, 1.55, .02, .22, .12, .14, '#a9d06a', .5, { plain: true }),
      shape('sphere', 0, .76, -.27, .38, .42, .24, '#a77e4d')
    ],
    'Salteador desesperado': [shape('sphere', 0, .99, .08, .48, .46, .46, '#e7b887'), shape('cone', 0, 1.3, 0, .8, .3, .8, '#2b2b30'), shape('box', 0, .81, .3, .48, .16, .1, '#c94a3b'), shape('torus', .35, .5, 0, .4, .4, .12, '#c98b4a')],
    Zanquero: [shape('cone', 0, 1.05, 0, .38, .64, .38, dark), shape('cone', .31, .48, 0, .13, .48, .13, '#5a874d')],
    'Hondero de Surcos': [shape('sphere', 0, 1.06, .22, .23, .23, .23, pink), shape('cylinder', 0, .69, .36, .12, .55, .12, dark)], Carretero: [shape('box', 0, .67, .25, .62, .72, .2, '#87a77b'), shape('cone', 0, 1.22, 0, .47, .37, .47, light)],
    'Planeador de Copa': [shape('leaf', 0, .75, 0, 1.0, .13, .43, light), shape('cone', 0, .65, 0, .18, .58, .18, pink)], Nudoguardia: [shape('torus', 0, .63, 0, .5, .14, .5, '#b29b61'), shape('cone', 0, 1.13, 0, .34, .46, .34, dark)],
    Polinizadora: [shape('sphere', -.35, .7, 0, .28, .19, .18, light), shape('sphere', .35, .7, 0, .28, .19, .18, light), shape('sphere', 0, 1.03, .32, .13, .13, .13, pink)], Trepacopas: [shape('cylinder', 0, .68, .26, .22, .58, .22, '#9a7652'), shape('leaf', -.37, .94, 0, .3, .35, .26, light), shape('leaf', .37, .94, 0, .3, .35, .26, light)],
    Brizna: [shape('leaf', 0, 1.13, 0, .57, .45, .5, pink), shape('cone', 0, 1.45, 0, .28, .42, .28, light), shape('torus', 0, 1.75, 0, .38, .08, .38, '#f6d782')], Olmo: [shape('cylinder', 0, 1.08, 0, .26, 1.1, .26, '#8c6849'), shape('leaf', -.4, 1.43, 0, .42, .42, .34, light), shape('leaf', .4, 1.43, 0, .42, .42, .34, dark)],
    Cantero: [shape('box', 0, .94, .16, .34, .2, .48, '#dbbd80'), shape('cylinder', 0, 1.08, 0, .25, .25, .25, '#8ca1a0')], Rodacanto: [shape('torus', 0, .38, 0, .49, .15, .49, '#b97b48'), shape('box', 0, .81, 0, .47, .38, .53, '#708b8e')], 'Tirador de Cuñas': [shape('boomerang', 0, .91, .3, .6, .16, .15, '#f0c65c')], 'Escudo de Teja': [shape('box', 0, .65, .34, .7, .82, .18, '#d0a86b'), shape('cone', 0, 1.17, 0, .32, .35, .32, '#769599')], Saltanubes: [shape('sphere', 0, .68, 0, .43, .36, .42, '#c3d7d0'), shape('cone', 0, 1.13, 0, .24, .48, .24, '#d69d60')], Tizafaro: [shape('cylinder', 0, .53, .28, .16, .75, .16, '#e5c16b'), shape('box', 0, .91, .42, .24, .24, .55, '#586f77')], Cargabobina: [shape('torus', 0, .84, 0, .36, .15, .36, '#e6bf59'), shape('cylinder', 0, 1.07, 0, .18, .4, .18, '#749a9a')], 'Andamio Andante': [shape('box', 0, .66, 0, .8, .73, .72, '#b78759'), shape('cylinder', -.36, .18, 0, .18, .28, .18, '#596e71'), shape('cylinder', .36, .18, 0, .18, .28, .18, '#596e71')], Mica: [shape('cone', 0, 1.17, 0, .55, .65, .55, '#dd9579'), shape('torus', 0, 1.52, 0, .46, .1, .46, '#e7cd82')], Tono: [shape('box', 0, .9, 0, .55, .72, .42, '#718c8e'), shape('cylinder', 0, 1.42, 0, .3, .25, .3, '#dfbd68')]
  };
  return legs.concat(body, form[name] || [shape('sphere', 0, 1.03, .12, .29, .29, .29, light)]);
};

const SOFT_DOT = 'varying vec3 vColor; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(vColor, smoothstep(.5, .18, d)); }';
const CONFETTI = ['#ff8fa3', '#ffd166', '#8be28f', '#7fd9ff', '#c9a3ff', '#fff6d6'];

export class ThreeView {
  constructor(host, game) {
    this.game = game; this.selected = new Set(); this.box = null; this.ghost = null; this.spawnView = game.mission ? [11.2, 0, 26.8, .52] : [8.95, 0, 24.55, 1]; this.zoom = this.spawnView[3]; this.center = new THREE.Vector3(...this.spawnView.slice(0, 3)); this.particles = []; this.lastHp = new Map(); this.lastFogTick = -1; this.lastMapTick = -1;
    this.dawn = !!game.mission; this.palette = this.dawn ? dawn : colors;
    this.motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.time = { value: 0 }; this.pixel = { value: Math.min(devicePixelRatio, 1.5) };
    this.anims = new Map(); this.facing = new Map(); this.lastCargo = new Map(); this.lastOrder = new Map(); this.markers = []; this.lastResources = null; this.celebrated = false; this.lastEventId = 0;
    this.scene = new THREE.Scene(); this.scene.background = this.dawn ? null : new THREE.Color(colors.hidden);
    this.camera = new THREE.OrthographicCamera(-25, 25, 7, -7, .1, 180);
    this.renderer = new THREE.WebGLRenderer({ antialias: devicePixelRatio < 1.5, powerPreference: 'high-performance', alpha: this.dawn }); this.renderer.setPixelRatio(this.pixel.value); this.renderer.shadowMap.enabled = false; this.renderer.outputColorSpace = THREE.SRGBColorSpace; host.replaceChildren(this.renderer.domElement);
    // Four-tone ramp; at dawn the shadow tones lean cool so the warm sun reads as sunrise.
    const ramp = this.dawn ? [96, 88, 128, 255, 160, 148, 158, 255, 222, 212, 190, 255, 255, 250, 236, 255] : [44, 83, 65, 255, 118, 157, 104, 255, 198, 216, 151, 255, 248, 239, 185, 255];
    this.ramp = new THREE.DataTexture(new Uint8Array(ramp), 4, 1); this.ramp.magFilter = this.ramp.minFilter = THREE.NearestFilter; this.ramp.generateMipmaps = false; this.ramp.needsUpdate = true;
    if (this.dawn) {
      this.scene.add(new THREE.HemisphereLight('#ffe2c4', '#6a6888', 1.35));
      const sun = new THREE.DirectionalLight('#ffc48a', 1.75); sun.position.set(-18, 20, 30); this.scene.add(sun);
      const rim = new THREE.DirectionalLight('#9fb6ff', .45); rim.position.set(30, 14, -24); this.scene.add(rim);
    } else {
      this.scene.add(new THREE.HemisphereLight('#fff5da', '#49665a', 1.5)); const sun = new THREE.DirectionalLight('#fff1c9', 1.3); sun.position.set(-25, 40, 28); this.scene.add(sun);
    }
    this.sceneryTint = new THREE.Color(); this.buildTerrain(); this.buildModels(); this.buildEffects(); this.buildMinimap(); this.resize(); addEventListener('resize', () => this.resize());
  }
  material(color, outline = false, glow = null) {
    if (outline) return new THREE.MeshBasicMaterial({ color: this.dawn ? '#3b2f3f' : '#253831', side: THREE.BackSide });
    const m = new THREE.MeshToonMaterial({ color, gradientMap: this.ramp });
    if (glow) { m.emissive = new THREE.Color(glow); m.emissiveIntensity = .9; }
    return m;
  }
  // Vertex wind on an instanced toon/basic material: sways the top of each instance by its world position.
  wind(material, strength, lift = 'smoothstep(-.3, .6, position.y)') {
    material.onBeforeCompile = shader => {
      shader.uniforms.uTime = this.time;
      shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace('#include <begin_vertex>',
        `#include <begin_vertex>\n float gust = sin(uTime * 1.3 + instanceMatrix[3][0] * .9 + instanceMatrix[3][2] * .6);\n transformed.x += gust * ${strength} * ${lift};\n transformed.z += cos(uTime * .9 + instanceMatrix[3][0] * .5) * ${strength} * .5 * ${lift};`);
    };
    material.customProgramCacheKey = () => `wind${strength}${lift}`;
    return material;
  }
  geometry(kind) {
    return ({ box: () => new THREE.BoxGeometry(1, 1, 1), sphere: () => new THREE.SphereGeometry(.5, 10, 8), capsule: () => new THREE.CapsuleGeometry(.5, .6, 3, 6), cone: () => new THREE.ConeGeometry(.5, 1, 7), cylinder: () => new THREE.CylinderGeometry(.5, .5, 1, 9), torus: () => new THREE.TorusGeometry(.5, .15, 5, 12), leaf: () => new THREE.SphereGeometry(.5, 7, 5), kite: () => new THREE.OctahedronGeometry(.5), boomerang: () => new THREE.TorusGeometry(.5, .16, 4, 8, 2.3) })[kind]();
  }
  buildTerrain() {
    const { size: S, terrain, resources } = this.game.map, palette = this.palette;
    const seed = this.game.seed, o = new THREE.Object3D(), color = new THREE.Color(), blend = new THREE.Color();
    const ground = new THREE.InstancedMesh(new THREE.BoxGeometry(1.003, .14, 1.003), this.material('#ffffff'), S * S);
    const hillGeometry = new THREE.CylinderGeometry(.52, .706, .49, 4, 1, false, Math.PI / 4);
    const hills = new THREE.InstancedMesh(hillGeometry, this.material('#ffffff'), S * S);
    const waterMaterial = this.material('#ffffff');
    waterMaterial.onBeforeCompile = shader => {
      shader.uniforms.uTime = this.time;
      shader.vertexShader = `varying vec2 vWave;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWave = (instanceMatrix * vec4(transformed, 1.)).xz;');
      shader.fragmentShader = `uniform float uTime; varying vec2 vWave;\n${shader.fragmentShader}`.replace('#include <color_fragment>',
        '#include <color_fragment>\n float shimmer = sin(uTime * 1.1 + vWave.x * 2.3 + vWave.y * 1.6) * sin(uTime * .7 - vWave.y * 2.9);\n diffuseColor.rgb += vec3(.06, .09, .08) * shimmer;');
    };
    waterMaterial.customProgramCacheKey = () => 'water';
    const water = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), waterMaterial, S * S);
    const ripples = new THREE.InstancedMesh(new THREE.PlaneGeometry(.72, .025), this.wind(new THREE.MeshBasicMaterial({ color: this.dawn ? '#dffcf4' : '#9fefe1', transparent: true, opacity: .55, depthWrite: false }), '.14', '1.'), S * S * 2);
    let wet = 0, wave = 0, high = 0;
    for (let i = 0; i < terrain.length; i++) {
      const x = i % S, z = Math.floor(i / S), t = terrain[i], n = sample(x, z, seed);
      const [first, second, mix] = groundTone(x, z, t, seed);
      color.set(palette[first]).lerp(blend.set(palette[second]), mix);
      o.position.set(x + .5, t === 2 ? -.22 : -.075, z + .5);
      o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix();
      ground.setMatrixAt(i, o.matrix);
      ground.setColorAt(i, t === 1 ? blend.set(palette.meadow).lerp(color, .68) : color);
      if (t === 1) {
        o.position.y = .235; o.updateMatrix();
        hills.setMatrixAt(high, o.matrix); hills.setColorAt(high++, color);
      }
      if (t !== 2) continue;
      o.position.y = -.065; o.rotation.x = -Math.PI / 2; o.scale.set(1, 1, 1); o.updateMatrix();
      water.setMatrixAt(wet, o.matrix); water.setColorAt(wet++, color);
      for (let j = 0; j < 2; j++) {
        o.position.set(x + .46 + j * .08, -.056, z + .32 + j * .32);
        o.scale.set(.63 + n * .28 - j * .15, 1, 1); o.updateMatrix();
        ripples.setMatrixAt(wave++, o.matrix);
      }
    }
    hills.count = high; water.count = wet; ripples.count = wave; this.scene.add(ground, hills, water, ripples);

    // Compact only explored scenery into each batch so tall silhouettes never leak through the fog.
    const scenery = [];
    const add = (geometry, tones, limit, material = this.material('#ffffff')) => {
      const mesh = new THREE.InstancedMesh(geometry, material, limit);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0;
      this.scene.add(mesh); const parts = []; scenery.push({ mesh, parts });
      return (cell, x, y, z, sx, sy, sz, tone, turn = 0, tilt = 0) => {
        o.position.set(x, y, z); o.rotation.set(tilt, turn, 0); o.scale.set(sx, sy, sz); o.updateMatrix();
        parts.push({ cell, matrix: o.matrix.clone(), color: new THREE.Color(tones[tone % tones.length]) });
      };
    };
    const crowns = this.dawn ? ['#4f7f4a', '#6f9d55', '#8fb863', '#b9cc78'] : ['#456847', '#64894f', '#7fa35c', '#a5b772'];
    const shade = add(new THREE.PlaneGeometry(2, 2), ['#000000'], 250, this.contactMaterial());
    const trunk = add(new THREE.CylinderGeometry(.13, .22, 1, 6), ['#8e6547', '#684633'], 250);
    const crown = add(new THREE.IcosahedronGeometry(.59, 1), crowns, 750, this.motion ? this.wind(this.material('#ffffff'), '.07') : undefined);
    const stone = add(new THREE.DodecahedronGeometry(.5, 0), ['#7b8064', '#a9a381', '#67795d'], S * S);
    const sprig = add(new THREE.IcosahedronGeometry(.4, 0), ['#b1bd6a', '#7e9b50', '#e7b079'], S * S, this.motion ? this.wind(this.material('#ffffff'), '.05') : undefined);
    const flower = add(new THREE.SphereGeometry(.5, 5, 4), ['#ffd1dc', '#fff3a8', '#ffb4a2', '#e6c8ff', '#ffffff'], 900);
    let trees = 0;
    const occupied = new Set(resources.map(r => r.z * S + r.x));
    for (let i = 0; i < terrain.length; i++) {
      const x = i % S, z = Math.floor(i / S), t = terrain[i], n = sample(x, z, seed);
      if (t === 2 || occupied.has(i)) continue;
      const base = Math.min(Math.hypot(x - 8.5, z - 24.5), Math.hypot(x - 39.5, z - 24.5));
      if (base < 3.2) continue;
      const x0 = x + .26 + n * .42, z0 = z + .64 - n * .3;
      const grove = Math.sin(x * .48 + z * .21) + Math.cos(z * .42 - x * .15);
      if (trees < 250 && (t === 1 && n > .58 || base > 7 && grove > 1.15 && n > .71 || base > 3.2 && base < 6.5 && z < 23 && n > .86)) {
        const y = t === 1 ? .48 : 0, h = .65 + n * .54, v = (n * 17) | 0;
        shade(i, x0 + .12, y + .012, z0 + .1, 1.05 + h * .3, .85 + h * .25, 1, 0, 0, -Math.PI / 2);
        trunk(i, x0, y + h * .47, z0, 1, h, 1, v, n * 6);
        crown(i, x0 - .17, y + h, z0, 1.44, 1.05, 1.13, v, n * 7);
        crown(i, x0 + .24, y + h + .12, z0 + .1, 1.36, .9, 1.14, (v + 1) % 4, 2);
        crown(i, x0 + .04, y + h + .38, z0 - .2, 1.05, .91, .98, (v + 2) % 4, 4);
        trees++;
      } else if (t === 1 && n > .38) stone(i, x0, .48, z0, .84, .46 + n * .45, .77, (n * 22) | 0, n * 6);
      else if (t === 0 && n > .79) sprig(i, x0, .075, z0, .68, .28, .63, (n * 31) | 0, n * 6);
      else if (t === 0 && n > .5 && n < .6 && base < 13) {
        for (let k = 0; k < 3; k++) flower(i, x + .2 + ((n * 7 + k * 2.3) % 1) * .6, .06, z + .2 + ((n * 11 + k * 1.7) % 1) * .6, .13, .09, .13, (n * 13 + k) | 0);
      }
    }
    this.scenery = scenery;
    const gemGeometry = new THREE.OctahedronGeometry(.34);
    const petalGeometry = new THREE.SphereGeometry(.5, 7, 5);
    const stalkGeometry = new THREE.CylinderGeometry(.048, .077, .49, 6);
    const stalkMaterial = this.material('#6c9a53');
    const gemMaterials = [this.material('#80d8db', false, this.dawn ? '#0e4a50' : null), this.material('#c5f6ee', false, this.dawn ? '#155c62' : null), this.material('#adc75c'), this.material('#ffcd8c')];
    const berry = this.material('#ff9a6b', false, this.dawn ? '#4a1c0c' : null);
    this.resources = resources.map(r => {
      const group = new THREE.Group(), plant = r.kind === 'Carga';
      for (const [offset, y, depth, scale, turn] of [[0, .48, 0, 1.2, .2], [-.27, .25, -.1, .65, -.5], [.28, .28, .13, .73, .6]]) {
        const item = new THREE.Mesh(plant ? petalGeometry : gemGeometry, gemMaterials[plant ? Number(y > .4) + 2 : Number(y > .4)]);
        item.position.set(offset, y, depth); item.scale.set(scale * (plant ? .52 : .78), scale * (plant ? .46 : 1.35), scale * .65);
        item.rotation.z = turn; group.add(item);
      }
      if (plant) {
        const stalk = new THREE.Mesh(stalkGeometry, stalkMaterial);
        stalk.position.y = .23; group.add(stalk);
        const leaf = new THREE.Mesh(petalGeometry, gemMaterials[2]);
        leaf.position.set(-.16, .31, .03); leaf.scale.set(.48, .13, .23); leaf.rotation.z = -.45; group.add(leaf);
        for (const [bx, by, bz] of [[.12, .66, .18], [-.2, .58, .14], [.28, .42, .22], [-.05, .5, .3]]) {
          const fruit = new THREE.Mesh(petalGeometry, berry); fruit.position.set(bx, by, bz); fruit.scale.setScalar(.15); group.add(fruit);
        }
      }
      group.position.set(r.x + .5, terrain[r.z * S + r.x] === 1 ? .48 : 0, r.z + .5);
      this.scene.add(group); return [r, group];
    });
    this.dust = resources.filter(r => r.kind === 'Carga').map(r => {
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(1.25, 12), new THREE.MeshBasicMaterial({ color: '#9e9485', transparent: true, opacity: .75, depthWrite: false }));
      mesh.rotation.x = -Math.PI / 2; mesh.position.set(r.x + .5, .12, r.z + .5); mesh.visible = false; this.scene.add(mesh); return [r, mesh];
    });
    const fogGeo = new THREE.PlaneGeometry(1.001, 1.001);
    this.exploredFog = new THREE.InstancedMesh(fogGeo, new THREE.MeshBasicMaterial({ color: palette.fog, transparent: true, opacity: this.dawn ? .42 : .57, depthWrite: false }), S * S);
    this.unknownFog = new THREE.InstancedMesh(fogGeo, new THREE.MeshBasicMaterial({ color: palette.hidden, transparent: true, opacity: this.dawn ? .94 : 1, depthWrite: false }), S * S);
    this.exploredFog.frustumCulled = this.unknownFog.frustumCulled = false;
    this.exploredFog.renderOrder = this.unknownFog.renderOrder = 2;
    this.scene.add(this.exploredFog, this.unknownFog);
  }
  contactMaterial() {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 vUv; void main(){float a=1.-smoothstep(.1,.5,distance(vUv,vec2(.5)));gl_FragColor=vec4(${this.dawn ? '.22,.12,.3,.34' : '.046,.076,.044,.42'}*a);}`
    });
  }
  updateScenery(fog) {
    for (const { mesh, parts } of this.scenery) {
      let at = 0;
      for (const part of parts) {
        const state = fog[part.cell];
        if (!state) continue;
        this.sceneryTint.copy(part.color).multiplyScalar(state === 2 ? 1 : this.dawn ? .72 : .32);
        mesh.setMatrixAt(at, part.matrix); mesh.setColorAt(at++, this.sceneryTint);
      }
      mesh.count = at; mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
  buildModels() {
    const by = new Map(), entities = this.game.catalog.filter(x => ['Valdren', 'Brumak', 'Banda'].includes(x.clan)).map(x => x.nombre).concat(['Granero Mayor', 'Patio de Medidas', 'Contrapeso de Viento']);
    for (const name of new Set(entities)) { const clan = this.game.catalog.find(x => x.nombre === name)?.clan || (name === 'Patio de Medidas' ? 'Brumak' : 'Valdren'), type = name === 'Contrapeso de Viento' || name.includes('Nido') || name.includes('Patio') || this.game.catalog.find(x => x.nombre === name)?.tipo === 'edificio' ? 'building' : 'unit'; by.set(name, model(clan, name, type)); }
    this.models = new Map();
    const limit = 256;
    for (const [name, parts] of by) {
      const list = [], building = name.includes('Nido') || name.includes('Patio') || name === 'Contrapeso de Viento' || this.game.catalog.find(x => x.nombre === name)?.tipo === 'edificio';
      for (const p of parts) {
        const mesh = new THREE.InstancedMesh(this.geometry(p.kind), this.material(p.color, false, p.glow), limit); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; this.scene.add(mesh);
        let outline = null;
        if (!p.plain) { outline = new THREE.InstancedMesh(this.geometry(p.kind), this.material(p.color, true), limit); outline.instanceMatrix.setUsage(THREE.DynamicDrawUsage); outline.frustumCulled = false; this.scene.add(outline); }
        list.push({ p, mesh, outline, scale: building ? 1 : .48 });
      }
      this.models.set(name, list);
    }
    this.rings = new THREE.InstancedMesh(new THREE.TorusGeometry(.66, .055, 6, 28), new THREE.MeshBasicMaterial({ color: '#ffe066' }), 256); this.rings.count = 0; this.rings.frustumCulled = false; this.scene.add(this.rings);
    this.range = new THREE.Mesh(new THREE.RingGeometry(.98, 1, 64), new THREE.MeshBasicMaterial({ color: '#4fb3d9', side: THREE.DoubleSide }));
    this.range.rotation.x = -Math.PI / 2; this.range.visible = false; this.scene.add(this.range);
    this.pins = new THREE.InstancedMesh(new THREE.ConeGeometry(.17, .34, 6), new THREE.MeshBasicMaterial({ color: '#ffe066' }), 256); this.pins.count = 0; this.pins.frustumCulled = false; this.scene.add(this.pins);
    this.hpBack = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.25, .13), new THREE.MeshBasicMaterial({ color: '#27332b' }), 256); this.hpFront = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15, .075), new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }), 256); this.hpBack.frustumCulled = this.hpFront.frustumCulled = false; this.hpBack.material.depthTest = this.hpFront.material.depthTest = false; this.hpBack.renderOrder = 3; this.hpFront.renderOrder = 4; this.hpFront.setColorAt(0, new THREE.Color('#ffffff')); this.scene.add(this.hpBack, this.hpFront);   // barras siempre encima: sin depth el frente ya no pelea con el fondo
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .18 : .42; if (i) starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r); else starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    starShape.closePath();
    this.defeatStars = new THREE.InstancedMesh(new THREE.ShapeGeometry(starShape), new THREE.MeshBasicMaterial({ color: '#ffe066', side: THREE.DoubleSide }), 256);
    this.defeatStars.count = 0; this.defeatStars.frustumCulled = false; this.scene.add(this.defeatStars);
    this.ghostMesh = new THREE.Mesh(new THREE.CylinderGeometry(.95, .95, .04, 24), new THREE.MeshBasicMaterial({ color: '#42db81', transparent: true, opacity: .46 })); this.ghostMesh.position.y = .05; this.scene.add(this.ghostMesh); this.ghostMesh.visible = false;
    this.contacts = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), this.contactMaterial(), 256);
    this.contacts.frustumCulled = false; this.contacts.count = 0;
    this.contacts.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(this.contacts);
    if (this.game.mission) {
      this.loads = { Carga: new THREE.InstancedMesh(new THREE.SphereGeometry(.5, 7, 5), this.material(colors.brote), 12), Cuarzo: new THREE.InstancedMesh(new THREE.OctahedronGeometry(.5), this.material(colors.prisma, false, '#0e4a50'), 12) };
      for (const mesh of Object.values(this.loads)) { mesh.frustumCulled = false; mesh.count = 0; this.scene.add(mesh); }
    }
  }
  buildEffects() {
    const points = (n, extra) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
      geo.setAttribute('aColor', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
      geo.setAttribute('aSize', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
      const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uPixel: this.pixel, uTime: this.time },
        vertexShader: `attribute vec3 aColor; attribute float aSize; uniform float uPixel; uniform float uTime; varying vec3 vColor;
          void main(){ vColor = aColor; vec3 p = position; ${extra} gl_PointSize = aSize * uPixel; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
        fragmentShader: SOFT_DOT
      });
      const mesh = new THREE.Points(geo, material); mesh.frustumCulled = false; this.scene.add(mesh); return mesh;
    };
    this.sparkles = points(400, '');
    this.sparkles.geometry.setDrawRange(0, 0);
    // Ambient pollen drifts in the shader: no per-frame CPU work.
    const pollen = this.pollen = points(this.motion ? 160 : 0, 'p += vec3(sin(uTime * .5 + aSize * 7.), sin(uTime * .8 + aSize * 3.) * .35, cos(uTime * .4 + aSize * 5.)) * .7;');
    const home = this.game.entities.find(e => e.type === 'building' && e.owner === 0);
    const pos = pollen.geometry.attributes.position.array, col = pollen.geometry.attributes.aColor.array, size = pollen.geometry.attributes.aSize.array, tone = new THREE.Color();
    for (let i = 0; i < size.length; i++) {
      const n = sample(i, 7, this.game.seed), m = sample(i, 13, this.game.seed), a = n * Math.PI * 2, r = 2 + m * 12;
      pos[i * 3] = (home?.x ?? 8) + .5 + Math.cos(a) * r; pos[i * 3 + 1] = .5 + ((n * 31) % 1) * 1.6; pos[i * 3 + 2] = (home?.z ?? 24) + .5 + Math.sin(a) * r * .8;
      tone.set(i % 3 ? '#ffe9a8' : '#fff7dd'); col[i * 3] = tone.r; col[i * 3 + 1] = tone.g; col[i * 3 + 2] = tone.b;
      size[i] = 2.2 + m * 2.4;
    }
    // Ground markers that confirm an order where it was given.
    this.markerPool = Array.from({ length: 4 }, () => {
      const m = new THREE.Mesh(new THREE.RingGeometry(.42, .6, 28), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.visible = false; this.scene.add(m); return m;
    });
    this.toast = document.createElement('div'); this.toast.className = 'milestone-toast'; this.toast.setAttribute('role', 'status'); document.body.append(this.toast);
  }
  buildMinimap() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = this.game.map.size * 3;
    canvas.className = 'minimap-map';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Minimapa táctil: aliados verdes y salteadores rojos');
    this.minimap = canvas.getContext('2d');
    const layer = document.createElement('canvas');
    layer.width = layer.height = canvas.width;
    this.mapTerrain = layer.getContext('2d');
    this.mapTerrainTick = -1;
    this.mapDirty = true;
    document.querySelector('#minimap').replaceChildren(canvas);
  }
  drawMinimap(fog) {
    const { size, terrain, resources } = this.game.map, ctx = this.minimap;
    const mapColors = ['#78905a', '#a59c75', '#409a98'], dimColors = this.dawn ? ['#b8b193', '#c6b89a', '#9bc1be'] : ['#394f36', '#525441', '#2d5455'];
    if (this.mapTerrainTick !== this.lastFogTick || this.mapTerrainTick < 0) {
      for (let i = 0; i < fog.length; i++) {
        this.mapTerrain.fillStyle = fog[i] === 2 ? mapColors[terrain[i]] : fog[i] ? dimColors[terrain[i]] : this.dawn ? '#e4d3bf' : '#14241e';
        this.mapTerrain.fillRect((i % size) * 3, Math.floor(i / size) * 3, 3, 3);
      }
      this.mapTerrainTick = this.lastFogTick;
    }
    ctx.drawImage(this.mapTerrain.canvas, 0, 0);
    for (const r of resources) if (r.amount && fog[r.z * size + r.x]) {
      ctx.fillStyle = r.kind === 'Carga' ? colors.brote : colors.prisma;
      ctx.fillRect(r.x * 3, r.z * 3, 2, 2);
    }
    for (const e of this.game.entities) {
      if (e.hp <= 0 || e.owner && fog[Math.floor(e.z) * size + Math.floor(e.x)] !== 2) continue;
      ctx.fillStyle = e.owner ? '#c94a3b' : colors.friendly;
      const width = e.type === 'building' ? 5 : 3;
      ctx.fillRect(e.x * 3, e.z * 3, width, width);
    }
    ctx.beginPath();
    [[0, 0], [innerWidth, 0], [innerWidth, innerHeight], [0, innerHeight]].forEach(([x, y], i) => {
      const p = this.world(x, y).map(value => value * 3);
      if (i) ctx.lineTo(...p); else ctx.moveTo(...p);
    });
    ctx.closePath(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffeabc'; ctx.stroke();
    if (this.alert) {
      ctx.beginPath(); ctx.arc(this.alert.x * 3, this.alert.z * 3, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#c94a3b'; ctx.fill(); ctx.strokeStyle = '#fff3dc'; ctx.stroke();
    }
    this.mapDirty = false;
  }
  resize() { this.mapDirty = true; const w = innerWidth, h = innerHeight, span = (w / h < .85 ? 4.6 : 3.2) / this.zoom; this.renderer.setSize(w, h); this.camera.left = -span * w / h; this.camera.right = span * w / h; this.camera.top = span; this.camera.bottom = -span; this.camera.position.set(this.center.x + 40, this.center.y + 40, this.center.z + 40); this.camera.lookAt(this.center); this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld(); }
  setGhost(name, x, z, valid) { this.ghost = name ? { name, x, z, valid } : null; this.ghostMesh.visible = !!this.ghost; if (this.ghost) { const cell = Math.floor(z) * 48 + Math.floor(x); this.ghostMesh.position.set(Math.floor(x) + .5, this.game.map.terrain[cell] === 1 ? .48 : .06, Math.floor(z) + .5); this.ghostMesh.material.color.set(valid ? '#42db81' : '#ed5960'); } }
  setRange(unit, radius) { this.range.visible = !!unit; if (unit) { this.range.position.set(unit.x + .5, this.ground(unit.x, unit.z) + .08, unit.z + .5); this.range.scale.setScalar(radius); } }
  world(clientX, clientY) { const p = new THREE.Vector2(clientX / innerWidth * 2 - 1, -(clientY / innerHeight) * 2 + 1), ray = new THREE.Raycaster(); ray.setFromCamera(p, this.camera); const hit = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); const out = new THREE.Vector3(); ray.ray.intersectPlane(hit, out); return [THREE.MathUtils.clamp(out.x, 0, 47.9), THREE.MathUtils.clamp(out.z, 0, 47.9)]; }
  project(x, z) { const p = new THREE.Vector3(x, .5, z).project(this.camera); return [(p.x + 1) * innerWidth / 2, (1 - p.y) * innerHeight / 2]; }
  ground(x, z) { return this.game.map.terrain[Math.floor(z) * 48 + Math.floor(x)] === 1 ? .48 : 0; }
  play(id, kind, length) { this.anims.set(id, { kind, t0: this.now, length }); }
  marker(x, z, color) {
    const m = this.markerPool[this.markers.length % this.markerPool.length];
    this.markers = this.markers.filter(k => k.mesh !== m);
    m.material.color.set(color); m.position.set(x + .5, this.ground(x, z) + .03, z + .5); m.visible = true;
    this.markers.push({ mesh: m, t0: this.now });
  }
  say(text) { this.toast.textContent = text; this.toast.classList.remove('show'); void this.toast.offsetWidth; this.toast.classList.add('show'); }
  celebrate(home) {
    this.celebrated = true; this.toast.classList.remove('show');   // el aviso de hito no queda detrás de «Misión cumplida»
    this.partyUntil = this.now + (this.motion ? 3200 : 600); this.party = home;
    this.burst(home.x + .5, 3.4, home.z + .5, 90, CONFETTI, 2.2);
  }
  deposit(home, unit, kind) {
    this.play(home.id, 'squash', 600);
    if (unit) this.play(unit.id, 'squash', 520);
    this.burst(home.x + .5, 2.6, home.z + .5, 18, kind === 'Cuarzo' ? [colors.prisma, '#ffffff'] : [colors.brote, '#fff1a8'], 1.1);
  }
  cheer(home, percent) {
    if (this.game.result) return;
    this.say({ 25: '¡Un cuarto del Nido lleno!', 50: '¡Ya va la mitad!', 75: '¡Casi listo, sigue así!' }[percent]);
    if (home) this.burst(home.x + .5, 3.2, home.z + .5, 40, CONFETTI, 1.6);
  }
  pickup(unit, kind) {
    this.play(unit.id, 'hop', 420);
    this.burst(unit.x + .5, .9, unit.z + .5, 6, kind === 'Cuarzo' ? [colors.prisma] : [colors.brote, '#ffffff'], .6);
  }
  // Simulation events carry an id, so the view consumes each one once without the app relaying them.
  consume(home) {
    const unit = id => this.game.entities.find(e => e.id === id);
    for (const event of this.game.events) {
      if (event.id <= this.lastEventId) continue;
      this.lastEventId = event.id;
      const who = event.unitId != null ? unit(event.unitId) : null;
      if (event.type === 'order-confirmed' && event.x != null && event.action !== 'stop') this.marker(event.x, event.z, event.action === 'gather' ? '#b8ff7a' : '#ffe066');
      else if (event.type === 'cargo-ready' && who) this.pickup(who, event.kind);
      else if (event.type === 'deposit') this.deposit(unit(event.homeId) ?? home ?? { id: -1, x: event.x, z: event.z }, who, event.kind);
      else if (event.type === 'milestone') this.cheer(home, event.percent);
      else if (event.type === 'victory' && home && !this.celebrated) this.celebrate(home);
      else if (event.type === 'worker-joined' && who) this.burst(who.x + .5, 1, who.z + .5, 24, ['#fff0a6', '#ffffff', colors.brote], 1);
      else if (event.type === 'challenge-earned') { this.say(event.challenge === 'prisma' ? '¡Estrella de Cuarzo!' : '¡Estrella extra!'); if (home) this.burst(home.x + .5, 3, home.z + .5, 30, [colors.prisma, '#ffffff', '#fff0a6'], 1.5); }
      else if (event.type === 'choice-made' && home) this.burst(home.x + .5, 2.8, home.z + .5, 20, ['#fff0a6', '#ffffff'], 1.2);
      else if (event.type === 'worker-idle' && who) this.burst(who.x + .5, .8, who.z + .5, 8, ['#d9d2c2'], .5);
    }
  }
  // Fallback for a simulation without events: reads the state for pickups, deposits, milestones, victory.
  diff(home) {
    const p = this.game.players[0];
    for (const e of this.game.entities) {
      if (e.owner !== 0 || e.type !== 'unit') continue;
      const key = orderKey(e.order), last = this.lastOrder.get(e.id);
      if (key !== last && e.order && (e.order.action === 'gather' || e.order.action === 'move') && e.order.x != null) this.marker(e.order.x, e.order.z, e.order.action === 'gather' ? '#b8ff7a' : '#ffe066');
      this.lastOrder.set(e.id, key);
      const cargo = e.cargo || 0, before = this.lastCargo.get(e.id) || 0;
      if (cargo && !before) this.pickup(e, e.cargoKind);
      if (!cargo && before) this.play(e.id, 'squash', 520);
      this.lastCargo.set(e.id, cargo);
    }
    if (this.lastResources && home) for (const kind of ['Carga', 'Cuarzo']) {
      const gain = p.resources[kind] - this.lastResources[kind];
      if (gain <= 0) continue;
      this.deposit(home, null, kind);
      const mark = kind === 'Carga' ? milestone(this.lastResources[kind], p.resources[kind]) : null;
      if (mark) this.cheer(home, mark * 100);
    }
    this.lastResources = { Carga: p.resources.Carga, Cuarzo: p.resources.Cuarzo };
    if (this.game.result?.winner === 0 && !this.celebrated && home) this.celebrate(home);
  }
  react() {
    const home = this.game.entities.find(e => e.type === 'building' && e.owner === 0 && e.hp > 0);
    if (this.game.events) this.consume(home); else this.diff(home);
    if (this.party && this.now < this.partyUntil) for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 4;
      this.particles.push({ x: this.party.x + .5 + Math.cos(a) * r, y: 4.5 + Math.random(), z: this.party.z + .5 + Math.sin(a) * r, vx: (Math.random() - .5) * .4, vy: -.25 - Math.random() * .35, vz: (Math.random() - .5) * .4, life: 2.4, size: 5 + Math.random() * 5, color: new THREE.Color(CONFETTI[(Math.random() * CONFETTI.length) | 0]), drift: true });
    }
  }
  draw(selected = this.selected) {
    this.now = performance.now(); this.time.value = this.motion ? this.now / 1000 : 0;
    const t = this.time.value, dawn = this.dawn;
    this.react();
    const grouped = new Map(), seen = this.game.map.fog[0], frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)), point = new THREE.Vector3(), sphere = new THREE.Sphere();
    for (const e of this.game.entities) { const low = this.lastHp.get(e.id), cell = Math.floor(e.z) * 48 + Math.floor(e.x); if (low > 0 && e.hp <= 0 && (e.owner === 0 || seen[cell] === 2)) this.burst(e.x + .5, .8, e.z + .5, 40, ['#fff0a6', '#ffffff', '#ffc9f2'], 1.3); this.lastHp.set(e.id, e.hp); point.set(e.x + .5, e.type === 'building' ? 1 : .7, e.z + .5); sphere.set(point, e.type === 'building' ? 2.5 : 1.2); if (e.hp > 0 && (e.owner === 0 || seen[cell] === 2) && frustum.intersectsSphere(sphere)) { const list = grouped.get(e.name) || []; list.push(e); grouped.set(e.name, list); } }
    const d = new THREE.Object3D(), capacity = this.contacts.instanceMatrix.count, local = new THREE.Vector3();
    let shadow = 0;
    for (const list of grouped.values()) for (const e of list) {
      if (shadow >= capacity) break;
      const size = e.type === 'building' ? 1.08 : .46;
      d.position.set(e.x + .6, this.ground(e.x, e.z) + .015, e.z + .61);
      d.rotation.set(-Math.PI / 2, 0, 0); d.scale.set(size, size * .79, 1);
      d.updateMatrix(); this.contacts.setMatrixAt(shadow++, d.matrix);
    }
    this.contacts.count = shadow; this.contacts.instanceMatrix.needsUpdate = true;
    const poses = new Map();
    for (const [name, parts] of this.models) {
      const list = grouped.get(name) || [];
      const count = Math.min(list.length, parts[0]?.mesh.instanceMatrix.count ?? 0);
      for (let i = 0; i < count; i++) {
        const e = list[i], building = e.type === 'building', ground = this.ground(e.x, e.z);
        const moving = !!e.path?.length, node = !moving && e.order?.action === 'gather' && !e.cargo ? this.game.map.resources.find(r => r.id === e.order.targetId) : null;
        const working = !!node && Math.hypot(e.x - node.x, e.z - node.z) <= 1;
        let yaw = this.facing.get(e.id) ?? Math.PI / 4;
        const target = moving ? Math.atan2(e.path[0][0] - e.x, e.path[0][1] - e.z) : working ? Math.atan2(node.x - e.x, node.z - e.z) : null;
        if (target != null) { yaw = turn(yaw, target, .22); this.facing.set(e.id, yaw); }
        const pose = walk(this.now * .011 + e.id, moving);
        if (working) { const k = Math.sin(this.now * .016 + e.id); pose.arm = -1.3 + k * 1.05; pose.leg = .22; pose.bob = -.05 + Math.max(0, k) * .09; }   // cosecha: se agacha y golpea con ritmo, distinto de caminar
        const anim = this.anims.get(e.id), u = anim ? (this.now - anim.t0) / anim.length : 1;
        if (anim && u >= 1) this.anims.delete(e.id);
        const sq = anim?.kind === 'squash' && this.motion ? squash(u, building ? .14 : .32) : { sx: 1, sy: 1 };
        const lift = anim?.kind === 'hop' && this.motion ? hop(u, .28) : 0;
        const attack = e.order?.action === 'attack' && e.cooldown > 13 ? Math.sin(this.game.tick * .9) * .16 : 0;
        poses.set(e.id, { yaw, sq, lift, pose });
        for (const { p, mesh, outline, scale: s } of parts) {
          let px = p.x, py = p.y, pz = p.z, rx = 0, rz = 0;
          if (p.swing) {
            const a = p.arm ? (e.cargo ? -1.45 : working ? pose.arm : pose.arm * p.swing) : pose.leg * p.swing;
            const dy = py - p.pivot, dz = pz;
            rx = a; py = p.pivot + dy * Math.cos(a) - dz * Math.sin(a); pz = dy * Math.sin(a) + dz * Math.cos(a);
          }
          if (p.sway && this.motion) rz = Math.sin(t * 1.4 + e.x + p.x * 3) * (p.sway === 2 ? .18 : .03);
          local.set(px * sq.sx, py * sq.sy, pz * sq.sx).multiplyScalar(s);
          const wx = local.x * Math.cos(yaw) + local.z * Math.sin(yaw), wz = -local.x * Math.sin(yaw) + local.z * Math.cos(yaw);
          d.position.set(e.x + .5 + wx, ground + pose.bob + lift + local.y + (p.y > 1 ? attack : 0), e.z + .5 + wz);
          d.rotation.set(rx, yaw + p.rot, rz, 'YXZ');
          d.scale.set(p.sx * s * sq.sx, p.sy * s * sq.sy, p.sz * s * sq.sx); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
          if (outline) { d.scale.multiplyScalar(building ? 1.05 : 1.11); d.updateMatrix(); outline.setMatrixAt(i, d.matrix); }
        }
      }
      for (const { mesh, outline } of parts) { mesh.count = count; mesh.instanceMatrix.needsUpdate = true; if (outline) { outline.count = count; outline.instanceMatrix.needsUpdate = true; } }
    }
    if (this.loads) {
      const at = { Carga: 0, Cuarzo: 0 };
      for (const e of grouped.get('Hortelano') ?? []) {
        const kind = e.cargoKind === 'Cuarzo' ? 'Cuarzo' : 'Carga', mesh = this.loads[kind], pose = poses.get(e.id);
        if (!e.cargo || !pose || at[kind] === mesh.instanceMatrix.count) continue;
        const fx = Math.sin(pose.yaw) * .27, fz = Math.cos(pose.yaw) * .27;
        d.position.set(e.x + .5 + fx, this.ground(e.x, e.z) + .47 + pose.pose.bob + pose.lift, e.z + .5 + fz);
        d.rotation.set(0, kind === 'Cuarzo' ? t * 1.5 : pose.yaw, 0, 'YXZ'); d.scale.set(.34, kind === 'Cuarzo' ? .44 : .26, .3); d.updateMatrix();
        mesh.setMatrixAt(at[kind]++, d.matrix);
      }
      for (const kind of ['Carga', 'Cuarzo']) { this.loads[kind].count = at[kind]; this.loads[kind].instanceMatrix.needsUpdate = true; }
    }
    const fog = this.game.map.fog[0]; if (this.lastFogTick < 0 || this.game.tick % 15 === 0 && this.lastFogTick !== this.game.tick) { const o = new THREE.Object3D(); let explored = 0, unknown = 0; for (let i = 0; i < fog.length; i++) { if (fog[i] === 2) continue; const x = i % 48, z = Math.floor(i / 48); o.position.set(x + .5, this.game.map.terrain[i] === 1 || this.dawn && !fog[i] ? .56 : .18, z + .5); o.rotation.set(-Math.PI / 2, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix(); if (fog[i] === 1) this.exploredFog.setMatrixAt(explored++, o.matrix); else this.unknownFog.setMatrixAt(unknown++, o.matrix); } this.exploredFog.count = explored; this.unknownFog.count = unknown; this.exploredFog.instanceMatrix.needsUpdate = this.unknownFog.instanceMatrix.needsUpdate = true; this.lastFogTick = this.game.tick; this.updateScenery(fog); }
    if (this.mapDirty || this.game.tick % 6 === 0 && this.lastMapTick !== this.game.tick) {
      this.drawMinimap(seen); this.lastMapTick = this.game.tick;
    }
    for (const [r, g] of this.resources) { g.visible = r.amount > 0 && !!fog[Math.floor(r.z) * 48 + Math.floor(r.x)]; if (this.motion) g.rotation.z = Math.sin(t * 1.6 + r.id) * .04; }
    const bars = this.game.entities.filter(e => e.hp > 0 && (e.owner === 0 || seen[Math.floor(e.z) * 48 + Math.floor(e.x)] === 2) && (e.hp < e.maxHp || selected.has(e.id))).map(e => ({ e, pct: Math.max(0, e.hp / e.maxHp), y: e.type === 'building' ? 3.1 : 1.85 }));
    // Harvest progress: a gold bar over each Hortelano while he works the parcel.
    if (this.game.opening) for (const e of this.game.entities) if (e.owner === 0 && e.hp > 0 && e.order?.action === 'gather' && e.workTicks > 0 && !e.cargo) bars.push({ e, pct: Math.min(1, e.workTicks / OPENING.harvestTicks), y: 1.5, work: true });
    const bd = new THREE.Object3D(); this.hpBack.count = this.hpFront.count = Math.min(256, bars.length);
    for (let i = 0; i < this.hpBack.count; i++) { const { e, pct, y, work } = bars[i]; bd.position.set(e.x + .5, this.ground(e.x, e.z) + y, e.z + .5); bd.rotation.copy(this.camera.rotation); bd.scale.set(1, 1, 1); bd.updateMatrix(); this.hpBack.setMatrixAt(i, bd.matrix); bd.position.x -= (1 - pct) * .56; bd.scale.set(Math.max(.02, pct), 1, 1); bd.updateMatrix(); this.hpFront.setMatrixAt(i, bd.matrix); this.hpFront.setColorAt(i, new THREE.Color(work ? '#f2c14e' : pct < .35 ? '#ed6b54' : e.owner ? '#e9955c' : '#80d875')); }
    this.hpBack.instanceMatrix.needsUpdate = this.hpFront.instanceMatrix.needsUpdate = true; if (this.hpFront.instanceColor) this.hpFront.instanceColor.needsUpdate = true;
    // Selection: a pulsing ring at the feet and a bouncing pin over the head of every selected entity.
    let ringed = 0;
    for (const id of selected) {
      const e = this.game.entities.find(x => x.id === id);
      if (!e || e.hp <= 0 || ringed >= 256) continue;
      const pulse = this.motion ? 1 + Math.sin(t * 5) * .06 : 1, radius = e.type === 'building' ? 1.6 : 1, hurt = e.hp / e.maxHp < .35;
      bd.position.set(e.x + .5, this.ground(e.x, e.z) + .04, e.z + .5); bd.rotation.set(-Math.PI / 2, 0, this.motion ? t * .8 : 0); bd.scale.set(radius * pulse, radius * pulse, 1); bd.updateMatrix(); this.rings.setMatrixAt(ringed, bd.matrix);
      bd.position.y = this.ground(e.x, e.z) + (e.type === 'building' ? 3.6 : 1.55) + (this.motion ? Math.abs(Math.sin(t * 4)) * .14 : 0); bd.rotation.set(Math.PI, 0, 0); bd.scale.set(1, 1, 1); bd.updateMatrix(); this.pins.setMatrixAt(ringed, bd.matrix);
      this.rings.setColorAt(ringed, new THREE.Color(hurt ? '#ff8a6a' : '#ffe066')); this.pins.setColorAt(ringed++, new THREE.Color(hurt ? '#ff8a6a' : '#ffe066'));
    }
    this.rings.count = this.pins.count = ringed; this.rings.instanceMatrix.needsUpdate = this.pins.instanceMatrix.needsUpdate = true;
    if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = this.pins.instanceColor.needsUpdate = true;
    for (const m of this.markers) {
      const u = (this.now - m.t0) / 750;
      if (u >= 1) { m.mesh.visible = false; continue; }
      m.mesh.scale.setScalar(1.6 - u * .9); m.mesh.material.opacity = 1 - u * u;
    }
    this.markers = this.markers.filter(m => m.mesh.visible);
    if (this.party && this.now >= this.partyUntil) this.party = null;
    for (const [r, mesh] of this.dust) mesh.visible = !!r.covered && !!fog[Math.floor(r.z) * 48 + Math.floor(r.x)];
    let starCount = 0;
    for (const e of this.game.entities) if (e.hp <= 0 && e.stars > 0 && starCount < 256 && (e.owner === 0 || seen[Math.floor(e.z) * 48 + Math.floor(e.x)] === 2)) {
      bd.position.set(e.x + .5, 1 + (20 - e.stars) * .05, e.z + .5); bd.rotation.copy(this.camera.rotation); bd.scale.setScalar(.8 + e.stars / 40); bd.updateMatrix(); this.defeatStars.setMatrixAt(starCount++, bd.matrix);
    }
    this.defeatStars.count = starCount; this.defeatStars.instanceMatrix.needsUpdate = true;
    this.updateParticles(); this.renderer.render(this.scene, this.camera);
  }
  burst(x, y, z, count, palette, speed) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.399, r = speed * (.4 + ((i * 7919) % 13) / 13 * .8);
      this.particles.push({ x, y, z, vx: Math.sin(a) * r, vy: speed * .9 + (i % 5) * .14, vz: Math.cos(a) * r, life: .75 + (i % 4) * .12, size: 4 + (i % 3) * 2.5, color: new THREE.Color(palette[i % palette.length]) });
    }
  }
  updateParticles() {
    const geo = this.sparkles.geometry, pos = geo.attributes.position.array, col = geo.attributes.aColor.array, size = geo.attributes.aSize.array, dt = this.motion ? 1 : 1.8; let n = 0;
    for (const p of this.particles) {
      p.x += p.vx * .028 * dt; p.y += p.vy * .028 * dt; p.z += p.vz * .028 * dt; p.vy -= (p.drift ? .004 : .028) * dt; p.life -= .018 * dt;
      if (p.drift) p.x += Math.sin(p.life * 9 + p.size) * .012;
      if (p.y < .05) p.y = .05;
      if (p.life > 0 && n < 400) { pos[n * 3] = p.x; pos[n * 3 + 1] = p.y; pos[n * 3 + 2] = p.z; col[n * 3] = p.color.r; col[n * 3 + 1] = p.color.g; col[n * 3 + 2] = p.color.b; size[n] = p.size * Math.min(1, p.life * 2.2); n++; }
    }
    this.particles = this.particles.filter(p => p.life > 0);
    geo.setDrawRange(0, n); geo.attributes.position.needsUpdate = geo.attributes.aColor.needsUpdate = geo.attributes.aSize.needsUpdate = true;
  }
  home() { this.center.set(...this.spawnView.slice(0, 3)); this.zoom = this.spawnView[3]; this.resize(); }
  pan(dx, dy) { const scale = (this.camera.top - this.camera.bottom) / innerHeight, right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1); right.y = 0; up.y = 0; right.normalize(); up.normalize(); this.center.addScaledVector(right, -dx * scale).addScaledVector(up, dy * scale); this.center.x = THREE.MathUtils.clamp(this.center.x, 2, 46); this.center.z = THREE.MathUtils.clamp(this.center.z, 2, 46); this.resize(); }
  zoomBy(factor, x = innerWidth / 2, y = innerHeight / 2) {
    const before = this.world(x, y); this.zoom = THREE.MathUtils.clamp(this.zoom * factor, .06, 1.8); this.resize();
    const after = this.world(x, y); this.center.x = THREE.MathUtils.clamp(this.center.x + before[0] - after[0], 0, 48); this.center.z = THREE.MathUtils.clamp(this.center.z + before[1] - after[1], 0, 48); this.resize();
  }
}
