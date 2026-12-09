import { energyProvidesOf, otherSeat } from "@colorless/engine";
import type {
  Card,
  RedactedCard,
  RedactedGame,
  RedactedGameOverReason,
  RedactedInPlay,
  SeatLogEntry,
} from "@colorless/schema";
import { LOBBY_FORFEIT_MS } from "@colorless/schema";
import { cardImageUrl } from "../lib/api";
import type {
  SimCardAction,
  SimMenu,
  SimMenuKind,
  SimOption,
  StagedAttach,
} from "./simulatorTypes";
import type { BuilderCard } from "../decks/cards";
import type { SimulatorEdit } from "./simulatorEdit";
import type { SimulatorOrder } from "./simulatorOrder";
import type { TableSource } from "./tableSource";
import { encodeFields, pixelText } from "./wire";
import {
  type RowKind,
  type TagArg,
  WIRE_ROWS,
  type WireRecord,
  type WireValue,
  wireRow,
} from "./wireFields";

const W = WIRE_ROWS.sim;

/** Why the game ended, as one line. A total `Record`, so a new reason is a compile error here. */
const GAME_OVER_DETAIL: Record<RedactedGameOverReason, string> = {
  prizesTaken: "All prize cards taken.",
  noPokemon: "No Pokémon left in play.",
  deckOut: "No cards left to draw.",
  conceded: "The match was forfeited.",
  // A card's printed win condition (N's Sigilyph "Victory Symbol").
  cardEffect: "A card's effect won the game.",
};

const encodeRow = (columns: WireValue[]) => encodeFields(columns.map((f) => pixelText(String(f))));

const RS = "\x1e";
const US = "\x1f";
const HINTS = {
  "setup:chooseFirst": "Choose who goes first.",
  "setup:place": "Drag a Basic Pokémon to your Active spot, then fill your Bench and press Ready.",
  "turn:action": "Attach Energy, play Trainers and Pokémon, then attack or end your turn.",
  "ko:takePrizes": "Take your Prize cards.",
  "ko:promote": "Choose a new Active Pokémon from your Bench.",
  "effect:choose": "Resolve the card effect.",
  gameOver: "The game is over.",
} as const;

/** What the simulator holds when it emits; the row builders read nothing else. */
export interface EmitState {
  src: TableSource | null;
  view: RedactedGame | null;
  names: { you: string; opponent: string } | undefined;
  online: boolean;
  turns: { index: number; count: number } | undefined;
  message: string;
  /** Moves once per refusal or new warning, so Lua pops each exactly once. */
  messageSerial: number;
  /** A standing problem (a failing save, a lost seat), shown without the pop. */
  warning: string;
  /** What changed since the last emit, for screen readers; "" when nothing did. */
  announce: string;
  pendingRareCandy: string | null;
  /** Cards dropped on a Pokémon while the engine asks the attach's card question. */
  stagedAttach?: StagedAttach | null;
  knockedOut: readonly string[];
  menu: SimMenu | null;
  menuId: number;
  cardOrder: SimulatorOrder;
  now: number;
}

/** One-shot events an emit takes, so each reaches Lua exactly once. */
export interface EmitEvents {
  /** "you" / "opponent" / "both" / "". */
  shuffled: string;
}

/** The staged Items/Supporters and the rest of each discard. */
export type TablePiles = Record<
  "you" | "opponent",
  { played: RedactedCard[]; discard: RedactedCard[] }
>;

/** One emit's rows with the handlers, artwork and info cards they mention.
 * The builders below write into a fresh frame and touch nothing else. */
