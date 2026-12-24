// Lesson: power-laws. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['power-laws'] = {
  title: 'Power laws, through one creator’s views',
  minutes: 11,
  scenario: {
    name: 'Nadia’s cooking videos',
    setup: 'Nadia posts a short cooking video every day. Most get one or two thousand views. Then one gets 400,000. A freak accident, or what this kind of data normally looks like? Nadia, her channel and the view model in this lesson are made up for illustration.',
  },
  interactives: {
    posts: {
      type: 'sampler',
      prompt: 'Simulate Nadia’s channel. Each trial is one posted video drawn from the made-up model. Post at least **2,000** videos.',
      note: 'A made-up model: above 1,000 views, the chance of reaching at least *x* views falls as *x* to the power −1.5. Not data from any real platform.',
      predict: {
        prompt: 'Out of 2,000 posts, how many do you expect to pass 100,000 views?',
        options: ['None: that would be a freak event', 'A couple', 'About 200'],
      },
      trialLabel: 'Post videos',
      outcomes: [
        { label: '1,000–9,999 views', weight: 968377 },
        { label: '10,000–99,999 views', weight: 30623 },
        { label: '100,000+ views', weight: 1000 },
      ],
      batches: [100, 1000],
      target: 2000,
      seed: 7,
      observe: 'Almost every post lands in the bottom band, dozens break 10,000, and a rare one or two pass 100,000. Read down the expected column: each band is 10 times bigger and roughly 30 times rarer. Under this model a big hit isn’t a miracle. It’s the tail.',
    },
    exponent: {
      type: 'simulator',
      prompt: 'Change the exponent until a post reaching 100,000 views is **at least 100 times** rarer than one reaching 10,000.',
      note: 'Toy model: “rarer” means the chance of reaching at least that many views, assuming the power-law tail holds all the way up.',
      predict: {
        prompt: 'As the exponent gets bigger, what happens to the giant hits?',
        options: ['They become more common', 'They become rarer', 'Nothing changes'],
      },
      inputs: [
        { id: 'alpha', label: 'Exponent', min: 1, max: 3, step: 0.25, value: 1.5, decimals: 2 },
      ],
      outputs: [
        { id: 'rarer', label: 'How many times rarer: 100,000+ views vs 10,000+', format: 'x', decimals: 0 },
        { id: 'hundredK', label: 'Of 1,000 posts past 10,000 views, how many pass 100,000', decimals: 1, max: 100 },
        { id: 'million', label: 'Of 1,000 posts past 10,000 views, how many pass 1 million', decimals: 2, max: 10 },
      ],
      compute: ({ alpha }) => ({
        rarer: Math.pow(10, alpha),
        hundredK: 1000 * Math.pow(10, -alpha),
        million: 1000 * Math.pow(100, -alpha),
      }),
      goal: { output: 'rarer', atLeast: 100 },
      solution: { alpha: 2 },
      observe: 'A bigger exponent thins the tail. At 2, ten times the views is 100 times rarer, and million-view hits almost vanish. So “it’s a power law” tells you little until you know the exponent, and the range where it holds.',
    },
    evidence: {
      type: 'sorter',
      prompt: 'Nadia wants to tell sponsors her views “follow a power law”. Sort each piece of support she could offer.',
      buckets: [
        { id: 'test', label: 'Part of a real test' },
        { id: 'clue', label: 'Not enough on its own' },
      ],
      items: [
        { id: 'straight', text: 'Her views look like a straight line on a log–log plot.', bucket: 'clue', why: 'Other distributions can look straight over short ranges. It’s a clue worth testing, not a test.' },
        { id: 'mle', text: 'She estimated where the tail starts, and its exponent, by maximum likelihood.', bucket: 'test', why: 'That’s the recommended way to estimate them. Fitting a line by least squares can mislead.' },
        { id: 'giants', text: 'A few of her videos have vastly more views than the rest.', bucket: 'clue', why: 'Many unequal distributions have giants. Inequality alone doesn’t settle the mathematical form.' },
        { id: 'rivals', text: 'She checked whether a lognormal fits her data as well as a power law does.', bucket: 'test', why: 'Comparing against alternatives is central to a real test.' },
        { id: 'gof', text: 'She ran a goodness-of-fit test on the fitted tail.', bucket: 'test', why: 'Testing whether the fitted model is plausible for the data is part of doing it properly.' },
        { id: 'feed', text: 'The app’s feed boosts popular videos, so her views must be a power law.', bucket: 'clue', why: 'A plausible mechanism doesn’t establish the shape, and the shape wouldn’t prove the mechanism either.' },
      ],
      observe: 'The clues describe how the data look, or tell a story about why. The tests check the data against rivals with the right methods. Only those earn the label.',
    },
  },
  glossary: {
    'normal-distribution': { term: 'Normal distribution (bell curve)', def: 'The classic bell-shaped curve, symmetric about its mean. It is described by just two numbers: the mean and the standard deviation.', source: { label: 'OpenStax, Introductory Statistics 2e: the normal distribution', url: 'https://openstax.org/books/introductory-statistics-2e/pages/6-introduction' } },
    'log-log': { term: 'Log–log plot', def: 'A graph with both axes on logarithmic scales, so equal steps along an axis multiply the value by the same factor. A power law shows up on one as a straight line whose slope is set by the exponent.', source: { label: 'Newman (2005), Power laws, Pareto distributions and Zipf’s law', url: 'https://arxiv.org/abs/cond-mat/0412004' } },
    'preferential-attachment': { term: 'Preferential attachment', def: 'A growth rule in which newcomers attach to existing items in proportion to what those items already have, so the rich get richer. Similar processes are also called cumulative advantage or the Matthew effect.', source: { label: 'Newman (2005), Power laws, Pareto distributions and Zipf’s law', url: 'https://arxiv.org/abs/cond-mat/0412004' } },
    lognormal: { term: 'Lognormal distribution', def: 'A distribution whose logarithm follows a normal (bell) curve. In small samples it can look almost as straight as a power law on log–log axes, so the two are easy to confuse.', source: { label: 'Clauset, Shalizi & Newman (2009), Power-law distributions in empirical data', url: 'https://arxiv.org/abs/0706.1062' } },
    'least-squares': { term: 'Least squares', def: 'Fitting a line by making the sum of squared gaps between the line and the data as small as possible. Applied to the slope of a power-law plot, it can give substantially inaccurate exponents.', source: { label: 'Clauset, Shalizi & Newman (2009), Power-law distributions in empirical data', url: 'https://arxiv.org/abs/0706.1062' } },
    'maximum-likelihood': { term: 'Maximum likelihood', def: 'A way to estimate a model’s settings by choosing the values that make the observed data most probable under that model. It is the recommended way to estimate a power law’s exponent.', source: { label: 'Clauset, Shalizi & Newman (2009), Power-law distributions in empirical data', url: 'https://arxiv.org/abs/0706.1062' } },
    'goodness-of-fit': { term: 'Goodness-of-fit test', def: 'A statistical check of whether the data could plausibly have come from a particular fitted distribution. For power laws, Clauset and colleagues use one based on the Kolmogorov–Smirnov statistic.', source: { label: 'Clauset, Shalizi & Newman (2009), Power-law distributions in empirical data', url: 'https://arxiv.org/abs/0706.1062' } },
    'truncated-power-law': { term: 'Truncated power law', def: 'A power law multiplied by an exponential cutoff, also called a power law with cutoff. Its tail bends down, so the very largest values are rarer than a pure power law predicts.', source: { label: 'Clauset, Shalizi & Newman (2009), Power-law distributions in empirical data', url: 'https://arxiv.org/abs/0706.1062' } },
  },
  concepts: [
    {
      id: 'pl-long-tail',
      title: 'Many small, a few enormous',
      takeaway: 'A power-law tail shrinks slowly, so extreme values are far more common than under a bell curve. It doesn’t mean anything can happen.',
      hook: 'Nadia’s last 60 videos: most got 1,000 to 3,000 views. One got 400,000. Her friend says, “That’s a one-in-a-billion fluke. It’ll never happen again.” Is it?',
      explain: [
        'Many things cluster around a typical value with a **[[bell-shaped|normal-distribution]]** spread. Far from the middle, the chances shrink very fast, so extreme values are vanishingly rare.',
        'A **power law** has a different shape. Above some cutoff, the chance of a value falls as a power of its size. That tail shrinks much more slowly, so extreme values turn up far more often than a bell curve allows.',
        'That doesn’t mean “anything can happen”. How heavy the tail is depends on the exponent, and on the range where the pattern actually holds.',
      ],
      analogy: 'A bell curve is like a crowd on a flat beach: nobody stands far above anyone else. A heavy tail is like a mountain range, where a few peaks tower over countless foothills.',
      visual: { panel: 0, caption: 'Many small dots and a few huge hubs: the look of a long tail. An abstract drawing, not real data.' },
      sources: [{ label: 'Newman, Power laws, Pareto distributions and Zipf’s law', url: 'https://arxiv.org/abs/cond-mat/0412004' }],
      example: {
        title: 'Bell curve versus heavy tail, in Nadia’s terms',
        steps: [
          { text: 'If views followed a bell curve around 2,000, a 400,000-view video, two hundred times the typical, would be an astronomical surprise.' },
          { text: 'Under a power-law tail, big values thin out gradually. A 400,000-view post is rare, but not a statistical miracle.' },
          { text: 'In the made-up model you’re about to run, reaching 100,000 views happens about **once per 1,000** posts. Rare for any one post, yet expected now and then over thousands.' },
          { text: 'Now post 2,000 videos and see what the tail looks like.' },
        ],
      },
      activity: { id: 'posts' },
      check: {
        prompt: 'Under a heavy-tailed model, what does Nadia’s 400,000-view video tell her?',
        options: [
          { text: 'Huge hits are rare but expected now and then, not necessarily a fluke.', correct: true, feedback: 'Right. In a heavy tail, giants are uncommon per post but turn up over enough posts, as your 2,000 simulated videos showed.' },
          { text: 'It’s a one-in-a-billion fluke, because views cluster around a typical value.', misconception: 'Everything is bell-shaped', feedback: 'That’s bell-curve thinking. With a heavy tail, extremes thin out slowly, so a 400,000-view post is rare but not astronomically so.' },
          { text: 'Any view count is now equally likely, even a billion.', misconception: 'A heavy tail means anything can happen', feedback: 'A heavy tail makes extremes more common, not all values equally likely. Most posts still land low, and the exponent and range limit how far it goes.' },
          { text: 'Her next video will probably be another big hit.', misconception: 'One hit predicts the next', feedback: 'In the model, a big hit is rare for any single post. Most posts still land in the bottom band, so one hit doesn’t make the next likely.' },
        ],
      },
      retry: {
        prompt: 'Which pair best contrasts a bell curve with a power-law tail?',
        options: [
          { text: 'Bell: values cluster, extremes vanish fast. Power law: extremes thin out slowly, giants appear.', correct: true, feedback: 'Exactly. The difference is in the tail: how fast the chance of a big value shrinks as the value grows.' },
          { text: 'Bell: very unequal values. Power law: values spread out evenly.', misconception: 'Mixing up the two shapes', feedback: 'It’s the reverse. Bell-shaped data cluster near a typical value; a power-law tail is where the giants live.' },
          { text: 'Bell: a predictable pattern. Power law: pure randomness, with no pattern.', misconception: 'A power law has no pattern', feedback: 'A power law is a precise pattern: rarity falls in a regular way as size grows. Both shapes describe random outcomes.' },
          { text: 'They differ only in their average value, not their shape.', misconception: 'Distributions differ only in their average', feedback: 'The key difference is the shape of the tail. Two distributions can share an average and still have very different chances of extremes.' },
        ],
      },
      trails: [
        {
          id: 'pl-long-tail-80-20',
          q: 'Is the famous 80/20 rule a power-law thing?',
          a: 'Partly. Newman calculated that, with the exponents measured for wealth, a power-law tail puts about **80%** of the wealth with the richest **20%** of people: the so-called 80/20 rule. The same arithmetic gives the top 20% of websites about two-thirds of all web hits. The split depends on the exponent, so 80/20 is one case, not a law.',
          sources: [{ label: 'Newman (2005), Power laws, Pareto distributions and Zipf’s law', url: 'https://arxiv.org/abs/cond-mat/0412004' }],
        },
        {
          id: 'pl-long-tail-average',
          q: 'Does a heavy-tailed channel even have a reliable average view count?',
          a: 'It depends on the exponent. Newman shows that if the density falls as *x* to the power −α, the mean is infinite when α ≤ 2 and the variance is infinite when α ≤ 3. Nadia’s model corresponds to α = 2.5, so her average exists but has no meaningful variance, and a single giant can move it a lot.',
          sources: [{ label: 'Newman (2005), Power laws, Pareto distributions and Zipf’s law', url: 'https://arxiv.org/abs/cond-mat/0412004' }],
        },
      ],
    },
    {
      id: 'pl-exponent',
      title: 'Ten times bigger, a fixed factor rarer',
      takeaway: 'In a power law, multiplying size by a factor multiplies rarity by a fixed factor set by the exponent. A bigger exponent means a thinner tail.',
      hook: 'A data-analyst friend fits a model to Nadia’s views. “Every time you go 10 times higher, posts get about 32 times rarer,” she says. Where does 32 come from?',
      explain: [
        'In a power law, multiplying size by a factor multiplies rarity by a fixed factor, wherever you are on the scale. With an exponent of 1.5, ten times the views is 10 to the power 1.5: about **32 times** rarer.',
        'That regularity has a fingerprint. On [[log–log|log-log]] axes, an ideal power law is a straight line over its range.',
        'The **exponent** sets how heavy the tail is. A bigger exponent means giants thin out faster.',
      ],
      sources: [{ label: 'Newman, Power laws, Pareto distributions and Zipf’s law', url: 'https://arxiv.org/abs/cond-mat/0412004' }],
      example: {
        title: 'From 10,000 to 100,000 views, exponent 1.5',
        steps: [
          { text: 'The model: above the cutoff, the chance of at least *x* views scales as *x* to the power −1.5.' },
          { text: 'Going from 10,000 to 100,000 multiplies *x* by 10. So the chance multiplies by 10 to the power −1.5, which is about **1 in 32**.' },
          { text: 'From 100,000 to a million: another 32 times rarer. The ratio holds at every step, but only where the fitted tail holds.' },
          { text: 'This is a model-based comparison, not a claim about any real platform. Now change the exponent yourself.' },
        ],
      },
      activity: { id: 'exponent' },
      check: {
        prompt: 'In Nadia’s model (exponent 1.5), how much rarer is a post reaching 1,000,000 views than one reaching 10,000?',
        options: [
          { text: 'About 1,000 times: two 10× steps, each about 32 times rarer.', correct: true, feedback: 'Right. A million is two 10× steps above 10,000, and the factors multiply: 32 × 32 is about 1,000.' },
          { text: 'About 64 times: one step of 32, plus another step of 32.', misconception: 'Adding the factors instead of multiplying', feedback: 'Each step multiplies the rarity, so the factors multiply: 32 × 32 is about 1,000, not 64.' },
          { text: 'About 100 times, since a million is 100 times as many views as 10,000.', misconception: 'Rarity scales one-for-one with size', feedback: 'That would be an exponent of 1. With 1.5, each 10× step is about 32 times rarer, and two steps give about 1,000.' },
          { text: 'There’s no way to say: power laws mean anything can happen.', misconception: 'A heavy tail means anything can happen', feedback: 'A power law is a precise rule. With the exponent known, you can compute the ratio, as long as the fitted tail holds.' },
        ],
      },
      retry: {
        prompt: 'Another creator’s views fit an exponent of 2.5 instead of 1.5. What does that mean for huge hits?',
        options: [
          { text: 'Rarer: each 10× step is about 316 times rarer, a thinner tail.', correct: true, feedback: 'Yes. 10 to the power 2.5 is about 316. A bigger exponent means giants thin out faster.' },
          { text: 'They’re more common, because a bigger exponent means a fatter tail.', misconception: 'Bigger exponent, heavier tail', feedback: 'It’s the opposite. The exponent is how fast the chance falls, so a bigger one thins the tail, as the simulator showed.' },
          { text: 'Nothing changes: every power law has the same tail.', misconception: 'The exponent doesn’t matter', feedback: 'The exponent sets how heavy the tail is. 1.5 and 2.5 give very different chances of huge hits.' },
          { text: 'Her views must follow a bell curve, not a power law.', misconception: 'A thinner tail means no power law', feedback: 'An exponent of 2.5 is still a power law, just with a thinner tail. It isn’t a bell curve.' },
        ],
      },
      trails: [
        {
          id: 'pl-exponent-scale-free',
          q: 'Why are power laws called “scale-free”?',
          a: 'Because a power law looks the same at every scale. If files of 2 kB are a quarter as common as files of 1 kB, then files of 2 MB are also a quarter as common as files of 1 MB. Newman shows the power law is the **only** distribution with that property, which is why Nadia’s ratio holds at every step.',
          sources: [{ label: 'Newman (2005), Power laws, Pareto distributions and Zipf’s law', url: 'https://arxiv.org/abs/cond-mat/0412004' }],
        },
        {
          id: 'pl-exponent-zipf',
          q: 'What is Zipf’s law, and is it the same thing?',
          a: 'Essentially, yes. Newman notes that “Zipf’s law” and “Pareto distribution” are effectively other names for power-law distributions, after two early researchers who championed them. Zipf famously studied how often words are used. In a careful test of 24 data sets, word frequencies in English were the one truly convincing power law.',
          sources: [{ label: 'Newman (2005), Power laws, Pareto distributions and Zipf’s law', url: 'https://arxiv.org/abs/cond-mat/0412004' }, { label: 'Clauset, Shalizi & Newman (2009), Power-law distributions in empirical data', url: 'https://arxiv.org/abs/0706.1062' }],
        },
      ],
    },
    {
      id: 'pl-mechanisms',
      title: 'Where long tails might come from',
      takeaway: 'Preferential attachment and multiplicative growth are candidate mechanisms, but different processes can make similar shapes. A tail alone doesn’t identify its cause.',
      hook: 'Nadia notices the app keeps showing her big hit to more people, which brings it even more views. “So that’s why my views are a power law,” she concludes.',
      explain: [
        '**[[Preferential attachment|preferential-attachment]]** is one proposed mechanism: newcomers tend to link to what’s already popular, so the rich get richer. The Barabási–Albert network model produces a power law under its specific growth rules.',
        '**Multiplicative growth**, repeated percentage changes, is another candidate. On its own it often points to a different shape, the [[lognormal]]; a power law needs extra conditions and a demonstrated fit.',
        'Different processes can make similar long-tailed shapes. Seeing hubs or giants doesn’t prove which one made them.',
      ],
      visual: { panel: 1, caption: 'A network with several mid-sized hubs. Hubs can arise in more than one way, so their presence alone doesn’t reveal the cause.' },
      sources: [
        { label: 'Barabási & Albert (1999), Emergence of Scaling in Random Networks', url: 'https://doi.org/10.1126/science.286.5439.509' },
        { label: 'Gabaix (2009), Power Laws in Economics and Finance', url: 'https://doi.org/10.1146/annurev.economics.050708.142940' },
      ],
      example: {
        title: 'What Nadia’s observation does and doesn’t show',
        steps: [
          { text: '**What she saw:** the feed promotes popular posts, and popular posts get more views. That’s feedback that can amplify early success.' },
          { text: '**What she inferred:** that this feedback is why her views follow a power law.' },
          { text: '**The gap:** a heavy tail alone doesn’t identify a cause. Other processes could make a similar shape, and she hasn’t yet shown her views even fit a power law.' },
          { text: '**What would help:** evidence over time about exposure and recommendations, compared against alternative processes and distribution models.' },
        ],
      },
      check: {
        prompt: 'What’s wrong with Nadia’s conclusion that the feed’s feedback explains her power law?',
        options: [
          { text: 'A tail doesn’t reveal its cause, and her fit is still untested.', correct: true, feedback: 'Right. Feedback is a plausible mechanism, but the same shape can come from other processes, and she hasn’t yet tested the fit.' },
          { text: 'Nothing: rich-get-richer feedback is the only way to get a long tail.', misconception: 'One shape, one cause', feedback: 'Several processes can produce long-tailed data, including multiplicative growth. A hub-heavy pattern is not proof of preferential attachment.' },
          { text: 'Feedback can’t affect views, so her hit must have been pure luck.', misconception: 'Dismissing the mechanism', feedback: 'Feedback really can amplify early success. The problem is jumping from “it could” to “it did” without testing alternatives.' },
          { text: 'Power laws only happen in physics, never in social apps.', misconception: 'Power laws are physics-only', feedback: 'Views, citations, followers and links may all be heavy-tailed. The issue is proving the cause, not where power laws are allowed.' },
        ],
      },
      retry: {
        prompt: 'Savings in a town grow by small yearly percentages, compounding. What does that alone suggest about the shape of savings?',
        options: [
          { text: 'Percentage growth often points to a lognormal, not a power law by itself.', correct: true, feedback: 'Yes. Multiplicative growth alone doesn’t establish a power law. You’d need extra conditions and a demonstrated tail fit.' },
          { text: 'It must be a power law, since repeated multiplying always makes one.', misconception: 'Multiplicative growth means a power law', feedback: 'Multiplicative growth often points to a lognormal instead. A power law needs additional conditions and a tested fit.' },
          { text: 'It must be a symmetric bell curve, since everyone grows at similar rates.', misconception: 'Similar rates mean a bell curve', feedback: 'Repeated percentage changes multiply rather than add, which usually motivates a lognormal model, not a symmetric bell.' },
          { text: 'It proves the richest savers got there by preferential attachment, rich getting richer.', misconception: 'Confusing the mechanisms', feedback: 'Preferential attachment is about newcomers linking to popular nodes in a network, a different proposed mechanism. Nothing here shows it.' },
        ],
      },
      trails: [
        {
          id: 'pl-mechanisms-history',
          q: 'Who first came up with the rich-get-richer idea?',
          a: 'It has been found several times. Udny Yule used it in 1925 to explain why the number of species per genus follows a power law, and Herbert Simon generalised it in 1955. It has also been called **cumulative advantage** (Derek de Solla Price, for citations), the **Matthew effect** and, in Barabási and Albert’s network model, **preferential attachment**.',
          sources: [{ label: 'Newman (2005), Power laws, Pareto distributions and Zipf’s law', url: 'https://arxiv.org/abs/cond-mat/0412004' }],
        },
        {
          id: 'pl-mechanisms-matthew',
          q: 'What is the “Matthew effect” in science?',
          a: 'Sociologist Robert Merton described it in 1968: already eminent scientists get disproportionate credit when they collaborate or when several people make the same discovery. He argued it also heightens the visibility of famous scientists’ work and reduces the visibility of work by less-known authors, a rich-get-richer loop for reputations.',
          sources: [{ label: 'Merton (1968), The Matthew Effect in Science', url: 'https://doi.org/10.1126/science.159.3810.56' }],
        },
        {
          id: 'pl-mechanisms-lognormal',
          q: 'How can steady percentage growth produce a lognormal?',
          a: 'If something is multiplied by a random factor each period, like an investment with fluctuating returns, its final value is the product of many random numbers. Its logarithm is then a sum of many random terms, which tends towards a bell curve, so the value itself is lognormal. Newman notes this could make a wealth tail look like a power law.',
          sources: [{ label: 'Newman (2005), Power laws, Pareto distributions and Zipf’s law', url: 'https://arxiv.org/abs/cond-mat/0412004' }],
        },
      ],
    },
    {
      id: 'pl-test',
      title: 'Test it, don’t just label it',
      takeaway: 'A straight log–log line is a clue, not a test. Estimate the cutoff and exponent properly, test the fit, compare alternatives, and remember power law isn’t inequality.',
      hook: 'Nadia wants to tell sponsors her channel “follows a power law”. She plots her views on log–log axes and sees a fairly straight line. Is that enough?',
      explain: [
        'A straight stretch on a log–log plot is a **clue, not a test**. Other distributions can look straight over short ranges, and fitting a line by [[least squares|least-squares]] can mislead.',
        'Careful analysts estimate the tail’s cutoff and exponent by [[maximum likelihood|maximum-likelihood]], test [[goodness of fit|goodness-of-fit]], and compare alternatives such as lognormal, exponential and [[truncated power laws|truncated-power-law]].',
        'Tail data are sparse, so a few extreme points can swing the result. And *power law* doesn’t mean *inequality*: many unequal distributions aren’t power laws.',
      ],
      visual: { panel: 2, caption: 'A dense, tangled web with no obvious giants. Whether a network is truly “scale-free” has to be tested, not read off a picture.' },
      sources: [
        { label: 'Clauset, Shalizi & Newman (2009), Power-law distributions in empirical data', url: 'https://arxiv.org/abs/0706.1062' },
        { label: 'Stumpf & Porter (2012), Critical Truths About Power Laws', url: 'https://doi.org/10.1126/science.1216142' },
      ],
      example: {
        title: 'A careful check of Nadia’s views',
        steps: [
          { text: '**Plot the tail:** the fraction of posts with at least *x* views, on log–log axes. A straight stretch is a hint.' },
          { text: '**Estimate** where the tail starts and its exponent, using maximum likelihood rather than a ruler-style line fit.' },
          { text: '**Test the fit and compare rivals:** does a lognormal or a truncated power law explain the data as well, or better?' },
          { text: '**State the range.** Even a good fit may hold over only part of the data, and it won’t prove a unique cause. Now sort Nadia’s evidence.' },
        ],
      },
      activity: { id: 'evidence' },
      check: {
        prompt: 'Nadia’s log–log plot looks straight. What should she do before claiming a power law?',
        options: [
          { text: 'Estimate the cutoff and exponent properly, test the fit and compare rivals like a lognormal.', correct: true, feedback: 'Right. That’s the careful route: proper estimation, a goodness-of-fit test, and a head-to-head with alternative distributions.' },
          { text: 'Nothing more: a straight line on log–log axes proves a power law.', misconception: 'A straight log–log line is proof', feedback: 'Other distributions can look straight over short ranges. The plot is a clue to follow up, not a test.' },
          { text: 'Fit a line by least squares and report its slope as the exponent.', misconception: 'A least-squares fit is fine', feedback: 'That’s the very method careful reviews warn can mislead. Maximum likelihood is the recommended way to estimate the exponent.' },
          { text: 'Show that her views are extremely unequal, which settles the question for sponsors.', misconception: 'Inequality means a power law', feedback: 'Power law isn’t a synonym for inequality. Many unequal distributions aren’t power laws.' },
        ],
      },
      retry: {
        prompt: 'Why are claims about the far end of a tail especially fragile?',
        options: [
          { text: 'Tail points are few, so a handful of extremes can swing the fit.', correct: true, feedback: 'Yes. Tail data are sparse, and arbitrary cutoffs and sampling can hide extremes.' },
          { text: 'Because the far end of a tail always follows a bell curve.', misconception: 'Tails are always bell-shaped', feedback: 'Nothing forces the far tail into a bell shape. The problem is having too few points to pin down any shape confidently.' },
          { text: 'They aren’t fragile: the biggest values are the most reliable data we have.', misconception: 'Extremes are the best evidence', feedback: 'The biggest values are the scarcest, so each one can swing estimates. That makes tail claims fragile, not solid.' },
          { text: 'Because a power law can never be tested at all.', misconception: 'Power laws are untestable', feedback: 'They can be tested, with maximum likelihood, goodness-of-fit tests and comparisons with alternatives. It just takes care.' },
        ],
      },
      trails: [
        {
          id: 'pl-test-24-datasets',
          q: 'When researchers tested claimed power laws properly, how many held up?',
          a: 'Clauset, Shalizi and Newman tested 24 data sets that had been claimed to follow power laws. Seven, including earthquakes, wealth and web links, could be firmly ruled out. Many others fitted a power law but fitted a lognormal about as well, and only word frequencies in English were truly convincing.',
          sources: [{ label: 'Clauset, Shalizi & Newman (2009), Power-law distributions in empirical data', url: 'https://arxiv.org/abs/0706.1062' }],
        },
        {
          id: 'pl-test-scale-free-rare',
          q: 'Are “scale-free” networks as common as people claim?',
          a: 'Probably not. Broido and Clauset tested nearly 1,000 social, biological, technological, transport and information networks, and found strongly scale-free structure was empirically rare. For most networks a lognormal fitted as well as or better than a power law, and social networks were at best weakly scale-free.',
          sources: [{ label: 'Broido & Clauset (2019), Scale-free networks are rare', url: 'https://doi.org/10.1038/s41467-019-08746-5' }],
        },
        {
          id: 'pl-test-software',
          q: 'Is there ready-made software for testing a power law properly?',
          a: 'Yes. The free Python package **powerlaw** fits power laws by maximum likelihood, picks where the tail starts by minimising the Kolmogorov–Smirnov distance, and compares the fit with alternatives such as lognormal and truncated power laws using likelihood-ratio tests. It follows the methods of Clauset and colleagues.',
          sources: [{ label: 'Alstott, Bullmore & Plenz (2014), powerlaw: a Python package', url: 'https://doi.org/10.1371/journal.pone.0085777' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new setting, far from cooking videos: a news article about wealth.',
    check: {
      prompt: 'An article says top fortunes follow a Pareto-like power-law tail, “which explains why wealth is so unequal.” What’s the best response?',
      options: [
        { text: 'It may describe the top end, but it doesn’t explain the inequality.', correct: true, feedback: 'Right. A Pareto-like model describes only the upper tail. It says nothing about everyone else, and a shape doesn’t identify its cause.' },
        { text: 'Agreed: a power law is simply another word for inequality.', misconception: 'Power law means inequality', feedback: 'Many unequal distributions aren’t power laws. A power law is a specific mathematical shape, not a synonym for inequality.' },
        { text: 'Wrong: wealth can’t have a power-law tail, since it’s bell-shaped.', misconception: 'Everything is bell-shaped', feedback: 'Top fortunes are often modelled with Pareto-like tails. The problem isn’t the description; it’s treating it as an explanation.' },
        { text: 'Agreed: the tail proves the rich got richer by preferential attachment.', misconception: 'A shape proves its mechanism', feedback: 'Different processes can make similar tails. The shape alone can’t tell you which mechanism produced it.' },
      ],
    },
    retry: {
      prompt: 'A social app says its network is “scale-free” because a handful of users have millions of followers. What’s the most careful reply?',
      options: [
        { text: 'Hubs alone prove neither a power law nor its cause; test it.', correct: true, feedback: 'Yes. Researchers caution against over-reading “scale-free” claims. Hubs are a clue; the claim needs a proper fit and a comparison with alternatives.' },
        { text: 'Agreed: huge hubs prove the network follows a power law.', misconception: 'Hubs mean a power law', feedback: 'Many heavy-tailed shapes produce hubs. Only a proper fit and comparison with alternatives can support the power-law claim.' },
        { text: 'Agreed, and it proves new users join by preferential attachment.', misconception: 'A shape proves its mechanism', feedback: 'Even if the tail fits, a hub-heavy network isn’t proof of preferential attachment. Real networks needn’t follow that model’s rules.' },
        { text: 'Impossible: social networks can never have heavy tails.', misconception: 'Dismissing heavy tails', feedback: 'Followers and links may well be heavy-tailed. The point is to test the claim rather than assume it either way.' },
      ],
    },
  },
  recap: 'A power law is a heavy tail where each step up in size is a fixed factor rarer, so giants are rare but expected; the exponent and range matter, and a straight log–log line or a few hubs is a clue to test, not proof of a cause.',
};
