// Lesson: behavioral-economics. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['behavioral-economics'] = {
  title: 'Behavioral economics, through one new job',
  minutes: 10,
  scenario: {
    name: 'Jordan’s retirement form',
    setup: 'Jordan has just started a new job. The company offers a retirement savings plan, and Jordan fully intends to join. But the enrolment form is long and unfamiliar, and this month’s paycheck feels very real. Jordan and the company are made up; the research you’ll meet is not.',
  },
  interactives: {
    defaults: {
      type: 'compare',
      prompt: 'Same Jordan, same paycheck, same plan. The only difference is what happens if Jordan **does nothing**. View both versions.',
      facts: [
        { id: 'options', label: 'What Jordan is allowed to choose' },
        { id: 'nothing', label: 'If Jordan does nothing' },
        { id: 'toSave', label: 'To save, Jordan must…' },
        { id: 'toSkip', label: 'To not save, Jordan must…' },
        { id: 'catch', label: 'Something to watch' },
      ],
      scenarios: [
        { id: 'optIn', label: 'Opt-in', values: { options: 'Save any amount, or nothing', nothing: 'Jordan saves **nothing**', toSave: 'Find and fill in the form', toSkip: 'Nothing at all', catch: 'Inertia works against Jordan’s own goal of saving' } },
        { id: 'auto', label: 'Automatic enrolment', values: { options: 'Save any amount, or nothing', nothing: 'Jordan contributes a **preset amount**', toSave: 'Nothing at all', toSkip: 'Opt out, or change the amount', catch: 'A low preset amount can [[anchor]] Jordan below what Jordan would otherwise choose' } },
      ],
      predict: {
        prompt: 'Which rows do you expect to change between the two versions?',
        options: ['Jordan’s options', 'Only what “doing nothing” leads to, and the effort each way', 'Everything'],
      },
      observe: 'The choices on offer are identical. What changed is which choice happens without effort. Nothing was forced or forbidden, yet inertia now pushes toward saving instead of away from it.',
      note: 'An illustration of the opt-in versus automatic-enrolment design described in the report. “Preset amount” stands in for whatever a real plan sets.',
    },
    levers: {
      type: 'sorter',
      prompt: 'HR has a list of ideas to help staff like Jordan save. Sort each: does it change the **payoffs**, or change **how the choice is presented**?',
      buckets: [
        { id: 'incentive', label: 'Changes the payoffs (incentive)' },
        { id: 'architecture', label: 'Changes the presentation (choice architecture)' },
      ],
      items: [
        { id: 'match', text: 'The company adds more to each employee’s savings for every dollar they put in.', bucket: 'incentive', why: 'Saving now pays more, so the payoff itself changed.' },
        { id: 'default', text: 'New staff are enrolled automatically unless they opt out.', bucket: 'architecture', why: 'The options and payoffs are the same; only what happens without effort changed.' },
        { id: 'form', text: 'The ten-page form is cut to one page.', bucket: 'architecture', why: 'It lowers the effort of choosing, without changing what saving pays.' },
        { id: 'tax', text: 'A tax break makes each dollar saved cost less take-home pay.', bucket: 'incentive', why: 'It changes the money at stake, which is a classic incentive.' },
        { id: 'frame', text: 'The letter describes not joining as “missing out on money” rather than “a chance to gain”.', bucket: 'architecture', why: 'Same outcomes, different framing: it changes which comparison stands out, not the payoff.' },
      ],
      observe: 'Both kinds of lever are real. Behavioral economics doesn’t replace incentives; it adds that how a choice is presented can change whether people notice and act on those incentives.',
    },
  },
  glossary: {
    'bounded-rationality': { term: 'Bounded rationality', def: 'Herbert Simon’s term for the rationality of real, cognitively limited people, in place of the perfect calculation that standard economic models assume.', source: { label: 'Stanford Encyclopedia of Philosophy, Bounded Rationality', url: 'https://plato.stanford.edu/entries/bounded-rationality/' } },
    satisfice: { term: 'Satisfice', def: 'To consider options only until you find one that meets a preset standard of good enough, then choose it. Simon proposed it as a simpler rule than finding the single best option.', source: { label: 'Stanford Encyclopedia of Philosophy, Bounded Rationality', url: 'https://plato.stanford.edu/entries/bounded-rationality/' } },
    anchor: { term: 'Anchoring', def: 'Estimating a number by adjusting from a starting value, the anchor, that happens to be available. Tversky and Kahneman found this shortcut can produce systematic, predictable errors.', source: { label: 'Tversky & Kahneman (1974), Judgment under uncertainty', url: 'https://doi.org/10.1126/science.185.4157.1124' } },
    'choice-architecture': { term: 'Choice architecture', def: 'The design of the setting in which people choose. Which option is the default is a key part of it, because many people simply stay with the default option.', source: { label: 'Royal Swedish Academy of Sciences, Scientific background on the 2017 economics prize', url: 'https://www.nobelprize.org/uploads/2018/06/advanced-economicsciences2017.pdf' } },
    'prospect-theory': { term: 'Prospect theory', def: 'Kahneman and Tversky’s alternative to standard decision theory. People judge outcomes as gains or losses relative to a reference level, often the status quo, rather than by their total wealth.', source: { label: 'NobelPrize.org, Economic Sciences 2002: popular information', url: 'https://www.nobelprize.org/prizes/economic-sciences/2002/popular-information/' } },
    'loss-aversion': { term: 'Loss aversion', def: 'The tendency to be more averse to a loss, measured from a reference level, than attracted to a gain of the same size.', source: { label: 'NobelPrize.org, Economic Sciences 2002: popular information', url: 'https://www.nobelprize.org/prizes/economic-sciences/2002/popular-information/' } },
    'meta-analysis': { term: 'Meta-analysis', def: 'The statistical combination of results from two or more separate studies of the same question, to estimate an overall effect.', source: { label: 'Cochrane Handbook, Chapter 10: Analysing data and undertaking meta-analyses', url: 'https://training.cochrane.org/handbook/current/chapter-10' } },
    nudge: { term: 'Nudge', def: 'A change in how a choice is presented that steers people in a direction while keeping their freedom to choose, such as which option is the default.', source: { label: 'NobelPrize.org, Economic Sciences 2017: popular information', url: 'https://www.nobelprize.org/prizes/economic-sciences/2017/popular-information/' } },
  },
  concepts: [
    {
      id: 'be-bounded',
      title: 'Real choices under real limits',
      takeaway: 'Behavioral economics tests where psychology improves standard economic models. People often satisfice under limited time and attention, and a shortcut isn’t automatically a mistake.',
      hook: 'A textbook model says Jordan will weigh the costs and benefits and join the plan if saving is worth it. Jordan agrees saving is worth it, and still clicks **Remind me later**. Three weeks later the form is still unopened.',
      explain: [
        'Standard models assume people weigh preferences, prices and incentives. Behavioral economics keeps them as useful **benchmarks** and tests where psychological evidence improves their predictions. It integrates psychology into economics rather than replacing it.',
        'Herbert Simon’s **[[bounded rationality]]** says people have limited knowledge, time and computing power. They often search only so far and pick something good enough: they **[[satisfice]]**.',
        'A shortcut isn’t automatically a mistake. The field asks when shortcuts and choice settings **systematically** change outcomes.',
      ],
      analogy: 'Choosing a restaurant on holiday: you don’t read every menu in town. You stop at the first one that looks good enough, and usually that’s fine.',
      sources: [{ label: 'National Academies, Behavioral Economics: Policy Impact and Future Directions', url: 'https://www.ncbi.nlm.nih.gov/books/NBK593512' }],
      example: {
        title: 'Two shortcuts in one week',
        steps: [
          { text: 'Jordan compares three phone plans, picks one that’s good enough and moves on. That’s satisficing, and it probably works well: the plans were similar.' },
          { text: 'The retirement form gets the same treatment: too long, so it’s deferred. Today’s paycheck is vivid; retirement is far away.' },
          { text: 'Same shortcut, different result. Here limited attention keeps Jordan from a goal Jordan actually holds.' },
          { text: 'The standard model wasn’t useless: it got Jordan’s preference right. Behavioral economics adds why Jordan doesn’t act on it.' },
        ],
      },
      check: {
        prompt: 'What does behavioral economics add to the textbook model’s prediction about Jordan?',
        options: [
          { text: 'It tests how limited attention changes real choices, keeping the model as a benchmark.', correct: true, feedback: 'Right. It integrates evidence from psychology into economic models where that improves the predictions. It doesn’t throw the models away.' },
          { text: 'It shows the textbook model is simply wrong, so standard economics should be scrapped.', misconception: 'Behavioral economics replaces economics', feedback: 'That’s a common overstatement. The model got Jordan’s preference right. Behavioral economics refines where it falls short; it doesn’t discard the tools.' },
          { text: 'It shows Jordan is irrational and can’t be trusted to make sensible financial choices at all.', misconception: 'Biases mean people are irrational', feedback: 'A recurring pattern in judgment isn’t proof of irrationality everywhere. Jordan’s shortcut worked fine for phone plans; it misfired in one setting.' },
          { text: 'It shows incentives don’t really matter, since Jordan ignored a good deal.', misconception: 'Incentives stop mattering', feedback: 'Incentives still matter. Behavioral economics adds that they can be overlooked or postponed, which is different from saying they don’t count.' },
        ],
      },
      retry: {
        prompt: 'Jordan picks the first good-enough option among dozens of nearly identical health plans. What could that reflect besides a bias?',
        options: [
          { text: 'Sensible use of limited attention: comparing near-identical plans costs more than it gains.', correct: true, feedback: 'Yes. Satisficing can be a good strategy in its environment. Whether it’s a mistake depends on what it costs in that setting.' },
          { text: 'Nothing else. Any departure from a full, careful comparison of every single plan is irrational.', misconception: 'Every shortcut is an error', feedback: 'A full comparison has costs too: time, effort, attention. A departure from the ideal model isn’t automatically a mistake.' },
          { text: 'Proof that Jordan doesn’t really care about health cover at all.', misconception: 'A quick choice means no preference', feedback: 'A quick choice among similar options says little about how much Jordan cares. It may just reflect that the options barely differ.' },
          { text: 'That the plans’ prices didn’t matter to Jordan in the slightest.', misconception: 'Incentives stop mattering', feedback: 'If the prices had differed a lot, Jordan might well have compared more. Satisficing is about how far to search, not about prices being irrelevant.' },
        ],
      },
      trails: [
        {
          id: 'be-bounded-simon',
          q: 'Who was Herbert Simon?',
          a: 'An American social scientist (1916–2001) who earned his PhD in political science and worked at Carnegie Mellon University from 1949. He won the 1978 economics Nobel “for his pioneering research into the decision-making process within economic organizations”. He proposed that people *satisfice*, picking an option that clears a threshold, instead of maximising.',
          sources: [{ label: 'NobelPrize.org, Herbert A. Simon: facts', url: 'https://www.nobelprize.org/prizes/economic-sciences/1978/simon/facts/' }, { label: 'Stanford Encyclopedia of Philosophy, Bounded Rationality', url: 'https://plato.stanford.edu/entries/bounded-rationality/' }],
        },
        {
          id: 'be-bounded-nobels',
          q: 'Has behavioral economics ever won a Nobel Prize?',
          a: 'Yes, twice. Psychologist Daniel Kahneman shared the 2002 economics prize for research, much of it with the late Amos Tversky, showing how people fall back on rules of thumb when outcomes are uncertain. Richard Thaler won in 2017 “for his contributions to behavioural economics”.',
          sources: [{ label: 'NobelPrize.org, Economic Sciences 2002: popular information', url: 'https://www.nobelprize.org/prizes/economic-sciences/2002/popular-information/' }, { label: 'NobelPrize.org, Richard H. Thaler: facts', url: 'https://www.nobelprize.org/prizes/economic-sciences/2017/thaler/facts/' }],
        },
      ],
    },
    {
      id: 'be-defaults',
      title: 'Defaults: what happens when you do nothing',
      takeaway: 'A default changes what happens without effort. It doesn’t force anyone, but it can shift choices, sometimes in directions worth checking.',
      hook: 'Jordan’s friend Kai works for another company with the same plan, the same pay and the same good intentions. One difference: Kai’s company enrols everyone automatically, and Kai has been saving since day one without lifting a finger.',
      activity: { id: 'defaults', placement: 'before-explain' },
      explain: [
        'With **opt-in**, doing nothing means saving nothing. With **automatic enrolment**, doing nothing means contributing a preset amount, though people can opt out or change it. The options are the same; the effort is moved.',
        'So inertia that blocked Jordan can help Kai. Defaults may work through effort, an implied recommendation, or attachment to the status quo, and those routes raise different ethical questions.',
        'There’s a catch: a low default can **anchor** contributions below what someone would otherwise choose.',
      ],
      visual: { panel: 0, caption: 'A preselected path reduces effort but leaves the other routes open.' },
      sources: [{ label: 'NBER Reporter (2024), automatic-enrolment evidence', url: 'https://www.nber.org/reporter/2024number3/influencing-retirement-savings-decisions-and-related-tools' }],
      example: {
        title: 'Same people, flipped default',
        steps: [
          { text: 'Jordan and Kai want the same thing: to save. Neither gets round to paperwork.' },
          { text: 'Opt-in, Jordan: no paperwork, so **no saving**.' },
          { text: 'Automatic enrolment, Kai: no paperwork, so **saving at the preset amount**.' },
          { text: 'But suppose Kai would have chosen to save more if forced to pick. The low preset may hold Kai below that. A default helps only if it fits the person.' },
        ],
      },
      check: {
        prompt: 'Why can switching to automatic enrolment change how many people save, even though nobody is forced to?',
        options: [
          { text: 'It changes what doing nothing leads to: inertia now means saving.', correct: true, feedback: 'Exactly. The options stay the same; the default moves the effort. That’s enough to shift many choices.' },
          { text: 'It quietly makes saving compulsory, so people no longer have any real choice about whether to save.', misconception: 'A default is a mandate', feedback: 'People can still opt out or change the amount. A default changes the path of least effort, not the set of choices.' },
          { text: 'It raises the amount of money people earn from every dollar they save.', misconception: 'Defaults work by changing payoffs', feedback: 'The returns are the same either way. What changed is which choice happens without effort.' },
          { text: 'It doesn’t really change anything, because people would have saved anyway.', misconception: 'Defaults never matter', feedback: 'Jordan intended to save and didn’t. Under automatic enrolment, the same inaction would have meant saving. Evidence suggests defaults often do shift behaviour.' },
        ],
      },
      retry: {
        prompt: 'Kai’s company sets a low default contribution, and most staff stay on it. What’s a real risk of this design?',
        options: [
          { text: 'The low default may anchor people below what they’d otherwise choose.', correct: true, feedback: 'Right. A default can help people start saving while also pulling some of them toward a lower amount than they’d pick.' },
          { text: 'None at all. Any default that gets people saving is automatically good.', misconception: 'Every default helps', feedback: 'Getting people saving is one outcome. The amount, the ease of opting out and long-run results all need checking too.' },
          { text: 'Staff are no longer allowed to choose a higher amount.', misconception: 'A default is a mandate', feedback: 'Staff can still change the amount. The risk is that many won’t bother, so the preset becomes their choice.' },
          { text: 'It proves that most staff don’t really want to save any more.', misconception: 'Staying on a default reveals preference', feedback: 'Staying on a default can reflect effort, an implied recommendation or inertia, not necessarily a considered preference.' },
        ],
      },
      trails: [
        {
          id: 'be-defaults-uk',
          q: 'Does any country make automatic enrolment the law?',
          a: 'The UK does. Employers there must automatically enrol workers into a workplace pension, and pay into it, if, among other conditions, the worker is aged between 22 and State Pension age and earns at least £10,000 a year. Workers can still choose to leave the scheme.',
          sources: [{ label: 'GOV.UK, Workplace pensions: joining a workplace pension', url: 'https://www.gov.uk/workplace-pensions/joining-a-workplace-pension' }],
        },
        {
          id: 'be-defaults-smart',
          q: 'What is “Save More Tomorrow”?',
          a: 'A programme designed by Richard Thaler and Shlomo Benartzi to raise workplace pension saving. Instead of cutting today’s pay, people commit in advance to putting a share of future pay rises into savings, which is often easier to promise. Joining is voluntary and people can opt out at any time.',
          sources: [{ label: 'NobelPrize.org, Economic Sciences 2017: popular information', url: 'https://www.nobelprize.org/prizes/economic-sciences/2017/popular-information/' }],
        },
      ],
    },
    {
      id: 'be-incentives',
      title: 'Incentives still matter, through a lens',
      takeaway: 'Prices and payoffs still shape choices. Behavioral economics adds that framing and reference points affect whether people notice and act on them.',
      hook: 'HR wants more staff like Jordan saving. One manager says, “Pay them more to save.” Another says, “Just make the form easier.” They argue about which one is the economics.',
      predict: {
        prompt: 'Quick guess (no score): which manager is talking economics?',
        options: ['The first: money is economics', 'The second: behaviour is what matters', 'Both'],
        reveal: 'Both. Changing the payoff is a classic incentive. Changing how the choice is presented is [[choice architecture]]. Behavioral economics studies how the two interact.',
      },
      explain: [
        'Incentives remain important: prices, payoffs and rules affect choices. Behavioral economics adds that incentives can be overlooked, misunderstood, or experienced through **reference points** and **framing**.',
        'In **[[prospect theory]]**, choices are often judged as gains or losses relative to a reference point. A multinational replication reproduced 12 of 13 of its key contrasts, with some weakening and variation across countries.',
        'Its idea that losses outweigh gains, **[[loss aversion]]**, is a useful hypothesis rather than a fixed law; how general and how large it is remains disputed.',
      ],
      sources: [{ label: 'Prospect theory multinational replication (Nature Human Behaviour)', url: 'https://www.nature.com/articles/s41562-020-0886-x' }],
      example: {
        title: 'One goal, two levers',
        steps: [
          { text: '**Incentive lever:** the company adds money for every dollar saved. Saving now pays more.' },
          { text: '**Presentation lever:** the form shrinks to one page. Saving pays the same, but costs less effort to start.' },
          { text: 'A generous incentive buried behind a ten-page form may go unnoticed by people like Jordan.' },
          { text: 'So the question isn’t incentives **or** psychology, but how attention and presentation affect whether incentives get used.' },
        ],
      },
      activity: { id: 'levers' },
      check: {
        prompt: 'A colleague says: “Behavioral economics proves money incentives don’t work; it’s all psychology now.” What’s the best reply?',
        options: [
          { text: 'Incentives still shape choices; the field studies whether framing and attention get them noticed.', correct: true, feedback: 'Right. It adds to incentives rather than replacing them. A strong incentive can still fail if nobody notices it.' },
          { text: 'True: once you understand psychology, prices and payoffs stop mattering very much.', misconception: 'Incentives stop mattering', feedback: 'Prices, payoffs and rules still affect choices. The field asks how they interact with attention and presentation.' },
          { text: 'False: only incentives matter, and how a choice is presented is just marketing.', misconception: 'Presentation never matters', feedback: 'That swings too far the other way. Defaults and framing can shift choices even when the payoffs are identical.' },
          { text: 'True: loss aversion shows losses always count exactly twice as much as gains, so money matters less.', misconception: 'Loss aversion is a fixed universal ratio', feedback: 'Loss aversion is a hypothesis with disputed size and generality, not a fixed multiplier. And it doesn’t make incentives irrelevant.' },
        ],
      },
      retry: {
        prompt: 'HR rewrites a letter so that not joining is described as “missing out” instead of “a chance to gain”. The money is unchanged. What kind of change is this?',
        options: [
          { text: 'A framing change: same outcomes, new spotlight.', correct: true, feedback: 'Yes. It’s choice architecture. Whether it actually shifts behaviour here is an empirical question to test.' },
          { text: 'An incentive change, because it’s about money.', misconception: 'Mentioning money = changing payoffs', feedback: 'The letter mentions money, but nobody gets paid more or less. Only the description changed.' },
          { text: 'No change at all, since the outcomes are identical.', misconception: 'Wording can’t matter', feedback: 'The outcomes are identical, but framing can change which comparison people notice. Prospect theory includes framing effects of exactly this kind.' },
          { text: 'A guaranteed way to double sign-ups, thanks to the power of loss aversion.', misconception: 'A framing effect is guaranteed', feedback: 'Loss aversion’s size and generality are disputed, and effects vary by setting. A frame is worth testing, not banking on.' },
        ],
      },
      trails: [
        {
          id: 'be-incentives-watch',
          q: 'Why would someone cross town to save on a cheap watch but not an expensive one?',
          a: 'Because the saving is judged against a reference point, not in absolute terms. In an example the Nobel committee gives for Thaler’s work, a shopper goes to another shop to save 100 krona on a 1,000-krona watch, but not on a 10,000-krona one. The krona saved are the same; the percentage feels different.',
          sources: [{ label: 'NobelPrize.org, Economic Sciences 2017: popular information', url: 'https://www.nobelprize.org/prizes/economic-sciences/2017/popular-information/' }],
        },
        {
          id: 'be-incentives-manipulation',
          q: 'Isn’t nudging people just a polite form of manipulation?',
          a: 'It’s a live debate. Critics call programmes that steer people’s saving paternalistic, and economists such as Robert Sugden argue they depart from letting consumers judge for themselves. The usual defence is that joining must be completely voluntary, with people free to opt out at any time.',
          sources: [{ label: 'NobelPrize.org, Economic Sciences 2017: popular information', url: 'https://www.nobelprize.org/prizes/economic-sciences/2017/popular-information/' }, { label: 'Royal Swedish Academy of Sciences, Scientific background on the 2017 economics prize', url: 'https://www.nobelprize.org/uploads/2018/06/advanced-economicsciences2017.pdf' }],
        },
      ],
    },
    {
      id: 'be-evidence',
      title: 'Average effects, real people',
      takeaway: 'Behavioral findings are average effects in a setting. Check heterogeneity, long-run outcomes and who can opt out before treating a nudge as a universal fix.',
      hook: 'Delighted with Kai’s company, the head of HR declares: “Automatic enrolment works. Let’s roll it out across all 40 of our offices worldwide and call the savings problem solved.”',
      explain: [
        'A [[meta-analysis]] of 58 studies, with over 73,000 participants, found a meaningful **average** default effect. But some studies found no effect, and some found effects in the opposite direction.',
        'Employer data summarised by NBER show automatic enrolment raises contributions, but **net** gains are smaller than early estimates once withdrawals and other outcomes are counted.',
        'Averages can hide **heterogeneity**: income, experience, culture and the ability to opt out may matter. The OECD recommends testing interventions in context, not treating a [[nudge]] as a substitute for resources, rules or fair incentives.',
      ],
      visual: { panel: 2, caption: 'A changed click is not always improved wellbeing: test the outcomes that matter.' },
      sources: [
        { label: 'Meta-analysis of default effects (Behavioural Public Policy)', url: 'https://www.cambridge.org/core/journals/behavioural-public-policy/article/when-and-why-defaults-influence-decisions-a-meta-analysis-of-default-effects/67AF6972CFB52698A60B6BD94B70C2C0' },
        { label: 'OECD, LOGIC good practice principles', url: 'https://www.oecd.org/en/publications/logic-good-practice-principles-for-mainstreaming-behavioural-public-policy_6cb52de2-en/full-report/component-5.html' },
      ],
      example: {
        title: 'Questions before the rollout',
        steps: [
          { text: '**Will it transfer?** One company’s result may not carry over to other countries, pay levels or rules. Test it locally.' },
          { text: '**What’s the real outcome?** Higher sign-ups is the click. More money at retirement, after withdrawals, is the goal.' },
          { text: '**Who is it right for?** A preset amount that suits most staff could be wrong for someone stretched to pay rent. Can they easily opt out?' },
          { text: '**What else is needed?** If pay is too low to save, a default can’t fix that. Structural tools may matter more.' },
        ],
      },
      check: {
        prompt: 'Which evidence would best show the rollout actually helped staff?',
        options: [
          { text: 'Balances rose long-term, net of withdrawals, in every office.', correct: true, feedback: 'Right. That measures the real goal, accounts for withdrawals and checks for heterogeneity across offices.' },
          { text: 'Sign-ups jumped sharply in the very first month after the switch.', misconception: 'A changed click = a better outcome', feedback: 'Sign-ups are the behaviour that changed. Whether people end up better off needs longer-run outcomes, including withdrawals.' },
          { text: 'One famous study at another company found a very large default effect on retirement saving.', misconception: 'One study settles it', feedback: 'One study shows an effect in one setting. Across 58 studies, effects varied, including none and the opposite direction.' },
          { text: 'Most staff in every office left the default amount unchanged.', misconception: 'Staying on a default reveals preference', feedback: 'That shows the default was sticky, not that it fit people. Inertia and an implied recommendation could explain it too.' },
        ],
      },
      retry: {
        prompt: 'In the meta-analysis, some default studies found no effect, and a few found the opposite. What’s the most reasonable takeaway?',
        options: [
          { text: 'On average they shift choices, but effects vary: test locally.', correct: true, feedback: 'Yes. A meaningful average effect and real variation can both be true. That’s why local testing matters.' },
          { text: 'Defaults don’t really work, and the average effect is just an illusion.', misconception: 'Mixed results mean no effect', feedback: 'Variation isn’t the same as no effect. The average was meaningful; it just wasn’t uniform.' },
          { text: 'Defaults always work, so the studies that found nothing must have been badly flawed.', misconception: 'Dismissing inconvenient results', feedback: 'Different settings, people and designs can genuinely produce different effects. That’s heterogeneity, not necessarily bad studies.' },
          { text: 'The best default works the same for everyone, so find it once.', misconception: 'One design fits all', feedback: 'Income, experience, culture and the ability to opt out may change how a default plays out. There may be no one-size answer.' },
        ],
      },
      trails: [
        {
          id: 'be-evidence-scale',
          q: 'Do nudges work as well when governments run them at scale?',
          a: 'Less well, on average. DellaVigna and Linos compared trials run by two large US nudge units, covering over 23 million people, with nudges published in academic journals. Journal studies averaged an 8.7 percentage-point effect; the nudge units averaged 1.4 points. Publication bias in the journals could explain the whole gap.',
          sources: [{ label: 'DellaVigna & Linos (2022), RCTs to Scale', url: 'https://www.nber.org/papers/w27594' }],
        },
        {
          id: 'be-evidence-units',
          q: 'What is a “nudge unit”?',
          a: 'A government agency that uses behavioral economics to reform public administration, often through simple changes such as how a default option is set. Several countries have them, including the UK and the US. Two large US units tested their changes in randomised trials, which researchers later analysed together.',
          sources: [{ label: 'NobelPrize.org, Economic Sciences 2017: popular information', url: 'https://www.nobelprize.org/prizes/economic-sciences/2017/popular-information/' }, { label: 'DellaVigna & Linos (2022), RCTs to Scale', url: 'https://www.nber.org/papers/w27594' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, no retirement plan this time. An energy company switches new customers onto a greener electricity tariff by default; customers can switch back in a few clicks. The details are made up.',
    check: {
      prompt: 'A year later, most new customers are still on the green tariff. What can the company reasonably conclude?',
      options: [
        { text: 'The default shifted behaviour; whether people prefer it needs checking.', correct: true, feedback: 'Right. The default clearly mattered. Why people stayed, and who bears the cost, are separate questions.' },
        { text: 'Customers clearly prefer the green tariff, or they would have switched back.', misconception: 'Staying on a default reveals preference', feedback: 'Effort, inertia or an implied recommendation could also keep people there. Staying doesn’t prove a considered preference.' },
        { text: 'Customers were forced onto it, so it tells us nothing about choice.', misconception: 'A default is a mandate', feedback: 'Customers could switch back in a few clicks. A default changes the effort of choosing, not the set of choices.' },
        { text: 'Defaults will now work just as well for every other product the company sells.', misconception: 'One design fits all', feedback: 'Effects vary with context, product and people. A result for one tariff doesn’t guarantee the same elsewhere.' },
      ],
    },
    retry: {
      prompt: 'A council proposes cutting its bus subsidy and sending friendly reminder letters instead, since “nudges are cheaper”. What does the evidence suggest?',
      options: [
        { text: 'Nudges can help, but they don’t replace adequate resources or fair incentives.', correct: true, feedback: 'Yes. Public agencies such as the OECD recommend diagnosing the problem and considering structural tools, not treating a nudge as a replacement.' },
        { text: 'Good idea: behavioral economics shows that nudges beat money every single time.', misconception: 'Incentives stop mattering', feedback: 'Prices still matter. Cutting the subsidy changes the payoff; a letter may not make up for it.' },
        { text: 'Bad idea: nudges never work, so the letters would simply be wasted.', misconception: 'Nudges never matter', feedback: 'Choice architecture can shift behaviour. The problem is treating it as a replacement for resources, not using it at all.' },
        { text: 'Fine, as long as the share of reminder letters that residents actually open goes up.', misconception: 'A changed click = a better outcome', feedback: 'Opened letters aren’t the goal. Whether people can still get where they need to go is the outcome to measure.' },
      ],
    },
  },
  recap: 'Behavioral economics keeps economic models but tests how limited attention, defaults and framing change real choices, while incentives still matter, and every effect is an average from a setting that needs checking for who it helps and whether it lasts.',
};