export class EmitFrame {
  readonly rows: string[] = [];
  readonly handlers = new Map<string, () => void>();
  readonly art = new Map<string, string>();
  readonly menuArt: ([string, string] | null)[] = [];
  readonly infoIds = new Set<string>();
  private token = 0;
  row<K extends RowKind>(kind: K, record: WireRecord<K>, ...tag: TagArg<K>) {
    this.rows.push(encodeRow(wireRow(kind, record, ...tag)));
  }
  register(o: { run: () => void; disabled?: boolean }) {
    const id = String(++this.token);
    if (!o.disabled) this.handlers.set(id, o.run);
    return id;
  }
  noteArt(c: RedactedCard | undefined) {
    if (!c || c.cardId === "hidden" || c.cardId === "empty") return;
    this.infoIds.add(c.cardId);
    if (c.hasImage) this.art.set(c.cardId, cardImageUrl(c.cardId, "high"));
  }
  option(kind: "O" | "F" | "H", o: SimOption) {
    this.row(
      W.option,
      {
        token: this.register(o),
        label: o.label,
        colour: o.colour ?? "blue",
        disabled: !!o.disabled,
        selected: !!o.selected,
        cardId: o.card?.cardId ?? "",
        uid: o.uid ?? "",
        dimmed: !!o.dimmed,
        count: o.count ?? 1,
      },
      kind,
    );
    if (kind === "O") {
      const c = o.card;
      this.menuArt.push(
        c?.hasImage && c.cardId !== "hidden" && c.cardId !== "empty"
          ? [c.cardId, cardImageUrl(c.cardId, "high")]
          : null,
      );
      if (c && c.cardId !== "hidden" && c.cardId !== "empty") this.infoIds.add(c.cardId);
    } else this.noteArt(o.card);
  }
}

/** The header's outcome key, title and hint for the viewer's current phase. */
export function headerText(
  v: RedactedGame | null,
  names: { you: string; opponent: string } | undefined,
  online: boolean,
  rareCandyPending: boolean,
) {
  const outcome = v?.outcome
    ? v.outcome.result === "tie"
      ? "tie"
      : v.outcome.winner === "you"
        ? "win"
        : "loss"
    : "";
  let title = v?.outcome
    ? v.outcome.result === "tie"
      ? "Draw"
      : `${v.outcome.winner === "you" ? names?.you : names?.opponent} wins`
    : v?.phase.kind === "setup:chooseFirst"
      ? "Choose who goes first"
      : v?.phase.kind === "setup:place"
        ? "Place your Pokémon"
        : v?.phase.kind === "turn:action"
          ? "Your turn"
          : "Choose your next move";
  let hint = v ? (HINTS[v.phase.kind as keyof typeof HINTS] ?? "") : "Choose two decks to start.";
  if (v?.phase.kind === "setup:drawExtra") hint = "Drawing mulligan bonus cards.";
  if (v?.phase.kind === "ko:takePrizes")
    hint = `Take ${v.phase.count} Prize card${v.phase.count === 1 ? "" : "s"}.`;
  if (v?.phase.kind === "effect:choose" && v.phase.prompt?.note) hint = v.phase.prompt.note;
  if (v?.phase.kind === "gameOver" && v.outcome?.result === "win")
    hint = GAME_OVER_DETAIL[v.outcome.reason];
  if (online && v && names && !v.outcome) {
    const them = names.opponent;
    // Online, only a rematch's loser chooses; a first game's order is the coin's.
    if (v.phase.kind === "setup:chooseFirst" && v.waitingOn !== "you")
      hint = `${them} lost the last game and is choosing who goes first.`;
    else if (v.phase.kind === "setup:chooseFirst")
      hint = "You lost the last game. Choose who goes first.";
    else if (v.phase.kind === "setup:place" && v.phase.ready.you)
      hint = `Waiting for ${them} to finish placing.`;
    else if (v.waitingOn === "opponent") hint = `Waiting for ${them}...`;
    if (v.phase.kind === "turn:action" && v.activePlayer === "opponent") title = `${them}'s turn`;
    else if (v.waitingOn === "opponent" && !v.phase.kind.startsWith("setup:"))
      title = `Waiting for ${them}`;
  }
  if (rareCandyPending) hint = "Drag a Stage 2 onto its Basic Pokemon. Escape cancels Rare Candy.";
  return { outcome, title, hint };
}

/** The game-over panel's reason line. */
function outcomeDetail(v: RedactedGame | null) {
  if (v?.outcome?.result === "win") return GAME_OVER_DETAIL[v.outcome.reason];
  return v?.outcome?.result === "tie" ? "Both players ran out of options." : "";
}

