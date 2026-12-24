// Lesson: why-groups-polarize. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['why-groups-polarize'] = {
  title: 'Why groups polarize',
  minutes: 12,
  scenario: {
    name: 'The Maple Street bike lane',
    setup: 'Six neighbours share a group chat. The council proposes turning Maple Street into a bike lane, removing parking on one side. Priya, Tom and Dana lean for it; Leo, Mei and Sam lean against. Soon two sub-chats form. The street, the people and their scores are made up; the research is real.',
  },
  interactives: {
    rooms: {
      type: 'compare',
      prompt: 'The same six neighbours rate the bike lane from 1 (strongly against) to 10 (strongly for). View the scores before any discussion, after two like-minded sub-chats, and after one mixed chat.',
      predict: {
        prompt: 'First, guess: after an evening of talk in two like-minded sub-chats, what happens to the gap between the two trios?',
        options: ['It shrinks: talking calms people down', 'It stays about the same', 'It widens: each trio moves further its own way'],
      },
      facts: [
        { id: 'scores', label: 'Scores (Priya, Tom, Dana · Leo, Mei, Sam)' },
        { id: 'pro', label: '“For” trio average' },
        { id: 'anti', label: '“Against” trio average' },
        { id: 'gap', label: 'Gap between the trios' },
        { id: 'spread', label: 'Lowest to highest score' },
        { id: 'heard', label: 'Arguments each person mostly heard' },
      ],
      scenarios: [
        { id: 'before', label: 'Before any discussion', values: { scores: '7, 6, 7 · 4, 3, 4', pro: '6.7', anti: '3.7', gap: '3.0', spread: '3 to 7', heard: 'None yet' } },
        { id: 'alike', label: 'Two like-minded sub-chats', values: { scores: '9, 8, 8 · 2, 2, 3', pro: '**8.3**', anti: '**2.3**', gap: '**6.0**', spread: '**2 to 9**', heard: 'Mostly reasons for their own side' } },
        { id: 'mixed', label: 'One mixed chat of all six', values: { scores: '6, 6, 7 · 4, 4, 5', pro: '6.3', anti: '4.3', gap: '2.0', spread: '4 to 7', heard: 'Reasons from both sides' } },
      ],
      observe: 'Same six people, different rooms. In like-minded sub-chats each trio moved further in the direction it already leaned, so the gap doubled and the spread widened. In the mixed chat there was no single direction to drift in.',
      note: 'Illustrative numbers built to follow the group-polarization mechanism; they are not data from a study.',
    },
    kinds: {
      type: 'sorter',
      prompt: 'A month on, the Maple Street chats are full of moments like these. Which idea does each one show?',
      buckets: [
        { id: 'ideological', label: 'Ideological polarization' },
        { id: 'affective', label: 'Affective polarization' },
        { id: 'group', label: 'Group polarization' },
        { id: 'meta', label: 'Misperception of the other side' },
      ],
      items: [
        { id: 'apart', text: 'A street survey finds the two sides’ preferred plans are now further apart than last year: one wants the street car-free, the other no change at all.', bucket: 'ideological', why: 'This is about **positions** on the issue drifting apart, not feelings about the people holding them.' },
        { id: 'neighbour', text: 'Leo says he’d rather not have a bike-lane supporter move in next door, whatever they think about anything else.', bucket: 'affective', why: 'Disliking and avoiding people for being on the other side is **affective** polarization.' },
        { id: 'evening', text: 'After one evening swapping reasons in their own sub-chat, Priya, Tom and Dana all rate the lane higher than they did before.', bucket: 'group', why: 'Like-minded discussion moved each member further in the direction they already leaned: the core **group polarization** pattern.' },
        { id: 'ban', text: 'Dana is sure the other sub-chat wants bikes banned from the whole area. Most of them just want to keep the parking.', bucket: 'meta', why: 'Dana’s picture of what the other side wants is far more extreme than reality: a **misperception**.' },
        { id: 'selfish', text: 'Mei calls everyone in the other sub-chat selfish and closed-minded.', bucket: 'affective', why: 'Seeing the other side’s members as selfish and closed-minded is the kind of animosity researchers call **affective** polarization.' },
        { id: 'keep-pace', text: 'Sam firms up his stance after seeing that the other two in his sub-chat feel even more strongly than he does.', bucket: 'group', why: 'Shifting to keep pace with your own group is **social comparison**, one of the two mechanisms of group polarization.' },
        { id: 'car', text: 'Tom guesses half the other chat would cheer if someone scratched his car. In fact almost none of them would.', bucket: 'meta', why: 'Overestimating how much the other side would approve of harm is the exaggerated **meta-perception** that Mernyk’s studies found and corrected.' },
      ],
      observe: 'Four different things hide under the one word. Positions drifting apart, disliking the other side, like-minded talk pushing people further, and wrong pictures of the other side can each happen without the others, and they need different fixes.',
      note: 'Illustrative moments in a made-up chat. The four categories come from the research in this topic’s report.',
    },
  },
  glossary: {
    'group-polarization': { term: 'Group polarization', def: 'The tendency of people who already lean one way to end up at a more extreme position in that same direction after discussing an issue together.', source: { label: 'Sunstein (2002), The law of group polarization', url: 'https://doi.org/10.1111/1467-9760.00148' } },
    'meta-analysis': { term: 'Meta-analysis', def: 'A study that uses statistics to combine the results of many independent studies, usually from the published literature, and summarise what they show together.', source: { label: 'US National Library of Medicine, MeSH: Meta-Analysis', url: 'https://www.ncbi.nlm.nih.gov/mesh/68017418' } },
    'social-identity': { term: 'Social identity', def: 'The part of a person’s sense of self that comes from belonging to a group that matters to them. Psychologists Henri Tajfel and John Turner built a theory around it in the 1970s.', source: { label: 'Wikipedia, Social identity theory', url: 'https://en.wikipedia.org/wiki/Social_identity_theory' } },
    oecd: { term: 'OECD', def: 'The Organisation for Economic Co-operation and Development: an intergovernmental body founded in 1961 and based in Paris. Its 38 member countries share a commitment to democracy and market economies.', source: { label: 'Wikipedia, OECD', url: 'https://en.wikipedia.org/wiki/OECD' } },
    'echo-chamber': { term: 'Echo chamber', def: 'A setting, often online, where most of what people see comes from like-minded sources, so it mainly echoes views they already hold.', source: { label: 'Nyhan et al. (2023), Like-minded sources on Facebook are prevalent but not polarizing', url: 'https://doi.org/10.1038/s41586-023-06297-w' } },
    'statistically-significant': { term: 'Statistically significant', def: 'A result too large to be plausibly explained by chance alone, judged against a threshold chosen in advance (often 5%). “Not significant” means chance could not be ruled out.', source: { label: 'NIST/SEMATECH e-Handbook of Statistical Methods, Critical values and p values', url: 'https://www.itl.nist.gov/div898/handbook/prc/section1/prc131.htm' } },
    megastudy: { term: 'Megastudy', def: 'A massive experiment that compares many different interventions in the same population, on the same outcome, over the same period, so their effects can be compared fairly.', source: { label: 'Milkman et al. (2021), Megastudies improve the impact of applied behavioural science', url: 'https://doi.org/10.1038/s41586-021-04128-4' } },
  },
  concepts: [
    {
      id: 'gpz-shift',
      title: 'Like-minded talk pushes people further',
      takeaway: 'When people who already lean one way discuss an issue together, they tend to end up more extreme in that same direction. Groups become more of what they already were.',
      hook: 'The night the proposal lands, the chat splits. Priya, Tom and Dana start a “Yes to Maple Lane” sub-chat; Leo, Mei and Sam start “Save Maple Parking”. Nobody learns anything new about the street. By midnight, both sub-chats feel far more certain.',
      activity: { id: 'rooms', placement: 'before-explain' },
      explain: [
        'This is **[[group polarization]]**, one of social psychology’s sturdiest findings. When people who already lean one way talk it over, the group and its members tend to end up further in that direction.',
        'It is not “groups turn extreme”. It is “groups become **more of what they already were**”. A group with no shared lean has no obvious direction to move in, which is why the mixed chat barely shifted.',
      ],
      analogy: 'It is like a slope rather than a cliff. A ball on a slight slope rolls further the way it was already tilted. On flat ground it mostly stays put.',
      sources: [
        { label: 'Sunstein (2002), The law of group polarization', url: 'https://doi.org/10.1111/1467-9760.00148' },
        { label: 'Isenberg (1986), Group polarization: a critical review and meta-analysis', url: 'https://doi.org/10.1037/0022-3514.50.6.1141' },
      ],
      example: {
        title: 'Reading the two rooms (illustrative numbers)',
        steps: [
          { text: '**Before:** the “for” trio averages 6.7 and the “against” trio 3.7. A gap of 3 points.' },
          { text: '**Like-minded sub-chats:** each trio talks only to itself. The “for” trio climbs to 8.3, the “against” trio falls to 2.3. The gap doubles to 6.' },
          { text: '**Mixed chat:** all six talk together and hear both sides. The trios end at 6.3 and 4.3. There was no shared lean pulling everyone one way.' },
          { text: 'Same people, same street. What changed was **who they talked to**.' },
        ],
      },
      check: {
        prompt: 'What does group polarization predict for a group that already leans one way and discusses the issue among itself?',
        options: [
          { text: 'It drifts towards the middle.', misconception: 'Discussion always moderates', feedback: 'Tempting, because talking things through sounds calming. But among the like-minded, discussion tends to push people further the way they already leaned.' },
          { text: 'It ends up further in its starting direction.', correct: true, feedback: 'Right. Groups tend to become more of what they already were, as the two Maple Street trios did.' },
          { text: 'It becomes extreme, whatever its starting lean.', misconception: 'Groups always radicalise', feedback: 'The shift has a direction: the group’s existing lean. A group with no shared lean, like the mixed chat, has nothing pulling it one way.' },
          { text: 'It settles on its average starting view.', misconception: 'Polarization is just conformity to the average', feedback: 'Converging on the average would be simple conformity. Group polarization is different: members move past their starting average, further in its direction.' },
        ],
      },
      retry: {
        prompt: 'Six people with no shared lean (three for, three against) discuss the bike lane together. What would you expect?',
        options: [
          { text: 'No strong shift for the group as a whole, since there is no shared lean to amplify.', correct: true, feedback: 'Yes. Group polarization amplifies an existing lean. In a balanced mixed group, there is no single direction to move in.' },
          { text: 'They all become strongly for it.', misconception: 'Discussion favours change', feedback: 'Nothing in the mechanism favours either side of the issue. The direction comes from the group’s own lean, and this group has none.' },
          { text: 'Each person becomes more extreme, exactly as in the like-minded sub-chats.', misconception: 'Any discussion polarizes', feedback: 'It is tempting to think all talk polarizes. But the push comes from hearing mostly one side; a mixed group hears both.' },
        ],
      },
      trails: [
        {
          id: 'gpz-shift-origins',
          q: 'Who first noticed that group discussion shifts people’s opinions?',
          a: 'In a 1961 master’s thesis at MIT, James Stoner found that groups made riskier decisions than the average of their members’ earlier individual choices: the “risky shift”. Later studies found that many attitudes, not only risk-taking, became more extreme in groups. In 1969 Serge Moscovici and Marisa Zavalloni named the broader effect “group polarization”.',
          sources: [{ label: 'Wikipedia, Group polarization', url: 'https://en.wikipedia.org/wiki/Group_polarization' }, { label: 'Moscovici & Zavalloni (1969), The group as a polarizer of attitudes', url: 'https://doi.org/10.1037/h0027568' }],
        },
        {
          id: 'gpz-shift-colorado',
          q: 'Has this been tested with real citizens discussing real political issues?',
          a: 'Yes. Researchers gathered 63 Colorado residents in liberal Boulder and conservative Colorado Springs to discuss global warming, affirmative action and same-sex civil unions with like-minded others. Discussion made members more extreme in their own side’s direction, so the gap between the two cities widened. Groups also became less diverse inside, and even anonymous private views grew more extreme.',
          sources: [{ label: 'Sunstein, Hastie & Schkade (2007), What happened on Deliberation Day', url: 'https://chicagounbound.uchicago.edu/journal_articles/8329' }],
        },
      ],
    },
    {
      id: 'gpz-mechanisms',
      title: 'Two engines: arguments and comparison',
      takeaway: 'Group polarization runs on persuasive arguments (hearing more, fresher reasons for your side) and social comparison (shifting to keep pace with your group).',
      hook: 'In “Save Maple Parking”, Mei posts three reasons Sam hadn’t thought of: deliveries, older residents, the corner shop. Then Leo says he’s “totally against it”. Sam, who was only mildly against, finds himself typing “same, completely”.',
      predict: {
        prompt: 'Quick guess (no score): what moved Sam?',
        options: ['Only the new arguments', 'Only wanting to match the others', 'Probably both'],
        reveal: 'Probably both. Research on group polarization has focused on two mechanisms: **persuasive arguments** and **social comparison**. They are not mutually exclusive, and both can be at work in one conversation.',
      },
      explain: [
        '**Persuasive arguments.** In a like-minded group, most of the reasons you hear support the side you already favour, and some are new to you. More, and fresher, reasons for your view move you further along it.',
        '**Social comparison.** People want to hold a valued position within their group. On finding that others are as committed or more, they shift to keep pace.',
        'Isenberg’s 1986 review and [[meta-analysis]] examined studies testing both mechanisms. Neither needs anyone to be pressured: members move past the group’s starting average.',
      ],
      analogy: 'Like a team huddle before a match: you hear only your side’s game plan, and you glance round to check you sound as fired up as everyone else.',
      sources: [{ label: 'Isenberg (1986), Group polarization: a critical review and meta-analysis', url: 'https://doi.org/10.1037/0022-3514.50.6.1141' }],
      example: {
        title: 'Taking Sam’s shift apart',
        steps: [
          { text: '**Arguments:** Mei’s three reasons were all against the lane, and two were new to Sam. He heard a one-sided pool of arguments.' },
          { text: '**Comparison:** Leo’s “totally against it” showed Sam that his group was firmer than he was. Typing “same, completely” kept him in step.' },
          { text: 'Nobody told Sam what to think. Both pushes came from ordinary chat among people who already agreed.' },
          { text: 'In the mixed chat, Sam would also have heard Priya’s reasons for the lane, and seen that not everyone was firmly against.' },
        ],
      },
      check: {
        prompt: 'Which detail is an example of the **persuasive arguments** mechanism?',
        options: [
          { text: 'Leo saying he is “totally against it”.', misconception: 'Confusing the two mechanisms', feedback: 'Leo’s post mainly shows how strongly the group feels, which drives social comparison. Persuasive arguments are about the reasons people hear.' },
          { text: 'Mei posting reasons Sam had not heard before.', correct: true, feedback: 'Right. A one-sided pool of reasons, some of them new, is the persuasive-arguments engine.' },
          { text: 'The council sending everyone a formal letter about the plan.', misconception: 'Polarization needs outside persuasion', feedback: 'A neutral official letter is not group discussion. Both mechanisms work inside the like-minded group itself.' },
        ],
      },
      retry: {
        prompt: 'Priya didn’t hear any new reasons, but after seeing Tom and Dana call the lane “essential”, she raised her own rating. Which mechanism fits best?',
        options: [
          { text: 'Persuasive arguments.', misconception: 'Every shift is about reasons', feedback: 'She heard no new reasons, so the argument pool did not change. What changed was her sense of where her group stood.' },
          { text: 'Social comparison: she shifted to keep pace with her group.', correct: true, feedback: 'Yes. Learning that others were firmer than her, and moving to match, is social comparison.' },
          { text: 'Neither: she was simply persuaded by facts about cycling safety.', misconception: 'Ignoring group influence', feedback: 'No facts were exchanged here. Her shift followed what her group seemed to feel, which is the comparison engine.' },
          { text: 'Conformity to the average of all six neighbours.', misconception: 'Polarization is just conformity to the average', feedback: 'Matching the whole street’s average would pull her towards the middle. She moved further out, towards her own sub-chat.' },
        ],
      },
      trails: [
        {
          id: 'gpz-mechanisms-festinger',
          q: 'Where does the idea of social comparison come from?',
          a: 'From psychologist Leon Festinger, who proposed in 1954 that people have a basic drive to evaluate their own opinions and abilities. When there is no objective yardstick, he argued, they judge themselves by comparing with other people. He also held that people are less inclined to compare with others whose views differ widely from their own.',
          sources: [{ label: 'Festinger (1954), A theory of social comparison processes', url: 'https://doi.org/10.1177/001872675400700202' }, { label: 'Wikipedia, Social comparison theory', url: 'https://en.wikipedia.org/wiki/Social_comparison_theory' }],
        },
        {
          id: 'gpz-mechanisms-which',
          q: 'Which engine matters more: the arguments or the comparison?',
          a: 'Neither has knocked the other out. Isenberg’s 1986 meta-analysis found substantial evidence that both were operating at the same time. Persuasive arguments also showed up where social comparison did not, and vice versa, so the two are usually treated as complementary explanations rather than rivals.',
          sources: [{ label: 'Wikipedia, Group polarization', url: 'https://en.wikipedia.org/wiki/Group_polarization' }],
        },
      ],
    },
    {
      id: 'gpz-kinds',
      title: 'Different “polarizations”, and the echo-chamber test',
      takeaway: 'Ideological polarization is views drifting apart; affective polarization is disliking the other side. The evidence that echo chambers caused either is mixed, and more exposure can backfire.',
      hook: 'A month later, Tom notices something odd. The two sub-chats now disagree a bit more about the lane. But what has really changed is how they talk about each other: “those people”, “typical”.',
      explain: [
        '**Ideological polarization** is positions drifting apart. **Affective polarization** is disliking and distrusting the other side, whatever their views. Researchers trace the second to group membership working as a **[[social identity]]**.',
        'US affective polarization has risen. Across twelve [[OECD|oecd]] countries over four decades, the US had the largest increase; six countries saw it fall.',
        'Are online [[echo chambers|echo-chamber]] the cause? Large studies cast doubt. Cutting like-minded Facebook content by about a third had no measurable effect, and exposure to the other side can even backfire.',
      ],
      analogy: 'Two neighbours can agree on almost every fact about a fence and still refuse to speak. Disagreement and dislike are separate dials.',
      sources: [
        { label: 'Iyengar et al. (2019), affective polarization in the US', url: 'https://doi.org/10.1146/annurev-polisci-051117-073034' },
        { label: 'Boxell, Gentzkow & Shapiro (2024), cross-country trends', url: 'https://doi.org/10.1162/rest_a_01160' },
        { label: 'Nyhan et al. (2023), like-minded sources on Facebook', url: 'https://doi.org/10.1038/s41586-023-06297-w' },
        { label: 'Boxell, Gentzkow & Shapiro (2017), internet use and polarization', url: 'https://doi.org/10.1073/pnas.1706588114' },
        { label: 'Bail et al. (2018), exposure to opposing views', url: 'https://doi.org/10.1073/pnas.1804840115' },
      ],
      example: {
        title: 'Testing the echo-chamber story',
        steps: [
          { text: '**Less like-minded content:** 23,377 Facebook users had like-minded content cut by about a third. It had no measurable effect on eight attitude measures, including affective polarization and ideological extremity.' },
          { text: '**Who polarized most?** In US data, polarization grew most among groups least likely to use the internet; people over 65 more than people aged 18 to 39.' },
          { text: '**More of the other side:** people paid to follow a bot sharing opposing messages for a month did not soften. One side’s supporters moved substantially further away; the other side’s slight shift was not [[statistically significant]].' },
          { text: 'One month, paid participants, one platform: real limits. But “just show them the other side” is clearly no reliable cure.' },
        ],
      },
      check: {
        prompt: 'Mei says the other sub-chat’s members are “selfish”, though she agrees with them on most other street issues. Which kind of polarization is this?',
        options: [
          { text: 'Ideological polarization.', misconception: 'All polarization is about positions', feedback: 'Ideological polarization is about positions moving apart, but Mei agrees with them on most issues. Her dislike of the people is something else.' },
          { text: 'Group polarization.', misconception: 'Confusing the process with the outcome', feedback: 'Group polarization is a process, like-minded talk shifting members. Mei’s hostility towards the other side is a separate outcome.' },
          { text: 'Affective polarization: disliking the other side as people.', correct: true, feedback: 'Right. Seeing the other side’s members as selfish, whatever their positions, is affective polarization.' },
        ],
      },
      retry: {
        prompt: 'What did the large Facebook experiment find when it cut like-minded content by about a third?',
        options: [
          { text: 'Polarization fell sharply, proving echo chambers were the cause.', misconception: 'Echo chambers clearly cause polarization', feedback: 'This is the popular story, which is why it tempts. The experiment found no measurable effect on eight attitude measures.' },
          { text: 'No measurable effect on attitudes such as affective polarization.', correct: true, feedback: 'Yes. Exposure to other sources rose and uncivil language fell, but polarization measures did not measurably move.' },
          { text: 'Polarization rose, because seeing the other side always backfires.', misconception: 'Exposure always backfires', feedback: 'A different study found a backfire effect, for one side and one design. This experiment found no measurable change, and “always” goes far beyond either.' },
          { text: 'Users simply stopped using the platform.', misconception: 'Inventing an outcome', feedback: 'Nothing like that was reported. Users saw more cross-cutting content; their attitudes did not measurably change.' },
        ],
      },
      trails: [
        {
          id: 'gpz-kinds-minimal-groups',
          q: 'Will people favour their own group even when the groups mean nothing?',
          a: 'Yes. In Henri Tajfel’s 1971 experiments, people were split into groups by a fairly irrelevant classification, yet still favoured their own group when sharing out real rewards. Often they tried to maximise the gap between the groups, even at the cost of other gains. Findings like these are why researchers see **social identity** as a root of affective polarization.',
          sources: [{ label: 'Tajfel et al. (1971), Social categorization and intergroup behaviour', url: 'https://doi.org/10.1002/ejsp.2420010202' }, { label: 'Iyengar et al. (2019), affective polarization in the US', url: 'https://doi.org/10.1146/annurev-polisci-051117-073034' }],
        },
        {
          id: 'gpz-kinds-spillover',
          q: 'Does disliking the other party spill over into everyday life?',
          a: 'It appears to. Iyengar and colleagues report that American partisans are unwilling to socialize across party lines, and call the other side’s members hypocritical, selfish and closed-minded. Their review also shows that partisan feelings influence attitudes and behaviour well outside the political sphere.',
          sources: [{ label: 'Iyengar et al. (2019), affective polarization in the US', url: 'https://doi.org/10.1146/annurev-polisci-051117-073034' }],
        },
      ],
    },
    {
      id: 'gpz-meta',
      title: 'Each side’s picture of the other is too extreme',
      takeaway: 'People overestimate how extreme the other side is. Correcting those meta-perceptions is one of the few interventions with experimental support.',
      hook: 'At a street meeting, Dana finally talks to Leo. She expected him to want bikes banned from the area. He just wants a loading bay for his mother’s carer. Leo had assumed Dana wanted every car gone.',
      explain: [
        'A **meta-perception** is what you believe the other side thinks. These can be badly wrong. In US studies, people’s estimates of how much the other side supports political violence ran **245 to 442% higher** than actual levels.',
        'A brief, factual correction reduced people’s own support for violence by 34%, and in a follow-up the effect was still there about a month later.',
        'A [[megastudy]] of 25 treatments found that correcting misperceptions was among the strongest at reducing support for undemocratic practices.',
      ],
      analogy: 'Like hearing a neighbour only through the wall: muffled shouting sounds like a furious row until you open the door and find a loud film.',
      visual: { panel: 2, caption: 'Each side looks across the gap at a distorted, exaggerated shadow of the other, not at the people actually standing there.' },
      sources: [
        { label: 'Mernyk et al. (2022), correcting inaccurate metaperceptions', url: 'https://doi.org/10.1073/pnas.2116851119' },
        { label: 'Voelkel et al. (2024), megastudy of 25 treatments', url: 'https://doi.org/10.1126/science.adh4764' },
      ],
      example: {
        title: 'What a correction would look like on Maple Street',
        steps: [
          { text: '**The gap:** each sub-chat pictures the other as far more extreme than it is. That picture fuels the “those people” talk.' },
          { text: '**The correction:** someone posts a short street poll showing what most neighbours actually want: a lane plus a loading bay.' },
          { text: '**The research parallel:** in the studies, a brief factual correction of exaggerated beliefs reduced support for violence, an effect still present about a month later.' },
          { text: '**Different targets:** in the megastudy, the strongest cures for dislike (sympathetic individuals, shared identities) differed from the strongest cures for undemocratic attitudes.' },
        ],
      },
      activity: { id: 'kinds' },
      check: {
        prompt: 'Why might showing each sub-chat what the other side actually wants reduce hostility?',
        options: [
          { text: 'It forces both sides to agree on the bike lane.', misconception: 'Depolarizing means agreeing', feedback: 'Corrections do not require agreement. They replace an exaggerated picture of the other side with an accurate one; the disagreement can remain.' },
          { text: 'Each side overestimates how extreme the other is.', correct: true, feedback: 'Right. Correcting inflated meta-perceptions is one of the few interventions with experimental support.' },
          { text: 'It won’t: any contact with the other side backfires and makes people more extreme.', misconception: 'Exposure always backfires', feedback: 'One study found backfire from a month of opposing messages. Correcting a specific false belief is different, and experiments found it helped.' },
        ],
      },
      retry: {
        prompt: 'In the Mernyk studies, what did people’s estimates of the other side’s support for violence look like?',
        options: [
          { text: 'Roughly accurate.', misconception: 'People know what the other side thinks', feedback: 'It feels as if we know our opponents well. But estimates ran 245 to 442% higher than actual levels.' },
          { text: 'Far too high, by 245 to 442%.', correct: true, feedback: 'Yes. Both sides greatly overestimated their rivals’ support for violence, and correcting it helped.' },
          { text: 'Too low: people underestimated the danger.', misconception: 'Reversing the finding', feedback: 'The error ran the other way. People pictured the other side as far more willing to support violence than it was.' },
          { text: 'Only one side made the mistake.', misconception: 'Only the other side misperceives', feedback: 'The studies found the overestimate on both sides. That symmetry is part of why correction is a useful lever.' },
        ],
      },
      trails: [
        {
          id: 'gpz-meta-party-composition',
          q: 'Do people also misjudge who belongs to the other party?',
          a: 'Yes, by a lot. Ahler and Sood found Americans think 32% of Democrats are LGBT (about 6% in reality) and 38% of Republicans earn over $250,000 a year (about 2%). The bias was larger when people pictured the other party. Told the real figures, partisans saw the other side as less extreme and felt less socially distant from it.',
          sources: [{ label: 'Ahler & Sood (2018), The parties in our heads', url: 'https://doi.org/10.1086/697253' }],
        },
        {
          id: 'gpz-meta-contact',
          q: 'Does simply spending time with people from the other group help?',
          a: 'Often, for prejudice in general. A 2006 meta-analysis of 515 studies found that contact between groups typically reduces prejudice, and the effect usually extends to the whole outgroup, not just the people met. Contact under the favourable conditions Gordon Allport described helped even more, though those conditions were not essential.',
          sources: [{ label: 'Pettigrew & Tropp (2006), A meta-analytic test of intergroup contact theory', url: 'https://doi.org/10.1037/0022-3514.90.5.751' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation. A school’s parents’ forum debates a later start time. Parents who favour it gather in one thread, opponents in another. Months later, each thread believes the other wants something extreme: no fixed start time at all, or a much earlier one.',
    check: {
      prompt: 'Based on the evidence, which first step is most promising?',
      options: [
        { text: 'Share a short survey of what parents on each side actually want.', correct: true, feedback: 'Right. Correcting exaggerated pictures of the other side is one of the few levers with experimental support.' },
        { text: 'Flood each thread with the other side’s most forceful posts.', misconception: 'More exposure always helps', feedback: 'It sounds like breaking the echo chamber. But exposure to the other side’s messages can backfire, as one month-long experiment found.' },
        { text: 'Close both threads, because echo chambers are clearly what caused the split.', misconception: 'Echo chambers clearly cause polarization', feedback: 'The evidence that echo chambers cause polarization is mixed. Cutting like-minded content did not measurably reduce it in a large experiment.' },
        { text: 'Let each thread keep discussing among itself until it reaches a firm view.', misconception: 'Like-minded discussion moderates', feedback: 'Like-minded discussion tends to push groups further in the direction they already lean, which would likely widen the gap.' },
      ],
    },
    retry: {
      prompt: 'One forum parent says the other thread is “unpleasant people”, though she can’t name a position of theirs she disagrees with. What is this?',
      options: [
        { text: 'Ideological polarization.', misconception: 'All polarization is about positions', feedback: 'She cannot name a position she disagrees with, so this is not about views drifting apart.' },
        { text: 'Group polarization from persuasive arguments.', misconception: 'Confusing the process with the outcome', feedback: 'Group polarization is like-minded discussion shifting views. Her dislike of the people, without a specific disagreement, is a different thing.' },
        { text: 'Affective polarization.', correct: true, feedback: 'Yes. Disliking the other side as people, apart from any position, is affective polarization.' },
      ],
    },
  },
  recap: 'Like-minded talk pushes groups further their own way through arguments and comparison; disliking the other side differs from disagreeing; echo chambers are not clearly the cause; correcting exaggerated pictures of the other side helps.',
};
