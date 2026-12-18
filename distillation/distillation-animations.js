(() => {
  const data = JSON.parse(document.querySelector('#distillation-animation-data').textContent);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = value => Math.min(1, Math.max(0, value));
  const mix = (from, to, amount) => from + (to - from) * amount;
  const ease = value => value * value * (3 - 2 * value);
  const reveal = (progress, start, end) => ease(clamp((progress - start) / (end - start)));
  function palette() {
    const styles = getComputedStyle(document.documentElement);
    return Object.fromEntries(Object.entries({
      text: '--foreground', weak: '--secondary', line: '--line',
      fill: '--surface', cool: '--diagram-cool', warm: '--diagram-warm', accent: '--diagram-accent',
    }).map(([key, variable]) => [key, styles.getPropertyValue(variable).trim()]));
  }

  function painter(ctx, colors) {
    function path(points, { stroke, fill, width = 1.4, alpha = 1, dash = [] }) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      if (fill) {
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.setLineDash(dash);
        ctx.stroke();
      }
      ctx.restore();
    }

    function box(x, y, w, h, { fill, stroke, radius = 4, alpha = 1 } = {}) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.stroke();
      }
      ctx.restore();
    }

    function dot(x, y, radius, color, alpha = 1, open = false) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      if (open) {
        ctx.strokeStyle = color;
        ctx.stroke();
      } else {
        ctx.fill();
      }
      ctx.restore();
    }

    function label(value, x, y, { color = colors.weak, align = 'left', size = 12, strong = false } = {}) {
      ctx.fillStyle = color;
      ctx.font = `${strong ? '600' : '400'} ${size}px Inter, Arial, sans-serif`;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(value, x, y);
    }

    function arrow(x1, y1, x2, y2, stroke) {
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const wings = [angle - .55, angle + .55].map(direction => [x2 - 7 * Math.cos(direction), y2 - 7 * Math.sin(direction)]);
      path([[x1, y1], [x2, y2]], { stroke });
      path([wings[0], [x2, y2], wings[1]], { stroke });
    }

    return { path, box, dot, label, arrow };
  }

  function tower(g, c, w, p) {
    const column = w * .25;
    const shell = Math.min(92, w * .25);
    const left = w * .49;
    const right = w - 18;
    const top = 54;
    const pitch = 13.2;
    const bottom = top + pitch * 10;
    const revealCount = reveal(p, .18, .78) * 10;
    const x = value => mix(left, right, (value - 78) / 26);
    const y = index => top + pitch * (index + .5);

    g.label('Packed column', column, 18, { align: 'center', strong: true });
    g.label('Zone temperature', (left + right) / 2, 18, { align: 'center', strong: true });
    g.box(column - shell / 2, top - 2, shell, pitch * 10 + 4, { fill: c.fill, stroke: c.line, radius: 9 });
    for (const [port, name] of [[37, 'Drum'], [201, 'Sump']]) {
      g.box(column - 19, port - 8, 38, 16, { stroke: c.line, radius: 8 });
      g.label(name, column, port, { size: 9, align: 'center' });
      const node = Math.max(9, column - shell / 2 - 12);
      g.path([[node, port], [column - 19, port]], { stroke: c.line });
      g.dot(node, port, 7, c.warm, .25 * (1 - reveal(p, .08, .23)));
      g.dot(node, port, 3.2, c.text);
    }
    g.label('PT100', Math.max(10, column - shell / 2 - 12), 27, { align: 'center', size: 9 });
    g.path([[column, 45], [column, top - 2]], { stroke: c.line });
    g.path([[column, bottom + 2], [column, 193]], { stroke: c.line });

    const points = data.estimatedProfile.map((value, index) => [x(value), y(index)]);
    for (let index = 0; index < points.length; index++) {
      const row = top + pitch * index;
      const amount = clamp(revealCount - index);
      const color = data.estimatedProfile[index] < 93 ? c.accent : c.warm;
      g.box(column - shell / 2 + 3, row + 1, shell - 6, pitch - 2, { fill: color, alpha: amount * .24, radius: 2 });
      g.path([[column - shell / 2 + 2, row], [column + shell / 2 - 2, row]], { stroke: c.line, width: 1 });
      g.label(`${index + 1}`, column, y(index), { size: 9, align: 'center' });
      g.path([[column + shell / 2 + 4, y(index)], [right, y(index)]], { stroke: c.line, dash: [2, 4], width: 1 });
      g.dot(x(data.referenceProfile[index]), y(index), 4.4, c.weak, reveal(p, .15, .29), true);
    }
    for (const [color, offset, direction] of [[c.accent, -.29, 1], [c.warm, .29, -1]]) {
      for (let index = 0; index < 7; index++) {
        const phase = (p * 1.63 + index / 7) % 1;
        const fraction = direction > 0 ? phase : 1 - phase;
        g.dot(column + shell * offset, mix(top + 4, bottom - 4, fraction), 2.2, color, .9 * Math.min(1, phase * 12, (1 - phase) * 12));
      }
    }
    const count = Math.ceil(revealCount);
    g.path(points.slice(0, count), { stroke: c.cool, width: 1.8 });
    for (const [px, py] of points.slice(0, count)) g.dot(px, py, 2.6, c.cool);
    g.label('78 °C', left, 199, { size: 11 });
    g.label('104 °C', right, 199, { align: 'right', size: 11 });
    g.path([[12, 217], [w - 12, 217]], { stroke: c.line });
    g.label(`Distillate ${(100 * data.distillate).toFixed(1)}%`, 12, 233, { color: c.cool, size: 11, strong: true });
    g.label(`Bottoms ${(100 * data.bottoms).toFixed(2)}%`, w - 12, 233, { align: 'right', color: c.cool, size: 11, strong: true });
  }

  function forecast(g, c, w, p) {
    const left = 43;
    const right = w - 22;
    const now = mix(left, right, .28);
    const top = 47;
    const bottom = 161;
    const x = t => mix(now, right, t);
    const y = value => mix(bottom, top, (value - 65.15) / 1.5);
    const widths = [0, .080, .139, .178];
    const fraction = reveal(p, .05, .38);
    const plan = reveal(p, .40, .58);
    const correction = reveal(p, .56, .88);
    const horizons = [0, .1, .5, 1];
    const widthAt = t => {
      const index = horizons.findIndex(horizon => horizon >= t);
      if (index <= 0) return widths[0];
      return mix(widths[index - 1], widths[index], (t - horizons[index - 1]) / (horizons[index] - horizons[index - 1]));
    };
    const drift = t => 65.93 + .50 * t;
    const adjusted = t => 65.93 + .30 * t - .25 * t * t;
    const points = Array.from({ length: 45 }, (_, index) => {
      const t = fraction * index / 44;
      const center = mix(drift(t), adjusted(t), correction);
      return { x: x(t), center: y(center), upper: y(center + widthAt(t) / 2), lower: y(center - widthAt(t) / 2), baseline: y(drift(t)) };
    });
    g.label('Stripper temperature', left, 21, { strong: true });
    g.label('80% interval', right, 21, { align: 'right', color: c.cool, size: 11 });
    g.box(now, y(66.4), right - now, y(65.2) - y(66.4), { fill: c.cool, alpha: .08, radius: 0 });
    for (const tick of [65.2, 65.8, 66.4]) {
      g.path([[left, y(tick)], [right, y(tick)]], { stroke: tick === 66.4 ? c.warm : c.line, dash: [4, 4], alpha: .75 });
      g.label(tick.toFixed(1), left - 7, y(tick), { align: 'right', color: tick === 66.4 ? c.warm : c.weak, size: 11 });
    }
    g.path([[now, top], [now, bottom]], { stroke: c.line });
    const history = [65.70, 65.72, 65.71, 65.75, 65.78, 65.80, 65.84, 65.86, 65.90, 65.92, 65.93];
    g.path(history.map((value, index) => [mix(left, now, index / 10), y(value)]), { stroke: c.weak, width: 1.7 });
    g.path([...points.map(point => [point.x, point.upper]), ...points.toReversed().map(point => [point.x, point.lower])], { fill: c.cool, alpha: .24 });
    g.path(points.map(point => [point.x, point.baseline]), { stroke: c.warm, dash: [3, 4], alpha: correction * .85 });
    g.path(points.map(point => [point.x, point.center]), { stroke: c.cool, width: 2 });
    const breach = points.filter(point => point.upper < y(66.4));
    g.path(breach.map(point => [point.x, point.upper]), { stroke: c.warm, width: 3, alpha: 1 - correction });
    g.dot(now, y(65.93), 3, c.text);
    g.label('−30 min', left, 175, { size: 10 });
    g.label('Now', now, 175, { align: 'center', size: 10 });
    g.label('+30 min', right, 175, { align: 'right', size: 10 });
    g.label('Valve plan', left, 205, { strong: true, size: 11 });
    const blocks = [[0, .2, '1–2'], [.2, .5, '3–5'], [.5, 1, '6–10']];
    blocks.forEach(([a, b, text], index) => {
      const start = mix(now + 13, right, a);
      const span = mix(now + 13, right, b) - start;
      g.box(start + 2, 216, span - 4, [5, 9, 13][index] * plan, { fill: c.accent, alpha: .65, radius: 1 });
      g.label(text, start + span / 2, 206, { align: 'center', size: 10 });
    });
    g.path([[now + 13, 215], [right, 215]], { stroke: c.line });
  }

  function filter(g, c, w, p) {
    const left = 40;
    const right = w - 20;
    const start = data.raw.findIndex(value => value > 0);
    const count = Math.max(1, Math.ceil(reveal(p, .04, .90) * data.raw.length));
    const x = index => mix(left, right, index / (data.raw.length - 1));
    const rawY = value => mix(101, 42, value / 950);
    const estimateY = value => mix(192, 146, clamp((value - 895) / 8));
    const cursor = x(count - 1);
    const raw = data.raw[count - 1];
    g.label('Raw echoes', left, 21, { strong: true });
    g.label(raw === 0 ? '0 mm · no echo' : `${raw.toFixed(1)} mm`, right, 21, { color: data.rejected[count - 1] ? c.warm : c.weak, align: 'right', size: 11 });
    for (const mark of [0, 450, 900]) {
      g.label(`${mark}`, left - 7, rawY(mark), { align: 'right', size: 10 });
      g.path([[left, rawY(mark)], [right, rawY(mark)]], { stroke: c.line });
    }
    data.raw.slice(0, count).forEach((value, index) => {
      g.dot(x(index), rawY(value), value === 0 ? 1.4 : 2.1, data.rejected[index] ? c.warm : c.accent, value === 0 ? .33 : .74);
    });
    g.label('Filtered level', left, 127, { strong: true });
    g.label(count <= start ? '—' : `${data.filtered[count - 1].toFixed(1)} mm`, right, 127, { color: c.cool, align: 'right', size: 11 });
    g.box(left, estimateY(902), right - left, estimateY(896) - estimateY(902), { fill: c.cool, alpha: .10, radius: 0 });
    for (const mark of [896, 899, 902]) {
      g.label(`${mark}`, left - 7, estimateY(mark), { align: 'right', size: 10 });
      g.path([[left, estimateY(mark)], [right, estimateY(mark)]], { stroke: c.line });
    }
    const estimates = data.filtered.slice(start, count).map((value, index) => [x(start + index), estimateY(value)]);
    g.path(estimates, { stroke: c.cool, width: 2 });
    if (estimates.length) g.dot(...estimates.at(-1), 2.8, c.cool);
    g.path([[cursor, 37], [cursor, 194]], { stroke: c.weak, dash: [2, 3], alpha: .55 });
    g.label('0 min', left, 214, { size: 11 });
    g.label('22 min', right, 214, { align: 'right', size: 11 });
    g.label('Bench test', (left + right) / 2, 214, { align: 'center', size: 10 });
  }

  function stage(g, c, w, p) {
    const center = w / 2;
    const row = 119;
    const port = Math.min(34, w * .10);
    const lx = center - port;
    const vx = center + port;
    const feed = Math.max(14, center - 175);
    const flange = Math.min(94, w * .38);
    const heatStart = Math.min(w - 15, center + 159);
    g.box(center - flange / 2, 36, flange, 159, { fill: c.fill, stroke: c.line, radius: 14 });
    g.box(center - flange / 2, row - 17, flange, 34, { fill: c.cool, alpha: .13, radius: 0 });
    for (let dy = -42; dy <= 42; dy += 6) {
      if (Math.abs(dy) < 19) continue;
      g.path([[center - 15, row + dy], [center + 15, row + dy + 5]], { stroke: c.line });
    }
    for (const [x1, y1, x2, y2, color, offset] of [
      [lx, 46, lx, 183, c.accent, 0], [vx, 183, vx, 46, c.warm, .22],
      [feed, row, center - flange / 2, row, c.cool, .08], [heatStart, 188, vx + 3, 188, c.warm, .29],
    ]) {
      g.arrow(x1, y1, x2, y2, color);
      for (let index = 0; index < 3; index++) {
        const phase = (p * 1.4 + offset + index / 3) % 1;
        g.dot(mix(x1, x2, phase), mix(y1, y2, phase), 2.7, color, .85);
      }
    }
    g.label('Zone 7', center, row, { color: c.text, size: 10, align: 'center', strong: true });
    g.label('Liquid ↓', lx - 2, 23, { color: c.accent, align: 'right', size: 11 });
    g.label('Vapor ↑', vx + 2, 23, { color: c.warm, size: 11 });
    g.label('Feed', feed, row - 14, { size: 11, color: c.cool, strong: true });
    g.label('Reboiler heat', heatStart, 174, { color: c.warm, align: 'right', size: 11 });
    g.label('Heat input drives boilup', center, 222, { align: 'center', size: 11 });
  }

  function equilibrium(g, c, w, p) {
    const left = w * .255;
    const right = w * .745;
    const width = Math.min(w * .38, 157);
    const selected = reveal(p, .23, .8);
    const reduction = w < 340 ? 9 : 10;
    function phase(cx, label, fraction, appearance) {
      const edge = cx - width / 2;
      const total = 30;
      const radius = Math.min(4.2, width * .037);
      g.label(label, cx, 28, { align: 'center', strong: true });
      g.box(edge, 44, width, 116, { stroke: c.line, radius: 16 });
      for (let index = 0; index < total; index++) {
        const j = (index * 17) % total;
        const px = edge + (j % 6 + 1) * width / 7;
        const py = 56 + Math.floor(j / 6) * 22;
        const drift = Math.sin(index * 13 + p * 11) * (label === 'Liquid' ? .8 : 2.6);
        g.dot(px + drift, py + 3, radius, index < Math.round(total * fraction) ? c.cool : c.accent, appearance * (.72 + (index % 3) / 9));
      }
      g.label(`${(100 * fraction).toFixed(1)} mol% MeOH`, cx, 181, { align: 'center', color: c.cool, size: 11, strong: true });
    }
    phase(left, 'Liquid', .30, 1);
    phase(right, 'Equilibrium vapor', data.equilibrium.fraction, selected);
    g.arrow(left + width / 2 + 3, 101, right - width / 2 - 3, 101, c.weak);
    g.dot(mix(left + width / 2 + 4, right - width / 2 - 4, selected), 101, 3.2, c.cool);
    g.label(`${data.equilibrium.temperature.toFixed(1)} °C · ${data.equilibrium.pressure.toFixed(3)} bar`, w / 2, 203, { align: 'center', size: reduction + 1 });
    g.dot(w / 2 - 62, 225, 3, c.cool);
    g.label('Methanol', w / 2 - 53, 225, { size: 10 });
    g.dot(w / 2 + 14, 225, 3, c.accent);
    g.label('Water', w / 2 + 23, 225, { size: 10 });
  }

  function sensor(g, c, w, p) {
    const left = 12;
    const right = w - 12;
    const outputX = Math.max(w * .63, right - 173);
    const top = 47;
    const gridWidth = outputX - left - 30;
    const step = gridWidth / data.window.length;
    const scan = reveal(p, .03, .62) * (data.window.length - 1);
    const ready = reveal(p, .64, .93);
    g.label('15 time steps × 7 inputs', left, 22, { strong: true, size: 11 });
    g.label('GRU estimates', outputX, 22, { strong: true, size: 11 });
    data.window.forEach((values, column) => {
      values.forEach((value, row) => {
        const px = left + column * step;
        const py = top + 9 + row * 14;
        g.box(px, py, step - 2, 11, { fill: value >= 0 ? c.warm : c.accent, alpha: .13 + Math.min(.75, Math.abs(value) * .30), radius: 1 });
      });
    });
    const scanX = left + scan * step;
    g.box(scanX - 1, top + 5, step, 101, { stroke: c.text, radius: 1 });
    g.arrow(left, 177, left + gridWidth, 177, c.weak);
    g.label('Time', left, 193, { size: 10 });
    const estimates = [
      ['Distillate', `${(data.distillate * 100).toFixed(1)}% MeOH`],
      ['Bottoms', `${(data.bottoms * 100).toFixed(2)}% MeOH`],
      ['Temperature', '10 zones'],
    ];
    estimates.forEach(([label, value], index) => {
      const py = top + 49 * index;
      g.path([[outputX, py], [right, py]], { stroke: c.line });
      g.label(label, outputX, py + 13, { size: 10 });
      g.label(ready > .14 + index * .22 ? value : '—', outputX, py + 31, { color: c.cool, strong: true, size: 12 });
    });
    g.path([[scanX + step / 2, 150], [scanX + step / 2, 162], [outputX - 12, 162], [outputX - 12, 101], [outputX - 4, 101]], { stroke: c.cool, alpha: .2 + .6 * ready, dash: [2, 4] });
    g.dot(outputX - 5, 101, 3.2 * ready, c.cool);
    g.dot(left + 3, 222, 3, c.accent);
    g.label('Below input mean', left + 12, 222, { size: 10 });
    g.dot(left + 110, 222, 3, c.warm);
    g.label('Above input mean', left + 119, 222, { size: 10 });
  }

  const squaredResidual = massFraction => {
    const { temperature, pressure } = data.pressureExample;
    const methanolMoles = massFraction / 32.04;
    const fraction = methanolMoles / (methanolMoles + (1 - massFraction) / 18.015);
    const methanol = 10 ** (8.08097 - 1582.271 / (temperature + 239.726)) / 750.061683;
    const water = 10 ** (8.07131 - 1730.630 / (temperature + 233.426)) / 750.061683;
    const calculated = fraction * Math.exp(.62 * (1 - fraction) ** 2) * methanol
      + (1 - fraction) * Math.exp(.62 * fraction ** 2) * water;
    return ((calculated - pressure) / pressure) ** 2;
  };

  function pressure(g, c, w, p) {
    const left = 43;
    const right = w - 18;
    const bottom = 158;
    const x = fraction => mix(left, right, (fraction - .50) / .43);
    const y = loss => mix(bottom, 40, loss / .05);
    const trial = mix(.55, data.distillate, reveal(p, .2, .83));
    const curve = Array.from({ length: 72 }, (_, index) => {
      const fraction = mix(.50, .93, index / 71);
      return [x(fraction), y(squaredResidual(fraction))];
    });
    for (const value of [0, .02, .04]) {
      g.path([[left, y(value)], [right, y(value)]], { stroke: c.line });
      g.label(value.toFixed(2), left - 7, y(value), { align: 'right', size: 10 });
    }
    g.path(curve, { stroke: c.accent, width: 2 });
    const marker = [x(trial), y(squaredResidual(trial))];
    g.path([marker, [marker[0], bottom]], { stroke: c.warm, dash: [3, 4] });
    g.dot(...marker, 8, c.warm, .16);
    g.dot(...marker, 3.8, c.warm);
    g.label('Squared pressure error', left, 23, { strong: true });
    for (const value of [.55, .70, .85]) g.label(`${Math.round(value * 100)}%`, x(value), 174, { align: 'center', size: 10 });
    g.label('Predicted methanol by mass', (left + right) / 2, 193, { align: 'center', size: 11 });
    g.label(`${(trial * 100).toFixed(1)}% MeOH`, left, 222, { color: c.warm, strong: true, size: 12 });
    const loss = squaredResidual(trial);
    g.label(`Loss ${loss > .001 ? loss.toFixed(4) : loss.toExponential(1)}`, right, 222, { align: 'right', color: c.accent, size: 11 });
  }

  function training(g, c, w, p) {
    const left = 10 + w * .055;
    const middle = w * .44;
    const right = w * .79;
    const nodeW = Math.min(116, w * .25);
    const netW = Math.min(76, w * .17);
    const midY = 109;
    const finish = reveal(p, .59, .95);
    function node(cx, y, width, title, color, amount) {
      g.box(cx - width / 2, y - 18, width, 36, { fill: color, alpha: .06 + amount * .12, radius: 5 });
      g.box(cx - width / 2, y - 18, width, 36, { stroke: c.line, radius: 5 });
      g.label(title, cx, y, { align: 'center', color, strong: true, size: w < 330 ? 10 : 11 });
    }
    const net = left + netW / 2;
    node(net, midY, netW, 'GRU', c.text, finish);
    node(middle, midY, nodeW, 'Predictions', c.accent, reveal(p, .06, .35));
    const link = [left + netW, middle - nodeW / 2];
    g.arrow(link[0], midY, link[1], midY, c.accent);
    g.dot(mix(...link, reveal(p, .02, .31)), midY, 3, c.accent);
    const splitter = mix(middle, right, .50);
    for (const [y, label, color] of [[66, 'Data fit', c.cool], [152, 'Physics loss', c.warm]]) {
      const splitFrom = middle + nodeW / 2;
      const splitTo = right - nodeW / 2;
      g.path([[splitFrom, midY], [splitter, midY], [splitter, y], [splitTo, y]], { stroke: color, alpha: .7 });
      node(right, y, nodeW, label, color, reveal(p, .31, .59));
      const progress = reveal(p, .31, .59);
      if (progress > 0 && progress < 1) {
        const py = mix(midY, y, clamp((progress - .17) / .61));
        const px = py === y ? mix(splitter, splitTo, clamp((progress - .78) / .22)) : mix(splitFrom, splitter, clamp(progress / .17));
        g.dot(px, py, 3, color);
      }
    }
    const elbow = w - 11;
    g.path([[right + nodeW / 2, 66], [elbow, 66], [elbow, 210], [net, 210], [net, midY + 18]], { stroke: c.warm, alpha: .35 + .65 * finish, dash: [4, 3] });
    g.path([[right + nodeW / 2, 152], [elbow, 152]], { stroke: c.warm, alpha: .6 });
    g.dot(mix(elbow, net, finish), 210, 3.2, c.warm, finish);
    g.label('Forward pass', (net + middle) / 2, 32, { align: 'center', color: c.accent, size: 11 });
    g.label('Gradient updates weights', (net + elbow) / 2, 229, { align: 'center', color: c.warm, size: 11 });
  }

  const diagrams = { tower, forecast, filter, stage, equilibrium, sensor, pressure, training };

  for (const figure of document.querySelectorAll('[data-animation]')) {
    const canvas = figure.querySelector('canvas');
    const button = figure.querySelector('button');
    const title = figure.querySelector('strong').textContent.toLowerCase();
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    const draw = diagrams[figure.dataset.animation];
    const duration = figure.dataset.animation === 'forecast' ? 5200 : 4400;
    let colors = palette();
    let frame;
    let progress = motion.matches ? 1 : 0;
    let status = 'ready';
    let seen = false;
    let width;
    let height;

    function paint() {
      ctx.clearRect(0, 0, width, height);
      draw(painter(ctx, colors), colors, width, progress);
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(2, devicePixelRatio || 1);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      paint();
    }

    function updateButton() {
      const [text, glyph] = { ready: ['Play', '▷'], playing: ['Pause', 'Ⅱ'], paused: ['Resume', '▷'], finished: ['Replay', '↻'] }[status];
      button.textContent = `${glyph} ${text}`;
      button.setAttribute('aria-label', `${text} ${title}`);
    }

    function stop(nextStatus) {
      cancelAnimationFrame(frame);
      status = nextStatus;
      updateButton();
    }

    function play() {
      seen = true;
      if (progress === 1) progress = 0;
      status = 'playing';
      updateButton();
      const started = performance.now() - progress * duration;
      function tick(now) {
        progress = clamp((now - started) / duration);
        paint();
        if (progress < 1) frame = requestAnimationFrame(tick);
        else stop('finished');
      }
      frame = requestAnimationFrame(tick);
    }

    canvas.hidden = false;
    button.hidden = false;
    if (motion.matches) status = 'finished';
    updateButton();
    resize();

    button.addEventListener('click', () => status === 'playing' ? stop('paused') : play());
    new ResizeObserver(resize).observe(canvas);
    new MutationObserver(() => {
      colors = palette();
      paint();
    }).observe(document.documentElement, { attributeFilter: ['data-theme'] });
    motion.addEventListener('change', () => {
      if (motion.matches) {
        stop('finished');
        progress = 1;
        paint();
      }
    });
    new IntersectionObserver(([entry]) => {
      if (!seen && !motion.matches && entry.intersectionRatio >= .4) play();
      if (entry.intersectionRatio === 0 && status === 'playing') {
        progress = 1;
        stop('finished');
        paint();
      }
    }, { threshold: [0, .4] }).observe(figure);
  }
})();
