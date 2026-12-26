# 5. UX principles: making things people can use

## In short

- Start every screen with a sentence: **who** is here, **what** they came to do, **what** could stop them. Design that, then decorate it.
- Match the picture already in the visitor's head. Use familiar words, places and controls unless you have a strong reason not to.
- One main action per screen. Cut or postpone choices; never hide the common ones.
- Big, near targets are quick to hit. Aim for 44 by 44 px on touch; 24 by 24 px is the floor.
- React within about 0.1 s of every tap. Show progress after about 1 s. Past 10 s, show how far along it is and let people leave.
- Say price, conditions and consequences before the commitment, not after.
- Make undo easy. Ask "are you sure?" only when undo is impossible.
- Refuse tricks: hidden costs, shame buttons, fake urgency, pre-ticked boxes, hard cancellation.
- Watch five people of one kind attempt real tasks. Fix what you see, then watch five more.
- The famous "laws" are tools for thinking. None of them picks the layout for you.

## The problem

Imagine a small ferry company with this home page:

> **Island life, reimagined.**
> Discover · Experiences · Connect · More
> [Begin your journey] [Learn more]

It is handsome. A parent on the quay, phone in one hand and a child in the other, wants one thing: *when is the next boat, and can we still get on it?* The page does not answer. "Begin your journey" might be a timetable, a shop or a video. They tap it, wait, see nothing change, and tap again.

Nothing here is ugly. It fails because the designer pictured a brochure and the visitor pictured a timetable. **User experience (UX)** is how well the thing fits the person's purpose, knowledge and situation. **User interface (UI)** is the part they see and touch. This chapter is about the first.

People do judge the look quickly. Research on first impressions reports that appeal is formed in a fraction of a second, and that pages which are visually simple *and* look typical of their kind tend to be liked more. But the same field warns that attractive interfaces are often *judged* easier to use, whether or not they are. So beauty buys patience, and it can hide faults. Never accept "it looks great" as evidence that it works.

## 1. Mental models

A **mental model** is the explanation a person carries of how something works. It is built from every other site, shop and machine they have used, and it is usually incomplete. You see it only when it is broken: they expect the logo to go home, the basket to be top right, a cross to close without saving.

There are three pictures to keep apart:

```
How it is built          What the screen says      What the person believes
(database, services) --> (words, layout, order) --> (guess about what happens)
        you know this         you control this          you must find this out
```

The commonest mistake is letting the left picture leak into the middle. A ferry database has *sailings*, *legs* and *fare classes*. The passenger has "the 7.20 to Skarra, two adults, one bike".

**Before:** `Create booking > Select leg > Assign fare class > Allocate ancillary`
**After:** `Where to? > Which boat? > Who is coming? > Pay`

How to find the model without a research budget:

1. Ask three people, "How would you do this today, without our site?" Write down their verbs and nouns.
2. Read support emails. The words in the question are your labels.
3. Look at three products the audience already uses. Note what sits in the same place in all of them. That is a convention, and departing from it costs learning.

You may break a convention when the gain repeats. A video editor used eight hours a day can teach a new gesture. A booking page used twice a year cannot. This is why the project rule is *familiar bones, distinctive surface*: spend novelty on type, image, proportion and one memorable moment, and leave navigation, search, basket and forms alone.

## 2. Ten questions to ask of any screen

A **heuristic** is a rule of thumb for finding likely faults without testing. Jakob Nielsen's ten, published in the 1990s, are the best known set. They come from expert analysis, not from experiments on your product. Here is the same ground as questions, in our own words.

