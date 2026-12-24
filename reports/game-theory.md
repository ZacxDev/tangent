# Game Theory: When Choices Depend on Other Choices

## The basic idea

Game theory models situations where what is best for you depends on what other decision-makers do—and they face the same problem. A “game” need not be playful: choosing a shared technology or negotiating a price can be strategic interactions.

Four ingredients make the model: **players** (decision-makers), **strategies** (plans; in a multi-step game, what to do at each turn), **payoffs** (how each player ranks outcomes), and rules about timing and information. Payoffs need not be money: safety, fairness, reputation, or helping others can matter. A model is only as useful as its account of who acts, what they know, and what they value.

A **best response** does best given what others do. A **Nash equilibrium** is a combination of strategies where no player can gain by changing their own strategy alone. Games may have several equilibria or require randomized (“mixed”) strategies. Nash’s theorem guarantees at least one equilibrium for finite games when randomization is allowed. This is a mathematical result about a model—not proof that people calculate perfectly or will choose a particular equilibrium. [Stanford Encyclopedia of Philosophy: Game Theory](https://plato.stanford.edu/entries/game-theory/) explains the framework and assumptions.

## A short history

Strategic reasoning predates the field. Modern foundations took shape in John von Neumann’s 1928 work and the 1944 book *Theory of Games and Economic Behavior*, coauthored with economist Oskar Morgenstern. John Nash’s 1950 work extended equilibrium analysis beyond zero-sum games. Nash, John Harsanyi, and Reinhard Selten shared the 1994 Economics Nobel for equilibrium analysis. In biology, Maynard Smith and Price’s 1973 work introduced evolutionary stability to model animal conflict. [Nobel Prize: 1994 award](https://www.nobelprize.org/prizes/economic-sciences/1994/summary/) · [Stanford Encyclopedia: Evolutionary Game Theory](https://plato.stanford.edu/entries/game-evolutionary/)

## Two classic patterns

**Prisoner’s dilemma:** Suppose two people each choose *cooperate* or *defect*. Give each the payoffs below, with the first number belonging to the row player:

| | Cooperate | Defect |
|---|---:|---:|
| **Cooperate** | 3, 3 | 0, 5 |
| **Defect** | 5, 0 | 1, 1 |

Defecting pays more whether the other cooperates or defects, so (defect, defect) is the one-shot equilibrium—even though both prefer (cooperate, cooperate). This is not a claim that people are selfish; it shows how individual incentives can block a mutually better result. Repeated interaction, monitoring, or changed incentives can alter the game. [Open Yale Courses, ECON 159 Lecture 1](https://oyc.yale.edu/economics/econ-159/lecture-1) introduces the dilemma and coordination.

**Coordination:** Two teams choosing software standards benefit from matching. If standards are equally good, there are two equilibria: all choose A or all choose B. Expectations, convention, or leadership can select between them. Even a better standard may be hard to reach if each fears adopting alone. [Open Yale Courses, Lecture 6](https://oyc.yale.edu/economics/econ-159/lecture-6) covers coordination and leadership.

## Where it helps—and what is debated / limits

Game theory analyzes competition, bargaining, auctions, voting, conflict, technology adoption, and cooperation in biology. It helps ask how rules, information, or enforcement change incentives. In evolutionary models, strategies can spread through learning or selection; organisms need not calculate consciously.

Predictions depend on modeling choices: who plays, feasible actions, beliefs, and preferences. People have limited attention, mistaken beliefs, social preferences, and unequal power; lab behavior can differ from equilibrium predictions. A theorem says what follows if assumptions hold; a behavioral prediction also needs evidence that those assumptions fit. [MIT OpenCourseWare, Static Games with Complete Information](https://ocw.mit.edu/courses/14-15-networks-spring-2022/mit14_15s22_lec13.pdf) offers an introduction to models and equilibrium.

## Misconceptions and broader connections

**Equilibrium does not mean best for everyone, fair, or morally desirable.** In the dilemma above, the equilibrium leaves both worse off than cooperation. Nor does “no one wants to change alone” mean no group could improve by changing together. Efficiency and fairness require separate criteria and, often, explicit values in the payoffs or rules.

Game theory connects **cooperation** to repeated relationships and enforcement; **incentives** to rewards and penalties; and **status** to signaling and bargaining power. Network position and outside options also shape power. **Power laws**—where a few people or nodes gain much more attention or connectivity—are not a general game-theory result; network growth models can produce them, while strategic choices may shape who becomes central. Related rabbit holes: [Cooperation](cooperation.md), [Status](status.md), [Power Laws](power-laws.md).
