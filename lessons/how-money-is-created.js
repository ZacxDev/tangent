// Lesson: how-money-is-created. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['how-money-is-created'] = {
  title: 'How money is created, by following one loan',
  minutes: 11,
  scenario: {
    name: 'Alex’s £100 loan',
    setup: 'Alex runs a weekend market stall and asks Northgate Bank for a £100 loan to buy a new awning. We’ll follow that £100 from the moment it appears. Alex and Northgate are made up; the mechanics follow the UK system as the Bank of England describes it.',
  },
  interactives: {
    follow: {
      type: 'stepper',
      prompt: 'Follow Alex’s £100. Choose what happens next and watch both balance sheets. Reach **two** different endings.',
      note: 'Simplified: one loan, no interest or fees, and only the balance-sheet lines that change are shown.',
      predict: {
        prompt: 'When Alex repays £10 of the loan, what happens to the amount of money?',
        options: ['It grows', 'It shrinks by £10', 'No change: the bank just keeps the £10'],
      },
      start: 'start',
      minEndings: 2,
      nodes: {
        start: {
          text: 'Northgate has just made the loan. **Northgate** owns a £100 loan to Alex and owes Alex a £100 deposit. **Alex** has a £100 deposit and owes Northgate £100. What does Alex do first?',
          choices: [
            { label: 'Pay £60 to the awning maker, who banks elsewhere', to: 'pay' },
            { label: 'Repay £10 of the loan straight away', to: 'repayEarly' },
          ],
        },
        pay: {
          text: 'Alex’s deposit drops to £40. The awning maker’s bank credits it a £60 deposit. To settle, Northgate sends £60 of **[[reserves]]** to that bank. Deposits in total: still £100, just in two places. Alex still owes £100.',
          choices: [
            { label: 'Alex repays £10 of the loan', to: 'repayAfter' },
            { label: 'Alex leaves things as they are', to: 'circulate' },
          ],
        },
        repayAfter: { text: 'Alex’s deposit: £30. Loan: £90. Both shrank by £10. Repaying principal **removed** that £10 of deposit money: the reverse of how it was created.' },
        circulate: { text: 'The £100 created by the loan keeps circulating as deposits, £40 with Alex and £60 with the awning maker, while Alex still owes the full £100.' },
        repayEarly: { text: 'Loan: £90. Alex’s deposit: £90. Both shrank by £10. Northgate’s balance sheet got smaller, and £10 of money disappeared.' },
      },
      observe: 'Lending created a loan and a deposit together. Spending moved the deposit, with reserves settling between the banks. Repaying shrank the loan and the deposit together. The money appeared, and disappeared, with the debt.',
    },
    kinds: {
      type: 'sorter',
      prompt: 'Sort each item in Alex’s world: central-bank money, or commercial-bank money?',
      note: 'A UK-style picture. Names and arrangements differ by country.',
      buckets: [
        { id: 'central', label: 'Central-bank money' },
        { id: 'commercial', label: 'Commercial-bank money (deposits)' },
      ],
      items: [
        { id: 'note', text: 'A £20 note in Alex’s wallet', bucket: 'central', why: 'Cash held by the public is central-bank money.' },
        { id: 'account', text: 'The £40 left in Alex’s Northgate account', bucket: 'commercial', why: 'A bank deposit is owed by a commercial bank: it’s Northgate that owes Alex.' },
        { id: 'reserves', text: 'Northgate’s account at the central bank, used to settle with other banks', bucket: 'central', why: 'Those are reserves: central-bank money held by banks to settle payments between them.' },
        { id: 'maker', text: 'The awning maker’s £60 deposit at its own bank', bucket: 'commercial', why: 'Another deposit, owed by the awning maker’s bank to the awning maker.' },
        { id: 'qe', text: 'New reserves the central bank creates when it buys bonds', bucket: 'central', why: 'Central banks create reserves through lending or buying assets. Banks hold them; households don’t.' },
      ],
      observe: 'Households hold cash and deposits. Banks hold reserves and use them to settle with each other. Reserves aren’t money that banks lend out to households.',
    },
  },
  glossary: {
    'liability': { term: 'Liability', def: 'Something a person or organisation owes to someone else. A bank deposit is a liability of the bank: a record of how much the bank owes its customer.', source: { label: 'Bank of England, Money creation in the modern economy (2014)', url: 'https://www.bankofengland.co.uk/quarterly-bulletin/2014/q1/money-creation-in-the-modern-economy' } },
    'reserves': { term: 'Reserves', def: 'Electronic central-bank money that commercial banks hold in their accounts at the central bank. Banks use it to make payments to each other; households don’t have reserves accounts.', source: { label: 'Bank of England, Money creation in the modern economy (2014)', url: 'https://www.bankofengland.co.uk/quarterly-bulletin/2014/q1/money-creation-in-the-modern-economy' } },
    'asset': { term: 'Asset', def: 'Something a person or organisation owns or is owed, such as reserves, bonds, or a loan someone must repay. A balance sheet lists assets against liabilities; assets minus liabilities is net worth.', source: { label: 'OpenStax, Principles of Economics 3e, 27.3 The Role of Banks', url: 'https://openstax.org/books/principles-economics-3e/pages/27-3-the-role-of-banks' } },
    'bond': { term: 'Bond', def: 'A financial contract in which a borrower, such as a government or a company, agrees to repay the amount it borrowed plus interest over a set period.', source: { label: 'OpenStax, Principles of Economics 3e, 17.1 How Businesses Raise Financial Capital', url: 'https://openstax.org/books/principles-economics-3e/pages/17-1-how-businesses-raise-financial-capital' } },
    'policy-rate': { term: 'Policy rate', def: 'The interest rate a central bank pays on money banks hold with it and charges on its loans to them. In the UK it is Bank Rate, and it steers other loan and savings rates.', source: { label: 'Bank of England, Interest rates and Bank Rate', url: 'https://www.bankofengland.co.uk/monetary-policy/the-interest-rate-bank-rate' } },
  },
  concepts: [
    {
      id: 'mc-loan-deposit',
      title: 'A loan creates a deposit',
      takeaway: 'Money includes cash and bank deposits. When a bank makes a loan, it normally creates a new deposit alongside it, rather than passing on a saver’s money.',
      hook: 'Northgate approves Alex’s loan, and £100 appears in Alex’s account. No cash moved. Nobody at the bank opened a vault.',
      predict: {
        prompt: 'Quick guess (no score): where did that £100 come from?',
        options: ['Another customer’s savings, passed along', 'It was created as a new deposit, alongside the loan', 'The central bank printed it for Northgate'],
        reveal: 'In today’s system, making the loan **created** a new deposit. Before the loan, neither the loan nor the deposit existed, and no saver’s account went down by £100.',
      },
      explain: [
        'In modern economies, **money** includes cash and spendable bank deposits. A deposit is a number the bank owes its customer, and it’s what people mostly spend.',
        'When a bank makes a loan, it normally credits the borrower’s account, creating a new deposit alongside the loan. It isn’t simply passing on a saver’s deposit.',
        'The textbook “money multiplier”, in which banks lend out a fixed multiple of the central-bank money they hold, is not a mechanical description of how this works.',
      ],
      analogy: 'Think of two IOUs written at once: Alex promises to repay Northgate, and Northgate promises Alex £100 on demand. Northgate’s promise is the money Alex can spend.',
      visual: { panel: 1, caption: 'A bank sends a loan agreement and a new deposit to a household together: two linked claims created at the same moment.' },
      sources: [{ label: 'Bank of England, Money creation in the modern economy', url: 'https://www.bankofengland.co.uk/quarterly-bulletin/2014/q1/money-creation-in-the-modern-economy' }],
      example: {
        title: 'Alex’s £100 on two balance sheets',
        steps: [
          { text: '**Before the loan:** no loan and no new deposit. Neither exists yet.' },
          { text: '**Northgate** gains an [[asset]], the £100 loan Alex owes it, and a [[liability]], the £100 deposit it owes Alex.' },
          { text: '**Alex** gains an asset, a £100 deposit, and a liability, £100 owed to Northgate.' },
          { text: 'Four entries, all created at once. The deposit is brand-new money that Alex can spend.' },
        ],
      },
      check: {
        prompt: 'Where did the £100 in Alex’s account come from?',
        options: [
          { text: 'Northgate created it as a brand-new deposit at the moment it made the loan.', correct: true, feedback: 'Right. Making the loan created the deposit. Northgate gained a loan asset and a matching deposit liability, all at once.' },
          { text: 'From another customer’s savings, which Northgate passed on to Alex as a loan.', misconception: 'Banks only relend savers’ deposits', feedback: 'That’s the common picture, but no saver’s balance went down. The loan created a new deposit alongside it.' },
          { text: 'From the central bank, which printed £100 of new cash and handed it to Northgate.', misconception: 'The central bank funds each loan', feedback: 'No cash was printed and the central bank wasn’t involved in this loan. Northgate credited Alex’s account, creating a deposit.' },
          { text: 'From reserves: Northgate lent out ten times what it held at the central bank.', misconception: 'The mechanical money multiplier', feedback: 'The money multiplier isn’t a mechanical description of lending. Banks don’t lend out reserves to households; the loan created a deposit.' },
        ],
      },
      retry: {
        prompt: 'Why is “banks just lend out money that savers deposited” an incomplete description?',
        options: [
          { text: 'It misses that making a loan can itself create a new deposit.', correct: true, feedback: 'Exactly. Lending commonly creates a matching deposit. Banks still face real limits, which come up shortly.' },
          { text: 'It’s complete: a bank has to collect a deposit before it can make any loan.', misconception: 'Deposits must come first', feedback: 'Alex’s loan didn’t wait for a saver. Crediting Alex’s account created the deposit at the same moment as the loan.' },
          { text: 'Because banks really lend out banknotes from their vaults, not deposits.', misconception: 'Loans are paid in cash', feedback: 'Most loans are paid by crediting an account, as with Alex. The new deposit is the money, no banknotes needed.' },
          { text: 'Because banks can create as many deposits as they like, with no limits at all.', misconception: 'Banks can create money without limit', feedback: 'Lending can create deposits, but banks face real limits: demand for credit, risk, capital, liquidity, supervision and law. More on that soon.' },
        ],
      },
      trails: [
        {
          id: 'mc-loan-deposit-savers',
          q: 'If loans create deposits, why do banks still compete for savers’ money?',
          a: 'Because new deposits rarely stay put. Borrowers spend them, the money usually lands at another bank, and the lending bank has to settle by handing over reserves. So banks try to attract or keep deposits, often by offering better savings rates, so they can keep lending without running down their reserves.',
          sources: [{ label: 'Bank of England, Money creation in the modern economy (2014)', url: 'https://www.bankofengland.co.uk/quarterly-bulletin/2014/q1/money-creation-in-the-modern-economy' }],
        },
        {
          id: 'mc-loan-deposit-protected',
          q: 'Is money in a UK bank account protected if the bank fails?',
          a: 'Up to a limit. The Financial Services Compensation Scheme (FSCS) protects eligible deposits up to £120,000 per person, per firm; the limit rose to that level in December 2025. Money above the limit at a single firm isn’t covered.',
          sources: [{ label: 'FSCS, Check your money is protected', url: 'https://www.fscs.org.uk/check/check-your-money-is-protected/' }],
        },
      ],
    },
    {
      id: 'mc-spend-repay',
      title: 'Spending moves money; repaying removes it',
      takeaway: 'Spending moves deposits between people and banks, with reserves settling between banks. Repaying principal shrinks the loan and the deposit together.',
      hook: 'Alex pays the awning maker, who banks somewhere else. Later Alex repays some of the loan. What happens to the £100 each time? Follow it yourself.',
      activity: { id: 'follow', placement: 'before-explain' },
      explain: [
        'Spending **moves** deposits. When Alex pays a customer of another bank, that bank credits a new deposit, and the two banks settle using **reserves**: money that banks hold at the central bank.',
        'Repaying principal **shrinks** money. The loan and the deposit used to repay it both fall, so the money the loan created disappears as the debt is paid down.',
        'Each repayment of principal is the reverse of a new loan.',
      ],
      sources: [{ label: 'Bank of England, How is money created?', url: 'https://www.bankofengland.co.uk/explainers/how-is-money-created' }],
      example: {
        title: 'The awning payment, step by step',
        steps: [
          { text: 'Alex pays £60. Alex’s deposit at Northgate falls from £100 to £40.' },
          { text: 'The awning maker’s bank credits the awning maker with a £60 deposit.' },
          { text: 'Northgate now owes that bank £60, so it transfers £60 of reserves to settle. Households never hold these reserves.' },
          { text: 'Total deposits are still £100, now at two banks. Alex still owes £100, until repayments shrink both.' },
        ],
      },
      check: {
        prompt: 'Alex repays £10 of loan principal from the account. What happens?',
        options: [
          { text: 'The loan and Alex’s deposit both fall by £10, so £10 of money disappears.', correct: true, feedback: 'Right. Repayment does the reverse of lending: both sides of the balance sheets shrink, and that money is gone.' },
          { text: 'Northgate collects £10 of cash that it can now lend out again to another customer.', misconception: 'Repayments fund new loans', feedback: 'Northgate doesn’t need collected money to lend, since lending creates deposits. The repayment shrinks both sides of its balance sheet.' },
          { text: 'Nothing happens to the amount of money: the £10 just moves from Alex to the bank.', misconception: 'Repayment is just a transfer', feedback: 'It isn’t like paying a shop. The deposit used to repay and the loan both shrink, so that £10 of money stops existing.' },
          { text: 'The £10 travels on to the central bank, which receives it and cancels it there.', misconception: 'The central bank handles repayments', feedback: 'The central bank isn’t involved. The repayment happens entirely on Northgate’s and Alex’s balance sheets.' },
        ],
      },
      retry: {
        prompt: 'Alex pays £60 to an awning maker who banks elsewhere. What moves between the two banks?',
        options: [
          { text: 'Reserves, to settle the payment; the awning maker gets a new deposit.', correct: true, feedback: 'Yes. The awning maker’s bank credits a deposit, and Northgate settles with that bank using reserves.' },
          { text: 'Alex’s actual deposit, carried over from Northgate to the other bank.', misconception: 'Deposits are objects that travel', feedback: 'A deposit is something a bank owes its customer. Alex’s shrinks, a new one appears at the other bank, and reserves settle the difference.' },
          { text: 'Nothing moves between the banks; the other bank just creates the £60 itself.', misconception: 'No settlement is needed', feedback: 'The other bank credits a deposit, but it’s owed something in return. Northgate settles by transferring reserves.' },
          { text: 'Sixty pounds of banknotes, driven across town to the other bank in a van.', misconception: 'Payments move as cash', feedback: 'Bank payments don’t need banknotes. Banks settle with each other electronically, using reserves held at the central bank.' },
        ],
      },
      trails: [
        {
          id: 'mc-spend-repay-rtgs',
          q: 'How do UK banks actually move reserves between each other?',
          a: 'Through the Bank of England’s Real-Time Gross Settlement (RTGS) service, an accounting system that holds banks’ sterling balances at the Bank. Payments settle there in central-bank money. High-value CHAPS payments are settled one by one, in real time, and can’t be reversed: over £344 billion a working day on average in 2024.',
          sources: [{ label: 'Bank of England, A brief introduction to RTGS and CHAPS', url: 'https://www.bankofengland.co.uk/payments/a-brief-introduction-to-the-real-time-gross-settlement-system-and-chaps' }],
        },
        {
          id: 'mc-spend-repay-credit-card',
          q: 'Does paying off a credit card bill destroy money too?',
          a: 'Yes, by the same logic. Each card purchase is new lending that creates a deposit for the shop. When you pay the bill in full from your account, your bank reduces your deposit by that amount, and the money the purchases created disappears. The Bank of England uses exactly this example.',
          sources: [{ label: 'Bank of England, Money creation in the modern economy (2014)', url: 'https://www.bankofengland.co.uk/quarterly-bulletin/2014/q1/money-creation-in-the-modern-economy' }],
        },
      ],
    },
    {
      id: 'mc-money-not-wealth',
      title: 'Money isn’t wealth, and lending has limits',
      takeaway: 'Lending creates money, not wealth: a new deposit comes with an equal debt. Banks face real limits from demand, risk, capital, liquidity, supervision and law.',
      hook: 'Alex’s friend says: “So banks can conjure money out of thin air? Then why not lend everyone a million and make us all rich?”',
      explain: [
        'Look at Alex right after the loan: a £100 deposit, and £100 owed. Lending created **money**, not **wealth**. Alex has a spendable claim and an equal debt, but no new awning, meal or skill.',
        'Real wealth depends on goods, services and productive capacity. New deposits don’t guarantee that any of it gets made.',
        'Banks can’t create deposits without limit, safely or profitably. Lending depends on demand for credit, expected returns and risk, plus capital, liquidity, supervision and law. Bad loans bring defaults and losses.',
      ],
      visual: { panel: 2, caption: 'Two balances: a loan weighed against new money, and new money weighed against homes and people. A deposit is matched by a debt; it doesn’t make the real things.' },
      sources: [{ label: 'Bank of England, Money creation in the modern economy', url: 'https://www.bankofengland.co.uk/quarterly-bulletin/2014/q1/money-creation-in-the-modern-economy' }],
      example: {
        title: 'Alex’s net position',
        steps: [
          { text: '**Alex’s assets:** a £100 deposit. **Alex’s liabilities:** £100 owed to Northgate.' },
          { text: '£100 minus £100 is **£0**. Alex’s net worth didn’t change when the loan was made.' },
          { text: 'Alex ends up better off only if the awning, once bought, helps the stall earn more than the loan costs.' },
          { text: 'A million each would create deposits and matching debts, not, by itself, more goods. Many loans couldn’t be repaid, and banks would take the losses.' },
        ],
      },
      check: {
        prompt: 'Why doesn’t the loan make Alex £100 richer?',
        options: [
          { text: 'The new £100 deposit is matched by the £100 debt Alex now owes Northgate.', correct: true, feedback: 'Right. Alex gained a financial asset and an equal debt. Money was created; net wealth wasn’t.' },
          { text: 'It does: Alex now has £100 more to spend, so Alex is £100 wealthier than before.', misconception: 'Money is the same as wealth', feedback: 'Alex can spend more, but also owes £100. Count both sides and Alex’s net worth is unchanged.' },
          { text: 'Because Northgate holds on to the £100 until the loan has been fully repaid.', misconception: 'The new deposit isn’t usable', feedback: 'Alex can spend the deposit straight away, as with the awning. It’s the matching debt that cancels the gain.' },
          { text: 'Because bank-created money is fake, and shops won’t really accept it.', misconception: 'Bank money isn’t real money', feedback: 'Deposits are spendable money; the awning maker happily accepted one. The point is that a debt comes with it.' },
        ],
      },
      retry: {
        prompt: 'What’s the best reason banks don’t simply lend without limit?',
        options: [
          { text: 'Lending depends on demand and risk, and is limited by capital, liquidity, supervision and law.', correct: true, feedback: 'Yes. Creating a deposit is easy; lending safely and profitably isn’t. Bad loans bring defaults and losses.' },
          { text: 'They would quickly run out of savers’ deposits to lend out.', misconception: 'Banks only relend savings', feedback: 'Lending creates new deposits rather than using up savers’ ones. The limits come from demand, risk, capital, liquidity, supervision and law.' },
          { text: 'A fixed money multiplier caps every bank at ten times its reserves.', misconception: 'The mechanical money multiplier', feedback: 'The money multiplier isn’t a mechanical description of lending. Policy doesn’t set a fixed number of loans per pound of reserves.' },
          { text: 'Nothing stops them: banks can create unlimited money without any risk.', misconception: 'Money creation is unlimited and riskless', feedback: '“Banks create deposits” doesn’t mean “without limit”. Bad lending brings defaults and losses, and rules constrain lending.' },
        ],
      },
      trails: [
        {
          id: 'mc-money-not-wealth-capital',
          q: 'What is bank capital, and why does it limit lending?',
          a: 'Capital is a bank’s own cushion against unexpected losses, built up from retained profits or by issuing new shares. Regulators require banks to hold capital as a percentage of their assets, such as loans, and riskier assets need more. So a bank can’t keep lending without enough capital behind it.',
          sources: [{ label: 'Bank of England, What is capital?', url: 'https://www.bankofengland.co.uk/explainers/what-is-capital' }],
        },
        {
          id: 'mc-money-not-wealth-spread',
          q: 'How does a bank make a profit from lending?',
          a: 'From the *spread*: it charges a higher interest rate on loans than it pays on deposits and its other borrowing. That gap has to cover its running costs before there is any profit. To lend more, a bank usually has to cut its loan rates, which squeezes the spread.',
          sources: [{ label: 'Bank of England, Money creation in the modern economy (2014)', url: 'https://www.bankofengland.co.uk/quarterly-bulletin/2014/q1/money-creation-in-the-modern-economy' }],
        },
      ],
    },
    {
      id: 'mc-central-bank',
      title: 'Reserves, rates and governments',
      takeaway: 'Central banks create reserves, which banks use to settle with each other, and steer mainly through the price and availability of credit. A deficit isn’t automatically money printing.',
      hook: 'On the news: “The central bank creates billions in new reserves.” Alex wonders whether some of that will land in the stall’s bank account.',
      explain: [
        '**Central-bank money** is cash held by the public plus **reserves** held by banks. Banks use reserves to settle with each other; households hold deposits, not reserves. Reserves aren’t lent directly to households.',
        'Central banks steer mainly through the **price** and availability of credit: [[policy rates|policy-rate]], and sometimes buying or selling assets. That affects borrowing costs, spending and inflation. It doesn’t fix a number of loans per pound of reserves.',
        'Government spending, taxes and borrowing affect deposits too, but a deficit isn’t automatically “money printing”. Rules differ by country.',
      ],
      sources: [
        { label: 'ECB, What is money?', url: 'https://www.ecb.europa.eu/ecb-and-you/explainers/tell-me-more/html/what_is_money.en.html' },
        { label: 'Bank of England, Quantitative easing', url: 'https://www.bankofengland.co.uk/monetary-policy/quantitative-easing' },
        { label: 'Federal Reserve, Interest on Reserve Balances', url: 'https://www.federalreserve.gov/monetarypolicy/reserve-balances.htm' },
        { label: 'IMF, Fiscal Policy: Taking and Giving Away', url: 'https://www.imf.org/external/Pubs/FT/fandd/basics/pdf/horton_fiscal-policy.pdf' },
      ],
      example: {
        title: 'When the central bank buys bonds (quantitative easing)',
        steps: [
          { text: 'The central bank buys a [[bond]] and pays with newly created **reserves**, credited to a bank.' },
          { text: 'If the seller is a non-bank, say a pension fund, its bank also credits it a new **deposit**.' },
          { text: 'Alex’s account doesn’t change. Any effect on later lending and spending is indirect, and varies with sellers, portfolios, credit demand and conditions.' },
          { text: 'Now sort the kinds of money in Alex’s world.' },
        ],
      },
      activity: { id: 'kinds' },
      check: {
        prompt: 'The central bank creates new reserves. Does Alex automatically get more spendable money?',
        options: [
          { text: 'No: reserves stay with banks and the central bank; households hold deposits.', correct: true, feedback: 'Right. Reserves circulate among banks and the central bank. Alex’s balance changes only through other transactions.' },
          { text: 'Yes: new reserves are shared out into everyone’s current account straight away.', misconception: 'Reserves are household money', feedback: 'Households don’t hold reserves. They stay in banks’ accounts at the central bank, used to settle payments between banks.' },
          { text: 'Yes: banks must lend a fixed multiple of new reserves to customers like Alex.', misconception: 'The mechanical money multiplier', feedback: 'There’s no fixed number of loans per pound of reserves. Lending depends on demand, risk and rules, and policy works through the price of credit.' },
          { text: 'No, because reserves are just an accounting fiction with no effects at all.', misconception: 'Reserves don’t matter', feedback: 'Reserves are real central-bank money that settles payments between banks. Changing them can affect conditions, just indirectly.' },
        ],
      },
      retry: {
        prompt: 'How does a central bank mainly influence how much banks like Northgate lend?',
        options: [
          { text: 'Through the price of credit: policy rates, and sometimes buying or selling assets.', correct: true, feedback: 'Yes. Rates affect borrowing costs, spending and inflation, while banks and borrowers still make the lending decisions.' },
          { text: 'By setting how many loans each bank may make per pound of reserves it holds.', misconception: 'A fixed ratio of loans to reserves', feedback: 'Policy doesn’t set a fixed number of loans per pound of reserves. It works mainly through the price and availability of credit.' },
          { text: 'By approving or rejecting each individual loan, including Alex’s awning loan.', misconception: 'The central bank decides every loan', feedback: 'Banks and borrowers make individual lending decisions, within rules and constraints. The central bank shapes the conditions.' },
          { text: 'It can’t influence lending at all: interest rates don’t affect borrowing.', misconception: 'Rates have no effect', feedback: 'Policy rates affect borrowing costs, which affects spending and inflation. That’s the main channel.' },
        ],
      },
      trails: [
        {
          id: 'mc-central-bank-qe',
          q: 'Why did the Bank of England start quantitative easing?',
          a: 'It began in March 2009, during the global financial crisis, when Bank Rate was already very low and couldn’t usefully be cut further. Buying mainly government bonds (gilts) pushed their prices up and their yields down, which fed through to lower rates on things like mortgages. In total it bought £895 billion of bonds.',
          sources: [{ label: 'Bank of England, Quantitative easing', url: 'https://www.bankofengland.co.uk/monetary-policy/quantitative-easing' }],
        },
        {
          id: 'mc-central-bank-government',
          q: 'Can a central bank simply lend money to its own government?',
          a: 'Rules differ by country. In the euro area, Article 123 of the EU Treaty bars the central bank from directly financing government spending, including buying government bonds when they are first sold. When the ECB buys government bonds from investors instead, it uses safeguards, such as limits and waiting periods, so the purchases don’t amount to the same thing.',
          sources: [{ label: 'ECB, Monetary policy in the euro area: scope, principles and limits (2016)', url: 'https://www.ecb.europa.eu/press/key/date/2016/html/sp160623.en.html' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new claim to test, far from Alex’s stall: a viral post about government budgets.',
    check: {
      prompt: 'A post says: “The government ran a deficit this year, so it just printed money.” What’s the most accurate response?',
      options: [
        { text: 'Not necessarily: budgets affect deposits, but a deficit isn’t automatically printing.', correct: true, feedback: 'Right. Government payments add deposits and taxes and bond sales affect balances, but budgets and central-bank operations are distinct.' },
        { text: 'Correct: every pound of a deficit is new cash printed by the central bank.', misconception: 'A deficit is money printing', feedback: 'A deficit is not automatically money printing. Governments borrow, and laws on borrowing directly from a central bank vary by country.' },
        { text: 'Correct, and prices must now rise by exactly the amount of money printed.', misconception: 'Money totals mechanically set prices', feedback: 'A money total alone can’t tell you who gets purchasing power, what it buys, or what happens to prices.' },
        { text: 'Irrelevant: government budgets have no effect on deposits or interest rates.', misconception: 'Fiscal policy has no monetary effects', feedback: 'Government payments can add deposits, taxes and bond sales affect balances, and fiscal choices affect demand, inflation and rates.' },
      ],
    },
    retry: {
      prompt: 'A video explains money creation using only the US system, then says “this is how money works everywhere.” What’s the problem?',
      options: [
        { text: 'Currencies, bank rules and central banks differ, so details may not transfer.', correct: true, feedback: 'Yes. The Bank of England and the ECB describe a similar broad mechanism, but countries differ in rules, reserves, fiscal set-ups and mandates.' },
        { text: 'None: every modern banking system works identically, down to the last detail.', misconception: 'All systems are identical', feedback: 'Countries differ in currency, bank rules, reserve arrangements, fiscal set-ups and central-bank mandates. An explanation should name its system.' },
        { text: 'Only the US creates money by bank lending; everywhere else, governments print it.', misconception: 'Only one country works this way', feedback: 'The Bank of England and the ECB also describe deposits created by lending. The mechanism is broadly shared; details differ.' },
        { text: 'Money creation can’t be explained at all, because every country is different.', misconception: 'Differences make it unexplainable', feedback: 'That over-corrects. The core mechanism is widely shared. The point is to name the system and check which details transfer.' },
      ],
    },
  },
  recap: 'When a bank lends it creates a deposit alongside the loan; spending moves that money and repaying removes it, it is money rather than wealth, banks face real limits, and central banks steer through reserves and the price of credit, not a fixed multiplier.',
};
