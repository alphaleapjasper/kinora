import type { Camera, Format, Project, Shot } from "./types";
import { createProject, makeCharacter, makeScene, FORMAT_META, buildGraph, pipelineFor } from "./project";
import { getStyle } from "./styles";

export type Genre =
  | "Drama" | "Horror" | "Romance" | "Comedy" | "Sci-fi" | "Fantasy"
  | "Kids" | "Education" | "Product ad" | "UGC ad" | "Explainer"
  | "Music" | "Food" | "Travel" | "Motivation" | "History" | "Business";

export const GENRES: Genre[] = [
  "Drama", "Kids", "Product ad", "UGC ad", "Education", "Explainer", "Comedy", "Horror",
  "Romance", "Sci-fi", "Fantasy", "Music", "Food", "Travel", "Motivation", "History", "Business",
];

type S = [title: string, narration: string, visual: string, shot: Shot, camera: Camera, dur: number, characters?: string[]];

export interface Template {
  id: string;
  title: string;
  tagline: string;
  genre: Genre;
  format: Format;
  style: string;
  difficulty: "Beginner" | "Intermediate" | "Pro";
  remixes: number;
  featured?: boolean;
  slots: { key: string; label: string; placeholder: string; default: string }[];
  cast: { name: string; description: string; voice?: string }[];
  scenes: S[];
  music?: string;
}

