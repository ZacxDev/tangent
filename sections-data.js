/*
 * sections-data.js: side sections. Material that belongs beside Tangent's library, not in it.
 *
 * A side section never joins app.js `topics`, so it adds nothing to the topic grid, the sidebar, the
 * search box, the trails, "Take me somewhere", the lesson count, the review reminder or the MCP tools
 * list_topics and search. It is reached from one line at the foot of the home page or by its address.
 *
 *   slug, title, description
 *   claims    path of its claims file: { schema: 1, claims: [...] }, written by the project that owns
 *             the claims (Amberstory: `npm run claims:export`). Never edit that file by hand.
 *   lessons   its lessons, in the same schema as lessons/<slug>.js, but stored under sections/<slug>/.
 *             `related` names ordinary topics. `claims` lists the claim ids the lesson rests on, and
 *             tests/sections-unit.mjs fails if one of them is no longer supported.
 *
 * Pure data: the browser, tools/export-study.mjs and the tests all run this file.
 */
window.sectionData = [
  {
    slug: 'amberstory',
    title: 'Amberstory field notes',
    description: 'The real history behind Amberstory, a settlement game: its materials, recipes, buildings and animals, and what came before what. Every note says how well the evidence supports it.',
    claims: 'sections/amberstory/claims.json',
    lessons: [
      {
        slug: 'everything-but-the-metal',
        title: 'Everything but the metal',
        category: 'History',
        collections: ['Amberstory field notes'],
        related: ['history-of-metallurgy', 'evolution-of-tools'],
        section: 'amberstory',
        report: 'sections/amberstory/everything-but-the-metal.md',
        claims: ['stone-hoe', 'flint-sickle', 'fitting', 'pine-resin', 'copper-smelting', 'tin-smelting', 'ground-stone-axes', 'hammerstones', 'flint-knapping', 'bronze-casting'],
      },
    ],
  },
];
