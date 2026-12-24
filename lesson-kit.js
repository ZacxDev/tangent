/*
 * lesson-kit.js — reusable, data-parameterised hands-on pieces for the teach-first lessons.
 * Schema for each type: the "Interactives" section of lesson-data.js.
 *
 * Each type registers { init(config), html(config, state), wire(root, config, state, update),
 * complete(config, state) } into LESSON_KIT. lesson-engine.js owns the per-lesson state store
 * and calls these. `update({ full })` re-renders: by default only the live region (so a range
 * slider being dragged keeps focus), or the whole screen with { full: true }; it returns the
 * (possibly re-created) activity root so callers can move focus inside the fresh DOM.
 *
 * Depends at call time on app.js's escapeHTML and lesson-engine.js's md().
 */

const LESSON_KIT = {};

/* ---------- shared pieces ---------- */

function kitFormat(value, format, decimals) {
  if (!Number.isFinite(value)) return '—';
  const fixed = (v, d) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const sign = value < 0 ? '−' : '';
  const abs = Math.abs(value);
  switch (format) {
    case 'money': return `${sign}$${fixed(abs, decimals ?? 0)}`;
    case 'percent': return `${sign}${fixed(abs, decimals ?? 0)}%`;
    case 'x': return `${sign}${fixed(abs, decimals ?? 1)}×`;
    case 'years': return `${sign}${fixed(abs, decimals ?? 0)} year${abs === 1 ? '' : 's'}`;
    default: return `${sign}${fixed(abs, decimals ?? 0)}`;
  }
}

function kitLocked(config, state) {
  return Boolean(config.predict) && state.predicted == null;
}

function kitPredictHTML(config, state) {
  if (!config.predict) return '';
  const chosen = state.predicted;
  return `<div class="lesson-predict kit-predict" data-testid="kit-predict"><p class="eyebrow">FIRST, GUESS · NOT SCORED</p>
    <p class="mc-prompt" id="kit-predict-prompt">${md(config.predict.prompt)}</p>
    <div class="mc-options" role="group" aria-labelledby="kit-predict-prompt">${config.predict.options.map((option, index) => `<button type="button" class="mc-option ${chosen === index ? 'is-chosen' : ''}" data-kit-predict="${index}" ${chosen != null ? 'disabled' : ''}><span class="mc-mark" aria-hidden="true">${chosen === index ? '•' : String.fromCharCode(65 + index)}</span><span class="mc-text">${md(option)}</span></button>`).join('')}</div>
    ${chosen == null ? '<p class="tutor-footnote">Make a guess to unlock the controls.</p>' : ''}</div>`;
}

function kitDoneHTML(config, state, lead = '') {
  const guess = config.predict && state.predicted != null
    ? `<p class="kit-guess">You guessed: <strong>${md(config.predict.options[state.predicted])}</strong></p>`
    : '';
  return `<div class="activity-done" data-testid="activity-done">${lead}${guess}<p>${md(config.observe)}</p></div>`;
}

function kitFrame(type, config, state, body, live) {
  return `<div class="activity kit kit-${type}" data-testid="activity-${type}">
    <p class="activity-prompt">${md(config.prompt)}</p>
    ${config.note ? `<p class="tutor-footnote">${md(config.note)}</p>` : ''}
    ${kitPredictHTML(config, state)}
    ${body}
    <div class="activity-live" aria-live="polite" data-kit-live>${live}</div>
  </div>`;
}

function kitWirePredict(root, config, state, update) {
  root.querySelectorAll('[data-kit-predict]').forEach(button => button.addEventListener('click', () => {
    state.predicted = Number(button.dataset.kitPredict);
    const fresh = update({ full: true });
    fresh?.querySelector('[data-kit-control]:not([disabled])')?.focus();
  }));
}

/* ---------- simulator: sliders → formula → outputs (+ optional bar chart) ---------- */

function simKey(config, values) {
  return config.inputs.map(input => values[input.id]).join('|');
}

