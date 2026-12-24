// Lesson: how-memory-rewrites-itself. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['how-memory-rewrites-itself'] = {
  title: 'How memory rewrites itself, through one witness',
  minutes: 10,
  scenario: {
    name: 'The crash on Mill Road',
    setup: 'Ana, 45, is walking to work when a car clips a cyclist at a junction on Mill Road. Nobody is badly hurt. Over the next six months she tells the story many times. Ana, the crash and everyone in it are made up; the research is real.',
  },
  interactives: {
    wording: {
      type: 'compare',
      prompt: 'The officer could ask Ana about the car’s speed in two ways. **View both** and look at what changes.',
      note: 'Illustrative wording, echoing the kind of question used in [[misinformation]] research. No real results are shown.',
      predict: {
        prompt: 'Guess first: could one word in a question change what Ana later reports?',
        options: ['No, a memory is fixed once formed', 'Possibly, without her lying', 'Only if she decides to lie'],
      },
      facts: [
        { id: 'question', label: 'The question' },
        { id: 'adds', label: 'What the wording adds' },
        { id: 'risk', label: 'Risk to her later report' },
        { id: 'lying', label: 'Is anyone lying?' },
        { id: 'event', label: 'The crash itself' },
      ],
      scenarios: [
        { id: 'neutral', label: 'Neutral question', values: { question: '“How fast was the car going when it hit the bike?”', adds: 'Only that contact happened.', risk: 'Lower. She answers from whatever comes to mind.', lying: 'No.', event: 'Unchanged.' } },
        { id: 'leading', label: 'Leading question', values: { question: '“How fast was the car going when it **smashed** into the bike?”', adds: 'A hint of violence and speed.', risk: 'Higher. The hint may tilt her estimate, and the details she recalls later.', lying: 'No. Suggestion can bias reports without deliberate lying.', event: 'Unchanged.' } },
      ],
      observe: 'Same crash, same witness; one word differs. Suggestive wording can bias what someone reports, and sometimes the feeling of remembering, without anyone lying. The experiments show a **risk**, not how often it happens in real cases.',
    },
    sources: {
      type: 'sorter',
      prompt: 'A month later Ana says: “The red car ran the stop sign on the wet road. The driver was going far too fast, he must have been distracted, and the cyclist had no helmet.” **Where did each detail actually come from?**',
      note: 'Ana, Mark and every detail are made up for illustration.',
      buckets: [
        { id: 'saw', label: 'She saw or heard it at the scene' },
        { id: 'inferred', label: 'She inferred or guessed it' },
        { id: 'told', label: 'Someone told her later' },
      ],
      items: [
        { id: 'red', text: 'The car was red.', bucket: 'saw', why: 'She saw this at the scene. It’s one of her original traces.' },
        { id: 'stop', text: 'The car ran the stop sign.', bucket: 'told', why: 'Mark said this while they waited for the police. Ana saw a sign but never read its wording.' },
        { id: 'wet', text: 'The road was wet.', bucket: 'saw', why: 'She saw this at the scene. Another original trace.' },
        { id: 'fast', text: 'The driver was going far too fast.', bucket: 'inferred', why: 'She heard a loud bang and filled in speed. A plausible inference, not something she saw.' },
        { id: 'helmet', text: 'The cyclist had no helmet.', bucket: 'told', why: 'This came from the local news story a week later.' },
        { id: 'distracted', text: 'The driver must have been distracted.', bucket: 'inferred', why: 'Nobody saw this. It’s a guess she added while retelling, because it makes the story hang together.' },
      ],
      observe: 'You could sort these only because you had the timeline. To Ana, all six now feel like remembering. Confusing where a detail came from (seeing, inferring or being told) is **source-monitoring failure**, and it happens without any lying.',
    },
  },
  glossary: {
    misinformation: { term: 'Misinformation (memory research)', def: 'Misleading information met after an event, for example in a question or a news report. The “misinformation effect” is when that exposure impairs or alters later memory of the event.', source: { label: 'Loftus (2005), Planting misinformation in the human mind', url: 'https://doi.org/10.1101/lm.94705' } },
    'memory-trace': { term: 'Memory trace', def: 'A hypothetical change in the nervous system that encodes a piece of information or an experience, so that it can later be remembered. Also called an engram.', source: { label: 'APA Dictionary of Psychology, memory trace', url: 'https://dictionary.apa.org/memory-trace' } },
    retrieval: { term: 'Retrieval', def: 'The process of recovering or locating information stored in memory, usually prompted by a cue such as a question, a place or a smell.', source: { label: 'APA Dictionary of Psychology, retrieval', url: 'https://dictionary.apa.org/retrieval' } },
    'source-monitoring': { term: 'Source monitoring', def: 'Working out where a memory, piece of knowledge or belief came from: for example, telling something you experienced first-hand apart from something you saw on TV or overheard.', source: { label: 'APA Dictionary of Psychology, source monitoring', url: 'https://dictionary.apa.org/source-monitoring' } },
    'memory-conformity': { term: 'Memory conformity', def: 'When one witness’s report of an event comes to match another’s after they discuss it. In one study, about 71% of witnesses who talked it over later recalled details they had only heard from their partner.', source: { label: 'Gabbert, Memon & Allan (2003), Memory conformity', url: 'https://doi.org/10.1002/acp.885' } },
    identification: { term: 'Identification (eyewitness)', def: 'A witness picking out, or declining to pick out, the person they saw. Usually done with a lineup: several people shown to the witness together or one at a time.', source: { label: 'APA Dictionary of Psychology, lineup', url: 'https://dictionary.apa.org/lineup' } },
    reconsolidation: { term: 'Reconsolidation', def: 'A proposed process in which reactivating a stored memory makes it temporarily unstable, so it must be stabilised again to persist. It is well supported in animals but contested as an explanation in humans.', source: { label: 'Elsey, Van Ast & Kindt (2018), Human memory reconsolidation', url: 'https://doi.org/10.1037/bul0000152' } },
    'learned-fear': { term: 'Learned fear', def: 'Fear acquired by linking a harmless cue with an unpleasant event it signals, so the cue alone comes to trigger fear. Studied in rats and humans as Pavlovian fear conditioning.', source: { label: 'Maren (2001), Neurobiology of Pavlovian fear conditioning', url: 'https://doi.org/10.1146/annurev.neuro.24.1.897' } },
  },
  concepts: [
    {
      id: 'mr-rebuild',
      title: 'Remembering is rebuilding, not replaying',
      takeaway: 'Recall rebuilds an account from stored traces, current cues and expectations. That makes memory fallible, not arbitrary or always false.',
      hook: 'That evening Ana tells her partner the whole story, smoothly, from start to finish. Yet she only caught a few seconds of the crash.',
      predict: {
        prompt: 'Quick guess (no score): how is Ana producing that smooth story?',
        options: ['Replaying a recording of what she saw', 'Rebuilding it from fragments, plus what usually happens', 'Making it up from scratch'],
        reveal: 'Closest to the second. Memory keeps traces and rebuilds an account each time we remember. That’s why a story can be smooth without being a recording, and why it isn’t made up from nothing either.',
      },
      explain: [
        'Memory isn’t a video file played on demand. We keep **[[traces|memory-trace]]** (details, meanings, feelings, associations) and rebuild an account when we remember. Expectations help fill gaps and capture the gist.',
        '**[[Retrieval|retrieval]]** brings information back with cues: a question, a place, a conversation, an image. Recall can strengthen access, but it isn’t a neutral replay. Details can reorganise, and later information can shape what comes to mind.',
        'The catch: a gap filled with something plausible can come to feel like something you saw. That doesn’t make memories arbitrary or always false. It makes them fallible.',
      ],
      analogy: 'It’s less like playing a video and more like a cook recreating a dish from a few notes and a taste memory: usually close, sometimes with an ingredient that was never in the original.',
      visual: { panel: 0, caption: 'Recall rebuilds: stored fragments, present cues and later knowledge combine. A conceptual drawing.' },
      sources: [{ label: 'Loftus (2005), planting misinformation', url: 'https://doi.org/10.1101/lm.94705' }],
      example: {
        title: 'What Ana stored, and what she rebuilt',
        steps: [
          { text: '**Traces from the scene:** a red car, a wet road, a sign whose wording she didn’t read, a loud bang.' },
          { text: '**The cue:** her partner asks, “What happened?” She starts rebuilding from those traces.' },
          { text: '**Gap-filling:** junction, sign and crash fit a familiar kind of story. Expectations supply a likely sequence to join the fragments.' },
          { text: '**The result:** a smooth, mostly accurate account, with joins that are plausible rather than seen. She isn’t lying; this is how recall normally works.' },
        ],
      },
      trails: [
        {
          id: 'mr-rebuild-why',
          q: 'Why would the brain use such an error-prone way of remembering?',
          a: 'One influential idea is that the flexibility is the point. Schacter and Addis propose the **constructive episodic simulation hypothesis**: the same system lets us imagine future events by recombining pieces of past experience. Brain-imaging studies show large overlap between remembering the past and imagining the future. On this view, some memory errors are a side effect of a useful system, though it remains a hypothesis.',
          sources: [{ label: 'Schacter & Addis (2007), The cognitive neuroscience of constructive memory', url: 'https://doi.org/10.1098/rstb.2007.2087' }],
        },
        {
          id: 'mr-rebuild-whole-event',
          q: 'Can someone come to remember a whole event that never happened?',
          a: 'Some people can, at least partly. In the “lost in the mall” study, relatives’ stories included one invented childhood episode; 6 of 24 adults (25%) went on claiming to remember it, fully or partly, across two interviews. Most did not, and how such lab results map onto real life is debated. Loftus reviews this and later work on false memories of complex events.',
          sources: [{ label: 'Loftus (1997), Creating false memories (author copy, University of Washington)', url: 'https://staff.washington.edu/eloftus/Articles/sciam.htm' }, { label: 'Loftus (2005), Planting misinformation in the human mind', url: 'https://doi.org/10.1101/lm.94705' }],
        },
      ],
      check: {
        prompt: 'Which description of Ana’s recall fits the research?',
        options: [
          { text: 'She rebuilds it from stored traces, cues and expectations: mostly right, with some filled-in gaps.', correct: true, feedback: 'Right. Real traces plus reconstruction. The account can be largely accurate while some joins are plausible guesses that feel remembered.' },
          { text: 'She replays a stored recording of those few seconds, so everything she tells her partner is complete and exact.', misconception: 'Memory is a recording', feedback: 'Memory isn’t a video file. She only caught a few seconds; the smooth story comes from rebuilding, with expectations filling the gaps.' },
          { text: 'Since recall is rebuilt, her account is probably mostly made up.', misconception: 'Reconstructive = false', feedback: 'Reconstruction makes memory fallible, not arbitrary. Her red car and wet road come from real traces; the risk lies in the joins.' },
          { text: 'Gaps would make her feel unsure, so a smooth story must be accurate.', misconception: 'Smooth = accurate', feedback: 'Filled gaps don’t announce themselves. A plausible detail can feel like something you saw, so smoothness isn’t a check on accuracy.' },
        ],
      },
      retry: {
        prompt: 'Ana and a second witness remember the junction differently. Besides lying, what should you consider first?',
        options: [
          { text: 'They noticed different things and rebuilt from different cues.', correct: true, feedback: 'Right. Different attention, different traces, different reconstruction. No dishonesty needed.' },
          { text: 'One of them must be lying, because two honest memories of the same event should match.', misconception: 'Differences mean deception', feedback: 'Fallible memory is normal, not evidence of dishonesty. Two honest people can rebuild the same event differently.' },
          { text: 'Whoever remembers it more vividly must be the one who’s right.', misconception: 'Vivid = accurate', feedback: 'Vivid or emotional memories are not automatically exact. Vividness can come from rebuilding and retelling, too.' },
        ],
      },
    },
    {
      id: 'mr-suggestion',
      title: 'How a question can leak into a memory',
      takeaway: 'Suggestive wording and feedback can bias what witnesses report, without lying. Lab studies show a risk, not a real-world error rate.',
      hook: 'The next day a police officer takes Ana’s statement. A lot can hinge on how each question is worded. Before reading on, compare two ways of asking her one question.',
      activity: { id: 'wording', placement: 'before-explain' },
      explain: [
        'Suggestive wording can bias what people report. A question about the car “smashing” into the bike carries a hint that a neutral question doesn’t. Feedback after an answer can bias reports too.',
        'This happens without deliberate lying. In eyewitness experiments, misleading details in questions, news or another witness’s account can alter later reports, and sometimes the feeling of remembering.',
        'What those experiments establish is a **risk**, not the rate of error in real cases; lab events and real investigations differ. That’s why good practice preserves the first statement and records the exact wording used.',
      ],
      sources: [
        { label: 'Loftus (2005), planting misinformation', url: 'https://doi.org/10.1101/lm.94705' },
        { label: 'National Research Council (2014), eyewitness identification', url: 'https://doi.org/10.17226/18891' },
      ],
      example: {
        title: 'Why one word can matter',
        steps: [
          { text: '**The neutral question** asks for a speed. Ana answers from whatever comes to mind.' },
          { text: '**The leading question** asks the same thing, but “smashed” carries a hint of violence and speed into her rebuilding.' },
          { text: '**Later,** when she recalls the crash, that hint may be one of the cues she rebuilds from, tilting her estimate or the details she reports.' },
          { text: '**What it doesn’t mean:** that she lied, or that her memory is now worthless. It means the wording is part of the evidence, so it should be recorded.' },
        ],
      },
      trails: [
        {
          id: 'mr-suggestion-smashed-study',
          q: 'What did the original “smashed” experiment actually find?',
          a: 'In Loftus and Palmer (1974), students watched films of car crashes. Asked how fast the cars were going when they “smashed”, they estimated 40.8 mph on average; with “contacted”, 31.8 mph. A week later, 32% of the “smashed” group said they had seen broken glass, against 14% of the “hit” group. There was no broken glass in the film.',
          sources: [{ label: 'Loftus & Palmer (1974), Reconstruction of automobile destruction', url: 'https://doi.org/10.1016/S0022-5371(74)80011-3' }],
        },
        {
          id: 'mr-suggestion-cognitive-interview',
          q: 'How do police interview witnesses without leading them?',
          a: 'One well-studied method is the **cognitive interview**, a structured protocol built around open, non-leading questions. A 2010 meta-analysis of lab studies found it produced a large increase in correct details, with a small increase in errors and no rise in confabulated details. Lab results come from staged events, so real-world gains may differ.',
          sources: [{ label: 'Memon, Meissner & Fraser (2010), The Cognitive Interview: a meta-analytic review', url: 'https://doi.org/10.1037/a0020518' }],
        },
        {
          id: 'mr-suggestion-memory-wars',
          q: 'What were the “memory wars” about?',
          a: 'In the 1990s, some clinicians and memory scientists clashed over whether **repressed** memories, often of abuse and recovered in therapy, are reliable. Researchers warned that suggestive techniques could create false memories; some clinicians saw recovered memories as genuine. A 2014 study found clinicians less believing in repressed memory than in the 1990s, but still a gap with research-oriented psychologists, who were more sceptical.',
          sources: [{ label: 'Patihis et al. (2014), Are the “memory wars” over?', url: 'https://doi.org/10.1177/0956797613510718' }, { label: 'Loftus (1997), Creating false memories (author copy, University of Washington)', url: 'https://staff.washington.edu/eloftus/Articles/sciam.htm' }],
        },
      ],
      check: {
        prompt: 'Why does the wording of the officer’s question matter?',
        options: [
          { text: 'A suggestive word can become a cue she rebuilds from, biasing her report without lying.', correct: true, feedback: 'Right. Recall uses cues, and the question is one of them. The bias can enter what comes to mind, not just what she chooses to say.' },
          { text: 'It doesn’t: one word can’t change a memory that’s already formed.', misconception: 'Memory is fixed once formed', feedback: 'Recall isn’t a neutral replay. Later information, including a question’s wording, can shape what comes to mind and what gets reported.' },
          { text: 'Leading questions make witnesses lie to please the officer.', misconception: 'Suggestion = deliberate lying', feedback: 'Suggestion can bias reports without any deliberate lying. The change can happen in what comes to mind, not in what she decides to say.' },
          { text: 'Experiments show that most real witnesses get misled by leading questions, so her statement is probably wrong.', misconception: 'Lab risk = real-world rate', feedback: 'The experiments establish a risk, not the rate of error in real cases. Lab events and real investigations differ.' },
        ],
      },
      retry: {
        prompt: 'Which practice best protects Ana’s statement from suggestion?',
        options: [
          { text: 'Ask open, neutral questions, and record the exact wording of every question and answer.', correct: true, feedback: 'Yes. Neutral wording reduces the risk, and a record lets anyone check later what cues she was given.' },
          { text: 'Ask leading questions to jog her memory, then trust whatever she says.', misconception: 'Leading questions help recall', feedback: 'Leading questions add cues of their own, which can bias the report. They make it harder, not easier, to know what she originally saw.' },
          { text: 'Only ask about the details she already seems confident about.', misconception: 'Confidence screens out suggestion', feedback: 'A suggested detail can feel just as certain as a seen one. Neutral wording and a record of it help; filtering by confidence doesn’t.' },
        ],
      },
    },
    {
      id: 'mr-source',
      title: 'Where did that detail come from?',
      takeaway: 'Source-monitoring failure is confusing whether a detail was seen, inferred or told. Talking with other witnesses can blend accounts, so agreement isn’t always independent.',
      hook: 'A month later Ana tells a friend: “The red car ran the stop sign, the driver was going far too fast, and the cyclist had no helmet.” She feels sure she saw all of it.',
      explain: [
        '**[[Source monitoring|source-monitoring]]** is working out where a remembered detail came from: seeing, hearing, imagining, inferring or being told. When it fails, a detail from a conversation can feel like something you saw.',
        'Talking can create **[[memory conformity]]**: a co-witness’s detail may later seem familiar or credible, while others may agree publicly just to avoid conflict. So agreement isn’t always independent confirmation; accounts may share a source.',
        'Expertise can help attention in a domain, but it doesn’t prevent source confusion or social influence.',
      ],
      visual: { panel: 1, caption: 'Sources can blur: details from different places overlap in what feels like one memory. A conceptual drawing.' },
      sources: [
        { label: 'Johnson et al. (1993), source monitoring', url: 'https://doi.org/10.1037/0033-2909.114.1.3' },
        { label: 'Echterhoff et al. (2009), social influence on memory', url: 'https://doi.org/10.1027/1864-9335.40.3.106' },
      ],
      example: {
        title: 'Ana’s month, in order (illustrative)',
        steps: [
          { text: '**At the scene:** she sees a red car, a wet road and a sign she can’t read, and hears a loud bang.' },
          { text: '**Waiting for the police:** another witness, Mark, says: “It ran the stop sign.”' },
          { text: '**A week later:** a local news story mentions that the cyclist had no helmet.' },
          { text: '**Retelling it to friends:** she adds that the driver was going too fast and must have been distracted. Now sort her month-later account by source.' },
        ],
      },
      trails: [
        {
          id: 'mr-source-imagined',
          q: 'Can I mix up something I only imagined with something that happened?',
          a: 'Yes: this is one kind of source confusion, sometimes called a failure of *reality monitoring*. In one study described by Loftus, imagining a childhood event such as breaking a window with your hand made people more confident that it had really happened. That effect is called **imagination inflation**.',
          sources: [{ label: 'Loftus (1997), Creating false memories (author copy, University of Washington)', url: 'https://staff.washington.edu/eloftus/Articles/sciam.htm' }, { label: 'Johnson, Hashtroudi & Lindsay (1993), Source monitoring', url: 'https://doi.org/10.1037/0033-2909.114.1.3' }],
        },
        {
          id: 'mr-source-plagiarism',
          q: 'Is accidentally copying someone else’s idea a memory error too?',
          a: 'It can be. **Cryptomnesia** is when a remembered idea feels new, because you have lost track of where it came from. Johnson and colleagues discuss it alongside eyewitness errors as a source-monitoring problem, since source judgements are made against flexible criteria that can slip.',
          sources: [{ label: 'Johnson, Hashtroudi & Lindsay (1993), Source monitoring', url: 'https://doi.org/10.1037/0033-2909.114.1.3' }],
        },
        {
          id: 'mr-source-groups',
          q: 'Do people remember more when they recall together?',
          a: 'Not always. Individuals often remember less when recalling in a group, an effect called **collaborative inhibition**, and talking can spread errors between members. Under the right conditions, though, collaboration can also help memory.',
          sources: [{ label: 'Rajaram & Pereira-Pasarin (2010), Collaborative memory', url: 'https://doi.org/10.1177/1745691610388763' }],
        },
      ],
      activity: { id: 'sources' },
      check: {
        prompt: 'Ana feels sure she *saw* the car run the stop sign, but she heard it from Mark. What is this?',
        options: [
          { text: 'Source-monitoring failure: Mark’s detail now feels like her own memory.', correct: true, feedback: 'Right. She remembers the detail but has lost track of where it came from. It’s an honest error, not a lie.' },
          { text: 'Lying: deep down she knows she never saw it happen.', misconception: 'Suggestion = deliberate lying', feedback: 'Source confusion happens without deliberate lying. To Ana, the detail genuinely feels remembered.' },
          { text: 'Proof the car really did run the sign, since two separate witnesses now say exactly the same thing.', misconception: 'Agreement = independent confirmation', feedback: 'Both accounts trace back to Mark. Agreement that shares a source isn’t independent confirmation.' },
          { text: 'Proof that everything Ana remembers about the crash is unreliable.', misconception: 'One error ruins everything', feedback: 'Her red car and wet road came from real traces. Source confusion affects particular details; it doesn’t make the whole account worthless.' },
        ],
      },
      retry: {
        prompt: 'Three witnesses who chatted while waiting all say the car was speeding. How should an investigator weigh that?',
        options: [
          { text: 'Cautiously: they may share a source, so check what each said before talking and look for independent evidence.', correct: true, feedback: 'Yes. Conversation can blend accounts. Earlier statements and independent corroboration help separate shared detail from separate observation.' },
          { text: 'As three independent confirmations that the car was speeding.', misconception: 'Agreement = independent confirmation', feedback: 'They talked first, so their accounts may share a source, and some may have agreed to avoid conflict. Three voices may be one observation.' },
          { text: 'As worthless, since witnesses who talk to each other always get it wrong.', misconception: 'Talking ruins memory entirely', feedback: 'Conversation adds a risk; it doesn’t make every shared detail wrong. The task is checking sources, not discarding everything.' },
        ],
      },
    },
    {
      id: 'mr-confidence',
      title: 'Confidence, and what “rewriting” really means',
      takeaway: 'Later confidence can grow from retelling and feedback, so preserve first statements. Reconsolidation is real in some studies, but “every recall rewrites memory” overstates it.',
      hook: 'Six months on, Ana is called as a witness. She says she is “100% certain” the car ran the stop sign, far surer than she was the day after the crash.',
      explain: [
        'Confidence and accuracy are related, not interchangeable. Confidence recorded right after a fair [[identification]] can be informative; later confidence may reflect feedback, retelling or seeing a suspect again. That’s why the first statement should be preserved.',
        'Does recall literally rewrite memory? **[[Reconsolidation|reconsolidation]]** is a narrower proposed process: a reactivated memory may become temporarily changeable before being stored again. Evidence is strong in animals, especially [[learned fear]]; human studies suggest updating only in some lab tasks.',
        'When a report changes, it’s often unclear what changed: the original may be harder to retrieve, a new detail may compete, or a source may be confused. A changed report isn’t proof of lying.',
      ],
      visual: { panel: 2, caption: 'Confidence can shift: it isn’t a simple measure of accuracy. A conceptual drawing.' },
      sources: [
        { label: 'National Research Council (2014), eyewitness identification', url: 'https://doi.org/10.17226/18891' },
        { label: 'Schiller & Phelps (2011), human reconsolidation', url: 'https://doi.org/10.3389/fnbeh.2011.00024' },
        { label: 'Schroyens, Beckers & Luyten (2022), reconsolidation theory and evidence', url: 'https://doi.org/10.3758/s13423-022-02173-2' },
      ],
      example: {
        title: 'Weighing Ana’s certainty',
        steps: [
          { text: '**Day one:** her first statement said she saw a sign but couldn’t read it. That record has been kept.' },
          { text: '**Since then:** Mark’s comment, the news story, many retellings. Each could raise her confidence without adding evidence about what she saw.' },
          { text: '**On the stand:** “100% certain”. Compared with the first statement, the certainty grew while the evidence didn’t.' },
          { text: '**What to weigh:** viewing conditions, timing, feedback, the first statement and independent corroboration, not vividness or confidence alone. None of this means Ana is dishonest.' },
        ],
      },
      trails: [
        {
          id: 'mr-confidence-flashbulb',
          q: 'Are vivid “flashbulb” memories, like hearing about 9/11, more accurate?',
          a: 'Apparently not. Talarico and Rubin had students record how they heard about 9/11 and an everyday event, then retested them weeks or months later. Both kinds of memory became less consistent at similar rates, but vividness and belief in accuracy stayed high only for the 9/11 memories. Their title sums it up: confidence, not consistency.',
          sources: [{ label: 'Talarico & Rubin (2003), Confidence, not consistency, characterizes flashbulb memories', url: 'https://doi.org/10.1111/1467-9280.02453' }],
        },
        {
          id: 'mr-confidence-therapy',
          q: 'Could reconsolidation be used to weaken traumatic memories or phobias?',
          a: 'It is being explored. In a 2009 study, people given the drug propranolol before a learned fear was reactivated showed less fear response the next day. But the field has seen contradictory results and failed replications, and critics argue the theory is too loosely defined to test cleanly, so treatments remain experimental.',
          sources: [{ label: 'Kindt, Soeter & Vervliet (2009), Beyond extinction', url: 'https://doi.org/10.1038/nn.2271' }, { label: 'Schroyens, Beckers & Luyten (2023), Appraising reconsolidation theory', url: 'https://doi.org/10.3758/s13423-022-02173-2' }],
        },
        {
          id: 'mr-confidence-wrongful',
          q: 'Do eyewitness errors really lead to wrongful convictions?',
          a: 'Sometimes. The Innocence Project reports that eyewitness misidentification contributed to an overwhelming majority of the wrongful convictions overturned by DNA testing. DNA exonerations are a special subset of cases, so this shows the stakes, not how often witnesses in general are wrong.',
          sources: [{ label: 'Innocence Project, Eyewitness misidentification', url: 'https://innocenceproject.org/eyewitness-misidentification/' }],
        },
      ],
      check: {
        prompt: 'How should the court treat Ana’s “100% certain” six months after the crash?',
        options: [
          { text: 'With caution: later confidence can grow from retelling and feedback.', correct: true, feedback: 'Right. Early confidence can be informative; confidence that grew over months of retelling isn’t new evidence about what she saw.' },
          { text: 'As strong proof, because confident witnesses are accurate witnesses, and six months of thinking it over should make her more reliable.', misconception: 'Confidence = accuracy', feedback: 'Confidence and accuracy are related but not interchangeable. Later confidence can be inflated by feedback and retelling without any new evidence.' },
          { text: 'As proof that she’s lying, because her story has changed.', misconception: 'A changed report = deception', feedback: 'Fallible memory is normal, not evidence of dishonesty. Source confusion and retelling can change a report while she sincerely believes it.' },
          { text: 'As meaningless, because eyewitness memory is worthless.', misconception: 'Memory is worthless', feedback: 'That overcorrects. Her first statement and early traces still carry information. The point is to weigh them properly, not throw them out.' },
        ],
      },
      retry: {
        prompt: 'A headline says: “Science shows every memory is rewritten each time you recall it.” What’s the most accurate correction?',
        options: [
          { text: 'Reconsolidation is narrower and strongest in animals; “every memory, every time” overstates the human evidence.', correct: true, feedback: 'Yes. Reactivation, memory type, timing and measures all matter, and other processes like source confusion also change what people report.' },
          { text: 'It’s exactly right: each time you recall something, the brain erases the old memory and stores the new version in its place.', misconception: 'Every recall rewrites the trace', feedback: 'Human studies suggest updating in some lab tasks, not that every recollection makes memory changeable or replaces one stored trace.' },
          { text: 'It’s wrong: memories never change at all once they’re stored.', misconception: 'Memory is fixed once formed', feedback: 'That overcorrects. Recall isn’t a neutral replay, and later information can shape what people report, even if the headline overstates the mechanism.' },
        ],
      },
    },
  ],
  transfer: {
    intro: 'A new situation, with no crash this time. Two adult siblings, Lena and Kofi, argue about a family holiday from twenty years ago.',
    check: {
      prompt: 'Both “remember” getting lost at the fair, and their mum has told the story many times. Each is sure it happened to them. What’s the best reading?',
      options: [
        { text: 'One may have absorbed Mum’s story as their own memory; old photos or diaries could help.', correct: true, feedback: 'Yes. Retelling can blur where a memory came from, and independent records are better evidence than either sibling’s certainty.' },
        { text: 'Whichever sibling feels more certain is the one it happened to, because a memory you’ve held for twenty years is one you can trust.', misconception: 'Confidence = accuracy', feedback: 'Years of retelling can raise confidence without adding evidence. Certainty can’t settle it on its own.' },
        { text: 'One of them is deliberately lying to win the argument.', misconception: 'Differences mean deception', feedback: 'Both can sincerely believe it. Source confusion is a normal memory error, not evidence of dishonesty.' },
        { text: 'Neither memory means anything, since memory is unreliable.', misconception: 'Memory is worthless', feedback: 'Memory is fallible, not worthless. Something probably did happen at the fair; the question is the details, and records can help.' },
      ],
    },
    retry: {
      prompt: 'A friend asks Kofi: “Wasn’t it scary when the security guard shouted at you?” No one has ever mentioned a guard. What’s the risk?',
      options: [
        { text: 'The suggested guard could become part of what Kofi later reports, and may even feel remembered.', correct: true, feedback: 'Right. A question can carry new details into the rebuilding, without anyone intending to mislead or lie.' },
        { text: 'None: a question can’t add anything to an old memory.', misconception: 'Memory is fixed once formed', feedback: 'Later information, including details carried in questions, can shape what comes to mind when we rebuild an old memory.' },
        { text: 'That Kofi will knowingly invent a guard to please his friend.', misconception: 'Suggestion = deliberate lying', feedback: 'The worry isn’t deliberate invention. A suggested detail can be absorbed honestly and later feel like a real memory.' },
      ],
    },
  },
  recap: 'Remembering rebuilds the past from traces, cues and later information, so wording, conversations and retelling can blend into what feels remembered and inflate confidence without anyone lying; memory is fallible, not worthless, and “every recall rewrites it” overstates the evidence.',
};
