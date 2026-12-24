// Lesson: spotlight-effect. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['spotlight-effect'] = {
  title: 'The spotlight effect, through one new job',
  minutes: 10,
  scenario: {
    name: 'Leo’s first month at work',
    setup: 'Leo, 26, is three weeks into his first office job. This month brings his first team meetings and his first big presentation. Leo and his colleagues are made up. The studies you’ll meet along the way are real.',
  },
  interactives: {
    views: {
      type: 'compare',
      prompt: 'After the meeting, compare what **Leo** had access to with what his colleague **Dana**, sitting across the table, had access to. View both.',
      note: 'An illustrative scene. Leo and Dana are made up.',
      predict: {
        prompt: 'Guess first: how much of what Leo felt and noticed was available to Dana?',
        options: ['Most of it', 'About half', 'Very little'],
      },
      facts: [
        { id: 'stain', label: 'The coffee stain' },
        { id: 'nerves', label: 'How nervous Leo felt' },
        { id: 'wobble', label: 'His voice wobbling on slide 4' },
        { id: 'mind', label: 'What’s on their mind' },
        { id: 'picture', label: 'Overall picture of Leo' },
      ],
      scenarios: [
        { id: 'leo', label: 'Leo’s inside view', values: { stain: 'Knows exactly where it is. Checked it five times.', nerves: 'Felt every heartbeat.', wobble: 'Heard it loud and clear.', mind: 'Himself: the stain, the wobble, how he’s coming across.', picture: 'A stain and a wobble.' } },
        { id: 'dana', label: 'Dana’s outside view', values: { stain: 'Might glimpse it if she looks his way.', nerves: 'Can’t feel it. Sees a mostly calm face.', wobble: 'Was reading slide 4 at the time.', mind: 'Her own update, next on the agenda.', picture: 'The new hire who gave a clear update.' } },
      ],
      observe: 'Leo starts from a vivid inside view that Dana simply doesn’t have, and she’s busy with her own concerns. Estimating her view by starting from his own and adjusting too little is how the spotlight effect is thought to arise.',
    },
    settings: {
      type: 'sorter',
      prompt: 'For each moment, is the person **likely overestimating** how much attention they get, or is **close attention likely real**?',
      note: 'Illustrative everyday moments. Real settings can be mixed.',
      buckets: [
        { id: 'over', label: 'Likely overestimating attention' },
        { id: 'real', label: 'Close attention is likely real' },
      ],
      items: [
        { id: 'cafe', text: 'Walking into a busy café with a small stain on your sleeve.', bucket: 'over', why: 'Everyone is busy with their own orders and conversations, and nobody has been asked to watch you.' },
        { id: 'interview', text: 'Answering questions in a job interview while a panel takes notes.', bucket: 'real', why: 'The panel’s task is to evaluate you. Close attention is the whole point of the setting.' },
        { id: 'call', text: 'Mispronouncing one word during a long group video call.', bucket: 'over', why: 'One slip in a long call, with everyone thinking about their own points: a classic place to overestimate notice.' },
        { id: 'recital', text: 'Playing a solo at a music exam in front of examiners.', bucket: 'real', why: 'The examiners are explicitly assessing the performance, so their attention is real.' },
        { id: 'jacket', text: 'Wearing a new jacket you love to the office.', bucket: 'over', why: 'People also overestimated attention to shirts they felt good about. Pride raises salience just as embarrassment does.' },
        { id: 'toast', text: 'Giving a wedding toast that everyone has turned to hear.', bucket: 'real', why: 'Everyone has stopped to listen. For those few minutes you really are the focus.' },
      ],
      observe: 'Same feeling of being watched, different realities. Whether attention is overestimated depends on who is watching and why. Where attention is real, preparing well makes sense; where it isn’t, the spotlight effect is a useful check.',
    },
  },
  glossary: {
    salient: { term: 'Salient', def: 'Standing out clearly from its surroundings. A salient thing in a busy scene tends to be detected and identified easily.', source: { label: 'APA Dictionary of Psychology, salient', url: 'https://dictionary.apa.org/salient' } },
    'egocentric-bias': { term: 'Egocentric bias', def: 'A judgment skewed by leaning too heavily on your own point of view. Gilovich and colleagues used it for the spotlight effect: anchoring on your own rich experience and adjusting too little for other people’s.', source: { label: 'Gilovich, Medvec & Savitsky (2000), the spotlight effect', url: 'https://doi.org/10.1037/0022-3514.78.2.211' } },
    'anchoring-and-adjustment': { term: 'Anchoring and adjustment', def: 'Estimating by starting from an initial value (the anchor) and adjusting away from it. The adjustment tends to be too small, so the answer stays biased toward the starting point.', source: { label: 'APA Dictionary of Psychology, anchoring bias', url: 'https://dictionary.apa.org/anchoring-bias' } },
    'illusion-of-transparency': { term: 'Illusion of transparency', def: 'The tendency to overestimate how well others can read your inner states, such as nervousness, disgust or lying. People believe their feelings “leak out” more than they really do.', source: { label: 'Gilovich, Savitsky & Medvec (1998), the illusion of transparency', url: 'https://doi.org/10.1037/0022-3514.75.2.332' } },
    'social-anxiety': { term: 'Social anxiety', def: 'Fear or anxiety in situations where you might be scrutinized, evaluated or judged by others. When it lasts and disrupts daily life, it can be diagnosed as social anxiety disorder.', source: { label: 'US National Institute of Mental Health, Social anxiety disorder', url: 'https://www.nimh.nih.gov/health/publications/social-anxiety-disorder-more-than-just-shyness' } },
  },
  concepts: [
    {
      id: 'se-gap',
      title: 'Less noticed than it feels',
      takeaway: 'The spotlight effect is overestimating how much others notice our appearance, actions or mistakes. It’s an overestimate, not proof that nobody notices.',
      hook: 'Ten minutes before his first team meeting, Leo spills coffee down his shirt. There’s no time to change. Walking in, he’s sure the stain is the first thing all twelve colleagues will see.',
      predict: {
        prompt: 'Quick guess (no score): in a real study, students wore an embarrassing T-shirt into a room of peers and guessed that about 46% of observers could identify the image on it. What share actually could?',
        options: ['About the same, around 46%', 'About half that, around 23%', 'Almost nobody, under 5%'],
        reveal: 'About **23%**, roughly half what the wearers guessed. Not zero: plenty of people did notice. The gap between those two numbers is the spotlight effect.',
      },
      explain: [
        'The **spotlight effect** is our tendency to overestimate how much other people notice our appearance, actions or mistakes. It’s a gap between how [[salient]] something feels from the inside and how much attention it actually gets.',
        'In the classic study, students wore a T-shirt with an image of Barry Manilow, a singer the participants found embarrassing. Wearers overestimated how many observers noticed. Related studies found people also overestimated how memorable their comments in a discussion were, good or bad.',
        'It isn’t only about shame: people also overestimated attention to shirts they felt good about. And the gap isn’t “nobody notices”. Some people do.',
      ],
      visual: { panel: 0, caption: 'Self-focus feels like public focus: one person in a pool of light, while most people around attend to their own tasks. A conceptual drawing.' },
      sources: [{ label: 'Gilovich, Medvec & Savitsky (2000), the spotlight effect', url: 'https://doi.org/10.1037/0022-3514.78.2.211' }],
      example: {
        title: 'Reading the T-shirt result carefully',
        steps: [
          { text: '**The estimate:** wearers guessed that about 46% of observers could identify the image on the shirt.' },
          { text: '**The reality:** about 23% actually could, roughly half the guess.' },
          { text: '**What it shows:** in this setting, the wearers’ sense of being noticed ran well ahead of what observers noticed.' },
          { text: '**What it doesn’t show:** that nobody noticed (nearly a quarter did), or that the gap is always “twice”. There were only 15 wearers, all Cornell undergraduates.' },
        ],
      },
      check: {
        prompt: 'Which statement best captures the spotlight effect?',
        options: [
          { text: 'People tend to overestimate how much others notice their appearance or actions.', correct: true, feedback: 'Right. It’s a gap between estimated and actual attention, measured in particular settings. In the shirt study, wearers expected about twice the notice they got.' },
          { text: 'Nobody really notices anything about you, so there’s nothing to worry about when you walk into a room.', misconception: 'Nobody notices you', feedback: 'About 23% of observers did identify the shirt’s image. The effect is an overestimate of attention, not proof of being invisible.' },
          { text: 'It only happens to people when they feel embarrassed about something.', misconception: 'It’s only about shame', feedback: 'People also overestimated attention to shirts they felt good about, and to good comments as well as bad ones. It’s about salience, not just embarrassment.' },
          { text: 'Other people notice about twice as much about us as we expect.', misconception: 'Reversing the direction', feedback: 'It runs the other way: we expect more notice than we get. In the shirt study wearers guessed about 46%, and about 23% could identify the image.' },
        ],
      },
      retry: {
        prompt: 'Leo makes a sharp point in the meeting and assumes everyone will remember it for weeks. What does the research suggest?',
        options: [
          { text: 'He may overestimate how memorable it was. People did this for good comments as well as bad ones.', correct: true, feedback: 'Yes. In the discussion studies, people overestimated how memorable their comments were, good or bad. Salience to you isn’t the same as attention from others.' },
          { text: 'Only embarrassing moments get overestimated, so his guess is probably accurate.', misconception: 'It’s only about shame', feedback: 'The effect showed up for positive moments too, including shirts people felt good about and good comments in discussions.' },
          { text: 'Nobody will remember a single word of it by tomorrow.', misconception: 'Nobody notices you', feedback: 'That overcorrects. Some people may well remember it. The research is about an overestimate, not about being invisible.' },
        ],
      },
      trails: [
        {
          id: 'se-gap-teens',
          q: 'Is this the same as the “imaginary audience” people describe in teenagers?',
          a: 'They are close cousins. Psychologist David Elkind described the **imaginary audience**: an early adolescent’s belief that others are constantly watching and evaluating their looks and behaviour, when no such audience exists. It is seen as part of that stage’s heightened self-consciousness. The spotlight effect is narrower: an overestimate of how many people notice, measured in college students rather than a belief that everyone is always watching.',
          sources: [{ label: 'APA Dictionary of Psychology, imaginary audience', url: 'https://dictionary.apa.org/imaginary-audience' }],
        },
        {
          id: 'se-gap-liking',
          q: 'If people notice me less than I think, do they also like me less than I think?',
          a: 'If anything, the reverse. After conversations between strangers in the lab, new dorm mates and members of a workshop, people systematically underestimated how much their partners liked them and enjoyed their company. The researchers called this the **liking gap**, and among dorm mates it lasted for months.',
          sources: [{ label: 'Boothby, Cooney, Sandstrom & Clark (2018), the liking gap', url: 'https://doi.org/10.1177/0956797618783714' }],
        },
      ],
    },
    {
      id: 'se-why',
      title: 'Why it happens: the inside view',
      takeaway: 'We start from our own vivid experience and adjust too little for what others can’t see or are too busy to notice.',
      hook: 'Back at his desk, Leo replays the meeting. He knows how hot his face felt, how his voice wobbled on one slide, and exactly where the stain sits. Surely they saw all of it? Before you answer, compare the two views.',
      activity: { id: 'views', placement: 'before-explain' },
      explain: [
        'We have unusually vivid access to our own experience: what we’re wearing, how nervous we feel, exactly when we stumbled. Other people don’t share that stream, and they’re busy with their own concerns.',
        'When we imagine their view, we tend to start from our own vivid perspective and **adjust too little**. Researchers describe this as an **[[egocentric bias]]**, an [[anchoring-and-adjustment]] process. Later studies found observers’ own preoccupation helped explain the gap.',
        'A related but distinct idea is the **[[illusion of transparency]]**: believing that private feelings, like nervousness, are more visible than they are.',
      ],
      analogy: 'It’s like judging how loud your own chewing is to the person opposite. Inside your head it’s booming, so even after you allow for the distance, your guess starts too high.',
      sources: [
        { label: 'Gilovich, Medvec & Savitsky (2000)', url: 'https://doi.org/10.1037/0022-3514.78.2.211' },
        { label: 'Gilovich, Kruger & Medvec (2002), observers’ attention', url: 'https://doi.org/10.1006/jesp.2001.1490' },
      ],
      example: {
        title: 'Anchor, then adjust (too little)',
        steps: [
          { text: '**Anchor:** Leo starts from his inside view. The stain feels enormous and the wobble felt deafening.' },
          { text: '**Adjust:** he tells himself, “Well, they weren’t staring at me the whole time,” and lowers his guess a little.' },
          { text: '**Not enough:** he still doesn’t allow for how much Dana couldn’t see, or how busy she was preparing her own update.' },
          { text: '**Result:** his estimate lands well above what she noticed. A vivid starting point plus too small an adjustment is the proposed mechanism.' },
        ],
      },
      check: {
        prompt: 'According to the researchers, why does the spotlight effect happen?',
        options: [
          { text: 'We start from our own vivid view and adjust too little for what others can’t see.', correct: true, feedback: 'Right. An egocentric starting point plus insufficient adjustment. Others lack our inside information and have their own concerns.' },
          { text: 'Other people are deliberately ignoring us, so we feel more exposed than we are.', misconception: 'Others are indifferent or hostile', feedback: 'Nothing in the research says observers ignore anyone on purpose. They’re occupied with their own concerns and simply don’t share our inside view.' },
          { text: 'Only unusually self-conscious people imagine attention that isn’t there.', misconception: 'It’s a personality flaw', feedback: 'It showed up in ordinary student samples across several tasks. It’s a common pattern that comes from starting with your own vivid view, not a flaw of particular people.' },
          { text: 'Others can see our nervousness, so they really do watch us more closely than we’d like to believe.', misconception: 'Feelings are visible', feedback: 'That’s the illusion of transparency: we tend to think private feelings like nervousness are more visible than they are. Others mostly see the outside.' },
        ],
      },
      retry: {
        prompt: 'Leo is sure his colleagues could see how nervous he was. Which idea best describes that belief?',
        options: [
          { text: 'The illusion of transparency: overestimating how visible our feelings are.', correct: true, feedback: 'Yes. It’s related to the spotlight effect but distinct: it’s about inner states like nervousness, not about appearance or actions being noticed.' },
          { text: 'The spotlight effect, which is simply another name for feeling nervous in front of other people.', misconception: 'Spotlight effect = anxiety', feedback: 'The spotlight effect is overestimating notice of appearance or actions. Believing inner feelings show is the related illusion of transparency. Neither is simply being nervous.' },
          { text: 'Accurate perception, since nervous people are easy for others to read.', misconception: 'Feelings are visible', feedback: 'The illusion-of-transparency idea is that we overestimate how visible our feelings are. Others mostly see the outside, and they’re busy with their own concerns.' },
        ],
      },
      trails: [
        {
          id: 'se-why-anchoring',
          q: 'Does anchoring and adjustment show up outside social situations?',
          a: 'Yes, it was first described for numerical guesses. Tversky and Kahneman (1974) named adjustment from an anchor as one of three mental shortcuts people use when judging under uncertainty: usually effective, but prone to predictable errors. In a classic example, people quickly estimating 9 × 8 × 7 × … × 1 give higher answers than people estimating 1 × 2 × 3 × … × 9, though the product is the same.',
          sources: [{ label: 'Tversky & Kahneman (1974), Judgment under uncertainty', url: 'https://doi.org/10.1126/science.185.4157.1124' }, { label: 'APA Dictionary of Psychology, anchoring bias', url: 'https://dictionary.apa.org/anchoring-bias' }],
        },
        {
          id: 'se-why-transparency',
          q: 'Where else does the illusion of transparency show up?',
          a: 'In the 1998 studies that named it, people telling lies overestimated how easily others could detect them, and people believed their feelings of disgust were more apparent than they were. A final pair of studies explored what the illusion means for bystanders’ reluctance to step in during emergencies. The same explanation fits throughout: anchoring on your own inner experience and adjusting too little.',
          sources: [{ label: 'Gilovich, Savitsky & Medvec (1998), the illusion of transparency', url: 'https://doi.org/10.1037/0022-3514.75.2.332' }],
        },
      ],
    },
    {
      id: 'se-mistakes',
      title: 'Mistakes are judged less harshly than we fear',
      takeaway: 'People often expect harsher judgments after a slip than observers give, because observers weigh it against everything else. Check what people actually did.',
      hook: 'In the next meeting Leo gets a key number wrong and has to correct himself out loud. On the walk home he replays it again and again: “Everyone must think I’m unprepared.”',
      explain: [
        'The same gap applies to judgment, not just noticing. In studies of social mishaps and public failures, people often expected harsher judgments than observers actually gave.',
        'Why? The person who slipped focuses on the mistake. Observers can take in the situation and everything else they know about the person, so one slip carries less weight in their overall impression.',
        'That suggests a useful check: what did people actually say or do? It’s a prompt to look at evidence, not a demand to dismiss discomfort. Sometimes an audience really is paying close attention, and a mistake can matter.',
      ],
      sources: [{ label: 'Savitsky, Epley & Gilovich (2001), mishaps and judgment', url: 'https://doi.org/10.1037/0022-3514.81.1.44' }],
      example: {
        title: 'Leo checks the evidence',
        steps: [
          { text: '**His prediction:** “Everyone thinks I’m unprepared.”' },
          { text: '**What happened:** one colleague asked a follow-up about the corrected figure. Then the meeting moved on to the next item.' },
          { text: '**What observers had:** three weeks of Leo’s work, a clear update today, and their own agenda points to think about. One slip sits inside all of that.' },
          { text: '**A reasonable conclusion:** some people noticed, and they probably judged it less harshly than he fears. If the number matters, he can send the correct figure and move on.' },
        ],
      },
      check: {
        prompt: 'After his slip, what does the research suggest about Leo’s fear that “everyone must think I’m unprepared”?',
        options: [
          { text: 'He may expect harsher judgment than they give; they weigh the slip against everything else.', correct: true, feedback: 'Right. People who slipped focused on the mistake; observers took in the situation and other information, and judged less harshly than expected.' },
          { text: 'He’s right, because one public slip defines how others see you, especially when you’re new to a team.', misconception: 'One mistake dominates impressions', feedback: 'That’s the inside view talking. Observers in these studies used the situation and other information about the person, so one slip weighed less than the person feared.' },
          { text: 'Nobody noticed the slip, so there’s nothing to think about at all.', misconception: 'Nobody notices you', feedback: 'Some colleagues surely noticed: he corrected himself out loud. The research is about overestimating how harsh the judgment is, not about mistakes going unseen.' },
          { text: 'Mistakes never matter at work, so the feeling should just be ignored.', misconception: 'Dismissing discomfort', feedback: 'Sometimes mistakes do matter and people do pay close attention. The check is about looking at evidence, not waving the feeling away.' },
        ],
      },
      retry: {
        prompt: 'Which question is most useful for Leo to ask himself on the walk home?',
        options: [
          { text: '“What did people actually say or do afterwards?”', correct: true, feedback: 'Yes. Comparing the fear with evidence is the check the research suggests, and it leaves room for the possibility that the slip did matter.' },
          { text: '“How do I make sure nobody ever sees me get something wrong?”', misconception: 'Avoidance fixes it', feedback: 'That keeps the spotlight on himself. Everyone slips sometimes; the research-based move is checking how others actually responded.' },
          { text: '“Why am I so irrational about everything?”', misconception: 'The bias is a personal flaw', feedback: 'The spotlight effect is a common pattern, not a personal failing. Asking what others actually did is more useful than judging yourself for the feeling.' },
        ],
      },
      trails: [
        {
          id: 'se-mistakes-harsh',
          q: 'Aren’t people quick to judge someone’s character from a single mistake?',
          a: 'Often they are: psychologists call it the **correspondence bias**. Epley, Savitsky and Gilovich (2002) reconciled that with the finding that blunderers overestimate how harshly they’ll be judged. Observers soften their harsh inferences when they can easily imagine being in the blunderer’s shoes, and the person who blundered tends to overlook that softening.',
          sources: [{ label: 'Epley, Savitsky & Gilovich (2002), empathy neglect', url: 'https://doi.org/10.1037/0022-3514.83.2.300' }],
        },
        {
          id: 'se-mistakes-vulnerable',
          q: 'Will owning up to a mistake make me look weak?',
          a: 'Probably less than you fear. Across seven studies of the **beautiful mess effect**, people rated showing vulnerability, such as confessing love or asking for help, more negatively when imagining themselves doing it than when imagining someone else. The authors link this to seeing our own situation in concrete, negative detail and other people’s more abstractly.',
          sources: [{ label: 'Bruk, Scholl & Bless (2018), beautiful mess effect', url: 'https://doi.org/10.1037/pspa0000120' }],
        },
      ],
    },
    {
      id: 'se-limits',
      title: 'When the spotlight is real',
      takeaway: 'The gap varies with who is watching and why. Real evaluation, anxiety and group position matter, so the effect is never a reason to dismiss someone’s experience.',
      hook: 'Next month Leo presents to the board, who will formally score his proposal. A friend says: “Relax, it’s the spotlight effect. Nobody’s really watching.”',
      explain: [
        'The size of the gap varies with what happened and who is watching. A busy colleague may notice little; someone asked to evaluate you is paying close attention. The board is the second kind.',
        'In one study, people with [[social-anxiety]] concerns reported a larger spotlight effect under high evaluation. That links perceived scrutiny to context. It isn’t a diagnosis, and it doesn’t show every fear of attention is mistaken.',
        'Group position matters too. Black, Latino/Latina and female participants felt more spotlighted when topics about their group came up, linked to being the only one and pressure to represent a group. That’s evidence about settings, not “all in their heads”.',
      ],
      visual: { panel: 2, caption: 'Not a universal rule: real scrutiny, anxiety and context still matter. A conceptual drawing.' },
      sources: [
        { label: 'Brown & Stopa (2007), evaluation and social anxiety', url: 'https://doi.org/10.1016/j.janxdis.2006.11.006' },
        { label: 'Crosby, King & Savitsky (2014), group position', url: 'https://doi.org/10.1177/1948550614527625' },
      ],
      example: {
        title: 'Two audiences, two answers',
        steps: [
          { text: '**Team meeting:** colleagues busy with their own agenda, nobody asked to judge Leo. The spotlight effect is a good bet: he probably overestimates the attention.' },
          { text: '**Board presentation:** people explicitly asked to evaluate his proposal. Close attention is real here, and preparing well is a sensible response, not a bias.' },
          { text: '**The friend’s advice** carries a finding from one kind of setting into a different one. It’s a tendency in some settings, not a rule that nobody watches.' },
          { text: 'So the useful question isn’t “Is this the spotlight effect?” It’s “Who is watching, and why?” Try it on a few moments.' },
        ],
      },
      activity: { id: 'settings' },
      check: {
        prompt: 'Is Leo’s friend right that the spotlight effect means “nobody’s really watching” the board presentation?',
        options: [
          { text: 'No. The board is explicitly evaluating him, so close attention is real; the effect is a tendency in some settings.', correct: true, feedback: 'Right. The gap varies with the setting and who’s watching. A busy observer notices less than someone asked to evaluate.' },
          { text: 'Yes. The research shows people always overestimate the attention they get.', misconception: 'A universal rule', feedback: 'The finding varies with what happened and who’s watching. Studies of busy observers don’t license “nobody watches” for an audience whose job is to evaluate.' },
          { text: 'Yes, and if Leo still feels nervous, that’s just a mistaken belief.', misconception: 'Anxiety is merely a mistaken belief', feedback: 'The anxiety research doesn’t show fear of attention is just a mistake. Perceived scrutiny rose with real evaluation, and the board is real evaluation.' },
          { text: 'No, because the spotlight effect has since been disproved.', misconception: 'Throwing out the whole finding', feedback: 'It’s been shown in more than one task. The problem with the friend’s advice is applying the finding to the wrong setting, not the finding itself.' },
        ],
      },
      retry: {
        prompt: 'Leo’s colleague is the only woman on her team. She says she feels watched whenever gender comes up in meetings. What’s the most evidence-based response?',
        options: [
          { text: 'Take it seriously: studies link this feeling to being the only one in a group.', correct: true, feedback: 'Yes. The research treats this as evidence about particular settings, not a reason to tell people facing real scrutiny or exclusion that it’s all in their heads.' },
          { text: 'Explain that it’s the spotlight effect, so nobody is really looking.', misconception: 'Using the effect to dismiss people', feedback: 'That misuses the finding. The research connects this feeling to solo status and group pressure, and warns against dismissing people facing real scrutiny.' },
          { text: 'Suggest she simply stop feeling that way, since feelings aren’t evidence of anything happening in the room.', misconception: 'Dismissing discomfort', feedback: 'The feeling is part of what the research documents, tied to the setting. A better response looks at the setting, not just at her reaction.' },
        ],
      },
      trails: [
        {
          id: 'se-limits-sad',
          q: 'When does nervousness about being watched become social anxiety disorder?',
          a: 'The US National Institute of Mental Health describes it as fear or anxiety in situations where you may be scrutinized, evaluated or judged, a fear that often feels uncontrollable. For a diagnosis, the feelings must last at least six months and interfere with work, school or relationships. Treatment typically involves psychotherapy, medication or both, with cognitive behavioral therapy described as the “gold standard” therapy.',
          sources: [{ label: 'US National Institute of Mental Health, Social anxiety disorder', url: 'https://www.nimh.nih.gov/health/publications/social-anxiety-disorder-more-than-just-shyness' }],
        },
        {
          id: 'se-limits-threat',
          q: 'Can feeling you represent your group actually change how you perform?',
          a: 'Research on **stereotype threat** suggests it can. Steele and Aronson (1995) defined it as being at risk of confirming a negative stereotype about your group. Black participants underperformed relative to White participants on a difficult verbal test when it was presented as a measure of ability, but not when it wasn’t.',
          sources: [{ label: 'Steele & Aronson (1995), stereotype threat', url: 'https://doi.org/10.1037/0022-3514.69.5.797' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, away from the office. Jess, 17, is learning to use the weights at a busy gym.',
    check: {
      prompt: 'Jess fumbles a machine and is sure everyone saw and now thinks she doesn’t belong. Which reading fits the evidence best?',
      options: [
        { text: 'She probably overestimates how many noticed and how harshly they judged.', correct: true, feedback: 'Yes. Notice tends to be overestimated, judgment is often harsher in imagination than in reality, and “not everyone” isn’t “no one”.' },
        { text: 'Everyone saw it, because a mistake like that stands out to anyone.', misconception: 'Inside view = outside view', feedback: 'That’s the vivid inside view. Gym-goers are mostly busy with their own sets, and observers tend to judge slips less harshly than the person expects.' },
        { text: 'Nobody saw it at all, so she shouldn’t feel anything about it.', misconception: 'Nobody notices you', feedback: 'That overcorrects. Some people may have seen it. The research describes an overestimate, and it doesn’t ask her to dismiss the feeling.' },
        { text: 'She should avoid the gym until she can use every machine perfectly, so nobody sees her get it wrong again.', misconception: 'Avoidance fixes it', feedback: 'That lets an imagined spotlight make the decision. Checking how people actually react is more useful than avoiding the place.' },
      ],
    },
    retry: {
      prompt: 'Same gym, a week later. Jess does a fitness assessment while a coach records her form. She feels watched. Is this mainly the spotlight effect?',
      options: [
        { text: 'Probably not: the coach is explicitly assessing her, so close attention is real here.', correct: true, feedback: 'Right. Who is watching, and why, decides whether attention is overestimated. An assessor’s attention is the point of the setting.' },
        { text: 'Yes, because feeling watched is always the spotlight effect.', misconception: 'A universal rule', feedback: 'Feeling watched can be accurate. The spotlight effect is an overestimate compared with actual attention, and here actual attention is high.' },
        { text: 'Yes, so the coach probably isn’t really paying attention.', misconception: 'Nobody notices you', feedback: 'Watching her form is the coach’s job. Applying the busy-observer finding to an evaluator gets the setting wrong.' },
      ],
    },
  },
  recap: 'We tend to overestimate how much others notice and judge us, because we start from our own vivid inside view and adjust too little, but the gap depends on the setting, so ask who is watching and why.',
};
