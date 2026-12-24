// Lesson: deliberate-practice. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['deliberate-practice'] = {
  title: 'Deliberate practice, through one rushed passage',
  minutes: 10,
  scenario: {
    name: 'Maya’s rushed passage',
    setup: 'Maya, 29, took up piano last year. Every evening she plays her favourite piece from top to bottom, and every evening she rushes the same two bars in the middle. Maya and her numbers are made up. The research you’ll meet along the way is real.',
  },
  interactives: {
    kinds: {
      type: 'sorter',
      prompt: 'Sort each of Maya’s piano sessions: **deliberate practice**, **plain repetition**, or **play**?',
      buckets: [
        { id: 'dp', label: 'Deliberate practice' },
        { id: 'rep', label: 'Plain repetition' },
        { id: 'play', label: 'Play' },
      ],
      items: [
        { id: 'whole', text: 'She plays the whole piece through three times, as usual.', bucket: 'rep', why: 'Time on the piano, but no specific target and no check on what went wrong. The rushed bars get rushed again.' },
        { id: 'isolate', text: 'She isolates the two rushed bars, plays them slowly, records them and checks the timing against a beat.', bucket: 'dp', why: 'A narrow goal, a stretch, and feedback that shows where timing slips. That’s the deliberate-practice loop.' },
        { id: 'friend', text: 'She plays songs she loves with a friend, just for fun.', bucket: 'play', why: 'Playing for enjoyment matters too. It just isn’t designed to fix a specific weakness.' },
        { id: 'easy', text: 'She repeats the opening, which she already plays perfectly, over and over.', bucket: 'rep', why: 'Nothing here needs adjusting. Without a stretch that exposes a limitation, repetition adds little.' },
        { id: 'tempo', text: 'Once the two bars are accurate, she nudges the tempo up slightly and records again.', bucket: 'dp', why: 'She adjusts the task as performance improves and checks the result. Refine and retry, not mere repetition.' },
        { id: 'improv', text: 'She improvises along to a film soundtrack.', bucket: 'play', why: 'Enjoyable and musical, but there’s no narrow goal or feedback on a weakness.' },
      ],
      observe: 'All three involve playing the piano. What marks deliberate practice is the design: a specific target, a stretch, and information about errors that changes the next attempt.',
    },
    missing: {
      type: 'sorter',
      prompt: 'Each of these sessions is missing one ingredient. Which one?',
      buckets: [
        { id: 'goal', label: 'No specific goal' },
        { id: 'level', label: 'Wrong difficulty' },
        { id: 'feedback', label: 'No feedback' },
      ],
      items: [
        { id: 'better', text: 'Maya practises for an hour “to get better”, playing whatever comes to mind.', bucket: 'goal', why: '“Get better” is vague. A narrow, observable goal, like a steady pulse through bars 12 and 13, tells her what to work on.' },
        { id: 'fast', text: 'She drills the two bars at full concert speed. Every attempt is a blur of mistakes.', bucket: 'level', why: 'Too hard: when every attempt fails, the attempts reveal little. Stretch, but stay in reach.' },
        { id: 'silent', text: 'She drills the two bars slowly but never listens back or checks against a beat.', bucket: 'feedback', why: 'Without information on her timing she can’t see where it slips, and she might be repeating the mistake.' },
        { id: 'musical', text: 'She works on “sounding more musical” in general.', bucket: 'goal', why: 'Admirable, but not observable. Which bar, which feature, and how would she know it improved?' },
        { id: 'opening', text: 'She drills the opening, which she already plays cleanly every time.', bucket: 'level', why: 'Too easy: nothing needs adjusting, so nothing improves.' },
        { id: 'unheard', text: 'She records every attempt at the two bars, then never plays the recordings back.', bucket: 'feedback', why: 'A recording is only feedback once she compares it with the goal. Unheard, it tells her nothing.' },
      ],
      observe: 'Each broken session lacked one link in the loop: a narrow goal, a stretch within reach, or feedback that shapes the next try. Remove any one and the practice stops being informative.',
    },
  },
  glossary: {
    'mental-representation': { term: 'Mental representations', def: 'A performer’s internal sense of what a good performance is like. Refining it lets them reliably notice where an attempt differs from the goal, and gives more control over performance.', source: { label: 'Ericsson & Harwell (2019), Frontiers in Psychology', url: 'https://doi.org/10.3389/fpsyg.2019.02396' } },
    'meta-analysis': { term: 'Meta-analysis', def: 'The statistical combination of results from two or more separate studies of the same question, to estimate an overall effect.', source: { label: 'Cochrane Handbook, Chapter 10: Analysing data and undertaking meta-analyses', url: 'https://training.cochrane.org/handbook/current/chapter-10' } },
    replication: { term: 'Replication', def: 'A new study that repeats an earlier study’s methods with new participants, to check whether its finding holds up.', source: { label: 'Macnamara & Maitra (2019), replication of the violin study', url: 'https://doi.org/10.1098/rsos.190327' } },
    preregistration: { term: 'Preregistration', def: 'Specifying a study’s research plan in advance and submitting it to a registry before the study runs. It helps distinguish planned analyses from unplanned ones.', source: { label: 'Center for Open Science, Preregistration', url: 'https://www.cos.io/initiatives/prereg' } },
    habit: { term: 'Habit', def: 'A tendency to repeat the same behaviour in a recurring context. Habits form as people repeat the same responses in a given context, and become an efficient, default way of responding.', source: { label: 'Wood & Rünger (2016), Psychology of habit', url: 'https://doi.org/10.1146/annurev-psych-122414-033417' } },
  },
  concepts: [
    {
      id: 'dp-what',
      title: 'Not just more time at the piano',
      takeaway: 'Deliberate practice is focused, effortful work designed to improve a specific part of a skill, with feedback. Simply repeating the task is not the same thing.',
      hook: 'Maya has played her piece every evening for months. The two bars in the middle are still rushed, exactly as they were in week one. She’s put in the time. Why hasn’t it fixed them?',
      predict: {
        prompt: 'Quick guess (no score): what is most likely holding Maya back?',
        options: ['She hasn’t practised for enough hours yet', 'Her practice never targets those two bars or checks them', 'She lacks musical talent'],
        reveal: 'The second. Playing the whole piece gives her time on the task, but nothing in it isolates the rushed bars or tells her where the timing slips. Without a target or information about errors, repetition can leave a weakness untouched.',
      },
      visual: { panel: 0, caption: 'Targeting one challenging part of a skill. A conceptual drawing.' },
      explain: [
        '**Deliberate practice** is focused, effortful work designed to improve a skill, not simply time spent doing it. The idea was described in a 1993 study of violin students.',
        'It was described as practice with **specific goals**, concentration, **feedback**, and repeated attempts to correct errors. The original model emphasised a skilled teacher; later accounts allow learners to design tasks when they can judge the results.',
        'Repetition can build fluency, but without a target it may leave weaknesses untouched. So ask not only “how many hours?” but “**what am I improving, and how will I know?**”',
      ],
      analogy: 'Driving to work every day for years makes you fluent, not a better driver. A driving instructor watching one tricky manoeuvre and correcting it is something else entirely.',
      sources: [
        { label: 'Ericsson, Krampe & Tesch-Römer (1993)', url: 'https://doi.org/10.1037/0033-295X.100.3.363' },
        { label: 'Ericsson & Harwell (2019)', url: 'https://doi.org/10.3389/fpsyg.2019.02396' },
      ],
      example: {
        title: 'Maya’s evening, before and after',
        steps: [
          { text: '**Before:** play the piece top to bottom, three times. Pleasant, but the rushed bars go by in two seconds and are never examined.' },
          { text: '**After:** isolate bars 12 and 13, choose a slow tempo she can play accurately, and record a few attempts.' },
          { text: 'Compare the recording with the beat and find exactly where the timing slips: it’s the jump between the two bars.' },
          { text: 'Practise that transition. Once it’s accurate, raise the tempo slightly and check again.' },
        ],
      },
      activity: { id: 'kinds' },
      check: {
        prompt: 'What most distinguishes Maya’s new session from her old one?',
        options: [
          { text: 'It targets one specific weakness, with feedback that shapes each next attempt.', correct: true, feedback: 'Right. Deliberate practice is defined by its design: a specific target, effort and informative feedback, not by time spent.' },
          { text: 'It takes more minutes, and more time is what improves a skill.', misconception: 'Time on task = improvement', feedback: 'Tempting, since practice does take time. But her old sessions had plenty of minutes. Time without a target or feedback left the weakness untouched.' },
          { text: 'It is more enjoyable, so she concentrates better.', misconception: 'Deliberate practice is fun', feedback: 'Focused practice may not feel enjoyable in the moment. Its value is that it makes the next attempt informative.' },
          { text: 'Nothing important; any playing counts as deliberate practice.', misconception: 'All practice is deliberate', feedback: 'Playing for fun and repeating a whole piece both count as playing, but neither targets a weakness with feedback.' },
        ],
      },
      retry: {
        prompt: 'A footballer takes 50 penalties every day, always the same easy shot she never misses. What is most missing?',
        options: [
          { text: 'A stretch that exposes a weakness, plus feedback on what to change.', correct: true, feedback: 'Exactly. With no limitation exposed, there’s nothing to adjust. Fifty easy shots build fluency, not improvement.' },
          { text: 'More penalties: fifty a day just isn’t enough repetition to improve.', misconception: 'Time on task = improvement', feedback: 'More of the same easy shot just adds more of nothing new. The task needs to reveal something to fix.' },
          { text: 'Nothing, since repeating a skill many times over is how every skill improves.', misconception: 'Repetition alone improves skill', feedback: 'Repetition builds fluency, but without a target or information about errors it can leave weaknesses untouched.' },
          { text: 'Talent, because practice can’t help a player who is already decent.', misconception: 'Practice only helps beginners', feedback: 'Targeted work helps at many levels. The problem is the task design, not the player.' },
        ],
      },
      trails: [
        {
          id: 'dp-what-ericsson',
          q: 'Who was Anders Ericsson?',
          a: 'A psychologist (1947–2020) who earned his PhD in Stockholm, then worked with Herbert Simon at Carnegie Mellon. The 1993 deliberate-practice paper grew out of his time at the Max Planck Institute in Berlin. He moved to Florida State University in 1992 and became a leading researcher on expert performance.',
          sources: [{ label: 'Florida State University Psychology, K. Anders Ericsson (1947–2020)', url: 'https://psychology.fsu.edu/node/841' }],
        },
        {
          id: 'dp-what-violinists',
          q: 'What did the 1993 violin study actually compare?',
          a: 'Ericsson and colleagues recruited three groups of 10 violin students at the Music Academy of West Berlin: the “best”, the “good” and future music teachers. Students estimated how much they had practised over the years and kept activity diaries. Estimated accumulated practice lined up with each skill level.',
          sources: [{ label: 'Macnamara & Maitra (2019), replication of the violin study', url: 'https://doi.org/10.1098/rsos.190327' }],
        },
      ],
    },
    {
      id: 'dp-loop',
      title: 'The loop: target, stretch, feedback, retry',
      takeaway: 'Choose a narrow, observable goal; stretch but stay in reach; get informative feedback; change one thing and try again. The loop is the point.',
      hook: 'Maya is keen, but her first attempts at “proper practice” keep going wrong in different ways. Before you see why, try diagnosing some of her sessions.',
      activity: { id: 'missing', placement: 'before-explain' },
      visual: { panel: 1, caption: 'Feedback makes the next attempt informative. A conceptual drawing.' },
      explain: [
        '**Narrow, observable goal:** a component like “steady pulse through bars 12 and 13”, not “get better”. **Stretch, but stay in reach:** too easy and nothing needs adjusting; too hard and attempts reveal little.',
        '**Informative feedback:** a teacher, a recording, a score or a timing measure shows how an attempt compares with the goal. Then **refine and retry**: change one thing and adjust the task as you improve.',
        'Over time this sharpens **[[mental representations|mental-representation]]**: performers learn to recognise a good result, spot gaps and choose corrections.',
      ],
      analogy: 'It’s like adjusting a recipe: taste, change one ingredient, taste again. Cooking the same dish untasted a hundred times won’t tell you what to fix.',
      sources: [{ label: 'Ericsson & Harwell (2019)', url: 'https://doi.org/10.3389/fpsyg.2019.02396' }],
      example: {
        title: 'One loop of Maya’s practice',
        steps: [
          { text: '**Target:** keep a steady pulse through the jump between bars 12 and 13.' },
          { text: '**Stretch:** a tempo where she can play it correctly, but only with concentration.' },
          { text: '**Feedback:** record three attempts with a metronome. The recording shows she’s early on the first note of bar 13.' },
          { text: '**Refine and retry:** she counts that beat aloud and tries again. A teacher could also spot a technique issue she can’t hear.' },
        ],
      },
      check: {
        prompt: 'Maya drills bars 12 and 13 slowly every day but never records or checks against a beat. What’s the main risk?',
        options: [
          { text: 'She may be repeating the timing error without knowing it.', correct: true, feedback: 'Right. Feedback is what makes an attempt informative. Without it, repetition may leave the error untouched.' },
          { text: 'None. Slow practice of the right bars is enough on its own.', misconception: 'Targeting is enough', feedback: 'The target is right, but without feedback she can’t tell whether each attempt is closer to the goal.' },
          { text: 'She’ll get bored, and boredom is the only thing that stops practice working.', misconception: 'Practice fails only through boredom', feedback: 'Boredom can matter, but the bigger problem is missing information about errors.' },
          { text: 'Slow practice is pointless; she should only ever play at full speed.', misconception: 'Practise only at full speed', feedback: 'A slow, accurate tempo is a sensible stretch. Full speed may be too hard for attempts to reveal anything.' },
        ],
      },
      retry: {
        prompt: 'Maya wants to practise “sounding more musical”. How would you make that into deliberate practice?',
        options: [
          { text: 'Pick one observable feature, like getting louder through bar 20, record it, compare.', correct: true, feedback: 'Yes. A narrow, observable goal plus feedback turns a vague wish into a loop she can run.' },
          { text: 'Play the whole piece with much more feeling, every single evening, for a month.', misconception: 'Vague goals are fine', feedback: 'That’s still “get better” in disguise. Without a specific target she can’t tell what to change or whether it worked.' },
          { text: 'Wait until she has done enough hours; musicality comes with time.', misconception: 'Time on task = improvement', feedback: 'Hours alone may leave the weakness untouched. A specific goal and feedback make the time count.' },
          { text: 'It can’t be done. Musicality is a talent, not a skill.', misconception: 'Some skills can’t be practised', feedback: 'Broad qualities can often be broken into observable components that can be practised with feedback.' },
        ],
      },
      trails: [
        {
          id: 'dp-loop-no-teacher',
          q: 'Can I practise deliberately without a teacher?',
          a: 'Not by Ericsson’s strict definition, in which a teacher designs the practice. For solo practice aimed at improving particular skills without expert guidance, Ericsson and Pool later used the term *purposeful practice*, like serious solo chess study. It doesn’t meet every criterion, but it is still linked with performance gains.',
          sources: [{ label: 'Ericsson & Harwell (2019), Frontiers in Psychology', url: 'https://doi.org/10.3389/fpsyg.2019.02396' }],
        },
        {
          id: 'dp-loop-hard',
          q: 'Should good practice feel hard?',
          a: 'Often, yes. Robert Bjork named *desirable difficulties*: training conditions that seem to slow you down but give greater long-term benefits. Examples include spacing repetitions out, testing yourself instead of re-studying, and varying the conditions of practice. Not every difficulty helps, though: some are simply undesirable.',
          sources: [{ label: 'Bjork Learning and Forgetting Lab, UCLA: research', url: 'https://bjorklab.psych.ucla.edu/research/' }],
        },
      ],
    },
    {
      id: 'dp-hours',
      title: 'Is it 10,000 hours?',
      takeaway: 'The original study set no 10,000-hour threshold. Practice matters, but how much it explains varies a lot by domain, and researchers still debate the numbers.',
      hook: 'A friend tells Maya, “Relax. Ten thousand hours and you’ll be an expert.” Maya does the maths: at her pace that’s decades. Is that really what the research says?',
      predict: {
        prompt: 'Quick guess (no score): where did “10,000 hours” come from?',
        options: ['A rule the original researchers proposed', 'A popular reading of a small study of violinists', 'A large test of when people become experts'],
        reveal: 'A popular reading. The original 1993 paper reported practice histories in a small sample of violinists. It set no universal threshold and promised no automatic expertise.',
      },
      explain: [
        'The **10,000-hour formula is not the finding**. The 1993 paper set no threshold and promised no automatic expertise.',
        'A 2014 [[meta-analysis]] estimated how much of the difference in performance practice accounted for: about **26% in games, 21% in music, 18% in sports, 4% in education, under 1% in professions**. Group-level patterns, not a forecast for one person.',
        'This is **debated**. Researchers disagree about what counts as deliberate practice, and a small [[replication]] found a weaker link than the original.',
      ],
      sources: [
        { label: 'Macnamara, Hambrick & Oswald (2014), meta-analysis', url: 'https://doi.org/10.1177/0956797614535810' },
        { label: 'Macnamara & Maitra (2019), replication of the violin study', url: 'https://doi.org/10.1098/rsos.190327' },
      ],
      example: {
        title: 'What the debate looks like',
        steps: [
          { text: 'The 2014 meta-analysis found practice mattered, but explained only part of the differences, and much less in some fields.' },
          { text: 'Ericsson and Harwell argued it counted activities broader than teacher-guided deliberate practice; their reanalysis gave higher estimates. The meta-analysis authors disputed that.' },
          { text: 'A [[preregistered|preregistration]] 2019 replication found practice hours separated less accomplished violinists from more accomplished ones, but not the best from the “good” group.' },
          { text: 'Its sample was small, so the debate continues. For Maya: practice clearly matters, but hours aren’t a countdown to expertise.' },
        ],
      },
      check: {
        prompt: 'Which statement best fits the evidence on practice and expertise?',
        options: [
          { text: 'Practice matters, but how much it explains varies a lot by domain.', correct: true, feedback: 'Right. The meta-analysis found practice related to performance, with very different shares across domains, and the size is still debated.' },
          { text: 'Anyone who logs 10,000 hours of the right practice becomes an expert.', misconception: 'The 10,000-hour rule', feedback: 'The original paper set no threshold and promised no automatic expertise. The number is a popular reading, not the finding.' },
          { text: 'Practice barely matters in the end; performance is almost all talent.', misconception: 'It’s all talent', feedback: 'Practice was linked to performance in several domains. Its share varies; that isn’t the same as not mattering.' },
          { text: 'Practice explains 21% of everyone’s skill in every field.', misconception: 'One number fits all', feedback: 'That figure was for music in one meta-analysis. Other domains differed widely, and it’s a group pattern, not an individual share.' },
        ],
      },
      retry: {
        prompt: 'The meta-analysis put practice at about 21% of performance differences in music. What does that mean for Maya?',
        options: [
          { text: 'It’s a group-level pattern across musicians, not a measure of her own skill.', correct: true, feedback: 'Right. It’s a group-level association across studies, not a share of one person’s skill or a forecast of her progress.' },
          { text: 'Exactly 21% of her ability comes from practice, so the other 79% is talent.', misconception: 'The remainder is talent', feedback: 'It’s tempting to split a person into percentages. But group estimates don’t describe one person, and the rest isn’t simply “talent”: instruction, opportunity and measurement all play in.' },
          { text: 'If she keeps practising, she’ll improve by about 21%.', misconception: 'A group estimate is a forecast', feedback: 'The figure describes how differences between people relate to practice. It isn’t a prediction of how much any one learner will improve.' },
          { text: 'Practice explains so little that she might as well stop.', misconception: 'Partial = negligible', feedback: 'Part of the picture is still a real part. Music had one of the larger shares in that analysis.' },
        ],
      },
      trails: [
        {
          id: 'dp-hours-origin',
          q: 'Where did the 10,000-hour number come from?',
          a: 'Malcolm Gladwell’s 2008 book *Outliers*, which called ten thousand hours “the magic number for true expertise” and cited the 1993 paper. Ericsson and Harwell replied that their research found no magic number; Ericsson estimated that winning international piano competitions takes closer to 25,000 hours.',
          sources: [{ label: 'Ericsson & Harwell (2019), Frontiers in Psychology', url: 'https://doi.org/10.3389/fpsyg.2019.02396' }],
        },
        {
          id: 'dp-hours-rest',
          q: 'If practice explains only part of the difference, what explains the rest?',
          a: 'That’s contested. Ericsson and Harwell argue much of the gap comes from counting the wrong kind of practice, and that genetic effects have so far explained little, apart from traits like height and body size. The 2014 meta-analysis authors concluded practice is important, but not as important as has been argued.',
          sources: [{ label: 'Ericsson & Harwell (2019), Frontiers in Psychology', url: 'https://doi.org/10.3389/fpsyg.2019.02396' }, { label: 'Macnamara, Hambrick & Oswald (2014), meta-analysis', url: 'https://doi.org/10.1177/0956797614535810' }],
        },
      ],
    },
    {
      id: 'dp-showing-up',
      title: 'Showing up isn’t the plan',
      takeaway: 'A practice habit gets you to the piano; deliberate practice decides what you do there. It takes effort, recovery and resources, and outcomes still vary.',
      hook: 'Maya now practises at 7 pm every evening without fail. She’s proud of her streak. But some evenings, sitting at the piano, she just drifts back into playing the whole piece.',
      explain: [
        'A recurring schedule makes practice easier to start, because [[habits|habit]] form as actions repeat in stable contexts. But **a habit of showing up is not a plan** for diagnosing and correcting a skill.',
        'Deliberate practice takes **effort** and may not feel enjoyable; Ericsson and colleagues stressed balancing it with **recovery**. It also needs resources: time, instruction, useful feedback.',
        'Brain change isn’t a guarantee either. In a small juggling study, scans showed changes that **diminished after practice stopped**.',
      ],
      sources: [
        { label: 'Wood & Rünger (2016), habits', url: 'https://doi.org/10.1146/annurev-psych-122414-033417' },
        { label: 'Draganski et al. (2004), juggling study', url: 'https://doi.org/10.1038/427311a' },
      ],
      example: {
        title: 'Turning the 7 pm habit into practice',
        steps: [
          { text: 'The habit does its job: at 7 pm Maya sits down without having to decide to.' },
          { text: 'Before she plays, she writes one line: tonight’s target, how she’ll check it, and what she changed last time.' },
          { text: 'She does the focused part while she can still concentrate, then rests or plays for fun. Recovery and enjoyment both matter.' },
          { text: 'Even so, her progress will depend on more than practice: prior experience, instruction, health, opportunity and the piece itself.' },
        ],
      },
      check: {
        prompt: 'Maya hasn’t missed an evening in two months, but the rushed bars are still rushed. What’s the most likely gap?',
        options: [
          { text: 'The habit gets her there, but the session lacks a target and feedback.', correct: true, feedback: 'Right. A habit of showing up makes practice easier to start, but it isn’t a plan for diagnosing and fixing a skill.' },
          { text: 'Two months isn’t enough; she just needs a much longer unbroken streak.', misconception: 'Consistency alone produces improvement', feedback: 'Consistency helps, but a longer streak of untargeted playing would likely leave the same weakness.' },
          { text: 'She should practise for much longer each night, with no rest days.', misconception: 'More effort, no recovery', feedback: 'Deliberate practice is effortful, which is why researchers stressed balancing it with recovery. More hours won’t fix a design problem.' },
          { text: 'Habits and practice are the same thing, so nothing is missing.', misconception: 'Habit = deliberate practice', feedback: 'They’re different. A habit is a cue-triggered action; deliberate practice is designed work with goals and feedback.' },
        ],
      },
      retry: {
        prompt: 'In the juggling study, scans showed brain changes that faded after practice stopped. What can we fairly conclude?',
        options: [
          { text: 'Brain change can accompany learning, but it may fade and guarantees nothing.', correct: true, feedback: 'Yes. And note the limits: it was a small study and didn’t compare deliberate with ordinary practice.' },
          { text: 'Deliberate practice causes brain growth that stays permanently once it happens.', misconception: 'Practice permanently grows the brain', feedback: 'The changes diminished after practice stopped, and the study didn’t compare deliberate with ordinary practice.' },
          { text: 'It proves that deliberate practice beats ordinary practice for learning.', misconception: 'Brain scans prove the method', feedback: 'The study didn’t compare the two kinds of practice at all, so it can’t say which works better.' },
          { text: 'It shows practice can’t really change the adult brain at all.', misconception: 'Adult brains are fixed', feedback: 'The scans did show changes during practice. The point is that they faded, not that none happened.' },
        ],
      },
      trails: [
        {
          id: 'dp-showing-habit-time',
          q: 'How long does it take for a new habit to form?',
          a: 'Longer than many people expect, and it varies a lot. In a study by Phillippa Lally’s team, 96 people repeated a new daily behaviour; reaching peak automaticity took 66 days on average, ranging from 18 to a predicted 254. Missing the odd day didn’t matter much.',
          sources: [{ label: 'British Psychological Society Research Digest, How to form a habit', url: 'https://www.bps.org.uk/research-digest/how-form-habit' }],
        },
        {
          id: 'dp-showing-juggling',
          q: 'What did the juggling study actually see in the brain?',
          a: 'Draganski and colleagues scanned volunteers as they learned to juggle. They found a transient, selective structural change in brain areas that process and store complex visual motion. That challenged the view that learning changes how the cortex works but not its anatomy.',
          sources: [{ label: 'Draganski et al. (2004), Changes in grey matter induced by training', url: 'https://doi.org/10.1038/427311a' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation. No piano this time.',
    check: {
      prompt: 'Your colleague has given presentations weekly for five years and still says “um” constantly. Which plan best fits deliberate practice?',
      options: [
        { text: 'Record a short section, count the ums, try pausing, then re-record.', correct: true, feedback: 'Yes: a narrow, observable goal, feedback, and a refine-and-retry loop. Years of presentations were experience, not targeted practice.' },
        { text: 'Keep presenting every week; another five years of talks will sort it out.', misconception: 'Time on task = improvement', feedback: 'Five years of repetition haven’t touched it. Without a target and feedback, more of the same is unlikely to.' },
        { text: 'Aim to “be a better speaker” and give longer talks.', misconception: 'Vague goals are fine', feedback: 'That’s vague and gives no feedback on the actual problem. A specific, observable target is the starting point.' },
        { text: 'Nothing will help; some people are just natural speakers.', misconception: 'It’s all talent', feedback: 'Prior ability matters, but practice also contributes. A targeted loop is worth trying before calling it fixed.' },
      ],
    },
    retry: {
      prompt: 'A runner says, “I’ve run 5,000 hours, so I’m halfway to being an expert.” What’s the best reply?',
      options: [
        { text: 'There’s no 10,000-hour threshold, and what you do in those hours matters.', correct: true, feedback: 'Right. Hours aren’t a countdown, practice quality matters, and practice explains only part of performance.' },
        { text: 'Exactly: another 5,000 hours and expertise is guaranteed for you.', misconception: 'The 10,000-hour rule', feedback: 'The original study set no threshold and promised no automatic expertise.' },
        { text: 'Hours are meaningless, because practice doesn’t really matter in sport.', misconception: 'Practice doesn’t matter', feedback: 'Practice was associated with sport performance in the meta-analysis. It matters, just not as a simple countdown.' },
        { text: 'You need exactly 18% more practice, because that’s sport’s share in the research.', misconception: 'One number fits all', feedback: 'That figure is a group-level estimate across studies, not a personal prescription.' },
      ],
    },
  },
  recap: 'Deliberate practice means targeting one specific weakness with a stretch, feedback and another adjusted attempt, which is different from piling up hours or just showing up, and while practice clearly matters, how much it explains varies by domain and is still debated.',
};
