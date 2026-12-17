type ShortcutEvent = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey'>;

export function commandLetter(event: ShortcutEvent): string {
  if ((!event.ctrlKey && !event.metaKey) || event.altKey) return '';

  const letter = event.key.toLowerCase();
  if (/^[a-z]$/.test(letter)) return letter;

  return /^Key[A-Z]$/.test(event.code) ? event.code.slice(3).toLowerCase() : '';
}
