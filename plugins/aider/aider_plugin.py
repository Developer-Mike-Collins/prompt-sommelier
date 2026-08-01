#!/usr/bin/env python3
import json
import sys


def suggest(prompt: str):
    lower = prompt.lower()
    if any(word in lower for word in ('code', 'debug', 'refactor', 'test', 'implement')):
        return {
            'tier': 'Tier 2: Medium Efficiency Model',
            'reason': 'Implementation-oriented prompt detected for Aider-style coding tasks.'
        }
    return {
        'tier': 'Tier 1: Lightweight Edge Model',
        'reason': 'General prompt detected for lightweight assistance.'
    }


if __name__ == '__main__':
    text = ' '.join(sys.argv[1:]) or 'Aider companion ready for local routing.'
    print(json.dumps({'prompt': text, 'suggestion': suggest(text)}, indent=2))
