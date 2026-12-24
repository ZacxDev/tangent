// Lesson: economics-of-attention. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['economics-of-attention'] = {
  title: 'The economics of attention, through one free app',
  minutes: 11,
  scenario: {
    name: 'Lena’s free recipe app',
    setup: 'Lena, 38, runs Supper, a free recipe app paid for by ads. Her users are busy people who give dinner ideas about ten minutes an evening. Over a year of decisions, Lena will find out what she is really selling. Lena, Supper and every number here are made up.',
  },
  interactives: {
    budget: {
      type: 'simulator',
      prompt: 'A **toy model** of one user’s evening. Give every recipe in the feed at least a full minute (60 seconds) of attention.',
      predict: {
        prompt: 'Before you drag: if Lena doubles the recipes in the feed, how many recipes get a proper look?',
        options: ['More', 'About the same', 'Fewer'],
      },
      inputs: [
        { id: 'minutes', label: 'Minutes the user spends in the app', min: 5, max: 20, step: 5, value: 10 },
        { id: 'recipes', label: 'Recipes in the feed', min: 10, max: 100, step: 10, value: 100 },
      ],
      outputs: [
        { id: 'perRecipe', label: 'Seconds of attention per recipe', max: 120 },
        { id: 'properly', label: 'Recipes that get a proper look (60 s each)' },
      ],
      // Toy split: the user's minutes are shared evenly across the feed. Not a measured model.
      compute: values => ({
        perRecipe: Math.round(values.minutes * 60 / values.recipes),
        properly: Math.min(values.recipes, values.minutes),
      }),
      goal: { output: 'perRecipe', atLeast: 60 },
      solution: { minutes: 10, recipes: 10 },
      observe: 'Adding recipes never raised the number that got a proper look. Only the user’s minutes did, and those run out fast. The way to give each recipe real attention was to **show fewer**. That’s why filtering, not content, is the bottleneck.',
      note: 'A toy model. Real attention isn’t split evenly, and “a minute per recipe” is a made-up threshold.',
    },
    market: {
      type: 'sorter',
      prompt: 'Sort each item by who gives or gets it in Supper’s market.',
      buckets: [
        { id: 'ugive', label: 'Users give' },
        { id: 'uget', label: 'Users get' },
        { id: 'adv', label: 'Advertisers get' },
        { id: 'plat', label: 'The platform gets' },
      ],
      items: [
        { id: 'time', text: 'Ten minutes of an evening', bucket: 'ugive', why: 'Free in money, not in time. Attention is what users spend.' },
        { id: 'recipes', text: 'Dinner ideas at no money price', bucket: 'uget', why: 'The content is the users’ side of the deal.' },
        { id: 'reach', text: 'A chance to show pasta sauce to someone planning dinner', bucket: 'adv', why: 'Advertisers pay for access to likely customers.' },
        { id: 'data', text: 'Signals about which recipes they tap on', bucket: 'ugive', why: 'A service can cost data as well as time. Those signals can be used to target ads.' },
        { id: 'revenue', text: 'Payment for every batch of ads shown', bucket: 'plat', why: 'Ad revenue is how the platform turns attention into money.' },
        { id: 'discovery', text: 'A dish they’d never have found on their own', bucket: 'uget', why: 'Discovery is one of the real benefits economic models credit to free services.' },
      ],
      observe: '“Free” turned out to mean paid in time and data. Every side got something, but the money moved between advertisers and the platform, and none of these items measures whether users’ evenings were well spent.',
      note: 'Supper is invented; the market structure follows the OECD description in this topic’s report.',
    },
    loop: {
      type: 'simulator',
      prompt: 'A **toy model** of a feedback loop. Recipe A starts with 55 views, recipe B with 45. Each week 100 new views are shared out by the feed’s rule. Get A to at least **75%** of all views.',
      predict: {
        prompt: 'Before you drag: if the feed keeps favouring whatever is already popular, what happens to A’s share?',
        options: ['It stays about 55%', 'It grows', 'It evens out to 50%'],
      },
      inputs: [
        { id: 'favour', label: 'How strongly the feed favours already-popular recipes (0 = shows both equally)', min: 0, max: 3, step: 0.5, value: 1, format: 'number', decimals: 1 },
        { id: 'weeks', label: 'Weeks', min: 1, max: 30, step: 1, value: 1 },
      ],
      outputs: [
        { id: 'share', label: 'Recipe A’s share of all views', format: 'percent', max: 100 },
      ],
      // Each week, 100 views split in proportion to (past views)^favour. favour 1 keeps shares
      // steady, below 1 evens them out, above 1 snowballs the leader. A toy, not a fitted model.
      compute: values => {
        let a = 55;
        let b = 45;
        for (let week = 0; week < values.weeks; week += 1) {
          const wa = a ** values.favour;
          const wb = b ** values.favour;
          a += 100 * wa / (wa + wb);
          b += 100 * wb / (wa + wb);
        }
        return { share: Math.round(a / (a + b) * 100) };
      },
      goal: { output: 'share', atLeast: 75 },
      solution: { favour: 2, weeks: 20 },
      observe: 'When the feed strongly favoured popularity, A’s small head start snowballed into most of the views, though nothing about either recipe changed. At 0 the gap shrank instead. The snowball came from the **ranking rule**, not from scarcity alone.',
      note: 'Two made-up recipes and made-up numbers. Real feedback loops vary, and power-law patterns are not universal.',
    },
  },
  glossary: {
    'attention-economy': { term: 'Attention economy', def: 'A market in which platforms attract people’s attention by offering free services, such as social media or podcasts, and earn money by selling advertisers targeted access to it.', source: { label: 'Chen (2025), A Model of the Attention Economy', url: 'https://www.aeaweb.org/articles?id=10.1257%2Faer.20240651' } },
    'multi-sided-market': { term: 'Multi-sided market', def: 'A market where a platform brings together different groups, such as consumers, content providers and advertisers. Many ad-funded services work this way, with consumers paying no money price.', source: { label: 'OECD (2021), Competition in Digital Advertising Markets', url: 'https://www.oecd.org/content/dam/oecd/en/publications/reports/2021/10/competition-in-digital-advertising-markets_80dc7985/f2209674-en.pdf' } },
    'targeted-advertising': { term: 'Targeted ads', def: 'Ads chosen for a particular person using information about them. In behavioural advertising, people’s online behaviour is monitored and used to show them individually targeted ads.', source: { label: 'OECD (2021), Competition in Digital Advertising Markets', url: 'https://www.oecd.org/content/dam/oecd/en/publications/reports/2021/10/competition-in-digital-advertising-markets_80dc7985/f2209674-en.pdf' } },
    'ad-impression': { term: 'Ad impression', def: 'One showing of an ad. An impression is counted each time an ad appears, whether or not anyone notices it.', source: { label: 'Google Ads Help, Impressions', url: 'https://support.google.com/google-ads/answer/6320' } },
    'power-law': { term: 'Power law', def: 'A pattern in which a few items are vastly larger than most, with large but rare events in the long tail. Detecting one in real data is tricky, and some claimed power laws don’t hold up.', source: { label: 'Clauset, Shalizi & Newman (2009), Power-law distributions in empirical data', url: 'https://arxiv.org/abs/0706.1062' } },
  },
  concepts: [
    {
      id: 'ea-scarce',
      title: 'Information is cheap; attention isn’t',
      takeaway: 'Attention is scarce because time and processing capacity are limited. When information is abundant, filtering, not production, becomes the bottleneck.',
      hook: 'Lena’s first big move: she adds 2,000 new recipes. Downloads tick up, but the average user still spends about ten minutes a night in the app, and the top complaint becomes: “I can’t find anything.”',
      predict: {
        prompt: 'Quick guess (no score): why didn’t 2,000 more recipes mean more use?',
        options: ['The new recipes were bad', 'Users’ time didn’t grow with the content', 'Users needed more notifications'],
        reveal: 'Users still had about ten minutes. More recipes didn’t make more time; they made more things competing for the same ten minutes. That’s the core idea of the economics of attention.',
      },
      explain: [
        'Attention is **scarce** because people have limited time and capacity to notice and process information. Herbert Simon argued that information **consumes** the attention of whoever receives it.',
        'So in an information-rich world the bottleneck is **filtering**, not production. When publishing gets cheap but time doesn’t, deciding what people see becomes the valuable, contested job.',
        'The modern “[[attention economy]]” applies this to services that compete for people’s time and sell advertisers access to audiences.',
      ],
      analogy: 'Attention is like chairs at a dinner table. Cooking more dishes doesn’t add chairs; it just means more dishes go cold.',
      visual: { panel: 0, caption: 'One person, one spotlight: however much is on offer, attention is a single, limited beam.' },
      sources: [{ label: 'Simon (1971), Designing Organizations for an Information-Rich World', url: 'https://gwern.net/doc/design/1971-simon.pdf' }],
      example: {
        title: 'Lena’s ten minutes, by the numbers (illustrative)',
        steps: [
          { text: 'A user has about 10 minutes, and a recipe needs about a minute to be properly considered.' },
          { text: 'With 10 recipes in the feed, each can get a full minute. With 100, each gets about 6 seconds: a glance.' },
          { text: 'Either way, the user properly considers about 10 recipes. Adding recipes didn’t add attention; it spread the same attention thinner.' },
          { text: 'So the valuable work moves to choosing *which* recipes get seen. That’s filtering. Try it yourself.' },
        ],
      },
      activity: { id: 'budget' },
      check: {
        prompt: 'Lena’s investor says: “Add 10,000 more recipes and engagement will grow.” What’s the main flaw?',
        options: [
          { text: 'Users’ time doesn’t grow with the catalogue, so more recipes just compete for the same attention.', correct: true, feedback: 'Right. Information consumes attention. A bigger catalogue spreads a fixed amount of it thinner, which is why filtering matters more than volume.' },
          { text: '10,000 is too few to make a difference; it would take something closer to 100,000.', misconception: 'More content creates more attention', feedback: 'The size of the number isn’t the problem. Whatever the catalogue, users still bring roughly the same ten minutes.' },
          { text: 'There’s no flaw: more information on offer always draws more attention overall.', misconception: 'Information creates attention', feedback: 'Tempting, since bigger libraries feel more inviting. But time and processing capacity don’t expand with the supply. The 2,000-recipe launch showed exactly that.' },
          { text: 'The flaw is cost: writing recipes is the real bottleneck for an app like this.', misconception: 'Production is the bottleneck', feedback: 'Simon’s point is the reverse. When producing information is cheap, filtering becomes the bottleneck. Lena can add recipes easily; she can’t add user minutes.' },
        ],
      },
      retry: {
        prompt: 'What does Simon’s argument imply when information becomes abundant?',
        options: [
          { text: 'Attention grows scarcer relative to it, so filtering becomes the bottleneck.', correct: true, feedback: 'Yes. The scarce thing is no longer information but the capacity to notice and process it, so choosing what gets seen is where the value lies.' },
          { text: 'Attention grows to match the supply, so nothing much is lost as information piles up.', misconception: 'Attention expands with supply', feedback: 'Attention is limited by time and capacity. It doesn’t stretch to fit what’s on offer, which is why abundance makes it scarce.' },
          { text: 'Producing content becomes the bottleneck, so whoever writes the most gains power.', misconception: 'Production is the bottleneck', feedback: 'Cheap publishing is what makes information abundant. The bottleneck shifts to filtering: deciding which of it anyone sees.' },
          { text: 'People simply stop paying attention to anything at all.', misconception: 'Abundance kills attention entirely', feedback: 'Attention doesn’t vanish; it still gets allocated. The question becomes who and what decides where it goes.' },
        ],
      },
      trails: [
        {
          id: 'ea-scarce-simon',
          q: 'Who first described attention as the scarce resource?',
          a: 'A famous early statement is Herbert Simon’s, in 1971: what information consumes is the attention of its recipients, so “a wealth of information creates a poverty of attention”. The task, he argued, is to allocate that attention efficiently among an overabundance of information sources.',
          sources: [{ label: 'Simon (1971), Designing Organizations for an Information-Rich World', url: 'https://gwern.net/doc/design/1971-simon.pdf' }],
        },
        {
          id: 'ea-scarce-goldfish',
          q: 'Are attention spans really shorter than a goldfish’s?',
          a: 'That claim is shaky. The BBC traced the “eight seconds, less than a goldfish” figure to a 2015 Microsoft Canada report, which cited it from another source rather than its own research. And there is no evidence that goldfish have especially short attention spans or memories.',
          sources: [{ label: 'BBC News (2017), Busting the attention span myth', url: 'https://www.bbc.com/news/health-38896790' }],
        },
      ],
    },
    {
      id: 'ea-market',
      title: 'Free, but not free',
      takeaway: 'An ad-funded app is a multi-sided market: users get content, advertisers get access to audiences, the platform gets revenue. Free in money can still cost time and data.',
      hook: 'Supper costs users nothing, yet Lena’s revenue grows every quarter. A friend asks: “If nobody pays, who’s the customer, and what exactly is being sold?”',
      explain: [
        'Supper is a **[[multi-sided market]]**. Users get recipes; advertisers get access to likely customers; the platform gets ad revenue. A service can be **free in money** while costing users **time or data**.',
        'Economic models link platforms’ free services to attention, product discovery, [[targeted ads|targeted-advertising]] and revenue. Who ends up better off depends on the models’ assumptions.',
        'Meta reported 2025 [[ad impressions|ad-impression]] up 12% and average ad price up 9%, both driving revenue growth. Those count ads delivered and prices, not the quality or human cost of attention.',
      ],
      analogy: 'It’s like a free newspaper on a train platform. Readers pay nothing, but their few minutes of reading are exactly what the advertisers on every page have bought.',
      visual: { panel: 2, caption: 'A sea of screens and devices, every one a stream competing for the same small supply of attention.' },
      sources: [
        { label: 'OECD, Competition in Digital Advertising Markets', url: 'https://www.oecd.org/content/dam/oecd/en/publications/reports/2021/10/competition-in-digital-advertising-markets_80dc7985/f2209674-en.pdf' },
        { label: 'Chen (2025), A Model of the Attention Economy', url: 'https://www.aeaweb.org/articles?id=10.1257%2Faer.20240651' },
        { label: 'Meta 2025 Form 10-K', url: 'https://www.sec.gov/Archives/edgar/data/1326801/000162828026003942/meta-20251231.htm' },
      ],
      example: {
        title: 'Follow one evening through the market',
        steps: [
          { text: 'A user opens Supper and scrolls for ten minutes. She gives **time**, plus signals about what she taps on.' },
          { text: 'She gets dinner ideas, and maybe discovers a dish she’d never have found. That’s real value.' },
          { text: 'Between recipes she sees three ads. A pasta-sauce brand has paid to reach someone planning dinner.' },
          { text: 'Supper earns from those ads. The money flows mainly between advertisers and the platform; the user’s side is paid in recipes, and costs her time. Now sort it yourself.' },
        ],
      },
      activity: { id: 'market' },
      check: {
        prompt: 'What is Supper mainly selling to advertisers?',
        options: [
          { text: 'Access to an audience’s attention: likely customers who are planning meals.', correct: true, feedback: 'Right. Users get recipes; advertisers buy a chance to reach them. Attention is the thing being traded.' },
          { text: 'The recipes themselves, which advertisers license and then publish on their own sites.', misconception: 'The content is the product sold', feedback: 'Advertisers aren’t buying the recipes. The recipes draw users in; what advertisers pay for is access to those users.' },
          { text: 'Nothing at all, because the app is free and so there’s no real market involved.', misconception: 'Free means no market', feedback: 'Free in money isn’t the same as no market. Money flows from advertisers to the platform, in exchange for users’ attention.' },
          { text: 'Users’ money, collected through a small hidden fee on every recipe opened.', misconception: 'Users secretly pay in money', feedback: 'Users pay no money. They pay in time and data; the money comes from advertisers.' },
        ],
      },
      retry: {
        prompt: 'Meta reported 2025 ad impressions up 12% and average ad prices up 9%. What do those numbers measure?',
        options: [
          { text: 'How many ads were delivered and what they cost, not how valuable the attention was.', correct: true, feedback: 'Yes. They’re measures of ad delivery and price. Attention’s quality, and its human cost, aren’t in them.' },
          { text: 'How much people enjoyed the time they spent scrolling on the platform that year.', misconception: 'Revenue metrics measure user value', feedback: 'Impressions and prices describe the advertising side of the market. They say nothing direct about users’ enjoyment.' },
          { text: 'How many ads people consciously noticed, read and later remembered.', misconception: 'An impression = attention paid', feedback: 'An impression means an ad was delivered, not that anyone noticed or valued it. Delivery and attention aren’t the same.' },
          { text: 'Proof that every platform is designed only to maximise how long people stay.', misconception: 'One company’s numbers prove a universal aim', feedback: 'These are one company’s figures on ad delivery and price. They don’t prove that every service aims only to maximise screen time.' },
        ],
      },
      trails: [
        {
          id: 'ea-market-targeting',
          q: 'How does an app decide which ad to show me?',
          a: 'Often in real time. The OECD describes digital ads bought and sold in the fraction of a second it takes a page to load, frequently using behavioural targeting: monitoring what people do online to show individually targeted ads. Many “free” services are offered in exchange for access to that consumer data.',
          sources: [{ label: 'OECD (2021), Competition in Digital Advertising Markets', url: 'https://www.oecd.org/content/dam/oecd/en/publications/reports/2021/10/competition-in-digital-advertising-markets_80dc7985/f2209674-en.pdf' }],
        },
        {
          id: 'ea-market-pricing',
          q: 'Do advertisers pay for views or for clicks?',
          a: 'Either, depending on how they bid. With cost-per-thousand-impressions (CPM) bidding they pay per 1,000 showings; with cost-per-click (CPC) bidding they pay for each click. On Google’s Display Network, CPM bids are converted to *viewable* CPM, so advertisers pay only when ads can be seen.',
          sources: [{ label: 'Google Ads Help, Cost-per-thousand impressions (CPM)', url: 'https://support.google.com/google-ads/answer/6310' }, { label: 'Google Ads Help, Cost-per-click (CPC)', url: 'https://support.google.com/google-ads/answer/116495' }],
        },
      ],
    },
    {
      id: 'ea-metrics',
      title: 'What gets measured gets chased',
      takeaway: 'Metrics make attention legible but are only proxies. Rewarding a proxy shapes what gets made, and visibility can feed on itself.',
      hook: 'Lena switches Supper’s feed to rank recipes by predicted clicks. Within weeks creators retitle recipes “You won’t believe this lasagna” and split instructions across three pages. Clicks soar. Ratings don’t.',
      explain: [
        'Metrics make attention **legible** to businesses, but each is a **proxy**. Views, impressions, clicks, watch time and shares measure different things; an impression means an ad was delivered, not noticed.',
        'Proxies shape behaviour. If recipes rank by predicted clicks, creators have reason to chase clicks. Clicks alone don’t show whether users valued the session.',
        'Visibility can feed itself: what’s seen attracts more viewers. One study found such loops in particular online communities; [[power laws|power-law]] aren’t universal.',
      ],
      analogy: 'It’s like paying a cook by the number of plates sent out. You’ll get a lot of plates. Whether anyone enjoyed dinner is a separate question the count can’t answer.',
      visual: { panel: 1, caption: 'One stream of attention split through pipes and valves into many channels: the ranking rule decides where it flows.' },
      sources: [
        { label: 'Wu, Wilkinson & Huberman (2009), Feedback Loops of Attention', url: 'https://arxiv.org/abs/0905.1740' },
        { label: 'Google Ads, About Ad Rank', url: 'https://support.google.com/google-ads/answer/1752122' },
      ],
      example: {
        title: 'Watch the proxy drift',
        steps: [
          { text: 'Lena’s real goal: users find dinners they’ll enjoy. That’s hard to measure.' },
          { text: 'Clicks are easy to measure, so she ranks by predicted clicks. Clicks become the target.' },
          { text: 'Creators respond with bait titles and recipes split over pages. Each change raises clicks without making dinner any better.' },
          { text: 'Meanwhile the recipe shown first collects more clicks, so it stays first. Try that loop yourself next.' },
        ],
      },
      activity: { id: 'loop' },
      check: {
        prompt: 'Clicks on Supper soared after the switch, but ratings didn’t. What does that best illustrate?',
        options: [
          { text: 'A measurable proxy became the target and shaped design, without showing users valued it.', correct: true, feedback: 'Right. Clicks were meant to stand in for enjoyment. Once rewarded directly, they moved on their own, and the thing they stood for didn’t follow.' },
          { text: 'Users are clearly happier now, since clicks are the most direct measure of what people value.', misconception: 'Clicks = value', feedback: 'Clicks measure activity, not value. The flat ratings suggest users weren’t getting more out of their evenings.' },
          { text: 'The creators are gaming the system, but the click metric itself is perfectly sound.', misconception: 'Blame the players, not the incentive', feedback: 'Creators responded to the reward Lena set. When a proxy is rewarded, behaviour that moves it follows, so the metric’s limits are part of the story.' },
          { text: 'Ranking rules have no real effect on what creators decide to make.', misconception: 'Rankings are neutral', feedback: 'The bait titles appeared right after the switch. Ranking by clicks gave creators a reason to chase clicks.' },
        ],
      },
      retry: {
        prompt: 'In the toy loop, recipe A ended up with most of the views. What’s the fairest conclusion?',
        options: [
          { text: 'A ranking that rewards visibility can grow a small lead; real patterns vary.', correct: true, feedback: 'Yes. Visibility can attract more visibility, but how strongly depends on the rules and the community. Power laws aren’t universal.' },
          { text: 'Recipe A must simply be the better recipe, or the feed wouldn’t keep showing it.', misconception: 'Popularity = quality', feedback: 'In the toy model the recipes never changed. A’s lead came from a head start and a rule that rewarded it, not from quality.' },
          { text: 'Scarce attention always produces winner-take-all outcomes, whatever the ranking rule.', misconception: 'Scarcity alone causes winner-take-most', feedback: 'Winner-take-most patterns can arise, but not from scarcity alone. When the feed showed both equally, the gap shrank.' },
          { text: 'Every online community follows the same power law, so this is what always happens.', misconception: 'Power laws are universal', feedback: 'The study behind this idea found such loops in particular communities. Patterns vary; a toy model can’t say what always happens.' },
        ],
      },
      trails: [
        {
          id: 'ea-metrics-goodhart',
          q: 'Is there a name for a measure that stops working once it’s a target?',
          a: 'Yes: Goodhart’s law, often put as “When a measure becomes a target, it ceases to be a good measure.” It’s named after economist Charles Goodhart, who made the point about monetary policy in 1975. That popular wording appears in a 1997 paper by anthropologist Marilyn Strathern.',
          sources: [{ label: 'Wikipedia, Goodhart’s law', url: 'https://en.wikipedia.org/wiki/Goodhart%27s_law' }],
        },
        {
          id: 'ea-metrics-musiclab',
          q: 'Can popularity snowball regardless of quality?',
          a: 'An experiment suggests it partly can. In an artificial music market, 14,341 people downloaded unknown songs, some seeing what others had chosen. Stronger social influence made success both more unequal and less predictable. Quality still counted: the best songs rarely did poorly and the worst rarely did well, but anything else was possible.',
          sources: [{ label: 'Salganik, Dodds & Watts (2006), artificial cultural market', url: 'https://doi.org/10.1126/science.1121066' }],
        },
      ],
    },
    {
      id: 'ea-limits',
      title: 'What the phrase can and can’t explain',
      takeaway: '“Attention economy” is a lens for who allocates attention, under which incentives, and who benefits. It doesn’t diagnose addiction, explain all culture, or say what’s fair.',
      hook: 'A columnist writes about apps like Supper: “The attention economy has addicted us all and made society value fame over expertise.” Lena wonders whether that’s fair.',
      explain: [
        'The phrase is useful for asking **who allocates attention**, **which incentives** shape that, and **who benefits**. By itself it doesn’t diagnose addiction, explain every cultural change, or say which allocation is fair.',
        'Attention isn’t all alike: learning, socialising and an unwanted ad aren’t equivalent uses of time. Costs to users and others are possible, but their size and causes are hard to establish.',
        'Cultural claims like “society values fame over expertise” need evidence beyond engagement statistics.',
      ],
      sources: [
        { label: 'Chen (2025), A Model of the Attention Economy', url: 'https://www.aeaweb.org/articles?id=10.1257%2Faer.20240651' },
        { label: 'OECD, Competition in Digital Advertising Markets', url: 'https://www.oecd.org/content/dam/oecd/en/publications/reports/2021/10/competition-in-digital-advertising-markets_80dc7985/f2209674-en.pdf' },
      ],
      example: {
        title: 'Test the columnist’s claims',
        steps: [
          { text: '“Addicted us all”: the attention-economy idea describes incentives and scarcity. It doesn’t diagnose addiction; that needs its own evidence.' },
          { text: '“Society values fame over expertise”: a cultural claim. Engagement numbers show what got clicked, not what people value.' },
          { text: 'A sharper question: who decides what Supper shows, what is the ranking rewarded for, and who gets the benefit?' },
          { text: 'To say a feature *caused* a social outcome, you’d need evidence separating it from who chooses to use it and from broader trends, ideally a credible causal design.' },
        ],
      },
      check: {
        prompt: 'Which use of the phrase “the attention economy” is most defensible?',
        options: [
          { text: 'As a lens for asking who allocates attention, under which incentives, and who benefits.', correct: true, feedback: 'Right. That’s what it’s good for: tracing incentives and benefits. It stops short of diagnosing addiction or settling what’s fair.' },
          { text: 'As proof that every app, Supper included, is deliberately designed to addict its users.', misconception: 'The phrase diagnoses addiction', feedback: 'The idea describes scarcity and incentives. Addiction is a separate claim that needs its own evidence.' },
          { text: 'As a complete explanation for every recent change in culture, politics and the media.', misconception: 'It explains everything', feedback: 'It highlights incentives, but it doesn’t on its own explain culture, audience choices, institutions or what content people value.' },
          { text: 'As a measure of whether the time people spend on an app was actually well spent.', misconception: 'The phrase measures value or fairness', feedback: 'The phrase points at who allocates attention. Whether time was well spent, or an allocation is fair, needs separate judgement and evidence.' },
        ],
      },
      retry: {
        prompt: 'A study finds teens who use a short-video feature more also read fewer books. What would you need before saying the feature caused it?',
        options: [
          { text: 'Evidence separating the feature from who chooses to use it, and from broader trends.', correct: true, feedback: 'Yes. Heavy users may differ to begin with, and reading habits may be shifting anyway. A credible causal design is what separates those.' },
          { text: 'Nothing more, since a clear correlation like this already shows that the feature is the cause.', misconception: 'Correlation shows cause', feedback: 'Teens who already read less might choose the feature more. A correlation alone can’t tell which way it runs, or rule out other causes.' },
          { text: 'Higher engagement numbers for the feature, showing teens spend even more time on it.', misconception: 'Engagement stats prove cultural claims', feedback: 'More engagement shows more use, not that use caused less reading. Cultural claims need evidence beyond engagement statistics.' },
          { text: 'Interviews with a few teens who say that the app is to blame for their reading.', misconception: 'Anecdotes establish cause', feedback: 'Their views are worth hearing, but a handful of accounts can’t separate the feature’s effect from selection or wider trends.' },
        ],
      },
      trails: [
        {
          id: 'ea-limits-addiction',
          q: 'What would it take for heavy app use to count as an addiction?',
          a: 'One benchmark is the WHO’s definition of *gaming disorder* in ICD-11: impaired control, giving gaming priority over other interests, and carrying on despite negative consequences. The pattern must cause significant impairment in daily life and normally last at least 12 months. Heavy use alone doesn’t meet that bar.',
          sources: [{ label: 'World Health Organization, Gaming disorder Q&A', url: 'https://www.who.int/news-room/questions-and-answers/item/addictive-behaviours-gaming-disorder' }],
        },
        {
          id: 'ea-limits-deactivation',
          q: 'Has anyone tested what happens when people quit social media?',
          a: 'Yes, in a randomised experiment. Allcott and colleagues had users deactivate Facebook for the four weeks before the 2018 US midterms. Deactivation increased offline activities and subjective well-being, reduced news knowledge and political polarisation, and cut later Facebook use. It’s one platform at one time, not a verdict on every app.',
          sources: [{ label: 'Allcott et al. (2020), The Welfare Effects of Social Media', url: 'https://www.nber.org/papers/w25514' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, no recipes. A local news site, also made up, is paid for by ads and wants more page views.',
    check: {
      prompt: 'The news site splits every article across five pages, and page views jump. Which reading fits best?',
      options: [
        { text: 'A measurable proxy is shaping the design to serve the metric more than the reader.', correct: true, feedback: 'Yes. Page views went up because the layout manufactures them, not because readers got more. That’s a proxy being chased.' },
        { text: 'Readers clearly value the articles more now, since they are viewing far more pages.', misconception: 'Clicks = value', feedback: 'Readers view more pages because each article now takes five. The count went up; the value didn’t necessarily follow.' },
        { text: 'Splitting the articles created more reader attention, which is a real gain for everyone.', misconception: 'Content creates attention', feedback: 'Readers have the same time as before. Splitting articles spreads the same attention over more pages and ads.' },
        { text: 'It proves the news site is deliberately trying to addict its readers.', misconception: 'The phrase diagnoses addiction', feedback: 'It shows a metric shaping design. Addiction is a different claim that would need its own evidence.' },
      ],
    },
    retry: {
      prompt: 'The editor wants to judge a new layout fairly. Which plan uses the lesson best?',
      options: [
        { text: 'Compare similar readers with and without it, treating page views as a proxy, not the goal.', correct: true, feedback: 'Right: a fair comparison, plus awareness that the metric stands in for something else, like whether readers got what they came for.' },
        { text: 'Just count page views, because more views always means the layout is working better.', misconception: 'The proxy is the goal', feedback: 'That’s the trap from Supper: rewarding the count invites designs that inflate it, like splitting articles.' },
        { text: 'Publish many more articles per day so readers have more to give their attention to.', misconception: 'Content creates attention', feedback: 'More articles compete for the same reader time. Volume isn’t the bottleneck; filtering is.' },
        { text: 'Check whether total ad impressions rose, since impressions show readers saw the ads.', misconception: 'An impression = attention paid', feedback: 'An impression means an ad was delivered, not noticed or valued. It’s another proxy, not proof of attention.' },
      ],
    },
  },
  recap: 'Attention is scarce while information is cheap, so filtering is the bottleneck; free apps trade users’ time and data for advertiser money, metrics are proxies that shape what gets made, and the phrase is a lens on incentives, not a verdict on culture.',
};
