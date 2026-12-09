import {
  energyProvidesOf,
  isBasicEnergy,
  otherSeat,
  type EffectChoice,
  type GameAction,
  type PokemonRef,
  redactedCardOf,
  type SandboxEdit,
} from "@colorless/engine";
import type { RedactedCard, RedactedEffectPrompt, RedactedGame } from "@colorless/schema";
import { decodeFields } from "./wire";
import type { HostState, LocalGameSetup } from "../game/localHost";
import { moveToAction } from "../game/moveToAction";
import { loadSimulatorSave, clearSimulatorSave } from "../game/simulatorSave";
import { effectMenu } from "./simulatorChoices";
import { applyTrayView, defaultTrayView } from "./simulatorTray";
import { usedTrainersForTurn } from "../game/usedTrainers";
import { SimulatorOrder } from "./simulatorOrder";
import { editFromCommand, editOnStadium, SimulatorEdit } from "./simulatorEdit";
import { attachSidebar, hotSeatSidebar, remoteSidebar, withHistory } from "./simulatorSidebar";
import { LUA_ART_SLOTS } from "./artworkCache";
import { LocalTableSource, type HistoryStep, type TableSource } from "./tableSource";
import { autoStepFor, type CoinFlips } from "./tableEvents";
import {
  actionOption,
  cardActions,
  forcedRetreat,
  promoteMenu,
  rareCandyTarget,
  retreatBenchMenu,
  retreatEnergyMenu,
} from "./simulatorActions";
import type {
  SimAttach,
  SimMenu,
  SimMenuKind,
  SimOption,
  StagedAttach,
  ThemeColour,
} from "./simulatorTypes";
import {
  announcement,
  boardRows,
  cardActionRows,
  EmitFrame,
  type EmitEvents,
  type EmitState,
  type Heard,
  headerRow,
  headerText,
  NOTHING_HEARD,
  editRows,
  infoRows,
  menuRows,
  sidebarRows,
  type TablePiles,
  tableRows,
} from "./simulatorRows";

const HISTORY_COMMANDS = new Map<string, HistoryStep>([
  ["previous", "previousTurn"],
  ["next", "nextTurn"],
  ["undoAction", "undoAction"],
  ["redoAction", "redoAction"],
  ["undoTurn", "undoTurn"],
  ["redoTurn", "redoTurn"],
]);

