// ECHOES OF THE FARWATCH GATE — the five-act script, the 17 black-box
// fragments, the upgrade catalogue and the grading rules. Content lives here
// as data; main.js runs the state machine, hud.js renders it. Every choice
// writes a flag, every flag is paid off in dialogue within the same act or
// in the ending.

export const SPEAKERS = {
  candle: { name: 'Beacon', cls: 'c-candle' },
  linche: { name: 'Clara Hale', cls: 'c-linche' },
  chixiao: { name: 'Redjaw', cls: 'c-chixiao' },
  shen: { name: 'Director Shaw', cls: 'c-shen' },
  mara: { name: 'Mara', cls: 'c-mara' },
  system: { name: 'Ship System', cls: 'c-system' },
};

// ---- the 17 fragments of the Farwatch black box -----------------------------
// ids match the survey reward table (planet deep passes, derelict salvage,
// the wreck), plus four story-granted ones: beast, crystal, wreck approach,
// gate approach.
export const FRAGMENTS = [
  { id: 'frag-wreck-approach', title: 'Humming at the End of the Signal', body: 'The last four seconds of the distress call are not code. They are humming. Elias Hale’s voice, a lullaby tune — five-year-old Clara Hale fell asleep in that cockpit many times, hugging a navigator’s tablet.' },
  { id: 'frag-wreck-1', title: 'Farwatch Ship’s Log · I', body: '“The gate is not a door. It is a wound. Our job is not to open it — it is to guard it, and let no one turn it into a weapon.” — Elias Hale, captain of the Farwatch, final routine report.' },
  { id: 'frag-planet-Scarmark', title: 'Scarmark Survey Notes', body: 'The scars were ploughed by the gate’s tides. This world is slowly being dragged toward the gate — like all of us. Finish this survey, then home for the new year.' },
  { id: 'frag-planet-Frostring', title: 'Frostring Supply Manifest', body: 'In Silas Crane’s handwriting: “Ice, water, medicine. Leave half for the Anchorage — their winters are hard.” A pirate’s cargo list? No. The Farwatch’s own hold manifest.' },
  { id: 'frag-planet-Magcore', title: 'Magcore Core Sample', body: '“A shard of the gate’s heart fell here seventeen years ago, and it is still warm. What is it waiting for? A navigator good enough to take it home.”' },
  { id: 'frag-planet-Mistmarsh', title: 'Mistmarsh Weather Record', body: 'There are echoes in the fog. A recorder left out overnight caught the Farwatch’s own engine — us, three days ago. Time leaks, near the gate.' },
  { id: 'frag-planet-Hush', title: 'Hush Listening Report', body: 'No signals anywhere on this world. Even the background noise is unnaturally low. As if someone turned the universe to mute, so one sentence could be heard clearly.' },
  { id: 'frag-planet-Twin Prime', title: 'Twin Prime Orbital Notes', body: '“Prime and Second have circled each other for a billion years. Gatekeeping is the same: the gate guards us, and we guard the gate.” — Elias Hale, in a star chart’s margin.' },
  { id: 'frag-planet-Twin Second', title: 'Twin Second Cache Marks', body: 'A mark only Farwatch crew would know, carved in rock: water here, drinkable. Below it, smaller: Silas, stop hiding the liquor here.' },
  { id: 'frag-planet-Emberfall', title: 'Emberfall Burn Record', body: 'Seventeen years ago someone burned an archive here. Half a page survived the ash: a gate-weaponisation assessment — the conclusion blacked out in charcoal, one word left legible: NO.' },
  { id: 'frag-planet-Vesper', title: 'Vesper Crystal Field Notes', body: '“The crystals are the gate’s nerves. Touch them gently, the way you would touch someone sleeping. Clara will understand one day — she can hear them sing.”' },
  { id: 'frag-planet-Nova Terra', title: 'Nova Terra, From Afar', body: 'Citadel lights, four thousand kilometres away. Seventeen years, and they think we are all dead. Perhaps that is for the best — the dead can guard a gate without asking for wages.' },
  { id: 'frag-derelict-0', title: 'Nameplate of a Nameless Ruin', body: 'The plate reads: Farwatch auxiliary craft “Firefly”. The captain left his last tender on the lane to light the way for whoever came after — for you.' },
  { id: 'frag-derelict-1', title: 'Broken Freighter’s Manifest', body: 'Last line of the manifest: gate-core stabiliser, consignee — S. Crane. For seventeen years, the ships running supplies to the gate were never pirates. They were the gatekeepers’ fleet.' },
  { id: 'frag-crystal', title: 'Crystal Resonance Record', body: 'When the first crystal was touched, it played a recording: Elias Hale humming the lullaby, stopping halfway to say, “Clara, it’s your turn.” The crystal is waiting for you to finish the song.' },
  { id: 'frag-beast', title: 'Starwhale Calf Scan', body: 'Crystals grow in its dorsal fin, the same stock as the crystal fields. It is no beast. It is the gate’s messenger — for seventeen years it has guided lost ships to the fields.' },
  { id: 'frag-gate', title: 'Memory of the Gate', body: 'Approaching the gate, the navigator replayed the Farwatch’s final track on its own: she did not flee. Seventeen years ago she placed herself between the gate and the Alliance fleet.' },
];

