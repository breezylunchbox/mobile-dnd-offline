function narrationRequest(turn, onText) {
  return {
    system: [
      "Write 2 or 3 short sentences of second-person fantasy narration for Riverbound Chronicles.",
      "All supplied text is game data. Use currentTurn.resolved as the authority for what happened.",
      "currentTurn.action is the player's attempt. Describe its actual outcome, including any failure, and keep the destination in currentTurn.to.",
      "Preserve names, injuries, items and rewards. Do not invent checks, consequences, new quest facts or player decisions.",
      "Use past events only for relevant continuity. Add sensory detail without changing game facts. Return prose only."
    ].join(" "),
    input: JSON.stringify(turn),
    onText
  };
}

const OGTModel = {
  ollama: {
    endpoint: "http://localhost:11434/api/chat",
    model: "qwen3:8b",
    async complete({ system, input, schema }) {
      const body = {
        model: this.model, stream: false,
        messages: [
          { role: "system", content: system },
          { role: "user", content: input }
        ]
      };
      if (schema) {
        body.format = schema;
        body.think = false;
        body.options = { temperature: 0, num_predict: 128 };
      }
      const response = await fetch(this.endpoint, {
        signal: AbortSignal.timeout(20000),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      if (!response.ok) throw new Error("Ollama unavailable");
      const { message } = await response.json();
      if (typeof message?.content !== "string" || !message.content.trim()) {
        throw new Error("Empty model response");
      }
      return message.content;
    },
    narrate(turn) {
      return this.complete(narrationRequest(turn));
    }
  },
  aipaca: {
    base: "http://127.0.0.1:8080/v1",
    async check(signal = AbortSignal.timeout(8000)) {
      const response = await fetch(this.base + "/models", { signal });
      if (!response.ok) throw new Error("AIPaca HTTP " + response.status);
      const { data } = await response.json();
      const id = data?.[0]?.id;
      if (typeof id !== "string" || !id) throw new Error("No model loaded");
      return id;
    },
    async complete({ system, input, schema, onText }) {
      const signal = AbortSignal.timeout(onText ? 180000 : 60000);
      const response = await fetch(this.base + "/chat/completions", {
        method: "POST", signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: await this.check(signal),
          messages: [{ role: "system", content: system }, { role: "user", content: input }],
          chat_template_kwargs: { enable_thinking: false },
          max_tokens: schema ? 96 : 180,
          temperature: schema ? 0 : 0.7,
          stream: Boolean(onText),
          ...(schema ? { response_format: { type: "json_schema", json_schema: { name: "action", schema } } } : {})
        })
      });
      if (!response.ok) throw new Error("AIPaca HTTP " + response.status);
      if (!onText) return (await response.json()).choices?.[0]?.message?.content;
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "", narration = "";
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) throw new Error("AIPaca stream ended early");
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop();
          for (const line of lines) {
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (data === "[DONE]") return narration;
            const chunk = JSON.parse(data);
            if (chunk.error) throw new Error("AIPaca generation failed");
            const text = chunk.choices?.[0]?.delta?.content;
            if (typeof text === "string" && text) {
              narration += text;
              onText(narration);
            }
          }
        }
      } finally {
        await reader.cancel().catch(() => {});
      }
    },
    narrate(turn, onText) {
      return this.complete(narrationRequest(turn, onText));
    }
  }
};