/** Lua renders a full table. The table source remains the sole rules/state owner. */
export class LuaSimulator {
  source: TableSource | null = null;
  menu: SimMenu | null = null;
  trayView = defaultTrayView();
  readonly energyTypeOf = (cardId: string) => this.source?.card(cardId)?.energyType;
  readonly pileKeyOf = (cardId: string) => {
    const face = this.source?.card(cardId);
    return face && isBasicEnergy(face) ? `basic:${energyProvidesOf(face)}` : `card:${cardId}`;
  };
  message = "";
  revision = 0;
  private messageSerial = 0;
  /** The standing warning last seen, so only a new one pops. */
  private warned = "";
  private heard: Heard = NOTHING_HEARD;
  private menuId = 0;
  // Artwork for the last emit: the board, and each menu option by index.
  private boardArt = new Map<string, string>();
  private menuArt: ([string, string] | null)[] = [];
  // The page of the open card modal, reported by Lua as option indices.
  private menuWindow = { menuId: "", first: 0, size: 0 };
  private active = false;
  private handlers = new Map<string, () => void>();
  private pendingRareCandy: string | null = null;
  // Cards dropped on a target whose card question the engine may ask next; that drop answers it.
  private stagedAttach: StagedAttach | null = null;
  private knockedOut: readonly string[] = [];
  private cardOrder = new SimulatorOrder(0);
  readonly edit = new SimulatorEdit(() => this.emit());
  /** The pile tray edit mode keeps open across its edits: a seat's discard, or the deck. */
  private editPile: string | null = null;
  private unsubscribe = () => {};
  // The frame, prompt and refusal last turned into menus.
  private seen: RedactedGame | null = null;
  private promptKey = "";
  private rejected: object | null = null;
  private matchKey = "";
  constructor(
    private publish: (raw: string) => void,
    private route: (page: string, id?: string, replace?: boolean) => void,
    private images: (cards: { id: string; url: string }[]) => void = () => {},
    private onlineSource: (code: string) => TableSource | null = () => null,
  ) {}
  /** The local hot-seat host, for tests and debugging. */
  get host() {
    return (this.source as Partial<LocalTableSource> | null)?.host ?? null;
  }
  view(): RedactedGame | null {
    return this.source?.view() ?? null;
  }
  /** Stage resolved Items/Supporters without changing the engine's discard
   * order or making those cards unavailable to recovery effects. */
  private tablePiles(view: RedactedGame): TablePiles {
    const src = this.source;
    const used = new Set(src ? usedTrainersForTurn(src.log(), view.turn) : []);
    const split = (owner: "you" | "opponent") => {
      const discard = view.board[owner].discard;
      const played = discard.filter(
        (c) => used.has(c.id) && (c.trainerType === "Item" || c.trainerType === "Supporter"),
      );
      if (owner === "you" && this.pendingRareCandy) {
        const candy = view.board.you.hand.find((c) => c.id === this.pendingRareCandy);
        if (candy) played.push(candy);
      }
      const held = new Set(played.map((c) => c.id));
      return { played, discard: discard.filter((c) => !held.has(c.id)) };
    };
    return { you: split("you"), opponent: split("opponent") };
  }
  allowed(action: GameAction) {
    return this.source?.allowed(action) ?? false;
  }
  /** Seats whose deck was shuffled by the last accepted action ("you" /
      "opponent" / "both"), emitted once so the table can riffle the pile. */
  private shuffled = "";
  /** Show `text` as a refusal: a new serial, so Lua pops it once however many emits follow. An
      engine reason's rulebook reference ("only one retreat per turn (§11)") is dropped. */
  private refuse(text: string) {
    this.message = text.replace(/\s*\(§[^()]*\)/g, "");
    this.messageSerial++;
  }
  /** An online action is in flight: nothing more is sent until the server answers it. */
  private sending() {
    return this.source?.lifecycle().flags.includes("pending") ?? false;
  }
  /** `keepMenu` leaves an open pile tray up while its edit lands, for the tray to refresh in place. */
  dispatch(action: GameAction, keepMenu = false) {
    const src = this.source;
    if (!src || this.sending()) return;
    if (
      this.pendingRareCandy &&
      (action.type !== "rareCandy" || action.uid !== this.pendingRareCandy)
    ) {
      this.refuse("Finish Rare Candy or cancel it first.");
      this.emit();
      return;
    }
    // No optimism: the table's answer, at once or from the server, rebuilds the prompt.
    this.pendingRareCandy = null;
    if (!keepMenu) this.menu = null;
    this.message = "";
    this.settle(() => src.send(action));
  }
  /** Run a change on the table, then emit unless its answer already did. */
  private settle(change: () => void) {
    const revision = this.revision;
    change();
    if (this.revision === revision) this.emit();
  }
  open(setup: LocalGameSetup | HostState | null = loadSimulatorSave()) {
    this.bind(setup ? new LocalTableSource(setup) : null);
  }
  private bind(source: TableSource | null) {
    this.release();
    this.active = true;
    this.source = source;
    this.reset();
    // An opened table says where it stands, even when it is the one last shown.
    this.heard = NOTHING_HEARD;
    this.unsubscribe = source?.subscribe(() => this.changed()) ?? (() => {});
    if (source) this.prompt();
    // A reload reopens edit mode where the player left it open.
    if (source?.mode === "local" && this.editAvailable() && !this.menu)
      this.edit.restore(source.matchId());
    this.emit();
  }
  /** Let the bound table go (an online one hands the lobby back). */
  private release() {
    this.unsubscribe();
    this.unsubscribe = () => {};
    this.source?.release?.();
  }
  private reset() {
    const src = this.source;
    this.knockedOut = [];
    this.pendingRareCandy = null;
    this.stagedAttach = null;
    this.shuffled = "";
    this.menu = null;
    this.trayView = defaultTrayView();
    this.message = "";
    this.edit.close();
    this.editPile = null;
    // A table opened on a standing warning shows it without popping it.
    this.warned = src?.lifecycle().warning ?? "";
    this.seen = src?.view() ?? null;
    this.rejected = src?.lifecycle().error ?? null;
    this.matchKey = src?.matchId() ?? "";
    // Online order is cosmetic and never saved.
    this.cardOrder =
      src?.mode === "online"
        ? new SimulatorOrder(0, false)
        : new SimulatorOrder(Number(src?.matchId() ?? 0));
  }
  /** The table changed: the answer to a send, a pushed frame or refusal, a
   * history step, presence or catalogue fills. */
  private changed() {
    const src = this.source;
    if (!src) return;
    if (src.matchId() !== this.matchKey) {
      this.reset();
      this.prompt();
    }
    const v = src.view();
    if (v !== this.seen) {
      this.seen = v;
      const events = src.takeEvents();
      this.knockedOut = events.knockedOut;
      this.shuffled = this.seats(events.shuffled);
      this.message = "";
      // Keep a half-made answer while its prompt is unchanged.
      if (!this.menu || (this.menu.mandatory && this.key(v) !== this.promptKey)) {
        this.menu = null;
        this.prompt(events.counterSource);
      }
      this.showCoin(events.coin);
      // A turn draw always joins the end, even if this UID has an old cosmetic
      // position from an earlier hand (for example after being shuffled back).
      for (const d of src.turnDraws?.() ?? [])
        this.cardOrder.move(d.seat, "hand", d.hand, d.uid, d.hand.length - 1);
    }
    const error = src.lifecycle().error;
    if (error !== this.rejected) {
      this.rejected = error;
      if (error) {
        this.refuse(error.reason);
        if (!this.menu) this.prompt();
      }
    }
    this.emit();
  }
  /** The flips play out over the table; Continue returns to whatever is asked next. */
  private showCoin(coin: CoinFlips | null) {
    if (!coin) return;
    this.menuId++;
    this.menu = {
      kind: "coin",
      title: coin.title,
      note: coin.flips
        .map((f) => `${f.player}: ${f.result === "heads" ? "Heads" : "Tails"}`)
        .join("\n"),
      mandatory: true,
      options: [
        {
          label: "Continue",
          run: () => {
            this.menu = null;
            this.prompt();
            this.emit();
          },
        },
      ],
    };
  }
  private key(v: RedactedGame | null) {
    return JSON.stringify(v ? [v.phase, v.waitingOn] : null);
  }
  /** Absolute seats to the table's "you" / "opponent" / "both". */
  private seats(shuffled: readonly string[]) {
    const seat = this.view()?.seat;
    if (shuffled.length === 0 || !seat) return "";
    const mine = shuffled.includes(seat);
    const theirs = shuffled.includes(otherSeat(seat));
    return mine && theirs ? "both" : mine ? "you" : "opponent";
  }
  private restart() {
    const error = this.source?.restart?.();
    if (!error) return;
    this.refuse(error);
    this.emit();
  }
  action(label: string, action: GameAction, colour: ThemeColour = "blue"): SimOption {
    return actionOption(this, label, action, colour);
  }
  private cancelRareCandy() {
    this.pendingRareCandy = null;
    this.message = "";
    this.emit();
  }
  choose(
    title: string,
    options: SimOption[],
    note = "",
    mandatory = false,
    kind: SimMenuKind = "list",
    footer?: SimOption[],
  ) {
    this.show({ kind, title, options, note, mandatory, footer });
  }
  private show(menu: SimMenu) {
    this.menuId++;
    this.menu = menu;
    this.emit();
  }
  stageAttach(staged: StagedAttach) {
    this.stagedAttach = staged;
  }
  prompt(selectedCounterSource?: PokemonRef) {
    this.menuId++;
    const v = this.view();
    this.promptKey = this.key(v);
    const staged = this.stagedAttach;
    this.stagedAttach = null;
    // The table answers only its own decisions, and the source takes the automatic ones.
    if (v?.waitingOn !== "you" || autoStepFor(v)) return;
    const p = v.phase;
    const pick =
      p.kind === "effect:choose" &&
      p.prompt &&
      staged &&
      !this.sending() &&
      stagedPick(v, p.prompt, staged);
    if (pick) {
      // The drop that chose the target chose the cards too: answer for it, still drawn there.
      this.stagedAttach = staged;
      this.dispatch({ type: "resolveEffect", seat: v.seat, choice: pick });
      return;
    }
    if (p.kind === "effect:choose" && p.prompt)
      this.menu = effectMenu(this, p.prompt, selectedCounterSource);
    else if (p.kind === "ko:promote") this.menu = promoteMenu(v, this);
  }
  /** Retreat: pick the Benched Pokémon on the table, then the Energy to discard
   * as a card row; both steps are skipped when the choice is forced. */
  retreat(promote?: number) {
    const v = this.view();
    if (v?.phase.kind !== "turn:action") return;
    if (promote === undefined) {
      this.show(retreatBenchMenu(v, (bench) => this.retreat(bench)));
      return;
    }
    const bench = promote;
    const forced = forcedRetreat(v, bench);
    if (forced) {
      this.dispatch(forced);
      return;
    }
    const cost = v.phase.retreat?.cost ?? 0;
    const picked = new Set<string>();
    const refresh = () => {
      this.menu = build();
      this.emit();
    };
    const toggle = (uid: string) => {
      if (picked.has(uid)) picked.delete(uid);
      else if (picked.size < cost) picked.add(uid);
      refresh();
    };
    const build = (): SimMenu => {
      const base = retreatEnergyMenu(v, bench, picked, toggle, this);
      const view = applyTrayView(base.options, {
        view: this.trayView,
        onChange: refresh,
        energyTypeOf: this.energyTypeOf,
      });
      return { ...base, header: view.header, options: view.options };
    };
    this.show(build());
  }
  history(type: HistoryStep) {
    const history = this.source?.history;
    if (!history) return;
    if (this.pendingRareCandy) {
      this.cancelRareCandy();
      return;
    }
    this.knockedOut = [];
    this.menu = null;
    this.stagedAttach = null;
    this.message = "";
    this.settle(() => history.step(type));
  }
  sidebar(): SimOption[] {
    const src = this.source;
    if (!src) return [{ label: "Choose decks", slot: "primary", run: () => this.route("sandbox") }];
    const v = src.view();
    if (!v) return [];
    if (this.pendingRareCandy)
      return [
        {
          label: "Cancel Rare Candy",
          colour: "orange",
          slot: "primary",
          run: () => this.cancelRareCandy(),
        },
      ];
    if (this.menu?.kind === "attach") return attachSidebar(this, v, src);
    return src.mode === "local" ? hotSeatSidebar(this, v, src) : remoteSidebar(this, v, src);
  }
  /** The open modal's page first, then its neighbours, the board, the rest. */
  private publishImages() {
    const ordered = new Map<string, string>();
    const add = (entry: [string, string] | null | undefined) => {
      if (entry && !ordered.has(entry[0])) ordered.set(entry[0], entry[1]);
    };
    const { menuId, first, size } = this.menuWindow;
    if (menuId === String(this.menuId) && size > 0)
      for (const d of [0, 1, -1, 2, -2])
        for (let i = first + d * size; i < first + (d + 1) * size; i++) add(this.menuArt[i]);
    if (this.edit.on) for (const entry of this.edit.art()) add(entry);
    for (const entry of this.boardArt) add(entry);
    for (const entry of this.menuArt) add(entry);
    this.images([...ordered].slice(0, LUA_ART_SLOTS).map(([id, url]) => ({ id, url })));
  }
  /** Commands Lua may send while no table is bound. */
  private readonly anytimeCommands = new Map<string, (args: string[]) => void>([
    ["menu-page", (args) => this.onMenuPage(args)],
    ["resume", () => this.route(loadSimulatorSave() ? "simulator" : "sandbox")],
    ["open", (args) => this.onOpen(args)],
    ["close", () => this.onClose()],
  ]);
  /** Commands that act on the bound table; ignored while inactive. */
  private readonly tableCommands = new Map<string, (args: string[]) => void>([
    ["cancelRareCandy", () => this.cancelRareCandy()],
    ["invoke", (args) => this.onInvoke(args)],
    ["dismiss", () => this.onDismiss()],
    ["rematch", () => this.source?.rematch?.()],
    ["history", (args) => this.onHistory(args)],
    ["choosedecks", () => this.onChooseDecks()],
    ["newgame", () => this.onNewGame()],
    ["concede", () => this.onConcede()],
    ["leave", () => this.onLeave()],
    ["log", () => this.onLog()],
    ["pile", (args) => this.onPile(args)],
    ["retreat", (args) => this.onRetreat(args)],
    ["reorder", (args) => this.onReorder(args)],
    ["move", (args) => this.onMove(args)],
    ["attachHand", () => this.menu?.attach?.toggleHand()],
    ["edit-mode", (args) => this.onEditMode(args)],
    ["edit-search", (args) => this.edit.setQuery(args[0] ?? "")],
    ["edit-page", (args) => this.edit.setPage(Number(args[0]), Number(args[1]))],
    ["edit", (args) => void this.onEdit(args)],
  ]);
  command(raw: string) {
    const fields = decodeFields(raw);
    if (!fields) return;
    const [cmd = "", ...args] = fields;
    const anytime = this.anytimeCommands.get(cmd);
    if (anytime) return anytime(args);
    if (this.active) this.tableCommands.get(cmd)?.(args);
  }
  private onMenuPage(args: string[]) {
    this.menuWindow = {
      menuId: args[0] ?? "",
      first: Number(args[1]) || 0,
      size: Number(args[2]) || 0,
    };
    this.publishImages();
  }
  private onOpen(args: string[]) {
    if (args[0] !== "online") {
      this.open();
      return;
    }
    // `open\tonline\t<code>`: the lobby's live match, or back to its modal.
    const code = args[1] ?? "";
    const source = this.onlineSource(code);
    if (source) this.bind(source);
    else {
      this.release();
      this.active = false;
      this.route("online", code, true);
    }
  }
  private onClose() {
    this.release();
    this.active = false;
    this.menu = null;
    this.pendingRareCandy = null;
  }
  private onInvoke(args: string[]) {
    if (this.sending()) return;
    if (Number(args[0]) === this.revision) this.handlers.get(args[1] ?? "")?.();
  }
  private onDismiss() {
    if (this.menu?.mandatory) return;
    this.menu = null;
    this.editPile = null;
    // A decision may have arrived behind the closed menu.
    this.prompt();
    this.emit();
  }
  private onHistory(args: string[]) {
    if (!this.source?.history || (this.menu && this.menu.kind !== "attach")) return;
    const type = HISTORY_COMMANDS.get(args[0] ?? "");
    if (type) this.history(type);
  }
  private onChooseDecks() {
    const src = this.source;
    if (this.menu || (src && !src.lifecycle().flags.includes("choosedecks"))) return;
    this.choose(
      "Start new game with different decks?",
      [
        {
          label: "Choose decks",
          colour: "red",
          run: () => {
            clearSimulatorSave();
            this.route("sandbox");
          },
        },
      ],
      "",
      false,
      "confirm",
    );
  }
  private onNewGame() {
    if (!this.source?.restart || this.menu) return;
    this.choose(
      "Start a new game?",
      [{ label: "New game", colour: "red", run: () => this.restart() }],
      "",
      false,
      "confirm",
    );
  }
  private onConcede() {
    const src = this.source;
    if (!src || this.menu) return;
    const seat = this.view()?.seat;
    if (!seat) return;
    const online = src.mode === "online";
    this.choose(
      online ? "Concede the match?" : "Concede the game?",
      [this.action("Concede", { type: "concede", seat }, "red")],
      online
        ? "Your opponent wins immediately. This can't be undone."
        : "Your opponent wins immediately.",
    );
  }
  private onLeave() {
    // Online the canvas already asked (press again to confirm): bye now.
    const src = this.source;
    this.release();
    this.active = false;
    src?.leave();
    this.route("home");
  }
  private onLog() {
    if (!this.source) return;
    const names = this.source.names();
    const seat = this.view()?.seat;
    this.choose(
      "Game log",
      [],
      this.source
        .log()
        .map((e) =>
          e.kind === "turn"
            ? `turn\t\t\tTurn ${e.turn}`
            : [
                e.who,
                e.who === "system" ? "" : e.who === seat ? names.you : names.opponent,
                e.elapsed,
                e.segments.map((s) => s.text).join(""),
              ].join("\t"),
        )
        .join("\n"),
      false,
      "log",
    );
  }
  /** `reopen` rebuilds the tray edit mode holds open under the same menu id, so it refreshes. */
  private onPile(args: string[], reopen = false) {
    if (!this.source || (this.menu && !reopen)) return;
    const v = this.view();
    if (!v) return;
    const piles = this.tablePiles(v);
    if (args[0] === "deck" && !this.edit.on) return;
    this.editPile = this.edit.on ? (args[0] ?? "you") : null;
    const side = args[0] === "opponent" ? piles.opponent : piles.you;
    // The deck reads top first; a discard newest first.
    const cards = args[0] === "deck" ? this.editDeck() : side.discard.slice().reverse();
    const baseOptions: SimOption[] = cards.map((card) => ({
      label: card.name,
      card,
      uid: card.id,
      run: () => {},
      disabled: true,
    }));
    if (baseOptions.length === 0 && !reopen) {
      this.choose("", [], "", false, "pile");
      return;
    }
    const build = (): SimMenu => {
      const view = applyTrayView(baseOptions, {
        view: this.trayView,
        onChange: () => {
          this.menu = build();
          this.emit();
        },
        energyTypeOf: this.energyTypeOf,
      });
      return {
        kind: "pile",
        title: "",
        note: "",
        mandatory: false,
        header: view.header,
        options: view.options,
      };
    };
    if (!reopen) return this.show(build());
    this.menu = build();
    this.emit();
  }
  /** Edit mode runs on the hot-seat table only, between plays of the turn. */
  private editAvailable() {
    const v = this.view();
    return this.source?.mode === "local" && !!this.host && v?.phase.kind === "turn:action";
  }
  private onEditMode(args: string[]) {
    if (args[0] === "on" && this.editAvailable() && !this.menu)
      this.edit.openFor(this.source?.matchId() ?? "");
    else if (args[0] === "off") {
      // Prizes turned face up while editing go back face down as edit mode closes.
      const v = this.view();
      if (this.edit.on && v && this.host?.game.players[v.seat].faceUpPrizes.length)
        this.dispatch({ type: "sandboxEdit", seat: v.seat, edit: { kind: "hidePrizes" } });
      this.edit.closeAndForget();
      if (this.editPile) {
        this.editPile = null;
        this.menu = null;
      }
    }
    this.emit();
  }
  /** The seated player's deck, top first, as the tray shows cards. */
  private editDeck(): RedactedCard[] {
    const host = this.host;
    const seat = this.view()?.seat;
    if (!host || !seat) return [];
    return host.game.players[seat].deck.map((uid) => redactedCardOf(host.game, uid));
  }
  private async onEdit(args: string[]) {
    const seat = this.view()?.seat;
    if (!this.edit.on || !seat || this.sending()) return;
    const host = this.host;
    const parsed = editFromCommand(args, (i) => host?.game.players[seat].prizes[i]);
    if (!parsed) return;
    let edit: SandboxEdit;
    if ("add" in parsed) {
      try {
        edit = { kind: "add", card: await this.edit.fullCard(parsed.add), to: parsed.to };
      } catch {
        this.refuse("Couldn't load that card. Try again.");
        this.emit();
        return;
      }
      if (!this.edit.on || this.view()?.seat !== seat) return;
    } else edit = editOnStadium(parsed.edit, host?.game.stadium);
    // The pile tray stays open across its edits, rebuilt from the new board under the same id.
    const pile = this.menu?.kind === "pile" ? this.editPile : null;
    this.dispatch({ type: "sandboxEdit", seat, edit }, !!pile);
    if (pile && this.edit.on && this.menu?.kind === "pile") this.onPile([pile], true);
  }
  private onRetreat(args: string[]) {
    if (!this.source || this.menu) return;
    const index = Number(args[0]);
    this.retreat(Number.isInteger(index) && index >= 0 ? index : undefined);
  }
  private onReorder(args: string[]) {
    if (!this.source || this.menu) return;
    const [zone, uid, index] = args;
    if (zone !== "hand" && zone !== "bench") return;
    const src = this.source;
    const v = this.view();
    if (!v) return;
    const seat = v.seat;
    const cards =
      zone === "hand"
        ? v.board.you.hand
            .filter((c) => c.id !== this.pendingRareCandy)
            .map((c) => ({ uid: c.id, key: c.id }))
        : v.board.you.bench.map((c, i) => ({ uid: c.id, key: src.benchKey("you", i) }));
    const card = cards.find((c) => c.uid === uid);
    if (!card) return;
    this.cardOrder.move(
      seat,
      zone,
      cards.map((c) => c.key),
      card.key,
      Number(index),
    );
    this.message = "";
    this.emit();
  }
  private onMove(args: string[]) {
    const [uid, fromZone, fromIndex, zone, index] = args;
    if (this.menu?.attach) {
      this.onAttachDrop(this.menu.attach, uid ?? "", zone ?? "", Number(index));
      return;
    }
    if (!this.source || this.menu) return;
    if (
      !uid ||
      !["hand", "bench", "active"].includes(fromZone ?? "") ||
      !["active", "bench", "playmat", "stadium"].includes(zone ?? "")
    )
      return;
    const v = this.view();
    if (!v) return;
    const phase = v.phase;
    if (this.pendingRareCandy) {
      const target = fromZone === "hand" ? rareCandyTarget(phase, zone, index, uid) : null;
      if (target) {
        this.dispatch({
          type: "rareCandy",
          seat: v.seat,
          uid: this.pendingRareCandy,
          target,
          evolutionUid: uid,
        });
      } else {
        this.refuse("Drag a matching Stage 2 onto its Basic Pokemon, or cancel Rare Candy.");
        this.emit();
      }
      return;
    }
    const candy =
      phase.kind === "turn:action"
        ? phase.trainers.find((t) => t.uid === uid && t.rareCandy)
        : undefined;
    if (fromZone === "hand" && zone === "playmat" && candy) {
      if (candy.disabled) this.refuse(candy.reason ?? "No valid Rare Candy evolution right now.");
      else {
        this.pendingRareCandy = uid;
        this.message = "";
      }
      this.emit();
      return;
    }
    const action = moveToAction(
      {
        cardId: uid,
        from: {
          owner: "you",
          zone: fromZone as "hand" | "bench" | "active",
          index: Number(fromIndex),
        },
        to:
          zone === "stadium"
            ? { owner: "global", zone: "stadium" }
            : zone === "active" || zone === "playmat"
              ? { owner: "you", zone }
              : { owner: "you", zone: "bench", index: Number(index) },
      },
      v,
    );
    if (action) this.dispatch(action);
    else if (fromZone === "hand") {
      this.refuse("That card cannot go there right now.");
      this.emit();
    }
  }
  /** A card dropped on the board during a drag-to-attach prompt, onto either side's Pokémon. */
  private onAttachDrop(attach: SimAttach, uid: string, zone: string, index: number) {
    const board = this.view()?.board;
    const side = zone.startsWith("opp") ? board?.opponent : board?.you;
    const target =
      zone === "active" || zone === "oppActive"
        ? side?.active
        : zone === "bench" || zone === "oppBench"
          ? side?.bench[index]
          : null;
    this.message = "";
    const why = target ? attach.assign(uid, target.id) : "Drop it on a Pokémon that can take it.";
    if (why) {
      this.refuse(why);
      this.emit();
    }
  }
  /** The one-shot events this emit hands to Lua; later emits do not repeat them. */
  private takeEmitEvents(): EmitEvents {
    const shuffled = this.shuffled;
    this.shuffled = "";
    return { shuffled };
  }
  private emitState(): EmitState {
    const src = this.source;
    const view = this.view();
    const names = src?.names();
    const online = src?.mode === "online";
    const warning = src?.lifecycle().warning ?? "";
    // A new warning pops once, unless a refusal is already showing; it stays drawn either way.
    if (warning !== this.warned) {
      this.warned = warning;
      if (warning && !this.message) this.refuse(warning);
    }
    const { title, hint } = headerText(view, names, online, !!this.pendingRareCandy);
    const said = announcement(this.heard, {
      view,
      names,
      log: src?.log() ?? [],
      match: src?.matchId() ?? "",
      title,
      hint,
      menu: this.menu,
    });
    this.heard = said.heard;
    return {
      src,
      view,
      names,
      online,
      turns: src?.history?.turns(),
      message: this.message,
      messageSerial: this.messageSerial,
      warning,
      announce: said.text,
      pendingRareCandy: this.pendingRareCandy,
      stagedAttach: this.stagedAttach,
      knockedOut: this.knockedOut,
      menu: this.menu,
      menuId: this.menuId,
      cardOrder: this.cardOrder,
      now: Date.now(),
    };
  }
  emit() {
    if (!this.active) return;
    const events = this.takeEmitEvents();
    const revision = ++this.revision;
    const s = this.emitState();
    const { src, view: v } = s;
    const f = new EmitFrame();
    headerRow(f, s, revision, events);
    tableRows(f, s);
    if (v && src) {
      boardRows(f, s, v, src, this.tablePiles(v));
      const candy = s.pendingRareCandy;
      const staged = candy ? { uid: candy, cancel: () => this.cancelRareCandy() } : null;
      if (!s.menu) cardActionRows(f, cardActions(v, this, staged));
    }
    // An attach prompt keeps the turn's controls live in the sidebar; its own buttons, in its
    // footer, sit beside the hand's eye.
    const attaching = s.menu?.kind === "attach";
    sidebarRows(f, this.sidebar(), !!s.menu && !attaching);
    if (s.menu) {
      const menu = attaching ? s.menu : withHistory(this, this.source, s.menu);
      menuRows(f, menu, s.menuId);
    }
    if (src) infoRows(f, src);
    if (src?.mode === "local") {
      if (this.edit.on && !this.editAvailable()) this.edit.close();
      editRows(f, this.edit, this.editAvailable());
    }
    this.handlers = f.handlers;
    this.boardArt = f.art;
    this.menuArt = f.menuArt;
    this.publishImages();
    this.publish(f.rows.join("\n"));
  }
}

/**
 * The card answer a staged drop already gave: the engine's card question onto the same body, for
 * exactly the dropped cards, each still on offer. Null when the board changed in between.
 */
function stagedPick(
  v: RedactedGame,
  prompt: RedactedEffectPrompt,
  staged: StagedAttach,
): EffectChoice | null {
  if (prompt.kind !== "chooseCards" || prompt.dest !== "attach") return null;
  const uids = staged.cards.map((c) => c.id);
  if (uids.length !== prompt.min || uids.length !== prompt.max) return null;
  if (!uids.every((uid) => prompt.candidates.some((c) => c.id === uid))) return null;
  if (prompt.onto) {
    const side = prompt.onto.seat === v.seat ? v.board.you : v.board.opponent;
    const body =
      prompt.onto.spot.spot === "active" ? side.active : side.bench[prompt.onto.spot.index];
    if (body?.id !== staged.targetUid) return null;
  }
  return { kind: "cards", uids };
}
