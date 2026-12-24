// Lesson: retrieval-and-spacing. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['retrieval-and-spacing'] = {
  title: 'How to make learning stick',
  minutes: 12,
  scenario: {
    name: 'Leah’s driving-theory test',
    setup: 'Leah has six weeks before her [[driving-theory test|driving-theory-test]] and 30 minutes a day to study. Her habit is to reread the handbook until it feels familiar. Leah, her friend Sam and every number in this lesson are made up for illustration, though the directions follow published findings.',
  },
  interactives: {
    methods: {
      type: 'compare',
      prompt: 'Two ways Leah could spend the same 30 minutes on the road-signs chapter. Look at each. **Which rows change, and which result matters on test day?**',
      facts: [
        { id: 'what', label: 'What she does' },
        { id: 'feel', label: 'How it feels' },
        { id: 'confidence', label: 'How sure she feels afterwards' },
        { id: 'now', label: 'Quiz 5 minutes later (illustrative)' },
        { id: 'week', label: 'Quiz 1 week later (illustrative)' },
      ],
      scenarios: [
        { id: 'reread', label: 'Reread', values: { what: 'Reads the chapter four times', feel: 'Smooth and familiar', confidence: 'Very sure', now: 'About 80%', week: 'About 40%' } },
        { id: 'selftest', label: 'Self-test', values: { what: 'Reads it once, then answers questions with the book closed', feel: 'Slow, with some blanks', confidence: 'Less sure', now: 'About 70%', week: 'About 60%' } },
      ],
      predict: {
        prompt: 'Which approach do you expect to do better on the quiz a week later?',
        options: ['Rereading', 'Self-testing', 'About the same'],
      },
      observe: 'Rereading wins the quiz five minutes later and feels better. A week later the self-test wins. That crossover, plus the extra confidence rereading gives, matches the direction of Roediger and Karpicke’s results.',
      note: 'The percentages are made up to show the direction of published findings, not their size. In the original study, students got no feedback on their tests.',
    },
    ridge: {
      type: 'simulator',
      prompt: 'Leah reviews a chapter once, after a gap, and the test comes some days after that review. Find a gap that gets her to **at least 95%** of the best this test date allows. Then try other test dates.',
      inputs: [
        { id: 'gap', label: 'Gap before the review', min: 0, max: 42, step: 1, value: 0, unit: 'days' },
        { id: 'delay', label: 'Test date, after the review', min: 7, max: 84, step: 7, value: 35, unit: 'days' },
      ],
      outputs: [
        { id: 'recall', label: 'Remembered on test day', format: 'percent', decimals: 0, max: 100 },
        { id: 'share', label: 'Compared with the best gap for this test date', format: 'percent', decimals: 0, max: 100 },
        { id: 'curve', label: 'Remembered on test day, by gap', format: 'percent', decimals: 0 },
      ],
      // Toy model, made up: shaped like the Cepeda et al. (2008) ridgeline (the best gap grows with
      // the test delay but shrinks as a share of it; recall rises then gradually falls). Not fitted.
      // Best gap = 0.55 × delay^0.66 days: ~28% of a 7-day delay, ~13% of 70 days, ~7% of 365.
      compute: v => {
        const bestGap = 0.55 * Math.pow(v.delay, 0.66);
        const floor = 15 + 45 * Math.exp(-v.delay / 30);
        const recallAt = gap => floor + 30 * Math.exp(-Math.pow(Math.log((gap + 1) / (bestGap + 1)), 2) / 2);
        const recall = recallAt(v.gap);
        return { recall, share: recall / (floor + 30) * 100, curve: [0, 1, 2, 3, 5, 7, 10, 14, 21, 28, 42].map(recallAt) };
      },
      chart: { output: 'curve', label: 'Remembered on test day for each review gap (days), at this test date', labels: () => ['0', '1', '2', '3', '5', '7', '10', '14', '21', '28', '42'] },
      goal: { output: 'share', atLeast: 95 },
      solution: { gap: 6 },
      predict: {
        prompt: 'With the test 35 days after the review, which review gap do you think works best?',
        options: ['The same day (0 days)', 'About a week', 'About a month'],
      },
      observe: 'Recall rises as the gap grows, peaks, then slides gradually. Move the test date out and the peak moves to a longer gap, but a smaller share of the delay: about 28% of a 1-week delay, about 13% of a 10-week one, in this toy model.',
      note: 'A made-up model shaped like the Cepeda [[ridgeline|temporal-ridgeline]], not fitted to any data. Real best gaps depend on the material and the learner.',
    },
  },
  glossary: {
    'driving-theory-test': { term: 'Driving-theory test', def: 'In the UK, the written stage of getting a car licence: multiple-choice questions plus a video test on spotting hazards. Learners must pass it before they can book the practical driving test.', source: { label: 'GOV.UK, Theory test: cars', url: 'https://www.gov.uk/driving-theory-test' } },
    utility: { term: 'Utility', def: 'In Dunlosky and colleagues’ review, a rating of how widely a study technique helps: across learners of different ages and abilities, different materials, different kinds of test, and real classrooms.', source: { label: 'Dunlosky et al. (2013), Improving Students’ Learning With Effective Learning Techniques', url: 'https://doi.org/10.1177/1529100612453266' } },
    massing: { term: 'Massing (massed practice)', def: 'Studying the same material in back-to-back sessions with no gap between them, as in cramming. Spacing is the alternative: the same sessions spread out over time.', source: { label: 'Cepeda et al. (2006), Distributed practice in verbal recall tasks', url: 'https://doi.org/10.1037/0033-2909.132.3.354' } },
    'test-delay': { term: 'Test delay', def: 'In spacing studies, the time between the review and the final test. Cepeda and colleagues found that the best gap before the review grew as this delay grew.', source: { label: 'Cepeda et al. (2008), Spacing Effects in Learning: A Temporal Ridgeline of Optimal Retention', url: 'https://doi.org/10.1111/j.1467-9280.2008.02209.x' } },
    'temporal-ridgeline': { term: 'Temporal ridgeline', def: 'Cepeda and colleagues’ name for how the best review gap shifts with the test delay: the peak of recall moves to longer gaps as the test moves further away, but to a smaller share of the delay.', source: { label: 'Cepeda et al. (2008), Spacing Effects in Learning: A Temporal Ridgeline of Optimal Retention', url: 'https://doi.org/10.1111/j.1467-9280.2008.02209.x' } },
    intrusion: { term: 'Intrusion', def: 'In memory research, a wrong answer carried over from somewhere else. In Butler and Roediger’s study, intrusions were wrong options (lures) from an earlier multiple-choice test given as answers on a later test.', source: { label: 'Butler & Roediger (2008), Feedback enhances the positive effects of multiple-choice testing', url: 'https://doi.org/10.3758/MC.36.3.604' } },
  },
  concepts: [
    {
      id: 'lst-retrieval',
      title: 'Pull it out, don’t pour it in',
      takeaway: 'Testing yourself beats rereading on a delayed test, even though rereading wins a quiz taken minutes later.',
      hook: 'Leah has just read the road-signs chapter for the fourth time this week. Every page looks familiar and she feels ready. Her friend Sam suggests closing the handbook and answering practice questions instead. That sounds slower and less pleasant. Is it worth it?',
      activity: { id: 'methods', placement: 'before-explain' },
      explain: [
        '**Retrieval practice** means pulling information out of memory, for example answering questions with the book closed. Rereading puts the same information in front of you again.',
        'In Roediger and Karpicke’s study, students who restudied did better on a test 5 minutes later. On tests 2 days and 1 week later, students who had tested themselves remembered substantially more.',
        'A major review rated practice testing **high** [[utility]], and rereading and highlighting **low** utility. It suggested testing in place of rereading.',
      ],
      analogy: 'Rereading is like studying a map of a route. Testing yourself is walking the route from memory. The walk is slower and you take wrong turns, but it is what you will have to do on the day.',
      sources: [
        { label: 'Roediger & Karpicke (2006), Test-Enhanced Learning', url: 'https://doi.org/10.1111/j.1467-9280.2006.01693.x' },
        { label: 'Dunlosky et al. (2013), Improving Students’ Learning With Effective Learning Techniques', url: 'https://doi.org/10.1177/1529100612453266' },
      ],
      example: {
        title: 'Swapping a reread for a self-test',
        steps: [
          { text: 'Leah’s old 30 minutes: read the road-signs chapter again, start to finish.' },
          { text: 'New 30 minutes: read the chapter once, in about 10 minutes, then close the handbook.' },
          { text: 'Spend the other 20 minutes answering practice questions on that chapter, then check every answer against the book.' },
          { text: 'Same time spent. The difference is that most of it goes on **pulling** answers out, not reading them in.' },
        ],
      },
      check: {
        prompt: 'Why might rereading win a quiz taken five minutes after studying, yet lose one taken a week later?',
        options: [
          { text: 'Its edge fades fast; retrieval’s benefit shows up on delayed tests.', correct: true, feedback: 'Right. Restudying won at 5 minutes in Roediger and Karpicke’s study, and testing won at 2 days and 1 week. The test that usually matters comes later.' },
          { text: 'The week-later quiz was simply harder, so the comparison tells us nothing.', misconception: 'A delayed test is just harder', feedback: 'Tempting, since a later test is harder for everyone. But both groups took the same delayed test. What differed was how they had studied, and the testing group did better.' },
          { text: 'Rereading only fails for people with weak memories.', misconception: 'It depends on talent', feedback: 'It can feel like a personal thing. But the review rated practice testing high utility because its benefits held across learners of different ages and abilities.' },
          { text: 'It wouldn’t: with enough extra readings, rereading wins at every delay.', misconception: 'More exposure always wins', feedback: 'More reading sounds like more learning. In the study, the restudy group read the material as many times as the other group took tests, and still remembered less a week later.' },
        ],
      },
      retry: {
        prompt: 'Sam says: “After rereading I feel like I know it, so I must know it.” What’s the best reply?',
        options: [
          { text: 'In one study, rereading raised confidence yet lost on a week-later test.', correct: true, feedback: 'Yes. Repeated studying made students more confident, yet the students who tested themselves remembered more on the delayed tests.' },
          { text: 'Feeling sure is a reliable sign the material has stuck for the test.', misconception: 'Fluency means learning', feedback: 'Familiar pages do feel like knowledge. But the confidence that rereading produced did not match how much students remembered a week later.' },
          { text: 'Confidence matters more than recall on test day anyway.', misconception: 'Confidence is what counts', feedback: 'Confidence helps you stay calm, but the test scores what you can recall. Rereading built confidence more than it built lasting recall.' },
          { text: 'He should keep rereading until the feeling gets even stronger.', misconception: 'More of the same fixes it', feedback: 'That chases the feeling, not the result. The review suggests replacing rereading with practice testing rather than doing more of it.' },
        ],
      },
      trails: [
        {
          id: 'rs-retrieval-other-techniques',
          q: 'Which other study techniques did that big review rate, and how did they do?',
          a: 'Dunlosky and colleagues rated ten techniques. **High** utility: practice testing and distributed practice (spacing). **Moderate**: elaborative interrogation, self-explanation and interleaved practice, held back mainly because the evidence was still limited. **Low**: summarization, highlighting, the keyword mnemonic, imagery for text learning and rereading.',
          sources: [{ label: 'Dunlosky et al. (2013), Improving Students’ Learning With Effective Learning Techniques', url: 'https://doi.org/10.1177/1529100612453266' }],
        },
        {
          id: 'rs-retrieval-classrooms',
          q: 'Does retrieval practice work in real classrooms, not just in the lab?',
          a: 'Mostly, yes. A systematic review by Agarwal, Nunes and Blunt coded 50 classroom experiments with over 5,000 students, and 57% of the 49 effects were medium or large. Benefits held across education levels, subjects and test formats. One caveat: only 6% of the experiments were run outside so-called WEIRD (Western, educated, industrialised, rich, democratic) countries.',
          sources: [{ label: 'Agarwal, Nunes & Blunt (2019 preprint), Retrieval practice consistently benefits student learning', url: 'https://doi.org/10.31234/osf.io/xe9kv' }],
        },
      ],
    },
    {
      id: 'lst-spacing',
      title: 'Space it out: the best gap depends on the test date',
      takeaway: 'Spaced reviews beat crammed ones. The best gap grows with how long you must remember, but shrinks as a share of that time.',
      hook: 'Leah learns the stopping-distances chapter in week one and will review it once. She could review it the same evening while it is fresh, or wait. Her test is about five weeks after that review. How long should she wait before reviewing?',
      explain: [
        '**Spacing** means spreading study sessions out instead of [[massing]] them together. A review of 317 experiments found that the gap between sessions and the time until the test work together: the best gap grew as the test moved further away.',
        'Cepeda and colleagues then taught facts to more than 1,350 people. At each [[test delay|test-delay]], a longer gap before the review first helped, then gradually hurt.',
        'As a share of the test delay, the best gap shrank: about 20 to 40% of a 1-week delay, but about 5 to 10% of a 1-year delay.',
      ],
      analogy: 'Watering a garden: a second watering ten minutes after the first mostly runs off, and waiting a month lets it dry out. Somewhere in between, the second watering does the most good.',
      visual: { panel: 1, caption: 'Reviews as stepping stones with widening gaps: spaced practice keeps the path lit far into the distance.' },
      sources: [
        { label: 'Cepeda et al. (2008), Spacing Effects in Learning: A Temporal Ridgeline of Optimal Retention', url: 'https://doi.org/10.1111/j.1467-9280.2008.02209.x' },
        { label: 'Cepeda et al. (2006), Distributed practice in verbal recall tasks', url: 'https://doi.org/10.1037/0033-2909.132.3.354' },
      ],
      example: {
        title: 'Leah’s one review, in a made-up model',
        steps: [
          { text: 'Leah’s test is about 35 days after her review. The question is how many days to leave between first learning the chapter and that review.' },
          { text: 'In this lesson’s made-up model, reviewing the same evening (a gap of 0 days) leaves her remembering about **34%** on test day.' },
          { text: 'A gap of about 5 or 6 days lifts that to about **59%**, the peak for a 35-day test delay in this model.' },
          { text: 'Waiting 4 weeks before the review slips back to about **39%**. Too early wastes the review; too late lets too much fade first.' },
        ],
      },
      activity: { id: 'ridge' },
      check: {
        prompt: 'A student’s exam is one year after a review. Roughly what review gap does Cepeda’s study point to?',
        options: [
          { text: 'About 5 to 10% of the year: roughly 18 to 36 days.', correct: true, feedback: 'Right. For a 1-year test delay, the best gap was about 5 to 10% of it. Longer than for a short test in days, but a smaller share.' },
          { text: 'The same evening, while everything is still fresh.', misconception: 'A fresh review is best', feedback: 'Reviewing while it is fresh feels efficient. But a gap that is too short wastes the review: at every test delay, a longer gap first increased final performance.' },
          { text: 'About 20 to 40% of the year: roughly 2½ to 5 months.', misconception: 'The best share is fixed', feedback: 'That range is real, but it was for a 1-week test delay. As the delay grew, the best gap shrank as a share, to about 5 to 10% at one year.' },
          { text: 'It hardly matters when, as long as the review happens at some point before the exam.', misconception: 'Timing does not matter', feedback: 'Any review beats none, which makes this tempting. But performance rose and then fell as the gap changed, so timing made a real difference.' },
        ],
      },
      retry: {
        prompt: 'Sam has a quiz one week after his review. Compared with Leah’s five-week wait, his best review gap should be:',
        options: [
          { text: 'Shorter in days, but a bigger share of his test delay.', correct: true, feedback: 'Yes. The best gap grows with the test delay, so his is shorter in days. But for a 1-week delay it was about 20 to 40% of the delay, a larger share.' },
          { text: 'Exactly the same number of days as Leah’s.', misconception: 'One best gap for everything', feedback: 'A single magic gap would be convenient. But the best gap increased as the test delay increased, so a nearer test calls for a shorter gap.' },
          { text: 'Longer in days, because a test that comes sooner needs more spacing.', misconception: 'Reversing the direction', feedback: 'It sounds like a sooner test needs extra care. The findings run the other way: the best gap got longer as the test moved further away.' },
          { text: 'Zero days, because spacing only helps for tests far away.', misconception: 'Spacing only matters long term', feedback: 'Spacing can seem like a long-haul trick. But even at a 1-week test delay, the best gap was about 20 to 40% of it, not zero.' },
        ],
      },
      trails: [
        {
          id: 'rs-spacing-ebbinghaus',
          q: 'Who first measured how fast we forget?',
          a: 'Hermann Ebbinghaus, in work published in 1885. He memorised lists of nonsense syllables, testing only himself, and measured memory as *savings*: how much less time relearning a list took than learning it the first time. In 2015 Murre and Dros repeated his method and got a forgetting curve similar to his original data.',
          sources: [{ label: 'Murre & Dros (2015), Replication and Analysis of Ebbinghaus’ Forgetting Curve', url: 'https://doi.org/10.1371/journal.pone.0120644' }],
        },
        {
          id: 'rs-spacing-expanding',
          q: 'Should each review gap be longer than the one before?',
          a: 'Not necessarily. Karpicke and Roediger compared expanding gaps between practice tests with equal gaps. Expanding gaps did better 10 minutes after learning, but equal gaps did better 2 days later. What mattered most was delaying the *first* test so recall took more effort; expanding the later gaps had little effect on long-term retention.',
          sources: [{ label: 'Karpicke & Roediger (2007), Expanding retrieval practice promotes short-term retention', url: 'https://doi.org/10.1037/0278-7393.33.4.704' }],
        },
      ],
    },
    {
      id: 'lst-fluency',
      title: 'Why the better method feels worse',
      takeaway: 'Feeling fluent is not the same as remembering later. Judge a study method by a delayed test, not by how it feels.',
      hook: 'Two weeks in, Leah’s self-tests feel awful. She blanks on half the sign questions, while rereading used to feel smooth. She is tempted to go back to the handbook. Is the struggle a sign the plan is failing?',
      explain: [
        'Rereading makes material feel familiar, and familiarity feels like knowing. In Roediger and Karpicke’s study, repeated studying raised students’ confidence, yet they remembered less a week later.',
        'Retrieval is slower and exposes gaps, but it is the method that wins on delayed tests. The blanks are useful: they show Leah exactly what to check and revisit.',
        'So the discomfort is not a sign of failure. Judge a method by how much is left a week later, not by how smooth it felt at the time.',
      ],
      analogy: 'A flattering shop mirror makes everyone look great, which feels nice but tells you little. A plain mirror is less pleasant and far more useful.',
      example: {
        title: 'Leah’s week three, 30 minutes a day',
        steps: [
          { text: 'Monday: self-test on this week’s chapter, check every answer, and note the misses.' },
          { text: 'Wednesday: a mixed quiz on chapters from earlier weeks, so older material gets a spaced review.' },
          { text: 'Friday: retest only the questions she missed, book closed first, then checking.' },
          { text: 'She judges progress by a quiz on older chapters, not by how smooth this week’s reading felt.' },
        ],
      },
      check: {
        prompt: 'Leah scores worse on today’s self-test than she felt after last week’s rereading. What does that most likely mean?',
        options: [
          { text: 'The test is showing gaps that rereading hid.', correct: true, feedback: 'Right. Rereading felt good without showing what she could recall. The self-test reveals the gaps, which tells her what to revisit.' },
          { text: 'Self-testing isn’t working for her, so she should go back to rereading the handbook.', misconception: 'Struggle means failure', feedback: 'A worse-feeling session is easy to read as a worse method. But the effortful method is the one that wins on delayed tests; how it feels is a poor guide.' },
          { text: 'She has reached the limit of what her memory can hold.', misconception: 'Memory has a fixed limit', feedback: 'Blanking can feel like being full up. More likely she is seeing honestly what she can recall now, which is exactly what a self-test is for.' },
          { text: 'Rereading was teaching her more; it just felt different.', misconception: 'Fluency means learning', feedback: 'It felt like more learning, which is the trap. In the study, rereading built confidence, but testing built more recall on delayed tests.' },
        ],
      },
      retry: {
        prompt: 'Which is the fairest way for Leah to compare two study methods?',
        options: [
          { text: 'Use each on a different chapter, then quiz both a week later.', correct: true, feedback: 'Yes. A delayed test measures what she will actually need on test day, which a feeling or an instant quiz cannot.' },
          { text: 'Pick whichever one feels easier and more familiar.', misconception: 'Ease means effectiveness', feedback: 'Easy feels efficient. But rereading felt easiest and did worse a week later. Ease is not the measure that matters.' },
          { text: 'Quiz herself five minutes after each session.', misconception: 'An instant quiz tells all', feedback: 'That seems like a quick, fair test. But rereading wins at five minutes and loses after days, so an instant quiz picks the wrong method.' },
          { text: 'Ask herself which one leaves her feeling most confident.', misconception: 'Confidence equals memory', feedback: 'Confidence feels like a good signal. In the study, rereading raised confidence while producing less recall a week later.' },
        ],
      },
      trails: [
        {
          id: 'rs-fluency-spacing-feels-worse',
          q: 'Does spacing feel worse too, even when it works better?',
          a: 'It can. Kornell and Bjork had people learn artists’ styles from paintings shown either in a block per artist (massed) or mixed with other artists’ paintings (spaced). Spacing led to better judgements about new paintings, yet participants rated massing as more effective, even after their own test results had shown the opposite.',
          sources: [{ label: 'Kornell & Bjork (2008), Learning concepts and categories: is spacing the “enemy of induction”?', url: 'https://doi.org/10.1111/j.1467-9280.2008.02127.x' }],
        },
        {
          id: 'rs-fluency-failed-attempts',
          q: 'If I can’t answer a question at all, is the attempt wasted?',
          a: 'Apparently not. Kornell, Hays and Bjork gave people questions they could not answer, such as made-up general-knowledge questions, then showed the answer. Trying first and failing led to better learning than reading the question and answer together. The authors suggest taking challenging tests, rather than avoiding errors, may be one key to effective learning.',
          sources: [{ label: 'Kornell, Hays & Bjork (2009), Unsuccessful retrieval attempts enhance subsequent learning', url: 'https://doi.org/10.1037/a0015729' }],
        },
      ],
    },
    {
      id: 'lst-limits',
      title: 'Check your answers: errors, feedback and limits',
      takeaway: 'Retrieval strengthens what you recall, right or wrong. Check your answers, expect effects to vary, and treat lab gaps as a guide.',
      hook: 'Leah finds a free quiz app. Each question offers four choices, but the app never shows the right answer. She takes it daily, and sometimes picks the same wrong option again. What could go wrong?',
      explain: [
        'Retrieval strengthens what you pull out, right or wrong. In one study, reading more wrong multiple-choice options led students to give those wrong answers on a later test.',
        '**Feedback** helps. Immediate or delayed feedback after a quiz raised correct answers and cut those wrong-answer [[intrusions|intrusion]], compared with no feedback.',
        'Effects also vary with materials, learners and test format. Lab gaps for facts are a guide, not a timetable, and results for complex problem solving are more debated.',
      ],
      analogy: 'Retrieval is like wearing a path across a field. Walk the wrong way often enough and that becomes the easy path, unless someone shows you the right one.',
      sources: [
        { label: 'Roediger & Marsh (2005), The Positive and Negative Consequences of Multiple-Choice Testing', url: 'https://doi.org/10.1037/0278-7393.31.5.1155' },
        { label: 'Butler & Roediger (2008), Feedback enhances the positive effects of multiple-choice testing', url: 'https://doi.org/10.3758/MC.36.3.604' },
      ],
      example: {
        title: 'Fixing Leah’s quiz habit',
        steps: [
          { text: 'Problem: the app never shows answers, so a wrong guess can get rehearsed.' },
          { text: 'Fix: after each question, check the handbook and write the correct answer next to any miss.' },
          { text: 'Retest the misses a few days later, so the corrected answer gets a spaced review too.' },
          { text: 'Keep the first read: she needs to understand a rule before quizzing on it helps. Testing replaces rereading after the first pass, not the first pass itself.' },
        ],
      },
      check: {
        prompt: 'Why can a quiz with no answer checking backfire?',
        options: [
          { text: 'Recalling a wrong answer can strengthen it.', correct: true, feedback: 'Right. Testing strengthens whatever you retrieve. Wrong options picked or read on a quiz later turned up as wrong answers, and feedback reduced that.' },
          { text: 'It can’t: any kind of testing is always better than rereading.', misconception: 'Testing is pure gain', feedback: 'Testing usually beats rereading, so this is tempting. But multiple-choice lures also led to false answers later. The benefit is real, not risk-free.' },
          { text: 'Without feedback, a quiz has no effect on memory at all.', misconception: 'No feedback means no effect', feedback: 'It is not that it does nothing. Roediger and Karpicke’s students got no feedback and still remembered more. The risk is that errors get strengthened too.' },
          { text: 'Multiple-choice questions are too easy to teach anything.', misconception: 'Recognition teaches nothing', feedback: 'They can feel too easy to count. Yet one study found a large positive testing effect from multiple choice; the problem was the wrong options.' },
        ],
      },
      retry: {
        prompt: 'Sam says retrieval practice will make him great at the practical driving test too. What’s the best response?',
        options: [
          { text: 'It helps recall facts; steering and judgement need practice behind the wheel with feedback.', correct: true, feedback: 'Yes. Most of this research is on remembering facts and texts. Building a skill like driving is the territory of focused practice with feedback.' },
          { text: 'True: it works the same way for every kind of learning.', misconception: 'One effect for everything', feedback: 'A strong finding invites big claims. But effects vary, and how far fact-recall results carry over to complex skills is still an open question.' },
          { text: 'No: retrieval practice only works for children in labs.', misconception: 'It only works in the lab', feedback: 'Lab studies dominate, so this sounds cautious. But the review rated practice testing high utility partly because it helped learners of many ages, even in real classes.' },
          { text: 'Only if he also highlights the handbook as he goes.', misconception: 'Highlighting adds a boost', feedback: 'Highlighting feels active. But the review rated it low utility: it does not consistently boost performance, alone or as an add-on.' },
        ],
      },
      trails: [
        {
          id: 'rs-limits-concept-maps',
          q: 'Does retrieval beat other active methods, like drawing concept maps?',
          a: 'In one widely cited study, Karpicke and Blunt found retrieval practice produced more learning from science texts than building concept maps, even on questions that required inferences and even when the final test was itself a concept map. Other researchers questioned the result on methodological grounds, so how far it extends to complex learning is still debated.',
          sources: [{ label: 'Karpicke & Blunt (2011), Retrieval Practice Produces More Learning than Elaborative Studying with Concept Mapping', url: 'https://doi.org/10.1126/science.1199327' }, { label: 'Mintzes et al. (2011), Comment on Karpicke & Blunt', url: 'https://doi.org/10.1126/science.1203698' }],
        },
        {
          id: 'rs-limits-no-guessing',
          q: 'Were the students who repeated wrong options just guessing?',
          a: 'It seems not. In Roediger and Marsh’s study, students were warned not to guess on the final test, yet wrong options from the earlier multiple-choice test still turned up as answers. The more wrong options they had read, the more this happened and the smaller the testing benefit. The authors warned that such tests may inadvertently create false knowledge.',
          sources: [{ label: 'Roediger & Marsh (2005), The Positive and Negative Consequences of Multiple-Choice Testing', url: 'https://doi.org/10.1037/0278-7393.31.5.1155' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, with no driving test. Priya is a nurse who must pass a dosage recertification exam in about a year. She has a binder of notes and a habit of skimming it before bed. The details are made up.',
    check: {
      prompt: 'Which plan fits the evidence best?',
      options: [
        { text: 'Self-test on the notes, check answers, and revisit each topic every few weeks.', correct: true, feedback: 'Yes. It combines retrieval, feedback and spacing, with gaps that suit a test a long way off.' },
        { text: 'Skim the whole binder every night for the final two weeks before the exam.', misconception: 'Cramming plus rereading', feedback: 'Last-minute skimming feels thorough. But it relies on rereading, rated low utility, and crams reviews into a block instead of spacing them.' },
        { text: 'Highlight the key lines so rereading goes faster.', misconception: 'Highlighting helps', feedback: 'It looks productive. But highlighting and rereading were both rated low utility; self-testing would do more with the same time.' },
        { text: 'Test herself once, the day after studying, then rest until the exam.', misconception: 'One early review is enough', feedback: 'A self-test is a good start. But one review a day later is a tiny gap for a year-long wait, and nothing follows it.' },
      ],
    },
    retry: {
      prompt: 'Priya reviews a topic 3 days after first studying it, and the exam is a year after that review. What do the ridgeline findings suggest?',
      options: [
        { text: 'That gap is probably too short; a gap of several weeks would likely do better.', correct: true, feedback: 'Right. Three days is under 1% of a year. For a 1-year test delay the best gap was about 5 to 10%, roughly three to five weeks.' },
        { text: 'Three days is the ideal gap for any test date.', misconception: 'One gap fits all', feedback: 'A fixed rule would be handy, but the best gap grew with the test delay. Three days suits a short wait far better than a year.' },
        { text: 'Any gap shorter than several months is too short for her.', misconception: 'Longer is always better', feedback: 'Longer gaps did help up to a point. But performance then gradually fell, and for a 1-year delay the best gap was about 5 to 10% of it.' },
        { text: 'The gap doesn’t matter, as long as she self-tests.', misconception: 'Retrieval makes timing irrelevant', feedback: 'Self-testing does help. But spacing is a separate effect: the timing of the review changed final performance on its own.' },
      ],
    },
  },
  recap: 'To make learning stick, pull information out instead of reading it in again, space reviews with a gap that suits how long you must remember, check your answers, and judge a method by a delayed test, not by how fluent it feels.',
};
