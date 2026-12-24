// Lesson: psychology-of-regret. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['psychology-of-regret'] = {
  title: 'Regret, through one decision',
  minutes: 10,
  scenario: {
    name: 'Nadia and the evening course',
    setup: 'Nadia, 38, works in an accounts team. Her manager offers her a place on a six-month evening course that could open up a new role. Nadia, her colleagues and every outcome here are made up. The studies you’ll meet along the way are real.',
  },
  interactives: {
    paths: {
      type: 'stepper',
      prompt: 'Play the decision both ways. **Reach both endings** to continue.',
      note: 'An illustrative decision tree. The endings describe average patterns from studies, not predictions about any one person.',
      predict: {
        prompt: 'Guess first: which choice is more likely to leave Nadia with regrets?',
        options: ['Enrolling', 'Declining', 'Either one could'],
      },
      start: 'offer',
      nodes: {
        offer: {
          text: 'Nadia’s manager offers her a place on the six-month evening course. Saying yes means giving up her calm, stable schedule. What does she do?',
          choices: [{ label: 'Enrol', to: 'enrol' }, { label: 'Decline', to: 'decline' }],
        },
        enrol: {
          text: 'She enrols. By month two the evenings are exhausting, and the new role she hoped for isn’t on offer this year.',
          choices: [{ label: 'How does it feel right now?', to: 'enrolNow' }],
        },
        enrolNow: {
          text: 'Right now the regret is about **action**: “I shouldn’t have signed up.” The consequences are vivid, every tired evening.',
          choices: [{ label: 'Fast-forward ten years', to: 'enrolLater' }],
        },
        enrolLater: {
          text: 'Ten years on, looking back. On average, long-term life regrets in classic studies leaned towards things people *didn’t* do, so this action regret may have faded. Or not: an average can’t say how Nadia’s will go.',
        },
        decline: {
          text: 'She declines and keeps her calm evenings. First, relief. Then her colleague Tom finishes the course and moves into a role Nadia would have loved.',
          choices: [{ label: 'How does it feel right now?', to: 'declineNow' }],
        },
        declineNow: {
          text: 'Right now the sting is real but quieter: there’s no single act she can point to. Tom’s new role supplies a vivid “what if”.',
          choices: [{ label: 'Fast-forward ten years', to: 'declineLater' }],
        },
        declineLater: {
          text: 'Ten years on: “I wish I’d enrolled.” Classic studies found long-term life regrets leaned towards **inaction**: an unchosen possibility can linger as “what might have been”. An average, not a prediction for Nadia.',
        },
      },
      minEndings: 2,
      observe: 'Both paths can end in regret, of different kinds. Action regrets tend to be vivid soon after; inaction regrets tend to linger when people look back on their lives. That’s an average pattern, and a later replication found it weaker and less consistent than the classic studies.',
    },
  },
  glossary: {
    'counterfactual-emotion': { term: 'Counterfactual emotion', def: 'A feeling that depends on imagining how events might have turned out differently, as in “if only I hadn’t been so hasty”. Such counterfactual thinking often brings regret or disappointment, and sometimes relief.', source: { label: 'APA Dictionary of Psychology, counterfactual thinking', url: 'https://dictionary.apa.org/counterfactual-thinking' } },
    'opportunity-cost': { term: 'Opportunity cost', def: 'The value of the next best alternative you give up when you make a choice.', source: { label: 'OpenStax, Principles of Economics 3e: how individuals make choices', url: 'https://openstax.org/books/principles-economics-3e/pages/2-1-how-individuals-make-choices-based-on-their-budget-constraint' } },
    'loss-aversion': { term: 'Loss aversion', def: 'The tendency to go to disproportionate lengths to avoid perceived losses, so a loss weighs more than an equal gain. It is one of the central findings of behavioural economics.', source: { label: 'APA Dictionary of Psychology, behavioral economics', url: 'https://dictionary.apa.org/behavioral-economics' } },
    preregistration: { term: 'Preregistration', def: 'Publishing a study’s research plan in a registry before the study is run. It separates planned analyses from unplanned ones, which makes the results more transparent and credible.', source: { label: 'Center for Open Science, Preregistration', url: 'https://www.cos.io/initiatives/prereg' } },
    'meta-analysis': { term: 'Meta-analysis', def: 'A statistical method that combines the results of many studies of the same effect into a single overall estimate, or a distribution of estimates.', source: { label: 'APA Dictionary of Psychology, meta-analysis', url: 'https://dictionary.apa.org/meta-analysis' } },
    'longitudinal-study': { term: 'Longitudinal study', def: 'A study that follows the same people over a period of time, sometimes several years, measuring the same things repeatedly.', source: { label: 'APA Dictionary of Psychology, longitudinal design', url: 'https://dictionary.apa.org/longitudinal-design' } },
    'hedonic-adaptation': { term: 'Hedonic (affective) adaptation', def: 'The processes by which emotional reactions weaken after one or more exposures to an emotional event. Wilson and Gilbert argue that making sense of an event is a key part of adapting to it.', source: { label: 'Wilson & Gilbert (2008), Explaining away: a model of affective adaptation', url: 'https://doi.org/10.1111/j.1745-6924.2008.00085.x' } },
  },
  concepts: [
    {
      id: 'pr-counterfactual',
      title: 'Regret needs an imagined alternative',
      takeaway: 'Regret compares what happened with an imagined better outcome of your own choice. Without the choice it’s closer to disappointment; it isn’t simply loss aversion.',
      hook: 'Six months after turning the course down, Nadia hears that Tom, who took it, has moved into the role she’d have loved. She thinks: “If I’d said yes, that could be me.”',
      predict: {
        prompt: 'Quick guess (no score): would Nadia feel the same if the company had cancelled the course, so she never had a choice?',
        options: ['Yes, exactly the same', 'Something different: more like disappointment', 'She’d feel nothing at all'],
        reveal: 'Most likely something different. Without a choice of her own, there’s no “if only I had chosen differently”. That’s closer to **disappointment**: unhappiness about an outcome, without the personal-choice comparison at the heart of regret.',
      },
      explain: [
        '**Regret** is the sting of comparing what happened with an imagined better outcome: “if I had chosen differently…”. It’s a **[[counterfactual emotion|counterfactual-emotion]]**: it depends on picturing an alternative, not just disliking a result.',
        'Personal control tends to matter; that’s what separates regret from disappointment about an outcome you didn’t choose. Researchers also separate **experienced regret**, looking back, from **anticipated regret**, imagining how a future choice might feel.',
        'Every choice has an **[[opportunity cost|opportunity-cost]]**: picking one path forgoes others, and the unchosen one becomes a “what if” benchmark. But regret isn’t just **[[loss aversion|loss-aversion]]**, weighting losses more than gains. It adds personal choice and an imagined alternative.',
      ],
      visual: { panel: 0, caption: 'Regret is counterfactual: the path taken, beside a faint imagined alternative. A conceptual drawing.' },
      sources: [{ label: 'Yeung & Feldman (2022), regret in action versus inaction', url: 'https://doi.org/10.1525/collabra.37122' }],
      example: {
        title: 'Taking Nadia’s regret apart',
        steps: [
          { text: '**What happened:** she declined the course and kept her stable schedule.' },
          { text: '**The imagined alternative:** she enrols and, like Tom, moves into the role she wanted. Tom’s success makes that alternative vivid.' },
          { text: '**The personal choice:** she was offered the place and said no. That’s what turns “what a shame” into “if only I had”.' },
          { text: '**The comparison:** reality versus the imagined better path. Take away the choice or the alternative, and what’s left is closer to disappointment.' },
        ],
      },
      check: {
        prompt: 'What makes Nadia’s feeling regret rather than simple disappointment?',
        options: [
          { text: 'She compares reality with a better outcome of her own choice.', correct: true, feedback: 'Right. Regret needs an imagined alternative and a sense of personal choice. Remove either and the feeling is closer to disappointment.' },
          { text: 'The outcome turned out badly for her, and that is what regret means.', misconception: 'Any bad outcome = regret', feedback: 'A bad outcome on its own produces disappointment. Regret adds an imagined alternative and her own choice: “if I had chosen differently…”.' },
          { text: 'She lost something, and losses always hurt more than equal gains.', misconception: 'Regret = loss aversion', feedback: 'Loss aversion is weighting losses more than equal gains. Regret adds a choice you made and an imagined alternative to it. Not every forgone benefit produces regret.' },
          { text: 'Tom got the role and she didn’t, so she’s really comparing herself with him.', misconception: 'Regret = comparing yourself with others', feedback: 'Tom makes the alternative vivid, but the comparison at the heart of regret is between her actual path and the path she could have chosen, not between her and Tom.' },
        ],
      },
      retry: {
        prompt: 'Which of these is **anticipated** regret?',
        options: [
          { text: 'Before deciding, Nadia imagines how she’d feel if she declined and missed out.', correct: true, feedback: 'Yes. Anticipated regret is imagining how a future choice might feel, and it can shape decisions before they’re made.' },
          { text: 'A year later, Nadia looks back on the course she declined and wishes she’d said yes.', misconception: 'Mixing up experienced and anticipated regret', feedback: 'That’s experienced regret: looking back at a choice already made. Anticipated regret happens before the choice.' },
          { text: 'Nadia feels low because a storm cancelled her holiday.', misconception: 'Disappointment = regret', feedback: 'No choice of hers caused the cancellation, so that’s disappointment. Regret, anticipated or experienced, involves a personal choice.' },
        ],
      },
      trails: [
        {
          id: 'pr-counterfactual-medals',
          q: 'Can someone who did better feel worse because of what they imagine?',
          a: 'Yes. Medvec, Madey and Gilovich analysed medallists at the 1992 Summer Olympics and found bronze medallists tended to be happier than silver medallists. Their explanation: the silver medallist’s most compelling alternative is winning gold, while the bronze medallist’s is finishing without a medal.',
          sources: [{ label: 'Medvec, Madey & Gilovich (1995), counterfactual thinking among Olympic medalists', url: 'https://doi.org/10.1037/0022-3514.69.4.603' }],
        },
        {
          id: 'pr-counterfactual-brain',
          q: 'Is a particular part of the brain involved in regret?',
          a: 'Evidence points to the orbitofrontal cortex. In a gambling task, Camille and colleagues found healthy people reported regret and chose to minimise future regret. Patients with damage to the orbitofrontal cortex did not report regret or anticipate negative consequences of their choices.',
          sources: [{ label: 'Camille et al. (2004), the orbitofrontal cortex and regret', url: 'https://doi.org/10.1126/science.1094550' }],
        },
      ],
    },
    {
      id: 'pr-action-inaction',
      title: 'Regretting what you did, or didn’t do',
      takeaway: 'Regret can follow action or inaction. On average, recent regrets leaned towards actions and lifelong regrets towards inactions, but it’s a variable pattern, not a law.',
      hook: 'Rewind to the day of the offer. Nadia could enrol or decline. Is either choice regret-proof? Try both paths before reading on.',
      activity: { id: 'paths', placement: 'before-explain' },
      explain: [
        'Regret can follow **action** (doing something that turns out badly) or **inaction** (not doing something that might have helped).',
        'Classic studies found recent regrets leaned towards action, like “I shouldn’t have sent that message”, while long-term life regrets leaned towards inaction, like “I wish I’d applied”. Action’s consequences may be vivid right away; an unchosen possibility can linger as “what might have been”.',
        'It isn’t a law. A [[preregistered|preregistration]] replication supported the pattern in several studies but not all, with weaker effects that varied with how regret was measured. And a population pattern doesn’t predict one person’s regret.',
      ],
      sources: [{ label: 'Yeung & Feldman (2022), preregistered replication', url: 'https://doi.org/10.1525/collabra.37122' }],
      example: {
        title: 'Two kinds of regret, two time-scales',
        steps: [
          { text: '**Action, short term:** Nadia enrols and the evenings are exhausting. “I shouldn’t have signed up” is vivid now, with concrete costs every week.' },
          { text: '**Inaction, short term:** she declines. Relief first; then Tom’s new role supplies a “what if”.' },
          { text: '**Long term, on average:** in classic studies, the regrets people named from their whole lives leaned towards things they didn’t do.' },
          { text: '**But:** that’s an average from particular measures. It doesn’t tell Nadia which choice she’ll regret, or whether she’ll regret either.' },
        ],
      },
      check: {
        prompt: 'Which statement best fits the research on action and inaction regrets?',
        options: [
          { text: 'On average, recent regrets leaned to actions and lifelong ones to inactions; it varies.', correct: true, feedback: 'Right. It’s a population tendency that replicated in some studies but not all, with weaker effects that depend on how regret is measured.' },
          { text: 'People always regret what they didn’t do more than what they did.', misconception: 'Inaction regret is a universal law', feedback: 'That’s the popular slogan, and it overstates the evidence. Recent regrets leaned towards action, and a replication found the time pattern weaker and less consistent.' },
          { text: 'Taking action means you won’t end up with regrets later on.', misconception: 'Action avoids regret', feedback: 'The decision tree showed otherwise: actions can bring vivid regret too, especially soon after. Neither path guarantees freedom from regret.' },
          { text: 'The research can tell Nadia which of her two options she’ll regret, if she’s like the average person.', misconception: 'Group patterns predict individuals', feedback: 'A population pattern doesn’t predict one person’s regret. Her values, her outcomes and the alternatives she can imagine all matter.' },
        ],
      },
      retry: {
        prompt: 'A friend says: “Science proves you’ll regret the chances you didn’t take, so always say yes.” What’s wrong with that?',
        options: [
          { text: 'It turns an average, variable pattern into a rule, and ignores that actions get regretted too.', correct: true, feedback: 'Exactly. The pattern is a tendency that didn’t replicate everywhere, and it says nothing about which choice fits a particular person.' },
          { text: 'Nothing. Regret over inaction is a proven law of human nature.', misconception: 'Inaction regret is a universal law', feedback: 'A preregistered replication supported the classic pattern in several studies but not all, and effects were weaker. It’s a tendency, not a law.' },
          { text: 'It should say “always say no”, because action regrets come first.', misconception: 'Flipping to the opposite rule', feedback: 'Swapping one blanket rule for another has the same problem. The research describes patterns, not advice about which way to decide.' },
        ],
      },
      trails: [
        {
          id: 'pr-action-inaction-why',
          q: 'Why might inaction regrets loom larger over the years?',
          a: 'Gilovich and Medvec argued several processes combine. Over time, the pain of regrettable actions tends to fade, while the pain of regrettable inactions is bolstered. The two kinds of regret also differ in how easily they come to mind when people look back.',
          sources: [{ label: 'Gilovich & Medvec (1995), The experience of regret', url: 'https://doi.org/10.1037/0033-295X.102.2.379' }],
        },
        {
          id: 'pr-action-inaction-omission',
          q: 'Do people prefer harm from doing nothing over harm from acting?',
          a: 'Often, a pattern called **omission bias**. In a study by Ritov and Baron, people were reluctant to vaccinate a hypothetical child when the vaccine itself could cause death, even when that was much less likely than death from the disease. The authors saw it as over-applying the distinction between acts and omissions.',
          sources: [{ label: 'Ritov & Baron (1990), Reluctance to vaccinate: omission bias and ambiguity', url: 'https://doi.org/10.1002/bdm.3960030404' }],
        },
      ],
    },
    {
      id: 'pr-opportunity',
      title: 'Where regret lingers',
      takeaway: 'Regrets cluster where people see opportunity for change, and regret fades less while the goal is still attainable. Regret tracks perceived options, not a “right” path.',
      hook: 'A year on, Nadia learns the course runs again every spring. Her regret, which had been fading, flares right back up: “I could still do this.”',
      explain: [
        'A [[meta-analysis]] found regrets cluster where people perceive **opportunity for change**: education, career, romance, parenting and the self. That ties regret to the options people believe they have, not to proof of a “right” path.',
        'Over time, regret often fades. In one [[longitudinal study|longitudinal-study]], immediate regret declined, but **less** when the related goal was still attainable. An open door can keep the comparison active.',
        'That cuts both ways. Regret can make a lesson salient for future choices, and a reachable goal gives it somewhere to go. It can also keep someone replaying a choice. These are trade-offs, not advice.',
      ],
      sources: [
        { label: 'Roese & Summerville (2005), what we regret most', url: 'https://doi.org/10.1177/0146167205274693' },
        { label: 'Summerville (2011), regret over time', url: 'https://doi.org/10.1177/1948550611405072' },
      ],
      example: {
        title: 'Why the spring course changes things',
        steps: [
          { text: '**Before the news:** the course seemed gone for good. Nadia’s regret was fading, as regret often does.' },
          { text: '**After the news:** the goal is attainable again. The “what if” isn’t only about the past any more; it’s a live option.' },
          { text: '**What the research suggests, on average:** regret about a still-attainable goal declines less, perhaps because something can still be done about it.' },
          { text: '**What it doesn’t tell her:** whether to enrol. That depends on what she values now, her constraints and how she weighs those evenings.' },
        ],
      },
      check: {
        prompt: 'Why might Nadia’s regret flare up when she learns the course runs every spring?',
        options: [
          { text: 'The goal is attainable again, so the comparison stays active.', correct: true, feedback: 'Right. An open door keeps the comparison between her actual and possible path active. Regret tracks perceived opportunity.' },
          { text: 'Regret always grows stronger the longer you carry it around.', misconception: 'Regret only grows', feedback: 'In the longitudinal study, immediate regret declined over time. It declined less, not more, when the related goal stayed attainable.' },
          { text: 'It shows that declining the course was the wrong choice all along, and now she knows it.', misconception: 'Regret proves the choice was wrong', feedback: 'Regret doesn’t prove a choice was wrong. It reflects a comparison with an imagined alternative, kept alive here by an open opportunity.' },
          { text: 'Career regrets are the only regrets that really last.', misconception: 'Only some life areas count', feedback: 'Career is one of several areas where regrets cluster, alongside education, romance, parenting and the self. What they share is perceived opportunity for change.' },
        ],
      },
      retry: {
        prompt: 'Regrets cluster in education, career, romance, parenting and the self. What does the research link that clustering to?',
        options: [
          { text: 'These are areas where people perceive opportunity for change, so alternatives feel within reach.', correct: true, feedback: 'Yes. The clustering ties regret to perceived options, not to proof that there’s one right life path.' },
          { text: 'These are the areas of life where people make the most mistakes.', misconception: 'Regret measures mistakes', feedback: 'Regret isn’t a count of mistakes. It reflects comparing reality with imagined alternatives, and those feel most alive where change seems possible.' },
          { text: 'These areas reveal which life choices are the correct ones.', misconception: 'Regret reveals the right path', feedback: 'The research links the pattern to perceived options, explicitly not to proof of a “right” life path.' },
        ],
      },
      trails: [
        {
          id: 'pr-opportunity-maximizers',
          q: 'Do people who always seek the best option feel more regret?',
          a: 'Schwartz and colleagues found that **maximizers**, who strive for the best possible choice, reported more regret and less happiness than **satisficers**, who settle for good enough. Maximizers were also more sensitive to regret in a bargaining game. The study asked whether more options can leave some people feeling worse off.',
          sources: [{ label: 'Schwartz et al. (2002), Maximizing versus satisficing', url: 'https://doi.org/10.1037/0022-3514.83.5.1178' }],
        },
        {
          id: 'pr-opportunity-valued',
          q: 'Do people see regret as entirely bad?',
          a: 'Not usually. Saffrey, Summerville and Roese found people rated regret more favourably than other negative emotions. Out of 12 negative emotions, regret was seen as the most beneficial for making sense of the past, guiding future behaviour, gaining insight into oneself and keeping social harmony.',
          sources: [{ label: 'Saffrey, Summerville & Roese (2008), Praise for regret', url: 'https://doi.org/10.1007/s11031-008-9082-4' }],
        },
      ],
    },
    {
      id: 'pr-limits',
      title: 'What regret research can’t decide for you',
      takeaway: 'Anticipated regret is useful information about what you value, but feelings forecasts are imprecise and group findings can’t make a personal choice.',
      hook: 'Next spring Nadia faces the choice again. She tells herself: “I’ll pick whatever I’ll regret least.” She feels sure she knows how each option will feel.',
      explain: [
        'Anticipated regret can shape choices. It can deter some options or encourage caution, and it can make choosing harder. Avoiding a choice doesn’t guarantee less regret.',
        'Forecasts are shaky. People may misjudge how intense or lasting future feelings will be. Regret also differs from **[[hedonic adaptation|hedonic-adaptation]]**, the broader way feelings shift as we adjust to events.',
        'And the evidence has limits. Studies measure different things, recall can reshape remembered alternatives, and cultures differ: a four-country study found similar ingredients but different triggers. Research can’t settle a personal decision without that person’s values.',
      ],
      visual: { panel: 2, caption: 'Personal values matter: group findings don’t prescribe one right choice. A conceptual drawing.' },
      sources: [
        { label: 'Wilson & Gilbert (2008), affective adaptation', url: 'https://doi.org/10.1111/j.1745-6924.2008.00085.x' },
        { label: 'Breugelmans et al. (2014), regret across cultures', url: 'https://doi.org/10.1037/a0038221' },
      ],
      example: {
        title: 'Using regret as information, not a verdict',
        steps: [
          { text: '**What her anticipated regret tells her:** missing the course again would sting, so the role matters to her. That’s useful information about her values.' },
          { text: '**What it can’t tell her:** exactly how strong or lasting either feeling will be. People can misjudge that.' },
          { text: '**What the research can’t tell her:** which option is right for her. Averages from study samples don’t include her family, money or energy.' },
          { text: '**A better question than “least regret?”**: what does she want, what does each option cost, and which costs can she live with?' },
        ],
      },
      check: {
        prompt: 'Is “pick whatever I’ll regret least” a reliable rule for Nadia?',
        options: [
          { text: 'Not on its own: people misjudge future feelings, and her values decide.', correct: true, feedback: 'Right. Regret forecasts can highlight what matters to her, but they’re imprecise, and research can’t replace her own values and constraints.' },
          { text: 'Yes, because anticipated regret predicts how strong and how lasting future feelings will be.', misconception: 'Feelings forecasts are accurate', feedback: 'People may misjudge how intense or lasting future feelings will be. Anticipated regret is a signal, not an accurate forecast.' },
          { text: 'Yes, and if she simply avoids deciding, she avoids regret.', misconception: 'Avoidance prevents regret', feedback: 'Not deciding is itself a choice, and avoidance doesn’t guarantee less regret. Inaction can be regretted too.' },
          { text: 'No, because regret is pure noise that she should ignore.', misconception: 'Regret is meaningless', feedback: 'Regret can make what matters salient and highlight a lesson for future choices. The problem is treating its forecast as precise, not using it at all.' },
        ],
      },
      retry: {
        prompt: 'A survey asks 1,000 people to recall their biggest life regret. What can it NOT tell you?',
        options: [
          { text: 'Exactly how they felt at the time, or what any one reader will come to regret.', correct: true, feedback: 'Yes. Recall can reshape remembered alternatives, one snapshot misses how regret changes, and averages can’t predict an individual.' },
          { text: 'Anything at all, since recalled regrets are simply made up.', misconception: 'Recall is worthless', feedback: 'Recalled regrets are real data about what people regret looking back. They just aren’t a perfect record of past feelings, or a prediction for you.' },
          { text: 'Nothing: with 1,000 people, the answers apply to everyone.', misconception: 'Big samples give universal answers', feedback: 'Sample size doesn’t fix what’s being measured. Different methods capture different things, and cultures can differ in what triggers regret.' },
        ],
      },
      trails: [
        {
          id: 'pr-limits-subway',
          q: 'Do we overestimate how much regret we will feel?',
          a: 'Often. Gilbert and colleagues found subway riders overestimated how much more regret and self-blame they would feel if they “nearly caught” their train than if they “clearly missed” it. People may be better at avoiding regret than they think, so paying to avoid future regret may buy emotional insurance they don’t need.',
          sources: [{ label: 'Gilbert et al. (2004), the misprediction of regret', url: 'https://doi.org/10.1111/j.0956-7976.2004.00681.x' }],
        },
        {
          id: 'pr-limits-impact-bias',
          q: 'Why are predictions about future feelings so often off?',
          a: 'Wilson and Gilbert describe an **impact bias**: people overestimate how intense and long-lasting their emotional reactions will be. One cause is focalism, underestimating how much other events will also shape their thoughts and feelings. Another is failing to anticipate how quickly they will make sense of events and recover.',
          sources: [{ label: 'Wilson & Gilbert (2005), Affective forecasting', url: 'https://doi.org/10.1111/j.0963-7214.2005.00355.x' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation. Your friend Omar has been offered a year working abroad.',
    check: {
      prompt: 'Omar says: “If I stay, I’ll regret it forever. Research proves people regret what they don’t do.” What’s the best reply?',
      options: [
        { text: 'Lifelong regrets lean towards inaction on average, but that’s no forecast. What do you value?', correct: true, feedback: 'Yes. It uses the evidence honestly, as an average, and puts Omar’s own values and constraints back at the centre.' },
        { text: 'You’re right: always take the action, because regret over inaction lasts forever and regret over action fades.', misconception: 'Inaction regret is a universal law', feedback: 'The pattern is an average that didn’t replicate in every study. It can’t promise Omar which choice he’ll regret.' },
        { text: 'Staying is the safer choice, because regrets about actions hurt more.', misconception: 'Action regret is worse', feedback: 'Action regrets tend to be vivid soon after, but that doesn’t make staying safer overall. Neither path guarantees freedom from regret.' },
        { text: 'It doesn’t matter, since you’ll get used to whatever you pick.', misconception: 'Adaptation makes choices meaningless', feedback: 'Feelings can shift as people adjust, but that doesn’t make the choice meaningless. His values and what each path offers still count.' },
      ],
    },
    retry: {
      prompt: 'Omar goes abroad. Months later the company cancels the project and sends everyone home early. He feels miserable. Is that regret?',
      options: [
        { text: 'Mostly disappointment: the cancellation wasn’t his choice.', correct: true, feedback: 'Right. Regret needs his own choice and an imagined alternative. An outcome imposed on him is closer to disappointment, unless he dwells on his decision to go.' },
        { text: 'Yes, because any bad outcome counts as regret.', misconception: 'Any bad outcome = regret', feedback: 'A bad outcome alone produces disappointment. Regret adds a personal choice and an imagined better alternative to it.' },
        { text: 'Yes, because he lost income and a year abroad, and losses hurt more than equal gains.', misconception: 'Regret = loss aversion', feedback: 'Weighting losses more is loss aversion. Regret is a different comparison: a choice you made versus an imagined alternative.' },
      ],
    },
  },
  recap: 'Regret compares what happened with an imagined better path you could have chosen; it can follow action or inaction, lingers where opportunity seems open, and is useful information about what you value, but research patterns can’t make the choice for you.',
};