export const TEMPLATES: Template[] = [
  {
    id: "lighthouse", title: "The Last Lighthouse Keeper", tagline: "A quiet, cinematic short about one final night on duty.", genre: "Drama", format: "short", style: "cinematic", difficulty: "Beginner", remixes: 12840, featured: true,
    slots: [{ key: "hero", label: "Main character", placeholder: "an old keeper named Elias", default: "Elias" }],
    cast: [{ name: "{hero}", description: "weathered lighthouse keeper in his seventies, grey beard, navy wool sweater, yellow raincoat", voice: "Gravelly, gentle" }],
    scenes: [
      ["The last night", "For forty years, {hero} kept the light burning.", "a lone lighthouse on a cliff at dusk, storm clouds rolling in over the sea", "wide", "push-in", 4, ["{hero}"]],
      ["The stairs", "Tonight, the ships would stop needing him.", "{hero} climbing a spiral staircase, lantern in hand", "medium", "tilt", 4, ["{hero}"]],
      ["The letter", "The letter said the light would go automatic.", "close-up of a letter on a wooden desk by a window, rain on the glass", "close-up", "static", 3],
      ["One more ship", "But out in the storm, one small boat was lost.", "a tiny fishing boat tossed by waves at night, lighthouse beam sweeping", "wide", "tracking", 4],
      ["Keeper", "So {hero} lit the lamp by hand, one last time.", "{hero} lighting the great lamp, warm golden glow on his face", "close-up", "push-in", 4, ["{hero}"]],
      ["Home", "And the boat came home.", "the boat reaching the harbor at dawn, lighthouse glowing on the cliff", "aerial", "pull-out", 5],
    ],
    music: "melancholic piano",
  },
  {
    id: "heiress", title: "Micro-drama: The Secret Heiress", tagline: "Vertical episode with a cliffhanger every 10 seconds.", genre: "Drama", format: "drama", style: "cinematic", difficulty: "Intermediate", remixes: 9310, featured: true,
    slots: [{ key: "heroine", label: "Heroine", placeholder: "Mia", default: "Mia" }, { key: "rival", label: "Rival", placeholder: "Victoria", default: "Victoria" }],
    cast: [
      { name: "{heroine}", description: "young waitress, mid-twenties, dark curly hair in a bun, simple black uniform", voice: "Soft but determined" },
      { name: "{rival}", description: "elegant heiress, sleek blonde bob, white designer suit, pearl earrings", voice: "Cold, polished" },
    ],
    scenes: [
      ["Spilled", "{rival}: You just ruined a ten-thousand-dollar suit.", "{heroine} spills wine on {rival} at a luxury gala", "medium", "handheld", 4, ["{heroine}", "{rival}"]],
      ["Fired", "{heroine}: I'm sorry, I'll pay for it. {rival}: With what?", "close-up of {heroine} trembling, guests whispering behind", "close-up", "push-in", 4, ["{heroine}"]],
      ["The lawyer", "A stranger in a grey suit has been watching all night.", "a lawyer with a leather folder steps out of the crowd", "medium", "tracking", 3],
      ["The will", "Lawyer: Miss {heroine}, your grandfather owned this hotel.", "lawyer hands {heroine} an old envelope with a wax seal", "close-up", "static", 4, ["{heroine}"]],
      ["Cliffhanger", "{rival}: That's impossible. That hotel is MINE.", "{rival} snatching the envelope, freeze frame on her shocked face", "close-up", "push-in", 4, ["{rival}"]],
    ],
    music: "tense strings",
  },
  {
    id: "two-line-horror", title: "Two-Line Horror", tagline: "The creepiest stories fit in two sentences.", genre: "Horror", format: "short", style: "noir", difficulty: "Beginner", remixes: 7420,
    slots: [{ key: "place", label: "Setting", placeholder: "an empty farmhouse", default: "an empty farmhouse" }],
    cast: [],
    scenes: [
      ["Alone", "I live alone in {place}.", "night exterior of {place}, a single lit window, fog", "wide", "push-in", 4],
      ["Goodnight", "Every night I say goodnight to the empty rooms.", "dark hallway, moonlight through venetian blinds", "medium", "tracking", 4],
      ["The reply", "Last night, something said goodnight back.", "a doorway at the end of the hallway, pitch black, something faintly visible", "close-up", "push-in", 5],
    ],
    music: "low drone",
  },
  {
    id: "rain-meet", title: "Meet-Cute in the Rain", tagline: "Two strangers, one umbrella.", genre: "Romance", format: "short", style: "cinematic", difficulty: "Beginner", remixes: 5120,
    slots: [{ key: "city", label: "City", placeholder: "Paris", default: "Tokyo" }],
    cast: [
      { name: "Hana", description: "woman in a camel trench coat, short black hair, red scarf" },
      { name: "Leo", description: "man in a denim jacket, messy brown hair, carrying a sketchbook" },
    ],
    scenes: [
      ["Downpour", "Rain in {city} never asks permission.", "busy crosswalk in {city} at night, neon reflections in puddles", "wide", "static", 4],
      ["No umbrella", "Neither did he.", "Leo shielding his sketchbook under his jacket", "medium", "handheld", 3, ["Leo"]],
      ["Shared", "Hana: It's big enough for two.", "Hana tilts her red umbrella over Leo", "medium", "push-in", 4, ["Hana", "Leo"]],
      ["The sketch", "He drew her before the light turned green.", "close-up of the sketchbook with a drawing of Hana", "close-up", "static", 4, ["Leo"]],
    ],
    music: "soft jazz",
  },
  {
    id: "bedtime", title: "Bedtime Story with a Friendly Guide", tagline: "A gentle narrated tale that teaches a value.", genre: "Kids", format: "story", style: "watercolor", difficulty: "Beginner", remixes: 15400, featured: true,
    slots: [{ key: "guide", label: "Guide character", placeholder: "a sleepy owl named Pip", default: "Pip the owl" }, { key: "value", label: "Lesson", placeholder: "sharing", default: "kindness" }],
    cast: [{ name: "{guide}", description: "small round owl with big kind eyes, soft cream feathers, tiny blue scarf", voice: "Gentle, cozy" }],
    scenes: [
      ["Hello", "Hello, little one. I'm {guide}. Shall we have a story about {value}?", "{guide} on a moonlit branch outside a child's window", "medium", "push-in", 5, ["{guide}"]],
      ["The forest", "In the whispering forest lived a tiny rabbit with a big problem.", "watercolor forest at twilight, fireflies, a little rabbit", "wide", "pan", 5],
      ["The choice", "The rabbit had one carrot left, and a hungry friend.", "rabbit holding a carrot, a hedgehog looking hungry", "medium", "static", 5],
      ["Kindness", "So she broke it in two, and it felt like a sunrise inside.", "rabbit and hedgehog sharing the carrot, warm light", "close-up", "push-in", 5],
      ["Goodnight", "That's {value}. Goodnight, little one.", "{guide} tucks its head under its wing, stars twinkling", "medium", "pull-out", 5, ["{guide}"]],
    ],
    music: "lullaby music box",
  },
  {
    id: "science-kids", title: "Science Lesson for Little Ones", tagline: "Animated lesson with a quiz ending. Kids-safe by default.", genre: "Education", format: "kids", style: "3d-animation", difficulty: "Beginner", remixes: 11230, featured: true,
    slots: [{ key: "topic", label: "Topic", placeholder: "the water cycle", default: "the water cycle" }, { key: "age", label: "Age", placeholder: "6–7", default: "6–7" }],
    cast: [{ name: "Drip", description: "a cheerful blue raindrop with big eyes and a tiny smile", voice: "Bright, friendly" }],
    scenes: [
      ["Hook", "Hi! I'm Drip. Want to see where rain comes from? Let's explore {topic}!", "Drip waving on a leaf in a sunny garden", "medium", "push-in", 5, ["Drip"]],
      ["Step 1", "The sun warms the ocean, and I float up into the sky. That's evaporation!", "Drip rising from a sparkling ocean as sunbeams shine", "wide", "tilt", 6, ["Drip"]],
      ["Step 2", "Up high it's cold, so we huddle into a cloud. That's condensation!", "many raindrops hugging together inside a fluffy cloud", "medium", "orbit", 6, ["Drip"]],
      ["Step 3", "When the cloud gets heavy, we fall as rain. That's precipitation!", "raindrops sliding down from a cloud onto a green hill", "wide", "pan", 6, ["Drip"]],
      ["Quiz", "Quick quiz! What do we call it when water rises into the sky?", "Drip holding up three answer cards, colorful classroom background", "medium", "static", 6, ["Drip"]],
    ],
    music: "playful ukulele",
  },
  {
    id: "abc-song", title: "Alphabet Sing-Along", tagline: "Catchy animated song with big letters and friendly animals.", genre: "Kids", format: "kids", style: "flat-2d", difficulty: "Beginner", remixes: 8630,
    slots: [{ key: "theme", label: "Theme", placeholder: "jungle animals", default: "jungle animals" }],
    cast: [],
    scenes: [
      ["A is for…", "A is for alligator, snapping in the sun!", "big bouncing letter A next to a smiling cartoon alligator, {theme} background", "medium", "static", 4],
      ["B is for…", "B is for butterfly, having lots of fun!", "big letter B with a colorful butterfly fluttering around it", "medium", "pan", 4],
      ["C is for…", "C is for crocodile, cousin number one!", "letter C with a crocodile wearing sunglasses", "medium", "push-in", 4],
      ["Sing again", "Now let's sing it all again, everyone!", "all letters dancing in a row with the animals", "wide", "pull-out", 4],
    ],
    music: "upbeat kids pop",
  },
  {
    id: "product-hero", title: "Product Hero Ad (15s)", tagline: "Hook → hero shot → benefit → offer. Built for paid social.", genre: "Product ad", format: "ad", style: "cinematic", difficulty: "Beginner", remixes: 21300, featured: true,
    slots: [{ key: "product", label: "Product", placeholder: "pistachio croissant", default: "pistachio croissant" }, { key: "benefit", label: "Key benefit", placeholder: "flaky, buttery, baked at 6am", default: "flaky, buttery, baked fresh at 6am" }, { key: "offer", label: "Offer / CTA", placeholder: "2 for $5 this week", default: "2 for $5 this week" }],
    cast: [],
    scenes: [
      ["Hook", "Stop scrolling. You need to see this {product}.", "extreme close-up of the {product}, steam rising, dramatic backlight", "extreme close-up", "push-in", 2.5],
      ["Hero", "Meet the {product}.", "the {product} on a marble pedestal rotating slowly, studio light", "medium", "orbit", 3],
      ["Benefit", "{benefit}.", "macro shot showing texture and detail of the {product}", "close-up", "tracking", 3.5],
      ["In life", "Made for your mornings.", "hands reaching for the {product} in a sunlit café", "medium", "handheld", 3],
      ["Offer", "{offer}. Tap to order.", "product with bold offer text space, brand colors", "medium", "static", 3],
    ],
    music: "punchy modern beat",
  },
  {
    id: "ugc-testimonial", title: "UGC Testimonial", tagline: "Authentic creator-style review that converts.", genre: "UGC ad", format: "ad", style: "ugc", difficulty: "Beginner", remixes: 17650, featured: true,
    slots: [{ key: "product", label: "Product", placeholder: "a sleep mask", default: "a weighted sleep mask" }, { key: "problem", label: "Problem it solves", placeholder: "I couldn't sleep", default: "I was waking up at 3am every night" }],
    cast: [{ name: "Jess", description: "friendly woman in her late twenties, oversized hoodie, hair in a claw clip, natural makeup", voice: "Casual, genuine" }],
    scenes: [
      ["Hook", "Jess: Okay, I need to talk about this because it actually worked.", "Jess talking to the phone camera in her bedroom, morning light", "medium", "handheld", 3, ["Jess"]],
      ["Problem", "Jess: {problem}. I tried everything.", "Jess sitting on bed looking tired, messy sheets", "medium", "handheld", 3.5, ["Jess"]],
      ["Discovery", "Jess: Then my friend sent me {product}.", "Jess unboxing {product}, close on hands", "close-up", "handheld", 3, ["Jess"]],
      ["Result", "Jess: Two weeks later? I sleep through the night.", "Jess stretching happily by a sunny window", "medium", "handheld", 3.5, ["Jess"]],
      ["CTA", "Jess: Link's below. Thank me later.", "Jess pointing down at the screen, smiling", "close-up", "handheld", 2.5, ["Jess"]],
    ],
    music: "light lo-fi",
  },
  {
    id: "before-after", title: "Before → After Transformation", tagline: "Satisfying transformation reveal with a beat drop.", genre: "Product ad", format: "reel", style: "ugc", difficulty: "Beginner", remixes: 6840,
    slots: [{ key: "subject", label: "What transforms", placeholder: "a messy closet", default: "a messy home office" }],
    cast: [],
    scenes: [
      ["Before", "This was {subject} three days ago.", "{subject}, cluttered and chaotic, flat light", "wide", "static", 3],
      ["Work", "One weekend. Zero excuses.", "fast montage of hands sorting, cleaning, building", "close-up", "handheld", 3],
      ["Beat drop", "And now…", "camera whip pan, motion blur", "medium", "pan", 1.5],
      ["After", "Worth it.", "{subject} transformed, clean, warm light, plants", "wide", "push-in", 4],
    ],
    music: "build-up and drop",
  },
  {
    id: "app-launch", title: "App Launch Teaser", tagline: "Futuristic teaser for a product launch.", genre: "Product ad", format: "ad", style: "neon", difficulty: "Intermediate", remixes: 3920,
    slots: [{ key: "app", label: "App name", placeholder: "Nova", default: "Nova" }, { key: "promise", label: "Promise", placeholder: "your inbox, finally quiet", default: "your inbox, finally quiet" }],
    cast: [],
    scenes: [
      ["Noise", "Notifications. Everywhere.", "a phone buried under floating glowing notification bubbles", "close-up", "orbit", 3],
      ["Silence", "Until now.", "bubbles freeze and dissolve into light particles", "medium", "push-in", 3],
      ["Reveal", "Introducing {app}.", "{app} logo forming from neon light in a dark city", "wide", "pull-out", 3],
      ["Promise", "{promise}.", "calm phone screen with a clean interface, soft glow", "close-up", "static", 3],
      ["Date", "Available Monday.", "skyline at night with a giant neon billboard", "aerial", "tracking", 3],
    ],
    music: "synthwave",
  },
  {
    id: "three-facts", title: "3 Facts You Didn't Know", tagline: "Fast-paced faceless facts short.", genre: "Education", format: "short", style: "documentary", difficulty: "Beginner", remixes: 24800, featured: true,
    slots: [{ key: "topic", label: "Topic", placeholder: "octopuses", default: "octopuses" }],
    cast: [],
    scenes: [
      ["Hook", "Three facts about {topic} that sound fake, but aren't.", "dramatic reveal of {topic} in their natural environment", "wide", "push-in", 3],
      ["Fact 1", "Number one will change how you see them forever.", "close-up detail of {topic}", "close-up", "tracking", 4],
      ["Fact 2", "Number two: scientists only figured this out recently.", "researchers observing {topic} in a lab", "medium", "pan", 4],
      ["Fact 3", "And number three is the strangest of all.", "slow-motion macro shot of {topic}", "extreme close-up", "push-in", 4],
      ["Outro", "Follow for more things you didn't know.", "{topic} disappearing into the distance", "wide", "pull-out", 3],
    ],
    music: "curious plucks",
  },
  {
    id: "explain-60", title: "Explain It in 60 Seconds", tagline: "Clear motion-graphics explainer for any concept.", genre: "Explainer", format: "explainer", style: "flat-2d", difficulty: "Beginner", remixes: 9850,
    slots: [{ key: "concept", label: "Concept", placeholder: "compound interest", default: "compound interest" }],
    cast: [],
    scenes: [
      ["Question", "What is {concept}, and why should you care?", "bold question mark morphing into an icon for {concept}", "medium", "static", 5],
      ["Simple version", "Here's the simple version.", "a friendly diagram building piece by piece", "wide", "pan", 8],
      ["Example", "Let's see it with a real example.", "animated example with simple numbers and arrows", "medium", "push-in", 10],
      ["Why it matters", "This is why it matters in your life.", "icons of everyday life connected by lines", "wide", "pull-out", 8],
      ["Recap", "Recap: three things to remember.", "three numbered cards sliding in", "medium", "static", 6],
    ],
    music: "light corporate",
  },
  {
    id: "history-minute", title: "History in a Minute", tagline: "Epic narrated history short.", genre: "History", format: "short", style: "cinematic", difficulty: "Intermediate", remixes: 7310,
    slots: [{ key: "event", label: "Event", placeholder: "the building of the pyramids", default: "the first flight at Kitty Hawk" }],
    cast: [],
    scenes: [
      ["Cold open", "Nobody believed it could be done.", "dramatic establishing shot of the era of {event}", "aerial", "push-in", 4],
      ["Context", "This is the story of {event}.", "period-accurate scene, people at work", "wide", "pan", 5],
      ["Struggle", "Failure after failure.", "close-ups of tired faces, broken attempts", "close-up", "handheld", 4],
      ["Moment", "Until one morning, everything changed.", "the pivotal moment of {event}, golden light", "wide", "tracking", 5],
      ["Legacy", "And the world was never the same.", "modern world echoing {event}", "aerial", "pull-out", 4],
    ],
    music: "epic orchestral",
  },
  {
    id: "recipe-reel", title: "Recipe Reel", tagline: "Overhead recipe in 20 seconds. Ingredients to first bite.", genre: "Food", format: "reel", style: "ugc", difficulty: "Beginner", remixes: 13200, featured: true,
    slots: [{ key: "dish", label: "Dish", placeholder: "garlic butter noodles", default: "garlic butter noodles" }],
    cast: [],
    scenes: [
      ["Hook", "The 10-minute {dish} I make every week.", "steaming bowl of {dish}, top-down, kitchen counter", "close-up", "push-in", 3],
      ["Ingredients", "Five ingredients. That's it.", "overhead of ingredients in small bowls on a wooden board", "wide", "static", 3],
      ["Cook", "Sizzle, toss, done.", "pan sizzling, hands tossing ingredients", "close-up", "handheld", 4],
      ["Plate", "Plate it like you mean it.", "plating {dish} with garnish", "close-up", "orbit", 3],
      ["Bite", "Save this for later.", "fork twirling a bite, cheese pull or sauce drip", "extreme close-up", "push-in", 3],
    ],
    music: "groovy funk",
  },
  {
    id: "travel-postcard", title: "Travel Postcard", tagline: "Dreamy destination montage with captions.", genre: "Travel", format: "reel", style: "cinematic", difficulty: "Beginner", remixes: 8120,
    slots: [{ key: "place", label: "Destination", placeholder: "Lisbon", default: "Lisbon" }],
    cast: [],
    scenes: [
      ["Arrival", "Postcard from {place}.", "sunrise over {place}, aerial view", "aerial", "push-in", 3],
      ["Streets", "Get lost on purpose.", "narrow streets of {place}, golden hour", "medium", "tracking", 3],
      ["Taste", "Eat where the locals eat.", "street food stall in {place}", "close-up", "handheld", 3],
      ["View", "Find the view.", "panoramic viewpoint over {place} at sunset", "wide", "pan", 4],
      ["Night", "Stay for the night.", "{place} at night, lights twinkling", "wide", "pull-out", 3],
    ],
    music: "acoustic guitar",
  },
  {
    id: "lofi", title: "Lo-fi Music Visualizer", tagline: "Looping anime scene for a chill track.", genre: "Music", format: "music", style: "anime", difficulty: "Beginner", remixes: 6020,
    slots: [{ key: "mood", label: "Mood", placeholder: "rainy study night", default: "rainy study night" }],
    cast: [{ name: "Kai", description: "student with headphones, oversized green sweater, short dark hair" }],
    scenes: [
      ["Window", "", "{mood}, rain on the window, city lights blurred outside", "wide", "static", 6],
      ["Desk", "", "Kai studying at a desk with a desk lamp and a sleeping cat", "medium", "push-in", 6, ["Kai"]],
      ["Close", "", "close-up of steaming tea and open notebook", "close-up", "static", 6],
      ["Sky", "", "rooftops under a starry sky, a train passing", "wide", "pan", 6],
    ],
    music: "lo-fi hip hop",
  },
  {
    id: "neon-mv", title: "Neon Music Video", tagline: "High-energy cuts synced to the beat.", genre: "Music", format: "music", style: "neon", difficulty: "Intermediate", remixes: 4410,
    slots: [{ key: "artist", label: "Artist", placeholder: "NOVA", default: "NOVA" }],
    cast: [{ name: "{artist}", description: "singer with silver jacket, platinum hair, reflective sunglasses" }],
    scenes: [
      ["Intro", "", "{artist} walking through a neon tunnel", "wide", "tracking", 3, ["{artist}"]],
      ["Verse", "", "{artist} singing into a vintage mic, rain and neon", "close-up", "orbit", 4, ["{artist}"]],
      ["Drop", "", "crowd jumping under lasers", "wide", "handheld", 3],
      ["Hook", "", "{artist} on a rooftop, city skyline glowing behind", "medium", "push-in", 4, ["{artist}"]],
      ["Outro", "", "neon sign flickering off", "close-up", "static", 3],
    ],
    music: "electro pop",
  },
  {
    id: "motivation", title: "Daily Motivation", tagline: "Powerful quote with cinematic B-roll.", genre: "Motivation", format: "short", style: "cinematic", difficulty: "Beginner", remixes: 19700,
    slots: [{ key: "theme", label: "Theme", placeholder: "starting before you're ready", default: "starting before you're ready" }],
    cast: [{ name: "Runner", description: "athlete in a grey hoodie, determined expression" }],
    scenes: [
      ["Dawn", "Nobody is coming to start it for you.", "runner tying shoes at dawn, cold breath", "close-up", "static", 4, ["Runner"]],
      ["Climb", "{theme}.", "runner sprinting up stadium stairs", "wide", "tracking", 4, ["Runner"]],
      ["Doubt", "The doubt never fully leaves.", "runner pausing, hands on knees", "medium", "handheld", 3, ["Runner"]],
      ["Summit", "You just get louder than it.", "runner reaching the top as the sun rises", "wide", "pull-out", 5, ["Runner"]],
    ],
    music: "inspirational build",
  },
  {
    id: "scifi-cold-open", title: "Sci-fi Cold Open", tagline: "30 seconds that make people need episode one.", genre: "Sci-fi", format: "short", style: "neon", difficulty: "Pro", remixes: 3650,
    slots: [{ key: "ship", label: "Ship name", placeholder: "Odyssey", default: "Halcyon" }],
    cast: [{ name: "Captain Reyes", description: "starship captain, buzz-cut hair, scar on left cheek, worn flight jacket", voice: "Calm under pressure" }],
    scenes: [
      ["Signal", "Day 400 aboard the {ship}. Then the signal came.", "starship drifting past a gas giant", "wide", "orbit", 4],
      ["Bridge", "Captain Reyes: Play it again.", "Captain Reyes on a dim bridge lit by holograms", "medium", "push-in", 4, ["Captain Reyes"]],
      ["Message", "Voice: Do not come home.", "waveform hologram pulsing red", "close-up", "static", 3],
      ["Decision", "Captain Reyes: Set a course for Earth.", "Captain Reyes staring out the viewport at a distant blue planet", "close-up", "push-in", 4, ["Captain Reyes"]],
    ],
    music: "dark synth",
  },
  {
    id: "fantasy-trailer", title: "Fantasy Quest Trailer", tagline: "Epic trailer with a hero, a map, and a dragon.", genre: "Fantasy", format: "short", style: "3d-animation", difficulty: "Intermediate", remixes: 5230,
    slots: [{ key: "hero", label: "Hero", placeholder: "Wren the young mapmaker", default: "Wren" }],
    cast: [{ name: "{hero}", description: "young mapmaker with freckles, auburn braid, green cloak, leather satchel of maps" }],
    scenes: [
      ["Legend", "They said the last map was lost forever.", "ancient library, dust floating in light beams", "wide", "push-in", 4],
      ["Found", "{hero} found it.", "{hero} unrolling a glowing map", "close-up", "push-in", 3, ["{hero}"]],
      ["Journey", "Across mountains no one had crossed.", "{hero} on a cliff edge overlooking misty peaks", "aerial", "orbit", 4, ["{hero}"]],
      ["Dragon", "Toward something that was waiting.", "a dragon's eye opening in a dark cave", "extreme close-up", "static", 3],
      ["Title", "This spring.", "title card over a sweeping fantasy landscape", "wide", "pull-out", 3],
    ],
    music: "epic orchestral",
  },
  {
    id: "office-sketch", title: "Sketch Comedy: Office Edition", tagline: "Relatable workplace comedy with a twist ending.", genre: "Comedy", format: "reel", style: "3d-animation", difficulty: "Beginner", remixes: 10450,
    slots: [{ key: "situation", label: "Situation", placeholder: "the reply-all email", default: "the meeting that could have been an email" }],
    cast: [
      { name: "Dave", description: "middle manager, bald, tie too short, coffee mug that says 'Boss'" },
      { name: "Priya", description: "designer, round glasses, yellow cardigan, unimpressed expression" },
    ],
    scenes: [
      ["Setup", "Dave: Quick sync, everyone. Should only take an hour.", "Dave standing in a glass meeting room with a laptop", "medium", "static", 3, ["Dave"]],
      ["Reaction", "Priya: …an hour.", "Priya's deadpan stare at the camera", "close-up", "push-in", 2, ["Priya"]],
      ["Escalate", "Dave: Agenda item one of fourteen.", "a giant scroll of agenda unrolling across the room", "wide", "pan", 3, ["Dave"]],
      ["Twist", "Dave: …oh wait, this was {situation}.", "everyone freezes, Dave realizing", "medium", "push-in", 3, ["Dave", "Priya"]],
    ],
    music: "comedic pizzicato",
  },
  {
    id: "local-business", title: "Local Business Promo", tagline: "Warm 20s promo for any local business.", genre: "Business", format: "ad", style: "cinematic", difficulty: "Beginner", remixes: 7980,
    slots: [{ key: "business", label: "Business", placeholder: "Rosa's Bakery", default: "Rosa's Bakery" }, { key: "city", label: "Neighborhood", placeholder: "Brooklyn", default: "Brooklyn" }],
    cast: [{ name: "Rosa", description: "owner in her fifties, flour on apron, warm smile, silver hoop earrings", voice: "Warm, proud" }],
    scenes: [
      ["Open", "Every morning at 5am, the lights come on at {business}.", "shop front at dawn in {city}, lights flicking on", "wide", "push-in", 4],
      ["Craft", "Rosa: We do it the slow way. The right way.", "Rosa kneading dough, flour in the air", "close-up", "handheld", 4, ["Rosa"]],
      ["Community", "Your neighbors already know.", "regulars laughing at the counter", "medium", "tracking", 4],
      ["Invite", "Come say hi. {business}, {city}.", "Rosa waving from the doorway", "medium", "pull-out", 4, ["Rosa"]],
    ],
    music: "warm acoustic",
  },
  {
    id: "pet-monologue", title: "My Pet's Inner Monologue", tagline: "What your pet is really thinking. Guaranteed shares.", genre: "Comedy", format: "reel", style: "3d-animation", difficulty: "Beginner", remixes: 22100, featured: true,
    slots: [{ key: "pet", label: "Pet", placeholder: "a dramatic corgi named Biscuit", default: "Biscuit the corgi" }],
    cast: [{ name: "{pet}", description: "fluffy corgi with oversized ears, expressive eyebrows, red collar with a bone tag", voice: "Dramatic narrator" }],
    scenes: [
      ["Morning", "{pet}: Day 3,412. The human has left me again. For six whole minutes.", "{pet} staring dramatically at the front door", "medium", "push-in", 4, ["{pet}"]],
      ["Plan", "{pet}: Time to execute the plan.", "{pet} eyeing a couch cushion", "close-up", "static", 3, ["{pet}"]],
      ["Chaos", "{pet}: For justice.", "feathers everywhere, {pet} in the middle looking proud", "wide", "orbit", 3, ["{pet}"]],
      ["Return", "{pet}: Oh, hello. I have no idea what happened here.", "{pet} sitting perfectly still, feather on nose", "close-up", "push-in", 4, ["{pet}"]],
    ],
    music: "sneaky comedy",
  },
];