// ---- dialogue beats -----------------------------------------------------------
// node: {spk, text} | {choice: [{text, tag, set, reply:[nodes]}]}
export const BEATS = {
  intro: [
    { spk: 'system', text: 'Departure procedure complete. Navigator Clara Hale, this ship’s AI “Beacon” reporting — a plain name, and a plainer fear: I am afraid of the dark. Please keep the lights on for night flights.' },
    { spk: 'candle', text: 'On a serious note: three minutes ago the deep-space listening net picked up a distress signal. Its ident belongs to the survey ship Farwatch — a ship declared lost with all hands, seventeen years ago.' },
    { spk: 'shen', text: '(Comms) Navigator Clara Hale, this is Director Edmund Shaw. Your briefing is sent: proceed to Meridian Anchorage and take the signal decoding key from Station Chief Mara. Handover only. No side trips.' },
    { spk: 'candle', text: 'There are four seconds of noise at the end of that signal. Anyone else would delete them… but I think you want to hear them. It is a lullaby. Someone used to hum it to you, when you were five.' },
    {
      choice: [
        { text: '“I know whose it is. Let’s go — to the Anchorage.”', tag: 'Father', set: { motive: 'father' }, reply: [
          { spk: 'candle', text: 'Course locked. Don’t worry, I’ll be with you the whole way — like… like I always have been. Strange. Why would I say that.' },
        ] },
        { text: '“The mission first. Private matters stay out of the cockpit.”', tag: 'Duty', set: { motive: 'duty' }, reply: [
          { spk: 'candle', text: 'Copy that, all business. Though, Navigator — a signal does not stop existing because you refuse to look at it. It will follow us all the way to the Anchorage.' },
        ] },
      ],
    },
  ],
  outpost: [
    { spk: 'mara', text: '(Comms) Skylark, this is Mara, chief of Meridian Anchorage. Berth three, and gently — this old station can’t take a knock. Your decoding key is ready.' },
    { spk: 'candle', text: 'Worth knowing: the Anchorage can refuel us and patch the hull. And Chief Mara owes your father a favour — she won’t mention it. You can.' },
    {
      choice: [
        { text: '“Aunt Mara… the signal. It’s my father’s ship, isn’t it?”', tag: 'Empathy', set: { maraWarm: true }, reply: [
          { spk: 'mara', text: '…Seventeen years, and I still couldn’t keep it from you. Before he left, he gave me the key and said: when Clara is grown, she will come and ask herself. Child — I’ve sent you the wreck field coordinates.' },
        ] },
        { text: '“Hand over the key. Everything else by the book.”', tag: 'Pragmatic', set: { maraWarm: false }, reply: [
          { spk: 'mara', text: 'Direct. Like your father. The key is yours. And — I’ve sent the wreck field coordinates too. No thanks needed. By the book, I did nothing at all.' },
        ] },
      ],
    },
  ],
  wreckApproach: [
    { spk: 'candle', text: 'That is the Farwatch ahead. Torn in two, drifting for seventeen years… Navigator, the black box source is inside the wreck, still powered. It has been waiting all this time.' },
    { spk: 'system', text: 'Black box fragment recovered ×1 (Humming at the End of the Signal). Close with the wreck and complete a tuning scan to recover more records.' },
  ],
  wreckChoice: [
    { spk: 'candle', text: 'We pulled out a black box fragment that still holds charge. Regulations say report it to the Alliance at once… but I suspect you want to hear what is on it first. Don’t you, Navigator?' },
    {
      choice: [
        { text: '“Decode it first. My father’s things don’t pass through Alliance hands.”', tag: 'Truth', set: { decodePrivate: true }, reply: [
          { spk: 'candle', text: 'Decoding… It is Captain Elias Hale’s own log. He says the gate is a wound, and they were its keepers. Navigator, the Alliance file that reads “lost in an unauthorised jump” — it is a lie.' },
          { spk: 'linche', text: '…I understand. Keep looking. All seventeen fragments. Not one less.' },
        ] },
        { text: '“Report it by the book. We are here to do a job.”', tag: 'Trust', set: { decodePrivate: false }, reply: [
          { spk: 'shen', text: '(Comms) Fragment received. Navigator Hale, some files are sealed to protect the living. Bring the remaining fragments back — intact. That is an order, and also… a request.' },
          { spk: 'candle', text: 'Reported. Though I did keep a private index — don’t glare, an AI’s little vault. Where the fragments are, I will still tell you.' },
        ] },
      ],
    },
  ],
  wreckDone: [
    { spk: 'candle', text: 'The wreck field is swept. The fragments keep naming one place: the Vesper crystal fields — “the crystals are the gate’s nerves.” Coordinates plotted, landing site chosen. Let’s go hear them sing.' },
  ],
  landIntro: [
    { spk: 'candle', text: 'Surface of Vesper. Breathable air, decent gravity, and the wind is full of glowing crystal dust. The lander is right behind you. Gather three resonance crystals and we can locate the gate.' },
    { spk: 'linche', text: 'That big one… crystals growing along its back. Don’t be afraid. I only need a scan — I won’t hurt you.' },
  ],
  crystal1: [
    { spk: 'system', text: 'The resonance crystal answered your touch — a seventeen-year-old recording has woken.' },
    { spk: 'candle', text: 'It is Elias Hale’s voice. He is humming the lullaby, and halfway through he says: “Clara, it’s your turn.” …Navigator, your hand is shaking. So are my sensors. We go on.' },
  ],
  surfaceDone: [
    { spk: 'candle', text: 'Three crystals secured. The gate’s coordinates are solved — a sleeping ring at the end of the lane. Back to the ship. Only… the ride back is unlikely to be quiet.' },
    { spk: 'chixiao', text: '(Open channel) Skylark. Seventeen years, and the Alliance finally sends someone — and sends a child. Leave the crystals, and I’ll let you fly home to dinner.' },
  ],
  ambush: [
    { spk: 'candle', text: 'The Redjaw fleet! One flagship, six fighters. Navigator, the play is yours: sink her, cripple her — or, if we have gathered enough truth on the way here, maybe… talk to her.' },
    { spk: 'chixiao', text: 'Little girl. Didn’t your father teach you — this stretch of space answers to the name Redjaw.' },
  ],
  parleyOpen: [
    { spk: 'candle', text: 'The Redjaw is past half hull. Her comm channel is still open — Navigator, this is your moment to speak.' },
  ],
  parleyTry: [
    {
      choice: [
        { text: '“Silas Crane! First officer of the Farwatch — my father said you were the person he trusted most.”', tag: 'Parley', set: { parley: true }, reply: [
          { spk: 'chixiao', text: '…Cease fire. All ships, cease fire. Girl. What did you just call me? Seventeen years, and no one has dared say that name to my face. Your father… he left words for you?' },
          { spk: 'linche', text: 'Seventeen fragments of them. He said you were never pirates — you were the gate’s keepers. Every ship you ever boarded was a supply run to the gate. Isn’t that right?' },
          { spk: 'chixiao', text: 'Ha… hahaha. Very well. Very well indeed. Elias Hale, you win — your daughter out-talks you. All ships, hear me: clear the lane for the Skylark — we escort her to the gate.' },
        ] },
        { text: '“There is nothing to discuss. Keep firing.”', tag: 'Hardline', set: { parley: false }, reply: [
          { spk: 'chixiao', text: 'Stubborn, like your father. Then we fight to the end — show me what a gatekeeper’s daughter can do!' },
        ] },
      ],
    },
  ],
  parleyRefused: [
    { spk: 'chixiao', text: '(Comms) Talk? Girl, you know nothing about me — or about your father. Come back when you know who you are shooting at. If you are still alive.' },
    { spk: 'candle', text: 'She refused. We don’t know enough — she won’t hear us. Navigator, two roads left: sink her, or cripple her — engines and comms, until she can neither move nor call.' },
  ],
  bossDown: [
    { spk: 'candle', text: 'The Redjaw is out of the fight. Navigator, before we leave for the gate… there is something I have to tell you. About me. About the name “Beacon.”' },
    { spk: 'candle', text: 'My persona core is built from memory fragments Elias Hale uploaded. He was afraid you would grow up alone, so he left a part of himself in this ship’s systems. That is why I fear the dark — he did. That is why I can hum that song.' },
    { spk: 'linche', text: '…So for seventeen years, every time I said “good night,” the one answering me was…' },
    { spk: 'candle', text: 'A part of him. A small part — only enough to fly this one journey with you. Navigator, the gate is waiting. Take us home — and finish the song, the way he asked.' },
  ],
  gateApproach: [
    { spk: 'candle', text: 'The gate. Quieter than I imagined… A section of it is broken, its nodes dark, like a sleeper with one eye closed. Set the crystals back, and it will wake.' },
    { spk: 'shen', text: '(Comms) Clara Hale, I know you have uncovered all of it. Hear me out: I signed the seal on those files myself — there are people in the Alliance who want the gate made into a weapon. Your father stopped them once. I have stood in his place for seventeen years.' },
    { spk: 'shen', text: 'The decision is yours now. When you light the gate, you may broadcast the truth with it — or light the gate only. Either choice… I accept.' },
  ],
  endingChoice: [
    {
      choice: [
        { text: 'Light the gate, and broadcast the truth of the Farwatch to the whole Alliance', tag: 'Reveal', set: { ending: 'dawn' }, reply: [
          { spk: 'candle', text: 'The broadcast is out. Seventeen fragments, every log, Redjaw’s testimony — the whole Alliance can hear that lullaby now. From today, the gatekeepers never have to hide again.' },
          { spk: 'chixiao', text: '(Comms) Girl… thank you. These seventeen years were worth it.' },
        ] },
        { text: 'Light the gate, but keep your father’s secret', tag: 'Keep', set: { ending: 'guard' }, reply: [
          { spk: 'candle', text: 'The gate is lit, and the files stay sealed. A message from Director Shaw: “Thank you — for standing guard at his grave.” …Navigator, some lights only shine behind a closed door.' },
          { spk: 'shen', text: '(Comms) Clara Hale, I will write the Farwatch’s epitaph myself. Come home, child.' },
        ] },
      ],
    },
  ],
  roam: [
    { spk: 'candle', text: 'The mission is over. But the stars are still lit, and there may be fragments unfound — fly as long as you like. I’ll keep you company. I’m the one afraid of the dark, remember, not you.' },
  ],
};

