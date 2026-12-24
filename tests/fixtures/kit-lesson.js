// Test fixture: one lesson exercising every interactive-kit type with literal, hand-computed
// expectations. tests/e2e_lessons.py serves it IN PLACE OF lessons/<FIXTURE_SLUG>.js via
// Playwright request routing, so kit behaviour is tested independently of authored content.
// Each concept is minimal; only the activities matter here.
(function () {
  const slug = 'probability';
  const mc = tag => ({
    prompt: `Fixture question ${tag}?`,
    options: [
      { text: `Right ${tag}`, correct: true, feedback: `Right ${tag}.` },
      { text: `Wrong ${tag} one`, misconception: 'Fixture trap A', feedback: `Wrong ${tag} A.` },
      { text: `Wrong ${tag} two`, misconception: 'Fixture trap B', feedback: `Wrong ${tag} B.` },
    ],
  });
  const concept = (id, activity) => ({
    id, title: `Fixture ${id}`, takeaway: `Takeaway ${id}.`, hook: `Hook ${id}.`,
    activity: { id: activity, placement: 'before-explain' },
    explain: [`Explain ${id}.`], example: { title: `Example ${id}`, steps: [{ text: `Step one ${id}.` }, { text: `Step two ${id}.` }] },
    check: mc(`${id} check`), retry: mc(`${id} retry`),
  });
  window.lessonData[slug] = {
    title: 'Kit fixture', minutes: 1,
    scenario: { name: 'Fixture', setup: 'Fixture setup.' },
    interactives: {
      grow: {
        type: 'simulator',
        prompt: 'Grow $1,000.',
        predict: { prompt: 'Guess?', options: ['Low', 'High'] },
        inputs: [
          { id: 'rate', label: 'Rate', min: 0, max: 10, step: 1, value: 0, unit: '% a year' },
          { id: 'years', label: 'Years', min: 0, max: 30, step: 5, value: 10, format: 'number' },
        ],
        outputs: [
          { id: 'final', label: 'Final balance', format: 'money', max: 20000 },
          { id: 'growth', label: 'Growth multiple', format: 'x', decimals: 2 },
          { id: 'series', label: 'Balance by year', format: 'money' },
        ],
        compute: ({ rate, years }) => {
          const final = 1000 * (1 + rate / 100) ** years;
          return { final, growth: final / 1000, series: Array.from({ length: years + 1 }, (_, y) => 1000 * (1 + rate / 100) ** y) };
        },
        chart: { output: 'series', label: 'Balance each year', labels: ({ years }) => Array.from({ length: years + 1 }, (_, y) => String(y)) },
        goal: { output: 'final', atLeast: 2000 },
        solution: { rate: 8 },
        observe: 'Fixture simulator observe.',
      },
      // Mixed signs for the chart's zero baseline: at shift 0 the series is [2, −1, 0, −3, 0.5].
      swing: {
        type: 'simulator',
        prompt: 'Shift the changes.',
        inputs: [{ id: 'shift', label: 'Shift', min: 0, max: 3, step: 1, value: 0 }],
        outputs: [
          { id: 'sum', label: 'Sum of changes', decimals: 1 },
          { id: 'changes', label: 'Change by step', decimals: 1 },
        ],
        compute: ({ shift }) => {
          const changes = [2, -1, 0, -3, 0.5].map(v => v + shift);
          return { sum: changes.reduce((a, b) => a + b, 0), changes };
        },
        chart: { output: 'changes', label: 'Change at each step', labels: () => ['A', 'B', 'C', 'D', 'E'] },
        goal: { explore: 1 },
        observe: 'Fixture signed-chart observe.',
      },
      sort: {
        type: 'sorter',
        prompt: 'Sort them.',
        buckets: [{ id: 'fruit', label: 'Fruit' }, { id: 'veg', label: 'Vegetable' }],
        items: [
          { id: 'apple', text: 'Apple', bucket: 'fruit', why: 'Apples grow from flowers.' },
          { id: 'carrot', text: 'Carrot', bucket: 'veg', why: 'Carrots are roots.' },
          { id: 'pear', text: 'Pear', bucket: 'fruit', why: 'Pears grow from flowers.' },
        ],
        observe: 'Fixture sorter observe.',
      },
      tree: {
        type: 'stepper',
        prompt: 'Walk the tree.',
        start: 'root',
        minEndings: 2,
        nodes: {
          root: { text: 'Root node.', choices: [{ label: 'Go left', to: 'left' }, { label: 'Go right', to: 'right' }] },
          left: { text: 'Left ending.' },
          right: { text: 'Right middle.', choices: [{ label: 'Go on', to: 'far' }] },
          far: { text: 'Far ending.' },
        },
        observe: 'Fixture stepper observe.',
      },
      versus: {
        type: 'compare',
        prompt: 'Compare them.',
        facts: [{ id: 'colour', label: 'Colour' }, { id: 'size', label: 'Size' }],
        scenarios: [
          { id: 'a', label: 'Plan A', values: { colour: 'Red', size: 'Big' } },
          { id: 'b', label: 'Plan B', values: { colour: 'Red', size: 'Small' } },
        ],
        observe: 'Fixture compare observe.',
      },
      dice: {
        type: 'sampler',
        prompt: 'Roll it.',
        trialLabel: 'Roll',
        outcomes: [{ label: 'One', weight: 1 }, { label: 'Not one', weight: 3 }],
        batches: [10, 1000],
        target: 1000,
        seed: 7,
        observe: 'Fixture sampler observe.',
      },
      ipd: {
        type: 'payoff-matrix',
        players: ['You', 'Sam'],
        moves: ['Share', 'Keep'],
        payoffs: [[[3, 3], [0, 5]], [[5, 0], [1, 1]]],
        unit: 'points', note: 'Fixture matrix.', roundLabel: 'Round',
        opponentStrategy: 'tit-for-tat',
        opponentScript: [0, 0, 0, 0],
      },
    },
    concepts: [
      concept('fx-sim', 'grow'),
      concept('fx-sort', 'sort'),
      concept('fx-step', 'tree'),
      concept('fx-compare', 'versus'),
      concept('fx-sample', 'dice'),
      { ...concept('fx-tft', 'ipd'), activity: { id: 'ipd', mode: 'play', placement: 'before-explain' } },
      concept('fx-signed', 'swing'),
    ],
    transfer: { intro: 'Fixture transfer.', check: mc('transfer check'), retry: mc('transfer retry') },
    recap: 'Fixture recap.',
  };
}());
