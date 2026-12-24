// Emberfall Vale — quest chain state machine (pure, no DOM).
export const QUESTS = [
  {
    id: "embers", title: "Embers for Mira", giver: "Mira",
    intro: "The shrine flame is dying, traveller. Bring me 3 ember shards — they glow in the meadow, by the lake and along the old road.",
    objective: (s) => `Collect ember shards (${Math.min(s.count, 3)}/3)${s.count >= 3 ? " — return to Mira" : ""}`,
    need: 3, kind: "shard",
    done: "The shrine breathes again. Thank you. Sana by Lake Lumen could use your help next.",
  },
  {
    id: "herbs", title: "Moonherbs for Sana", giver: "Sana",
    intro: "My tinctures need moonherbs — pale leaves near the lake and forest edge. Gather 4, please.",
    objective: (s) => `Gather moonherbs (${Math.min(s.count, 4)}/4)${s.count >= 4 ? " — return to Sana" : ""}`,
    need: 4, kind: "herb",
    done: "Perfect leaves! Take this potion. Bram at the forge has been asking for someone brave…",
  },
  {
    id: "ruins", title: "Bones of the Old Vale", giver: "Bram",
    intro: "Skeletons haunt the ruins west of here and scare off my ore carts. Shatter 3 of them and I'll forge you a proper blade.",
    objective: (s) => `Defeat skeletons in the ruins (${Math.min(s.count, 3)}/3)${s.count >= 3 ? " — return to Bram" : ""}`,
    need: 3, kind: "skeleton",
    done: "Ha! Fine work. Here — the Ember Blade, fresh off my anvil. You'll need it: something huge nests at Frostpeak.",
  },
  {
    id: "brute", title: "The Frost Brute", giver: "Mira",
    intro: "The Frost Brute of Frostpeak Pass has woken. Take the Ember Blade north through the pass and end its reign.",
    objective: (s) => (s.count >= 1 ? "Return to Mira in Emberfall Village" : "Defeat the Frost Brute at Frostpeak Pass"),
    need: 1, kind: "brute",
    done: "The vale is safe, and the shrine flame burns bright. You are Emberfall's hero now.",
  },
];

export function createQuestState() {
  return { stage: 0, count: 0, started: false, finished: false };
}

export function currentQuest(s) {
  return s.finished ? null : QUESTS[s.stage];
}

// Events: {type:'talk', npc} {type:'collect', kind} {type:'kill', kind}
// Returns a result describing what the UI should show / grant.
export function questEvent(s, ev) {
  const q = currentQuest(s);
  if (!q) return { type: "none" };
  if (ev.type === "talk") {
    if (!s.started && ev.npc === q.giver) {
      s.started = true;
      return { type: "dialog", npc: ev.npc, text: q.intro, questStarted: q.title };
    }
    if (s.started && s.count >= q.need && ev.npc === q.giver) {
      const finishedQuest = q;
      s.stage += 1; s.count = 0; s.started = false;
      if (s.stage >= QUESTS.length) { s.finished = true; }
      return { type: "dialog", npc: ev.npc, text: finishedQuest.done, questDone: finishedQuest.title, allDone: s.finished };
    }
    if (s.started && ev.npc === q.giver) {
      return { type: "dialog", npc: ev.npc, text: `Still on it? ${q.objective(s)}.` };
    }
    return { type: "none" };
  }
  if (!s.started) return { type: "none" };
  if ((ev.type === "collect" || ev.type === "kill") && ev.kind === q.kind && s.count < q.need) {
    s.count += 1;
    return { type: "progress", count: s.count, need: q.need, ready: s.count >= q.need };
  }
  return { type: "none" };
}
