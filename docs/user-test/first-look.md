# First-look user test (about 10 minutes)

**The question:** can someone who has never seen Study Dungeon find the first thing to do in **under 5 seconds**?

You need one person who has not seen the app, a laptop, and this page. Write the results in [results.md](results.md).

## Before they sit down (2 minutes)

1. Open a **private window** so the app starts fresh, then go to
   `https://decay-engine-study-dungeon.pages.dev/?firstlook=1`
   (or `http://localhost:5173/?firstlook=1` when running locally).
2. A small badge appears in the bottom-left corner. It only measures time. It saves nothing and sends nothing.
3. Get through the door, choose **Load sample data**, and close any tour or hint that opens. The screen should now show the dungeon with some weak facts.
4. Do not move the time machine. Leave the page at today.

## The test (1 minute)

1. Seat them in front of the laptop. Read this aloud, word for word, and nothing else:

   > "You studied some facts last month. Find out what to do first."

2. As soon as you finish the sentence, click **Time again** on the badge. The timer restarts and does not count that click.
3. Say nothing. Don't point, nod or help. If they ask a question, answer only: "Do whatever you think is right."
4. The badge stops at their first click on a control (or an arrow key on the time machine). It shows the time and the name of what they clicked.
5. Let them carry on for about a minute, so you can see whether they understood what they chose.

The badge is the main number. Use a stopwatch only as a backup if the badge is hidden or misses the click.

## What to write down

- **Time to first action** (from the badge).
- **What they clicked first** (from the badge, plus where it is on the screen).
- **Was it the right first move?** The right move is to fight the most urgent weak fact, the one in the hero ("Fight …") or at the top of the Dungeon. Anything else counts as a miss, even if it was fast.
- **Did they understand the candle?** After the minute, point at the time machine and ask: "What do you think this does?" Write down their words, then mark them as *got it* (it shows the future, nothing is saved), *partly*, or *no*.
- **Anything they said out loud** while looking, especially confusion ("what's this?", "where do I…").

## Three questions afterwards

Ask these in this order, after the test, and write down their words:

1. "In one sentence, what is this app for?"
2. "What was the most confusing thing on the screen?"
3. "If you opened this tomorrow, what would you do first?"

## Pass mark

A test **passes** when both are true:

- the first action took **under 5 seconds**, and
- it was the **right first move** (fighting the most urgent fact).

One person is a sanity check, not proof. If it fails, change one thing, then test again with a **new** person. Someone who has already seen it can't be a first look again.
