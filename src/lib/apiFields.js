// Responses may use either camelCase or snake_case. Preserve zero and false.
export function apiField(row, key, legacyKey, fallback = null) {
  return row[key] ?? row[legacyKey] ?? fallback
}

// For display text an empty string also means the value is missing.
export function apiText(row, key, legacyKey, fallback = '') {
  return row[key] || row[legacyKey] || fallback
}