| Ask | Typical failure | Repair |
|---|---|---|
| Can I tell what is happening now? | Button pressed, nothing changes | "Saving", then "Saved at 14:02" |
| Does it speak my language? | "Entity not provisioned" | "We are still setting up your account" |
| Can I get out? | Dialog with no way to close; Back loses the form | Cancel, Escape, Back and undo all work |
| Does the same thing look and act the same? | "Basket", "Cart" and "Bag" on one site | One word, one place, one look |
| Does it stop mistakes before they happen? | Return date may be before departure | Offer only possible dates |
| Must I remember, or can I see? | "Enter the code from step 1" | Show it again beside the field |
| Is there a quick way for frequent users? | Same five steps on every reorder | "Book the same again" |
| Does everything here earn its place? | Six badges beside one price | Remove what does not help the decision |
| If it fails, do I know what to do? | "Error 422" | "That boat is full. The 8.05 has space." |
| Is help where the question arises? | A 40-item FAQ | One sentence beside the field |

Use it like this: take one task, walk through it, and for each screen write down each "no". Rate each finding: **blocks** the task, **slows** it, or **annoys**. Fix in that order. Two people working separately find more than two people working together, because they do not anchor on each other.

This finds many faults, and also false alarms. It does not replace watching people.

## 3. Choice and effort

Three findings from psychology are quoted in nearly every design talk. All are useful, and all are stretched too far.

### Hick's law: more choices take longer

When people choose between *equally likely, already known* options, decision time grows with the logarithm of their number:

```
time = a + b × log2(n + 1)

 n =  4   log2(5)  = 2.3
 n =  8   log2(9)  = 3.2
 n = 16   log2(17) = 4.1
```

Read the curve carefully. Doubling the options from 8 to 16 did not double the time. It added one step. So this law does **not** say "never show more than five items", and it does not support splitting one clear menu of 16 into four menus of 4, because that adds screens as well as choices.

It also describes a narrow situation: people who know the options, pressing keys in a laboratory. A visitor reading an unfamiliar menu is doing something else. They scan until something looks right, so time depends on the *order, grouping and wording*.

**What to do with it:** remove options nobody needs, group the rest under words people know, put likely ones first, and suggest a default. Then test the wording.

### Fitts's law: near and large is quick

The time to reach a target rises with its distance and falls with its size. In the common form:

```
difficulty = log2(distance / width + 1)

600 px away, 24 px wide:  log2(26)   = 4.7
600 px away, 48 px wide:  log2(13.5) = 3.8
150 px away, 48 px wide:  log2(4.1)  = 2.0
```

This one is among the most repeated results in the study of interaction. Doubling the button helps; bringing it closer helps too. Practical results:

- Make the *whole* row or card label clickable, not only the small icon in it.
- Put the action next to the thing it acts on.
- Pad small icons: a 20 px glyph inside a 44 px button.
- Keep destructive actions away from the most used one. Ease of hitting works for mistakes too.

Its limit: it predicts movement, once the person has decided. It says nothing about whether they understand the button. A huge "Begin your journey" is quick to press and still wrong.

### Miller's number: not a limit for menus

George Miller's 1956 paper discussed how much people can hold in short-term memory, around seven items plus or minus two. Later work often puts it nearer four meaningful groups. From this came the advice "no more than seven menu items".

That does not follow. A menu is *visible*. Nobody has to remember it. The limit applies when information leaves the screen: a code from another page, a price compared across tabs, instructions that vanish when typing begins.

**What to do with it:** count what the person must carry in their head between screens. Get it to zero. Show the summary beside the payment. Show the rule beside the password. Break long codes into groups when displaying them (`4920 1187 3306`) and accept them typed in any grouping.

### Progressive disclosure

**Progressive disclosure** means showing the common things now and the rare ones on request. The ferry form asks for passengers first; "Add a vehicle" opens the three vehicle questions.

Two conditions make it work. The visible part must be enough for most people, and the hidden part must have an honest label. "Advanced" and "More" are poor labels because they do not say what is inside. "Add a vehicle or bike" does.

Do not use it to hide bad news. A fee behind a "Details" link is concealment.

## 4. Feedback and time

Every action is a question: *did it hear me?* The long-used figures below come from human factors research popularised by Nielsen Norman Group. Treat them as rough boundaries, not exact switches.

