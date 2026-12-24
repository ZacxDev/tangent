// Lesson: compound-interest. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['compound-interest'] = {
  title: 'Compound interest, through one $1,000 gift',
  minutes: 11,
  scenario: {
    name: 'Jordan’s $1,000',
    setup: 'Jordan, 25, is given $1,000 and puts it in a savings account paying a fixed 5% a year, planning to leave it alone. Along the way Jordan meets fees, [[inflation]] and a credit card. Jordan and the rates are made up; the arithmetic is real.',
  },
  interactives: {
    growth: {
      type: 'simulator',
      prompt: 'Find a rate and a number of years that make Jordan’s money grow to **at least 4 times** its start. Try the starting amount too.',
      note: 'Assumes a fixed rate compounded once a year, with no deposits, withdrawals, taxes or fees. Illustrative, not a forecast.',
      predict: {
        prompt: 'At 5%, $1,000 grows to about $1,629 in 10 years. Roughly what will it be after 30 years, three times as long?',
        options: ['About $2,900 (three times the 10-year gain)', 'About $4,300', 'About $8,000'],
      },
      inputs: [
        { id: 'start', label: 'Starting amount', min: 500, max: 5000, step: 500, value: 1000, format: 'money' },
        { id: 'rate', label: 'Yearly rate', min: 1, max: 10, step: 0.5, value: 5, format: 'percent', decimals: 1 },
        { id: 'years', label: 'Years left alone', min: 5, max: 40, step: 5, value: 10, format: 'years' },
      ],
      outputs: [
        { id: 'balance', label: 'Final balance', format: 'money' },
        { id: 'multiple', label: 'Growth multiple', format: 'x', decimals: 2, max: 10 },
        { id: 'simple', label: 'With simple interest instead', format: 'money' },
        { id: 'series', label: 'Balance every 5 years (see chart)', format: 'money' },
      ],
      compute: ({ start, rate, years }) => {
        const factor = 1 + rate / 100;
        const series = [];
        for (let year = 0; year <= years; year += 5) series.push(start * Math.pow(factor, year));
        const balance = start * Math.pow(factor, years);
        return { balance, multiple: balance / start, simple: start * (1 + (rate / 100) * years), series };
      },
      chart: {
        output: 'series',
        label: 'Balance every 5 years',
        labels: ({ years }) => {
          const labels = [];
          for (let year = 0; year <= years; year += 5) labels.push(`Yr ${year}`);
          return labels;
        },
      },
      goal: { output: 'multiple', atLeast: 4 },
      solution: { years: 30 },
      observe: 'Tripling the time more than tripled the gain: about $629 after 10 years, about $3,322 after 30. Each year’s growth lands on a bigger balance, so the last bars climb fastest. And the starting amount never changed the multiple: only rate and time did.',
    },
    drags: {
      type: 'simulator',
      prompt: 'Jordan’s $1,000 at 5% for 30 years. Find the yearly fee that costs Jordan **at least $1,000** of the final balance. Then try the inflation slider.',
      note: 'Models a fee as lowering the 5% rate (a 1% fee leaves 4%), compounded yearly. Inflation is a steady assumed rate. A scenario, not a forecast.',
      predict: {
        prompt: 'A 1% yearly fee sounds tiny. Over 30 years, roughly how much of Jordan’s final balance would it cost?',
        options: ['About $10', 'About $300', 'About $1,000'],
      },
      inputs: [
        { id: 'fee', label: 'Yearly fee', min: 0, max: 2, step: 0.25, value: 0, format: 'percent', decimals: 2 },
        { id: 'inflation', label: 'Yearly inflation (assumed)', min: 0, max: 4, step: 0.5, value: 0, format: 'percent', decimals: 1 },
      ],
      outputs: [
        { id: 'nominal', label: 'Balance after 30 years', format: 'money' },
        { id: 'lost', label: 'Lost to fees (vs no fee)', format: 'money' },
        { id: 'real', label: 'What it buys, in today’s money', format: 'money' },
      ],
      compute: ({ fee, inflation }) => {
        const nominal = 1000 * Math.pow(1 + 0.05 - fee / 100, 30);
        return {
          nominal,
          lost: 1000 * Math.pow(1.05, 30) - nominal,
          real: nominal / Math.pow(1 + inflation / 100, 30),
        };
      },
      goal: { output: 'lost', atLeast: 1000 },
      solution: { fee: 1 },
      observe: 'A 1% fee leaves Jordan with about $3,243 instead of $4,322: over $1,000 less, more than the whole starting gift. The fee shrinks the balance that earns future growth, so the lost growth compounds too. With no fee and 2.5% inflation, $4,322 buys about what $2,060 buys today.',
    },
  },
  glossary: {
    inflation: { term: 'Inflation', def: 'A general upward movement of prices. It reduces what a fixed amount of money can buy, so a balance can grow while its buying power shrinks.', source: { label: 'Investor.gov, What is risk?', url: 'https://www.investor.gov/introduction-investing/investing-basics/what-risk' } },
    'managed-fund': { term: 'Managed fund', def: 'A fund that pools money from many investors and invests it in stocks, bonds or other assets, with the holdings managed by a professional investment adviser. A mutual fund is a common example.', source: { label: 'Investor.gov, Mutual funds', url: 'https://www.investor.gov/introduction-investing/investing-basics/investment-products/mutual-funds-and-exchange-traded-1' } },
    'annual-percentage-yield': { term: 'Annual percentage yield (APY)', def: 'A percentage rate showing the total interest an account pays over a year, based on both the interest rate and how often it compounds. US rules set how banks must calculate it.', source: { label: 'eCFR, Regulation DD (Truth in Savings), § 1030.2', url: 'https://www.ecfr.gov/current/title-12/chapter-X/part-1030/section-1030.2' } },
    'present-bias': { term: 'Present bias', def: 'A tendency to put a premium on immediate rewards and discount future ones, which can lead people to save less than they themselves would like.', source: { label: 'CFPB (2020), Evidence-Based Strategies to Build Emergency Savings', url: 'https://files.consumerfinance.gov/f/documents/cfpb_evidence-based-strategies-build-emergency-savings_report_2020-07.pdf' } },
  },
  concepts: [
    {
      id: 'ci-growth-on-growth',
      title: 'Interest on interest',
      takeaway: 'Compound interest is growth on the original amount and on interest already added. It magnifies any repeated percentage change, on savings or on debt.',
      hook: 'Jordan’s statement after year one shows $1,050. After year two it shows $1,102.50. The rate was 5% both years, so why did the second year add $52.50 instead of $50?',
      explain: [
        'With **simple interest**, each year’s interest is worked out on the original $1,000 only: $50, every year.',
        'With **compound interest**, interest is added to the balance, and next year’s interest is calculated on that bigger balance. Growth applies to the original amount *and* the interest already added.',
        'The principle is neutral arithmetic. It magnifies any repeated percentage change: savings can grow this way, and so can unpaid debt.',
      ],
      analogy: 'Think of a snowball rolling downhill. It picks up snow in proportion to its size, so the bigger it gets, the more each turn adds.',
      visual: { panel: 1, caption: 'One starting coin branching into more: each new piece builds on what has already been added.' },
      sources: [{ label: 'CFPB: How does compound interest work?', url: 'https://www.consumerfinance.gov/ask-cfpb/how-does-compound-interest-work-en-1683/' }],
      example: {
        title: 'Two years, both ways',
        steps: [
          { text: '**Year 1, either method:** 5% of $1,000 is $50. Balance: $1,050.' },
          { text: '**Year 2, simple:** still 5% of the original $1,000, so another $50. Balance: **$1,100**.' },
          { text: '**Year 2, compound:** 5% of $1,050 is $52.50. Balance: **$1,102.50**. The extra $2.50 is interest earned on last year’s interest.' },
          { text: 'Small at first. But the gap widens every year, because the compound balance being multiplied keeps getting bigger.' },
        ],
      },
      check: {
        prompt: 'Why did Jordan’s second year earn $52.50, not $50?',
        options: [
          { text: 'The first year’s $50 was added to the balance, so 5% now applied to $1,050.', correct: true, feedback: 'Right. The rate didn’t change; the base did. The same percentage applied to a bigger balance gives a bigger amount.' },
          { text: 'The bank quietly raised the rate a little in year two, as a reward for loyalty.', misconception: 'Compounding means a rising rate', feedback: 'The rate stayed at 5%. What grew was the balance it applied to: $1,050 instead of $1,000.' },
          { text: 'Compound interest adds a fixed extra $2.50 on top of the $50 every year.', misconception: 'Compounding is a fixed bonus', feedback: 'There’s no fixed bonus. The extra is 5% of the interest already added, so it grows each year as interest piles up.' },
          { text: 'Compounding guarantees money grows faster, whatever the rate is.', misconception: 'Compounding guarantees growth', feedback: 'Compounding is arithmetic, not a guarantee. It magnifies whatever rate applies, and a negative return or an unpaid debt compounds too.' },
        ],
      },
      retry: {
        prompt: 'A hypothetical $1,000 credit-card debt at 20% a year, compounded yearly for simplicity, with no payments. What is owed after two years?',
        options: [
          { text: '$1,440: the second year’s 20% is charged on $1,200, not $1,000.', correct: true, feedback: 'Exactly. Year one adds $200; year two adds 20% of $1,200, which is $240. Interest is being charged on earlier interest.' },
          { text: '$1,400: 20% of $1,000, twice.', misconception: 'Simple-interest thinking', feedback: 'That treats it as simple interest. Once the first $200 is added, the second year’s 20% applies to $1,200, giving $240.' },
          { text: 'Less than $1,400, because compounding only helps savers.', misconception: 'Compounding only helps you', feedback: 'Compounding works on any balance. On a debt it works against you: unpaid interest gets charged interest too.' },
          { text: '$1,200: interest is only ever charged on the original amount once.', misconception: 'Interest is a one-off charge', feedback: 'Interest keeps being charged each period while the debt is unpaid, and with compounding it’s charged on the growing balance.' },
        ],
      },
      trails: [
        {
          id: 'ci-growth-rule-72',
          q: 'Is there a quick way to estimate how long money takes to double?',
          a: 'Yes, the **Rule of 72**: divide 72 by the yearly rate. Investor.gov’s example is 9%, which doubles money about every 8 years. At Jordan’s 5% it gives about 14.4 years; the exact figure is a little over 14. It’s an estimate, and it assumes the rate holds.',
          sources: [{ label: 'Investor.gov, What is compound interest?', url: 'https://www.investor.gov/additional-resources/information/youth/teachers-classroom-resources/what-compound-interest' }],
        },
        {
          id: 'ci-growth-einstein',
          q: 'Did Einstein really call compound interest the eighth wonder of the world?',
          a: 'There’s no good evidence he did. Quote Investigator traced the line to an unattributed 1925 savings-and-loan advertisement in the *Cleveland Plain Dealer*, and found Einstein’s name attached to it only in 1988. Princeton’s *Ultimate Quotable Einstein* lists it under “Probably Not By Einstein”.',
          sources: [{ label: 'Quote Investigator, The Eighth Wonder of the World Is Compound Interest', url: 'https://quoteinvestigator.com/2019/09/09/interest/' }],
        },
      ],
    },
    {
      id: 'ci-rate-time',
      title: 'Time does the heavy lifting',
      takeaway: 'Compound growth multiplies the start by the same factor every period, so time and rate drive the result; the starting amount only scales it.',
      hook: 'Jordan wonders: “If I leave this alone until I’m 55, what will it be worth?” That’s 30 years. Make a guess, then work it out with the sliders.',
      activity: { id: 'growth', placement: 'before-explain' },
      explain: [
        'Under the hood, the balance is the start multiplied by 1 plus the rate, once for every year. At 5% for 30 years that’s $1,000 times 1.05, thirty times over: **$4,321.94**.',
        'Because the multiplying repeats, **time** and **rate** drive the result, while the start only scales it. More years or a higher positive rate magnify growth, and starting earlier, when feasible, gives compounding longer.',
        'At the same quoted rate, compounding more often helps slightly. Monthly compounding gives about **$4,467.74** over the same 30 years.',
      ],
      visual: { panel: 2, caption: 'After many rounds, one coin has branched into a vast spread. Later rounds add the most because they build on everything before.' },
      sources: [{ label: 'CFPB: How does compound interest work?', url: 'https://www.consumerfinance.gov/ask-cfpb/how-does-compound-interest-work-en-1683/' }],
      example: {
        title: 'Jordan’s 30 years, decade by decade',
        steps: [
          { text: 'After 10 years: about **$1,629**. The first decade added $629.' },
          { text: 'After 20 years: about **$2,653**. The second decade added about $1,024.' },
          { text: 'After 30 years: about **$4,322**. The third decade added about $1,669, more than the first two decades put together.' },
          { text: 'Same 5%, same start, no new deposits. Each decade added more because it started from a bigger balance.' },
        ],
      },
      check: {
        prompt: 'A friend puts in the same $1,000 at 5% but leaves it only 20 years, not 30. Roughly how much less does she end with than Jordan?',
        options: [
          { text: 'About $1,670 less: the missing decade is the one that adds the most.', correct: true, feedback: 'Right: about $2,653 against $4,322. A third less time costs far more than a third of the gain, because the last decade grows from the biggest balance.' },
          { text: 'About $1,100 less: a third less time means a third less gain.', misconception: 'Growth is proportional to time', feedback: 'That would be true for simple interest. With compounding, later years add more than earlier ones, so losing the last decade costs about $1,670.' },
          { text: 'Nothing: the same rate always gives the same final amount.', misconception: 'Only the rate matters', feedback: 'Rate is half the story. Time sets how many times the 5% gets multiplied in: 20 times versus 30 is a big difference.' },
          { text: 'It depends mostly on her starting amount, not on how many years she waits.', misconception: 'The start matters most', feedback: 'Her start is the same $1,000. In the simulator, the start only scaled the result; the growth multiple came from rate and time.' },
        ],
      },
      retry: {
        prompt: 'Which change, on its own, would raise the growth multiple on Jordan’s savings?',
        options: [
          { text: 'Leaving it longer, or earning a higher positive rate.', correct: true, feedback: 'Yes. The multiple depends on rate and time. Either one means more growth applied to an ever-bigger base.' },
          { text: 'Starting with $2,000 instead of $1,000.', misconception: 'A bigger start raises the multiple', feedback: 'A bigger start gives a bigger balance, but the same multiple: $2,000 also grows about 4.3 times in 30 years at 5%. You saw this with the start slider.' },
          { text: 'Switching from monthly to yearly compounding at the same quoted rate.', misconception: 'Less frequent compounding is better', feedback: 'It’s the other way round. At the same quoted rate, more frequent compounding adds interest to the base sooner, giving slightly more.' },
          { text: 'Taking out the interest each year and spending it.', misconception: 'Withdrawals don’t affect compounding', feedback: 'Taking the interest out stops the base from growing, which turns it back into simple interest: $50 a year, every year.' },
        ],
      },
      trails: [
        {
          id: 'ci-rate-which-rate',
          q: 'What rate is realistic to plug into a calculator like this?',
          a: 'There’s no single right number, so it’s worth trying several. Investors generally seek higher returns for taking more risk, so a higher assumed rate usually means a less certain one. Nebraska’s banking regulator notes the S&P 500 averaged nearly 10% a year before inflation in recent years, while warning that past performance is no guarantee.',
          sources: [{ label: 'Investor.gov, What is risk?', url: 'https://www.investor.gov/introduction-investing/investing-basics/what-risk' }, { label: 'Nebraska Dept. of Banking and Finance, The Rule of 72', url: 'https://makecentsmakesense.nebraska.gov/node/806' }],
        },
        {
          id: 'ci-rate-daily',
          q: 'Does daily compounding beat monthly compounding by much?',
          a: 'Not by much at ordinary rates. Jordan’s $1,000 at 5% for 30 years grows to about $4,468 compounded monthly and about $4,481 compounded daily, a difference of roughly $13. The CFPB lists compounding more often as one way to grow savings faster, alongside a higher rate and adding to the principal.',
          sources: [{ label: 'CFPB, How does compound interest work?', url: 'https://www.consumerfinance.gov/ask-cfpb/how-does-compound-interest-work-en-1683/' }],
        },
      ],
    },
    {
      id: 'ci-drags',
      title: 'Fees and inflation compound too',
      takeaway: 'Fees shrink the balance that earns future growth, so their cost compounds. Inflation changes what a future dollar buys, so compare growth after inflation.',
      hook: 'Jordan’s bank suggests moving the money into a [[managed fund]] at the same 5%, with a 1% yearly fee. “It’s only 1%,” says the adviser. Before you decide, test it.',
      activity: { id: 'drags', placement: 'before-explain' },
      explain: [
        'Fees work in the opposite direction. They shrink the balance that earns future returns, so the lost growth compounds too. In an SEC example, $100,000 at 4% for 20 years ends near $208,000 with a 0.25% fee, but about $179,000 with a 1% fee.',
        '**Inflation** changes what a future dollar can buy. A rough real growth rate is 1 plus the nominal rate, divided by 1 plus inflation, minus 1.',
        'Read rates carefully: an **[[annual percentage yield]]** already includes compounding, so don’t adjust it again.',
      ],
      sources: [
        { label: 'SEC: How Fees and Expenses Affect Your Investment Portfolio', url: 'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/updated' },
        { label: 'BLS CPI Inflation Calculator', url: 'https://www.bls.gov/data/inflation_calculator.htm' },
      ],
      example: {
        title: 'Jordan’s 30 years, with the drags',
        steps: [
          { text: '**No fee:** $1,000 grows to about **$4,322**.' },
          { text: '**A 1% fee**, modelled as a 4% net rate: about **$3,243**. The fee cost over $1,000, more than the whole original gift.' },
          { text: '**Inflation** at an assumed 2.5% a year: the no-fee $4,322 would buy about what **$2,060** buys today.' },
          { text: 'In this scenario Jordan still gains in real terms, but much less than the headline number suggests.' },
        ],
      },
      check: {
        prompt: 'Why did a 1% yearly fee cost Jordan over $1,000, not just 1% of the money?',
        options: [
          { text: 'Each year’s fee shrinks the balance that earns future growth, so the lost growth compounds.', correct: true, feedback: 'Right. Compounding works on the fee as well: every dollar taken out stops growing, along with all the growth it would have earned.' },
          { text: 'It shouldn’t have: a 1% fee on $1,000 is $10, charged once.', misconception: 'Fees are one-off', feedback: 'The fee is charged every year on the whole balance, for 30 years. And each year’s fee also removes all the future growth that money would have earned.' },
          { text: 'There must be hidden charges on top of the 1% that the adviser didn’t mention.', misconception: 'A big cost needs a hidden cause', feedback: 'The model used nothing but the 1% a year. The cost is large because the fee compounds, not because of anything hidden.' },
          { text: 'Fees only add up like this for huge balances like $100,000.', misconception: 'Fees don’t matter on small amounts', feedback: 'The effect is proportional. On $1,000 the fee cost over $1,000; on $100,000 the same fee would cost about 100 times as much.' },
        ],
      },
      retry: {
        prompt: 'In 30 years Jordan’s balance reads $4,322. Prices rose at an assumed 2.5% a year. What can that money buy?',
        options: [
          { text: 'About what $2,060 buys today: more than $1,000, far less than $4,322.', correct: true, feedback: 'Yes. The balance grew faster than prices, so buying power rose, but by much less than the nominal figure suggests.' },
          { text: 'Exactly what $4,322 buys today, since a dollar is a dollar.', misconception: 'Ignoring inflation', feedback: 'A dollar in 30 years buys less if prices rise. Compare growth after inflation, not just the number on the statement.' },
          { text: 'Less than $1,000 buys today, because inflation always wipes out growth.', misconception: 'Inflation always beats growth', feedback: 'Not in this scenario: 5% growth outpaced 2.5% inflation, so buying power roughly doubled. Whether growth beats inflation depends on both rates.' },
          { text: 'It mostly depends on whether the account compounded monthly.', misconception: 'Compounding frequency dominates', feedback: 'Frequency makes a small difference. Here inflation roughly halves what the balance buys, which matters far more.' },
        ],
      },
      trails: [
        {
          id: 'ci-drags-expense-ratio',
          q: 'What is an expense ratio?',
          a: 'The percentage of a fund’s average net assets used each year to pay its operating expenses, such as management fees. You’ll find it in the fee table of the fund’s prospectus. Because it’s taken every year, its cost compounds like the 1% fee in Jordan’s example.',
          sources: [{ label: 'Investor.gov, Expense ratio', url: 'https://www.investor.gov/introduction-investing/investing-basics/glossary/expense-ratio' }],
        },
        {
          id: 'ci-drags-cpi',
          q: 'How is inflation actually measured?',
          a: 'In the US, a widely used measure is the Consumer Price Index from the Bureau of Labor Statistics. It tracks the average change over time in the prices urban consumers pay for a fixed basket of goods and services.',
          sources: [{ label: 'US Bureau of Labor Statistics, Consumer Price Index', url: 'https://www.bls.gov/cpi/' }],
        },
      ],
    },
    {
      id: 'ci-not-a-promise',
      title: 'Arithmetic, not a promise',
      takeaway: 'Real returns vary and the balance follows the product of actual returns. Debt compounds the same way. A projection shows what follows if its assumptions hold.',
      hook: 'A friend tells Jordan about a fund: “It went up 20% last year and down 20% this year. So on average, I’ve lost nothing.”',
      predict: {
        prompt: 'Quick guess (no score): starting from $1,000, what’s left after +20% and then −20%?',
        options: ['$1,000', '$960', '$1,040'],
        reveal: '**$960.** Up 20% makes $1,200. Down 20% of $1,200 is $240, leaving $960. The average of the two changes is zero, but the balance follows the *product* of the returns.',
      },
      explain: [
        'Real returns vary from period to period, and the balance follows the product of the actual returns. A fixed-rate calculation shows what follows **if** its assumptions hold. It isn’t a promise, and compounding can’t remove risk.',
        'Debt is the mirror image. Some credit-card issuers add interest daily to the prior balance, so later interest includes earlier interest. Whether a debt shrinks depends on rates and fees versus the size and timing of payments.',
        'Exponential growth is also hard to feel. [[Present bias|present-bias]] can make a benefit today loom larger than a distant one: a common pattern, not a personal failing.',
      ],
      sources: [
        { label: 'Investor.gov: What Is Risk?', url: 'https://www.investor.gov/introduction-investing/investing-basics/what-risk' },
        { label: 'CFPB: Daily periodic rate on a credit card', url: 'https://www.consumerfinance.gov/ask-cfpb/what-is-a-daily-periodic-rate-on-a-credit-card-en-46/' },
        { label: 'CFPB: Evidence-Based Strategies to Build Emergency Savings', url: 'https://files.consumerfinance.gov/f/documents/cfpb_evidence-based-strategies-build-emergency-savings_report_2020-07.pdf' },
      ],
      example: {
        title: 'Questions to ask any growth calculator',
        steps: [
          { text: '**What rate, and is it guaranteed?** A projected rate is an assumption, not a promised return.' },
          { text: '**How often does it compound, and is the rate a yield?** A yield already includes compounding.' },
          { text: '**Fees, taxes, deposits, withdrawals?** The basic formula assumes none of them.' },
          { text: '**Inflation?** A nominal total isn’t buying power. The formula answers what follows if its assumptions hold, not what will happen or what you should do.' },
        ],
      },
      check: {
        prompt: 'A fund goes up 20% one year and down 20% the next. Why doesn’t $1,000 end up back at $1,000?',
        options: [
          { text: 'The −20% applies to the bigger $1,200, so $1,000 ends at $960.', correct: true, feedback: 'Right. $1,000 × 1.2 × 0.8 = $960. An average return of zero can still leave you with less, which is why volatility matters.' },
          { text: 'It does: the average return is zero, so nothing is lost.', misconception: 'The average return is the actual growth', feedback: 'The average of +20% and −20% is zero, but balances multiply. 1.2 × 0.8 is 0.96, so $1,000 becomes $960.' },
          { text: 'Fees must have been charged along the way, since maths alone can’t lose money.', misconception: 'A loss must mean fees', feedback: 'No fees are needed: $1,000 × 1.2 × 0.8 = $960. The loss comes purely from how returns multiply.' },
          { text: 'Losses always count double when returns compound.', misconception: 'Losses count double', feedback: 'Nothing counts double. The −20% simply applies to a larger base, $1,200, so it removes more dollars than the gain added.' },
        ],
      },
      retry: {
        prompt: 'Jordan carries a credit-card balance. Interest is added daily, and Jordan pays only a small minimum each month. What decides whether the debt shrinks?',
        options: [
          { text: 'Whether the payments outpace the interest and fees being added, given their timing.', correct: true, feedback: 'Yes. It’s a race between what’s added and what’s paid. If interest and fees outpace the payments, the balance can grow despite them.' },
          { text: 'Any payment shrinks a debt, however small it is.', misconception: 'Any payment reduces the debt', feedback: 'Not if more is added than paid. When interest and fees exceed the payment, the balance can grow while you’re paying.' },
          { text: 'Nothing: compounding only affects savings, so the debt stays flat.', misconception: 'Compounding only applies to savings', feedback: 'Compounding is neutral arithmetic. With daily interest added to the prior balance, later interest includes earlier interest on debt too.' },
          { text: 'Only the starting balance matters, not the interest rate.', misconception: 'The rate doesn’t matter', feedback: 'The rate decides how fast interest is added, which is half of the race against the payments.' },
        ],
      },
      trails: [
        {
          id: 'ci-promise-diversify',
          q: 'Can spreading money across investments reduce the risk?',
          a: 'It can. Diversification means spreading money among different investments to reduce risk: “don’t put all your eggs in one basket”. Conditions that hurt one kind of asset may help another, so people diversify in the hope that gains in one make up for losses in another. That’s a hope, not a guarantee.',
          sources: [{ label: 'Investor.gov, Asset allocation and diversification', url: 'https://www.investor.gov/introduction-investing/getting-started/asset-allocation' }],
        },
        {
          id: 'ci-promise-commitment',
          q: 'How can someone work around present bias when saving?',
          a: 'One approach is a commitment device that restricts future choices. A CFPB evidence review describes a bank in the Philippines that offered an account blocking withdrawals until a chosen date or amount was reached. 28% of people offered it signed up, and demand was higher among those measured as present biased.',
          sources: [{ label: 'CFPB (2020), Evidence-Based Strategies to Build Emergency Savings', url: 'https://files.consumerfinance.gov/f/documents/cfpb_evidence-based-strategies-build-emergency-savings_report_2020-07.pdf' }],
        },
        {
          id: 'ci-promise-apr-apy',
          q: 'What’s the difference between APR and APY?',
          a: 'APR is for borrowing: a loan’s interest rate plus certain fees, as a yearly rate. APY is for savings: the total interest an account pays over a year, including the effect of compounding. So compare APRs with APRs and APYs with APYs.',
          sources: [{ label: 'CFPB, Interest rate versus APR', url: 'https://www.consumerfinance.gov/ask-cfpb/what-is-the-difference-between-a-loans-interest-rate-and-its-apr-en-733/' }, { label: 'eCFR, Regulation DD (Truth in Savings), § 1030.2', url: 'https://www.ecfr.gov/current/title-12/chapter-X/part-1030/section-1030.2' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new person and a new choice. Marcus is comparing savings accounts for a lump sum he’ll leave alone for 30 years.',
    check: {
      prompt: 'Account A pays 5% compounded yearly. Account B pays the same 5% quoted rate, compounded monthly. Same fees, no deposits. Which ends higher after 30 years?',
      options: [
        { text: 'B, slightly: monthly interest starts earning sooner.', correct: true, feedback: 'Right. On $1,000, that’s about $4,468 against $4,322. Same quoted rate, slightly more growth.' },
        { text: 'A: fewer compounding periods means less gets lost along the way.', misconception: 'Less frequent compounding is better', feedback: 'Nothing is lost by compounding often. Monthly compounding adds interest to the base sooner, so B ends slightly higher.' },
        { text: 'B, and by a lot: monthly compounding roughly doubles the result.', misconception: 'Frequency has a huge effect', feedback: 'The difference is small: about $4,468 against $4,322 on $1,000. Rate and time matter far more than frequency.' },
        { text: 'Neither: the same 5% means exactly the same result.', misconception: 'Same quoted rate means same outcome', feedback: 'The quoted rate is the same, but B adds interest twelve times a year, so its balance grows slightly faster.' },
      ],
    },
    retry: {
      prompt: 'Account C advertises a 5% annual percentage yield (APY). How should Marcus compare it with Account A, which pays 5% compounded yearly?',
      options: [
        { text: 'Same: an APY already includes compounding, so C grows 5% a year, like A.', correct: true, feedback: 'Yes. A yield is the yearly growth after compounding. A’s yearly compounding also gives exactly 5% a year, so they match.' },
        { text: 'Apply monthly compounding to C’s 5% to find its true growth.', misconception: 'Double-counting compounding', feedback: 'That would count compounding twice and overstate growth. An APY already reflects it.' },
        { text: 'C must beat B, because an APY is always higher than a quoted rate.', misconception: 'APY is always the bigger number', feedback: 'C’s 5% APY is actually a little less than B’s, whose monthly compounding works out slightly above 5% a year.' },
        { text: 'APY and quoted rate are just two names for the same thing, so nothing to compare.', misconception: 'APY equals the quoted rate', feedback: 'They match only when interest is added once a year. With more frequent compounding, the yield is higher than the quoted rate.' },
      ],
    },
  },
  recap: 'Compound interest is growth on growth: time and rate drive it, fees and inflation compound against it, debt compounds the same way, and any projection only shows what follows if its assumptions hold.',
};
