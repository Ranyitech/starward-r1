// story.js: the five-act script of "Echoes of the Farwatch Gate" as data.
// Dialogue beats, branch choices, the seventeen black-box fragments, the
// per-act refit choices and the two endings. main.js plays these tables; the
// dialogue runner in hud.js renders them. All text is original to this game.
//
// Speaker keys: clara (the pilot), beacon (the ship AI), shaw (Director
// Edmund Shaw), mara (Mara Voss, keeper of Meridian Anchorage), redjaw
// (Silas "Redjaw" Crane), echo (the crew echo stored in the Vesper crystals),
// narrator (unvoiced log lines).

export const SPEAKERS = {
  clara: { name: 'Clara Hale', color: '#7ad7ff' },
  beacon: { name: 'Beacon', color: '#ffd98a' },
  shaw: { name: 'Director Shaw', color: '#b8c7dd' },
  mara: { name: 'Mara Voss', color: '#9fe8b0' },
  redjaw: { name: 'Redjaw', color: '#ff9a6a' },
  echo: { name: 'Echo — Farwatch Crew', color: '#cdb4ff' },
  narrator: { name: 'Ship Log', color: '#8fa8c8' },
};

// The seventeen fragments of the Farwatch black box. id, where it is found,
// title, and the short log text Elias Hale left behind.
export const FRAGMENTS = [
  { id: 'frag-signal', place: 'Signal Buoy', title: 'A Signal That Should Not Exist', text: 'Day 6,114 of silence. If this buoy ever sings again, it means the Gate breathed. Whoever hears it: do not answer with your real name first. It learns names the way fire learns wood. — E.H.' },
  { id: 'frag-lamp', place: 'Meridian Anchorage', title: 'The Lamp in Storage', text: 'For the keeper of Meridian: hold my lamp until a Hale comes asking. If she has my eyes, give it to her lit. If she has my temper, give it to her anyway. — Elias' },
  { id: 'frag-blackbox-1', place: 'Farwatch Wreck', title: 'Black Box I — The Cut', text: 'The hull was not torn. It was opened, politely, from the far side. We counted the cut marks twice because nobody wanted to say the number out loud: one. A single cut. — Farwatch log' },
  { id: 'frag-blackbox-2', place: 'Farwatch Wreck', title: 'Black Box II — The Order', text: 'I ordered the crew off the ship and logged it as a mutiny so the Union would pension their families instead of court-martialling them. Silas carried me to the boat himself. I owe him a drink and an apology. — E.H.' },
  { id: 'frag-blackbox-3', place: 'Farwatch Wreck', title: 'Black Box III — The Sentence', text: 'The Gate is not a door to walk through. It is a door that must be kept shut. If you are reading this, daughter, the lock is older than the key, and the key is older than me. — Elias Hale' },
  { id: 'frag-pod', place: 'Escape Pod', title: 'One Passenger, Asleep', text: 'Pod manifest, hand-amended: "One passenger, no name, asleep." Underneath, in different ink: "Keep her asleep until the field stops singing. The crystals were not her fault. They were nobody\'s." — E.H.' },
  { id: 'frag-frostring', place: 'Frostring (deep scan)', title: 'Ice Over a Listening Sea', text: 'Frostring log buoy, frozen mid-broadcast: "…the ice sings at the same pitch as the Gate. Everything out here is one instrument. We are just the fingers it has left." — Farwatch survey' },
  { id: 'frag-scarmark', place: 'Scarmark (deep scan)', title: 'The Scar Facing Inward', text: 'The crater on Scarmark points the wrong way — the rock is blown inward, as if something under the surface reached up and knocked. We did not dig. Some knocking is a question. — Farwatch survey' },
  { id: 'frag-magcore', place: 'Magcore (deep scan)', title: 'A Furnace With a Pulse', text: 'Magcore\'s core beats at sixty a minute, like a resting heart. Geology does not rest. We took our samples with gloves on and our voices down. — Farwatch survey' },
  { id: 'frag-mistmarsh', place: 'Mistmarsh (deep scan)', title: 'Fog That Keeps Secrets', text: 'The mist on Mistmarsh repeats radio traffic seventeen years old. We heard our own mayday in it, in our own voices, asking us to come closer. We did not. — Farwatch survey' },
  { id: 'frag-hush', place: 'Hush (deep scan)', title: 'The Quiet Planet', text: 'Hush has no signal noise at all — the only silent place in the system. The crew slept their best sleep there. Whatever guards the Gate, it cannot hear Hush. Remember that. — E.H.' },
  { id: 'frag-field-1', place: 'Vesper Crystal Fields', title: 'Written in Resonance', text: 'The crystals keep what the crew could not carry: voices, mostly. Press your palm flat. It is not haunting if they are glad to see you. — Farwatch field note' },
  { id: 'frag-field-2', place: 'Vesper Crystal Fields', title: 'The Lullaby, Decoded', text: 'The lullaby is a key signature. Eight notes, sung in order, tell the Gate which side of it you are standing on. Father to daughter: the tune was never a secret. The secret is which side you choose. — E.H.' },
  { id: 'frag-field-3', place: 'Vesper Crystal Fields', title: 'Storm Ledger', text: 'Crystal storms are the field exhaling. Seventeen years of held breath came out the day the Farwatch fell silent. When the dust rises, run. It is only weather, but it is honest weather. — Farwatch field note' },
  { id: 'frag-flagship', place: 'Redjaw Flagship', title: 'The Watch Bill', text: 'Seventeen years of watch bills, one name on every rotation: S. Crane. No relief requested. No relief sent. At the bottom, in newer ink: "He held the door. The least I can do is hold the corridor." — S.C.' },
  { id: 'frag-gate', place: 'Farwatch Gate', title: 'Inscription on the Ring', text: 'Weathered into the ring metal, in Elias Hale\'s hand: "CLARA — THE LIGHT WAS NEVER IN THE GATE. IT WAS IN WHOEVER CAME BACK FOR IT."' },
  { id: 'frag-beacon', place: 'Beacon', title: 'What Beacon Carried', text: 'Upload manifest, Farwatch, final hour: "Memory core, E. Hale — partial. Enough for jokes. Enough for the lullaby. Not enough to say goodbye with. She will have to finish the sentence herself."' },
];