| Delay | How it feels | What to show |
|---|---|---|
| up to about 0.1 s | I did it myself | The result. No indicator. |
| up to about 1 s | A pause, thought unbroken | Pressed state. Perhaps a quiet indicator after 0.2 to 0.3 s. |
| 1 to 10 s | I am waiting | Clear loading state with words |
| over 10 s | My mind has left | Amount done, a way to cancel, permission to leave, a message when finished |

Notice that feedback and completion are different. A payment may take four seconds, but the button must react at once.

Delay the spinner by about 200 to 300 ms so quick answers do not flash. Once it is shown, keep it for at least about 300 ms. Those are craft figures from published interface guidelines, chosen to prevent flicker. The states chapter has the code.

**Optimistic updates** show the result before the server confirms: the star fills at once. They suit actions that nearly always succeed and are easy to reverse. They are wrong for payments, bookings or anything another person will act on. "Booked" must mean booked.

## 5. Trust

People ask four quiet questions before they commit:

1. **Who is this?** A real name, address, or photograph of the actual place. An "About" page a person wrote.
2. **What will it cost me?** All of it, in money, time and data, before the form.
3. **What happens next?** "You will get the ticket by email within a minute."
4. **What if it goes wrong?** Cancellation terms and a person to contact, near the decision.

A large 2002 study asked people to assess the credibility of websites, and the look of the design was the most common kind of comment, in reportedly almost half of them. That is a share of *comments*, from long ago. It does not mean half of trust is design. A sensible reading: careless surfaces make people suspect careless service.

So trust is mostly made of accurate small things: no dead links, dates that are current, one tone of voice, prices that match between pages. Do not manufacture it. An invented testimonial is a lie, and one discovered lie costs more than an empty space.

**Before:** `Trusted by thousands` + five grey logos
**After:** `Run by the Aldane family from Pier 2 since 1987. Call the boat office: 6 am to 9 pm.`

(The ferry company is fictional. Your facts must not be.)

## 6. Patterns to refuse

A **dark pattern**, or deceptive pattern, is a design that works *because* the person misunderstands, tires or feels ashamed. The test is one question: **would it still work if we explained it to them?**

| Trick | Example | Honest version |
|---|---|---|
| Hidden cost | Booking fee appears on the last step | Full price from the first screen |
| Shame button | "No thanks, I like paying more" | "No thanks" |
| Fake urgency | Timer that resets on reload | Real limits only: "4 places left on this boat" from live data |
| Pre-selection | Insurance already ticked | Unticked, with a plain reason to want it |
| Hard exit | Join online, cancel by phone | Cancel in the same place, with equal effort |
| Lopsided consent | Bright "Accept all", faint "Options" | "Accept" and "Reject" with equal weight |
| Nagging | Same request on every visit | Ask once, remember the answer |
| Disguised advert | "Download" that is an advert | Clearly labelled, separate |

Several of these are restricted by consumer or data protection law in some places. Ask a lawyer about yours. But the reason to refuse them is simpler. They convert people who would have said no, and those people cancel, complain and warn others. A test that measures only today's clicks will praise every trick in the table.

If a client or a brief asks for one, state the harm, offer the honest version, and measure it over a longer time: refunds, complaints and returning customers.

## 7. Information architecture

**Information architecture (IA)** is deciding what goes together, what it is called, and how people get from one thing to another. Do it with words in a list, before any layout.

**Step 1: inventory.** List every piece of content and every task. Mark each one *often*, *sometimes* or *rarely*.

**Step 2: group by the visitor's purpose**, not by department.

```
Before (the company)          After (the passenger)
Operations                    Timetable
  Timetable PDF               Book
  Service alerts                Passengers, bikes, vehicles
Commercial                    Today's sailings    <- alerts live here
  Fares                       Plan your trip
  Partner offers                Getting to the pier, luggage, access
Corporate                     Contact
  Accessibility statement
```

**Step 3: test the grouping.** In a **card sort**, people group cards bearing content names and name the groups. It shows how they think. In a **tree test**, you give them only the text menu and a task, "Find out if you can bring a dog", and see where they go. It shows whether your structure works. Both can be done with paper.

