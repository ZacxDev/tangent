// Lesson: loss-aversion. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['loss-aversion'] = {
  title: 'Loss aversion, one small bet at a time',
  minutes: 10,
  scenario: {
    name: 'Rosa’s month of small bets',
    setup: 'Rosa works at a busy design studio. This month brings a bonus, a colleague called Theo who likes a coin-flip bet, and a free studio mug. Each one puts a gain or a loss in front of her. Rosa, Theo and every amount are made up for illustration.',
  },
  interactives: {
    bonus: {
      type: 'compare',
      prompt: 'Rosa and Dan each receive a **$100** bonus. Rosa expected $120; Dan expected $80. View each one’s version.',
      facts: [
        { id: 'money', label: 'Bonus received' },
        { id: 'ref', label: 'Reference point (what they expected)' },
        { id: 'coded', label: 'Coded relative to that' },
        { id: 'feel', label: 'What prospect theory suggests' },
      ],
      scenarios: [
        { id: 'dan', label: 'Dan expected $80', values: { money: '$100', ref: '$80', coded: 'A **gain** of $20', feel: 'Good news' } },
        { id: 'rosa', label: 'Rosa expected $120', values: { money: '$100', ref: '$120', coded: 'A **loss** of $20', feel: 'Bad news, and a $20 loss may weigh more than Dan’s $20 gain' } },
      ],
      predict: {
        prompt: 'Which rows do you expect to change?',
        options: ['The money', 'Everything except the money', 'Nothing, $100 is $100'],
      },
      observe: 'The money is identical. Only the reference point moved, and with it whether $100 counts as a gain or a loss. That’s the first idea in [[prospect theory]]: outcomes are judged as changes, not as final totals.',
    },
    flips: {
      type: 'stepper',
      prompt: 'Theo offers you two coin-flip bets with a fair coin. **There are no wrong answers.** Choose the way you honestly would.',
      start: 'o1',
      nodes: {
        o1: { text: '**Offer 1.** Heads: you win $20. Tails: you pay Theo $10. Play or pass?', choices: [{ label: 'Play', to: 'o2played' }, { label: 'Pass', to: 'o2passed' }] },
        o2played: { text: '**Offer 2.** Same coin. Heads: you win $10. Tails: you pay Theo $10. Play or pass?', choices: [{ label: 'Play', to: 'pp' }, { label: 'Pass', to: 'pn' }] },
        o2passed: { text: '**Offer 2.** Same coin. Heads: you win $10. Tails: you pay Theo $10. Play or pass?', choices: [{ label: 'Play', to: 'np' }, { label: 'Pass', to: 'nn' }] },
        pp: { text: 'You played both. Offer 1 averages **+$5** a flip and Offer 2 averages **$0**. Nothing here suggests the possible $10 loss loomed larger than the gains.' },
        pn: { text: 'You played Offer 1, averaging **+$5** a flip, and passed on Offer 2, averaging **$0**. That matches the averages: Offer 2 adds risk and gains nothing on average.' },
        np: { text: 'You passed on Offer 1, averaging **+$5**, but played Offer 2, averaging **$0**, with the same $10 downside. That runs against the averages, so something else, like enjoying a flip, may be at work.' },
        nn: { text: 'You passed on both, including Offer 1, which averages **+$5** a flip. One explanation is that the $10 loss weighed more than the $20 gain. But caution about risk could explain it too.' },
      },
      observe: 'Offer 1 risks $10 to win $20 on a fair coin, so it averages +$5. Turning it down fits prospect theory if a loss weighs about twice an equal gain, or more. The next screens show why one choice can’t prove that.',
    },
    weight: {
      type: 'simulator',
      prompt: 'A toy model of how much extra weight losses get. Try **at least four settings**. Find where Offer 1 (win $20, lose $10) tips from worth it to not.',
      inputs: [
        { id: 'win', label: 'Win on heads', min: 10, max: 40, step: 10, value: 20, format: 'money' },
        { id: 'lose', label: 'Lose on tails', min: 10, max: 30, step: 10, value: 10, format: 'money' },
        { id: 'w', label: 'Extra weight on losses', min: 1, max: 3, step: 0.5, value: 1, format: 'x' },
      ],
      outputs: [
        { id: 'avg', label: 'Average result per flip', format: 'money' },
        { id: 'felt', label: 'How it feels in the toy model (above 0 = worth it)', format: 'number', decimals: 1 },
        { id: 'needed', label: 'Win at which it feels break-even', format: 'money' },
      ],
      compute: v => ({
        avg: 0.5 * v.win - 0.5 * v.lose,
        felt: 0.5 * v.win - 0.5 * v.w * v.lose,
        needed: v.w * v.lose,
      }),
      goal: { explore: 4 },
      predict: {
        prompt: 'At what loss weight do you think Offer 1 stops feeling worth it?',
        options: ['Anything above 1×', 'Above 2×', 'Never, since it averages +$5'],
      },
      observe: 'In this toy model a fair flip feels worth it only when the win is bigger than the loss times the weight. For Offer 1 that tipping point is 2×. Small changes in the weight flip the decision, which is why its real size matters, and why it’s disputed.',
      note: 'A toy model: straight-line values, a fair coin, no probability weighting or diminishing sensitivity. A weight near 2 is an average across many studies’ methods, not anyone’s true number.',
    },
  },
  glossary: {
    'prospect-theory': { term: 'Prospect theory', def: 'Daniel Kahneman and Amos Tversky’s theory of choice under risk. It values outcomes as gains and losses from a reference point, rather than as final wealth, and replaces probabilities with decision weights.', source: { label: 'Kahneman & Tversky (1979), Prospect Theory', url: 'https://doi.org/10.2307/1914185' } },
    'framing': { term: 'Framing', def: 'Presenting the same decision problem in different ways, for example in terms of lives saved or lives lost. Different frames can predictably shift which option people prefer.', source: { label: 'Tversky & Kahneman (1981), The framing of decisions and the psychology of choice', url: 'https://doi.org/10.1126/science.7455683' } },
    'status-quo-bias': { term: 'Status quo bias', def: 'The tendency to stick with the current state of affairs more often than its merits alone would predict. Both experiments and real choices of health and retirement plans show it.', source: { label: 'Samuelson & Zeckhauser (1988), Status quo bias in decision making', url: 'https://doi.org/10.1007/BF00055564' } },
    'endowment-effect': { term: 'Endowment effect', def: 'The finding that people typically ask much more to give up something they own than they would pay to get it. It was famously shown by giving people coffee mugs.', source: { label: 'Kahneman, Knetsch & Thaler (1990), Experimental tests of the endowment effect', url: 'https://doi.org/10.1086/261737' } },
    'meta-analysis': { term: 'Meta-analysis', def: 'The statistical combination of results from two or more separate studies into one overall estimate.', source: { label: 'Cochrane Handbook, Chapter 10: Analysing data and undertaking meta-analyses', url: 'https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-10' } },
  },
  concepts: [
    {
      id: 'la-reference',
      title: 'Gains and losses from where you stand',
      takeaway: 'Prospect theory judges outcomes as gains or losses from a reference point, such as an expectation, a goal or the status quo, not as final totals.',
      hook: 'Rosa and her colleague Dan each get a $100 bonus. Dan grins all afternoon. Rosa feels oddly flat, as if she’d lost something. Same money, opposite moods.',
      activity: { id: 'bonus', placement: 'before-explain' },
      explain: [
        'In **prospect theory**, people evaluate outcomes as **changes from a reference point**, not simply as final wealth.',
        'The reference point can be the status quo, an expectation, a goal or a recent outcome. Against an $80 expectation, $100 is a gain; against $120, it’s a loss.',
        'Wording can shift the baseline too. **[[Framing|framing]]** can make one reference point stand out and change how equivalent outcomes are represented.',
      ],
      analogy: 'The same 15°C day feels warm in March and chilly in July. The thermometer didn’t change; what you were comparing it with did.',
      visual: { panel: 0, caption: 'A balanced reference point with a gain on one side and a loss on the other.' },
      sources: [{ label: 'Kahneman & Tversky (1979), Prospect Theory', url: 'https://doi.org/10.2307/1914185' }],
      example: {
        title: 'Coding the same $100 two ways',
        steps: [
          { text: '**Find each reference point.** Dan expected $80. Rosa expected $120.' },
          { text: '**Subtract.** Dan: $100 − $80 = **+$20**, a gain. Rosa: $100 − $120 = **−$20**, a loss.' },
          { text: '**Notice what didn’t change:** both bank exactly $100. A final-wealth view says they should feel the same.' },
          { text: 'Prospect theory says they don’t, because each judges the bonus against a different starting line.' },
        ],
      },
      check: {
        prompt: 'Why can the same $100 bonus feel like good news to Dan and bad news to Rosa?',
        options: [
          { text: 'They judge it against different reference points: $80 versus $120.', correct: true, feedback: 'Right. Against Dan’s expectation it’s a gain; against Rosa’s it’s a loss. The money is identical.' },
          { text: 'Rosa must have less money overall, so $100 matters less to her.', misconception: 'Only final wealth matters', feedback: 'Nothing here says Rosa is poorer. The difference comes from what each expected, not from their bank balances.' },
          { text: 'Rosa is simply a more negative, harder-to-please person than Dan is.', misconception: 'It’s personality, not the baseline', feedback: 'Personality may play a part, but the scenario changes only expectations. Flip them and the moods would likely flip too.' },
          { text: 'They can’t really feel differently about identical sums of money.', misconception: 'Same money means same value', feedback: 'That’s the final-wealth view prospect theory challenges. Outcomes are judged as changes from a reference point.' },
        ],
      },
      retry: {
        prompt: 'Next year Rosa expects no bonus at all, then gets $60. How would prospect theory code it?',
        options: [
          { text: 'As a $60 gain, because her reference point is now $0.', correct: true, feedback: 'Yes. A lower expectation moves the starting line, so even a smaller bonus can register as a gain.' },
          { text: 'As a $40 loss, compared with this year’s $100.', misconception: 'The reference point is fixed', feedback: 'A recent outcome can be a reference point, but here Rosa expected nothing. Her expectation is the baseline in this case.' },
          { text: 'As a $60 loss, since any bonus under $100 is a loss.', misconception: 'Gains and losses are absolute', feedback: 'Gains and losses aren’t set by a fixed line. They depend on what the outcome is compared with.' },
          { text: 'As neither, since only final wealth counts in the theory.', misconception: 'Only final wealth matters', feedback: 'Prospect theory is built on the opposite idea: outcomes are evaluated as changes from a reference point.' },
        ],
      },
      trails: [
        {
          id: 'la-reference-medals',
          q: 'Why might a bronze medallist look happier than a silver medallist?',
          a: 'Because of what each compares against. Studying the 1992 Summer Olympics, psychologists found bronze medallists tended to look happier than silver medallists. The most compelling alternative for a silver medallist is winning gold; for a bronze medallist, it’s finishing without a medal at all.',
          sources: [{ label: 'Medvec, Madey & Gilovich (1995), When less is more', url: 'https://doi.org/10.1037/0022-3514.69.4.603' }],
        },
        {
          id: 'la-reference-golf',
          q: 'Do reference points shape decisions in real, high-stakes settings?',
          a: 'Professional golf suggests so. Each hole has a natural reference point, par. Analysing over 2.5 million PGA Tour putts, Devin Pope and Maurice Schweitzer found evidence of loss aversion around par, even for Tiger Woods, despite experience, competition and big prize money.',
          sources: [{ label: 'Pope & Schweitzer (2011), Is Tiger Woods loss averse?', url: 'https://doi.org/10.1257/aer.101.1.129' }],
        },
      ],
    },
    {
      id: 'la-loom',
      title: 'Losses can loom larger',
      takeaway: 'Loss aversion is the idea that a loss can weigh more than an equal gain. It can make people turn down a bet that pays off on average.',
      hook: 'At lunch Theo pulls out a coin. “Fair coin. Heads I pay you $20, tails you pay me $10. Want to play?” Before you hear the theory, decide for yourself.',
      activity: { id: 'flips', placement: 'before-explain' },
      explain: [
        'Prospect theory describes a value curve that is **steeper for losses** than for gains near the reference point. So a $10 loss can carry more subjective weight than a $10 gain. That asymmetry is **loss aversion**.',
        'It explains why someone might pass on Offer 1. It averages +$5 a flip, but if the $10 loss feels about as heavy as the $20 gain, the bet feels like a wash.',
        'One choice can’t diagnose it, though. Risk preferences, beliefs about the coin, wording and the reference point all matter too.',
      ],
      sources: [{ label: 'Kahneman & Tversky (1979), Prospect Theory', url: 'https://doi.org/10.2307/1914185' }],
      example: {
        title: 'The average of Offer 1',
        steps: [
          { text: 'A fair coin: heads half the time, tails half the time.' },
          { text: 'Heads: +$20 × ½ = **+$10**. Tails: −$10 × ½ = **−$5**.' },
          { text: 'Add them: +$10 − $5 = **+$5** a flip on average. Over many flips, playing tends to come out ahead.' },
          { text: 'Now suppose the loss feels twice as heavy: −$10 counts like −$20. Then the felt average is +$10 − $10 = **0**. The bet stops feeling worth it.' },
        ],
      },
      check: {
        prompt: 'Rosa turns down Offer 1, which averages +$5 a flip. How does loss aversion explain that?',
        options: [
          { text: 'The possible $10 loss weighs on her more than an equal gain would.', correct: true, feedback: 'Right. Weighted extra, the $10 loss can cancel out the $20 gain, even though the bet averages +$5.' },
          { text: 'She must have miscalculated, wrongly thinking the bet’s average was negative.', misconception: 'Declining means bad arithmetic', feedback: 'Loss aversion doesn’t need a mistake in the sums. She can know it averages +$5 and still find the loss too heavy.' },
          { text: 'She suspects Theo’s coin is probably rigged against her somehow.', misconception: 'Confusing beliefs with loss weighting', feedback: 'That could explain declining, but it’s a belief about the odds, not loss aversion. It’s one reason one choice can’t diagnose it.' },
          { text: 'Losses and gains always weigh the same, so it can’t.', misconception: 'Gains and losses are symmetric', feedback: 'Prospect theory proposes exactly the opposite near the reference point: a steeper curve for losses than for gains.' },
        ],
      },
      retry: {
        prompt: 'Theo raises Offer 1 to: heads win $30, tails lose $10. In the toy calculation, what happens if Rosa feels losses twice as heavily?',
        options: [
          { text: 'It now feels worth it: +$15 − $10 leaves +$5.', correct: true, feedback: 'Yes. A bigger gain can outweigh even a doubled loss. Loss aversion shifts the tipping point; it doesn’t forbid all bets.' },
          { text: 'She will still decline, because loss-averse people never take any bets.', misconception: 'Loss aversion forbids all risks', feedback: 'Loss aversion adds weight to losses, but a large enough gain can still outweigh it. Here the felt value is +$5.' },
          { text: 'It feels worse than before, since the stakes have gone up.', misconception: 'Bigger stakes always feel worse', feedback: 'Only the gain went up; the loss is still $10. That makes the bet feel better, not worse.' },
          { text: 'It’s exactly break-even, since the weight is two.', misconception: 'A weight of two always means break-even', feedback: 'Break-even at 2× happened when the win was twice the loss. Now the win is three times the loss, so it comes out positive.' },
        ],
      },
      trails: [
        {
          id: 'la-loom-brain',
          q: 'Can brain scans show losses weighing more than gains?',
          a: 'One well-known study tried. While people decided on 50/50 gambles, activity in reward-related brain regions rose with potential gains and fell with potential losses. People whose brain responses were more sensitive to losses also showed more loss aversion in their choices.',
          sources: [{ label: 'Tom et al. (2007), The neural basis of loss aversion', url: 'https://doi.org/10.1126/science.1134239' }],
        },
        {
          id: 'la-loom-monkeys',
          q: 'Do animals show loss aversion too?',
          a: 'Possibly. Researchers introduced tokens and trade to a colony of capuchin monkeys. The monkeys responded sensibly to price changes, but with gambles they showed reference dependence and loss aversion. Because they had no prior experience of money, the authors suggest loss aversion may be innate rather than learned.',
          sources: [{ label: 'Chen, Lakshminarayanan & Santos (2006), capuchin monkey trading behavior', url: 'https://doi.org/10.1086/503550' }],
        },
      ],
    },
    {
      id: 'la-not-same',
      title: 'Not risk aversion, not just inertia',
      takeaway: 'Loss aversion is about losses weighing more than gains. Risk aversion, status quo bias and regret are different ideas that can produce similar choices.',
      hook: 'The studio hands out free mugs. Theo forgot his and offers to buy Rosa’s. She asks for more than she’d ever pay for one herself. Also, she always takes a sure $5 over a coin-flip for $0 or $10.',
      explain: [
        '**Risk aversion** is different. Preferring a sure $5 to a 50/50 chance of $0 or $10 involves no loss at all, so it needs no loss aversion to explain it. It can come from gains mattering less as they grow.',
        '**[[Status quo bias|status-quo-bias]]**, sticking with what you have, may come partly from coding change as a loss, but switching costs, inertia, uncertainty and regret can do it too.',
        '**Regret** compares what happened with what the unchosen option would have brought. Anticipating it can make people avoid choices without any loss aversion.',
      ],
      visual: { panel: 1, caption: 'Loss is not the same as risk: two concepts that can look alike in a single choice.' },
      sources: [
        { label: 'Kahneman, Knetsch & Thaler (1990), the endowment effect', url: 'https://doi.org/10.1086/261737' },
        { label: 'Lejarraga & Hertwig (2022), theories of choice and losses', url: 'https://doi.org/10.1177/17456916211001332' },
      ],
      example: {
        title: 'The mug, and what it can and can’t show',
        steps: [
          { text: 'In a classic experiment, people given a mug set higher minimum selling prices than other people’s maximum buying prices, and fewer mugs traded than predicted.' },
          { text: 'This **[[endowment effect]]** fits loss aversion: giving up the mug feels like a loss, buying one feels like a gain.' },
          { text: 'But ownership, attention or framing may also explain it. It fits the idea; it doesn’t prove a single cause.' },
          { text: 'Rosa’s high asking price is the same: consistent with loss aversion, not proof of it.' },
        ],
      },
      check: {
        prompt: 'Rosa always prefers a sure $5 to a 50/50 chance of $0 or $10. What does that show?',
        options: [
          { text: 'Risk aversion: neither option involves a loss.', correct: true, feedback: 'Right. Both outcomes are gains or zero, so there’s no loss to weigh. This is risk aversion, a separate idea.' },
          { text: 'Loss aversion, since she avoids the risky option.', misconception: 'Risk aversion = loss aversion', feedback: 'Avoiding risk isn’t the same as weighting losses. With no possible loss here, loss aversion has nothing to act on.' },
          { text: 'Status quo bias, since the sure option is the default.', misconception: 'Every cautious choice is status quo bias', feedback: 'Nothing here is a current option she’s sticking with. It’s a straight choice between a sure and a risky gain.' },
          { text: 'A miscalculation on her part, since both options average out to exactly the same $5.', misconception: 'Any preference beyond averages is an error', feedback: 'Equal averages don’t make her wrong. People can reasonably weigh risk differently; the averages don’t decide for her.' },
        ],
      },
      retry: {
        prompt: 'Rosa asks $12 for the free mug but would only pay $6 to buy one. Which conclusion fits best?',
        options: [
          { text: 'It fits loss aversion, but ownership, attention or framing could also explain it.', correct: true, feedback: 'Yes. The endowment effect is consistent with loss aversion, but other explanations remain open.' },
          { text: 'It proves that Rosa is loss averse in every part of her life, from money to mugs.', misconception: 'One choice reveals a fixed trait', feedback: 'One pricing gap can’t establish a trait across every choice, and other mechanisms could explain this one.' },
          { text: 'It’s risk aversion, since she won’t take a chance on the mug.', misconception: 'Risk aversion = loss aversion', feedback: 'There’s no gamble here: no coin and no uncertainty. Risk aversion is about uncertain outcomes.' },
          { text: 'It’s regret, since she already wishes she’d sold it.', misconception: 'Every reluctance is regret', feedback: 'Regret compares what happened with an unchosen option. Nothing here has happened yet for her to regret.' },
        ],
      },
      trails: [
        {
          id: 'la-not-same-traders',
          q: 'Does experience in markets make the endowment effect go away?',
          a: 'John List studied two real marketplaces and found that traders with more market experience behaved closer to standard economic predictions. A follow-up experiment suggested that the experience itself, not just who chooses to trade, eliminated the endowment effect.',
          sources: [{ label: 'List (2003), Does market experience eliminate market anomalies?', url: 'https://doi.org/10.1162/00335530360535144' }],
        },
        {
          id: 'la-not-same-investors',
          q: 'Why do investors hold on to losing shares?',
          a: 'It’s called the *disposition effect*: selling winners too soon and holding losers too long. Terrance Odean analysed 10,000 brokerage accounts and found a strong preference for selling winners. Rebalancing and trading costs didn’t explain it, and for taxable investments it lowered after-tax returns.',
          sources: [{ label: 'Odean (1998), Are investors reluctant to realize their losses?', url: 'https://doi.org/10.1111/0022-1082.00072' }],
        },
      ],
    },
    {
      id: 'la-evidence',
      title: 'How big is it, really?',
      takeaway: 'Estimates of loss aversion vary with task, stakes and presentation. An average near 2 is an aggregate, not a universal multiplier, and some researchers dispute the effect’s generality.',
      hook: 'Rosa reads online that “losses hurt exactly twice as much as gains, for everyone.” She wonders whether that number means anything for her coin-flips with Theo.',
      activity: { id: 'weight', placement: 'before-explain' },
      explain: [
        'Studies estimate a loss weight from people’s choices, or compare selling and buying prices. A 2024 [[meta-analysis]] of 607 estimates from 150 papers reported an average near **1.96**: an aggregate across varied methods, not a universal multiplier.',
        'The evidence is debated. One review argues losses are not generally more impactful than equal gains. Another warns of confusion with risk aversion, and of treating the effect as a stable trait.',
        'So results depend on task, stakes, model assumptions and presentation.',
      ],
      visual: { panel: 2, caption: 'Estimates vary: method, domain and stakes all affect the measured effect.' },
      sources: [
        { label: 'Brown et al. (2024), meta-analysis of loss-aversion estimates', url: 'https://doi.org/10.1257/jel.20221698' },
        { label: 'Gal & Rucker (2018), The Loss of Loss Aversion', url: 'https://doi.org/10.1002/jcpy.1047' },
      ],
      example: {
        title: 'Reading “twice as much” carefully',
        steps: [
          { text: '**Where does the 2 come from?** It’s an average across hundreds of estimates using different tasks and methods.' },
          { text: '**Does it describe Rosa?** Not necessarily. Individual estimates vary, and an average can hide people near 1 and people well above 2.' },
          { text: '**Why does it matter?** In the toy model, Offer 1 sat exactly at the tipping point when the weight was 2. A slightly different weight flips the choice.' },
          { text: '**Verdict:** “exactly twice, for everyone” overstates what the evidence supports.' },
        ],
      },
      check: {
        prompt: 'What’s the most accurate reading of the 2024 meta-analysis’s average near 1.96?',
        options: [
          { text: 'An aggregate across methods, not anyone’s fixed number.', correct: true, feedback: 'Right. It summarises a varied literature. It isn’t a constant that applies to every person or choice.' },
          { text: 'Proof that every person weighs losses exactly twice as much as gains.', misconception: 'Loss aversion is a fixed universal ratio', feedback: 'An average across 150 papers can’t pin down any one person’s weight, and results depend on task and presentation.' },
          { text: 'Proof that loss aversion is fake, since the average isn’t exactly 2 and estimates disagree.', misconception: 'An imprecise number means no effect', feedback: 'Variation isn’t the same as absence. The debate is about how general and how large the effect is.' },
          { text: 'A measure of risk aversion, since both concern avoiding bad outcomes.', misconception: 'Risk aversion = loss aversion', feedback: 'Loss-aversion estimates aim to measure the weight on losses versus gains. Confusing the two is one of the critiques researchers raise.' },
        ],
      },
      retry: {
        prompt: 'In the toy model, Offer 1 (win $20, lose $10) feels exactly break-even at a weight of 2. What does that tell Rosa?',
        options: [
          { text: 'Her choice hinges on a weight whose real size is debated.', correct: true, feedback: 'Yes. Near a tipping point, small differences in the weight flip the choice, so a single “true” number matters, and isn’t settled.' },
          { text: 'She should always decline, since losses always count double.', misconception: 'Loss aversion is a fixed universal ratio', feedback: 'At exactly 2× the toy model is indifferent, not negative. And the weight isn’t settled at 2 for everyone.' },
          { text: 'She should always accept, since the bet’s average is +$5.', misconception: 'Only averages matter', feedback: 'The average favours playing, but people may reasonably weigh risk and losses differently. The average doesn’t choose for her.' },
          { text: 'The toy model proves how she really feels about losses.', misconception: 'A model is a measurement', feedback: 'The toy model leaves out probability weighting and diminishing sensitivity. It shows the logic, not Rosa’s actual weight.' },
        ],
      },
      trails: [
        {
          id: 'la-evidence-replication',
          q: 'Has prospect theory held up when the experiments are repeated?',
          a: 'Largely. In 2020 Kai Ruggeri and colleagues re-ran the original 1979 prospect-theory questions with 4,098 people in 19 countries and 13 languages. The results replicated for 94% of items, with somewhat smaller effects, and varied between countries.',
          sources: [{ label: 'Ruggeri et al. (2020), Replicating patterns of prospect theory', url: 'https://doi.org/10.1038/s41562-020-0886-x' }],
        },
        {
          id: 'la-evidence-origin',
          q: 'Who came up with prospect theory?',
          a: 'Psychologists Daniel Kahneman and Amos Tversky, in a 1979 paper. Kahneman received the 2002 economics prize for work on decisions under uncertainty. The prize announcement credits prospect theory to both men, noting that Tversky had died in 1996.',
          sources: [{ label: 'Nobel Prize in Economic Sciences 2002, press release', url: 'https://www.nobelprize.org/prizes/economic-sciences/2002/press-release/' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, with no coins or mugs. Mo pays for a streaming subscription he barely uses. Whenever he thinks about cancelling, he says it feels like losing something.',
    check: {
      prompt: 'Is Mo’s subscription a clear case of loss aversion?',
      options: [
        { text: 'Maybe; inertia or hassle could explain it too.', correct: true, feedback: 'Right. Coding cancellation as a loss may play a part, but several other mechanisms predict the same behaviour.' },
        { text: 'Yes. If cancelling feels like a loss to him, that proves loss aversion is what’s keeping him.', misconception: 'One choice diagnoses loss aversion', feedback: 'How it feels is a clue, not proof. Attending to a loss is not the same as choosing as if it weighs more.' },
        { text: 'No. It’s risk aversion, since cancelling is a gamble.', misconception: 'Risk aversion = loss aversion', feedback: 'Cancelling isn’t really a gamble, and risk aversion is a different idea. The rival explanations here are inertia and hassle.' },
        { text: 'No. Loss aversion only applies to coin-flip bets.', misconception: 'Loss aversion is only about gambles', feedback: 'It has been used to explain ownership, investing and work too, as with the mugs. It’s not limited to bets.' },
      ],
    },
    retry: {
      prompt: 'A council changes a leaflet from “save $50 a year” to “stop losing $50 a year”, and sign-ups rise. What should be checked before crediting loss aversion?',
      options: [
        { text: 'Other differences in wording, salience or audience, and whether the effect replicates.', correct: true, feedback: 'Yes. Good tests vary framing, stakes and presentation and measure reference points, rather than assuming one cause.' },
        { text: 'Nothing. A rise after a loss frame proves loss aversion.', misconception: 'One result diagnoses loss aversion', feedback: 'The new leaflet may differ in more than its frame, and one result may not replicate. Several explanations stay open.' },
        { text: 'Nothing, except whether sign-ups exactly doubled, as they should if losses count twice.', misconception: 'Loss aversion is a fixed universal ratio', feedback: 'There’s no fixed “twice as much” multiplier to test against. Effects vary with context and presentation.' },
        { text: 'Nothing, since the money is the same and wording can’t matter.', misconception: 'Wording can’t matter', feedback: 'The rise suggests wording might matter. The open question is why, which is what careful checks answer.' },
      ],
    },
  },
  recap: 'Prospect theory judges outcomes as gains or losses from a reference point and proposes that losses can weigh more than equal gains, but loss aversion differs from risk aversion, can’t be diagnosed from one choice, and its size is genuinely debated.',
};