/** What the last emit announced from, so the next says only what is new. */
export interface Heard {
  match: string;
  /** How many log rows were read. */
  log: number;
  title: string;
  /** The open prompt's kind, title and note, or "" with none open. */
  prompt: string;
  /** Prizes left per absolute seat. */
  prizes: Record<string, number>;
  over: boolean;
}

export const NOTHING_HEARD: Heard = {
  match: "",
  log: 0,
  title: "",
  prompt: "",
  prizes: {},
  over: false,
};

export interface AnnounceInput {
  view: RedactedGame | null;
  names: { you: string; opponent: string } | undefined;
  log: readonly SeatLogEntry[];
  match: string;
  title: string;
  hint: string;
  menu: SimMenu | null;
}

/** One announcement keeps the newest this many log rows. Knock Outs, the batch's first action
    and any row that deals damage are always kept. */
export const ANNOUNCE_LOG_ROWS = 6;

const sentence = (text: string) => {
  const t = text.trim();
  return t === "" || /[.!?]$/.test(t) ? t : `${t}.`;
};
/** Menus Lua opens as a tray or the log, which announce their own opening words. */
const TRAY_MENUS: ReadonlySet<SimMenuKind> = new Set(["cards", "pile", "log"]);
const prizeWord = (n: number) => `${n} Prize${n === 1 ? "" : "s"}`;

/** The name of the card a Knock Out cue names, wherever the frame now shows it. */
function knockedOutName(v: RedactedGame | null, uid: string): string | undefined {
  if (!v) return undefined;
  for (const side of [v.board.you, v.board.opponent]) {
    const cards = [
      ...side.discard,
      ...side.hand,
      ...side.bench,
      ...(side.active ? [side.active] : []),
    ];
    const card = cards.find((c) => c.id === uid);
    if (card) return card.name;
  }
  return undefined;
}

/**
 * The emit's screen-reader text: the log rows appended since the last emit (each after its
 * player's name, the newest {@link ANNOUNCE_LOG_ROWS} kept), every Knock Out, Prizes taken, the
 * game's end and why, a changed title, and a newly opened prompt's title, note and hint.
 */
