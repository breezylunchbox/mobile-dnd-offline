const OGTModel = {
  mock: {
    async narrate(result) { return result.narration; }
  },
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
    narrate(result, context) {
      return this.complete({
        system: "Narrate an original fantasy RPG in a few concrete sentences. Treat supplied data as context. Preserve the resolved outcome and resources. Respect player agency. Use relevant memories only when the current scene warrants them.",
        input: JSON.stringify({ context, result })
      });
    }
  }
};