**Step 4: name things.** A good label lets someone predict what is behind it *and* what is not. "Resources", "Solutions" and "Explore" fail both halves.

**Broad or deep?** A broad menu shows many items at once; a deep one hides them in levels. Each level is a chance to guess wrong and a wait for a page. When in doubt, go broader with clear groups. "Everything within three clicks" is folklore. People go on clicking happily while each click makes them more certain. They leave when they lose the scent.

That last idea is called **information scent**: how strongly a link suggests that the answer lies behind it. Strengthen it with specific words: "Travelling with a bike" beats "Useful information".

## 8. Test with five people

You know too much to see your own product. Watching someone else use it is the fastest repair.

### Why five, and what it does not prove

Suppose one tester has probability *p* of running into a particular problem. With *n* testers, the chance that at least one hits it is `1 − (1 − p)^n`.

```
p = 0.31, 5 people:  1 − 0.69^5 = 84%
p = 0.10, 5 people:  1 − 0.90^5 = 41%
p = 0.05, 5 people:  1 − 0.95^5 = 23%
```

The figure of about 0.31 was an average across projects studied by Nielsen and Landauer. It gave us the slogan "five users find 85% of problems". It is an average with real spread: in Laura Faulkner's 2003 study with 60 people, random groups of five found 85% on average, yet one group found only 55%.

So five is a good size for **one round of finding and fixing**, not for proof. Three rounds of five, with repairs between them, beat one round of fifteen, because rounds two and three test the repairs and reveal problems hidden behind the first ones. If you have two quite different audiences, use five of each. If you need a number ("what percentage succeed?"), five is far too few.

### Write tasks that do not give the answer away

A **task** gives a situation and a goal. It avoids the words on the screen, or you are only testing whether people can match words.

| Poor | Why | Better |
|---|---|---|
| "Click Timetable and find Saturday" | Names the route | "You want to be in Skarra by ten on Saturday. Find out how." |
| "Would you use this feature?" | Asks for a prediction | "Tell me about the last time you booked a boat." |
| "Is this easy to use?" | Invites politeness | Watch, and count where they hesitate |
| "Buy a ticket" | No reason, no detail | "You, a friend and one bike. You must be back by six. Buy what you need." |

A complete task card:

```
Situation   It is Friday evening. You are taking your father, who uses a
            wheelchair, to Skarra tomorrow.
Goal        Decide which boat to take, and get as far as paying.
Start       Home page, on their own phone.
Success     Chooses a sailing marked step-free and reaches payment.
Watch for   Do they see the step-free mark? Where do they look first?
```

### Run it in half a day

1. Find five people like the real audience. Not colleagues. Offer a fair thank-you.
2. Say: "We are testing the page, not you. Think aloud. I may not answer questions until the end." Ask permission to record.
3. Give one task at a time. Then stay quiet. When they ask "Should I press this?", reply "What would you expect?"
4. Write what they *did* and *said*, not your interpretation. "Tapped the price twice" is evidence. "Was confused" is a guess.
5. Straight after, list every problem with the number of people who hit it and its severity.
6. Fix the serious ones and run the first test again.

No users available? A colleague from another team is better than nobody, and a written walk-through is better than that silence. Label such results honestly. An AI agent reviewing a screen is doing a heuristic review; it must not report invented users or invented quotes.

## Worked example: the ferry page

*Who:* a passenger on a phone, probably outdoors. *What:* find the next boat and buy. *What could stop them:* glare, one hand, weak signal, not knowing if it is full.

```
Before                                After
+----------------------------+       +----------------------------+
| Island life, reimagined.   |       | Pier 2 to Skarra           |
|                            |       | Next boat 07:20            |
| [full-screen video]        |       | Leaves in 18 min, 12 places|
|                            |       | [ Buy for 07:20 ]          |
| [Begin your journey]       |       |                            |
| [Learn more]               |       | Later today                |
+----------------------------+       | 08:05  full                |
                                     | 09:30  40 places     Buy   |
                                     | Other days and routes      |
                                     +----------------------------+
```

