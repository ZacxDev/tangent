// Lesson: the-art-of-persuasion. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['the-art-of-persuasion'] = {
  title: 'The art of persuasion, one pitch at a time',
  minutes: 11,
  scenario: {
    name: 'Rosa’s bike-lane pitch',
    setup: 'Rosa, 45, volunteers with a neighbourhood group that wants a protected bike lane on Mill Road. In three weeks she gets five minutes at a public meeting, facing neighbours who worry about parking and deliveries. Rosa, Mill Road and every number here are made up.',
  },
  interactives: {
    appeals: {
      type: 'sorter',
      prompt: 'Sort lines from Rosa’s draft speech by the appeal each one **mainly** uses.',
      buckets: [
        { id: 'ethos', label: 'Ethos (character)' },
        { id: 'pathos', label: 'Pathos (feeling)' },
        { id: 'logos', label: 'Logos (argument)' },
      ],
      items: [
        { id: 'crashes', text: '“Mill Road had more crashes than any nearby street over the past five years.”', bucket: 'logos', why: 'A claim backed by data. That’s the argument itself.' },
        { id: 'stake', text: '“Full disclosure: our group campaigns for cycling, so weigh what I say with that in mind.”', bucket: 'ethos', why: 'Disclosing her stake shows good faith. That’s character, shown in the speech.' },
        { id: 'picture', text: '“Picture your twelve-year-old cycling to school, and you not having to worry.”', bucket: 'pathos', why: 'It engages a feeling: care, and relief. Emotional, but not irrational.' },
        { id: 'tradeoff', text: '“If the lane costs a few parking spaces but cuts near-misses, that trade looks worth it.”', bucket: 'logos', why: 'Reasoning about a trade-off is argument, whether or not you agree with it.' },
        { id: 'listened', text: '“I’ve listened to the delivery drivers, and I don’t have every answer.”', bucket: 'ethos', why: 'Taking objections seriously and admitting limits shows what kind of speaker she is. That’s ethos.' },
        { id: 'phonecall', text: '“None of us wants another family on this street to get that phone call.”', bucket: 'pathos', why: 'It appeals to a shared fear and value. Pathos, aimed at something people genuinely care about.' },
      ],
      observe: 'Real lines often mix appeals; you sorted by the main one. Notice that Rosa’s ethos came from **what she said and disclosed**, not from a title, and her emotional lines appealed to things people genuinely value.',
      note: 'Rosa’s lines are illustrative.',
    },
    frames: {
      type: 'compare',
      prompt: 'One parking fact, three ways to say it. View all three, then see which rows change.',
      facts: [
        { id: 'fact', label: 'The underlying fact' },
        { id: 'words', label: 'The sentence' },
        { id: 'spotlight', label: 'What it spotlights' },
        { id: 'feel', label: 'How a worried shopkeeper may hear it' },
        { id: 'hides', label: 'What drops out of view' },
      ],
      scenarios: [
        {
          id: 'keep',
          label: 'Rosa’s group',
          values: {
            fact: '12 of 120 spaces removed',
            words: '“90% of parking stays.”',
            spotlight: 'What is kept',
            feel: 'A small change, probably fine',
            hides: 'Which spaces go, maybe hers',
          },
        },
        {
          id: 'lose',
          label: 'Shopkeepers’ flyer',
          values: {
            fact: '12 of 120 spaces removed',
            words: '“10% of parking lost.”',
            spotlight: 'What is lost',
            feel: 'A loss to resist',
            hides: 'That most parking stays, and what the lane is for',
          },
        },
        {
          id: 'full',
          label: 'Fuller version',
          values: {
            fact: '12 of 120 spaces removed',
            words: '“12 of 120 spaces go. Here’s where, and here’s what the lane is for.”',
            spotlight: 'The trade-off itself',
            feel: 'A choice to weigh',
            hides: 'Less: both sides are in view',
          },
        },
      ],
      observe: 'The fact never changed. Each frame moved the spotlight, and with it how the choice may feel. The fuller version isn’t neutral either, but it keeps **both sides of the trade-off** in view.',
      note: 'Numbers are illustrative. How much any frame shifts any one person varies.',
    },
    line: {
      type: 'sorter',
      prompt: 'Rosa’s group is brainstorming tactics. Sort each one: does it support informed choice, or undermine it?',
      buckets: [
        { id: 'persuasion', label: 'Ethical persuasion' },
        { id: 'manipulation', label: 'Manipulation' },
      ],
      items: [
        { id: 'limits', text: 'Sharing the crash data along with what it can’t show.', bucket: 'persuasion', why: 'Honest evidence, limits included, helps listeners make an informed choice.' },
        { id: 'drop', text: 'Quietly dropping the lost-parking figure because it hurts the case.', bucket: 'manipulation', why: 'It conceals a material fact listeners need to weigh the trade-off.' },
        { id: 'story', text: 'Telling a true story about a near-miss to show why safety matters.', bucket: 'persuasion', why: 'Emotion with honest content can help people see what’s at stake. Feeling isn’t the problem.' },
        { id: 'rush', text: 'Telling a frightened elderly neighbour the lane is her only way to stay safe, and she must sign tonight.', bucket: 'manipulation', why: 'It exploits a vulnerability and rushes her, leaving no room to think it over.' },
        { id: 'disclose', text: 'Saying “our group campaigns for cycling” before making the case.', bucket: 'persuasion', why: 'Disclosure helps listeners weigh the source. That supports their choice.' },
        { id: 'decided', text: 'Claiming the council has already decided, so objecting is pointless.', bucket: 'manipulation', why: 'It obstructs a fair “no”. People can’t refuse what they’re told is settled.' },
        { id: 'invite', text: 'Inviting delivery drivers to raise their objections at the meeting.', bucket: 'persuasion', why: 'Inviting objections keeps the “no” open. That respects agency.' },
      ],
      observe: 'Emotion turned up on **both** sides of the line. What separated them was agency: did listeners get the material facts, a fair chance to say no, and no exploitation of a weak spot?',
      note: 'Tactics are illustrative.',
    },
  },
  glossary: {
    rhetoric: { term: 'Rhetoric', def: 'Aristotle’s treatise on the art of public speaking. He defines rhetoric as the ability to see what is possibly persuasive in every given case.', source: { label: 'Stanford Encyclopedia of Philosophy, Aristotle’s Rhetoric', url: 'https://plato.stanford.edu/entries/aristotle-rhetoric/' } },
    'elaboration-likelihood-model': { term: 'Elaboration Likelihood Model', def: 'A theory of persuasion in which people’s thinking about a message runs along a continuum from little to a lot. With little thought, simple processes sway attitudes; with a lot, the message’s merits count.', source: { label: 'Petty & Briñol (2015), Emotion and persuasion', url: 'https://doi.org/10.1080/02699931.2014.967183' } },
    framing: { term: 'Framing', def: 'Presenting the same decision problem in different ways, for example as lives saved or as lives lost. Tversky and Kahneman showed this produces predictable shifts in what people prefer.', source: { label: 'Tversky & Kahneman (1981), The framing of decisions', url: 'https://doi.org/10.1126/science.7455683' } },
    'illusory-truth': { term: 'Illusory truth effect', def: 'The finding that repeated statements are easier to process, and so are judged more truthful, than new ones. It can occur even when people know the correct answer.', source: { label: 'Fazio et al. (2015), Knowledge does not protect against illusory truth', url: 'https://doi.org/10.1037/xge0000098' } },
    manipulation: { term: 'Manipulation', def: 'Influence that philosophers usually distinguish from both coercion and rational persuasion. Accounts differ on what makes it manipulative: bypassing reason, trickery, or non-coercive pressure.', source: { label: 'Stanford Encyclopedia of Philosophy, The Ethics of Manipulation', url: 'https://plato.stanford.edu/entries/ethics-manipulation/' } },
    'material-fact': { term: 'Material fact', def: 'In law, information is material when it is significant enough to determine an issue. Here, a material fact is one listeners would need to make up their own minds.', source: { label: 'Cornell Legal Information Institute, Material', url: 'https://www.law.cornell.edu/wex/material' } },
  },
  concepts: [
    {
      id: 'ap-triad',
      title: 'Three ways a case can land',
      takeaway: 'Aristotle’s map: ethos (character shown in the speech), pathos (the audience’s feelings), logos (the argument). They work together; it’s a lens, not a formula.',
      hook: 'Rosa’s first draft is one slide of crash statistics. Her friend reads it and says: “It’s all true, and I don’t care yet. Who are you, and why should this matter to me?”',
      predict: {
        prompt: 'Quick guess (no score): what is Rosa’s draft mostly missing?',
        options: ['Better statistics', 'A reason to trust her and a reason to care', 'Nothing. Facts speak for themselves'],
        reveal: 'Her facts may be fine. What’s thin is the rest: why listeners should trust **her** on this, and why it should matter to **them**. Aristotle described those as means of persuasion in their own right, alongside the argument.',
      },
      explain: [
        'In his *[[Rhetoric|rhetoric]]*, Aristotle names three means of persuasion. **Ethos**: the speaker’s character as it shows in the speech. **Pathos**: the audience’s emotional state. **Logos**: the argument itself.',
        'Two common misreadings. Ethos isn’t simply fame or credentials. And pathos isn’t automatically irrational: feeling that safety matters can be a fitting response.',
        'The three work **together**. And the triad is a teaching lens, not a validated checklist that predicts success.',
      ],
      analogy: 'Think of a three-legged stool: a sound argument, a speaker you can trust, and a reason to care. Saw off one leg and even solid facts start to wobble.',
      example: {
        title: 'Rebuild Rosa’s opening',
        steps: [
          { text: '**Logos:** “Here is the crash data for Mill Road, who collected it, and what it can’t tell us.” The argument, limits included.' },
          { text: '**Ethos:** “I’m with the cycling group, so you know where I stand. I also drive this road every day.” Disclosing her stake shows good faith.' },
          { text: '**Pathos:** “Many of you walk your kids to school along here. Safe trips matter to all of us.” A real value, engaged without vilifying anyone.' },
          { text: 'None of the three replaces the others. A moving story with no evidence, or flawless data from a speaker hiding her stake, each leaves a gap. Try sorting some lines yourself.' },
        ],
      },
      activity: { id: 'appeals' },
      check: {
        prompt: 'A well-known local celebrity backs the bike lane but gives no reasons at all. What is that leaning on, and what’s missing?',
        options: [
          { text: 'A credibility cue from fame. With no reasons given, the logos is missing.', correct: true, feedback: 'Right. Fame can sway people as a cue, but it isn’t an argument. Without reasons or evidence, there’s nothing to weigh.' },
          { text: 'Logos, because a famous person’s public opinion counts as an argument in its own right.', misconception: 'Status counts as evidence', feedback: 'Fame is a cue, not a reason. Logos means the argument and evidence for the claim, and the celebrity offered neither.' },
          { text: 'Strong ethos, since ethos is mainly about fame and credentials.', misconception: 'Ethos = fame or credentials', feedback: 'Aristotle’s ethos is the speaker’s character as shown in the speech itself. Fame is brought in from outside the speech, and it gives no reasons.' },
          { text: 'Pathos, which is why the endorsement is irrational.', misconception: 'Pathos is irrational', feedback: 'There’s no emotional appeal here. And pathos isn’t irrational anyway: engaging a feeling can fit the situation.' },
        ],
      },
      retry: {
        prompt: 'A neighbour calls Rosa’s story about her son’s near-miss “just emotional manipulation”. Which view best fits Aristotle’s map?',
        options: [
          { text: 'Pathos isn’t automatically irrational; caring about safety can fit, if the argument holds too.', correct: true, feedback: 'Yes. An emotional appeal can point at something that genuinely matters. The question is whether the reasons and facts are sound as well.' },
          { text: 'He’s right: any appeal to emotion is manipulation.', misconception: 'Emotion = manipulation', feedback: 'That would rule out almost every speech worth giving. Emotion is part of how people see what’s at stake; what matters is honesty and the soundness of the case.' },
          { text: 'It’s strong logos: the near-miss really happened, so the story proves the road is dangerous.', misconception: 'An anecdote is an argument', feedback: 'A true story can illustrate, but one case isn’t representative data. As evidence it needs support showing the example isn’t exceptional.' },
          { text: 'It’s irrelevant: only the speaker’s credentials should count.', misconception: 'Only credentials matter', feedback: 'Credentials alone aren’t even ethos in Aristotle’s sense, and they can’t stand in for reasons. All three appeals have a place.' },
        ],
      },
      trails: [
        {
          id: 'ap-triad-plato',
          q: 'Didn’t Plato think rhetoric wasn’t a real skill at all?',
          a: 'In the *Gorgias*, Plato argued that rhetoric could not be a true art, because it has no definite subject of its own. Aristotle answered by calling rhetoric a “counterpart” of dialectic: neither has a fixed subject, yet both follow a consistent method. For him, rhetoric’s job is to find the available means of persuasion, not to win over every audience.',
          sources: [{ label: 'Stanford Encyclopedia of Philosophy, Aristotle’s Rhetoric', url: 'https://plato.stanford.edu/entries/aristotle-rhetoric/' }],
        },
        {
          id: 'ap-triad-enthymeme',
          q: 'What does an argument look like in Aristotle’s logos?',
          a: 'Aristotle’s main tool is the **enthymeme**, the rhetorical counterpart of the syllogism. It is a deductive argument that starts from opinions the audience already accepts, rather than from proven premises. In public speech it does the job a proof or demonstration does elsewhere.',
          sources: [{ label: 'Stanford Encyclopedia of Philosophy, Aristotle’s Rhetoric', url: 'https://plato.stanford.edu/entries/aristotle-rhetoric/' }],
        },
        {
          id: 'ap-triad-feeling-reason',
          q: 'Can a feeling ever count as a good reason?',
          a: 'Aristotle described emotions as changes that make people judge differently, so a speaker has to understand them. Modern research partly agrees. Petty and Briñol report that when people think hard, an emotion can work as an argument if it is relevant to the merits of the proposal. Felt before the message, though, it can bias thinking instead.',
          sources: [{ label: 'Stanford Encyclopedia of Philosophy, Aristotle’s Rhetoric', url: 'https://plato.stanford.edu/entries/aristotle-rhetoric/' }, { label: 'Petty & Briñol (2015), Emotion and persuasion', url: 'https://doi.org/10.1080/02699931.2014.967183' }],
        },
      ],
    },
    {
      id: 'ap-audience',
      title: 'Who’s speaking, who’s listening',
      takeaway: 'A source’s perceived credibility shapes acceptance but can’t prove a claim. Whether people weigh arguments or lean on cues depends on motivation and ability.',
      hook: 'On a doorstep, Rosa shows a neighbour, Mr Okafor, the crash data. He waves it away: “That’s from the cycling lobby. Of course it says that.” Next door, a nurse reads the same sheet and nods.',
      explain: [
        'Source matters. In a classic experiment, Hovland and Weiss varied how trustworthy a source seemed, and that changed how readily people accepted the message. But credibility **can’t prove a claim correct**.',
        'The **[[Elaboration Likelihood Model|elaboration-likelihood-model]]** separates carefully weighing arguments from leaning on **cues**, such as who the source is. Motivation and ability make each route more likely; neither guarantees truth.',
        'Audiences differ in prior beliefs, goals and trust, so a message’s effect depends partly on who hears it.',
      ],
      analogy: 'A cue is like judging a parcel by its label. Sometimes the label is a fair guide, but only opening the box tells you what’s inside.',
      visual: { panel: 0, caption: 'A beacon, a set of scales and a compass above the speaker: listeners weigh who is talking as well as what is said.' },
      sources: [
        { label: 'Hovland & Weiss (1951), source credibility', url: 'https://fbaum.unc.edu/teaching/articles/HovlandWeiss-POQ-1951.pdf' },
        { label: 'Petty & Cacioppo, Communication and Persuasion', url: 'https://doi.org/10.1007/978-1-4612-4964-1' },
        { label: 'Han & Shavitt (1994), persuasion and culture', url: 'https://doi.org/10.1006/jesp.1994.1016' },
      ],
      example: {
        title: 'Why one sheet landed two ways',
        steps: [
          { text: 'Mr Okafor distrusts the source, so he judges by the cue, “cycling lobby”, and stops there. The figures never get weighed.' },
          { text: 'The nurse has seen crash injuries and has reason to care, so she’s motivated to weigh the figures themselves.' },
          { text: 'What Rosa can investigate: why his trust is low, what evidence he would accept, and whether the source is distracting from the substance.' },
          { text: 'Culture can matter too. One set of advertising experiments found individual-focused appeals did better with US participants and group-focused ones with Korean participants. A pattern in those samples, not a rule for any one person.' },
        ],
      },
      check: {
        prompt: 'Mr Okafor dismisses accurate data because of where it came from. What does this best show?',
        options: [
          { text: 'Perceived credibility affects acceptance, though it can’t make a claim true.', correct: true, feedback: 'Right. The data is as accurate as before; what changed is whether he’s willing to weigh it. Credibility sways the response, not the truth.' },
          { text: 'The data must be flawed, since a sceptical neighbour rejected it.', misconception: 'Rejection proves falsehood', feedback: 'He rejected it because of the source, without examining the figures. Being dismissed isn’t evidence of being wrong.' },
          { text: 'He’s simply being irrational, because good evidence always persuades reasonable people on its own.', misconception: 'Facts speak for themselves', feedback: 'Evidence doesn’t land in a vacuum. Trust, motivation and prior beliefs shape whether people weigh it at all, which is why audience matters.' },
          { text: 'Rosa should simply keep repeating the data until he accepts it.', misconception: 'Repetition fixes distrust', feedback: 'Repeating it does nothing about why he distrusts the source. Better to ask what evidence he’d accept and where the distrust comes from.' },
        ],
      },
      retry: {
        prompt: 'Which listener is most likely to weigh Rosa’s arguments carefully rather than lean on cues?',
        options: [
          { text: 'One who cares about the outcome and can follow the figures.', correct: true, feedback: 'Yes. Motivation and ability make careful weighing more likely. Even then, careful weighing doesn’t guarantee a true conclusion.' },
          { text: 'One who is rushing past and only half-listening.', misconception: 'Distraction prompts scrutiny', feedback: 'Low attention and little time make leaning on cues more likely, not less. That’s the opposite of careful weighing.' },
          { text: 'One who already trusts Rosa completely and hangs on her every word.', misconception: 'Trust prompts scrutiny', feedback: 'High trust can make the cue do the work: “she’s reliable, so fine.” Careful weighing depends on motivation and ability, not on trust.' },
          { text: 'Any of them, since everyone weighs every argument carefully.', misconception: 'Everyone always reasons carefully', feedback: 'People often rely on cues such as who the source is. Which route they take depends on motivation and ability in the moment.' },
        ],
      },
      trails: [
        {
          id: 'ap-audience-sleeper',
          q: 'Does a distrusted source’s message ever win people over later?',
          a: 'Sometimes. In Hovland and Weiss’s experiment, readers learned the facts equally well from trusted and distrusted sources, but at first agreed more with the trusted ones. Four weeks later the gap had almost vanished: agreement with trusted sources fell while agreement with distrusted ones rose. The authors linked this to the “sleeper effect”.',
          sources: [{ label: 'Hovland & Weiss (1951), source credibility', url: 'https://fbaum.unc.edu/teaching/articles/HovlandWeiss-POQ-1951.pdf' }],
        },
        {
          id: 'ap-audience-experts',
          q: 'Are experts always more persuasive than non-experts?',
          a: 'Not always. Early persuasion research asked simple questions like that, and the answers piled up into contradictions. Multiprocess theories such as the Elaboration Likelihood Model explain why: one variable, such as source credibility, can affect attitudes by different processes in different situations, sometimes with opposite effects.',
          sources: [{ label: 'Petty & Briñol (2008), Persuasion: from single to multiple to metacognitive processes', url: 'https://doi.org/10.1111/j.1745-6916.2008.00071.x' }],
        },
      ],
    },
    {
      id: 'ap-framing',
      title: 'Same facts, different frame',
      takeaway: 'Framing presents the same facts in equivalent terms and can shift choices. It can clarify or hide. Repetition makes claims feel true without making them true.',
      hook: 'Rosa has one fact about parking: the lane would remove 12 of Mill Road’s 120 spaces. Her group wants her to say “90% of parking stays.” The shopkeepers’ flyer says “10% of parking lost.”',
      predict: {
        prompt: 'Quick guess (no score): would those two sentences land the same way with a worried shopkeeper?',
        options: ['The same: the facts are identical', 'Differently'],
        reveal: 'Often they won’t. Tversky and Kahneman showed that describing a choice in different but equivalent terms can shift what people choose. The facts are identical; only the spotlight moved.',
      },
      explain: [
        '**[[Framing|framing]]** presents the same facts in different but equivalent terms. Tversky and Kahneman showed that such wording can shift choices under uncertainty.',
        'A frame can **clarify** what’s at stake, or **hide** a relevant comparison. It changes what feels salient; it doesn’t make weak evidence stronger.',
        'Repetition is a related trap. Hearing a claim again makes it feel familiar, and familiar can feel true, even to people who know better. This **[[illusory truth|illusory-truth]]** effect doesn’t sway everyone.',
      ],
      analogy: 'A frame is like a camera angle on the same street. Point it at the empty parking bays or at the kids on bikes: nothing on the street changed, but the photo tells a different story.',
      visual: { panel: 1, caption: 'Waves of colour flowing from speaker to audience: framing and feeling shape what seems to matter most.' },
      sources: [
        { label: 'Tversky & Kahneman (1981), framing', url: 'https://doi.org/10.1126/science.7455683' },
        { label: 'Fazio et al. (2015), illusory truth', url: 'https://doi.org/10.1037/xge0000098' },
      ],
      example: {
        title: 'Spot the frame',
        steps: [
          { text: 'Fact: 12 of 120 spaces would go. That is exactly the same as “90% stays” and “10% lost”.' },
          { text: '“90% stays” spotlights what’s kept. “10% lost” spotlights the loss. Neither sentence is false.' },
          { text: 'What each can hide: “90% stays” glosses over whose spaces go; “10% lost” glosses over the safety gain the lane is for.' },
          { text: 'The habit: restate the claim fairly, then ask which comparison the frame leaves out. Now see three versions side by side.' },
        ],
      },
      activity: { id: 'frames' },
      check: {
        prompt: 'The flyer says “10% of parking lost.” Rosa says “90% stays.” Which statement is right?',
        options: [
          { text: 'Same fact, different spotlight, and that can shift choices.', correct: true, feedback: 'Exactly. Equivalent wording, different spotlight. That’s framing, and it’s why it’s worth restating a claim in more than one way.' },
          { text: 'One side must be lying, since the sentences sound so different.', misconception: 'A different frame means a false claim', feedback: '12 of 120 is both 10% lost and 90% kept. Both sentences are true; they just point the spotlight at different halves.' },
          { text: 'Framing only changes the words, so it can’t affect anyone’s choice.', misconception: 'Wording never matters', feedback: 'Equivalent wording shifting choices is exactly what Tversky and Kahneman demonstrated. Words change what feels salient.' },
          { text: 'Rosa’s version is neutral; only the shopkeepers are framing it.', misconception: 'My side is neutral', feedback: '“90% stays” is a frame too: it spotlights what’s kept. Every description picks a spotlight, including the one you agree with.' },
        ],
      },
      retry: {
        prompt: 'The flyer’s line “The lane will kill local business” is on every lamp post. A month later more neighbours call it true, though no new evidence appeared. What might explain that?',
        options: [
          { text: 'Repetition makes a claim feel familiar, and familiar can feel true.', correct: true, feedback: 'Right. Memory isn’t a truth detector. Familiarity can pass for truth, though the effect doesn’t sway everyone.' },
          { text: 'Repetition is evidence: the more often a claim appears, the better supported it is.', misconception: 'Repetition = evidence', feedback: 'A claim printed a hundred times has exactly the support it had when printed once. Repetition changes familiarity, not evidence.' },
          { text: 'Only uninformed people are affected by repetition; anyone who knows the facts is protected from it.', misconception: 'Knowledge protects against repetition', feedback: 'Research found that knowing the relevant facts doesn’t fully protect people from illusory truth. Being informed isn’t immunity.' },
          { text: 'The claim must be correct, or neighbours wouldn’t believe it.', misconception: 'Belief proves truth', feedback: 'Belief can grow without new evidence, which is the point here. More people believing it isn’t a reason to think it’s true.' },
        ],
      },
      trails: [
        {
          id: 'ap-framing-disease',
          q: 'What was Tversky and Kahneman’s best-known framing experiment?',
          a: 'Students imagined a disease expected to kill 600 people. Told that one programme would save 200 for sure, 72% chose it over a gamble. Told instead that under that programme 400 would die, 78% chose the gamble. The outcomes were identical; choices framed as gains tended to avoid risk, and choices framed as losses to seek it.',
          sources: [{ label: 'Tversky & Kahneman (1981), The framing of decisions', url: 'https://doi.org/10.1126/science.7455683' }],
        },
        {
          id: 'ap-framing-fluency',
          q: 'Why does a repeated claim start to feel true?',
          a: 'Repeated statements are easier to process, and that ease gets mistaken for truth. Fazio and colleagues found the effect even when participants knew the right answer. They called this **knowledge neglect**: people sometimes go by how easily a claim is processed instead of what they already know.',
          sources: [{ label: 'Fazio et al. (2015), Knowledge does not protect against illusory truth', url: 'https://doi.org/10.1037/xge0000098' }],
        },
      ],
    },
    {
      id: 'ap-ethics',
      title: 'Persuasion or manipulation?',
      takeaway: 'Ethical persuasion supports informed choice. Manipulation conceals material facts, exploits vulnerability or blocks a fair “no”. Emotion isn’t the line; agency is.',
      hook: 'A week before the meeting, someone in Rosa’s group suggests a shortcut: leave out the parking figures, call opponents “anti-child”, and tell neighbours it’s already been decided.',
      explain: [
        '**Ethical persuasion** supports informed choice. **[[Manipulation|manipulation]]** conceals [[material facts|material-fact]], exploits vulnerability, or obstructs a fair “no”. The dividing line is whether the listener keeps **meaningful agency**.',
        'Emotion isn’t the line. Rosa can say why safe trips matter without manipulating anyone. And working isn’t a defence: a message that changes behaviour says nothing, by itself, about truth, consent or fairness.',
        'Advertising and campaigns openly seek action; either can be truthful. The label alone doesn’t prove manipulation.',
      ],
      visual: { panel: 2, caption: 'A web of linked shapes and a drawing compass: evidence still matters, and a persuasive message isn’t automatically true or fair.' },
      example: {
        title: 'Run the shortcut through the test',
        steps: [
          { text: '“Leave out the parking figures.” That conceals a material fact listeners need. Manipulation.' },
          { text: '“Call opponents anti-child.” That vilifies people instead of engaging their real worry about parking and deliveries.' },
          { text: '“Say it’s already decided.” That obstructs a fair no: people can’t refuse what they’re told is settled.' },
          { text: 'Rosa’s alternative: same goal, but with the trade-offs stated, her group’s stake disclosed, and objections invited, including about what the data can’t show.' },
        ],
      },
      activity: { id: 'line' },
      check: {
        prompt: 'Which tactic crosses from persuasion into manipulation?',
        options: [
          { text: 'Leaving out the parking figures so neighbours don’t weigh that cost.', correct: true, feedback: 'Right. Hiding a material fact undermines informed choice, whatever the cause. That’s the clearest crossing of the line here.' },
          { text: 'Telling a true, moving story about a near-miss on Mill Road.', misconception: 'Emotion = manipulation', feedback: 'An honest story can show what’s at stake. Emotion isn’t the line; concealing facts, exploiting weakness or blocking a no is.' },
          { text: 'Disclosing that Rosa’s group campaigns for cycling.', misconception: 'Disclosure is a tactic', feedback: 'Disclosure is the opposite of manipulation: it helps listeners weigh what they hear. It’s part of ethical ethos.' },
          { text: 'Choosing a frame that puts the safety gain, rather than the parking cost, in the spotlight.', misconception: 'Any framing is manipulation', feedback: 'Every description has a frame. It becomes a problem when it hides material comparisons; Rosa can spotlight safety and still state the parking cost.' },
        ],
      },
      retry: {
        prompt: 'The shortcut version of the pitch would probably win more votes. Does that make it acceptable?',
        options: [
          { text: 'No. Winning says nothing about fairness, and hiding facts undermines informed choice.', correct: true, feedback: 'Yes. Effectiveness and ethics are separate questions. The shortcut wins by taking away the neighbours’ chance to weigh the trade-off.' },
          { text: 'Yes. Persuasion should be judged by its results.', misconception: 'Effective = ethical', feedback: 'Results tell you whether it worked, not whether it was honest or fair. A message can change behaviour by deceiving people.' },
          { text: 'Yes, because the bike lane is a good cause that will make the road safer for children.', misconception: 'A good cause justifies the means', feedback: 'A good cause doesn’t change what concealment does to the listener. Neighbours still lose a fair chance to weigh the trade-off.' },
          { text: 'Yes, as long as nobody ever finds out.', misconception: 'Undetected means harmless', feedback: 'The harm is to the neighbours’ choice, whether or not anyone notices. They decided without facts they were entitled to.' },
        ],
      },
      trails: [
        {
          id: 'ap-ethics-wrong',
          q: 'What do philosophers say makes manipulation wrong?',
          a: 'There is no agreed definition. One view says manipulation bypasses a person’s rational deliberation; another treats it as trickery, leading people into faulty beliefs or bad reasons; a third sees it as non-coercive pressure, somewhere between persuasion and coercion. Each struggles with some cases, such as nagging or moral appeals to emotion.',
          sources: [{ label: 'Stanford Encyclopedia of Philosophy, The Ethics of Manipulation', url: 'https://plato.stanford.edu/entries/ethics-manipulation/' }],
        },
        {
          id: 'ap-ethics-frame-on-purpose',
          q: 'If every description has a frame, is choosing one on purpose manipulative?',
          a: 'Philosophers disagree. Some argue that because a decision can rarely be framed without pointing somewhere, deliberate framing isn’t manipulative. Others reply that an unavoidable influence doesn’t by itself justify using non-rational influences on purpose. In the debate over **nudges**, no consensus has emerged on which ones manipulate.',
          sources: [{ label: 'Stanford Encyclopedia of Philosophy, The Ethics of Manipulation', url: 'https://plato.stanford.edu/entries/ethics-manipulation/' }],
        },
        {
          id: 'ap-ethics-dark-patterns',
          q: 'Is a buried cancel link a recognised trick?',
          a: 'Yes. The US Federal Trade Commission calls such designs **dark patterns**. Its 2022 report listed making it difficult to cancel subscriptions, and hiding or obscuring material information, among common tactics that trick or manipulate consumers.',
          sources: [{ label: 'US Federal Trade Commission (2022), dark patterns report', url: 'https://www.ftc.gov/news-events/news/press-releases/2022/09/ftc-report-shows-rise-sophisticated-dark-patterns-designed-trick-trap-consumers' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, away from Mill Road. Your gym sends you a membership-renewal message. Use everything: the appeals, the source, the frame and the agency test.',
    check: {
      prompt: 'The message says: “Only 2 hours left! 94% of members renew. Don’t lose your progress.” The cancel link is buried at the bottom in tiny grey text. Which analysis fits best?',
      options: [
        { text: 'The buried cancel link obstructs a fair “no”. That’s the manipulative part.', correct: true, feedback: 'Yes. Urgency and framing, if accurate, are ordinary persuasion tools; hiding the way out is what fails the agency test.' },
        { text: 'It’s fine: it appeals to emotion, but all persuasion does that.', misconception: 'Only emotion could be the problem', feedback: 'You’re right that emotion alone isn’t the problem. But the buried cancel link obstructs a fair no, and that fails the agency test.' },
        { text: 'The 94% figure makes it logos, a reasoned appeal backed by evidence, so the message is sound.', misconception: 'A number makes it an argument', feedback: 'A statistic used as social pressure is a cue, not a reason why renewing suits you. And the buried link still fails the agency test.' },
        { text: 'It’s manipulative simply because it’s trying to sell you something.', misconception: 'Selling = manipulation', feedback: 'Openly seeking action can be perfectly honest. What crosses the line here is the obstructed no, not the selling.' },
      ],
    },
    retry: {
      prompt: 'Your friend wants her housemates to agree to a cleaning rota. Which approach is both persuasive and ethical?',
      options: [
        { text: 'Give her reasons, say how the mess affects her, admit the costs, and invite other ideas.', correct: true, feedback: 'Right: logos, honest pathos, ethos through candour about the costs, and a real chance to say no or propose something else.' },
        { text: 'Keep repeating “everyone agrees it’s fair” until they go along.', misconception: 'Repetition persuades fairly', feedback: 'Repetition can make a claim feel true without making it true, and “everyone agrees” may not even be accurate. It skips the reasons.' },
        { text: 'Avoid all feelings and present only a spreadsheet of chores.', misconception: 'Ethical means emotionless', feedback: 'Emotion isn’t the problem. Saying honestly how the mess affects her is fair pathos; a bare spreadsheet may just fail to land.' },
        { text: 'Tell them the landlord requires a rota, though he doesn’t, since it saves everyone a long argument.', misconception: 'A small lie is harmless', feedback: 'It invents a fact and blocks a fair no, since nobody argues with a rule. That’s manipulation, however small.' },
      ],
    },
  },
  recap: 'Persuasion works through character, feeling and argument, filtered by who is listening and how facts are framed; it is ethical when it supports informed choice and leaves a fair “no”, and manipulative when it hides facts, exploits weakness or blocks refusal.',
};