export function announcement(heard: Heard, a: AnnounceInput): { text: string; heard: Heard } {
  const v = a.view;
  const seat = v?.seat;
  const prizes: Record<string, number> = {};
  if (v && seat) {
    prizes[seat] = v.board.you.prizesRemaining;
    prizes[otherSeat(seat)] = v.board.opponent.prizesRemaining;
  }
  const over = !!v?.outcome;
  // A new table starts listening where it is, not from the top of its log.
  const was: Heard =
    a.match !== heard.match ? { ...NOTHING_HEARD, log: a.log.length, prizes, over } : heard;
  const menu = a.menu;
  const promptKey = menu ? JSON.stringify([menu.kind, menu.title, menu.note ?? ""]) : "";
  const opening = !!menu && promptKey !== was.prompt;
  const ending = over && !was.over;
  const coinShown = opening && menu?.kind === "coin";
  const nameOf = (who: string) =>
    who === "system" ? "" : who === seat ? (a.names?.you ?? "") : (a.names?.opponent ?? "");

  const rows: { text: string; keep: boolean }[] = [];
  // The action that started the batch (an attack, a played card) and its damage outrank the rows
  // that follow from it, such as a promote, the turn ending and the next draw.
  let first = true;
  for (const e of a.log.length < was.log ? [] : a.log.slice(was.log)) {
    if (e.kind === "turn") {
      rows.push({ text: `Turn ${e.turn}.`, keep: false });
      continue;
    }
    const lead = first;
    first = false;
    // The game-over line says who won and why.
    if (ending && e.who === "system") continue;
    // The coin prompt reads out every face.
    if (coinShown && e.cues?.some((c) => c.kind === "coin")) continue;
    const text = e.segments.map((s) => s.text).join("");
    let knockedOut = false;
    for (const c of e.cues ?? []) {
      if (c.kind !== "knockOut") continue;
      knockedOut = true;
      const name = knockedOutName(v, c.uid);
      // Whose, from the viewer's side: "your Pikachu", "Brock's Onix".
      const whose = c.seat === seat ? "your " : `${nameOf(c.seat) || "the opponent"}'s `;
      rows.push({ text: sentence(`Knocked out: ${name ? whose + name : text}`), keep: true });
    }
    if (knockedOut || text.trim() === "") continue;
    const who = nameOf(e.who);
    const keep = lead || e.segments.some((s) => s.tone === "damage");
    rows.push({ text: sentence(who ? `${who}: ${text}` : text), keep });
  }
  let dropped = rows.filter((r) => !r.keep).length - ANNOUNCE_LOG_ROWS;
  const parts = rows.filter((r) => r.keep || dropped-- <= 0).map((r) => r.text);

  if (seat)
    for (const s of [seat, otherSeat(seat)]) {
      const before = was.prizes[s];
      const now = prizes[s] ?? 0;
      if (before === undefined || now >= before) continue;
      const taken = prizeWord(before - now);
      parts.push(
        s === seat
          ? `+${taken}, ${now} left.`
          : `${nameOf(s) || "Opponent"} took ${taken}, ${now} left.`,
      );
    }
  if (ending) parts.push(sentence(a.title), sentence(outcomeDetail(v)));
  if (menu && opening) {
    // A card or pile tray and the log say their own title and note as they open (Lua's
    // `Overlay:opening`), and an untitled card tray with no note reads the hint as its instruction.
    const tray = TRAY_MENUS.has(menu.kind);
    const trayHint = menu.kind === "cards" && menu.title === "" && !menu.note;
    if (!tray) parts.push(sentence(menu.title), ...(menu.note ?? "").split("\n").map(sentence));
    if (
      v?.phase.kind === "effect:choose" &&
      !trayHint &&
      a.hint !== menu.title &&
      a.hint !== menu.note
    )
      parts.push(sentence(a.hint));
  } else if (!ending && a.title !== was.title) parts.push(sentence(a.title));
  return {
    text: parts.filter((p) => p !== "").join(" "),
    heard: { match: a.match, log: a.log.length, title: a.title, prompt: promptKey, prizes, over },
  };
}

export function headerRow(f: EmitFrame, s: EmitState, revision: number, events: EmitEvents) {
  const { src, view: v, names } = s;
  const { outcome, title, hint } = headerText(v, names, s.online, !!s.pendingRareCandy);
  const allow = src?.allowances();
  f.row(W.header, {
    revision,
    phase: src ? "ready" : "empty",
    you: names?.you ?? "",
    opponent: names ? names.opponent : "",
    turn: v?.turn ?? 0,
    gamePhase: v?.phase.kind ?? "",
    message: s.message,
    title,
    hint,
    turnIndex: s.turns?.index ?? 0,
    turnCount: s.turns?.count ?? 0,
    waitingOn: v?.waitingOn ?? "",
    activePlayer: v?.activePlayer ?? "",
    seat: v?.seat ?? "",
    energyAttached: allow?.energy ? 1 : 0,
    supporterPlayed: allow?.supporter ? 1 : 0,
    retreated: allow?.retreated ? 1 : 0,
    outcome,
    outcomeDetail: outcomeDetail(v),
    shuffled: events.shuffled,
    matchId: src?.matchId() ?? "",
    announce: s.announce,
    messageSerial: s.messageSerial,
    warning: s.warning,
  });
}

/** Milliseconds until the server's `forfeitAt`, read on this device's clock at `now`: never below
    0, nor above the forfeit window a device clock behind the server's would read past. */
export function forfeitMs(forfeitAt: number, now: number): number {
  return Math.min(LOBBY_FORFEIT_MS, Math.max(0, forfeitAt - now));
}

