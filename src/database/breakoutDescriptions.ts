/** Actual game behavior. These are explicit arcade analogies, not literal canon powers. */
export const breakoutDescriptions: Record<string, string> = {
  'power:blood-spear':
    'A physical blood spear consumes 12 collected blood tokens and must collide to deal damage. No unlimited weapons or Full Devil Blood Rain are granted.',
  'power:blood-hammer':
    'A close hammer strike costs 20 blood tokens and requires a ball within 100 units of a live block. It cannot conjure blood from untouched blocks or hit the whole board.',
  'aki-hayakawa:curse-devil-contract':
    'Three separate close nail strikes must mark the same block. Only the third triggers 70 extra damage and consumes a finite contract use. Three uses per run are an explicit arcade abstraction, not three literal years of life. No instant curse from across the board.',
  'aki-hayakawa:future-devil-contract':
    'A two-second straight-line landing hint, reflecting side walls but ignoring later collisions. Does not stop time or move the paddle. Future’s residence in his right eye is the story contract; the cooldown is game balance.',
  'himeno:ghost-devil-contract':
    'A readability outline of one intangible hand follows one ball and intercepts two crossing boss bullets over three seconds. It vanishes when that ball is lost. No free full Ghost, eye restoration, or all-ball protection.',
  'kishibe:knife-throw':
    'One fast, narrow physical knife projectile. Not a magic cutting wave or an invented effect of his Knife Devil contract.',
  'kishibe:close-quarters-combat':
    'One strike requires a ball within 75 units of a live block. It deals local damage and adds a bounded upward ball impulse. No arbitrary teleport, healing or undocumented Devil power.',

  'subaru:shamak':
    'Early Subaru’s smoke curtain scrambles guardian targeting for three seconds. Existing bullets, boss motion and balls keep moving normally. Not a time stop. This kit predates his broken Gate.',
  'emilia:ice-brand-arts':
    'Conjure ice blades for three close strikes around a ball already within 100 units of a block. Without a close ball the cast is rejected without cost. No global freeze or free Puck summon.',
  'emilia:huma':
    'A stationary three-hit barrier at the cast position intercepts incoming guardian bullets for up to four seconds. It does not rescue lost balls or follow the paddle.',
  'rem:morningstar':
    'A visible chain-tethered spiked weapon travels to the target and returns to the paddle. It hits each crossed block once per cast, never becoming an independent extra ball.',
  'rem:healing-magic':
    'Water healing restores one arcade life below the cap. It deals no damage and cannot resurrect, remove every curse or restore a broken Gate.',
  'ram:fura':
    'A narrow, fast visible wind projectile must collide to cut a block. No all-screen wind damage.',
  'ram:el-fura':
    'A stronger piercing wind path costs more energy and leaves two seconds of reduced paddle handling as an explicit arcade exertion cost for horn-severed Ram.',
  'beatrice:minya':
    'A crystalline mana projectile splits into three smaller visible stakes on collision. Fragments do not recursively split. Damage, count and range are bounded arcade rules, not instant death.',
  'beatrice:barrier-conjuration':
    'A wide stationary magical wall absorbs two guardian bullets before breaking, lasting at most three seconds. Not universal invulnerability or a bottom catch field.',
  'cha-hae-in:sword-dance':
    'Four fast, equal-power sword strikes travel between nearby blocks, stopping at gaps. Unlike Constant Flux, it does not grow in strength or conjure water.',
  'cha-hae-in:sword-of-light':
    'A narrow aimed sword-light path deals cutting damage. Range is an explicit arcade abstraction, not a claim of an infinite laser.',
  'choi-jong-in:flame-spear':
    'Three shaped-fire projectiles travel on diverging paths. They must collide to damage blocks; casting does not immediately hit the whole formation.',
  'choi-jong-in:flame-prison':
    'A stationary visible burning net damages locally and intercepts only boss bullets that enter it. It does not globally freeze time or guarantee a seal on stronger enemies.',
  'baek-yoonho:beast-transformation':
    'Five seconds of stronger physical ball impacts. The paddle is not enlarged and no independent tiger is summoned. This is an arcade analogy for Baek’s physical transformation.',
  'baek-yoonho:eyes-of-the-beast':
    'Reveals remaining block HP and a straight-line landing hint for five seconds. The hint reflects side walls but ignores future block impacts. It does not aim or move the paddle.',
  'igris:swordsmanship':
    'Two narrow parallel sword paths split the total damage. Swordsmanship is a descriptive canon skill, not an invented named energy attack.',
  'igris:ruler-s-hand':
    'One second of weaker telekinetic force on the closest ball. No all-ball gravity well, resurrection, or Shadow Monarch powers.',
  'jinwoo:shadow-extraction':
    'Arcade Shadow Monarch mechanic: destroyed blocks leave temporary remnants. Consume up to three to raise marked temporary companion balls. No remnant means no extraction. Bricks are not canon living beings.',
  'jinwoo:shadow-exchange':
    'Pre-full-inheritance Shadow Exchange analogy: swap the original ball’s position with an active extracted shadow ball. A real shadow destination is required. Velocities are preserved; no arbitrary rescue warp.',
  'jinwoo:ruler-s-authority':
    'Telekinetic arcade control: for two seconds, apply bounded force to the one ball nearest a fixed target point. Unlike a gravity well, it does not pull every ball.',
  'denji:chainsaw-transformation':
    'Starter-cord arcade state: costs 10 blood tokens, lasts up to six seconds and drains reserve. Physical ball impacts gain damage; no generic paddle enlargement. Pochita is Denji’s heart, not a second equipped contract.',
  'denji:chainsaw-rush':
    'Requires the active chainsaw state. A narrow, directed cutting attack consumes five blood tokens. Not a free transformation or a generic long-duration rush buff.',
  'denji:blood-consumption':
    'Consume 30 collected arcade blood tokens to restore one life below the cap. Does not damage blocks, steal health or conjure blood from an untouched enemy. Resource tokens are game abstractions.',
  'naruto:rasenshuriken':
    'Later-Shippuden thrown-technique analogy: launches a visible spinning projectile. It must actually collide before a local wind burst damages blocks. It is not an instant screen-wide cutting row.',
  'piccolo:hellzone-grenade':
    'Six visible ki orbs surround a fixed target point, suspend for 0.8 seconds, then converge along physical paths. No damage during suspension; moving targets can evade.',
  'tanjiro:water-breathing-constant-flux':
    'A five-step flowing sword sequence visits nearby blocks over time. Momentum raises each successive strike’s damage. It stops at gaps and does not conjure literal water.',
  'giyu:water-breathing-dead-calm':
    'A local defensive sword zone intercepts approaching boss bullets near the paddle. It neither freezes distant bullets nor creates a global ball-catch barrier.',
  'law:shambles':
    'ROOM analogy: two actual balls within 300 game units exchange positions without changing their velocities. No second object or an out-of-range object means the attempt is rejected without cost.',
  'law:gamma-knife':
    'An internal-damage arcade strike damages a selected block/guardian without granting health, blood, safety meter or a barrier. Gamma Knife is not life-steal.',
};
