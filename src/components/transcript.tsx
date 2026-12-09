"use client";

import { useEffect, useRef } from "react";
import type { ChatMessage } from "@/lib/types";

export function Transcript({ messages, typing = false }: { messages: ChatMessage[]; typing?: boolean }) {
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    if (messages.length <= 1 && !typing) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length, typing]);

  return (
    <div ref={boxRef} className="transcript" aria-live="polite">
      {messages.map((message) => (
        <div key={message.id} className={message.from === "you" ? "bubble you" : "bubble"}>
          <span className="who">{message.from === "you" ? "You" : "Them"}</span>
          {message.text}
        </div>
      ))}
      {typing ? (
        <div className="bubble typing-bubble" aria-label="Partner is typing">
          <span className="who">Them</span>
          <span className="typing-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </div>
      ) : null}
    </div>
  );
}

export function Composer({
  id,
  label,
  value,
  onChange,
  onSubmit,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  error?: string;
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="field">
        <label htmlFor={id}>{label}</label>
        <div className="composer">
          <input
            id={id}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="Write a message… (contact details stay private)"
            autoComplete="off"
            maxLength={500}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
          />
          <button className="btn" type="submit">
            Send
          </button>
        </div>
        {error ? (
          <p id={`${id}-error`} className="error">
            {error}
          </p>
        ) : null}
      </div>
    </form>
  );
}