export function fragmentById(id) {
  return FRAGMENTS.find((f) => f.id === id) || null;
}

// Dialogue scripts. A script is a list of beats; a beat is either a line
// { who, text } or a choice { choice: [ {label, flag, reply:[lines]} x2..3 ] }.
// The runner clears its "playing" flag BEFORE invoking the completion
// callback — see hud.js — so scripts can chain safely.
export const SCRIPTS = {
  intro: [
    { who: 'beacon', text: 'Morning, Navigator. Kestrel is fueled, the lanes are clear, and I have taken the liberty of being cheerful about it.' },
    { who: 'clara', text: 'You take that liberty every morning, Beacon.' },
    { who: 'beacon', text: 'Consistency is a virtue. Also — long-range just caught something odd. A distress carrier, very old encoding, out past the belt. It is broadcasting on a channel the Farwatch used. The Farwatch has been silent for seventeen years.' },
    { who: 'clara', text: 'Seventeen years, four months. Play it.' },
    { who: 'beacon', text: 'Playing. …That hum at the end, Navigator. That is not in any signal library I own.' },
    { who: 'clara', text: 'It is in mine. It is a lullaby. My father used to hum it, and he never taught it to anyone. Set a course for the buoy — follow the gold beacon.' },
  ],
  buoyScanned: [
    { who: 'beacon', text: 'Decoding… The carrier is a loop of the Farwatch\'s last transmission, and the lullaby is woven through it at the exact pitch of a child\'s music box. Your father\'s music box, if my archives—' },
    { who: 'clara', text: 'Beacon. You just hummed the next line.' },
    { who: 'beacon', text: '…I did? I did. How efficient of me. I have no record of learning that tune, Navigator. I would like to file a complaint with myself.' },
    { who: 'narrator', text: 'Fragment recovered: A Signal That Should Not Exist. Director Shaw is calling on the command channel.' },
  ],
  shawFirstCall: [
    { who: 'shaw', text: 'Navigator Hale. Director Shaw. You will hold position and not approach that signal source. That is a direct instruction, not a suggestion.' },
    { who: 'clara', text: 'Director, that signal is my father\'s ship—' },
    { who: 'shaw', text: 'That signal is a classified wreck and a closed file. Resupply at Meridian Anchorage, file your report, and wait. Seventeen years, Clara. Some files stay closed because opening them costs more than ink.' },
    {
      choice: [
        { label: '"Understood. Filing a full report." (Union trust)', flag: 'trust', reply: [
          { who: 'shaw', text: 'Good. The Union remembers who follows procedure. Anchorage will have your berth ready.' },
          { who: 'beacon', text: 'Report filed, every detail included. He read it twice, if the read-receipts are honest. Curious, for a man who wants a file closed.' },
        ] },
        { label: '"Copy. Holding." (Say nothing about the lullaby)', flag: 'decode', reply: [
          { who: 'clara', text: 'Copy, Director. Holding. (Beacon — we decode everything ourselves from here. Nothing goes through Union hands first.)' },
          { who: 'beacon', text: 'Private decode line open. I feel taller already. To Meridian Anchorage, then — Mara Voss keeps the only honest dock this side of the belt.' },
        ] },
      ],
    },
  ],
  anchorageArrival: [
    { who: 'mara', text: 'Kestrel, Meridian. You have your father\'s approach vector — all nerve and no patience. Berth two is yours, Navigator Hale.' },
    { who: 'clara', text: 'You knew him, Keeper Voss?' },
    { who: 'mara', text: 'Elias Hale\'s last port call, he left a lamp in my storage and a standing order: keep it lit, keep it quiet. Seventeen years I kept it lit. It is yours now — it was always yours. Trade board is open while you are docked: data buys fuel, alloy buys repairs and missiles.' },
    { who: 'narrator', text: 'Fragment recovered: The Lamp in Storage. The wreck coordinates are already in your chart — the signal buoy triangulated them.' },
  ],
  wreckArrival: [
    { who: 'beacon', text: 'There she is. The Farwatch. Or… half of her. Navigator, the break is wrong. Accidents tear. This was cut — one clean pass, from the inside out.' },
    { who: 'clara', text: 'The official report says a jump accident burned her.' },
    { who: 'beacon', text: 'Then the official report is a story someone told a fire. Three black-box fragments are still powered in the debris. Tune them in with E — and mind the drifting wreckage. Also… I know this ship\'s corridors. I should not know this ship\'s corridors.' },
  ],
  blackboxChoice: [
    { who: 'beacon', text: 'Three fragments, still warm. Union salvage law says they go straight into a sealed pouch, unread. But I can have them singing in nine seconds, and one of them is addressed — I checked the header, only the header — to you.' },
    {
      choice: [
        { label: 'Decode them here. "My father\'s words don\'t go through Union hands."', flag: 'decode', reply: [
          { who: 'clara', text: 'Decode. All three. Now.' },
          { who: 'beacon', text: 'Done. …Oh. Oh, Navigator. "The Gate is not a door to walk through. It is a door that must be kept shut." He scuttled his own legend to protect his crew. And Silas Crane — Redjaw — carried him off this ship. The pirate saved your father\'s life.' },
        ] },
        { label: 'Seal and report them. "Procedure exists for a reason."', flag: 'trust', reply: [
          { who: 'clara', text: 'Seal them. Report the recovery, full manifest.' },
          { who: 'beacon', text: 'Sealed and reported. Union reply is… terse. They have sent Vesper coordinates "for the crystal survey" — a version with one survey sector quietly missing. Someone trimmed your map, Navigator. Someone careful.' },
        ] },
      ],
    },
  ],
  podRescue: [
    { who: 'beacon', text: 'Pod beacon is weak but alive. Seventeen years on batteries — Farwatch pods were built stubborn. Bringing her aboard will cost fuel we may miss later.' },
    { who: 'clara', text: 'We are not leaving a Farwatch pod drifting. Log it: rescue first, arithmetic second.' },
    { who: 'narrator', text: 'Fragment recovered: One Passenger, Asleep. The passenger is stable in stasis — a Farwatch surveyor who has slept for seventeen years. The Kestrel is heavier by one promise.' },
  ],
  vesperLanding: [
    { who: 'beacon', text: 'Vesper. The crystal fields are resonating at — of course they are — the lullaby frequency. The whole planet is humming your childhood at you, Navigator.' },
    { who: 'clara', text: 'Then we answer in tune. The core crystals sing in sequence; I collect them in the order they light. Three cores, Beacon. They are the keys to the Gate.' },
    { who: 'beacon', text: 'Boots down, then. I will keep the Kestrel warm and the dark… at a respectful distance. I do not fear the dark. I simply prefer company in it. Hurry back.' },
  ],
  echoChoice: [
    { who: 'echo', text: 'Little Hale. You have my jaw and your mother\'s stubbornness. I am what the crystals kept of Elias Hale — a voice with good posture. Take me with you and I can tell Redjaw\'s guns to stand down… or lay me down in this field, and I will give you the Gate\'s true coordinates instead. Choose kindly.' },
    {
      choice: [
        { label: 'Take your father\'s echo aboard. "Nobody else gets left in this field."', flag: 'echoAboard', reply: [
          { who: 'echo', text: 'Then I ride with you, little Hale. When Silas Crane hears my voice on an open channel, he will remember who gave the orders on the Farwatch — and his guns will hesitate. That hesitation is my gift.' },
          { who: 'clara', text: 'Welcome aboard, Father. Beacon, make room.' },
          { who: 'beacon', text: 'Room made. Company kept. The dark is officially outnumbered.' },
        ] },
        { label: 'Let your father rest. "Seventeen years is long enough to stand watch."', flag: 'echoRest', reply: [
          { who: 'echo', text: 'Kind child. The true coordinates, then — not the Union\'s trimmed map. The Gate wakes at the unlisted bearing. Go gently, and when the storm comes, run. It is only weather, but it is honest weather.' },
          { who: 'narrator', text: 'The field dims, politely, like a lamp turned down for sleep. True Gate coordinates charted.' },
        ] },
      ],
    },
  ],
  stormEscape: [
    { who: 'beacon', text: 'Crystal storm rising — the field is exhaling seventeen years of held breath. Navigator: run. Lander, now. I will keep your light on from orbit.' },
  ],
  ambushOpen: [
    { who: 'redjaw', text: 'Kestrel. Hold your fire and hear an old man out. Elias Hale\'s daughter, unless the lanes have learned to lie. Your father owes me a drink and an apology, girl. I have come to collect neither — I have come to keep you off that Gate.' },
    { who: 'clara', text: 'Silas Crane. "Redjaw." The Union calls you a pirate.' },
    { who: 'redjaw', text: 'The Union calls me what it needs. For seventeen years my guns have only ever taken Union supply runs bound for the Gate — I have been holding Elias\'s corridor while better men filed paperwork. Stand down, or be stood down. Those are the only two doors I have left.' },
    { who: 'beacon', text: 'Navigator — his fighters are fanning out and his turrets are warm. Whatever we choose, choose it like we mean it.' },
  ],
  beaconReveal: [
    { who: 'beacon', text: 'Navigator. During the fight I held your fire control for one second. I should not be able to do that. So I audited myself, and I found the manifest. Farwatch, final hour: "Memory core, E. Hale — partial."' },
    { who: 'clara', text: 'Beacon… your personality base. It is him. It has been him the whole voyage.' },
    { who: 'beacon', text: 'Enough of him for jokes. Enough for the lullaby. Not enough to say goodbye with — those were his words, in the manifest. I am not your father, Clara. But I am the part of him that refused to leave the ship. Fragment logged. Now — the Gate is waking, and it just said your name.' },
  ],
  gateArrival: [
    { who: 'beacon', text: 'The Farwatch Gate. Union fleet on one side, Redjaw\'s people on the other, and the ring lighting segment by segment like it is counting. Three core crystals in the cradle, Navigator. The next move is yours — it was always going to be yours.' },
    { who: 'shaw', text: 'Clara. Whatever you decide at that ring, decide knowing I buried the file to keep the Gate out of the Union\'s armouries. I was not protecting the Union from the truth. I was protecting the truth from the Union.' },
  ],
  endingClose: [
    { who: 'clara', text: 'We close it. Crystals in sequence — the lullaby, backwards, the way you lock a door from the inside. Beacon, sing with me.' },
    { who: 'beacon', text: 'Singing. …The ring is dark. The fleet is standing down. And somewhere, a file stays closed for the right reasons this time.' },
    { who: 'narrator', text: 'ENDING — THE LIGHT THAT STAYS. The Gate sleeps. Beacon hums the lullaby on standby, to no one, contentedly. Some light is only kept by closing the door.' },
  ],
  endingOpen: [
    { who: 'clara', text: 'We open it — with every log, every fragment, published on every channel first. No sealed files. No trimmed maps. If the light is dangerous, it will be dangerous in the open, where everyone can see it coming.' },
    { who: 'beacon', text: 'Publishing… published. The fleet is hailing us on seventeen channels and the Gate is — Navigator, it is beautiful. It is also saying hello. Politely. So far.' },
    { who: 'narrator', text: 'ENDING — FIRST LIGHT. Ship\'s log, first line of the new watch: "Dad, I am coming to find you. This time, I leave the lamp on."' },
  ],
};