export function getTemplate(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

function fill(text: string, values: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? `{${k}}`);
}

export function slotDefaults(t: Template): Record<string, string> {
  return Object.fromEntries(t.slots.map((s) => [s.key, s.default]));
}

/** Instantiate a template into a new project, filling recipe slots. */
export function projectFromTemplate(t: Template, values: Record<string, string> = {}): Project {
  const v = { ...slotDefaults(t), ...values };
  const style = getStyle(t.style);
  const cast = t.cast.map((c, i) => makeCharacter(fill(c.name, v), fill(c.description, v), c.voice, i));
  const scenes = t.scenes.map(([title, narration, visual, shot, camera, dur, chars]) =>
    makeScene(
      { title: fill(title, v), narration: fill(narration, v), visual: fill(visual, v), shot, camera, durationSec: dur, characters: (chars ?? []).map((c) => fill(c, v)) },
      cast,
    ),
  );
  const meta = FORMAT_META[t.format];
  return createProject({
    title: fill(t.title, v),
    logline: fill(t.tagline, v),
    format: t.format,
    aspect: meta.aspect,
    templateId: t.id,
    bible: { style: { preset: style.id, notes: "", palette: style.palette }, cast },
    scenes,
    graph: buildGraph(pipelineFor(t.format)),
    slots: t.slots.map((s) => ({ key: s.key, label: s.label, value: v[s.key], placeholder: s.placeholder })),
    audio: {
      music: { mood: t.music ?? "uplifting", title: "Original score", volume: 0.6 },
      voiceover: t.scenes.some((s) => s[1].trim().length > 0),
      captions: t.format === "reel" || t.format === "ad" || t.format === "short" ? "bold-pop" : t.format === "kids" ? "subtitle" : null,
    },
  });
}

export function templateDuration(t: Template): number {
  return t.scenes.reduce((a, s) => a + s[5], 0);
}
