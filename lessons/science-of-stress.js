// Lesson: science-of-stress. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['science-of-stress'] = {
  title: 'Stress, through one big presentation',
  minutes: 10,
  scenario: {
    name: 'Dev and Ana’s Friday pitch',
    setup: 'Dev and Ana work on the same team. On Friday each gives the same five-minute presentation to a client. Dev has had months of late nights; Ana hasn’t. Dev, Ana and their details are made up. The research you’ll meet along the way is not.',
  },
  interactives: {
    twoPeople: {
      type: 'compare',
      prompt: 'Same room, same audience, same deadline. **Look at Dev, then Ana**, and see which rows change.',
      predict: {
        prompt: 'Before you look: will their bodies react in the moment in very different ways?',
        options: ['Yes, completely different', 'Probably similar in the moment', 'Only the nervous one will react at all'],
      },
      facts: [
        { id: 'event', label: 'The event' },
        { id: 'appraisal', label: 'How they judge it' },
        { id: 'resources', label: 'Preparation and support' },
        { id: 'sleep', label: 'Recent sleep' },
        { id: 'body', label: 'Body in the moment' },
        { id: 'future', label: 'What this tells us about long-term health' },
      ],
      scenarios: [
        {
          id: 'dev',
          label: 'Dev',
          values: {
            event: 'Five minutes, a client audience, a deadline',
            appraisal: 'Expects humiliation',
            resources: 'Feels unprepared, unsure anyone has his back',
            sleep: 'Very little lately',
            body: 'Faster heartbeat, heightened alertness',
            future: 'Not enough to say',
          },
        },
        {
          id: 'ana',
          label: 'Ana',
          values: {
            event: 'Five minutes, a client audience, a deadline',
            appraisal: 'A manageable challenge',
            resources: 'Prepared, knows a colleague is supportive',
            sleep: 'Normal',
            body: 'Faster heartbeat, heightened alertness',
            future: 'Not enough to say',
          },
        },
      ],
      observe: 'The **event** is identical and their bodies may react alike in the moment. What differs is how each judges it and what resources they bring, and that can shape their emotions and recovery. Neither the event nor the racing heart tells us their long-term health.',
      note: 'Adapted from the example in the research summary. Dev and Ana are illustrative.',
    },
    timeline: {
      type: 'sorter',
      prompt: 'Dev’s year has all sorts of demands in it. **Sort each one** by its time-course: a short-lived challenge, or a demand that persists or keeps recurring with little recovery?',
      buckets: [
        { id: 'acute', label: 'Acute' },
        { id: 'chronic', label: 'Chronic' },
      ],
      items: [
        { id: 'pitch', text: 'The pounding minute before Friday’s pitch starts.', bucket: 'acute', why: 'A short-lived response to a specific challenge.' },
        { id: 'emails', text: 'Answering client emails past midnight, most nights, for six months.', bucket: 'chronic', why: 'The demand keeps recurring and leaves little time to recover.' },
        { id: 'nearmiss', text: 'A near miss with a cyclist on the drive to work.', bucket: 'acute', why: 'A sudden, brief challenge. The response can redirect attention fast, then settle.' },
        { id: 'pitches', text: 'A high-pressure pitch every week, with no say over the schedule and no downtime between.', bucket: 'chronic', why: 'Each pitch is acute, but repeated pressure with little control or recovery can become chronic strain.' },
        { id: 'talk', text: 'A tense conversation with his manager about the deadline.', bucket: 'acute', why: 'One difficult conversation is a short-lived demand.' },
        { id: 'overload', text: 'A workload that never lets up, month after month.', bucket: 'chronic', why: 'Persistent demand with limited recovery is what “chronic” describes.' },
      ],
      observe: 'The split was about **time and recovery**, not good versus bad events. Notice the weekly pitches: each one is acute, but stacked up with no control or downtime they become something different.',
    },
  },
  glossary: {
    appraisal: { term: 'Appraisal', def: 'The mental evaluation of what an event is and how significant it is for you.', source: { label: 'APA Dictionary of Psychology, appraisal', url: 'https://dictionary.apa.org/appraisal' } },
    'allostatic-load': { term: 'Allostatic load', def: 'The cumulative physical toll the body pays over time from its efforts to adapt to life’s demands. Researchers have scored it by counting how many of ten body measures fall in the highest-risk quarter.', source: { label: 'Seeman et al. (1997), Price of adaptation: allostatic load and its health consequences', url: 'https://doi.org/10.1001/archinte.1997.00440400111013' } },
    cortisol: { term: 'Cortisol', def: 'A steroid hormone made by the adrenal glands, which sit on top of the kidneys. It helps manage the stress response, for example by releasing sugar from the liver for quick energy, and normally peaks in the morning.', source: { label: 'Cleveland Clinic, Cortisol', url: 'https://my.clevelandclinic.org/health/articles/22187-cortisol' } },
    'sympathetic-nervous-system': { term: 'Sympathetic nervous system', def: 'The part of the nervous system behind the fast “fight-or-flight” response. It prompts the adrenal glands to release adrenaline, which speeds the heartbeat and breathing and sharpens alertness.', source: { label: 'Harvard Health Publishing, Understanding the stress response', url: 'https://www.harvardhealth.org/staying-healthy/understanding-the-stress-response' } },
    'hpa-axis': { term: 'HPA axis', def: 'The hypothalamus, pituitary gland and adrenal glands acting as a relay: the hypothalamus releases CRH, which triggers the pituitary to release ACTH, which prompts the adrenal glands to release cortisol.', source: { label: 'Harvard Health Publishing, Understanding the stress response', url: 'https://www.harvardhealth.org/staying-healthy/understanding-the-stress-response' } },
    'parasympathetic-nervous-system': { term: 'Parasympathetic nervous system', def: 'The part of the nervous system that acts like a brake on the stress response. It promotes “rest and digest”, calming the body down after the danger has passed.', source: { label: 'Harvard Health Publishing, Understanding the stress response', url: 'https://www.harvardhealth.org/staying-healthy/understanding-the-stress-response' } },
    'observational-study': { term: 'Observational study', def: 'Research in which scientists observe and record what people do or experience without intervening, rather than randomly assigning them to different conditions as an experiment would.', source: { label: 'APA Dictionary of Psychology, observational study', url: 'https://dictionary.apa.org/observational-study' } },
  },
  concepts: [
    {
      id: 'st-process',
      title: 'Stress is a process, not a thing',
      takeaway: 'Stress is a process: a demand is noticed, judged against your resources, answered by brain and body, and ideally recovered from.',
      hook: 'Friday, 9:55 am. Dev and Ana sit outside the same meeting room, waiting to give the same pitch. Is the presentation itself “the stress”? Compare the two of them first.',
      activity: { id: 'twoPeople', placement: 'before-explain' },
      explain: [
        'Stress isn’t one substance in the body or simply a list of bad events. It’s a **process**: a demand is noticed, the brain and body respond, and ideally they recover.',
        'How demanding something feels depends on the event **and** on whether you judge you have the resources, control or support to meet it. That judgement is called **[[appraisal]]**.',
        'Exposure, appraisal, the body’s response and later health are related but not interchangeable. A difficult event doesn’t guarantee illness, and feeling stressed isn’t proof of bodily damage.',
      ],
      analogy: 'Think of a weather forecast and an umbrella. The forecast is the event. Whether it ruins your day depends on whether you think you’re equipped, and whether you get to dry off afterwards.',
      visual: { panel: 0, caption: 'A short-term challenge can mobilise resources, then the body heads back toward recovery. A conceptual drawing.' },
      sources: [{ label: 'Crosswell & Lockwood (2020), on measuring stress', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7359652/' }],
      example: {
        title: 'Walk the pitch through the process',
        steps: [
          { text: '**Demand.** Both face the same exposure: an audience and a deadline.' },
          { text: '**Appraisal.** Ana sees a manageable challenge and has support. Dev expects humiliation, feels unprepared and has slept little.' },
          { text: '**Response.** Both may get a faster heartbeat and sharper alertness. Their emotions, and possibly their hormone patterns, can differ.' },
          { text: '**Recovery.** What happens afterwards matters too. Ana goes home and unwinds; Dev answers emails until midnight. The same event, two different processes.' },
        ],
      },
      check: {
        prompt: 'Dev and Ana faced the identical presentation but experienced it very differently. Which statement best explains why?',
        options: [
          { text: 'Stress depends on the demand and on how each judges their resources and support.', correct: true, feedback: 'Right. Same exposure, different appraisal and resources, so a different process. That’s why “the event” alone doesn’t settle how stressful it is.' },
          { text: 'The event decides how stressful it is, so one of them must be misreporting.', misconception: 'Stress = the event', feedback: 'Tempting, because we often talk about “stressful events”. But the same exposure can be appraised differently. Neither of them is misreporting.' },
          { text: 'Dev simply produces more stress hormone than Ana, and that hormone is all stress is.', misconception: 'Stress = one hormone', feedback: 'Stress isn’t one substance. Several systems respond, and appraisal, resources and recovery are part of the process too.' },
          { text: 'Ana isn’t stressed at all, since her body didn’t react.', misconception: 'Calm judgement = no body response', feedback: 'Ana’s heart may race too. Her appraisal differs, not necessarily her body’s first reaction. Feeling capable doesn’t switch the response off.' },
        ],
      },
      retry: {
        prompt: 'A deadline energises one of Dev’s colleagues but overwhelms another. Which factors could explain the difference?',
        options: [
          { text: 'Their experience, workload, control, support and what the deadline means to each.', correct: true, feedback: 'Yes. Appraisal, resources, history, support and control can all differ, so one demand can land very differently.' },
          { text: 'Nothing really: a deadline is equally stressful for everyone who faces it.', misconception: 'Same event, same stress', feedback: 'The same exposure can be appraised in different ways. How demanding it feels depends on the person’s resources and context too.' },
          { text: 'Only personality type: some people are simply born stress-proof and others aren’t.', misconception: 'Stress-proof people', feedback: 'No simple label predicts an individual response. Age, experience, health, resources, support and control all play a part.' },
          { text: 'The overwhelmed one must already be ill, or their body wouldn’t react that way.', misconception: 'Feeling stressed = being ill', feedback: 'Feeling overwhelmed isn’t proof of illness or bodily damage. It reflects appraisal and context in that moment.' },
        ],
      },
      trails: [
        {
          id: 'st-process-reappraisal',
          q: 'Can thinking differently about a racing heart actually change how the body responds?',
          a: 'Some evidence says yes. In a 2012 experiment, people facing a stressful task were randomly told to see their bodily arousal as **functional and helpful**, or got other or no instructions. The reappraisal group showed more efficient heart responses, lower resistance in their blood vessels, and less attention pulled toward negative information. It is one lab study, so treat it as promising rather than settled.',
          sources: [{ label: 'Jamieson, Nock & Mendes (2012), Mind over matter: reappraising arousal', url: 'https://doi.org/10.1037/a0025719' }],
        },
        {
          id: 'st-process-support',
          q: 'Does a supportive friend really change the body’s stress response?',
          a: 'In one lab study it did. Thirty-seven healthy men faced the Trier Social Stress Test, a standard lab stressor; those supported by their best friend while preparing had lower cortisol responses. Men who also got a nasal spray of the hormone **oxytocin** had the lowest cortisol and felt calmer. The sample was small and all male, so it suggests a mechanism rather than a universal rule.',
          sources: [{ label: 'Heinrichs et al. (2003), Social support and oxytocin interact to suppress cortisol', url: 'https://doi.org/10.1016/s0006-3223(03)00465-7' }],
        },
      ],
    },
    {
      id: 'st-acute-chronic',
      title: 'Short bursts versus long strain',
      takeaway: 'Acute stress is short-lived and often useful; chronic stress persists or recurs with little recovery and can add up as allostatic load.',
      hook: 'The pitch goes fine. Dev’s heart rate settles within the hour. But he still has six months of midnight emails behind him, with no end in sight. Are those the same kind of stress?',
      explain: [
        '**Acute** stress is a short-lived response to a challenge: an exam, a near miss, a hard conversation. It can be useful, redirecting attention and energy to what seems urgent.',
        '**Chronic** stress describes demands that persist or recur, especially when recovery is limited. The split is about **time-course and recovery**, not a moral division into good and bad.',
        'A brief surge is usually part of adapting. Repeated or prolonged activation can add up to **[[allostatic load]]**: the cumulative cost of keeping body systems adjusted.',
      ],
      analogy: 'A sprint and a marathon with no water stops can both raise your heart rate. The sprint ends and you recover. The marathon without breaks is where the cost piles up.',
      visual: { panel: 1, caption: 'Chronic strain differs: persistent demands leave fewer spaces for recovery. A conceptual drawing.' },
      sources: [{ label: 'McEwen (2007), on stress, adaptation and allostatic load', url: 'https://doi.org/10.1152/physrev.00041.2006' }],
      example: {
        title: 'One pitch, then a year of pitches',
        steps: [
          { text: '**Friday’s pitch** is acute: a brief challenge, a surge of alertness, then recovery.' },
          { text: '**Now imagine** Dev gives a high-pressure pitch every week, with no control over the schedule and no downtime in between.' },
          { text: 'Each pitch on its own is still acute. But repeated pressure with little control or recovery can become **chronic** strain.' },
          { text: 'The difference isn’t how bad any one pitch is. It’s duration, repetition and whether there’s room to recover.' },
        ],
      },
      activity: { id: 'timeline' },
      check: {
        prompt: 'What best separates acute stress from chronic stress?',
        options: [
          { text: 'How long it lasts or recurs, and how much room there is to recover.', correct: true, feedback: 'Right. The distinction is about time-course and recovery. A brief surge usually helps you adapt; prolonged activation can add up.' },
          { text: 'Acute stress is the good kind and chronic stress is the bad kind.', misconception: 'Good stress vs bad stress', feedback: 'It’s tempting shorthand, but the distinction isn’t moral. It’s about duration and recovery, and acute stress isn’t automatically harmless either.' },
          { text: 'How intense it feels: big, frightening events are chronic and small ones are acute.', misconception: 'Chronic = intense', feedback: 'Intensity isn’t the line. A small demand that never lets up can be chronic; a frightening near miss is still acute.' },
          { text: 'Whether cortisol is involved, since acute stress doesn’t use any cortisol.', misconception: 'Cortisol = chronic only', feedback: 'Both fast and slower systems respond to short-term challenges. Cortisol is part of the normal response, not a marker of chronic stress alone.' },
        ],
      },
      retry: {
        prompt: 'Ana felt alert and keyed up before the pitch. Dev feels exhausted after months of overload. Why is a brief rise in arousal not evidence of harmful chronic stress?',
        options: [
          { text: 'A short surge that settles is usually part of adapting; duration and recovery matter.', correct: true, feedback: 'Exactly. Ana’s surge is short and she recovers. Dev’s is persistent with little recovery, which is the pattern linked with cumulative cost.' },
          { text: 'It is evidence: any stress response at all is a sign the body is being harmed.', misconception: 'All stress is harmful', feedback: 'Short-term stress responses can support performance. Costs are linked with prolonged or repeated activation and limited recovery.' },
          { text: 'Because only negative, unpleasant feelings count as stress, and alertness isn’t one.', misconception: 'Stress = bad feelings', feedback: 'Stress includes the body’s response and appraisal, not just feelings. Ana’s alertness is a stress response; it’s simply brief.' },
          { text: 'Because chronic stress only comes from big traumatic events, not ordinary work.', misconception: 'Chronic = traumatic', feedback: 'Chronic stress is about persistence and recovery. Everyday overload that never lets up can qualify without any single dramatic event.' },
        ],
      },
      trails: [
        {
          id: 'st-acute-chronic-measuring-load',
          q: 'Can allostatic load actually be measured?',
          a: 'Researchers have tried. In the MacArthur studies of successful aging, Seeman and colleagues scored older adults on **ten** body measures across several regulatory systems, counting how many fell in the highest-risk quarter. Higher scores went with poorer physical and mental functioning, bigger declines later and more new cardiovascular disease, even after accounting for social and health factors. That is an association, not proof that each point causes harm.',
          sources: [{ label: 'Seeman et al. (1997), Price of adaptation: allostatic load and its health consequences', url: 'https://doi.org/10.1001/archinte.1997.00440400111013' }],
        },
        {
          id: 'st-acute-chronic-burnout',
          q: 'Is burnout just another word for chronic stress?',
          a: 'Not quite. The World Health Organization’s ICD-11 describes burn-out as a syndrome resulting from **chronic workplace stress that has not been successfully managed**, marked by exhaustion, mental distance or cynicism about one’s job, and reduced effectiveness at work. WHO classes it as an occupational phenomenon, *not* a medical condition, and says it should not describe experiences outside work.',
          sources: [{ label: 'WHO (2019), Burn-out an “occupational phenomenon”', url: 'https://www.who.int/news/item/28-05-2019-burn-out-an-occupational-phenomenon-international-classification-of-diseases' }],
        },
      ],
    },
    {
      id: 'st-body',
      title: 'What the body actually does',
      takeaway: 'A fast nervous-system response and a slower hormonal one (ending in cortisol) mobilise the body; other systems bring it back. Cortisol isn’t simply a toxin.',
      hook: 'Dev’s name is called. Within seconds his heart thumps and his attention narrows to the slides. What is his body doing, and is any of it useful?',
      predict: {
        prompt: 'Quick guess (no score): what’s the best description of cortisol, the famous “stress hormone”?',
        options: ['A toxin the body should avoid', 'Part of a response that helps make fuel available', 'The single meter of how stressed you are'],
        reveal: 'The second. [[Cortisol|cortisol]] helps make fuel available and tunes immune function. It’s not simply a toxin, and there’s no single stress meter: several systems take part.',
      },
      explain: [
        'The **fast** route: the [[sympathetic nervous system]] releases adrenaline and related chemicals. Heart rate and alertness rise, blood flow and fuel are redirected, and digestion may pause.',
        'The **slower** route, the [[HPA axis|hpa-axis]], signals step by step to release **cortisol**, which helps make fuel available and tunes immune function. [[Parasympathetic|parasympathetic-nervous-system]] activity and feedback then help return the body toward baseline.',
        'These responses can support short-term performance. Relentless demands with little recovery may repeatedly recruit or disrupt these systems, which is associated with wear and health risk, not a guaranteed illness.',
      ],
      sources: [
        { label: 'McEwen (2007)', url: 'https://doi.org/10.1152/physrev.00041.2006' },
        { label: 'WHO: Stress', url: 'https://www.who.int/news-room/questions-and-answers/item/stress' },
      ],
      example: {
        title: 'Dev’s pitch, minute by minute (simplified)',
        steps: [
          { text: '**Seconds in.** The fast system kicks in: heart rate up, alertness up, blood flow and fuel redirected. Digestion may pause.' },
          { text: '**Minutes in.** The slower hormonal route catches up and cortisol is released, helping make fuel available.' },
          { text: '**Afterwards.** Parasympathetic activity and feedback bring him back toward baseline. That recovery is part of a healthy response.' },
          { text: '**The catch.** Dev’s evenings of emails keep recruiting these systems with little recovery. That pattern, not Friday’s surge, is what’s associated with longer-term cost.' },
        ],
      },
      check: {
        prompt: 'Which statement about Dev’s stress response is accurate?',
        options: [
          { text: 'Fast and slow systems mobilise him, and other systems help bring him back to baseline.', correct: true, feedback: 'Right. Several overlapping systems respond and then recover. Short-term, that can support performance.' },
          { text: 'Cortisol is a toxin, so any rise in it during the pitch is damaging him.', misconception: 'Cortisol is poison', feedback: 'Cortisol helps make fuel available and tunes immune function. It’s part of the normal response, not simply a toxin.' },
          { text: 'One stress meter, his cortisol level, tells us exactly how stressed he is.', misconception: 'A single stress meter', feedback: 'Nervous, hormonal, immune, metabolic and cardiovascular systems all take part. There is no single meter.' },
          { text: 'The response is a malfunction; a calm, healthy body wouldn’t react to a mere pitch at all.', misconception: 'Any reaction is a malfunction', feedback: 'Reacting to a challenge is part of adapting. These responses can help short-term performance. The concern is relentless activation without recovery.' },
        ],
      },
      retry: {
        prompt: 'Why can a stress response be helpful in the short term yet costly when sustained?',
        options: [
          { text: 'Short-term changes help meet a demand; prolonged activation with little recovery may carry costs.', correct: true, feedback: 'Exactly. The same machinery that helps in a sprint can add up when it rarely switches off. Duration and recovery make the difference.' },
          { text: 'It can’t be both: any given stress response is either always helpful or always harmful to the body.', misconception: 'Stress has a fixed sign', feedback: 'The same response can help in the moment and add up over time. Context, duration and recovery change its effect.' },
          { text: 'Because the body runs out of adrenaline after a few uses.', misconception: 'Running out of stress chemicals', feedback: 'Nothing here is about a fixed supply. The concern is the cumulative cost of keeping systems adjusted, called allostatic load.' },
          { text: 'Because sustained stress always goes on to cause a specific disease.', misconception: 'Chronic stress guarantees disease', feedback: 'Prolonged strain is associated with wear and higher risk, not a guaranteed illness.' },
        ],
      },
      trails: [
        {
          id: 'st-body-tend-befriend',
          q: 'Is fight-or-flight the only way people respond to stress?',
          a: 'Probably not. In 2000, Shelley Taylor and colleagues proposed that while fight-or-flight may describe the core physiological response in both sexes, women’s **behaviour** under stress often looks more like **tend-and-befriend**: protecting themselves and their offspring, and turning to social networks. They suggested the hormone oxytocin may be central to it. It is an influential theory, not a settled finding.',
          sources: [{ label: 'Taylor et al. (2000), Tend-and-befriend, not fight-or-flight', url: 'https://doi.org/10.1037/0033-295x.107.3.411' }],
        },
        {
          id: 'st-body-hpa-chain',
          q: 'What actually tells the adrenal glands to release cortisol?',
          a: 'A relay that starts in the brain. When the **amygdala** perceives danger, it sends a distress signal to the hypothalamus. If the threat persists, the hypothalamus releases CRH, which prompts the pituitary gland to release ACTH, which tells the adrenal glands to release cortisol. Once the threat passes, cortisol levels fall.',
          sources: [{ label: 'Harvard Health Publishing, Understanding the stress response', url: 'https://www.harvardhealth.org/staying-healthy/understanding-the-stress-response' }],
        },
      ],
    },
    {
      id: 'st-evidence',
      title: 'Measuring stress, and reading claims about it',
      takeaway: 'Stress research measures different things: exposure, appraisal, feelings and biology. One cortisol sample can’t sum up a history, and stress–illness links don’t prove cause.',
      hook: 'Monday, Dev’s company wellness check takes one saliva sample at 4 pm and reports: “Cortisol normal. Low stress.” The same day a headline says: “Stress causes disease.” Can either claim carry that much weight?',
      explain: [
        'Research measures different things: **exposure** (events, workload), **appraisal** or perceived stress, feelings and behaviour, and **biology**, such as heart rate or cortisol. Each answers a different question.',
        'Cortisol varies with time of day, timing after an event and individual biology, so **one sample** can’t summarise a stress history. Self-reports capture lived experience but are shaped by recall and context.',
        'Stress is tangled up with poverty, illness and disrupted sleep, so an association with illness doesn’t prove cause or direction: being unwell can raise stress too.',
      ],
      visual: { panel: 2, caption: 'People and contexts vary: appraisal and support shape outcomes. A conceptual drawing.' },
      sources: [
        { label: 'Crosswell & Lockwood (2020)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7359652/' },
        { label: 'Stults-Kolehmainen & Sinha (2014), stress and physical activity', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3894304/' },
      ],
      example: {
        title: 'Check the wellness report and the headline',
        steps: [
          { text: '**What was measured?** One cortisol sample, which is biology at a single moment. It says nothing about Dev’s workload, his appraisal or his six months of late nights.' },
          { text: '**When?** 4 pm. Cortisol shifts across the day, so a single afternoon reading can’t summarise his stress history.' },
          { text: '**The headline.** Which stress, for how long, which disease, in whom? Was it [[observational|observational-study]]? Could illness, poverty or poor sleep drive both?' },
          { text: '**Verdict:** neither claim is false information, but neither carries the weight it’s given.' },
        ],
      },
      check: {
        prompt: 'Dev’s single 4 pm cortisol sample came back normal. What can you conclude?',
        options: [
          { text: 'Little: cortisol varies through the day, so one sample can’t summarise months.', correct: true, feedback: 'Right. Biology at one moment is one kind of measure. His workload, appraisal and recovery are different questions it can’t answer.' },
          { text: 'He isn’t stressed: a normal hormone reading settles the question.', misconception: 'One hormone reading = stress level', feedback: 'There’s no single stress meter. One sample reflects that moment, time of day and his biology, not months of overload.' },
          { text: 'The test must be broken, since he’s obviously been under stress for months.', misconception: 'A mismatch means a faulty test', feedback: 'The test may be fine. It’s measuring one thing at one time. Exposure, appraisal and biology can point in different directions.' },
          { text: 'His long-term health is fine, since his stress hormone is normal.', misconception: 'A snapshot predicts long-term health', feedback: 'Neither an event nor a single hormone reading tells us what someone’s long-term health will be.' },
        ],
      },
      retry: {
        prompt: 'A study finds people reporting high stress are more often ill. Why doesn’t that alone show that stress causes illness?',
        options: [
          { text: 'Illness can raise stress, and factors like poverty or poor sleep can affect both.', correct: true, feedback: 'Exactly. Direction can run both ways and confounders can drive both. Longitudinal and causal designs are needed to untangle them.' },
          { text: 'It does show it: a strong, repeated link is enough on its own to prove what the cause is.', misconception: 'Correlation proves causation', feedback: 'A link can arise because illness raises stress or because a third factor drives both. The association alone can’t settle direction.' },
          { text: 'Because people’s self-reports of stress are always exaggerated or made up.', misconception: 'Self-reports are worthless', feedback: 'Self-reports capture lived experience. They’re shaped by recall and context, but that doesn’t make them invented.' },
          { text: 'Because stress has no real link with physical health at all.', misconception: 'Over-correcting to no link', feedback: 'Prolonged strain is associated with greater health risk. The point is that an association can’t, on its own, establish cause or direction.' },
        ],
      },
      trails: [
        {
          id: 'st-evidence-awakening',
          q: 'Why does the time of day matter so much for cortisol?',
          a: 'Cortisol follows a daily rhythm: it usually peaks in the morning, just before waking, and is lower by bedtime. On top of that it rises sharply over the first 30 to 45 minutes after waking, the **cortisol awakening response**. Because that rise depends on exact timing, researchers ask people to collect saliva on a strict schedule starting the moment they wake.',
          sources: [{ label: 'Cleveland Clinic, Cortisol', url: 'https://my.clevelandclinic.org/health/articles/22187-cortisol' }, { label: 'Stalder et al. (2016), Cortisol awakening response: expert consensus guidelines', url: 'https://doi.org/10.1016/j.psyneuen.2015.10.010' }],
        },
        {
          id: 'st-evidence-hair',
          q: 'Can cortisol be measured over months rather than at one moment?',
          a: 'Hair is one option. Saliva and urine capture cortisol levels at the moment of sampling, while hair cortisol analysis reflects the body’s exposure **over longer periods**, giving a month-by-month measure. Researchers see it as a complement to the other tests, not a replacement, and questions about its limits remain open.',
          sources: [{ label: 'Russell et al. (2012), Hair cortisol as a biological marker of chronic stress', url: 'https://doi.org/10.1016/j.psyneuen.2011.09.009' }],
        },
        {
          id: 'st-evidence-colds',
          q: 'Has anyone tested whether stress makes illness more likely, not just goes with it?',
          a: 'One classic study came close. In 1991, Sheldon Cohen and colleagues measured stress in 394 healthy volunteers, then gave them nasal drops of cold viruses and quarantined them. Colds rose step by step with stress, from about 27% to 47%, even after controlling for age, sex, education and more. Stress was measured, not assigned, so it is strong evidence but not airtight.',
          sources: [{ label: 'Cohen, Tyrrell & Smith (1991), Psychological stress and susceptibility to the common cold', url: 'https://doi.org/10.1056/NEJM199108293250903' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation. No pitches this time. Rosa (made up) runs a small café, and a health inspection is due next week.',
    check: {
      prompt: 'Rosa’s brother says: “Stress is bad for you, so any stress about the inspection is harming her.” Which reply fits the evidence best?',
      options: [
        { text: 'A brief surge can be adaptive; duration, recovery and her support matter more.', correct: true, feedback: 'Yes. A short surge often helps meet a demand. Costs are linked with persistent strain and little recovery, shaped by control and support.' },
        { text: 'He’s right: any stress response at all is damaging her health.', misconception: 'All stress is harmful', feedback: 'Short-term responses can support performance. The concern is prolonged activation with little recovery, not one inspection.' },
        { text: 'She’ll be fine as long as her cortisol level stays low all week.', misconception: 'One hormone reading = stress level', feedback: 'There’s no single stress meter, and cortisol isn’t simply a toxin. Duration, appraisal and recovery matter more than one number.' },
        { text: 'Inspections are equally stressful for every café owner, in exactly the same way.', misconception: 'Same event, same stress', feedback: 'Appraisal, preparation, control and support differ, so the same inspection can feel manageable to one owner and overwhelming to another.' },
      ],
    },
    retry: {
      prompt: 'Six months later Rosa is short-staffed, working every weekend with no break. Which description fits best?',
      options: [
        { text: 'Possible chronic strain: a persistent demand with little recovery, even without a crisis.', correct: true, feedback: 'Right. Persistence and limited recovery are what make it chronic. It’s associated with cumulative cost, not a guaranteed illness.' },
        { text: 'Acute stress, since each weekend is a separate, short-lived event of its own.', misconception: 'Repeated acute = always acute', feedback: 'Each weekend may be a short demand, but recurring pressure with no downtime is what “chronic” describes.' },
        { text: 'It isn’t stress at all, because nothing bad or dramatic has actually happened to her yet.', misconception: 'Stress = bad events', feedback: 'Stress isn’t a list of bad events. Ongoing demands with limited recovery count, even without a single crisis.' },
        { text: 'Proof that she will get ill soon if nothing changes.', misconception: 'Chronic stress guarantees disease', feedback: 'Prolonged strain is associated with greater risk, not a guaranteed illness. No simple label predicts an individual outcome.' },
      ],
    },
  },
  recap: 'Stress is a process shaped by the demand, how you appraise it and whether you recover; short bursts can help while persistent strain can add up, and one hormone reading or one correlation can’t tell the whole story.',
};
