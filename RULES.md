# Catan Island — Official Game Rules

This document defines the complete Catan rules enforced by the shared game engine (`shared/src/engine.ts`) for both human players and AI bots.

---

## 1. Objective & Victory Points
- The first player to reach the **Victory Point (VP) Goal** on **their own turn** wins the match (default: `10 VP` on Classic/Expanded, `11–13 VP` on larger maps, configurable in Match Rules).
- **Sources of Victory Points**:
  - **Settlement**: `1 VP` each (max 5 per player)
  - **City**: `2 VP` each (max 4 per player; upgrading a settlement returns 1 settlement to supply)
  - **Longest Road**: `2 VP` (first player to reach 5+ continuous road segments; stolen only by strictly beating the current holder's road length)
  - **Largest Army**: `2 VP` (first player to play 3+ Knight cards; stolen only by strictly beating the current holder's knight count)
  - **Victory Point Development Cards**: `1 VP` each (kept hidden from other players until you win; counted immediately even on the turn bought)
- **Own-Turn Win Rule**: You can only win on your own turn. If an opponent's move gives you enough VP off-turn (e.g., splitting another player's Longest Road), you win as soon as your turn begins.

---

## 2. Setup Phase (Snake Draft)
1. Player turn order is randomized at the start of the match.
2. **Round 1 (Forward: Player 1 → Player N)**: Each player places **1 Settlement** on any unoccupied intersection following the **Distance Rule**, followed immediately by **1 Road** touching that just-placed settlement.
3. **Round 2 (Reverse: Player N → Player 1)**: Each player places their **2nd Settlement** and **2nd Road** touching that settlement.
4. **Starting Resources**: Each player immediately receives **1 resource card** from each terrain hex touching their **2nd settlement** (Desert & Sea produce nothing; Gold River grants a resource).
5. **Distance Rule**: No settlement may be placed adjacent to any existing settlement or city (there must always be at least 2 road edges between any two buildings).

---

## 3. Turn Structure
Each turn consists of:
1. **Optional Pre-Roll Knight**: The active player may play a Knight Development Card *before* rolling the dice (still counts toward the 1-dev-card-per-turn limit).
2. **Roll Dice (2d6)**:
   - **Standard Dice**: Two independent 6-sided dice.
   - **Balanced Dice (Optional Rule)**: Draws from a shuffled 36-card deck containing all 36 combinations of 2d6 (`[1,1]`–`[6,6]`), automatically reshuffling when 5 cards remain so players cannot card-count the end of the deck.
3. **Resource Production (Roll ≠ 7)**:
   - Every land hex with a matching number token **without the Robber** produces resources for adjacent buildings:
     - **Settlement**: `+1` resource
     - **City**: `+2` resources
   - **Gold River Hex**: Any player with a settlement (`+1`) or city (`+2`) on a rolled Gold River chooses any resource(s) of their choice from the bank.
4. **Robber Activation (Roll = 7)**:
   - **Discard**: Every player holding **more than the Discard Limit** (default `7` cards for 2–4P, `9` cards for 5–8P, configurable in Match Rules) must discard **half their hand, rounded down**.
   - **Move Robber**: The active player must move the Robber to a **different** land hex (cannot stay on the same hex or move onto sea).
   - **Steal**: The active player steals **1 random resource card** from an opponent who has a settlement or city adjacent to the new Robber hex and at least 1 card in hand.
   - **Friendly Robber (Optional Rule)**: When enabled, players with `≤ 2` public VP cannot be robbed.
5. **Main Phase** (in any order, as many times as you can afford):
   - Trade with the Bank / Ports
   - Trade with other Players
   - Build Roads, Settlements, Cities
   - Buy Development Cards
   - Play at most **1** non-VP Development Card (cannot be played on the same turn it was bought)
6. **End Turn**: Clears active trade offers and passes the turn to the next player.

---

## 4. Building Costs & Placement Rules
| Piece | Cost | Max Supply | Placement Rule |
| :--- | :--- | :---: | :--- |
| **Road** | 1 Lumber, 1 Brick | 15 | Must connect to your own road or building; cannot continue *through* an opponent's settlement or city. |
| **Settlement** | 1 Lumber, 1 Brick, 1 Wool, 1 Grain | 5 | Must obey the **Distance Rule** and touch at least one of your own roads. |
| **City** | 2 Grain, 3 Ore | 4 | Must upgrade one of your existing settlements (returns settlement to supply). |
| **Development Card** | 1 Wool, 1 Grain, 1 Ore | Scaled deck | Drawn face-down; non-VP cards cannot be played on the same turn bought. |

---

## 5. Trading Rules (Colonist.io Style)
- **No Same-Resource Trades**: You cannot offer and request the same resource type in the same trade (e.g., Brick for Brick is strictly forbidden).
- **No Free Giveaways**: Both the offered side and the requested side must contain at least 1 resource card.
- **Active Player Restriction**: Only the active player may trade with the Bank/Ports or broadcast open trades; non-active players may only accept/decline or send a counter-offer directly to the active player (no trading between two non-active players).
- **Bank & Harbor Ports**:
  - Default Bank Rate: **4:1** (any 4 identical resources for 1 resource of your choice).
  - Generic Port (`3:1`): **3:1** for any resource once you have a settlement/city on that port.
  - Specific Resource Port (`2:1`): **2:1** for that specific resource once you have a settlement/city on that port.
  - Multi-card bank/port bundles are allowed in a single transaction as long as every offered resource is an exact multiple of your port rate and the total credits match the requested cards.
- **Two-Step Player Confirmation**: Responders click **✓** (Ready), **✗** (Decline), or **⇄ Counter**; the proposer selects which accepting player to finalize the swap with.

---

## 6. Development Cards
- **Limit**: At most **1 non-VP Development Card** may be played per turn, and never on the same turn it was purchased.
- **Knight**: Move the Robber, steal 1 random card from an adjacent opponent, and increment your Army count (`+1`). Playable before or after rolling dice.
- **Road Building**: Immediately build up to **2 free roads** (cannot be played if no legal road locations exist).
- **Year of Plenty**: Take any **2 resources** of your choice from the bank.
- **Monopoly**: Name 1 resource type; every other player must give you **all** cards of that resource in their hand.
- **Victory Point**: Automatically worth `+1 VP` (hidden until victory).

---

## 7. Longest Road & Largest Army
- **Longest Road (`+2 VP`)**:
  - Requires at least **5** continuous road segments without reusing any edge.
  - An opponent's settlement or city built on a vertex **splits** your road at that intersection.
  - To steal Longest Road, a player must **strictly exceed** the current holder's road length.
  - If the current holder's road is split below 5, they lose the award and it goes to the sole highest player with 5+ (or nobody if tied).
- **Largest Army (`+2 VP`)**:
  - Requires at least **3** played Knight cards.
  - To steal Largest Army, a player must **strictly exceed** the current holder's Knight count.