function simGoalMet(config, state) {
  const goal = config.goal;
  if (goal.explore != null) return state.visited.length >= goal.explore;
  const value = config.compute({ ...state.values })[goal.output];
  if (goal.atLeast != null && !(value >= goal.atLeast)) return false;
  if (goal.atMost != null && !(value <= goal.atMost)) return false;
  return true;
}

// Bar chart of one output (number[]). The value axis always includes 0, so it spans
// [lo, hi] = [min(0, …series), max(0, …series)]: a positive bar rises from the zero baseline, a
// negative one hangs below it, and every bar's length is |value| / (hi − lo) of the plot height.
// Geometry is in % of the plot (top/height), so the rendered bars are exactly the computed ones.
function simChartGeometry(series) {
  const lo = Math.min(0, ...series);
  let hi = Math.max(0, ...series);
  if (hi === lo) hi = lo + 1; // all zeros: an empty plot with the baseline at the bottom
  const span = hi - lo;
  return {
    lo, hi,
    zero: hi / span * 100,
    bars: series.map(v => ({ value: v, dir: v < 0 ? 'down' : 'up', top: (hi - Math.max(v, 0)) / span * 100, height: Math.abs(v) / span * 100 })),
  };
}

function simChartHTML(config, state, result) {
  const series = (result[config.chart.output] || []).map(Number);
  const labels = config.chart.labels ? config.chart.labels({ ...state.values }) : series.map((_, i) => String(i));
  const fmt = config.outputs.find(output => output.id === config.chart.output) || {};
  const f = v => kitFormat(v, fmt.format, fmt.decimals);
  const g = simChartGeometry(series);
  const hasNeg = series.some(v => v < 0);
  const ticks = [[g.hi, 0, 'max'], [0, g.zero, 'zero'], [g.lo, 100, 'min']]
    .filter(([value, , kind]) => kind === 'zero' || value !== 0);
  // The ticks are absolutely placed, so an invisible copy of the widest one sizes the axis column.
  const widest = ticks.map(([value]) => f(value)).sort((x, y) => y.length - x.length)[0];
  const axis = `<div class="kit-chart-axis" aria-hidden="true"><span class="kit-chart-axis-sizer">${widest}</span>${ticks.map(([value, at, kind]) => `<span class="kit-chart-tick" data-tick="${kind}" style="top:${at}%">${f(value)}</span>`).join('')}</div>`;
  const summary = `${config.chart.label}: ${series.map((v, i) => `${labels[i]}: ${f(v)}`).join(', ')}.${hasNeg ? ` Scale from ${f(g.lo)} to ${f(g.hi)}; bars below the zero line are negative.` : ''}`;
  const bars = g.bars.map((bar, i) => `<span class="kit-chart-col"><span class="kit-chart-bar ${bar.dir === 'down' ? 'is-neg' : 'is-pos'}" data-value="${bar.value}" data-dir="${bar.dir}" style="top:${bar.top}%;height:${bar.height}%"></span><span class="kit-chart-label">${escapeHTML(labels[i])}</span></span>`).join('');
  return `<figure class="kit-chart" data-testid="sim-chart" data-lo="${g.lo}" data-hi="${g.hi}"><div class="kit-chart-plot">${axis}<div class="kit-chart-bars" role="img" aria-label="${escapeHTML(summary)}"><span class="kit-chart-zero" data-testid="sim-chart-zero" style="top:${g.zero}%"></span>${bars}</div></div><figcaption>${escapeHTML(config.chart.label)}</figcaption></figure>`;
}