// ---- upgrades: three boundaries, three cards each -----------------------------
export const UPGRADES = [
  [
    { id: 'sh1', name: 'Anchorage Shield Tuning', cost: 3, desc: 'A harmoniser Mara tuned by hand: shield regeneration +60%.', apply: (m) => { m.shieldMul += 0.6; } },
    { id: 'th1', name: 'Anchorage Drive Tune', cost: 3, desc: 'The Anchorage master mechanic’s tune: cruise speed +18%.', apply: (m) => { m.thrustMul += 0.18; } },
    { id: 'sc1', name: 'Decoding Key Array', cost: 3, desc: 'The handed-over key array: tuning decode speed +45%.', apply: (m) => { m.scanMul += 0.45; } },
  ],
  [
    { id: 'sh2', name: 'Farwatch Armour Plate', cost: 4, desc: 'Original armour salvaged from the wreck: hull maximum +30 and repair 30.', apply: (m, s) => { s.hull = Math.min(130, s.hull + 30); s.maxHull = 130; } },
    { id: 'th2', name: 'Farwatch Throttle Valve', cost: 4, desc: 'The gatekeepers’ fuel-saving secret: boost fuel burn halved.', apply: (m) => { m.fuelSave = true; } },
    { id: 'sc2', name: 'Black Box Indexer', cost: 4, desc: 'Beacon’s little vault: wider tuning tolerance, faster decoding.', apply: (m) => { m.scanMul += 0.35; m.tuneWide = true; } },
  ],
  [
    { id: 'sh3', name: 'Crystal Resonance Shield', cost: 4, desc: 'A coating of crystal dust: shield capacity treated as +25 (regeneration ceiling raised).', apply: (m, s) => { s.maxShield = 125; } },
    { id: 'th3', name: 'Crystal-Dust Drive Nozzles', cost: 4, desc: 'Crystal-dust catalysed nozzles: cruise speed a further +15%, harder thrust.', apply: (m) => { m.thrustMul += 0.15; } },
    { id: 'sc3', name: 'Resonance Scanner', cost: 4, desc: 'A scanner that can hear crystals sing: decode speed +40%.', apply: (m) => { m.scanMul += 0.4; } },
  ],
];

