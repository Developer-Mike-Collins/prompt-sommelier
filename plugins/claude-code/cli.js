#!/usr/bin/env node

const MAX_CLI_CHARS = 10000;
const rawPrompt = process.argv.slice(2).join(' ') || 'Claude Code companion ready for local routing.';
const prompt = rawPrompt.slice(0, MAX_CLI_CHARS);

function heuristic(text) {
  const lower = text.toLowerCase();
  if (/(code|implement|debug|refactor|test)/.test(lower)) return { tier: 'Tier 2: Medium Efficiency Model', reason: 'Implementation-focused prompt detected.' };
  return { tier: 'Tier 1: Lightweight Edge Model', reason: 'General prompt detected.' };
}

const result = heuristic(prompt);
console.log(JSON.stringify({ suggestion: result }, null, 2));
