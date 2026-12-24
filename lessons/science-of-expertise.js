// Lesson: science-of-expertise. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['science-of-expertise'] = {
  title: 'Expertise, through one fire chief',
  minutes: 10,
  scenario: {
    name: 'Rosa and the fire-risk question',
    setup: 'Rosa, 52, has led bushfire crews in her valley for twenty years. Now the town council wants an expert to advise on a new housing estate at the edge of the bush. Rosa, the town and every number about them are made up. The studies you’ll meet along the way are real.',
  },
  interactives: {
    signals: {
      type: 'sorter',
      prompt: 'The council is weighing candidates. Sort each fact: is it **measured performance** at the task, or only a **signal of authority**?',
      buckets: [
        { id: 'measured', label: 'Measured performance' },
        { id: 'signal', label: 'Signal of authority' },
      ],
      items: [
        { id: 'record', text: 'Rosa’s fire-spread calls, written down in advance, matched what happened in most past fires.', bucket: 'measured', why: 'Accuracy on the real task, checked against outcomes. That’s what researchers measure.' },
        { id: 'title', text: 'Another candidate has a professorship at a famous university.', bucket: 'signal', why: 'A title from a prestigious institution may be a clue, but it doesn’t measure skill at this task.' },
        { id: 'confident', text: 'A local pundit speaks about fire with total confidence on the radio.', bucket: 'signal', why: 'Confidence can signal authority without proving relevant expertise.' },
        { id: 'scenarios', text: 'On realistic test scenarios, Rosa’s calls were both accurate and consistent.', bucket: 'measured', why: 'Accuracy and consistency on representative tasks are standard measures of expertise.' },
        { id: 'followers', text: 'The pundit has thousands of followers online.', bucket: 'signal', why: 'Popularity is reputation, not a test of what someone can do.' },
        { id: 'calibrated', text: 'Over years, Rosa’s “likely” calls came true more often than her “unlikely” ones.', bucket: 'measured', why: '[[Calibrated|calibrated]] results over time are strong evidence that someone is reliable at a particular task.' },
      ],
      observe: 'Signals of authority are easy to see and hard to check. Measured performance takes more digging, but it’s the thing that actually tells you whether someone is good at this task.',
    },
    trainees: {
      type: 'compare',
      prompt: 'Rosa trained two crew members over the same five years. Look at each. **Which rows are the same, and which differ?**',
      facts: [
        { id: 'years', label: 'Years on the crew' },
        { id: 'practice', label: 'How they practised' },
        { id: 'feedback', label: 'Feedback on their calls' },
        { id: 'access', label: 'Coaching and opportunity' },
        { id: 'skill', label: 'Skill at predicting fire spread' },
      ],
      scenarios: [
        { id: 'ana', label: 'Ana', values: { years: '5', practice: 'Wrote down a forecast for every fire, then compared it with what happened', feedback: 'Rosa reviewed her misses with her', access: 'Rode along on most big fires', skill: 'Strong and improving' } },
        { id: 'ben', label: 'Ben', values: { years: '5', practice: 'Did his job; rarely made a forecast of his own', feedback: 'Seldom checked his calls against outcomes', access: 'Often on a second job during fire season', skill: 'About where he was in year two' } },
      ],
      observe: 'Same hours, different outcomes. The rows that differ, practice design, feedback and opportunity, are the ones the research points to. Hours alone didn’t decide it.',
      note: 'Ana and Ben are made up, and real differences also involve prior ability, health and chance.',
    },
    calls: {
      type: 'compare',
      prompt: 'The council asks Rosa three different questions. Look at each. **How much weight should her answer get?**',
      facts: [
        { id: 'practised', label: 'Has she practised this exact task?' },
        { id: 'feedback', label: 'Has feedback covered cases like this?' },
        { id: 'patterns', label: 'Do her familiar patterns fit?' },
        { id: 'weight', label: 'Weight to give her answer' },
      ],
      scenarios: [
        { id: 'usual', label: 'Usual summer fire', values: { practised: 'Yes, many times', feedback: 'Yes, from many past fires', patterns: 'Yes', weight: 'High: this is her measured strength' } },
        { id: 'odd', label: 'Never-seen conditions', values: { practised: 'Partly', feedback: 'No: nothing quite like it before', patterns: 'Maybe not, and they could mislead', weight: 'Lower: check the evidence and get other views' } },
        { id: 'prices', label: 'Effect on house prices', values: { practised: 'No', feedback: 'None', patterns: 'Not her domain', weight: 'Low: as any thoughtful non-expert' } },
      ],
      observe: 'Rosa is the same person in all three, but her expertise isn’t a property of her. It belongs to the task. It’s strongest where she’s practised with feedback and weakest where the case differs or the domain changes.',
    },
  },
  glossary: {
    'deliberate-practice': { term: 'Deliberate practice', def: 'Practice built to improve one specific part of performance: a clear goal, often an activity designed by a teacher, immediate feedback, and repeated, adjusted attempts. Simply doing the activity more doesn’t count.', source: { label: 'Ericsson & Harwell (2019), Frontiers in Psychology', url: 'https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2019.02396/full' } },
    'meta-analysis': { term: 'Meta-analysis', def: 'A statistical technique for combining the results of independent studies that addressed the same question. Its conclusions are only as reliable as the studies it includes.', source: { label: 'Association of Health Care Journalists glossary, meta-analysis', url: 'https://healthjournalism.org/glossary-terms/meta-analysis/' } },
    'twin-study': { term: 'Twin study', def: 'Research comparing identical twins, who share almost all their DNA, with fraternal twins, who share about half. If identical twins are more alike in a trait, genes probably play a role in it.', source: { label: 'MedlinePlus Genetics, What is heritability?', url: 'https://medlineplus.gov/genetics/understanding/inheritance/heritability/' } },
    heritability: { term: 'Heritability', def: 'A statistic for how much of the variation in a trait, across a particular population and environment, is due to genetic differences. It doesn’t say how much of one person’s trait comes from their genes.', source: { label: 'MedlinePlus Genetics, What is heritability?', url: 'https://medlineplus.gov/genetics/understanding/inheritance/heritability/' } },
    calibrated: { term: 'Calibrated', def: 'Describes forecasts whose stated probabilities match how often the events really happen: of everything called 70% likely, about 70% comes true.', source: { label: 'Wolfram MathWorld, Probability calibration', url: 'https://mathworld.wolfram.com/ProbabilityCalibration.html' } },
  },
  concepts: [
    {
      id: 'ex-measured',
      title: 'Expertise is measured, not announced',
      takeaway: 'Expertise is unusually strong, reliable performance in a particular domain, shown by accuracy and consistency on real tasks. Titles and confidence are clues, not proof.',
      hook: 'The council has three names: Rosa, a professor from a famous university in another field, and a confident local radio pundit. Someone says, “Just pick whoever sounds most expert.” How should they choose?',
      visual: { panel: 0, caption: 'Expertise grows on a specific task through attempts, feedback and adjustment. A conceptual drawing.' },
      explain: [
        '**Expertise** is unusually strong, reliable performance in a particular domain, not a general “expert mind”.',
        'Researchers measure it by testing what people can do: **accuracy and speed** on representative tasks, **quality** against clear standards, and **consistency**. A title or reputation may be a clue, but it doesn’t substitute for measuring the skill.',
        '“Expert” is also relative. Outperforming beginners isn’t world-class, and one narrow test can’t establish broad ability.',
      ],
      analogy: 'Choosing an expert by title is like choosing a restaurant by the size of its sign. The sign tells you who paid for a sign; tasting the food tells you who can cook.',
      sources: [{ label: 'Nature Reviews Psychology (2025), judging expertise', url: 'https://doi.org/10.1038/s44159-025-00430-4' }],
      example: {
        title: 'Checking the three candidates',
        steps: [
          { text: '**The professor:** a prestigious title, but in another field. It tells you little about predicting fire in this valley.' },
          { text: '**The pundit:** confident and popular. Neither is a measure of accuracy.' },
          { text: '**Rosa:** her written fire-spread calls can be checked against what actually happened. That’s performance on the real task.' },
          { text: 'So the council asks for records, not reputations. Which candidate has been accurate and consistent at *this* task?' },
        ],
      },
      activity: { id: 'signals' },
      check: {
        prompt: 'Which evidence would best show that Rosa is an expert at predicting fire spread?',
        options: [
          { text: 'Her advance predictions proved accurate and consistent against real fires.', correct: true, feedback: 'Right. Expertise is measured by performance on representative tasks, checked for accuracy and consistency.' },
          { text: 'She has led crews for twenty years, so she must be an expert.', misconception: 'Years = expertise', feedback: 'Tempting, and experience often helps. But years on the job can build experience without improving performance. Her record is the evidence.' },
          { text: 'She speaks about fire with great confidence and never seems unsure.', misconception: 'Confidence = competence', feedback: 'Confidence can signal authority without proving expertise. It isn’t a measure of accuracy.' },
          { text: 'She’s widely respected by just about everyone in town.', misconception: 'Reputation = expertise', feedback: 'Reputation may be a clue, but it doesn’t substitute for measuring the skill at issue.' },
        ],
      },
      retry: {
        prompt: 'A finance influencer with a famous degree and a huge audience gives stock tips. What should you look for first?',
        options: [
          { text: 'A checkable record of how their past calls actually turned out.', correct: true, feedback: 'Yes. Measured performance at the specific task beats credentials and audience size.' },
          { text: 'The prestige of the university where they earned their degree.', misconception: 'Credentials = expertise', feedback: 'Prestigious institutions signal authority, but don’t prove relevant expertise or sound evidence.' },
          { text: 'How many followers they have built up across platforms.', misconception: 'Reputation = expertise', feedback: 'Popularity is reputation, not a test of skill.' },
          { text: 'How certain and convincing they sound when they explain things.', misconception: 'Confidence = competence', feedback: 'Confidence signals authority without proving accuracy.' },
        ],
      },
      trails: [
        {
          id: 'ex-measured-unaware',
          q: 'Do people who are bad at something realise they’re bad at it?',
          a: 'Often not. In a 1999 study, Kruger and Dunning found that participants in the bottom quarter of test scores were, on average, at the 12th percentile but rated themselves at the 62nd. They argued that the skills needed to do a task well are the same skills needed to spot your own errors. After training improved their skills, participants got better at recognising their limits.',
          sources: [{ label: 'Kruger & Dunning (1999), Unskilled and unaware of it', url: 'https://doi.org/10.1037/0022-3514.77.6.1121' }],
        },
        {
          id: 'ex-measured-calibration',
          q: 'How can you tell whether someone’s “likely” and “unlikely” calls are any good?',
          a: 'Check their **calibration**: whether the probabilities they state match how often those events actually happen. Of everything a well-calibrated forecaster calls 70% likely, about 70% should come true. That can only be judged across many forecasts, never from one memorable hit or miss.',
          sources: [{ label: 'Wolfram MathWorld, Probability calibration', url: 'https://mathworld.wolfram.com/ProbabilityCalibration.html' }],
        },
      ],
    },
    {
      id: 'ex-grows',
      title: 'How expertise grows, and what hours can’t tell you',
      takeaway: 'Expertise usually grows through years of learning and practice, but hours alone don’t explain who gets good. Practice design, feedback, opportunity and prior ability matter too.',
      hook: 'Rosa trained two crew members, Ana and Ben, over the same five years. Today Ana’s fire forecasts are sharp. Ben’s are about where they were in year two. Same hours. What happened?',
      activity: { id: 'trainees', placement: 'before-explain' },
      explain: [
        'Practice matters, but **[[deliberate practice]]** isn’t simply doing more: it targets a weakness with a clear goal, focused effort and **informative feedback**. Years on the job can build experience without targeting improvement.',
        'A [[meta-analysis]] estimated practice accounted for about **26%** of performance differences in games, **21%** in music, **18%** in sport, **4%** in education and **under 1%** in the professions reviewed.',
        'Those are group estimates, and the rest isn’t simply “talent”. There’s **no 10,000-hour threshold**.',
      ],
      sources: [
        { label: 'Ericsson, Krampe & Tesch-Römer (1993)', url: 'https://doi.org/10.1037/0033-295X.100.3.363' },
        { label: 'Macnamara, Hambrick & Oswald (2014), meta-analysis', url: 'https://doi.org/10.1177/0956797614535810' },
        { label: 'Mosing et al. (2024), twin study of musical skill', url: 'https://doi.org/10.3390/jintelligence12090087' },
      ],
      example: {
        title: 'Born or made? Neither, simply',
        steps: [
          { text: 'The “born versus made” argument is too simple. Development reflects practice alongside prior ability, motivation, health, timing, resources and opportunity.' },
          { text: 'A 2024 [[twin study]] estimated genetic and environmental influences on musical auditory skill in its sample.' },
          { text: 'But [[heritability]] describes **variation in a population**, not anyone’s destiny. It didn’t measure every kind of expertise or set anyone’s ceiling.' },
          { text: 'Access to time, coaching and equipment also shapes who gets to practise, like Ben’s second job during fire season.' },
        ],
      },
      check: {
        prompt: 'Ana and Ben spent the same five years on the crew but ended up with very different skill. What’s the best explanation?',
        options: [
          { text: 'Their practice, feedback and opportunities differed, and those matter as well as time.', correct: true, feedback: 'Right. Practice design, feedback, opportunity and individual differences all shape what the same hours produce.' },
          { text: 'Ana must simply be more talented; practice doesn’t really matter much here.', misconception: 'It’s all talent', feedback: 'Prior ability can matter, but practice is associated with performance too, and Ana’s practice was very different.' },
          { text: 'Neither has done 10,000 hours, so it’s too early to judge.', misconception: 'The 10,000-hour rule', feedback: 'There’s no scientifically established 10,000-hour threshold. Hours aren’t a countdown to expertise.' },
          { text: 'It must be a fluke, since equal hours always produce equal skill.', misconception: 'Hours determine skill', feedback: 'Time can support improvement; it can’t certify it. What you do with the hours matters.' },
        ],
      },
      retry: {
        prompt: 'The meta-analysis put practice at under 1% of performance differences in the professions reviewed. What follows?',
        options: [
          { text: 'Measured practice explained little there; that doesn’t make the rest “talent”.', correct: true, feedback: 'Yes. These are study-specific group estimates, not a person’s share, and not proof that the remainder is talent.' },
          { text: 'Professionals don’t benefit from practice at all once they qualify.', misconception: 'Small share = no effect', feedback: 'A small estimate in the studies reviewed isn’t proof of zero benefit for anyone. It depends on measures and definitions.' },
          { text: 'The other 99% of the differences must come from innate talent.', misconception: 'The remainder is talent', feedback: 'The rest includes many things: opportunity, instruction, measurement and more. It isn’t simply talent.' },
          { text: 'Practice explains under 1% of every single professional’s own skill.', misconception: 'A group estimate is an individual share', feedback: 'Group estimates don’t divide one person’s skill into parts.' },
        ],
      },
      trails: [
        {
          id: 'ex-grows-10000-hours',
          q: 'Where did the 10,000-hour rule come from?',
          a: 'It was popularised by Malcolm Gladwell’s 2008 book *Outliers*, which called 10,000 hours “the magic number for true expertise” and cited Ericsson’s 1993 violinist study as its main evidence. Ericsson later wrote that his research showed long training was needed for international-level performance, but found no magical number. For winning international piano competitions, he estimated around 25,000 hours would be more accurate.',
          sources: [{ label: 'Ericsson & Harwell (2019), Frontiers in Psychology', url: 'https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2019.02396/full' }],
        },
        {
          id: 'ex-grows-replication',
          q: 'Did the famous violinist study hold up when others repeated it?',
          a: 'Only partly. In 2019 Macnamara and Maitra repeated it using a double-blind procedure. Practice still had a substantial relationship with skill, but a considerably smaller one than in the original, and they did not replicate its core finding that accumulated deliberate practice lined up with each skill level.',
          sources: [{ label: 'Macnamara & Maitra (2019), Royal Society Open Science', url: 'https://doi.org/10.1098/rsos.190327' }],
        },
        {
          id: 'ex-grows-genes-practice',
          q: 'Does lots of practice make genes matter less?',
          a: 'Not in one large twin study. Mosing and colleagues tested 6,471 twins on a musical listening test and asked about their lifetime practice. With more practice, environmental influences on the scores shrank but the genetic influence didn’t, so heritability went *up*. The authors say this contradicts a prediction of deliberate practice theory.',
          sources: [{ label: 'Mosing et al. (2024), Journal of Intelligence', url: 'https://www.mdpi.com/2079-3200/12/9/87' }],
        },
      ],
    },
    {
      id: 'ex-domain',
      title: 'Expertise has edges',
      takeaway: 'Expertise is strongly domain-specific. Knowledge that usually helps can mislead when a case differs from familiar patterns, and skill doesn’t automatically transfer.',
      hook: 'The council has three questions for Rosa: how a usual summer fire would spread near the estate, how one would behave in conditions the valley has never seen, and what the estate will do to house prices.',
      predict: {
        prompt: 'Quick guess (no score): is Rosa equally expert on all three?',
        options: ['Yes. An expert is an expert', 'No. It depends on how close each question is to what she’s practised'],
        reveal: 'It depends. Expertise is strongly domain-specific, and even inside her domain, an unusual case can make familiar knowledge misleading.',
      },
      activity: { id: 'calls', placement: 'before-explain' },
      explain: [
        'Expertise is strongly **domain-specific**. Deep knowledge lets experts notice meaningful patterns and retrieve information quickly, but skill doesn’t automatically transfer, even to a neighbouring field.',
        'In a study of experienced **bushfire managers**, experts made systematic prediction errors in some problem contexts, despite doing better in others.',
        'That shows a real risk: knowledge that usually helps can **mislead when a case differs** from familiar patterns.',
      ],
      visual: { panel: 2, caption: 'Skill in one area does not guarantee expertise elsewhere. A conceptual drawing.' },
      sources: [{ label: 'Lewandowsky & Kirsner (2000), expertise in bushfire managers', url: 'https://doi.org/10.3758/BF03213807' }],
      example: {
        title: 'Weighting Rosa’s three answers',
        steps: [
          { text: '**Usual summer fire:** her home ground. Practised often, with feedback from many past fires. Her call deserves real weight.' },
          { text: '**Never-seen conditions:** still fire, but outside the patterns she knows. This is exactly where familiar knowledge can mislead, so check her reasoning and seek other views.' },
          { text: '**House prices:** a different domain. Her fire expertise gives no special authority here.' },
          { text: 'Same person, three levels of trust. Expertise belongs to a task, not to a person.' },
        ],
      },
      check: {
        prompt: 'Why should the council be more careful with Rosa’s call on never-seen conditions than on a usual summer fire?',
        options: [
          { text: 'Her knowledge rests on familiar patterns, which can mislead in unfamiliar cases.', correct: true, feedback: 'Right. The bushfire study found experts erred systematically in some problem contexts while doing better in others.' },
          { text: 'They shouldn’t be; an expert is equally reliable on any fire.', misconception: 'Expertise is uniform', feedback: 'Even within a domain, experts can err in unfamiliar contexts. The bushfire study found exactly that.' },
          { text: 'Because experts are usually wrong, so her views don’t count.', misconception: 'Experts are unreliable', feedback: 'That over-corrects. Rosa does better in familiar contexts; the point is where her edge thins.' },
          { text: 'Because she’s older now, and expertise tends to fade with age.', misconception: 'Age explains errors', feedback: 'Nothing here is about age. The issue is how far the case is from the patterns she knows.' },
        ],
      },
      retry: {
        prompt: 'A world-class chess player gives confident advice on nutrition. What should you ask first?',
        options: [
          { text: 'Whether they have relevant nutrition expertise and evidence.', correct: true, feedback: 'Yes. Expertise is domain-specific, so check expertise in the exact area.' },
          { text: 'Nothing; a brilliant mind is brilliant at everything.', misconception: 'Expertise is general', feedback: 'There’s no general “expert mind”. Chess skill doesn’t transfer to nutrition.' },
          { text: 'What their chess rating is, as a sign of their intellect.', misconception: 'Status in one field transfers', feedback: 'A rating measures chess skill. It says nothing about nutrition.' },
          { text: 'Whether they sound sure, since certainty usually signals real knowledge.', misconception: 'Confidence = competence', feedback: 'Confidence can signal authority without proving relevant expertise.' },
        ],
      },
      trails: [
        {
          id: 'ex-domain-chunks',
          q: 'Why can experts remember so much from their field at a glance?',
          a: 'Experts’ remarkable recall of meaningful material from their own field, such as a real chess position, is a classic result. Even when the material is scrambled at random, a 2017 meta-analysis found experts still recalled more than novices, a moderate but consistent effect. The authors argue experts rely partly on many small familiar patterns, or **chunks**, some of which still turn up by chance.',
          sources: [{ label: 'Sala & Gobet (2017), Memory & Cognition', url: 'https://doi.org/10.3758/s13421-016-0663-2' }],
        },
        {
          id: 'ex-domain-partitioning',
          q: 'Why did the bushfire experts get some predictions so wrong?',
          a: 'Lewandowsky and Kirsner found the experts were usually accurate but made large errors when two key predictors conflicted. In a second study, experts given identical physical conditions made opposite predictions depending on the problem’s context. The authors called this **knowledge partitioning**: expertise can consist of separate, sometimes even contradictory, pockets of knowledge.',
          sources: [{ label: 'Lewandowsky & Kirsner (2000), Memory & Cognition', url: 'https://doi.org/10.3758/BF03213807' }],
        },
      ],
    },
    {
      id: 'ex-trust',
      title: 'Deciding whom to trust',
      takeaway: 'For an important choice, check that the person’s expertise fits the exact claim, look at the evidence and uncertainty, and seek independent expert agreement.',
      hook: 'The decision matters: approving the estate can’t easily be undone. The council has Rosa’s view, a confident developer’s consultant saying “no real risk”, and a deadline next week.',
      explain: [
        'Credentials, confidence and prestigious institutions can **signal** authority, but don’t prove relevant expertise or sound evidence. Experts can be wrong, or speak outside their specialty.',
        'For consequential choices, check whether the person’s expertise **fits the exact claim**, examine the **evidence and uncertainty**, and look for **independent expert agreement**, especially before costly or irreversible action.',
      ],
      sources: [{ label: 'Nature Reviews Psychology (2025)', url: 'https://doi.org/10.1038/s44159-025-00430-4' }],
      example: {
        title: 'The council’s checklist',
        steps: [
          { text: '**Fit:** is each adviser expert in predicting fire risk at this kind of site? Rosa’s record says yes for usual fires; the consultant’s field is unclear.' },
          { text: '**Evidence and uncertainty:** what does each claim rest on, and how sure can anyone be? “No real risk” with no uncertainty is a warning sign.' },
          { text: '**Independent agreement:** do other relevant experts, with no stake in the outcome, reach similar conclusions?' },
          { text: 'Because the choice is hard to reverse, those checks are worth a delay.' },
        ],
      },
      check: {
        prompt: 'Rosa and the consultant disagree, and the decision is hard to reverse. What should the council do?',
        options: [
          { text: 'Check each adviser’s fit and evidence, and seek independent expert views.', correct: true, feedback: 'Right. Fit, evidence and uncertainty, and independent agreement are the key checks, especially before irreversible action.' },
          { text: 'Go with whoever is more confident, since they’ll know the risk best.', misconception: 'Confidence = competence', feedback: 'Confidence signals authority but doesn’t prove expertise or sound evidence.' },
          { text: 'Go with the adviser with the most impressive credentials.', misconception: 'Credentials = expertise', feedback: 'Credentials can be a clue, but don’t prove expertise fits this exact claim.' },
          { text: 'Ignore both, because experts disagree so often that expertise is worthless.', misconception: 'Experts are unreliable', feedback: 'Disagreement is a reason to check fit and evidence, not to throw out expertise altogether.' },
        ],
      },
      retry: {
        prompt: 'A celebrated surgeon publicly backs a new economic policy. What’s the most reasonable way to weigh this?',
        options: [
          { text: 'Weigh it as a non-expert view and look to economists’ evidence.', correct: true, feedback: 'Yes. Surgical expertise doesn’t fit an economic claim, so look for relevant expertise and independent agreement.' },
          { text: 'Trust it, because a top surgeon is clearly an expert in general.', misconception: 'Expertise is general', feedback: 'Expertise is domain-specific. Being a top surgeon doesn’t make someone an economics expert.' },
          { text: 'Dismiss it, because experts are usually wrong about most things.', misconception: 'Experts are unreliable', feedback: 'The issue is fit to the claim, not that experts are generally unreliable.' },
          { text: 'Trust it if they sound certain and explain it well.', misconception: 'Confidence = competence', feedback: 'Certainty doesn’t establish relevant expertise or sound evidence.' },
        ],
      },
      trails: [
        {
          id: 'ex-trust-daubert',
          q: 'How do courts decide whether an expert witness can testify?',
          a: 'In US federal courts the judge acts as a **gatekeeper** under the Daubert standard, set by a 1993 Supreme Court case. Before a jury hears expert testimony, the judge weighs whether the method can be and has been tested, has been peer reviewed, has a known error rate and is widely accepted in the field. The focus is the expert’s methods and reasoning, not their credentials.',
          sources: [{ label: 'Cornell Law School LII, Daubert standard', url: 'https://www.law.cornell.edu/wex/daubert_standard' }],
        },
        {
          id: 'ex-trust-intuition',
          q: 'When can you trust an expert’s gut feeling?',
          a: 'Kahneman and Klein, from rival research traditions, agreed on two conditions: the environment must be regular enough to be predictable, and the expert must have had the chance to learn its regularities. How sure the expert feels is not one of them. As they put it, subjective experience is not a reliable indicator of judgment accuracy.',
          sources: [{ label: 'Kahneman & Klein (2009), Conditions for intuitive expertise', url: 'https://doi.org/10.1037/a0016755' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation. No fires this time.',
    check: {
      prompt: 'You’re choosing a builder for a tricky extension. One has a slick website and a famous TV appearance; another has years of photos and references from similar extensions. What fits the evidence?',
      options: [
        { text: 'The one with a record on similar jobs, asked about what’s unusual in yours.', correct: true, feedback: 'Yes. Measured performance on the specific task, plus caution where your case differs from familiar patterns.' },
        { text: 'Pick the TV builder, because fame shows they’re the best around.', misconception: 'Reputation = expertise', feedback: 'Fame is a signal of status, not a measure of skill at your kind of job.' },
        { text: 'Pick whoever has been in business the longest, since years on the job mean skill.', misconception: 'Years = expertise', feedback: 'Years can build experience without targeting improvement. The record on similar jobs is the evidence.' },
        { text: 'It doesn’t really matter, because any good builder can do any job.', misconception: 'Expertise is general', feedback: 'Expertise is domain-specific. Skill on one kind of job doesn’t guarantee skill on another.' },
      ],
    },
    retry: {
      prompt: 'A doctor with decades of experience confidently diagnoses a rare condition they’ve never seen before. What’s the wisest view?',
      options: [
        { text: 'Experience counts, but rare cases are where patterns mislead; get a second opinion.', correct: true, feedback: 'Right. Expertise is strongest on familiar cases; a rare one is where the edge thins.' },
        { text: 'Decades of experience guarantee they’re right, even about a rare case.', misconception: 'Years = expertise', feedback: 'Experience helps most on familiar patterns. A never-seen case is where it can mislead.' },
        { text: 'Doctors are often wrong, so it’s best to ignore their diagnosis.', misconception: 'Experts are unreliable', feedback: 'That throws out real expertise. The point is to add checks where the case is unfamiliar.' },
        { text: 'Their confidence shows they’re right about it, so no checks needed.', misconception: 'Confidence = competence', feedback: 'Confidence signals authority, not accuracy on this specific case.' },
      ],
    },
  },
  recap: 'Expertise is reliable, measured performance at a specific task, grown through targeted practice, feedback and opportunity rather than hours alone, and it has edges, so trust it most where it has been tested and check fit, evidence and independent agreement elsewhere.',
};