function simLiveHTML(config, state) {
  const result = config.compute({ ...state.values });
  const outputs = config.outputs.filter(output => output.id !== config.chart?.output).map(output => {
    const value = result[output.id];
    const bar = output.max ? `<span class="kit-bar" aria-hidden="true"><span style="width:${Math.max(0, Math.min(100, value / output.max * 100))}%"></span></span>` : '';
    return `<div class="kit-output" data-testid="sim-out-${escapeHTML(output.id)}" data-value="${Number.isFinite(value) ? value : ''}"><span>${escapeHTML(output.label)}</span><strong>${kitFormat(value, output.format, output.decimals)}</strong>${bar}</div>`;
  }).join('');
  const chart = config.chart ? simChartHTML(config, state, result) : '';
  const goal = config.goal;
  const met = simGoalMet(config, state);
  let status = '';
  if (!met) {
    if (goal.explore != null) status = `<p class="tutor-footnote" data-testid="sim-progress">Settings tried: ${state.visited.length} of ${goal.explore}.</p>`;
    else {
      const out = config.outputs.find(output => output.id === goal.output);
      const target = [goal.atLeast != null ? `at least ${kitFormat(goal.atLeast, out.format, out.decimals)}` : '', goal.atMost != null ? `at most ${kitFormat(goal.atMost, out.format, out.decimals)}` : ''].filter(Boolean).join(' and ');
      status = `<p class="tutor-footnote" data-testid="sim-progress">Goal: get “${escapeHTML(out.label)}” to ${target}.</p>`;
    }
  }
  return `<div class="kit-outputs">${outputs}</div>${chart}${status}${met ? kitDoneHTML(config, state) : ''}`;
}

LESSON_KIT.simulator = {
  init(config) {
    const values = Object.fromEntries(config.inputs.map(input => [input.id, input.value]));
    return { values, visited: [], predicted: null, met: false };
  },
  html(config, state) {
    const locked = kitLocked(config, state);
    const inputs = config.inputs.map(input => {
      const value = state.values[input.id];
      return `<div class="kit-input"><label for="sim-${escapeHTML(input.id)}">${escapeHTML(input.label)} <output data-testid="sim-in-${escapeHTML(input.id)}" for="sim-${escapeHTML(input.id)}">${kitFormat(value, input.format, input.decimals)}${input.unit ? ` ${escapeHTML(input.unit)}` : ''}</output></label>
        <input type="range" id="sim-${escapeHTML(input.id)}" data-kit-control data-sim-input="${escapeHTML(input.id)}" min="${input.min}" max="${input.max}" step="${input.step}" value="${value}" ${locked ? 'disabled' : ''} /></div>`;
    }).join('');
    return kitFrame('simulator', config, state, `<div class="kit-inputs">${inputs}</div>`, simLiveHTML(config, state));
  },
  wire(root, config, state, update) {
    kitWirePredict(root, config, state, update);
    root.querySelectorAll('[data-sim-input]').forEach(element => element.addEventListener('input', () => {
      const input = config.inputs.find(item => item.id === element.dataset.simInput);
      state.values[input.id] = Number(element.value);
      const key = simKey(config, state.values);
      if (key !== simKey(config, LESSON_KIT.simulator.init(config).values) && !state.visited.includes(key)) state.visited.push(key);
      const label = root.querySelector(`[data-testid="sim-in-${input.id}"]`);
      if (label) label.textContent = `${kitFormat(state.values[input.id], input.format, input.decimals)}${input.unit ? ` ${input.unit}` : ''}`;
      if (simGoalMet(config, state)) state.met = true;
      update();
    }));
  },
  // Once met, stays met: dragging past the target afterwards shouldn't re-lock "Continue".
  complete(config, state) {
    return state.met || simGoalMet(config, state);
  },
  live(config, state) {
    return simLiveHTML(config, state);
  },
};

/* ---------- sorter: classify items into buckets, one at a time ---------- */

function sorterCurrent(config, state) {
  return config.items.find(item => !state.placed[item.id]) || null;
}