/** `L`: the table's mode and presence; `R`: a pending Rare Candy; `D`: knock-outs. */
export function tableRows(f: EmitFrame, s: EmitState) {
  const { src } = s;
  if (src) {
    const life = src.lifecycle();
    const away = life.opponentAway;
    // awayMs: the forfeit clock at emit time (Lua counts down from receipt),
    // -1 away with no clock, '' present. The deadline is the server's clock and `now` this
    // device's, so a device clock behind the server's is held to the forfeit window.
    f.row(W.lifecycle, {
      mode: src.mode,
      awayName: away?.name ?? "",
      awayMs: !away ? "" : away.forfeitAt === null ? -1 : forfeitMs(away.forfeitAt, s.now),
      flags: life.flags.join(","),
      allow: s.online && !s.view?.allowances ? "partial" : "full",
    });
  }
  if (s.pendingRareCandy) f.row(W.rareCandy, { uid: s.pendingRareCandy });
  for (const uid of s.knockedOut) f.row(W.knockedOut, { uid });
}

/** `S` per side, then `C` for every visible card and the Stadium. */
export function boardRows(
  f: EmitFrame,
  s: EmitState,
  v: RedactedGame,
  src: TableSource,
  piles: TablePiles,
) {
  const candy = s.pendingRareCandy;
  const isViewerTurn = v.phase.kind === "turn:action" && v.activePlayer === "you";
  const canDragHand = v.phase.kind === "setup:place" || isViewerTurn;
  const candyEvolutions = new Set(
    v.phase.kind === "turn:action" && candy
      ? v.phase.rareCandy.flatMap((option) => option.stage2.map((e) => e.uid))
      : [],
  );
  // A drag-to-attach prompt swaps the hand for the offered cards and draws each assigned one
  // attached to its target already.
  const attach = s.menu?.attach;
  const staged = new Map<string, RedactedCard[]>();
  for (const c of attach?.cards ?? []) {
    const to = attach?.assigned.get(c.id);
    if (to) staged.set(to, [...(staged.get(to) ?? []), c]);
  }
  // A move draws its Energy on the new host only; an answered drop stays drawn on its target.
  const moved = new Set([...(attach?.assigned.keys() ?? [])]);
  const pending = attach ? null : s.stagedAttach;
  if (pending) {
    staged.set(pending.targetUid, [...(staged.get(pending.targetUid) ?? []), ...pending.cards]);
    for (const c of pending.cards) moved.add(c.id);
  }
  for (const owner of ["you", "opponent"] as const) {
    const side = v.board[owner];
    const hand =
      owner === "you" && attach
        ? [
            ...attach.cards.filter((c) => !attach.assigned.has(c.id)),
            ...(attach.showHand
              ? side.hand.filter((c) => !attach.cards.some((a) => a.id === c.id))
              : []),
          ]
        : side.hand.filter((c) => (owner !== "you" || c.id !== candy) && !moved.has(c.id));
    const discard = piles[owner].discard.filter((c) => !moved.has(c.id));
    const seat = owner === "you" ? v.seat : otherSeat(v.seat);
    const benchKeys = side.bench.map((c, i) => src.benchKey(owner, i) || c.id);
    const handOrder = s.cardOrder.sorted(
      seat,
      "hand",
      hand.map((c) => c.id),
    );
    const benchOrder = s.cardOrder.sorted(seat, "bench", benchKeys);
    f.row(W.side, {
      owner,
      deck: side.deckCount,
      prizes: side.prizesRemaining,
      hand: owner === "you" && attach ? side.hand.length : hand.length,
      discard: discard.length,
      mulligans: side.mulliganCount ?? 0,
    });
    const cardRow = (c: RedactedCard, zone: string, index: number) => {
      const b = (c as RedactedInPlay).battle;
      const a = (c as RedactedInPlay).attached;
      const full = c.cardId === "hidden" ? undefined : src.face(c);
      // Attached cards travel as "type|uid|cardId" so Lua can draw the
      // real Energy card tucked behind the Pokémon.
      const extra = zone === "active" || zone === "bench" ? (staged.get(c.id) ?? []) : [];
      const extraEnergy = extra.filter((e) => e.category === "Energy");
      const kept = (a?.energies ?? []).filter((e) => !moved.has(e.id));
      const energies = [...kept, ...extraEnergy].map((e) => {
        const ec = src.face(e);
        // Catalog basic energies carry no `types`; the name is the datum.
        const type = !ec
          ? "Colorless"
          : ec.energyType === "Special"
            ? "Special"
            : energyProvidesOf(ec);
        return [type, e.id, e.cardId].join("|");
      });
      const tools = [...(a?.tools ?? []), ...extra.filter((e) => e.category !== "Energy")].map(
        (t) => [t.id, t.cardId].join("|"),
      );
      const status = b
        ? [
            b.conditions.rotation !== "none" ? b.conditions.rotation : "",
            b.conditions.poisonDamage > 0 ? "poisoned" : "",
            b.conditions.burned ? "burned" : "",
          ].filter(Boolean)
        : [];
      const draggable = attach
        ? owner === "you" && zone === "hand" && attach.cards.some((a) => a.id === c.id)
        : owner === "you" &&
          c.cardId !== "hidden" &&
          (!candy || (zone === "hand" && candyEvolutions.has(c.id))) &&
          ((zone === "hand" && canDragHand) ||
            (zone === "bench" && (v.phase.kind === "setup:place" || isViewerTurn)) ||
            (zone === "active" && isViewerTurn));
      f.row(W.card, {
        uid: c.id,
        cardId: c.cardId,
        name: c.name,
        owner,
        zone,
        index,
        hidden: c.cardId === "hidden",
        category: c.category,
        trainerType: c.trainerType ?? "",
        stage: c.stage ?? full?.stage ?? "",
        hp: b?.hp ?? "",
        damage: b?.damage ?? 0,
        energies: energies.join(","),
        tools: tools.join(","),
        status: status.join(","),
        types: (full?.types ?? []).join(","),
        draggable,
        attachFrom: zone === "hand" ? (attach?.from?.get(c.id) ?? "") : "",
        displayIndex:
          zone === "hand"
            ? handOrder.indexOf(c.id)
            : zone === "bench"
              ? benchOrder.indexOf(benchKeys[index] ?? c.id)
              : index,
      });
      f.noteArt(c);
      for (const e of a?.energies ?? []) f.noteArt(e);
      for (const t of a?.tools ?? []) f.noteArt(t);
    };
    hand.forEach((c, i) => {
      cardRow(c, "hand", i);
    });
    if (side.active) cardRow(side.active, "active", 0);
    side.bench.forEach((c, i) => {
      cardRow(c, "bench", i);
    });
    for (const prize of side.faceUpPrizes) cardRow(prize.card, "prize", prize.index);
    piles[owner].played.forEach((c, i) => {
      cardRow(c, "played", i);
    });
    // Send every public discard in its authoritative order so simultaneous
    // cost discards and turn cleanup can animate without guessing the top.
    discard.forEach((c, i) => {
      cardRow(c, "discard", i);
    });
  }
  // A Legendary Stadium's two cards are the halves of one picture: the lower card number is its
  // left half, index 0, whichever was played.
  const stadium = [v.board.stadium, v.board.stadiumPartner]
    .filter((c) => c != null)
    .sort((a, b) => a.cardId.localeCompare(b.cardId, "en", { numeric: true }));
  stadium.forEach((c, index) => {
    f.row(W.card, {
      uid: c.id,
      cardId: c.cardId,
      name: c.name,
      owner: "global",
      zone: "stadium",
      index,
      hidden: false,
      category: c.category,
      trainerType: c.trainerType ?? "",
      stage: "",
      hp: "",
      damage: 0,
      energies: "",
      tools: "",
      status: "",
      types: "",
      draggable: false,
      attachFrom: "",
      displayIndex: 0,
    });
    f.noteArt(c);
  });
}

