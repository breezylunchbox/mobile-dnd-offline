# Offline Architecture

This project is a mobile-first, offline-capable solo RPG inspired by conversational dungeon games.

The deterministic game engine owns dice, character state, combat, inventory, quests, saves, and validation. A replaceable local model adapter will provide narration and dialogue through Ollama or llama.cpp.

The first prototype will run as a static web app and persist campaigns locally.