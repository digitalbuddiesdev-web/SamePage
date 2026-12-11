"use client";

import { useState } from "react";

const MINI_GAMES = [
  {
    id: "chai-walk",
    mode: "THIS OR THAT",
    prompt: "9:30 PM energy check:",
    a: "Roadside adrak chai",
    b: "Quiet night walk with headphones",
  },
  {
    id: "truth-lie",
    mode: "RAPID FIRE",
    prompt: "First-date veto:",
    a: "Too-loud music where you can't talk",
    b: "Checking phones every 2 minutes",
  },
  {
    id: "weekend",
    mode: "WOULD YOU RATHER",
    prompt: "Sunday reset:",
    a: "Cook something messy from scratch",
    b: "Disappear into a corner bookshop",
  },
  {
    id: "cinema",
    mode: "THIS OR THAT",
    prompt: "Rainy evening pick:",
    a: "Old comfort film rewatch",
    b: "Long cab ride with a playlist",
  },
] as const;

export function RoomMiniGame({
  onSendMove,
  disabled = false,
}: {
  onSendMove: (formattedText: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const game = MINI_GAMES[idx];

  if (!open) {
    return (
      <button
        type="button"
        className="chip"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        🎲 Play mini-game
      </button>
    );
  }

  function pick(choice: string) {
    onSendMove(`🎲 [${game.mode}] ${game.prompt} My pick → "${choice}"`);
    setIdx((i) => (i + 1) % MINI_GAMES.length);
  }

  return (
    <div className="minigame-drawer" role="region" aria-label="In-chat icebreaker mini-game">
      <div className="minigame-head">
        <span className="meta">🎲 {game.mode}</span>
        <div className="minigame-head-actions">
          <button
            type="button"
            className="feature-link"
            onClick={() => setIdx((i) => (i + 1) % MINI_GAMES.length)}
          >
            Next &rarr;
          </button>
          <button
            type="button"
            className="feature-link"
            onClick={() => setOpen(false)}
          >
            Close
          </button>
        </div>
      </div>
      <p className="minigame-prompt">{game.prompt}</p>
      <div className="minigame-choices">
        <button type="button" className="chip" disabled={disabled} onClick={() => pick(game.a)}>
          {game.a}
        </button>
        <button type="button" className="chip" disabled={disabled} onClick={() => pick(game.b)}>
          {game.b}
        </button>
      </div>
    </div>
  );
}