LESSON_KIT.sorter = {
  init() {
    return { placed: {}, misses: {}, last: null, predicted: null };
  },
  html(config, state) {
    const locked = kitLocked(config, state);
    const current = sorterCurrent(config, state);
    const sortedCount = Object.keys(state.placed).length;
    const card = current
      ? `<div class="kit-sort-card" data-testid="sort-current" data-item="${escapeHTML(current.id)}"><span class="tutor-kicker">ITEM ${sortedCount + 1} OF ${config.items.length}</span><p>${md(current.text)}</p>
          <div class="activity-moves" role="group" aria-label="Choose where this belongs">${config.buckets.map(bucket => `<button type="button" class="button button-quiet" data-kit-control data-sort-bucket="${escapeHTML(bucket.id)}" ${locked ? 'disabled' : ''}>${escapeHTML(bucket.label)}</button>`).join('')}</div></div>`
      : '';
    const columns = `<div class="kit-buckets">${config.buckets.map(bucket => `<div class="kit-bucket" data-testid="bucket-${escapeHTML(bucket.id)}"><span class="kit-bucket-label">${escapeHTML(bucket.label)}</span><ul>${config.items.filter(item => state.placed[item.id] === bucket.id).map(item => `<li data-sorted="${escapeHTML(item.id)}">${md(item.text)}</li>`).join('')}</ul></div>`).join('')}</div>`;
    let live = '';
    if (state.last) {
      const item = config.items.find(entry => entry.id === state.last.item);
      const bucket = config.buckets.find(entry => entry.id === state.last.bucket);
      live = state.last.correct
        ? `<p class="kit-feedback is-correct" data-testid="sort-feedback">✓ <strong>${escapeHTML(bucket.label)}</strong> is right. ${md(item.why)}</p>`
        : `<p class="kit-feedback is-wrong" data-testid="sort-feedback">✗ Not “${escapeHTML(bucket.label)}”. ${md(item.why)} Try again.</p>`;
    }
    if (!current) live += kitDoneHTML(config, state, `<p><strong>All ${config.items.length} sorted.</strong></p>`);
    return kitFrame('sorter', config, state, `${card}${columns}`, live);
  },
  wire(root, config, state, update) {
    kitWirePredict(root, config, state, update);
    root.querySelectorAll('[data-sort-bucket]').forEach(button => button.addEventListener('click', () => {
      const item = sorterCurrent(config, state);
      if (!item) return;
      const correct = button.dataset.sortBucket === item.bucket;
      state.last = { item: item.id, bucket: button.dataset.sortBucket, correct };
      if (correct) state.placed[item.id] = item.bucket;
      else state.misses[item.id] = (state.misses[item.id] || 0) + 1;
      const fresh = update({ full: true });
      (fresh?.querySelector('[data-sort-bucket]') || document.querySelector('#lesson-next'))?.focus();
    }));
  },
  complete(config, state) {
    return config.items.every(item => state.placed[item.id] === item.bucket);
  },
};

/* ---------- stepper: branching decision tree ---------- */