What changed, and which idea did it: the visitor's own words (mental model); one main action, near its information (Fitts); the likely choice offered first (Hick, used sensibly); nothing to remember (memory); the full boat admitted (trust); a scent for everyone else ("Other days and routes"). None of this stops it being beautiful. The departure time can be the largest, finest thing on the page.

## Common mistakes

- **Starting from the home page.** Start from the task, wherever it happens. *Sign:* the plan contains sections but no verbs.
- **Quoting a law to win an argument.** *Sign:* "Miller says seven." Ask which situation it was measured in.
- **Asking people what they want.** They describe solutions. *Sign:* a list of requested features and no observed problems.
- **Designing for the first visit only.** *Sign:* the tour is lovely and the fiftieth visit is slow.
- **Making everything equal to avoid choosing.** *Sign:* three filled buttons on one screen.
- **Confusing quiet with clear.** Removing labels from icons looks calm and costs understanding.

## Exercises

**1.** A settings page has 24 options in one list. A colleague cites Hick's law and proposes four screens of six. What do you say?

*Answer:* Hick's law does not cover people reading unfamiliar options, and even on its own terms it grows slowly. Four screens add navigation and guessing. Keep one page, group under clear headings, put frequent settings first, add a search field if people arrive knowing the name.

**2.** Rewrite this task: "Use the filter to show vegetarian recipes under 30 minutes."

*Answer:* "A friend who does not eat meat arrives in an hour, and you need twenty minutes to tidy up. Find something to cook." It no longer names the filter, and it reveals whether people think of filtering at all.

**3.** Five of five testers completed the purchase. Can you report "100% success"?

*Answer:* No. Report "all five completed it; we saw these three hesitations". With five successes, a true failure rate of 25% would still produce this result about 24% of the time (0.75^5).

**4.** Is "Only 2 left!" a dark pattern?

*Answer:* Not if it is true, current and relevant. Apply the test: would it still work if explained? "There really are two" survives. "We show two to everybody" does not.

## Checklist

- [ ] The who, what and obstacle are written in one sentence.
- [ ] Labels are the audience's words, taken from real speech or messages.
- [ ] One main action is obvious on each screen.
- [ ] Nothing must be remembered from an earlier screen.
- [ ] Every action reacts at once; every wait over a second is explained.
- [ ] Undo exists, or the consequence is stated before the action.
- [ ] Full price and conditions appear before commitment.
- [ ] No pattern depends on misunderstanding.
- [ ] Menu labels passed a small tree test.
- [ ] At least five people from the audience tried real tasks, or the report says none did.

## Sources

"Opened" means the text was read for this chapter. "Summary" means only an abstract, extract or secondary account was read, so check the original before quoting a figure.

- [Vercel, Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines): spinner timing, target sizes, recovery. Opened.
- [Nielsen Norman Group, Ten usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/): the original set behind section 2. Summary.
- [Nielsen Norman Group, Response times](https://www.nngroup.com/articles/response-times-3-important-limits/). Summary.
- [Nielsen Norman Group, Why you only need to test with five users](https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/). Summary.
- [Faulkner 2003, Beyond the five-user assumption](https://pubmed.ncbi.nlm.nih.gov/14587545/). Summary of the abstract.
- [Tuch and others 2012, visual complexity and prototypicality](https://research.google.com/pubs/archive/38315.pdf). Summary.
- [Laws of UX: Hick's law](https://lawsofux.com/hicks-law/), [Fitts's law](https://lawsofux.com/fittss-law/), [Miller's law](https://lawsofux.com/millers-law/): secondary introductions with references to the original papers. Not opened; the formulas are standard textbook forms.
- [Stanford and Consumer WebWatch, credibility study](https://advocacy.consumerreports.org/research/how-do-people-evaluate-a-web-sites-credibility/). Summary.
- [Deceptive Patterns](https://www.deceptive.design/): a catalogue by Harry Brignull, who coined "dark pattern". Not opened.