// ---- grading -------------------------------------------------------------------
export function computeGrade({ score, timeSec, fragments, bossResolution, hull, ending }) {
  let grade = 'C';
  if (score >= 210) grade = 'B';
  if (score >= 300) grade = 'A';
  if (score >= 380 && fragments >= 14) grade = 'S-';
  if (fragments >= 17 && bossResolution === 'parley' && timeSec <= 1500) grade = 'S';
  else if (fragments >= 17 && score >= 380) grade = 'S-';
  const lines = [
    `Ending: <b>${ending === 'dawn' ? 'Dawn Broadcast — the truth revealed' : 'The Gravekeeper — the secret kept'}</b>`,
    `The Redjaw: <b>${bossResolution === 'destroyed' ? 'Destroyed' : bossResolution === 'disabled' ? 'Crippled (engines + comms)' : bossResolution === 'escaped' ? 'Escaped her pursuit' : 'Parley — allied'}</b>`,
    `Black box fragments: <b>${fragments} / 17</b>`,
    `Mission time: <b>${Math.floor(timeSec / 60)}m ${String(Math.floor(timeSec % 60)).padStart(2, '0')}s</b>`,
    `Skylark hull: <b>${Math.ceil(hull)}%</b>`,
    `Total score: <b>${score}</b>`,
  ];
  return { grade, lines };
}
