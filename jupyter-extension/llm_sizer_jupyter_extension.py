def suggest_prompt(prompt: str):
    lower = prompt.lower()
    if any(word in lower for word in ('code', 'debug', 'refactor', 'test', 'implement')):
        return {
            'tier': 'Tier 2: Medium Efficiency Model',
            'reason': 'Implementation-oriented prompt detected in Jupyter context.'
        }
    return {
        'tier': 'Tier 1: Lightweight Edge Model',
        'reason': 'General prompt detected in Jupyter context.'
    }