LESSON_KIT.stepper = {
  init(config) {
    return { node: config.start, trail: [], endings: [], predicted: null };
  },
  html(config, state) {
    const locked = kitLocked(config, state);
    const node = config.nodes[state.node];
    const isEnd = !node.choices?.length;
    const need = config.minEndings || 1;
    const trail = state.trail.length
      ? `<ol class="kit-trail" data-testid="step-trail">${state.trail.map(step => `<li><span>${md(config.nodes[step.node].text)}</span> <strong>→ ${escapeHTML(step.label)}</strong></li>`).join('')}</ol>`
      : '';
    const choices = isEnd
      ? `<div class="activity-moves"><button type="button" class="button button-quiet" data-kit-control data-step-restart>↺ Start again${state.endings.length < need ? ' and try another path' : ''}</button></div>`
      : `<div class="activity-moves" role="group" aria-label="Choose">${node.choices.map((choice, index) => `<button type="button" class="button button-quiet" data-kit-control data-step-choice="${index}" ${locked ? 'disabled' : ''}>${escapeHTML(choice.label)}</button>`).join('')}</div>`;
    const body = `${trail}<div class="kit-step ${isEnd ? 'is-ending' : ''}" data-testid="step-node" data-node="${escapeHTML(state.node)}">${isEnd ? '<span class="tutor-kicker">ONE POSSIBLE ENDING</span>' : ''}<p>${md(node.text)}</p></div>${choices}`;
    const count = `<p class="tutor-footnote" data-testid="step-count">Endings reached: ${state.endings.length} of ${need}${need > 1 ? ' needed' : ''}.</p>`;
    const done = state.endings.length >= need ? kitDoneHTML(config, state) : '';
    return kitFrame('stepper', config, state, body, `${count}${done}`);
  },
  wire(root, config, state, update) {
    kitWirePredict(root, config, state, update);
    root.querySelectorAll('[data-step-choice]').forEach(button => button.addEventListener('click', () => {
      const choice = config.nodes[state.node].choices[Number(button.dataset.stepChoice)];
      state.trail.push({ node: state.node, label: choice.label });
      state.node = choice.to;
      if (!config.nodes[state.node].choices?.length && !state.endings.includes(state.node)) state.endings.push(state.node);
      const fresh = update({ full: true });
      fresh?.querySelector('[data-step-choice], [data-step-restart]')?.focus();
    }));
    root.querySelector('[data-step-restart]')?.addEventListener('click', () => {
      state.node = config.start;
      state.trail = [];
      const fresh = update({ full: true });
      fresh?.querySelector('[data-step-choice]')?.focus();
    });
  },
  complete(config, state) {
    return state.endings.length >= (config.minEndings || 1);
  },
};

/* ---------- compare: toggle between scenarios ---------- */

