/* Orthographic tower clock and a scroll-controlled elevation of the restored belfry. */
(() => {
  'use strict';

  const hero = document.querySelector('[data-hero-clock]');
  const repair = document.querySelector('[data-repair-art]');
  if (!hero && !repair) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const clamp = (n, min = 0, max = 1) => Math.min(max, Math.max(min, n));
  const lerp = (from, to, t) => from + (to - from) * t;
  const fixed = (n) => Number(n.toFixed(3));
  const sequence = (length, fn) => Array.from({ length }, (_, index) => fn(index)).join('');
  const point = (r, angle) => [r * Math.sin(radians(angle)), -r * Math.cos(radians(angle))];
  const pair = (values) => values.map(fixed).join(' ');
  const path = (points, close = false) => 'M' + points.map(pair).join('L') + (close ? 'Z' : '');
  const ring = (r, stroke, width = 1) =>
    `<circle r="${r}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`;
  const circle = (r, fill, x = 0, y = 0) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const stops = (colors) =>
    colors
      .map(
        ([offset, color, opacity]) =>
          `<stop offset="${offset}%" stop-color="${color}" stop-opacity="${opacity ?? 1}"/>`
      )
      .join('');
  const linear = (id, colors, x1 = '0%', y1 = '0%', x2 = '85%', y2 = '100%') =>
    `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(colors)}</linearGradient>`;
  const radial = (id, colors, cx = '45%', cy = '39%', r = '68%') =>
    `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(colors)}</radialGradient>`;
  const across = (p, a, b) => {
    const t = clamp((p - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  function metalDefs(prefix) {
    const id = (name) => prefix + '-' + name;
    return [
      linear(id('gold'), [
        [0, '#735537'],
        [12, '#f9e9b5'],
        [24, '#b39660'],
        [43, '#8c6b3f'],
        [59, '#e8d39a'],
        [74, '#b4935c'],
        [86, '#6b5032'],
        [100, '#b39765'],
      ]),
      linear(
        id('bevel'),
        [
          [0, '#fff3cb'],
          [14, '#a68c64'],
          [34, '#efe0b1'],
          [53, '#775c3d'],
          [71, '#4d3c2d'],
          [87, '#c6ac78'],
          [100, '#938563'],
        ],
        '10%',
        '3%',
        '85%',
        '93%'
      ),
      linear(
        id('rim'),
        [
          [0, '#272d31'],
          [10, '#a99161'],
          [21, '#e8d4a4'],
          [37, '#8b7047'],
          [55, '#5e4b36'],
          [70, '#bd9e69'],
          [82, '#716146'],
          [100, '#d2bf91'],
        ],
        '3%',
        '0%',
        '91%',
        '100%'
      ),
      linear(id('iron'), [
        [0, '#688082'],
        [12, '#31484e'],
        [35, '#1b3039'],
        [59, '#07151e'],
        [81, '#31424a'],
        [100, '#0d1a23'],
      ]),
      linear(
        id('hand'),
        [
          [0, '#51616a'],
          [30, '#273641'],
          [48, '#162830'],
          [50, '#435057'],
          [69, '#182a34'],
          [100, '#081823'],
        ],
        '0%',
        '0%',
        '100%',
        '27%'
      ),
      linear(id('shaft'), [
        [0, '#6b5637'],
        [16, '#e4c98e'],
        [25, '#e7cd91'],
        [55, '#9e8353'],
        [82, '#654e31'],
        [100, '#b89a68'],
      ]),
      radial(
        id('enamel'),
        [
          [0, '#fff8e8'],
          [45, '#f0ead9'],
          [79, '#e3ddc9'],
          [92, '#d5ceb8'],
          [100, '#b2a992'],
        ],
        '41%',
        '36%',
        '68%'
      ),
      radial(
        id('stud'),
        [
          [0, '#ffefc4'],
          [27, '#d6be88'],
          [65, '#947748'],
          [100, '#513e29'],
        ],
        '35%',
        '25%',
        '77%'
      ),
      radial(
        id('ink'),
        [
          [0, '#455156'],
          [75, '#17262d'],
          [100, '#060d12'],
        ],
        '29%',
        '21%',
        '86%'
      ),
      linear(
        id('glass'),
        [
          [0, '#fffefa', 0.18],
          [27, '#fffefa', 0.05],
          [44, '#fffefa', 0.15],
          [48, '#b8cac9', 0.02],
          [72, '#f6edd8', 0],
          [100, '#75654d', 0.1],
        ],
        '10%',
        '0%',
        '95%',
        '95%'
      ),
    ].join('');
  }

  function screw(x, y, radius, prefix, angle = 35) {
    const slot = radius * 0.56;
    return `<g transform="translate(${fixed(x)} ${fixed(y)}) rotate(${angle})">
      ${circle(radius + 0.5, '#4a4339')}${circle(radius, 'url(#' + prefix + '-stud)')}
      <path d="M-${slot} .5H${slot}" stroke="#eed5a1" stroke-width="${radius * 0.27}" stroke-linecap="round"/>
      <path d="M-${slot} 0H${slot}" stroke="#504631" stroke-width="${radius * 0.27}" stroke-linecap="round"/>
    </g>`;
  }

  function gear(radius, teeth, prefix) {
    const p = (name) => 'url(#' + prefix + '-' + name + ')';
    const points = [];
    for (let tooth = 0; tooth < teeth; tooth++) {
      for (const [fraction, scale] of [
        [0, 0.916],
        [0.13, 0.916],
        [0.25, 1],
        [0.52, 1],
        [0.65, 0.916],
        [0.86, 0.916],
      ]) {
        points.push(point(radius * scale, ((tooth + fraction) * 360) / teeth));
      }
    }
    const inner = fixed(radius * 0.76);
    const bore = `M0 -${inner}A${inner} ${inner} 0 1 0 0 ${inner} A${inner} ${inner} 0 1 0 0 -${inner}Z`;
    const rim = path(points, true) + bore;
    const spoke = `M-${radius * 0.11} 0 Q-${radius * 0.045} -${radius * 0.38} -${radius * 0.073} -${radius * 0.79}
      L${radius * 0.082} -${radius * 0.79} Q${radius * 0.02} -${radius * 0.23} ${radius * 0.135} 0Z`;
    return `<path d="${rim}" fill-rule="evenodd" fill="${p('gold')}" stroke="#5c492f" stroke-width="1"/>
      ${sequence(6, (i) => `<path d="${spoke}" transform="rotate(${i * 60})" fill="${p('gold')}" stroke="#806c48" stroke-width=".9"/>`)}
      ${ring(radius * 0.88, '#e2c88e', 1)}${ring(radius * 0.78, '#8d774e', 1)}
      ${circle(radius * 0.22, '#5a5039')}${circle(radius * 0.19, p('bevel'))}${circle(radius * 0.13, p('iron'))}
      ${screw(0, 0, radius * 0.076, prefix, -26)}`;
  }

  const roman = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

  function faceArtwork(prefix) {
    const p = (name) => 'url(#' + prefix + '-' + name + ')';
    const tickLines = [];
    const mainTicks = [];
    const chapters = [];
    for (let i = 0; i < 60; i++) {
      const major = i % 5 === 0;
      const majorPath = major ? mainTicks : tickLines;
      majorPath.push(path([point(major ? 188.2 : 194.4, i * 6), point(203.3, i * 6)]));
      if (major) chapters.push(path([point(126.6, i * 6 + 15), point(184, i * 6 + 15)]));
    }
    const rays = sequence(96, (i) => path([point(42, i * 3.75), point(118, i * 3.75)]));
    const numeralWidths = [62, 22, 38, 53, 55, 40, 52, 55, 62, 53, 42, 53];
    return `
      ${circle(226, p('iron'))}${ring(225, '#bcb191', 1.9)}${circle(222.7, p('rim'))}
      ${ring(220.4, '#f9e7b2', 1.6)}${ring(218.5, '#504738', 1.4)}${ring(215.4, '#dfc995', 0.8)}
      ${circle(212.1, p('iron'))}${ring(212.4, '#6e6551', 1.2)}${circle(208.6, p('bevel'))}
      ${circle(205.9, p('enamel'))}${ring(205.3, '#8c826c', 1.4)}
      ${ring(203.5, '#3d403b', 1.5)}${ring(187.3, '#5d5c51', 1)}${ring(184.3, '#98907b', 0.8)}
      <path d="${tickLines.join('')}" fill="none" stroke="#2f3836" stroke-width="1.6"/>
      <path d="${mainTicks.join('')}" fill="none" stroke="#25302e" stroke-width="3.4"/>
      <path d="${chapters.join('')}" fill="none" stroke="#665f51" stroke-opacity=".32" stroke-width=".85"/>
      ${sequence(12, (i) => {
        const [x, y] = point(155.3, i * 30);
        return `<g transform="translate(${fixed(x)} ${fixed(y)}) rotate(${i * 30})">
          <text y="15.4" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="48"
           font-weight="normal" fill="#283532" textLength="${numeralWidths[i]}" lengthAdjust="spacingAndGlyphs">${roman[i]}</text>
        </g>`;
      })}
      ${ring(126, '#8a846f', 1)}${ring(122.6, '#a19a83', 0.8)}
      ${circle(119, p('enamel'))}
      <path d="${rays}" fill="none" stroke="#8b856e" stroke-opacity=".16" stroke-width=".65"/>
      ${ring(115.6, '#9d9782', 0.65)}${ring(109.2, '#c0b9a2', 0.55)}
      <g fill="#424a42" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif">
        <path d="M-23 -64H-6L0 -68L6 -64H23M-6 -64L0 -60L6 -64" stroke="#97886b" stroke-width=".85" fill="none"/>
        <text y="43" font-size="14.5" letter-spacing="1.4">НОВЫЙ ГОРОД</text>
        <path d="M-24 51H-4L0 49L4 51H24" stroke="#907d5a" stroke-width=".75" fill="none"/>
        <text y="65.5" font-family="Arial,sans-serif" font-size="9.2" letter-spacing="2.5">МОСКВА</text>
      </g>
      ${sequence(8, (i) => {
        const [x, y] = point(216.4, 22.5 + i * 45);
        return screw(x, y, 2.65, prefix, i * 34 - 13);
      })}
      ${circle(205.1, p('glass'))}`;
  }

  // A lance hand with a hollow cathedral-shaped shoulder. The openings reveal the enamel.
  function handArtwork(kind, prefix, shadow = false) {
    const minute = kind === 'minute';
    const outline = minute
      ? 'M0 -183 C1.7 -166 3 -152 5 -143 L2.7 -113 C2.4 -100 4 -91 6.8 -83 C10 -75 8.3 -68 4.4 -62 L3.5 -15 C6.8 -12 8.3 -7.3 8.3 0 C8.3 6 5 11 3.7 15 L4.4 26 Q5.8 35 0 43 Q-5.8 35 -4.4 26 L-3.7 15 C-5 11 -8.3 6 -8.3 0 C-8.3 -7.3 -6.8 -12 -3.5 -15 L-4.4 -62 C-8.3 -68 -10 -75 -6.8 -83 C-4 -91 -2.4 -100 -2.7 -113 L-5 -143 C-3 -152 -1.7 -166 0 -183Z M0 -88 C-1 -83 -7 -77 -4.4 -69 Q0 -64 4.4 -69 C7 -77 1 -83 0 -88Z'
      : 'M0 -132 C2.1 -122 4.8 -111 9.2 -102 Q5.2 -104 4.2 -103 C5.3 -96 10.4 -91 13.3 -83 C17 -73 11.1 -63 4.8 -56 L4.8 -19 C8 -14 10.4 -8 10.4 0 C10.4 7 7.7 13 5.3 16 L4.6 27 Q1.5 30 0 33 Q-1.5 30 -4.6 27 L-5.3 16 C-7.7 13 -10.4 7 -10.4 0 C-10.4 -8 -8 -14 -4.8 -19 L-4.8 -56 C-11.1 -63 -17 -73 -13.3 -83 C-10.4 -91 -5.3 -96 -4.2 -103 Q-5.2 -104 -9.2 -102 C-4.8 -111 -2.1 -122 0 -132Z M0 -97 C-2.5 -90 -11.7 -83 -9.4 -75 C-8.4 -69 -3.4 -66 0 -62 C3.4 -66 8.4 -69 9.4 -75 C11.7 -83 2.5 -90 0 -97Z';
    return `<path d="${outline}" fill-rule="evenodd" fill="${shadow ? '#34372c' : 'url(#' + prefix + '-hand)'}"
      stroke="${shadow ? '#34372c' : '#655947'}" stroke-width="${shadow ? 1.9 : 1.25}"/>
      ${shadow ? '' : `<path d="${minute ? 'M0 -174L-2.6 -143L-.9 -105M-2.4 -61L-1.7 -18' : 'M0 -124L-6.1 -105M-11.4 -81Q-12.8 -72 -5.3 -63M-2.8 -54V-21'}" fill="none" stroke="#b7ad8e" stroke-width="1" stroke-linecap="round"/>`}`;
  }

  function buildHero(mount) {
    const prefix = 'ng-hero';
    const p = (name) => 'url(#' + prefix + '-' + name + ')';
    const plane = (depth, content) => `<g data-depth="${depth}">${content}</g>`;
    const band = (near, far, radius, fill) => `<path data-band="${near},${far},${radius}" fill="${fill}"/>`;
    const rod = (angle, radius, near, far, width, stroke) => {
      const [x, y] = point(radius, angle);
      return `<path data-rod="${fixed(x)},${fixed(y)},${near},${far}" fill="none" stroke="${stroke}"
         stroke-linecap="round" stroke-width="${width}"/>`;
    };
    const standoffs = sequence(12, (i) => {
      const a = i * 30 + 13;
      return (
        rod(a, 190, 27, 148, 9.5, '#132329') +
        rod(a, 190, 27, 148, 6, p('shaft')) +
        rod(a, 189, 27, 148, 1.4, '#cfba87')
      );
    });
    const mechanism = [
      [56, 119, 66, 28, 1],
      [96, -105, 69, 32, 1],
      [153, 24, 72, 34, -1],
      [40, 0, 44, 22, -1],
    ]
      .map(([x, y, r, t, dir], i) =>
        plane(
          103 + i * 2,
          `<g transform="translate(${x} ${y})"><g data-wheel="${dir}">${gear(r, t, prefix)}</g></g>`
        )
      )
      .join('');
    const flutePositions = Array.from({ length: 94 }, (_, i) => point(222.3, (i * 360) / 94));
    const caseFlutes =
      '<path data-case-flutes fill="none" stroke="#827452" stroke-width="1.15" stroke-linecap="round"/>';
    const backPlate = `
      ${circle(208, p('rim'))}${ring(205, '#d0b888', 1.5)}${circle(201.5, p('iron'))}
      ${ring(196, '#0a151d', 6)}${ring(190, '#8e7d59', 1.5)}
      ${sequence(12, (i) => {
        const [x, y] = point(190, i * 30 + 13);
        return screw(x, y, 5, prefix, i * 13);
      })}
      ${ring(173, '#576067', 1.2)}${ring(158, '#0a1922', 9)}`;
    const bolts = sequence(12, (i) => {
      const [x, y] = point(194, i * 30 + 13);
      return screw(x, y, 4.5, prefix, i * 13);
    });
    mount.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 472" class="ng-clock-svg"
      role="img" aria-labelledby="ng-hero-clock-title">
      <title id="ng-hero-clock-title">Башенные часы с эмалевым циферблатом, латунным ободом и открытым механизмом</title>
      <defs>${metalDefs(prefix)}
        ${radial(
          'ng-hero-floor',
          [
            [0, '#00070c', 0.58],
            [50, '#00070c', 0.23],
            [100, '#09151c', 0],
          ],
          '50%',
          '50%',
          '50%'
        )}
      </defs>
      <ellipse cx="321" cy="444" rx="244" ry="24" fill="url(#ng-hero-floor)"/>
      ${band(153, 165, 208, p('iron'))}${plane(153, backPlate)}
      ${plane(124, ring(194, p('bevel'), 7) + ring(187, '#192a30', 6) + ring(184, '#9f8963', 0.85))}
      ${mechanism}${standoffs}
      ${plane(39, ring(200, p('rim'), 9) + ring(195, '#b8aa84', 1.5) + bolts)}
      ${band(19, 32, 221, p('iron'))}${plane(20, ring(222.6, p('rim'), 4.5))}
      ${band(3, 20, 222.5, p('iron'))}${caseFlutes}${plane(4, ring(224, p('bevel'), 4))}
      ${band(0, 4, 225, '#8b7853')}${plane(0, faceArtwork(prefix))}
      ${plane(-2, `<g transform="translate(2.6 4.5)" opacity=".24"><g data-hand-shadow="hour">${handArtwork('hour', prefix, true)}</g><g data-hand-shadow="minute">${handArtwork('minute', prefix, true)}</g></g>`)}
      ${plane(-4, `<g data-hand="hour">${handArtwork('hour', prefix)}</g>`)}
      ${plane(-7, `<g data-hand="minute">${handArtwork('minute', prefix)}</g>`)}
      ${plane(-9, circle(13.2, '#1b282a') + circle(11.4, p('bevel')) + circle(8.7, p('ink')) + circle(3.5, p('stud')))}
    </svg>`;

    const planes = [...mount.querySelectorAll('[data-depth]')].map((node) => [node, Number(node.dataset.depth)]);
    const bands = [...mount.querySelectorAll('[data-band]')].map((node) => [
      node,
      ...node.dataset.band.split(',').map(Number),
    ]);
    const rods = [...mount.querySelectorAll('[data-rod]')].map((node) => [
      node,
      ...node.dataset.rod.split(',').map(Number),
    ]);
    const wheels = [...mount.querySelectorAll('[data-wheel]')];
    const glass = mount.querySelector('#ng-hero-glass');
    const bezel = mount.querySelector('#ng-hero-rim');
    const flutes = mount.querySelector('[data-case-flutes]');
    const hourHands = mount.querySelectorAll('[data-hand="hour"],[data-hand-shadow="hour"]');
    const minuteHands = mount.querySelectorAll('[data-hand="minute"],[data-hand-shadow="minute"]');
    let aimX = 0,
      aimY = 0,
      xNow = 0,
      yNow = 0;
    let frame = 0,
      visible = true,
      touchOrigin = null,
      lastPose;

    function draw() {
      frame = 0;
      if (!visible || document.hidden) return;
      const rect = mount.getBoundingClientRect();
      const travel = reduced.matches
        ? 0
        : clamp(
            (window.scrollY - (window.scrollY + rect.top) * 0.26) /
              Math.max(rect.height, window.innerHeight * 0.67)
          );
      xNow = reduced.matches ? 0 : lerp(xNow, aimX, 0.24);
      yNow = reduced.matches ? 0 : lerp(yNow, aimY, 0.24);
      const pose = [fixed(xNow), fixed(yNow), fixed(travel)].join(',');
      if (pose === lastPose) return;
      lastPose = pose;
      const yaw = radians(31 + xNow * 14 + travel * 12);
      const pitch = radians(12 - yNow * 11 + travel * 2);
      const roll = radians(-7 + xNow * 2.4 - travel * 2.7);
      const cy = Math.cos(yaw),
        sy = Math.sin(yaw),
        cp = Math.cos(pitch),
        sp = Math.sin(pitch);
      const cr = Math.cos(roll),
        sr = Math.sin(roll);
      // Two axes of a vertical disc and the perpendicular, pointing toward its back plate.
      const a = cy * cr + sy * sp * sr,
        b = cy * sr - sy * sp * cr,
        c = -cp * sr,
        d = cp * cr;
      const dx = sy * cr - cy * sp * sr,
        dy = sy * sr + cy * sp * cr;
      const cx = 251 + xNow * 4 - travel * 8,
        centerY = 231 + yNow * 2 - travel * 4;
      const depthScale = 1 + travel * 0.19;
      function project(x, y, z) {
        return [cx + a * x + c * y + dx * z * depthScale, centerY + b * x + d * y + dy * z * depthScale];
      }
      for (const [node, z] of planes) {
        node.setAttribute('transform', 'matrix(' + [a, b, c, d, ...project(0, 0, z)].map(fixed).join(' ') + ')');
      }
      const direction = Math.atan2(a * dy - b * dx, d * dx - c * dy);
      for (const [node, near, far, radius] of bands) {
        const poly = [];
        for (const [depth, reverse] of [
          [near, false],
          [far, true],
        ]) {
          for (let i = 0; i <= 36; i++) {
            const t = reverse ? 36 - i : i;
            const angle = direction - Math.PI / 2 + (t * Math.PI) / 36;
            poly.push(project(radius * Math.cos(angle), radius * Math.sin(angle), depth));
          }
        }
        node.setAttribute('d', path(poly, true));
      }
      for (const [node, x, y, z1, z2] of rods)
        node.setAttribute('d', path([project(x, y, z1), project(x, y, z2)]));
      flutes.setAttribute(
        'd',
        flutePositions.map(([x, y]) => path([project(x, y, 4), project(x, y, 20)])).join('')
      );
      for (const wheel of wheels)
        wheel.setAttribute(
          'transform',
          'rotate(' + fixed((travel * 80 + xNow * 12) * Number(wheel.dataset.wheel)) + ')'
        );
      glass.setAttribute('gradientTransform', 'rotate(' + fixed(xNow * 16 - yNow * 8 + travel * 7) + ' .5 .5)');
      bezel.setAttribute('gradientTransform', 'rotate(' + fixed(xNow * 10 + yNow * 4 + travel * 5) + ' .5 .5)');
      for (const hand of hourHands) hand.setAttribute('transform', 'rotate(' + fixed(-55.7 + travel * 1.1) + ')');
      for (const hand of minuteHands) hand.setAttribute('transform', 'rotate(' + fixed(51 + travel * 13) + ')');
      if (Math.abs(xNow - aimX) + Math.abs(yNow - aimY) > 0.007 && !reduced.matches) requestDraw();
    }
    function requestDraw() {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
    }
    function resetAim() {
      aimX = 0;
      aimY = 0;
      requestDraw();
    }
    function pointerAim(event) {
      if (reduced.matches) return;
      const bounds = mount.getBoundingClientRect();
      if (event.pointerType === 'touch') {
        if (!touchOrigin) return;
        const offsetX = event.clientX - touchOrigin.x,
          offsetY = event.clientY - touchOrigin.y;
        if (Math.abs(offsetX) < 8 || Math.abs(offsetX) < Math.abs(offsetY)) return;
        aimX = clamp(offsetX / (bounds.width * 0.28), -1, 1);
        aimY = clamp(offsetY / (bounds.height * 0.4), -0.4, 0.4);
        requestDraw();
        return;
      }
      if (!finePointer.matches) return;
      aimX = clamp(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -1, 1);
      aimY = clamp(((event.clientY - bounds.top) / bounds.height) * 2 - 1, -1, 1);
      requestDraw();
    }
    mount.addEventListener(
      'pointerdown',
      (event) => {
        if (event.isPrimary && event.pointerType === 'touch')
          touchOrigin = { x: event.clientX, y: event.clientY };
      },
      { passive: true }
    );
    function finishTouch(event) {
      if (event.pointerType === 'touch') {
        touchOrigin = null;
        resetAim();
      }
    }
    mount.addEventListener('pointerup', finishTouch, { passive: true });
    mount.addEventListener('pointercancel', finishTouch, { passive: true });
    mount.addEventListener('pointermove', pointerAim, { passive: true });
    mount.addEventListener('pointerleave', resetAim, { passive: true });
    reduced.addEventListener('change', resetAim);
    if ('IntersectionObserver' in window)
      new IntersectionObserver(
        (entries) => {
          visible = entries[0].isIntersecting;
          if (visible) requestDraw();
        },
        { rootMargin: '80px' }
      ).observe(mount);
    window.addEventListener('scroll', requestDraw, { passive: true });
    window.addEventListener('resize', requestDraw, { passive: true });
    document.addEventListener('visibilitychange', requestDraw);
    draw();
  }

  function towerElevation(prefix) {
    const p = (name) => 'url(#' + prefix + '-' + name + ')';
    const cornice = (x, y, w) => `<g transform="translate(${x} ${y})">
      <path d="M0 0H${w}L${w - 3} 5H3ZM6 5H${w - 6}L${w - 9} 9H9ZM10 9H${w - 10}V15H10Z" fill="${p('stone')}" stroke="#817e6e" stroke-width=".8"/>
      <path d="M4 4H${w - 4}M9 10H${w - 9}" fill="none" stroke="#e4ddc5" stroke-width="1.6"/>
      <path d="${sequence(Math.floor((w - 28) / 7), (i) => 'M' + (14 + i * 7) + ' 12v2.4')}" stroke="#6b726d" stroke-width="2.1"/>
    </g>`;
    const pier = (x, y, h, w = 18) => `<g transform="translate(${x} ${y})">
      <path d="M0 0H${w}V5H${w - 3}L${w - 4} 9V${h - 8}L${w - 1} ${h - 4}V${h}H0V${h - 4}L3 ${h - 8}V9L1 5H0Z"
         fill="${p('stone')}" stroke="#898a7b" stroke-width=".8"/>
      <path d="M4 10V${h - 9} M${w - 5} 10V${h - 9}" fill="none" stroke="#ebe4cd" stroke-width=".95"/>
      <path d="M2 5Q5 1 7 5T13 5 M2 ${h - 3}H${w - 2}" fill="none" stroke="#8c8c77"/>
    </g>`;
    const arch = 'M261 357V286C261 244 277 226 315 218C352 226 369 244 369 286V357Z';
    return `<g data-elevation>
      <g fill="none" stroke="#879a9b" stroke-width=".8" opacity=".61">
        <path d="M95 199H527M125 377H522M315 34V403" stroke-dasharray="8 6"/>
        <path d="M135 201V371M130 204l10 -6M130 374l10 -6M505 112V188M501 116l8 -7M501 190l8 -7"/>
        <path d="M149 193H213M155 379H206M452 117H494M457 187H494"/>
      </g>
      <path d="M191 413V367L204 348V205L184 190L188 181H440L458 190L442 206V354L454 366V413Z"
        fill="${p('stone')}" stroke="#797f76" stroke-width="1.1"/>
      <path d="M441 207L462 194L455 350L440 362Z" fill="#7a8179" stroke="#94978a"/>
      <path d="M212 203H425V361H212Z" fill="none" stroke="#b0ad99" stroke-width="1.1"/>
      <path d="${arch}" fill="${p('arch')}" stroke="#817d6c" stroke-width="1.2"/>
      <path d="M254 359V285C254 245 273 220 315 211C357 220 376 245 376 285V359 M258 358V287C258 247 277 225 315 216C352 225 372 247 372 287V358"
        fill="none" stroke="#8d8c7b" stroke-width="1.3"/>
      <path d="M264 341H366M274 276H355M278 278L290 289M351 278L337 289" stroke="#475654" stroke-width="2" fill="none"/>
      <path d="M313 278V294M317 278V294" stroke="#a48e60" stroke-width="2"/>
      <path d="M308 292Q315 285 322 292L324 302Q326 318 340 327L344 330Q316 338 286 330L290 326C304 318 304 306 306 298Z"
        fill="${p('bell')}" stroke="#6f6750" stroke-width="1.2"/>
      <path d="M289 329Q315 335 342 329M302 320Q313 324 329 319M308 298Q315 301 323 298" fill="none" stroke="#b7a275" stroke-width="1"/>
      <path d="M315 330v5" stroke="#9d895d" stroke-width="2"/>${circle(3.7, '#958363', 315, 336)}
      ${pier(203, 205, 149, 22)}${pier(229, 205, 149, 16)}${pier(384, 205, 149, 16)}${pier(407, 205, 149, 20)}
      <path d="M183 190L204 175L422 175L458 190L443 205H198Z" fill="${p('stone')}" stroke="#898d7c"/>
      ${cornice(181, 184, 269)}${cornice(186, 355, 258)}
      <path d="M208 379H428V413H208Z" fill="${p('stone')}" stroke="#8a8d7f"/>
      <path d="M264 415Q265 387 314 380Q359 386 365 415" fill="#394e50" stroke="#949789"/>
      ${pier(207, 370, 57, 19)}${pier(405, 370, 57, 19)}
      <path d="M213 180C219 177 230 172 237 158C247 142 252 133 272 124C286 118 301 115 314 115C343 116 370 127 385 152C395 166 408 177 419 180Z"
        fill="${p('dome')}" stroke="#999c88" stroke-width="1.6"/>
      <g fill="none" stroke="#adab8c" stroke-width="1.1" opacity=".74">
        <path d="M221 178Q245 171 255 150Q266 127 285 122 M249 175C265 161 264 137 291 120 M406 178Q387 169 378 150Q365 128 344 122 M382 176C363 158 365 136 339 120"/>
      </g>
      <path d="M272 181V153Q272 138 292 136Q300 130 315 121Q330 132 339 135Q357 138 357 152V181Z"
        fill="${p('stone')}" stroke="#8a8e81" stroke-width="1.3"/>
      <path d="M273 152Q273 139 291 139L315 125L340 139Q352 141 356 151" fill="none" stroke="#eee7cf" stroke-width="2"/>
      ${circle(24.5, '#e4deca', 315, 154)}${circle(21.7, '#6e766c', 315, 154)}${circle(19.5, '#253a40', 315, 154)}
      <path d="M284 120V86L294 78H335L345 86V120L339 125H290Z" fill="${p('stone')}" stroke="#939584"/>
      <path d="M298 116V99Q298 84 306 82Q311 87 311 96V116Z M319 116V97Q319 87 327 82Q335 86 335 99V116Z"
         fill="#32494c" stroke="#888d7d" stroke-width="1.2"/>
      <path d="M288 117V89M314 116V86M342 117V88" fill="none" stroke="#e4dfc9" stroke-width="2.4"/>
      <path d="M278 119H350L344 125H285ZM280 84Q294 79 298 76H331Q335 80 349 84L345 87H284Z"
        fill="${p('stone')}" stroke="#848a7c"/>
      <path d="M296 75C287 70 285 62 292 54C299 47 310 43 314 30C320 46 333 49 338 58C344 68 335 73 333 76L330 79H300Z"
         fill="${p('gold')}" stroke="#c9ae74" stroke-width="1.3"/>
      <path d="M312 36Q310 47 301 56Q294 66 303 74M318 40Q319 50 327 58Q333 68 326 75" fill="none" stroke="#f5d698" stroke-width="1"/>
      <path d="M315 34V9M308 16H322M310 11H320M310 24L319 21" stroke="#d3b579" stroke-width="1.7" stroke-linecap="round"/>
      ${circle(2.5, '#f8d592', 315, 31)}
    </g>`;
  }

  function buildRepair(mount) {
    const story = mount.closest('[data-repair-story]') || mount;
    const prefix = 'ng-repair';
    const p = (name) => 'url(#' + prefix + '-' + name + ')';
    const interior = linear(
      prefix + '-arch',
      [
        [0, '#263d45'],
        [40, '#223b44'],
        [75, '#3b5153'],
        [100, '#8a9589'],
      ],
      '0%',
      '90%',
      '100%',
      '10%'
    );
    const stone = linear(
      prefix + '-stone',
      [
        [0, '#e9e3c9'],
        [24, '#d1cfbb'],
        [52, '#c0c2ad'],
        [81, '#9aa28e'],
        [100, '#d0cdb7'],
      ],
      '0%',
      '0%',
      '100%',
      '15%'
    );
    const dome = linear(prefix + '-dome', [
      [0, '#334f58'],
      [22, '#729091'],
      [38, '#506e71'],
      [61, '#304d58'],
      [84, '#233b46'],
      [100, '#526866'],
    ]);
    const bell = linear(prefix + '-bell', [
      [0, '#b0a178'],
      [30, '#796f53'],
      [73, '#373d37'],
      [100, '#9b8a61'],
    ]);
    const caseBody = `<rect x="-82" y="-85" width="165" height="169" rx="15" fill="${p('iron')}" stroke="#9c9c82" stroke-width="2.5"/>
      <rect x="-75" y="-77" width="150" height="153" rx="11" fill="#213740" stroke="#687878" stroke-width="1.5"/>
      ${ring(64, '#516265', 2)}${ring(58, '#15272e', 6)}
      ${[
        [-61, -63],
        [62, -63],
        [-61, 64],
        [62, 64],
      ]
        .map(([x, y], i) => screw(x, y, 6, prefix, i * 21))
        .join('')}
      <path d="M-64 -20H-53V14H-64ZM54 -20H65V14H54Z" fill="${p('bevel')}"/>
      ${circle(24, p('iron'))}${ring(24, p('bevel'), 3)}${circle(10, p('stud'))}`;
    const wheelParts = [
      [-32, -14, 43, 27, 1],
      [31, -30, 23, 15, -1],
      [23, 33, 32, 21, -1],
    ]
      .map(
        ([x, y, r, t, dir]) =>
          `<g transform="translate(${x} ${y})"><g data-bench-gear="${dir}">${gear(r, t, prefix)}</g></g>`
      )
      .join('');
    const aperture = `<path d="M-65 -48Q-61 -65 -43 -66L48 -56Q67 -54 68 -31L56 49Q52 62 33 64L-40 55Q-61 50 -61 33Z"
       fill="none" stroke="#aa9368" stroke-width="7"/>${wheelParts}`;
    const dialNumbers = sequence(12, (i) => {
      const [x, y] = point(67, i * 30);
      return `<text x="${fixed(x)}" y="${fixed(y + 6)}" text-anchor="middle" fill="#eadab0" font-size="18"
          font-family="Georgia,serif" transform="rotate(${i * 30} ${fixed(x)} ${fixed(y)})">${roman[i]}</text>`;
    });
    const dial = `${circle(91, p('bevel'))}${circle(87, '#192f37')}${ring(84.5, '#c8b37f', 1.2)}
      <path d="${sequence(60, (i) => path([point(i % 5 === 0 ? 76 : 80, i * 6), point(83, i * 6)]))}" fill="none" stroke="#d0bd89" stroke-width="1.2"/>
      ${dialNumbers}${ring(52.5, '#7d8779', 0.7)}${ring(49.5, '#948a6d', 0.6)}
      ${circle(7, p('bevel'))}${circle(3, '#172a30')}`;
    const goldenHand = (
      len
    ) => `<path d="M0 -${len}L3 -${len * 0.82}L1.7 -${len * 0.56}Q8 -${len * 0.44} 3.4 -${len * 0.35}
        L2.5 -6Q8 0 3 5L2.8 13L0 17L-2.8 13L-3 5Q-8 0 -2.5 -6L-3.4 -${len * 0.35}
        Q-8 -${len * 0.44} -1.7 -${len * 0.56}L-3 -${len * 0.82}Z" fill="${p('gold')}" stroke="#b59a68" stroke-width=".7"/>
      <path d="M0 -${len * 0.9}L-.5 -${len * 0.58}" stroke="#fff0b6" fill="none" stroke-width=".68"/>`;
    mount.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -3 640 480" class="ng-repair-svg" role="img" aria-labelledby="ng-repair-title">
      <title id="ng-repair-title">Ремонт курантов. Демонтаж, проверка механизма и возвращение часов на колокольню</title>
      <defs>${metalDefs(prefix)}${stone}${interior}${dome}${bell}
        ${radial(
          'ng-repair-shadow',
          [
            [0, '#020e16', 0.58],
            [100, '#07121b', 0],
          ],
          '50%',
          '50%',
          '50%'
        )}
      </defs>
      <g data-parts-guide fill="none" stroke="#97a8a6">
        <path d="M36 250L594 152" stroke-width=".95" opacity=".8" stroke-dasharray="8 8"/>
        <path d="M72 322L512 245 M81 312L92 326 M501 236L512 250" stroke-width="1" opacity=".62"/>
        <path d="M156 121L143 61H90 M292 127L309 68H360 M442 103L454 61H515" stroke-width=".9" opacity=".56"/>
        <path d="M77 59h13M360 66h12M515 59h12" stroke="#d8bc86" stroke-width="2"/>
      </g>
      ${towerElevation(prefix)}
      <g data-bench>
        <ellipse cx="320" cy="323" rx="155" ry="15" fill="url(#ng-repair-shadow)"/>
        <path d="M271 261V298L244 312H396L367 298V261 M264 309H375 M286 280H355" fill="none" stroke="#829796" stroke-width="2.1"/>
      </g>
      <g data-part="case">${caseBody}</g>
      <g data-part="train">${aperture}</g>
      <g data-part="dial">${dial}</g>
      <g data-part="hour"><g data-pointer-hour>${goldenHand(54)}</g></g>
      <g data-part="minute"><g data-pointer-minute>${goldenHand(76)}</g></g>
      <g data-part="cap">${circle(5.7, p('bevel'))}${circle(2.8, p('stud'))}</g>
      <g data-chime fill="none" stroke="#dbbd81" stroke-linecap="round">
        <path d="M348 310q10 7 1 15 M354 306q17 11 1 23M283 310q-10 7 -1 15M277 306q-17 11 -1 23" stroke-width="1.35"/>
      </g>
    </svg>`;
    const pieces = Object.fromEntries(
      [...mount.querySelectorAll('[data-part]')].map((node) => [node.dataset.part, node])
    );
    const architecture = mount.querySelector('[data-elevation]');
    const guide = mount.querySelector('[data-parts-guide]');
    const bench = mount.querySelector('[data-bench]');
    const chime = mount.querySelector('[data-chime]');
    const hour = mount.querySelector('[data-pointer-hour]');
    const minute = mount.querySelector('[data-pointer-minute]');
    const benchGears = [...mount.querySelectorAll('[data-bench-gear]')];
    const positions = {
      case: [124, 234],
      train: [258, 208],
      dial: [388, 184],
      hour: [515, 176],
      minute: [548, 206],
      cap: [574, 160],
    };
    let visible = true,
      frame = 0,
      lastProgress = -1;
    function drawProgress(t) {
      if (Math.abs(lastProgress - t) < 0.0002) return;
      lastProgress = t;
      const assemble = across(t, 0.05, 0.53);
      const install = across(t, 0.57, 0.94);
      const closeDial = across(t, 0.29, 0.59);
      const stoneShows = across(t, 0.59, 0.93);
      const targetX = lerp(321, 315, install);
      const targetY = lerp(215, 154, install);
      const scale = lerp(1, 0.21, install);
      const turn = lerp(0.64, 1, assemble);
      for (const [name, [startX, startY]] of Object.entries(positions)) {
        const node = pieces[name];
        const move =
          name === 'dial' || name === 'minute' || name === 'hour' || name === 'cap' ? closeDial : assemble;
        const tx = lerp(startX, targetX, move);
        const ty = lerp(startY, targetY, move);
        const sx = scale * turn,
          shear = scale * lerp(-0.115, 0, move),
          lean = scale * lerp(0.06, 0, move);
        node.setAttribute('transform', 'matrix(' + [sx, shear, lean, scale, tx, ty].map(fixed).join(' ') + ')');
      }
      pieces.case.setAttribute('opacity', fixed(1 - across(t, 0.57, 0.73)));
      pieces.train.setAttribute('opacity', fixed(1 - across(t, 0.49, 0.66)));
      pieces.dial.setAttribute('opacity', fixed(1 - 0.5 * across(t, 0.19, 0.36) * (1 - across(t, 0.46, 0.62))));
      hour.setAttribute(
        'transform',
        'rotate(' + fixed(lerp(-36, -60, closeDial) + across(t, 0.48, 0.79) * 15) + ')'
      );
      minute.setAttribute(
        'transform',
        'rotate(' + fixed(lerp(22, 39, closeDial) + across(t, 0.43, 0.82) * 369) + ')'
      );
      for (const wheel of benchGears)
        wheel.setAttribute(
          'transform',
          'rotate(' + fixed(across(t, 0.13, 0.67) * 100 * Number(wheel.dataset.benchGear)) + ')'
        );
      architecture.setAttribute('opacity', fixed(stoneShows));
      const buildingScale = lerp(1.16, 1, stoneShows);
      architecture.setAttribute(
        'transform',
        `translate(315 154) scale(${fixed(buildingScale)}) translate(-315 ${fixed(-154 + (1 - stoneShows) * 32)})`
      );
      bench.setAttribute('opacity', fixed(across(t, 0.3, 0.5) * (1 - across(t, 0.58, 0.72))));
      guide.setAttribute('opacity', fixed(1 - across(t, 0.25, 0.54)));
      chime.setAttribute('opacity', fixed(across(t, 0.86, 0.96) * 0.8));
      const phase = t < 0.34 ? 'disassembly' : t < 0.69 ? 'testing' : 'installation';
      mount.dataset.phase = phase;
      mount.dataset.progress = fixed(t);
      story.dataset.repairPhase = phase;
    }
    let sticky = false;
    function readLayout() {
      sticky = false;
      for (let ancestor = mount; ancestor && ancestor !== story; ancestor = ancestor.parentElement) {
        if (getComputedStyle(ancestor).position === 'sticky') sticky = true;
      }
    }
    function update() {
      frame = 0;
      if (!visible || document.hidden) return;
      if (reduced.matches) {
        drawProgress(1);
        return;
      }
      const rect = (sticky ? story : mount).getBoundingClientRect();
      const artHeight = mount.getBoundingClientRect().height;
      const viewport = window.innerHeight;
      const start = viewport * 0.94;
      const end = sticky
        ? rect.height - Math.max(artHeight + viewport * 0.16, viewport * 0.72)
        : -(viewport * 0.18);
      const distance = Math.max(viewport * 0.44, start + end);
      drawProgress(clamp((start - rect.top) / distance));
    }
    function schedule() {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(update);
    }
    function resize() {
      readLayout();
      schedule();
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', resize, { passive: true });
    reduced.addEventListener('change', schedule);
    document.addEventListener('visibilitychange', schedule);
    if ('IntersectionObserver' in window)
      new IntersectionObserver(
        (entries) => {
          visible = entries[0].isIntersecting;
          if (visible) schedule();
        },
        { rootMargin: '150px' }
      ).observe(story);
    readLayout();
    update();
  }

  if (hero) buildHero(hero);
  if (repair) buildRepair(repair);
})();