/** `K`: the buttons attached to each card. */
export function cardActionRows(f: EmitFrame, actions: Map<string, SimCardAction[]>) {
  for (const [uid, list] of actions)
    for (const a of list)
      f.row(W.cardAction, {
        token: f.register(a),
        uid,
        label: a.label,
        colour: a.colour ?? "blue",
        disabled: !!a.disabled,
        targetUid: a.targetUid ?? "",
        group: a.group ?? "",
        cost: (a.cost ?? []).join(","),
        damage: a.damage ?? "",
        hasCost: a.cost !== undefined,
      });
}

/** `A`: the sidebar, kept behind a dialog without registering its actions. */
export function sidebarRows(f: EmitFrame, options: SimOption[], menuOpen: boolean) {
  for (const o of options)
    f.row(W.sidebar, {
      token: menuOpen ? "" : f.register(o),
      label: o.label,
      colour: o.colour ?? "blue",
      disabled: !!o.disabled,
      slot: o.slot ?? "minor",
    });
}

/** `M` and its `H` header, `O` options and `F` footer. */
export function menuRows(f: EmitFrame, menu: SimMenu, menuId: number) {
  f.row(W.menu, {
    kind: menu.kind,
    title: menu.title,
    note: menu.note ?? "",
    mandatory: !!menu.mandatory,
    id: menuId,
    hideTargetOutline: !!menu.hideTargetOutline,
    counterSourceUid: menu.counterSourceUid ?? "",
    counterTransfer: !!menu.counterTransfer,
    attachHand: !!menu.attach?.showHand,
  });
  for (const o of menu.header ?? []) f.option("H", o);
  for (const o of menu.options) f.option("O", o);
  for (const o of menu.footer ?? []) f.option("F", o);
}