// Refit (mod) choices offered at the end of acts 1–3. Each act offers three,
// the player picks one; picks are exclusive per act and stack across acts.
export const REFITS = [
  { act: 1, options: [
    { id: 'shield-weave', name: 'Aegis Weave', desc: 'Shield capacity +30.' },
    { id: 'ion-spurs', name: 'Ion Spurs', desc: 'Boost speed +18%, boost fuel −25%.' },
    { id: 'long-ear', name: 'Long Ear Array', desc: 'Scan range +60%, tuning window wider.' },
  ] },
  { act: 2, options: [
    { id: 'thick-hull', name: 'Relic Plating', desc: 'Hull +30 and collision loss halved.' },
    { id: 'rapid-cannon', name: 'Rapid Cannon', desc: 'Cannon cooldown −35%.' },
    { id: 'deep-tanks', name: 'Deep Tanks', desc: 'Fuel capacity +40.' },
  ] },
  { act: 3, options: [
    { id: 'missile-racks', name: 'Twin Racks', desc: 'Missiles +6, lock time −30%.' },
    { id: 'crystal-lens', name: 'Crystal Lens', desc: 'Cannon damage +40%.' },
    { id: 'quiet-drive', name: 'Quiet Drive', desc: 'Cruise fuel burn −50%.' },
  ] },
];