LESSON_KIT.compare = {
  init() {
    return { selected: null, seen: [], predicted: null };
  },
  html(config, state) {
    const locked = kitLocked(config, state);
    const allSeen = config.scenarios.every(scenario => state.seen.includes(scenario.id));
    const differs = fact => new Set(config.scenarios.map(scenario => scenario.values[fact.id])).size > 1;
    const toggles = `<div class="activity-moves kit-toggles" role="group" aria-label="Choose a scenario">${config.scenarios.map(scenario => `<button type="button" class="button button-quiet ${state.selected === scenario.id ? 'is-active' : ''}" data-kit-control data-compare="${escapeHTML(scenario.id)}" aria-pressed="${state.selected === scenario.id}" ${locked ? 'disabled' : ''}>${escapeHTML(scenario.label)}${state.seen.includes(scenario.id) ? ' ✓' : ''}</button>`).join('')}</div>`;
    let table = '';
    if (allSeen) {
      table = `<div class="table-scroll"><table class="kit-compare-table" data-testid="compare-table"><thead><tr><th scope="col"></th>${config.scenarios.map(scenario => `<th scope="col" class="${state.selected === scenario.id ? 'is-active' : ''}">${escapeHTML(scenario.label)}</th>`).join('')}</tr></thead><tbody>${config.facts.map(fact => `<tr class="${differs(fact) ? 'is-different' : ''}" data-fact="${escapeHTML(fact.id)}"><th scope="row">${escapeHTML(fact.label)}${differs(fact) ? ' <span class="kit-diff">changes</span>' : ''}</th>${config.scenarios.map(scenario => `<td>${md(scenario.values[fact.id])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    } else if (state.selected) {
      const scenario = config.scenarios.find(item => item.id === state.selected);
      table = `<dl class="kit-facts" data-testid="compare-facts" data-scenario="${escapeHTML(scenario.id)}">${config.facts.map(fact => `<div class="${differs(fact) ? 'is-different' : ''}" data-fact="${escapeHTML(fact.id)}"><dt>${escapeHTML(fact.label)}</dt><dd>${md(scenario.values[fact.id])}</dd></div>`).join('')}</dl>`;
    }
    const left = config.scenarios.length - state.seen.length;
    const live = allSeen
      ? kitDoneHTML(config, state, '<p><strong>Side by side.</strong> Rows marked “changes” are the ones that differ.</p>')
      : `<p class="tutor-footnote" data-testid="compare-progress">${state.selected ? `${left} more to view.` : 'Pick a scenario to see it.'}</p>`;
    return kitFrame('compare', config, state, `${toggles}${table}`, live);
  },
  wire(root, config, state, update) {
    kitWirePredict(root, config, state, update);
    root.querySelectorAll('[data-compare]').forEach(button => button.addEventListener('click', () => {
      state.selected = button.dataset.compare;
      if (!state.seen.includes(state.selected)) state.seen.push(state.selected);
      const fresh = update({ full: true });
      fresh?.querySelector(`[data-compare="${state.selected}"]`)?.focus();
    }));
  },
  complete(config, state) {
    return config.scenarios.every(scenario => state.seen.includes(scenario.id));
  },
};

/* ---------- sampler: repeat a chance event, watch frequencies settle ---------- */

function samplerNext(state) {
  // mulberry32: small, seedable, so a lesson's "random" run is reproducible.
  state.rng = (state.rng + 0x6D2B79F5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

LESSON_KIT.sampler = {
  init(config) {
    return { counts: config.outcomes.map(() => 0), total: 0, rng: config.seed >>> 0, lastBatch: 0, predicted: null };
  },
  draw(config, state, n) {
    const weights = config.outcomes.map(outcome => outcome.weight);
    const sum = weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < n; i += 1) {
      let r = samplerNext(state) * sum;
      let pick = 0;
      while (pick < weights.length - 1 && r >= weights[pick]) { r -= weights[pick]; pick += 1; }
      state.counts[pick] += 1;
    }
    state.total += n;
    state.lastBatch = n;
  },
  html(config, state) {
    const locked = kitLocked(config, state);
    const sum = config.outcomes.reduce((a, outcome) => a + outcome.weight, 0);
    const rows = config.outcomes.map((outcome, index) => {
      const expected = outcome.weight / sum * 100;
      const observed = state.total ? state.counts[index] / state.total * 100 : 0;
      return `<tr data-testid="sample-row-${index}" data-count="${state.counts[index]}"><th scope="row">${escapeHTML(outcome.label)}</th><td>${state.counts[index]}</td><td><span class="kit-bar" aria-hidden="true"><span style="width:${observed}%"></span><i style="left:${expected}%"></i></span>${state.total ? kitFormat(observed, 'percent', 1) : '—'}</td><td>${kitFormat(expected, 'percent', 1)}</td></tr>`;
    }).join('');
    const table = `<div class="table-scroll"><table class="kit-sample-table" data-testid="sample-table"><thead><tr><th scope="col">Outcome</th><th scope="col">Count</th><th scope="col">Observed share</th><th scope="col">Expected share</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    const buttons = `<div class="activity-moves">${config.batches.map(n => `<button type="button" class="button button-quiet" data-kit-control data-sample="${n}" ${locked ? 'disabled' : ''}>${escapeHTML(config.trialLabel)} ×${n}</button>`).join('')}</div>`;
    const live = `<p class="tutor-footnote" data-testid="sample-total">Total so far: ${state.total} (aim for at least ${config.target}).${state.lastBatch ? ` Last batch: ${state.lastBatch}.` : ''}</p>${state.total >= config.target ? kitDoneHTML(config, state) : ''}`;
    return kitFrame('sampler', config, state, `${buttons}${table}`, live);
  },
  wire(root, config, state, update) {
    kitWirePredict(root, config, state, update);
    root.querySelectorAll('[data-sample]').forEach(button => button.addEventListener('click', () => {
      LESSON_KIT.sampler.draw(config, state, Number(button.dataset.sample));
      const fresh = update({ full: true });
      fresh?.querySelector(`[data-sample="${button.dataset.sample}"]`)?.focus();
    }));
  },
  complete(config, state) {
    return state.total >= config.target;
  },
};