/** `I`: the catalogue text of every card the frame mentions. */
export function infoRows(f: EmitFrame, src: TableSource) {
  for (const id of f.infoIds) {
    const card = src.card(id);
    if (card) f.rows.push(infoRow(card));
  }
}

/** The edit-mode row, and while it is on, the gallery page with each card's text. */
export function editRows(f: EmitFrame, edit: SimulatorEdit, available: boolean) {
  f.row(W.edit, {
    state: edit.on ? "on" : "off",
    available,
    query: edit.query,
    page: edit.page,
    pages: edit.pages,
    total: edit.total,
    busy: edit.busy,
    failed: edit.failed,
  });
  if (!edit.on) return;
  const written = new Set(f.infoIds);
  const rows = (tag: "G" | "N", cards: readonly BuilderCard[]) => {
    for (const c of cards) {
      const card = edit.card(c.cardId);
      f.row(
        W.gallery,
        {
          cardId: c.cardId,
          name: c.name,
          category: card?.category ?? "",
          trainerType: card?.trainerType ?? "",
          stage: card?.stage ?? "",
          hasImage: c.hasImage !== false,
        },
        tag,
      );
      if (card && !written.has(c.cardId)) {
        written.add(c.cardId);
        f.rows.push(infoRow(card));
      }
    }
  };
  rows("G", edit.pageCards());
  rows("N", edit.nearbyCards());
}

function infoRow(card: Card): string {
  const abilities = (card.abilities ?? [])
    .map((a) => [a.name, a.effect ?? "", a.type ?? "Ability"].join(US))
    .join(RS);
  const attacks = (card.attacks ?? [])
    .map((a) =>
      [
        a.name,
        (a.cost ?? []).join(","),
        a.damage === undefined || a.damage === null ? "" : String(a.damage),
        a.effect ?? "",
      ].join(US),
    )
    .join(RS);
  const wr = (list: { type: string; value?: string }[] | null) =>
    list?.[0] ? `${list[0].type}:${list[0].value ?? ""}` : "";
  return encodeRow(
    wireRow(W.info, {
      cardId: card.id,
      category: card.category,
      trainerType: card.trainerType ?? "",
      stage: card.stage ?? "",
      hp: card.hp ?? "",
      types: (card.category === "Energy" ? [energyProvidesOf(card)] : (card.types ?? [])).join(","),
      retreat: card.retreat ?? "",
      weakness: wr(card.weaknesses),
      resistance: wr(card.resistances),
      effect: card.effect ?? "",
      abilities,
      attacks,
      energyType: card.energyType ?? "",
      name: card.name,
    }),
  );
}
